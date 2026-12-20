-- Orbit historical OMM archive
-- Epoch strings are stored exactly as published. epoch_unix_us is a derived
-- ordering key only and is never used as a unique identifier.

CREATE TABLE satellites (
  norad_id INTEGER PRIMARY KEY,
  object_id TEXT,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  archive_enabled INTEGER NOT NULL DEFAULT 1,
  tracking_enabled INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE omm_records (
  id TEXT PRIMARY KEY,
  norad_id INTEGER NOT NULL,
  epoch TEXT NOT NULL,
  epoch_unix_us INTEGER NOT NULL,
  original_epoch_string TEXT NOT NULL,
  object_name TEXT,
  object_id TEXT,
  mean_motion REAL NOT NULL,
  eccentricity REAL NOT NULL,
  inclination REAL NOT NULL,
  ra_of_asc_node REAL NOT NULL,
  arg_of_pericenter REAL NOT NULL,
  mean_anomaly REAL NOT NULL,
  bstar REAL NOT NULL,
  mean_motion_dot REAL NOT NULL,
  mean_motion_ddot REAL NOT NULL,
  element_set_no INTEGER,
  rev_at_epoch INTEGER,
  ephemeris_type INTEGER,
  classification_type TEXT,
  source TEXT NOT NULL,
  reference_frame TEXT NOT NULL DEFAULT 'TEME',
  time_system TEXT NOT NULL DEFAULT 'UTC',
  mean_element_theory TEXT NOT NULL DEFAULT 'SGP4',
  raw_json TEXT NOT NULL,
  raw_source TEXT,
  raw_sha256 TEXT NOT NULL,
  elements_hash TEXT NOT NULL,
  first_seen_at TEXT NOT NULL,
  retrieved_at TEXT NOT NULL,
  published_at TEXT,
  revision INTEGER NOT NULL DEFAULT 1,
  validation_status TEXT NOT NULL,
  import_kind TEXT NOT NULL DEFAULT 'realtime',
  UNIQUE (norad_id, elements_hash),
  FOREIGN KEY (norad_id) REFERENCES satellites (norad_id)
);

CREATE INDEX idx_omm_latest_valid
  ON omm_records (norad_id, validation_status, epoch_unix_us DESC, revision DESC, first_seen_at DESC);

CREATE INDEX idx_omm_history
  ON omm_records (norad_id, epoch_unix_us, revision);

CREATE INDEX idx_omm_epoch_string
  ON omm_records (norad_id, original_epoch_string, revision);

CREATE INDEX idx_omm_elements_hash
  ON omm_records (norad_id, elements_hash);

CREATE INDEX idx_omm_coverage
  ON omm_records (norad_id, validation_status, epoch_unix_us);

CREATE TABLE ingestion_schedule (
  norad_id INTEGER PRIMARY KEY,
  provider TEXT NOT NULL DEFAULT 'celestrak',
  last_attempt_at TEXT,
  last_success_at TEXT,
  last_new_record_at TEXT,
  next_fetch_at TEXT,
  consecutive_failures INTEGER NOT NULL DEFAULT 0,
  locked_until TEXT,
  enabled INTEGER NOT NULL DEFAULT 1,
  FOREIGN KEY (norad_id) REFERENCES satellites (norad_id)
);

CREATE INDEX idx_ingestion_due
  ON ingestion_schedule (enabled, next_fetch_at, locked_until);

CREATE TABLE ingestion_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  norad_id INTEGER,
  attempted_at TEXT NOT NULL,
  response_status INTEGER,
  result TEXT NOT NULL,
  record_id TEXT,
  error_message TEXT,
  duration_ms INTEGER
);

CREATE INDEX idx_ingestion_logs_time
  ON ingestion_logs (attempted_at);

CREATE INDEX idx_ingestion_logs_norad
  ON ingestion_logs (norad_id, attempted_at DESC);

CREATE TABLE provider_state (
  provider TEXT PRIMARY KEY,
  halt_until TEXT,
  halt_reason TEXT,
  last_error_status INTEGER,
  updated_at TEXT NOT NULL
);

CREATE TABLE lookup_cache (
  norad_id INTEGER PRIMARY KEY,
  omm_json TEXT NOT NULL,
  fetched_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE latest_omm_cache (
  norad_id INTEGER PRIMARY KEY,
  record_id TEXT NOT NULL,
  omm_json TEXT NOT NULL,
  cached_at TEXT NOT NULL
);
