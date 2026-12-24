import { describe, expect, it } from "vitest";

import fixtures from "./fixtures/teme-gcrf-astropy.json";
import {
  temeToGcrfMatrix,
  transformGcrfToTeme,
  transformTemeToGcrf,
} from "@/lib/frames/teme-gcrf";
import { propagateSource } from "@/lib/reconstruction/propagate";
import { measureDisagreement } from "@/lib/reconstruction/quality";
import type { SourceOmm } from "@/lib/reconstruction/types";

function hypot3(values: number[]): number {
  return Math.hypot(values[0], values[1], values[2]);
}

function identityResidual(matrix: number[][]): number {
  let max = 0;
  for (let i = 0; i < 3; i += 1) {
    for (let j = 0; j < 3; j += 1) {
      const value =
        matrix[0][i] * matrix[0][j] + matrix[1][i] * matrix[1][j] + matrix[2][i] * matrix[2][j];
      max = Math.max(max, Math.abs(value - (i === j ? 1 : 0)));
    }
  }
  return max;
}

function determinant(matrix: number[][]): number {
  return (
    matrix[0][0] * (matrix[1][1] * matrix[2][2] - matrix[1][2] * matrix[2][1]) -
    matrix[0][1] * (matrix[1][0] * matrix[2][2] - matrix[1][2] * matrix[2][0]) +
    matrix[0][2] * (matrix[1][0] * matrix[2][1] - matrix[1][1] * matrix[2][0])
  );
}

describe("TEME to GCRF transformation", () => {
  it("matches independent Astropy fixtures within 1 m and 1 mm/s", () => {
    const positionResiduals: number[] = [];
    const velocityResiduals: number[] = [];

    for (const fixture of fixtures.cases) {
      const timeMs = Date.parse(`${fixture.utc}Z`);
      const transformed = transformTemeToGcrf(
        timeMs,
        { x: fixture.positionKm[0], y: fixture.positionKm[1], z: fixture.positionKm[2] },
        { x: fixture.velocityKmS[0], y: fixture.velocityKmS[1], z: fixture.velocityKmS[2] },
      );
      const positionResidualM =
        hypot3([
          transformed.positionKm.x - fixture.gcrfPositionKm[0],
          transformed.positionKm.y - fixture.gcrfPositionKm[1],
          transformed.positionKm.z - fixture.gcrfPositionKm[2],
        ]) * 1000;
      const velocityResidualMmS =
        hypot3([
          transformed.velocityKmS.x - fixture.gcrfVelocityKmS[0],
          transformed.velocityKmS.y - fixture.gcrfVelocityKmS[1],
          transformed.velocityKmS.z - fixture.gcrfVelocityKmS[2],
        ]) * 1_000_000;
      positionResiduals.push(positionResidualM);
      velocityResiduals.push(velocityResidualMmS);
      expect(positionResidualM).toBeLessThan(1);
      expect(velocityResidualMmS).toBeLessThan(1);

      const rotation = temeToGcrfMatrix(timeMs);
      expect(identityResidual(rotation)).toBeLessThan(1e-12);
      expect(Math.abs(determinant(rotation) - 1)).toBeLessThan(1e-12);
      const temeNorm = hypot3(fixture.positionKm);
      const gcrfNorm = hypot3([
        transformed.positionKm.x,
        transformed.positionKm.y,
        transformed.positionKm.z,
      ]);
      expect(Math.abs(temeNorm - gcrfNorm)).toBeLessThan(1e-9);

      const roundTrip = transformGcrfToTeme(timeMs, transformed.positionKm, transformed.velocityKmS);
      expect(
        hypot3([
          roundTrip.positionKm.x - fixture.positionKm[0],
          roundTrip.positionKm.y - fixture.positionKm[1],
          roundTrip.positionKm.z - fixture.positionKm[2],
        ]) * 1000,
      ).toBeLessThan(0.01);
    }

    const rms = (values: number[]) => Math.sqrt(values.reduce((sum, value) => sum + value * value, 0) / values.length);
    expect(Math.max(...positionResiduals)).toBeLessThan(1);
    expect(rms(positionResiduals)).toBeLessThan(1);
    expect(Math.max(...velocityResiduals)).toBeLessThan(1);
    expect(rms(velocityResiduals)).toBeLessThan(1);
  });

  it("preserves adjacent-model position disagreement after the rotation", () => {
    const left: SourceOmm = {
      id: "a",
      noradId: 58016,
      epoch: "2026-12-20T00:00:00.000000",
      epochMs: Date.parse("2026-12-20T00:00:00Z"),
      revision: 1,
      gp: {
        OBJECT_NAME: "THEOS-2",
        OBJECT_ID: "2023-155A",
        EPOCH: "2026-12-20T00:00:00.000000",
        MEAN_MOTION: 14.81692843,
        ECCENTRICITY: 0.0001558,
        INCLINATION: 97.9014,
        RA_OF_ASC_NODE: 62.5323,
        ARG_OF_PERICENTER: 91.4682,
        MEAN_ANOMALY: 10,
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
    const right: SourceOmm = {
      ...left,
      id: "b",
      epoch: "2026-12-20T06:00:00.000000",
      epochMs: Date.parse("2026-12-20T06:00:00Z"),
      gp: { ...left.gp, EPOCH: "2026-12-20T06:00:00.000000", MEAN_ANOMALY: 20 },
    };
    const timeMs = left.epochMs + 3 * 60 * 60 * 1000;
    const teme = measureDisagreement(left, right, timeMs);
    const leftState = propagateSource(left, timeMs);
    const rightState = propagateSource(right, timeMs);
    const leftGcrf = transformTemeToGcrf(timeMs, leftState.positionKm, leftState.velocityKmS);
    const rightGcrf = transformTemeToGcrf(timeMs, rightState.positionKm, rightState.velocityKmS);
    const gcrf = hypot3([
      rightGcrf.positionKm.x - leftGcrf.positionKm.x,
      rightGcrf.positionKm.y - leftGcrf.positionKm.y,
      rightGcrf.positionKm.z - leftGcrf.positionKm.z,
    ]);
    expect(Math.abs(gcrf - teme.positionKm)).toBeLessThan(1e-9);
  });
});
