import { add, quinticSmoothstep, quinticSmoothstepDerivative, scale, sub } from "./math";
import { propagateSource } from "./propagate";
import type { SourceOmm, StateVector } from "./types";

export function blendQuintic(
  left: SourceOmm,
  right: SourceOmm,
  timeMs: number,
): StateVector {
  const durationSeconds = (right.epochMs - left.epochMs) / 1000;
  if (!(durationSeconds > 0)) {
    throw new Error("Quintic blending requires a positive epoch separation");
  }
  if (timeMs < left.epochMs || timeMs > right.epochMs) {
    throw new Error("Quintic blending is defined only inside the bracketing interval");
  }

  const u = (timeMs - left.epochMs) / (right.epochMs - left.epochMs);
  const weight = quinticSmoothstep(u);
  const weightRate = quinticSmoothstepDerivative(u, durationSeconds);
  const stateA = propagateSource(left, timeMs);
  const stateB = propagateSource(right, timeMs);

  const positionKm = add(scale(stateA.positionKm, 1 - weight), scale(stateB.positionKm, weight));
  const velocityKmS = add(
    add(scale(stateA.velocityKmS, 1 - weight), scale(stateB.velocityKmS, weight)),
    scale(sub(stateB.positionKm, stateA.positionKm), weightRate),
  );

  return {
    timeMs,
    positionKm,
    velocityKmS,
    sourceIds: [left.id, right.id],
    method: "quintic",
    extrapolated: false,
  };
}
