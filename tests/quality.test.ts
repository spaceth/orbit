import { describe, expect, it } from "vitest";

import { summarizeQuality } from "@/lib/reconstruction/quality";
import type { DisagreementSample, SourceOmm, StateVector } from "@/lib/reconstruction/types";

function source(id: string, epoch: string): SourceOmm {
  return {
    id,
    noradId: 67683,
    epoch,
    epochMs: Date.parse(`${epoch}Z`),
    revision: 1,
    gp: {
      OBJECT_NAME: "KnackSat-2",
      OBJECT_ID: "1998-067YA",
      EPOCH: epoch,
      MEAN_MOTION: 15.6,
      ECCENTRICITY: 0.0007,
      INCLINATION: 51.6,
      RA_OF_ASC_NODE: 230,
      ARG_OF_PERICENTER: 60,
      MEAN_ANOMALY: 300,
      BSTAR: 0.0001,
      MEAN_MOTION_DOT: 0,
      MEAN_MOTION_DDOT: 0,
      NORAD_CAT_ID: 67683,
      ELEMENT_SET_NO: 999,
      REV_AT_EPOCH: 1,
      CLASSIFICATION_TYPE: "U",
      EPHEMERIS_TYPE: 0,
    },
  };
}

describe("quality summary", () => {
  it("computes disagreement min and max for 100000 samples without spreading the array", () => {
    const left = source("left", "2026-12-12T16:54:32.603328");
    const right = source("right", "2026-12-13T07:59:47.142528");
    const disagreements: DisagreementSample[] = Array.from({ length: 100_000 }, (_, index) => ({
      timeMs: left.epochMs + index * 1000,
      leftId: left.id,
      rightId: right.id,
      positionKm: index === 12 ? 0.125 : index === 99_999 ? 4.5 : 1 + (index % 17) * 0.01,
      velocityKmS: index === 50 ? 0.002 : 0.01,
      radialKm: 0,
      transverseKm: 0,
      normalKm: 0,
    }));
    const states: StateVector[] = [
      {
        timeMs: disagreements[0].timeMs,
        positionKm: { x: 1, y: 0, z: 0 },
        velocityKmS: { x: 0, y: 1, z: 0 },
        sourceIds: [left.id],
        method: "nearest",
        extrapolated: false,
      },
    ];

    const summary = summarizeQuality([left, right], states, disagreements, [], []);
    expect(summary.disagreementSampleCount).toBe(100_000);
    expect(summary.minPositionDisagreementKm).toBe(0.125);
    expect(summary.maxPositionDisagreementKm).toBe(4.5);
    expect(summary.maxVelocityDisagreementKmS).toBe(0.01);
    expect(summary.rmsPositionDisagreementKm).not.toBeNull();
  });
});
