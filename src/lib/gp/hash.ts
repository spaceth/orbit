import type { NormalizedGp } from "./types";

function canonicalNumber(value: number): string {
  return Number(value).toPrecision(15);
}

/** Deterministic hash input over normalized orbital elements, not ELEMENT_SET_NO. */
export function canonicalElementsPayload(gp: NormalizedGp): string {
  return [
    gp.noradId,
    gp.epoch,
    canonicalNumber(gp.meanMotion),
    canonicalNumber(gp.eccentricity),
    canonicalNumber(gp.inclination),
    canonicalNumber(gp.raOfAscNode),
    canonicalNumber(gp.argOfPericenter),
    canonicalNumber(gp.meanAnomaly),
    canonicalNumber(gp.bstar),
    canonicalNumber(gp.meanMotionDot),
    canonicalNumber(gp.meanMotionDdot),
    gp.ephemerisType,
    gp.classificationType,
    gp.meanElementTheory,
    gp.refFrame,
    gp.timeSystem,
  ].join("|");
}

export async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export async function hashElements(gp: NormalizedGp): Promise<string> {
  return sha256Hex(canonicalElementsPayload(gp));
}

export async function hashRawSource(raw: string): Promise<string> {
  return sha256Hex(raw);
}
