import { LOOKUP_CACHE_TTL_MS, nextFetchDelayMs } from "@/lib/celestrak/policy";
import type { D1DatabaseLike } from "@/lib/archive/d1";
import { rowToOmmData, upsertLatestCache } from "@/lib/archive/queries";
import { getArchiveRegistry } from "@/lib/archive/registry";
import { parseGpEpoch } from "@/lib/gp/epoch";
import { hashElements, hashRawSource } from "@/lib/gp/hash";
import { gpToJsonObject } from "@/lib/gp/parse";
import type { NormalizedGp } from "@/lib/gp/types";

export async function syncRegistry(db: D1DatabaseLike, nowIso: string): Promise<void> {
  for (const satellite of getArchiveRegistry()) {
    await db
      .prepare(
        `INSERT INTO satellites (norad_id, object_id, name, slug, archive_enabled, tracking_enabled, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(norad_id) DO UPDATE SET
           name = excluded.name,
           slug = excluded.slug,
           archive_enabled = excluded.archive_enabled,
           tracking_enabled = excluded.tracking_enabled,
           updated_at = excluded.updated_at`,
      )
      .bind(
        satellite.noradId,
        satellite.objectId ?? null,
        satellite.name,
        satellite.slug,
        satellite.archiveEnabled ? 1 : 0,
        satellite.trackingEnabled ? 1 : 0,
        nowIso,
        nowIso,
      )
      .run();

    await db
      .prepare(
        `INSERT INTO ingestion_schedule (norad_id, provider, next_fetch_at, enabled)
         VALUES (?, 'celestrak', ?, ?)
         ON CONFLICT(norad_id) DO UPDATE SET enabled = excluded.enabled`,
      )
      .bind(satellite.noradId, nowIso, satellite.trackingEnabled ? 1 : 0)
      .run();
  }

  const activeIds = getArchiveRegistry().map((satellite) => satellite.noradId);
  if (activeIds.length === 0) {
    return;
  }
  const placeholders = activeIds.map(() => "?").join(", ");
  await db
    .prepare(
      `UPDATE satellites
       SET archive_enabled = 0, tracking_enabled = 0, updated_at = ?
       WHERE norad_id NOT IN (${placeholders})`,
    )
    .bind(nowIso, ...activeIds)
    .run();
  await db
    .prepare(`UPDATE ingestion_schedule SET enabled = 0 WHERE norad_id NOT IN (${placeholders})`)
    .bind(...activeIds)
    .run();
}

export async function insertValidatedOmm(
  db: D1DatabaseLike,
  gp: NormalizedGp,
  rawSource: string,
  options: {
    source: string;
    retrievedAt: string;
    firstSeenAt: string;
    importKind: "realtime" | "historical_import";
    publishedAt?: string | null;
  },
): Promise<{ inserted: boolean; recordId: string; revision: number; reason: string }> {
  const elementsHash = await hashElements(gp);
  const existing = await db
    .prepare(`SELECT id, revision FROM omm_records WHERE norad_id = ? AND elements_hash = ?`)
    .bind(gp.noradId, elementsHash)
    .first<{ id: string; revision: number }>();

  if (existing) {
    return {
      inserted: false,
      recordId: existing.id,
      revision: existing.revision,
      reason: "duplicate",
    };
  }

  const epoch = parseGpEpoch(gp.epoch);
  const sameEpoch = await db
    .prepare(
      `SELECT MAX(revision) AS revision FROM omm_records
       WHERE norad_id = ? AND original_epoch_string = ?`,
    )
    .bind(gp.noradId, epoch.original)
    .first<{ revision: number | null }>();

  const revision = (sameEpoch?.revision ?? 0) + 1;
  const recordId = crypto.randomUUID();
  const rawJson = JSON.stringify(gpToJsonObject(gp));
  const rawSha256 = await hashRawSource(rawSource);

  await db
    .prepare(
      `INSERT INTO omm_records (
         id, norad_id, epoch, epoch_unix_us, original_epoch_string, object_name, object_id,
         mean_motion, eccentricity, inclination, ra_of_asc_node, arg_of_pericenter, mean_anomaly,
         bstar, mean_motion_dot, mean_motion_ddot, element_set_no, rev_at_epoch, ephemeris_type,
         classification_type, source, reference_frame, time_system, mean_element_theory,
         raw_json, raw_source, raw_sha256, elements_hash, first_seen_at, retrieved_at, published_at,
         revision, validation_status, import_kind
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      recordId,
      gp.noradId,
      epoch.original,
      epoch.unixMicroseconds,
      epoch.original,
      gp.objectName,
      gp.objectId ?? null,
      gp.meanMotion,
      gp.eccentricity,
      gp.inclination,
      gp.raOfAscNode,
      gp.argOfPericenter,
      gp.meanAnomaly,
      gp.bstar,
      gp.meanMotionDot,
      gp.meanMotionDdot,
      gp.elementSetNo,
      gp.revAtEpoch,
      gp.ephemerisType,
      gp.classificationType,
      options.source,
      gp.refFrame,
      gp.timeSystem,
      gp.meanElementTheory,
      rawJson,
      rawSource,
      rawSha256,
      elementsHash,
      options.firstSeenAt,
      options.retrievedAt,
      options.publishedAt ?? null,
      revision,
      "valid",
      options.importKind,
    )
    .run();

  await db
    .prepare(`UPDATE satellites SET object_id = COALESCE(?, object_id), updated_at = ? WHERE norad_id = ?`)
    .bind(gp.objectId ?? null, options.retrievedAt, gp.noradId)
    .run();

  const latest = await db
    .prepare(
      `SELECT * FROM omm_records
       WHERE norad_id = ? AND validation_status = 'valid'
       ORDER BY epoch_unix_us DESC, revision DESC
       LIMIT 1`,
    )
    .bind(gp.noradId)
    .first<Parameters<typeof rowToOmmData>[0]>();

  if (latest) {
    await upsertLatestCache(db, gp.noradId, latest.id, rowToOmmData(latest), options.retrievedAt);
  }

  return {
    inserted: true,
    recordId,
    revision,
    reason: revision > 1 ? "revision" : "inserted",
  };
}

export function lookupExpiryIso(nowMs: number): string {
  return new Date(nowMs + LOOKUP_CACHE_TTL_MS).toISOString();
}

export function nextFetchIso(nowMs: number, random = Math.random): string {
  return new Date(nowMs + nextFetchDelayMs(random)).toISOString();
}
