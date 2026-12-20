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
    positionKm: norm(deltaR),
    velocityKmS: norm(deltaV),
    radialKm: rtn?.radialKm ?? 0,
    transverseKm: rtn?.transverseKm ?? 0,
    normalKm: rtn?.normalKm ?? 0,
  };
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

  return {
    sourceRecordCount: sources.length,
    stateCount: states.length,
    maxEpochSeparationMs,
    minPositionDisagreementKm: positions.length ? Math.min(...positions) : null,
    maxPositionDisagreementKm: positions.length ? Math.max(...positions) : null,
    rmsPositionDisagreementKm: rms,
    maxVelocityDisagreementKmS: velocities.length ? Math.max(...velocities) : null,
    extrapolatedDurationMs,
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
