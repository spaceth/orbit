import { parseGpEpoch } from "@/lib/gp/epoch";

export const MAX_HISTORY_LIMIT = 500;
export const MAX_RANGE_MS = 366 * 24 * 60 * 60 * 1000;
export const MAX_RANGE_US = MAX_RANGE_MS * 1000;

const DAY_US = 24 * 60 * 60 * 1_000_000;
const HOUR_US = 60 * 60 * 1_000_000;
const MINUTE_US = 60 * 1_000_000;
const SECOND_US = 1_000_000;

function stripZone(value: string): string {
  return value.trim().replace(/(?:Z|[+-]\d{2}:?\d{2})$/i, "");
}

/** Width of the timestamp's least precise unit, in microseconds. */
export function timestampUnitUs(value: string): number {
  const body = stripZone(value);
  if (/^\d{4}-\d{2}-\d{2}$/.test(body)) {
    return DAY_US;
  }
  const time = body.split(/[T ]/)[1] ?? "";
  if (/^\d{2}$/.test(time)) {
    return HOUR_US;
  }
  if (/^\d{2}:\d{2}$/.test(time)) {
    return MINUTE_US;
  }
  if (/^\d{2}:\d{2}:\d{2}$/.test(time)) {
    return SECOND_US;
  }
  const fraction = /\.(\d+)$/.exec(time);
  if (!fraction) {
    return SECOND_US;
  }
  const digits = Math.min(fraction[1].length, 6);
  return 10 ** (6 - digits);
}

function normalizeCoarseUtc(value: string): string {
  const trimmed = value.trim();
  const zone = trimmed.match(/(Z|[+-]\d{2}:?\d{2})$/i)?.[1] ?? "Z";
  const body = stripZone(trimmed);
  if (/^\d{4}-\d{2}-\d{2}$/.test(body)) {
    return `${body}T00:00:00${zone}`;
  }
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}$/.test(body)) {
    return `${body.replace(" ", "T")}:00:00${zone}`;
  }
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}$/.test(body)) {
    return `${body.replace(" ", "T")}:00${zone}`;
  }
  return trimmed.endsWith("Z") || /[+-]\d{2}:?\d{2}$/.test(trimmed) ? trimmed : `${trimmed}Z`;
}

function offsetMicroseconds(value: string): number {
  const match = value.trim().match(/([+-])(\d{2}):?(\d{2})$/);
  if (!match) {
    return 0;
  }
  const sign = match[1] === "-" ? -1 : 1;
  return sign * (Number(match[2]) * 60 + Number(match[3])) * 60 * 1_000_000;
}

function parseToMicroseconds(value: string): number {
  const trimmed = value.trim();
  const offsetUs = offsetMicroseconds(trimmed);
  const zoneless = offsetUs === 0 && !/[+-]\d{2}:?\d{2}$/.test(trimmed) ? trimmed : `${stripZone(trimmed)}Z`;
  try {
    return parseGpEpoch(zoneless).unixMicroseconds - offsetUs;
  } catch {
    const parsed = Date.parse(normalizeCoarseUtc(trimmed));
    if (!Number.isFinite(parsed)) {
      throw new Error(`Invalid UTC timestamp: ${value}`);
    }
    return parsed * 1000;
  }
}

/** Parse a UTC query bound to microseconds. Inclusive `to` values cover the rest of the supplied unit. */
export function parseUtcParam(
  value: string | null,
  bound: "from" | "to" = "from",
): number | undefined {
  if (!value) {
    return undefined;
  }
  const startUs = parseToMicroseconds(value);
  if (bound !== "to") {
    return startUs;
  }
  return startUs + timestampUnitUs(value) - 1;
}

/** True when the requested span is longer than 366 days, ignoring inclusive-end expansion. */
export function utcRangeExceedsMax(from: string, to: string): boolean {
  const fromUs = parseUtcParam(from, "from");
  const toStartUs = parseUtcParam(to, "from");
  if (fromUs === undefined || toStartUs === undefined) {
    return false;
  }
  return toStartUs - fromUs > MAX_RANGE_US;
}

export function formatUtcMicroseconds(unixMicroseconds: number): string {
  const milliseconds = Math.floor(unixMicroseconds / 1000);
  const remainder = unixMicroseconds - milliseconds * 1000;
  const iso = new Date(milliseconds).toISOString();
  return `${iso.slice(0, -1)}${String(remainder).padStart(3, "0")}Z`;
}
