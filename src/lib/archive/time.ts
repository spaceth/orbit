import { parseGpEpoch } from "@/lib/gp/epoch";

export const MAX_HISTORY_LIMIT = 500;
export const MAX_RANGE_MS = 366 * 24 * 60 * 60 * 1000;
export const MAX_RANGE_US = MAX_RANGE_MS * 1000;

const FRACTION_PATTERN = /\.(\d+)/;

function fractionDigits(value: string): number {
  const match = FRACTION_PATTERN.exec(value);
  return match ? match[1].length : 0;
}

function expandInclusiveEnd(unixMicroseconds: number, digits: number): number {
  if (digits >= 6) {
    return unixMicroseconds;
  }
  const unit = 10 ** (6 - digits);
  return unixMicroseconds + unit - 1;
}

function parseToMicroseconds(value: string): { unixMicroseconds: number; digits: number } {
  const trimmed = value.trim();
  try {
    const parsed = parseGpEpoch(trimmed);
    return { unixMicroseconds: parsed.unixMicroseconds, digits: Math.min(fractionDigits(trimmed), 6) };
  } catch {
    const normalized = trimmed.endsWith("Z") || trimmed.includes("+") ? trimmed : `${trimmed}Z`;
    const parsed = Date.parse(normalized);
    if (!Number.isFinite(parsed)) {
      throw new Error(`Invalid UTC timestamp: ${value}`);
    }
    return { unixMicroseconds: parsed * 1000, digits: Math.min(fractionDigits(trimmed), 3) };
  }
}

/** Parse a UTC query bound to microseconds. Inclusive `to` values keep sub-millisecond epochs. */
export function parseUtcParam(
  value: string | null,
  bound: "from" | "to" = "from",
): number | undefined {
  if (!value) {
    return undefined;
  }
  const parsed = parseToMicroseconds(value);
  return bound === "to" ? expandInclusiveEnd(parsed.unixMicroseconds, parsed.digits) : parsed.unixMicroseconds;
}

export function formatUtcMicroseconds(unixMicroseconds: number): string {
  const milliseconds = Math.floor(unixMicroseconds / 1000);
  const remainder = unixMicroseconds - milliseconds * 1000;
  const iso = new Date(milliseconds).toISOString();
  return `${iso.slice(0, -1)}${String(remainder).padStart(3, "0")}Z`;
}
