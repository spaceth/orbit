import { describe, expect, it } from "vitest";

import { blendQuintic } from "@/lib/reconstruction/blend";
import { generateEphemeris } from "@/lib/reconstruction/generate";
import { quinticSmoothstep, quinticSmoothstepDerivative } from "@/lib/reconstruction/math";
import { propagateSource } from "@/lib/reconstruction/propagate";
import { findBracketingRecords, selectNearestEpoch, selectPreviousEpoch } from "@/lib/reconstruction/select";
import type { SourceOmm } from "@/lib/reconstruction/types";

function source(id: string, epoch: string, meanAnomaly: number): SourceOmm {
  const epochMs = Date.parse(`${epoch}Z`);
  return {
    id,
    noradId: 58016,
    epoch,
    epochMs,
    revision: 1,
    gp: {
      OBJECT_NAME: "THEOS-2 (T2V)",
      OBJECT_ID: "2023-155A",
      EPOCH: epoch,
      MEAN_MOTION: 14.81692843,
      ECCENTRICITY: 0.0001558,
      INCLINATION: 97.9014,
      RA_OF_ASC_NODE: 62.5323,
      ARG_OF_PERICENTER: 91.4682,
      MEAN_ANOMALY: meanAnomaly,
      BSTAR: 0.00003491,
      MEAN_MOTION_DOT: 0.00000223,
      MEAN_MOTION_DDOT: 0,
      NORAD_CAT_ID: 58016,
      ELEMENT_SET_NO: 999,
      REV_AT_EPOCH: 17296,
      CLASSIFICATION_TYPE: "U",
      EPHEMERIS_TYPE: 0,
    },
  };
}

describe("orbital reconstruction", () => {
  const a = source("a", "2026-12-20T00:00:00.000000", 10);
  const b = source("b", "2026-12-20T06:00:00.000000", 20);

  it("propagates forward and backward from an OMM epoch", () => {
    const epoch = propagateSource(a, a.epochMs);
    const later = propagateSource(a, a.epochMs + 60_000);
    const earlier = propagateSource(a, a.epochMs - 60_000);
    expect(epoch.positionKm.x).not.toBe(later.positionKm.x);
    expect(earlier.positionKm.x).not.toBe(epoch.positionKm.x);
  });

  it("selects the nearest epoch with a deterministic tie break", () => {
    const mid = (a.epochMs + b.epochMs) / 2;
    expect(selectNearestEpoch([a, b], a.epochMs + 1000).id).toBe("a");
    expect(selectNearestEpoch([a, b], mid).id).toBe("a");
    expect(selectPreviousEpoch([a, b], b.epochMs - 1)?.id).toBe("a");
  });

  it("prefers the higher revision when epochs match", () => {
    const older = { ...a, id: "rev-1", revision: 1 };
    const newer = { ...a, id: "rev-2", revision: 2 };
    expect(selectNearestEpoch([older, newer], a.epochMs).id).toBe("rev-2");
    expect(selectPreviousEpoch([older, newer], a.epochMs)?.id).toBe("rev-2");
    const bracket = findBracketingRecords([older, newer, b], a.epochMs + 1000);
    expect(bracket?.left.id).toBe("rev-2");
    expect(bracket?.right.id).toBe("b");
  });

  it("preserves SGP4 position and velocity at quintic endpoints", () => {
    const start = blendQuintic(a, b, a.epochMs);
    const stop = blendQuintic(a, b, b.epochMs);
    const sgp4Start = propagateSource(a, a.epochMs);
    const sgp4Stop = propagateSource(b, b.epochMs);
    expect(start.positionKm.x).toBeCloseTo(sgp4Start.positionKm.x, 9);
    expect(start.velocityKmS.x).toBeCloseTo(sgp4Start.velocityKmS.x, 9);
    expect(stop.positionKm.y).toBeCloseTo(sgp4Stop.positionKm.y, 9);
    expect(stop.velocityKmS.y).toBeCloseTo(sgp4Stop.velocityKmS.y, 9);
  });

  it("includes the mandatory velocity correction", () => {
    const t = a.epochMs + 2 * 60 * 60 * 1000;
    const blended = blendQuintic(a, b, t);
    const dt = 0.5;
    const left = blendQuintic(a, b, t - dt * 1000);
    const right = blendQuintic(a, b, t + dt * 1000);
    const numericalVx = (right.positionKm.x - left.positionKm.x) / (2 * dt);
    expect(blended.velocityKmS.x).toBeCloseTo(numericalVx, 3);
  });

  it("uses the analytic smoothstep derivative", () => {
    expect(quinticSmoothstep(0)).toBe(0);
    expect(quinticSmoothstep(1)).toBe(1);
    expect(quinticSmoothstepDerivative(0, 10)).toBe(0);
    expect(quinticSmoothstepDerivative(1, 10)).toBe(0);
  });

  it("refuses requests outside archive coverage by default", () => {
    expect(() =>
      generateEphemeris([a, b], {
        method: "nearest",
        startMs: a.epochMs - 60_000,
        endMs: a.epochMs,
        stepMs: 30_000,
      }),
    ).toThrow(/outside the available archive/);
  });
});
