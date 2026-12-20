import { json2satrec, propagate, type SatRec } from "satellite.js";

import type { SourceOmm, StateVector, Vector3Km } from "./types";

const satrecCache = new Map<string, SatRec>();

export function satrecFromSource(source: SourceOmm): SatRec {
  const cached = satrecCache.get(source.id);
  if (cached) {
    return cached;
  }

  const satrec = json2satrec({
    OBJECT_NAME: source.gp.OBJECT_NAME,
    OBJECT_ID: source.gp.OBJECT_ID ?? "",
    EPOCH: source.gp.EPOCH,
    MEAN_MOTION: source.gp.MEAN_MOTION,
    ECCENTRICITY: source.gp.ECCENTRICITY,
    INCLINATION: source.gp.INCLINATION,
    RA_OF_ASC_NODE: source.gp.RA_OF_ASC_NODE,
    ARG_OF_PERICENTER: source.gp.ARG_OF_PERICENTER,
    MEAN_ANOMALY: source.gp.MEAN_ANOMALY,
    EPHEMERIS_TYPE: 0,
    CLASSIFICATION_TYPE: source.gp.CLASSIFICATION_TYPE === "C" ? "C" : "U",
    NORAD_CAT_ID: source.gp.NORAD_CAT_ID,
    ELEMENT_SET_NO: source.gp.ELEMENT_SET_NO,
    REV_AT_EPOCH: source.gp.REV_AT_EPOCH,
    BSTAR: source.gp.BSTAR,
    MEAN_MOTION_DOT: source.gp.MEAN_MOTION_DOT,
    MEAN_MOTION_DDOT: source.gp.MEAN_MOTION_DDOT,
  });

  if (satrec.error) {
    throw new Error(`SGP4 initialization failed for ${source.id}: ${satrec.error}`);
  }

  satrecCache.set(source.id, satrec);
  return satrec;
}

export function propagateSource(source: SourceOmm, timeMs: number): {
  positionKm: Vector3Km;
  velocityKmS: Vector3Km;
} {
  const result = propagate(satrecFromSource(source), new Date(timeMs));
  if (!result?.position || !result.velocity) {
    throw new Error(`SGP4 propagation failed for ${source.id} at ${new Date(timeMs).toISOString()}`);
  }
  return {
    positionKm: {
      x: result.position.x,
      y: result.position.y,
      z: result.position.z,
    },
    velocityKmS: {
      x: result.velocity.x,
      y: result.velocity.y,
      z: result.velocity.z,
    },
  };
}

export function stateFromSource(
  source: SourceOmm,
  timeMs: number,
  method: StateVector["method"],
  extrapolated: boolean,
): StateVector {
  const propagated = propagateSource(source, timeMs);
  return {
    timeMs,
    positionKm: propagated.positionKm,
    velocityKmS: propagated.velocityKmS,
    sourceIds: [source.id],
    method,
    extrapolated,
  };
}

export function clearSatrecCache(): void {
  satrecCache.clear();
}
