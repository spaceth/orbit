import {
  CELESTRAK_PROVIDER,
  LOCK_TTL_MS,
  LOG_RETENTION_DAYS,
  MAX_CONSECUTIVE_FAILURES,
  SCHEDULER_BATCH_LIMIT,
  celestrakGpCsvUrl,
  haltDurationMs,
  shouldHaltProvider,
} from "@/lib/celestrak/policy";
import type { D1DatabaseLike } from "@/lib/archive/d1";
import { isArchiveTarget } from "@/lib/archive/registry";
import { parseGpCsv, normalizeGp } from "@/lib/gp/parse";
import { looksDecayed, validateNormalizedGp } from "@/lib/gp/validate";

import { insertValidatedOmm, nextFetchIso, syncRegistry } from "./store";

export interface IngestEnv {
  DB: D1DatabaseLike;
}

interface FetchResult {
  status: number;
  body: string;
}

const TRANSIENT_FETCH_STATUSES = new Set([522, 523, 524, 525, 530]);

async function fetchGpCsv(noradId: number): Promise<FetchResult> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const response = await fetch(celestrakGpCsvUrl(noradId), {
        headers: {
          Accept: "text/csv,text/plain;q=0.9,*/*;q=0.1",
          "Accept-Encoding": "gzip, deflate, br",
          "User-Agent": "Spaceth-Orbit-Archive/1.0 (https://orbit.spaceth.co)",
        },
      });
      const body = await response.text();
      if (!TRANSIENT_FETCH_STATUSES.has(response.status) || attempt === 2) {
        return { status: response.status, body };
      }
    } catch (error) {
      lastError = error;
      if (attempt === 2) {
        throw error;
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 1500 * (attempt + 1)));
  }
  throw lastError instanceof Error ? lastError : new Error("CelesTrak fetch failed");
}

async function writeLog(
  db: D1DatabaseLike,
  entry: {
    noradId: number | null;
    attemptedAt: string;
    status: number | null;
    result: string;
    recordId?: string | null;
    error?: string | null;
    durationMs: number;
  },
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO ingestion_logs (norad_id, attempted_at, response_status, result, record_id, error_message, duration_ms)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      entry.noradId,
      entry.attemptedAt,
      entry.status,
      entry.result,
      entry.recordId ?? null,
      entry.error ?? null,
      entry.durationMs,
    )
    .run();
}

async function providerHalted(db: D1DatabaseLike, nowIso: string): Promise<string | null> {
  const row = await db
    .prepare(`SELECT halt_until, halt_reason FROM provider_state WHERE provider = ?`)
    .bind(CELESTRAK_PROVIDER)
    .first<{ halt_until: string | null; halt_reason: string | null }>();
  if (row?.halt_until && row.halt_until > nowIso) {
    return row.halt_reason ?? "provider halted";
  }
  return null;
}

async function haltProvider(
  db: D1DatabaseLike,
  status: number,
  reason: string,
  nowMs: number,
): Promise<void> {
  const haltUntil = new Date(nowMs + haltDurationMs(status)).toISOString();
  await db
    .prepare(
      `INSERT INTO provider_state (provider, halt_until, halt_reason, last_error_status, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(provider) DO UPDATE SET
         halt_until = excluded.halt_until,
         halt_reason = excluded.halt_reason,
         last_error_status = excluded.last_error_status,
         updated_at = excluded.updated_at`,
    )
    .bind(CELESTRAK_PROVIDER, haltUntil, reason, status, new Date(nowMs).toISOString())
    .run();
}

async function claimSatellite(
  db: D1DatabaseLike,
  noradId: number,
  nowIso: string,
  lockUntil: string,
): Promise<boolean> {
  const result = await db
    .prepare(
      `UPDATE ingestion_schedule
       SET locked_until = ?, last_attempt_at = ?
       WHERE norad_id = ?
         AND enabled = 1
         AND (locked_until IS NULL OR locked_until < ?)
         AND (next_fetch_at IS NULL OR next_fetch_at <= ?)`,
    )
    .bind(lockUntil, nowIso, noradId, nowIso, nowIso)
    .run();
  return (result.meta?.changes ?? 0) > 0;
}

export async function ingestSatellite(
  db: D1DatabaseLike,
  noradId: number,
  options?: { fetchGp?: (id: number) => Promise<FetchResult>; nowMs?: number },
): Promise<{ result: string; recordId?: string }> {
  if (!isArchiveTarget(noradId)) {
    throw new Error(`NORAD ${noradId} is not an archive target`);
  }

  const nowMs = options?.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const started = Date.now();
  const fetchGp = options?.fetchGp ?? fetchGpCsv;

  try {
    const fetched = await fetchGp(noradId);
    if (fetched.status === 404 || looksDecayed(fetched.body)) {
      await failSchedule(db, noradId, nowMs);
      await writeLog(db, {
        noradId,
        attemptedAt: nowIso,
        status: fetched.status,
        result: "missing_or_decayed",
        error: fetched.body.slice(0, 500),
        durationMs: Date.now() - started,
      });
      return { result: "missing_or_decayed" };
    }

    if (shouldHaltProvider(fetched.status)) {
      await haltProvider(db, fetched.status, fetched.body.slice(0, 500), nowMs);
      await writeLog(db, {
        noradId,
        attemptedAt: nowIso,
        status: fetched.status,
        result: "provider_error",
        error: fetched.body.slice(0, 500),
        durationMs: Date.now() - started,
      });
      await db
        .prepare(
          `UPDATE ingestion_schedule
           SET consecutive_failures = consecutive_failures + 1,
               locked_until = NULL,
               next_fetch_at = ?
           WHERE norad_id = ?`,
        )
        .bind(new Date(nowMs + haltDurationMs(fetched.status)).toISOString(), noradId)
        .run();
      return { result: "provider_error" };
    }

    let gp;
    try {
      gp = normalizeGp(parseGpCsv(fetched.body));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Malformed response";
      const result = looksDecayed(fetched.body) ? "missing_or_decayed" : "malformed";
      await failSchedule(db, noradId, nowMs);
      await writeLog(db, {
        noradId,
        attemptedAt: nowIso,
        status: fetched.status,
        result,
        error: message,
        durationMs: Date.now() - started,
      });
      return { result };
    }

    const validation = validateNormalizedGp(gp, noradId);
    if (!validation.ok) {
      await failSchedule(db, noradId, nowMs);
      await writeLog(db, {
        noradId,
        attemptedAt: nowIso,
        status: fetched.status,
        result: validation.status,
        error: validation.errors.join("; "),
        durationMs: Date.now() - started,
      });
      return { result: validation.status };
    }

    const inserted = await insertValidatedOmm(db, gp, fetched.body, {
      source: "celestrak-gp-csv",
      retrievedAt: nowIso,
      firstSeenAt: nowIso,
      importKind: "realtime",
    });

    await db
      .prepare(
        `UPDATE ingestion_schedule
         SET last_success_at = ?,
             last_new_record_at = CASE WHEN ? = 1 THEN ? ELSE last_new_record_at END,
             consecutive_failures = 0,
             locked_until = NULL,
             next_fetch_at = ?
         WHERE norad_id = ?`,
      )
      .bind(
        nowIso,
        inserted.inserted ? 1 : 0,
        nowIso,
        nextFetchIso(nowMs),
        noradId,
      )
      .run();

    await writeLog(db, {
      noradId,
      attemptedAt: nowIso,
      status: fetched.status,
      result: inserted.reason,
      recordId: inserted.recordId,
      durationMs: Date.now() - started,
    });

    return { result: inserted.reason, recordId: inserted.recordId };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Network failure";
    await failSchedule(db, noradId, nowMs);
    await writeLog(db, {
      noradId,
      attemptedAt: nowIso,
      status: null,
      result: "network_failure",
      error: message,
      durationMs: Date.now() - started,
    });
    return { result: "network_failure" };
  }
}

async function failSchedule(
  db: D1DatabaseLike,
  noradId: number,
  nowMs: number,
): Promise<void> {
  const row = await db
    .prepare(`SELECT consecutive_failures FROM ingestion_schedule WHERE norad_id = ?`)
    .bind(noradId)
    .first<{ consecutive_failures: number }>();
  const failures = (row?.consecutive_failures ?? 0) + 1;
  const backoff = Math.min(failures, MAX_CONSECUTIVE_FAILURES) * 30 * 60 * 1000;
  await db
    .prepare(
      `UPDATE ingestion_schedule
       SET consecutive_failures = ?,
           locked_until = NULL,
           next_fetch_at = ?
       WHERE norad_id = ?`,
    )
    .bind(failures, new Date(nowMs + backoff).toISOString(), noradId)
    .run();
}

export async function runScheduledIngestion(
  db: D1DatabaseLike,
  options?: { fetchGp?: (id: number) => Promise<FetchResult>; nowMs?: number },
): Promise<{ processed: number; halted?: string }> {
  const nowMs = options?.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();
  await syncRegistry(db, nowIso);

  const halted = await providerHalted(db, nowIso);
  if (halted) {
    await writeLog(db, {
      noradId: null,
      attemptedAt: nowIso,
      status: null,
      result: "provider_halted",
      error: halted,
      durationMs: 0,
    });
    return { processed: 0, halted };
  }

  const due = await db
    .prepare(
      `SELECT norad_id FROM ingestion_schedule
       WHERE enabled = 1
         AND (next_fetch_at IS NULL OR next_fetch_at <= ?)
         AND (locked_until IS NULL OR locked_until < ?)
       ORDER BY next_fetch_at ASC, norad_id ASC
       LIMIT ?`,
    )
    .bind(nowIso, nowIso, SCHEDULER_BATCH_LIMIT)
    .all<{ norad_id: number }>();

  let processed = 0;
  for (const row of due.results) {
    const claimed = await claimSatellite(
      db,
      row.norad_id,
      nowIso,
      new Date(nowMs + LOCK_TTL_MS).toISOString(),
    );
    if (!claimed) {
      continue;
    }
    await ingestSatellite(db, row.norad_id, options);
    processed += 1;

    const halt = await providerHalted(db, new Date().toISOString());
    if (halt) {
      break;
    }
  }

  const cutoff = new Date(nowMs - LOG_RETENTION_DAYS * 24 * 60 * 60 * 1000).toISOString();
  await db.prepare(`DELETE FROM ingestion_logs WHERE attempted_at < ?`).bind(cutoff).run();

  return { processed };
}
