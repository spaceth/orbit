const EPOCH_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2}):(\d{2})(?:\.(\d+))?(?:Z)?$/;

export interface ParsedEpoch {
  original: string;
  unixMicroseconds: number;
  isoUtc: string;
}

function padFractionToMicroseconds(fraction: string | undefined): number {
  if (!fraction) {
    return 0;
  }
  const micros = fraction.padEnd(6, "0").slice(0, 6);
  return Number.parseInt(micros, 10);
}

/** Parse a GP epoch while preserving the original string and sub-millisecond digits. */
export function parseGpEpoch(epoch: string): ParsedEpoch {
  const trimmed = epoch.trim();
  const match = EPOCH_PATTERN.exec(trimmed);
  if (!match) {
    throw new Error(`Invalid OMM epoch: ${epoch}`);
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);
  const microseconds = padFractionToMicroseconds(match[7]);

  const utcMs = Date.UTC(year, month - 1, day, hour, minute, second);
  if (!Number.isFinite(utcMs)) {
    throw new Error(`Invalid OMM epoch: ${epoch}`);
  }

  const reconstructed = new Date(utcMs);
  if (
    reconstructed.getUTCFullYear() !== year ||
    reconstructed.getUTCMonth() !== month - 1 ||
    reconstructed.getUTCDate() !== day ||
    reconstructed.getUTCHours() !== hour ||
    reconstructed.getUTCMinutes() !== minute ||
    reconstructed.getUTCSeconds() !== second
  ) {
    throw new Error(`Invalid OMM epoch: ${epoch}`);
  }

  return {
    original: trimmed,
    unixMicroseconds: utcMs * 1000 + microseconds,
    isoUtc: `${match[1]}-${match[2]}-${match[3]}T${match[4]}:${match[5]}:${match[6]}.${String(microseconds).padStart(6, "0")}Z`,
  };
}

export function epochAgeMs(epoch: string, nowMs = Date.now()): number {
  const parsed = parseGpEpoch(epoch);
  return nowMs - Math.floor(parsed.unixMicroseconds / 1000);
}

export function formatUtcTimestamp(date: Date): string {
  return date.toISOString().replace(/\.\d{3}Z$/, "Z");
}

export function formatOemEpoch(unixMs: number): string {
  const date = new Date(unixMs);
  const iso = date.toISOString();
  return iso.replace("Z", "");
}
