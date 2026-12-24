import { blendQuintic } from "./blend";
import { buildOemSegments, type EphemerisSegment } from "./boundaries";
import { collectIntervalWarnings, measureDisagreement, summarizeQuality } from "./quality";
import { propagateSource, stateFromSource } from "./propagate";
import { findBracketingRecords, selectNearestEpoch, selectPreviousEpoch, sortSources } from "./select";
import {
  DEFAULT_QUALITY_THRESHOLDS,
  type DisagreementSample,
  type QualitySummary,
  type QualityThresholds,
  type ReconstructionMethod,
  type SourceOmm,
  type StateVector,
} from "./types";

export interface GenerateOptions {
  method: ReconstructionMethod;
  startMs: number;
  endMs: number;
  stepMs: number;
  allowExtrapolation?: boolean;
  knowledgeCutoffIso?: string;
  thresholds?: QualityThresholds;
  onProgress?: (done: number, total: number) => void;
  shouldCancel?: () => boolean;
}

export interface GenerateResult {
  states: StateVector[];
  segments: StateVector[][];
  oemSegments: EphemerisSegment[];
  quality: QualitySummary;
  disagreements: DisagreementSample[];
}

const MAX_STATES = 500_000;

function filterByKnowledge(records: SourceOmm[], cutoffIso?: string): SourceOmm[] {
  if (!cutoffIso) {
    return records;
  }
  return records.filter((record) => !record.firstSeenAt || record.firstSeenAt <= cutoffIso);
}

function isExtrapolated(records: SourceOmm[], timeMs: number): boolean {
  const sorted = sortSources(records);
  return timeMs < sorted[0].epochMs || timeMs > sorted[sorted.length - 1].epochMs;
}

export function estimateStateCount(startMs: number, endMs: number, stepMs: number): number {
  if (!(stepMs > 0) || endMs < startMs) {
    return 0;
  }
  return Math.floor((endMs - startMs) / stepMs) + 1;
}

export function generateEphemeris(records: SourceOmm[], options: GenerateOptions): GenerateResult {
  const sources = sortSources(filterByKnowledge(records, options.knowledgeCutoffIso));
  if (sources.length === 0) {
    throw new Error("No archived OMM records are available for this request");
  }
  if (!(options.stepMs > 0)) {
    throw new Error("Sampling interval must be positive");
  }
  if (options.endMs < options.startMs) {
    throw new Error("End time must be after start time");
  }

  const total = estimateStateCount(options.startMs, options.endMs, options.stepMs);
  if (total > MAX_STATES) {
    throw new Error(`Requested ${total} state vectors exceeds the ${MAX_STATES} limit`);
  }

  const thresholds = options.thresholds ?? DEFAULT_QUALITY_THRESHOLDS;
  const warnings = collectIntervalWarnings(sources, thresholds);
  const missingIntervals: QualitySummary["missingIntervals"] = [];
  const states: StateVector[] = [];
  const disagreements: DisagreementSample[] = [];
  const archiveStart = sources[0].epochMs;
  const archiveEnd = sources[sources.length - 1].epochMs;

  if (!options.allowExtrapolation && (options.startMs < archiveStart || options.endMs > archiveEnd)) {
    throw new Error("Requested interval is outside the available archive coverage");
  }

  for (let index = 0; index < total; index += 1) {
    if (options.shouldCancel?.()) {
      throw new Error("Generation cancelled");
    }

    const timeMs = options.startMs + index * options.stepMs;
    const extrapolated = isExtrapolated(sources, timeMs);

    try {
      if (options.method === "nearest") {
        const source = selectNearestEpoch(sources, timeMs);
        states.push(stateFromSource(source, timeMs, "nearest", extrapolated));
      } else if (options.method === "previous") {
        const source = selectPreviousEpoch(sources, timeMs);
        if (!source) {
          if (!options.allowExtrapolation) {
            throw new Error("No previous OMM is available");
          }
          states.push(stateFromSource(sources[0], timeMs, "previous", true));
        } else {
          states.push(stateFromSource(source, timeMs, "previous", extrapolated));
        }
      } else {
        const bracket = findBracketingRecords(sources, timeMs);
        if (!bracket) {
          if (!options.allowExtrapolation) {
            throw new Error("Missing bracketing OMM records");
          }
          const source = selectNearestEpoch(sources, timeMs);
          states.push(stateFromSource(source, timeMs, "quintic", true));
        } else if (bracket.left.id === bracket.right.id) {
          states.push(stateFromSource(bracket.left, timeMs, "quintic", false));
        } else {
          const gap = bracket.right.epochMs - bracket.left.epochMs;
          if (gap > thresholds.maxEpochGapMs) {
            missingIntervals.push({
              startMs: bracket.left.epochMs,
              endMs: bracket.right.epochMs,
              reason: "excessive-gap",
            });
            warnings.push("Quintic blending skipped an excessive epoch gap");
            states.push(stateFromSource(selectNearestEpoch(sources, timeMs), timeMs, "quintic", false));
          } else {
            states.push(blendQuintic(bracket.left, bracket.right, timeMs));
          }
        }
      }

      const bracket = findBracketingRecords(sources, timeMs);
      if (bracket && bracket.left.id !== bracket.right.id) {
        const sample = measureDisagreement(bracket.left, bracket.right, timeMs);
        disagreements.push(sample);
        if (
          sample.positionKm > thresholds.maneuverPositionKm ||
          sample.velocityKmS > thresholds.maneuverVelocityKmS
        ) {
          warnings.push(
            `Large model disagreement at ${new Date(timeMs).toISOString()} (not proof of a maneuver)`,
          );
        }
      }
    } catch (error) {
      missingIntervals.push({
        startMs: timeMs,
        endMs: timeMs,
        reason: error instanceof Error ? error.message : "propagation-failed",
      });
      throw error;
    }

    options.onProgress?.(index + 1, total);
  }

  const segments = splitDiscontinuousSegments(states);
  const oemSegments = buildOemSegments(segments, sources, options.stepMs);
  const quality = summarizeQuality(sources, states, disagreements, missingIntervals, [...new Set(warnings)]);
  quality.segmentCount = oemSegments.length;
  quality.sourceSelectionMethod = options.method;
  return {
    states,
    segments,
    oemSegments,
    disagreements,
    quality,
  };
}

export function splitDiscontinuousSegments(states: StateVector[]): StateVector[][] {
  if (states.length === 0) {
    return [];
  }
  const segments: StateVector[][] = [[states[0]]];
  for (let index = 1; index < states.length; index += 1) {
    const previous = states[index - 1];
    const current = states[index];
    const sameSources =
      previous.sourceIds.length === current.sourceIds.length &&
      previous.sourceIds.every((id, sourceIndex) => id === current.sourceIds[sourceIndex]);
    if (!sameSources || previous.method !== current.method) {
      segments.push([current]);
    } else {
      segments[segments.length - 1].push(current);
    }
  }
  return segments;
}

export function defaultStepSeconds(meanMotion: number): number {
  if (meanMotion > 0.98 && meanMotion < 1.03) {
    return 300;
  }
  if (meanMotion < 6) {
    return 120;
  }
  return 30;
}

export function estimateOemBytes(stateCount: number): number {
  return 1200 + stateCount * 96;
}

export { propagateSource };
