export interface UtcDateTimeParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

function pad(value: number, width = 2): string {
  return String(value).padStart(width, "0");
}

function hasExplicitZone(value: string): boolean {
  return /(?:Z|[+-]\d{2}:?\d{2})$/i.test(value.trim());
}

/** Parse an archive/OEM time string as UTC parts. Missing zones are treated as UTC. */
export function utcPartsFromIso(value: string): UtcDateTimeParts | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  const normalized = hasExplicitZone(trimmed) ? trimmed : `${trimmed}Z`;
  const milliseconds = Date.parse(normalized);
  if (!Number.isFinite(milliseconds)) {
    return null;
  }

  const date = new Date(milliseconds);
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
    hour: date.getUTCHours(),
    minute: date.getUTCMinutes(),
    second: date.getUTCSeconds(),
  };
}

export function isoFromUtcParts(parts: UtcDateTimeParts): string {
  return `${pad(parts.year, 4)}-${pad(parts.month)}-${pad(parts.day)}T${pad(parts.hour)}:${pad(parts.minute)}:${pad(parts.second)}Z`;
}

export function utcPartsNow(nowMs = Date.now()): UtcDateTimeParts {
  return utcPartsFromIso(new Date(nowMs).toISOString())!;
}

export function daysInUtcMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Sunday = 0 … Saturday = 6, using the UTC calendar date. */
export function utcWeekday(year: number, month: number, day: number): number {
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

export function clampUtcParts(parts: UtcDateTimeParts): UtcDateTimeParts {
  const month = Math.min(12, Math.max(1, parts.month));
  const day = Math.min(daysInUtcMonth(parts.year, month), Math.max(1, parts.day));
  return {
    year: parts.year,
    month,
    day,
    hour: Math.min(23, Math.max(0, parts.hour)),
    minute: Math.min(59, Math.max(0, parts.minute)),
    second: Math.min(59, Math.max(0, parts.second)),
  };
}
