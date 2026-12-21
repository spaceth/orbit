import type { OmmData } from "@/types/satellite";

import type { D1DatabaseLike, OmmRecordRow, SatelliteRow, ScheduleRow } from "./d1";

export function rowToGpJson(row: OmmRecordRow): Record<string, string | number> {
  return JSON.parse(row.raw_json) as Record<string, string | number>;
}

export function rowToOmmData(row: OmmRecordRow): OmmData {
  return {
    noradId: row.norad_id,
    name: row.object_name ?? `NORAD ${row.norad_id}`,
    objectId: row.object_id ?? undefined,
    epoch: row.original_epoch_string,
    meanMotion: row.mean_motion,
    eccentricity: row.eccentricity,
    inclination: row.inclination,
    raOfAscNode: row.ra_of_asc_node,
    argOfPericenter: row.arg_of_pericenter,
    meanAnomaly: row.mean_anomaly,
    bstar: row.bstar,
    meanMotionDot: row.mean_motion_dot,
    meanMotionDdot: row.mean_motion_ddot,
    ephemerisType: row.ephemeris_type ?? 0,
    classificationType: row.classification_type ?? "U",
    elementSetNo: row.element_set_no ?? 0,
    revAtEpoch: row.rev_at_epoch ?? 0,
    raw: rowToGpJson(row),
  };
}

export async function getLatestValidOmm(
  db: D1DatabaseLike,
  noradId: number,
): Promise<OmmRecordRow | null> {
  return db
    .prepare(
      `SELECT * FROM omm_records
       WHERE norad_id = ? AND validation_status = 'valid'
       ORDER BY epoch_unix_us DESC, revision DESC, first_seen_at DESC
       LIMIT 1`,
    )
    .bind(noradId)
    .first<OmmRecordRow>();
}

export async function getCachedLatestOmm(
  db: D1DatabaseLike,
  noradId: number,
): Promise<OmmData | null> {
  const row = await db
    .prepare(`SELECT omm_json FROM latest_omm_cache WHERE norad_id = ?`)
    .bind(noradId)
    .first<{ omm_json: string }>();
  if (!row) {
    return null;
  }
  return JSON.parse(row.omm_json) as OmmData;
}

export async function upsertLatestCache(
  db: D1DatabaseLike,
  noradId: number,
  recordId: string,
  omm: OmmData,
  cachedAt: string,
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO latest_omm_cache (norad_id, record_id, omm_json, cached_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(norad_id) DO UPDATE SET
         record_id = excluded.record_id,
         omm_json = excluded.omm_json,
         cached_at = excluded.cached_at`,
    )
    .bind(noradId, recordId, JSON.stringify(omm), cachedAt)
    .run();
}

export async function listSatellites(db: D1DatabaseLike): Promise<SatelliteRow[]> {
  const result = await db
    .prepare(`SELECT * FROM satellites WHERE archive_enabled = 1 ORDER BY name`)
    .all<SatelliteRow>();
  return result.results;
}

export async function getSatellite(
  db: D1DatabaseLike,
  noradId: number,
): Promise<SatelliteRow | null> {
  return db
    .prepare(`SELECT * FROM satellites WHERE norad_id = ?`)
    .bind(noradId)
    .first<SatelliteRow>();
}

export async function getSchedule(
  db: D1DatabaseLike,
  noradId: number,
): Promise<ScheduleRow | null> {
  return db
    .prepare(`SELECT * FROM ingestion_schedule WHERE norad_id = ?`)
    .bind(noradId)
    .first<ScheduleRow>();
}

export type HistoryOrder = "asc" | "desc";

export interface HistoryQuery {
  fromUs?: number;
  toUs?: number;
  limit: number;
  offset: number;
  includeAdjacent?: boolean;
  order?: HistoryOrder;
}

export async function listOmmHistory(
  db: D1DatabaseLike,
  noradId: number,
  query: HistoryQuery,
): Promise<{ records: OmmRecordRow[]; total: number; previous: OmmRecordRow | null; next: OmmRecordRow | null }> {
  const clauses = [`norad_id = ?`, `validation_status = 'valid'`];
  const params: unknown[] = [noradId];

  if (query.fromUs !== undefined) {
    clauses.push(`epoch_unix_us >= ?`);
    params.push(query.fromUs);
  }
  if (query.toUs !== undefined) {
    clauses.push(`epoch_unix_us <= ?`);
    params.push(query.toUs);
  }

  const where = clauses.join(" AND ");
  const order = query.order === "desc" ? "DESC" : "ASC";
  const totalRow = await db
    .prepare(`SELECT COUNT(*) AS count FROM omm_records WHERE ${where}`)
    .bind(...params)
    .first<{ count: number }>();

  const records = await db
    .prepare(
      `SELECT * FROM omm_records
       WHERE ${where}
       ORDER BY epoch_unix_us ${order}, revision ${order}
       LIMIT ? OFFSET ?`,
    )
    .bind(...params, query.limit, query.offset)
    .all<OmmRecordRow>();

  let previous: OmmRecordRow | null = null;
  let next: OmmRecordRow | null = null;
  if (query.includeAdjacent && query.fromUs !== undefined) {
    previous = await db
      .prepare(
        `SELECT * FROM omm_records
         WHERE norad_id = ? AND validation_status = 'valid' AND epoch_unix_us < ?
         ORDER BY epoch_unix_us DESC, revision DESC
         LIMIT 1`,
      )
      .bind(noradId, query.fromUs)
      .first<OmmRecordRow>();
  }
  if (query.includeAdjacent && query.toUs !== undefined) {
    next = await db
      .prepare(
        `SELECT * FROM omm_records
         WHERE norad_id = ? AND validation_status = 'valid' AND epoch_unix_us > ?
         ORDER BY epoch_unix_us ASC, revision DESC
         LIMIT 1`,
      )
      .bind(noradId, query.toUs)
      .first<OmmRecordRow>();
  }

  return {
    records: records.results,
    total: totalRow?.count ?? 0,
    previous,
    next,
  };
}

export interface AltitudeSampleRow {
  epoch_unix_us: number;
  original_epoch_string: string;
  mean_motion: number;
  revision: number;
}

export async function listAltitudeSamples(
  db: D1DatabaseLike,
  noradId: number,
): Promise<AltitudeSampleRow[]> {
  const result = await db
    .prepare(
      `SELECT epoch_unix_us, original_epoch_string, mean_motion, revision
       FROM omm_records
       WHERE norad_id = ? AND validation_status = 'valid'
       ORDER BY epoch_unix_us ASC, revision ASC`,
    )
    .bind(noradId)
    .all<AltitudeSampleRow>();
  return result.results;
}

export async function listOmmSources(
  db: D1DatabaseLike,
  noradId: number,
): Promise<Array<{ source: string; import_kind: string; record_count: number }>> {
  const result = await db
    .prepare(
      `SELECT source, import_kind, COUNT(*) AS record_count
       FROM omm_records
       WHERE norad_id = ? AND validation_status = 'valid'
       GROUP BY source, import_kind
       ORDER BY record_count DESC, source ASC`,
    )
    .bind(noradId)
    .all<{ source: string; import_kind: string; record_count: number }>();
  return result.results;
}

export async function getOmmById(
  db: D1DatabaseLike,
  noradId: number,
  recordId: string,
): Promise<OmmRecordRow | null> {
  return db
    .prepare(`SELECT * FROM omm_records WHERE norad_id = ? AND id = ?`)
    .bind(noradId, recordId)
    .first<OmmRecordRow>();
}

export async function getCoverage(db: D1DatabaseLike, noradId: number) {
  return db
    .prepare(
      `SELECT
         COUNT(*) AS record_count,
         MIN(original_epoch_string) AS earliest_epoch,
         MAX(original_epoch_string) AS latest_epoch,
         MIN(epoch_unix_us) AS earliest_us,
         MAX(epoch_unix_us) AS latest_us,
         MIN(first_seen_at) AS first_observed_at,
         MAX(first_seen_at) AS last_observed_at
       FROM omm_records
       WHERE norad_id = ? AND validation_status = 'valid'`,
    )
    .bind(noradId)
    .first<{
      record_count: number;
      earliest_epoch: string | null;
      latest_epoch: string | null;
      earliest_us: number | null;
      latest_us: number | null;
      first_observed_at: string | null;
      last_observed_at: string | null;
    }>();
}

export async function getLookupCache(
  db: D1DatabaseLike,
  noradId: number,
  nowIso: string,
): Promise<OmmData | null> {
  const row = await db
    .prepare(`SELECT omm_json FROM lookup_cache WHERE norad_id = ? AND expires_at > ?`)
    .bind(noradId, nowIso)
    .first<{ omm_json: string }>();
  return row ? (JSON.parse(row.omm_json) as OmmData) : null;
}

export async function putLookupCache(
  db: D1DatabaseLike,
  noradId: number,
  omm: OmmData,
  fetchedAt: string,
  expiresAt: string,
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO lookup_cache (norad_id, omm_json, fetched_at, expires_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(norad_id) DO UPDATE SET
         omm_json = excluded.omm_json,
         fetched_at = excluded.fetched_at,
         expires_at = excluded.expires_at`,
    )
    .bind(noradId, JSON.stringify(omm), fetchedAt, expiresAt)
    .run();
}
