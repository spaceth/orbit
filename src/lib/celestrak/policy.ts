/**
 * Central CelesTrak access policy shared by scheduled ingestion and
 * the rate-limited My Satellites lookup path.
 *
 * Current published policy (updated 2026-11-16):
 * - GP data updates once every 2 hours; download once per update.
 * - Prefer FORMAT=CSV over JSON.
 * - Request compressed responses.
 * - On provider-level non-HTTP-200 responses, stop querying and surface the error.
 * - HTTP 404 is treated as a missing object, not a provider halt.
 * - HTTP 500/503: stop for at least 15 minutes.
 */

export const CELESTRAK_GP_URL = "https://celestrak.org/NORAD/elements/gp.php";
export const CELESTRAK_PROVIDER = "celestrak";

export const MIN_POLL_INTERVAL_MS = 2 * 60 * 60 * 1000;
export const POLL_JITTER_MS = 10 * 60 * 1000;
export const LOOKUP_CACHE_TTL_MS = 2 * 60 * 60 * 1000;
export const PROVIDER_OUTAGE_HALT_MS = 15 * 60 * 1000;
export const PROVIDER_BLOCK_HALT_MS = 2 * 60 * 60 * 1000;
export const MAX_CONSECUTIVE_FAILURES = 5;
export const FAILURE_BACKOFF_MS = 30 * 60 * 1000;
export const LOCK_TTL_MS = 4 * 60 * 1000;
export const LOG_RETENTION_DAYS = 90;
export const SCHEDULER_BATCH_LIMIT = 2;

export function celestrakGpCsvUrl(noradId: number): string {
  if (!Number.isInteger(noradId) || noradId < 1) {
    throw new Error("Invalid NORAD ID");
  }
  return `${CELESTRAK_GP_URL}?CATNR=${noradId}&FORMAT=CSV`;
}

export function nextFetchDelayMs(random = Math.random): number {
  return MIN_POLL_INTERVAL_MS + Math.floor(random() * POLL_JITTER_MS);
}

export function staggeredOffsetMs(noradId: number, count: number): number {
  if (count <= 1) {
    return 0;
  }
  const slot = Math.abs(noradId) % count;
  return Math.floor((slot / count) * MIN_POLL_INTERVAL_MS);
}

export function shouldHaltProvider(status: number): boolean {
  // A 404 is object-specific ("No GP data found") and must not freeze the archive.
  return status !== 200 && status !== 404;
}

export function haltDurationMs(status: number): number {
  if (status === 500 || status === 503) {
    return PROVIDER_OUTAGE_HALT_MS;
  }
  if (status === 403 || status === 301) {
    return PROVIDER_BLOCK_HALT_MS;
  }
  return PROVIDER_OUTAGE_HALT_MS;
}

export function isNoradId(value: string): boolean {
  return /^[1-9]\d{0,8}$/.test(value);
}
