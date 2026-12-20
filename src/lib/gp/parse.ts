import { GP_CSV_COLUMNS, type GpRecord, type NormalizedGp } from "./types";

function toNumber(value: string | number | undefined, field: string): number {
  if (value === undefined || value === "") {
    throw new Error(`Missing numeric OMM field: ${field}`);
  }
  const parsed = typeof value === "number" ? value : Number.parseFloat(value);
  if (!Number.isFinite(parsed)) {
    throw new Error(`Invalid numeric OMM field ${field}: ${value}`);
  }
  return parsed;
}

function optionalNumber(value: string | number | undefined, fallback: number): number {
  if (value === undefined || value === "") {
    return fallback;
  }
  return toNumber(value, "optional");
}

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("OMM record is not an object");
  }
  return value as Record<string, unknown>;
}

function stringifyRaw(raw: Record<string, unknown>): Record<string, string | number> {
  const result: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === "string" || typeof value === "number") {
      result[key] = value;
    }
  }
  return result;
}

export function parseGpJsonPayload(payload: unknown): GpRecord {
  if (typeof payload === "string") {
    throw new Error(`CelesTrak returned a text error: ${payload}`);
  }

  const record = Array.isArray(payload) ? payload[0] : payload;
  const raw = asRecord(record);
  if (!("NORAD_CAT_ID" in raw) || !("EPOCH" in raw) || !("OBJECT_NAME" in raw)) {
    throw new Error("GP JSON is missing required OMM keywords");
  }
  return raw as unknown as GpRecord;
}

function splitCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = "";
  let quoted = false;

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === '"') {
      if (quoted && line[index + 1] === '"') {
        current += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
      continue;
    }
    if (char === "," && !quoted) {
      fields.push(current);
      current = "";
      continue;
    }
    current += char;
  }
  fields.push(current);
  return fields.map((field) => field.trim());
}

export function parseGpCsv(text: string): GpRecord {
  const lines = text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length < 2) {
    throw new Error("GP CSV did not contain a data row");
  }

  const headers = splitCsvLine(lines[0]).map((header) => header.toUpperCase());
  for (const required of ["OBJECT_NAME", "EPOCH", "NORAD_CAT_ID", "MEAN_MOTION"]) {
    if (!headers.includes(required)) {
      throw new Error(`GP CSV is missing column ${required}`);
    }
  }

  const values = splitCsvLine(lines[1]);
  const raw: Record<string, string> = {};
  headers.forEach((header, index) => {
    raw[header] = values[index] ?? "";
  });

  for (const column of GP_CSV_COLUMNS) {
    if (!(column in raw)) {
      raw[column] = "";
    }
  }

  return raw as unknown as GpRecord;
}

export function normalizeGp(raw: GpRecord): NormalizedGp {
  const objectId =
    typeof raw.OBJECT_ID === "string" && raw.OBJECT_ID.trim().length > 0
      ? raw.OBJECT_ID.trim()
      : undefined;

  return {
    noradId: toNumber(raw.NORAD_CAT_ID, "NORAD_CAT_ID"),
    objectName: String(raw.OBJECT_NAME ?? "").trim(),
    objectId,
    epoch: String(raw.EPOCH).trim(),
    meanMotion: toNumber(raw.MEAN_MOTION, "MEAN_MOTION"),
    eccentricity: toNumber(raw.ECCENTRICITY, "ECCENTRICITY"),
    inclination: toNumber(raw.INCLINATION, "INCLINATION"),
    raOfAscNode: toNumber(raw.RA_OF_ASC_NODE, "RA_OF_ASC_NODE"),
    argOfPericenter: toNumber(raw.ARG_OF_PERICENTER, "ARG_OF_PERICENTER"),
    meanAnomaly: toNumber(raw.MEAN_ANOMALY, "MEAN_ANOMALY"),
    bstar: toNumber(raw.BSTAR, "BSTAR"),
    meanMotionDot: toNumber(raw.MEAN_MOTION_DOT, "MEAN_MOTION_DOT"),
    meanMotionDdot: toNumber(raw.MEAN_MOTION_DDOT, "MEAN_MOTION_DDOT"),
    ephemerisType: optionalNumber(raw.EPHEMERIS_TYPE, 0),
    classificationType: String(raw.CLASSIFICATION_TYPE || "U"),
    elementSetNo: optionalNumber(raw.ELEMENT_SET_NO, 0),
    revAtEpoch: optionalNumber(raw.REV_AT_EPOCH, 0),
    centerName: String(raw.CENTER_NAME || "EARTH"),
    refFrame: String(raw.REF_FRAME || "TEME"),
    timeSystem: String(raw.TIME_SYSTEM || "UTC"),
    meanElementTheory: String(raw.MEAN_ELEMENT_THEORY || "SGP4"),
    raw: stringifyRaw(raw as unknown as Record<string, unknown>),
  };
}

export function gpToJsonObject(gp: NormalizedGp): Record<string, string | number> {
  return {
    OBJECT_NAME: gp.objectName,
    OBJECT_ID: gp.objectId ?? "",
    EPOCH: gp.epoch,
    MEAN_MOTION: gp.meanMotion,
    ECCENTRICITY: gp.eccentricity,
    INCLINATION: gp.inclination,
    RA_OF_ASC_NODE: gp.raOfAscNode,
    ARG_OF_PERICENTER: gp.argOfPericenter,
    MEAN_ANOMALY: gp.meanAnomaly,
    EPHEMERIS_TYPE: gp.ephemerisType,
    CLASSIFICATION_TYPE: gp.classificationType,
    NORAD_CAT_ID: gp.noradId,
    ELEMENT_SET_NO: gp.elementSetNo,
    REV_AT_EPOCH: gp.revAtEpoch,
    BSTAR: gp.bstar,
    MEAN_MOTION_DOT: gp.meanMotionDot,
    MEAN_MOTION_DDOT: gp.meanMotionDdot,
  };
}
