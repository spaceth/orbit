import type { StateVector, Vector3Km } from "@/lib/reconstruction/types";

import { EOP_METADATA } from "./eop";
import {
  applyMatrix,
  identityMatrix,
  multiplyMatrices,
  TSOFA,
  transposeMatrix,
  type Matrix3,
  type Vector3,
} from "./sofa";
import { timeScalesFromUtcMs } from "./time";

export const FRAME_TRANSFORM_NAME = "TEME-to-GCRF via ITRS, Astropy/Vallado TEME convention";
export const FRAME_TRANSFORM_VERSION = "orbit-teme-gcrf-1";
export const FRAME_TRANSFORM_LIBRARY = "@tsastro/tsofa 18.1.0 (IAU SOFA 2023-10-11 transcription)";
export const VELOCITY_FINITE_DIFFERENCE_SECONDS = 1;

export interface FrameTransformResult {
  positionKm: Vector3Km;
  velocityKmS: Vector3Km;
  rotation: Matrix3;
}

function asTuple(vector: Vector3Km): Vector3 {
  return [vector.x, vector.y, vector.z];
}

function asVector(tuple: Vector3): Vector3Km {
  return { x: tuple[0], y: tuple[1], z: tuple[2] };
}

/** TEME-to-ITRS rotation using GMST82, polar motion, and no TIO locator. */
export function temeToItrfMatrix(timeMs: number): Matrix3 {
  const scales = timeScalesFromUtcMs(timeMs);
  const gmst = TSOFA.jauGmst82(scales.ut11, scales.ut12);
  const polarMotion = TSOFA.jauPom00(scales.eop.xpRad, scales.eop.ypRad, 0);
  return TSOFA.jauC2tcio(identityMatrix(), gmst, polarMotion);
}

/** GCRS/GCRF-to-ITRS rotation using IAU 2006/2000A, ERA, and polar motion. */
export function gcrfToItrfMatrix(timeMs: number): Matrix3 {
  const scales = timeScalesFromUtcMs(timeMs);
  const celestialToIntermediate = TSOFA.jauC2i06a(scales.tt1, scales.tt2);
  const era = TSOFA.jauEra00(scales.ut11, scales.ut12);
  const tioLocator = TSOFA.jauSp00(scales.tt1, scales.tt2);
  const polarMotion = TSOFA.jauPom00(scales.eop.xpRad, scales.eop.ypRad, tioLocator);
  const cirsToItrf = TSOFA.jauC2tcio(identityMatrix(), era, polarMotion);
  return multiplyMatrices(cirsToItrf, celestialToIntermediate);
}

const rotationCache = new Map<number, Matrix3>();
const ROTATION_CACHE_LIMIT = 4096;

export function temeToGcrfMatrix(timeMs: number): Matrix3 {
  const cached = rotationCache.get(timeMs);
  if (cached) {
    return cached;
  }
  const rotation = multiplyMatrices(transposeMatrix(gcrfToItrfMatrix(timeMs)), temeToItrfMatrix(timeMs));
  if (rotationCache.size >= ROTATION_CACHE_LIMIT) {
    const oldest = rotationCache.keys().next().value;
    if (oldest !== undefined) {
      rotationCache.delete(oldest);
    }
  }
  rotationCache.set(timeMs, rotation);
  return rotation;
}

function rotateState(
  timeMs: number,
  positionKm: Vector3Km,
  velocityKmS: Vector3Km,
): { positionKm: Vector3Km; velocityKmS: Vector3Km; rotation: Matrix3 } {
  const rotation = temeToGcrfMatrix(timeMs);
  const dt = VELOCITY_FINITE_DIFFERENCE_SECONDS;
  const halfDt = dt / 2;
  const forwardRotation = temeToGcrfMatrix(timeMs + halfDt * 1000);
  const backwardRotation = temeToGcrfMatrix(timeMs - halfDt * 1000);
  const forwardPosition = applyMatrix(forwardRotation, [
    positionKm.x + velocityKmS.x * halfDt,
    positionKm.y + velocityKmS.y * halfDt,
    positionKm.z + velocityKmS.z * halfDt,
  ]);
  const backwardPosition = applyMatrix(backwardRotation, [
    positionKm.x - velocityKmS.x * halfDt,
    positionKm.y - velocityKmS.y * halfDt,
    positionKm.z - velocityKmS.z * halfDt,
  ]);

  return {
    positionKm: asVector(applyMatrix(rotation, asTuple(positionKm))),
    velocityKmS: {
      x: (forwardPosition[0] - backwardPosition[0]) / dt,
      y: (forwardPosition[1] - backwardPosition[1]) / dt,
      z: (forwardPosition[2] - backwardPosition[2]) / dt,
    },
    rotation,
  };
}

export function transformTemeToGcrf(
  timeMs: number,
  positionKm: Vector3Km,
  velocityKmS: Vector3Km,
): FrameTransformResult {
  return rotateState(timeMs, positionKm, velocityKmS);
}

export function transformGcrfToTeme(
  timeMs: number,
  positionKm: Vector3Km,
  velocityKmS: Vector3Km,
): FrameTransformResult {
  const inverse = transposeMatrix(temeToGcrfMatrix(timeMs));
  const dt = VELOCITY_FINITE_DIFFERENCE_SECONDS;
  const halfDt = dt / 2;
  const forward = transposeMatrix(temeToGcrfMatrix(timeMs + halfDt * 1000));
  const backward = transposeMatrix(temeToGcrfMatrix(timeMs - halfDt * 1000));
  const forwardPosition = applyMatrix(forward, [
    positionKm.x + velocityKmS.x * halfDt,
    positionKm.y + velocityKmS.y * halfDt,
    positionKm.z + velocityKmS.z * halfDt,
  ]);
  const backwardPosition = applyMatrix(backward, [
    positionKm.x - velocityKmS.x * halfDt,
    positionKm.y - velocityKmS.y * halfDt,
    positionKm.z - velocityKmS.z * halfDt,
  ]);
  return {
    positionKm: asVector(applyMatrix(inverse, asTuple(positionKm))),
    velocityKmS: {
      x: (forwardPosition[0] - backwardPosition[0]) / dt,
      y: (forwardPosition[1] - backwardPosition[1]) / dt,
      z: (forwardPosition[2] - backwardPosition[2]) / dt,
    },
    rotation: inverse,
  };
}

export function transformStateTemeToGcrf(state: StateVector): StateVector {
  const transformed = transformTemeToGcrf(state.timeMs, state.positionKm, state.velocityKmS);
  return {
    ...state,
    positionKm: transformed.positionKm,
    velocityKmS: transformed.velocityKmS,
  };
}

export function transformStatesTemeToGcrf(
  states: StateVector[],
  options?: { onProgress?: (done: number, total: number) => void; shouldCancel?: () => boolean },
): StateVector[] {
  const transformed: StateVector[] = [];
  for (let index = 0; index < states.length; index += 1) {
    if (options?.shouldCancel?.()) {
      throw new Error("Generation cancelled");
    }
    transformed.push(transformStateTemeToGcrf(states[index]));
    options?.onProgress?.(index + 1, states.length);
  }
  return transformed;
}

export function frameTransformProvenance(): {
  name: string;
  version: string;
  library: string;
  eopSource: string;
  eopExtractedAt: string;
  eopCoverageMjd: [number, number];
  leapSecondSource: string;
  velocityMethod: string;
} {
  return {
    name: FRAME_TRANSFORM_NAME,
    version: FRAME_TRANSFORM_VERSION,
    library: FRAME_TRANSFORM_LIBRARY,
    eopSource: `${EOP_METADATA.source} extracted ${EOP_METADATA.extractedAt}`,
    eopExtractedAt: EOP_METADATA.extractedAt,
    eopCoverageMjd: [EOP_METADATA.startMjd, EOP_METADATA.endMjd],
    leapSecondSource: "IAU SOFA / TSOFA leap-second table, TAI-UTC = 37 s from 2017-01-01",
    velocityMethod: `symmetric finite difference of the time-dependent rotation, dt = ${VELOCITY_FINITE_DIFFERENCE_SECONDS} s`,
  };
}
