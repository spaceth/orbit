import type { SourceOmm } from "./types";

function compareTieBreak(a: SourceOmm, b: SourceOmm): number {
  if (a.epochMs !== b.epochMs) {
    return a.epochMs - b.epochMs;
  }
  if (a.revision !== b.revision) {
    return b.revision - a.revision;
  }
  return a.id.localeCompare(b.id);
}

/** Deterministic nearest-epoch selection. Ties prefer the earlier epoch, then higher revision, then id. */
export function selectNearestEpoch(records: SourceOmm[], timeMs: number): SourceOmm {
  if (records.length === 0) {
    throw new Error("No OMM records available");
  }

  let best = records[0];
  let bestDelta = Math.abs(timeMs - best.epochMs);

  for (let index = 1; index < records.length; index += 1) {
    const candidate = records[index];
    const delta = Math.abs(timeMs - candidate.epochMs);
    if (delta < bestDelta) {
      best = candidate;
      bestDelta = delta;
      continue;
    }
    if (delta === bestDelta) {
      if (candidate.epochMs < best.epochMs) {
        best = candidate;
      } else if (candidate.epochMs === best.epochMs && compareTieBreak(candidate, best) < 0) {
        best = candidate;
      }
    }
  }

  return best;
}

/** Latest record whose epoch is earlier than or equal to the requested time. */
export function selectPreviousEpoch(records: SourceOmm[], timeMs: number): SourceOmm | null {
  let best: SourceOmm | null = null;
  for (const record of records) {
    if (record.epochMs > timeMs) {
      continue;
    }
    if (
      !best ||
      record.epochMs > best.epochMs ||
      (record.epochMs === best.epochMs && compareTieBreak(record, best) < 0)
    ) {
      best = record;
    }
  }
  return best;
}

export function findBracketingRecords(
  records: SourceOmm[],
  timeMs: number,
): { left: SourceOmm; right: SourceOmm } | null {
  const sorted = [...records].sort(compareTieBreak);
  let left: SourceOmm | null = null;
  let right: SourceOmm | null = null;

  for (const record of sorted) {
    if (record.epochMs <= timeMs) {
      if (
        !left ||
        record.epochMs > left.epochMs ||
        (record.epochMs === left.epochMs && compareTieBreak(record, left) < 0)
      ) {
        left = record;
      }
    }
    if (record.epochMs >= timeMs && !right) {
      right = record;
    }
  }

  if (!left || !right) {
    return null;
  }
  return { left, right };
}

export function sortSources(records: SourceOmm[]): SourceOmm[] {
  return [...records].sort(compareTieBreak);
}
