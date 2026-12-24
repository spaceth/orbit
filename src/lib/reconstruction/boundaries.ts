import { propagateSource, stateFromSource } from "./propagate";
import { blendQuintic } from "./blend";
import type { ReconstructionMethod, SourceOmm, StateVector } from "./types";

export interface EphemerisSegment {
  states: StateVector[];
  usableStartMs: number;
  usableStopMs: number;
  interpolationPad: boolean;
}

const PAD_STEPS = 2;

function sourceMap(sources: SourceOmm[]): Map<string, SourceOmm> {
  return new Map(sources.map((source) => [source.id, source]));
}

function switchTimeMs(
  method: ReconstructionMethod,
  left: StateVector,
  right: StateVector,
  sources: Map<string, SourceOmm>,
): number {
  if (method === "nearest") {
    const leftSource = sources.get(left.sourceIds[0]);
    const rightSource = sources.get(right.sourceIds[0]);
    if (!leftSource || !rightSource) {
      return (left.timeMs + right.timeMs) / 2;
    }
    return (leftSource.epochMs + rightSource.epochMs) / 2;
  }
  if (method === "previous") {
    const rightSource = sources.get(right.sourceIds[0]);
    return rightSource?.epochMs ?? right.timeMs;
  }
  const rightLeft = sources.get(right.sourceIds[0]);
  return rightLeft?.epochMs ?? right.timeMs;
}

function stateAt(
  template: StateVector,
  timeMs: number,
  sources: Map<string, SourceOmm>,
): StateVector {
  if (template.method === "quintic" && template.sourceIds.length === 2) {
    const left = sources.get(template.sourceIds[0]);
    const right = sources.get(template.sourceIds[1]);
    if (left && right && timeMs >= left.epochMs && timeMs <= right.epochMs) {
      return blendQuintic(left, right, timeMs);
    }
  }
  const source = sources.get(template.sourceIds[0]);
  if (!source) {
    throw new Error(`Missing source ${template.sourceIds[0]} for boundary state`);
  }
  return stateFromSource(source, timeMs, template.method, template.extrapolated);
}

function uniqueSorted(states: StateVector[]): StateVector[] {
  const byTime = new Map<number, StateVector>();
  for (const state of states) {
    byTime.set(state.timeMs, state);
  }
  return [...byTime.values()].sort((a, b) => a.timeMs - b.timeMs);
}

/**
 * Keep independent SGP4 solutions on each side of a model switch.
 * Extra nodes outside the usable interval support Hermite interpolation.
 */
export function buildOemSegments(
  segments: StateVector[][],
  sources: SourceOmm[],
  stepMs: number,
): EphemerisSegment[] {
  if (segments.length === 0) {
    return [];
  }

  const lookup = sourceMap(sources);
  const switches: number[] = [];
  for (let index = 1; index < segments.length; index += 1) {
    switches.push(
      switchTimeMs(segments[index][0].method, segments[index - 1][0], segments[index][0], lookup),
    );
  }

  return segments.map((segment, index) => {
    const usableStartMs = index === 0 ? segment[0].timeMs : switches[index - 1];
    const usableStopMs = index === segments.length - 1 ? segment[segment.length - 1].timeMs : switches[index];
    const extras: StateVector[] = [];
    const templateStart = segment[0];
    const templateStop = segment[segment.length - 1];

    if (index > 0) {
      extras.push(stateAt(templateStart, usableStartMs, lookup));
      for (let pad = 1; pad <= PAD_STEPS; pad += 1) {
        extras.push(stateAt(templateStart, usableStartMs - pad * stepMs, lookup));
      }
    }
    if (index < segments.length - 1) {
      extras.push(stateAt(templateStop, usableStopMs, lookup));
      for (let pad = 1; pad <= PAD_STEPS; pad += 1) {
        extras.push(stateAt(templateStop, usableStopMs + pad * stepMs, lookup));
      }
    }

    const states = uniqueSorted([...segment, ...extras]);
    return {
      states,
      usableStartMs,
      usableStopMs,
      interpolationPad: extras.length > 0,
    };
  });
}

export function flattenSegmentStates(segments: EphemerisSegment[]): StateVector[] {
  return segments.flatMap((segment) =>
    segment.states.filter(
      (state) => state.timeMs >= segment.usableStartMs && state.timeMs <= segment.usableStopMs,
    ),
  );
}

export { propagateSource };
