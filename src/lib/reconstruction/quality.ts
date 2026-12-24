import { norm, rtnComponents, sub } from "./math";
import { propagateSource } from "./propagate";
import { sortSources } from "./select";
import type {
  DisagreementSample,
  QualitySummary,
  QualityThresholds,
  SourceOmm,
  StateVector,
} from "./types";

export function measureDisagreement(
  left: SourceOmm,
  right: SourceOmm,
  timeMs: number,
): DisagreementSample {
  const stateA = propagateSource(left, timeMs);
  const stateB = propagateSource(right, timeMs);
  const deltaR = sub(stateB.positionKm, stateA.positionKm);
  const deltaV = sub(stateB.velocityKmS, stateA.velocityKmS);
  const rtn = rtnComponents(stateA.positionKm, stateA.velocityKmS, deltaR);

  return {
    timeMs,
    leftId: left.id,
    rightId: right.id,
    positionKm: norm(deltaR),
    velocityKmS: norm(deltaV),
    radialKm: rtn?.radialKm ?? 0,
    transverseKm: rtn?.transverseKm ?? 0,
    normalKm: rtn?.normalKm ?? 0,
  };
}

function minMax(values: number[]): { min: number; max: number } | null {
  if (values.length === 0) {
    return null;
  }
  let min = values[0];
  let max = values[0];
  for (let index = 1; index < values.length; index += 1) {
    const value = values[index];
    if (value < min) {
      min = value;
    }
    if (value > max) {
      max = value;
    }
  }
  return { min, max };
}

export function summarizeQuality(
  sources: SourceOmm[],
  states: StateVector[],
  disagreements: DisagreementSample[],
  missingIntervals: QualitySummary["missingIntervals"],
  warnings: string[],
): QualitySummary {
  const sorted = sortSources(sources);
  let maxEpochSeparationMs = 0;
  for (let index = 1; index < sorted.length; index += 1) {
    maxEpochSeparationMs = Math.max(
      maxEpochSeparationMs,
      sorted[index].epochMs - sorted[index - 1].epochMs,
    );
  }

  const positions = disagreements.map((sample) => sample.positionKm);
  const velocities = disagreements.map((sample) => sample.velocityKmS);
  const positionRange = minMax(positions);
  const velocityRange = minMax(velocities);
  const rms =
    positions.length === 0
      ? null
      : Math.sqrt(positions.reduce((sum, value) => sum + value * value, 0) / positions.length);

  const extrapolatedDurationMs = states.reduce((sum, state, index) => {
    if (!state.extrapolated || index === 0) {
      return sum;
    }
    return sum + (state.timeMs - states[index - 1].timeMs);
  }, 0);

  const archiveStart = sorted[0]?.epochMs ?? 0;
  const archiveEnd = sorted[sorted.length - 1]?.epochMs ?? 0;
  const firstState = states[0]?.timeMs ?? archiveStart;
  const lastState = states[states.length - 1]?.timeMs ?? archiveEnd;
  const backwardExtrapolationMs = Math.max(0, archiveStart - firstState);
  const forwardExtrapolationMs = Math.max(0, lastState - archiveEnd);
  const propagationIds = new Set(states.flatMap((state) => state.sourceIds));
  const qualityIds = new Set(disagreements.flatMap((sample) => [sample.leftId, sample.rightId]));

  return {
    sourceRecordCount: sources.length,
    retrievedSourceCount: sources.length,
    propagationSourceCount: propagationIds.size,
    qualitySourceCount: qualityIds.size,
    segmentCount: 0,
    stateCount: states.length,
    maxEpochSeparationMs,
    minPositionDisagreementKm: positionRange?.min ?? null,
    maxPositionDisagreementKm: positionRange?.max ?? null,
    rmsPositionDisagreementKm: rms,
    maxVelocityDisagreementKmS: velocityRange?.max ?? null,
    disagreementSampleCount: disagreements.length,
    disagreementStartMs: disagreements[0]?.timeMs ?? null,
    disagreementStopMs: disagreements[disagreements.length - 1]?.timeMs ?? null,
    excludedInvalidSamples: 0,
    sourceSelectionMethod: "adjacent archived OMM pair bracketing each sample",
    extrapolatedDurationMs,
    backwardExtrapolationMs,
    forwardExtrapolationMs,
    extrapolationPerformed: backwardExtrapolationMs > 0 || forwardExtrapolationMs > 0,
    missingIntervals,
    warnings,
  };
}

export function collectIntervalWarnings(
  sources: SourceOmm[],
  thresholds: QualityThresholds,
): string[] {
  const warnings: string[] = [];
  const sorted = sortSources(sources);
  for (let index = 1; index < sorted.length; index += 1) {
    const gap = sorted[index].epochMs - sorted[index - 1].epochMs;
    if (gap > thresholds.maxEpochGapMs) {
      warnings.push(
        `Epoch gap of ${(gap / 3_600_000).toFixed(2)} h between ${sorted[index - 1].epoch} and ${sorted[index].epoch}`,
      );
    }
    if (sorted[index].epoch === sorted[index - 1].epoch && sorted[index].revision !== sorted[index - 1].revision) {
      warnings.push(`Revised records share epoch ${sorted[index].epoch}`);
    }
  }
  return warnings;
}
