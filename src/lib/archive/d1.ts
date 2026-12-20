/** Minimal D1 surface used by archive queries. */
export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(column?: string): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<{ success: boolean; meta?: { changes?: number } }>;
}

export interface D1DatabaseLike {
  prepare(query: string): D1PreparedStatement;
  batch(statements: D1PreparedStatement[]): Promise<unknown[]>;
}

export interface OmmRecordRow {
  id: string;
  norad_id: number;
  epoch: string;
  epoch_unix_us: number;
  original_epoch_string: string;
  object_name: string | null;
  object_id: string | null;
  mean_motion: number;
  eccentricity: number;
  inclination: number;
  ra_of_asc_node: number;
  arg_of_pericenter: number;
  mean_anomaly: number;
  bstar: number;
  mean_motion_dot: number;
  mean_motion_ddot: number;
  element_set_no: number | null;
  rev_at_epoch: number | null;
  ephemeris_type: number | null;
  classification_type: string | null;
  source: string;
  reference_frame: string;
  time_system: string;
  mean_element_theory: string;
  raw_json: string;
  raw_source: string | null;
  raw_sha256: string;
  elements_hash: string;
  first_seen_at: string;
  retrieved_at: string;
  published_at: string | null;
  revision: number;
  validation_status: string;
  import_kind: string;
}

export interface SatelliteRow {
  norad_id: number;
  object_id: string | null;
  name: string;
  slug: string;
  archive_enabled: number;
  tracking_enabled: number;
  created_at: string;
  updated_at: string;
}

export interface ScheduleRow {
  norad_id: number;
  provider: string;
  last_attempt_at: string | null;
  last_success_at: string | null;
  last_new_record_at: string | null;
  next_fetch_at: string | null;
  consecutive_failures: number;
  locked_until: string | null;
  enabled: number;
}
