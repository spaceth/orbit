import { json2satrec } from "satellite.js";

import { parseGpEpoch } from "./epoch";
import { gpToJsonObject } from "./parse";
import type { NormalizedGp } from "./types";

export interface ValidationResult {
  ok: boolean;
  status: "valid" | "invalid" | "incompatible";
  errors: string[];
}

const STALE_MS = 14 * 24 * 60 * 60 * 1000;

export function validateNormalizedGp(
  gp: NormalizedGp,
  expectedNoradId?: number,
): ValidationResult {
  const errors: string[] = [];

  if (!Number.isInteger(gp.noradId) || gp.noradId < 1) {
    errors.push("NORAD catalog ID is invalid");
  }
  if (expectedNoradId !== undefined && gp.noradId !== expectedNoradId) {
    errors.push(`NORAD catalog ID ${gp.noradId} does not match requested ${expectedNoradId}`);
  }
  if (!gp.objectName) {
    errors.push("OBJECT_NAME is missing");
  }

  try {
    parseGpEpoch(gp.epoch);
  } catch (error) {
    errors.push(error instanceof Error ? error.message : "Invalid epoch");
  }

  if (!(gp.meanMotion > 0) || gp.meanMotion > 20) {
    errors.push("MEAN_MOTION is outside the supported SGP4 range");
  }
  if (!(gp.eccentricity >= 0) || gp.eccentricity >= 1) {
    errors.push("ECCENTRICITY must be in [0, 1)");
  }
  if (gp.inclination < 0 || gp.inclination > 180) {
    errors.push("INCLINATION must be in [0, 180]");
  }
  if (gp.meanElementTheory !== "SGP4" && gp.meanElementTheory !== "SGP") {
    errors.push(`Unsupported mean element theory: ${gp.meanElementTheory}`);
  }
  if (gp.refFrame !== "TEME") {
    errors.push(`Unsupported reference frame: ${gp.refFrame}`);
  }
  if (gp.timeSystem !== "UTC") {
    errors.push(`Unsupported time system: ${gp.timeSystem}`);
  }
  if (gp.ephemerisType !== 0) {
    errors.push(`Unsupported ephemeris type: ${gp.ephemerisType}`);
  }

  if (errors.length > 0) {
    return { ok: false, status: "invalid", errors };
  }

  try {
    const satrec = json2satrec({
      OBJECT_NAME: gp.objectName,
      OBJECT_ID: gp.objectId ?? "",
      EPOCH: gp.epoch,
      MEAN_MOTION: gp.meanMotion,
      ECCENTRICITY: gp.eccentricity,
      INCLINATION: gp.inclination,
      RA_OF_ASC_NODE: gp.raOfAscNode,
      ARG_OF_PERICENTER: gp.argOfPericenter,
      MEAN_ANOMALY: gp.meanAnomaly,
      EPHEMERIS_TYPE: 0,
      CLASSIFICATION_TYPE: gp.classificationType === "C" ? "C" : "U",
      NORAD_CAT_ID: gp.noradId,
      ELEMENT_SET_NO: gp.elementSetNo,
      REV_AT_EPOCH: gp.revAtEpoch,
      BSTAR: gp.bstar,
      MEAN_MOTION_DOT: gp.meanMotionDot,
      MEAN_MOTION_DDOT: gp.meanMotionDdot,
    });
    if (satrec.error) {
      return {
        ok: false,
        status: "incompatible",
        errors: [`satellite.js rejected the record with error ${satrec.error}`],
      };
    }
  } catch (error) {
    return {
      ok: false,
      status: "incompatible",
      errors: [error instanceof Error ? error.message : "SGP4 initialization failed"],
    };
  }

  return { ok: true, status: "valid", errors: [] };
}

export function isStaleEpoch(epoch: string, nowMs = Date.now()): boolean {
  const parsed = parseGpEpoch(epoch);
  return nowMs - Math.floor(parsed.unixMicroseconds / 1000) > STALE_MS;
}

export function looksDecayed(message: string): boolean {
  const text = message.toLowerCase();
  return text.includes("decay") || text.includes("no gp data found") || text.includes("not found");
}

export function toSatelliteJsObject(gp: NormalizedGp) {
  return gpToJsonObject(gp);
}
