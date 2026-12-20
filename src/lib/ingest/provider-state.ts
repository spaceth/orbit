import { CELESTRAK_PROVIDER, haltDurationMs } from "@/lib/celestrak/policy";

import type { D1DatabaseLike } from "@/lib/archive/d1";

export async function readProviderHalt(db: D1DatabaseLike, nowIso: string): Promise<string | null> {
  const row = await db
    .prepare(`SELECT halt_until, halt_reason FROM provider_state WHERE provider = ?`)
    .bind(CELESTRAK_PROVIDER)
    .first<{ halt_until: string | null; halt_reason: string | null }>();
  if (row?.halt_until && row.halt_until > nowIso) {
    return row.halt_reason ?? "provider halted";
  }
  return null;
}

export async function writeProviderHalt(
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
