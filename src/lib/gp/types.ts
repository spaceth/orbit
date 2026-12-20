/** CelesTrak GP / CCSDS OMM keyword record. Values may arrive as strings. */
export interface GpRecord {
  OBJECT_NAME: string;
  OBJECT_ID?: string;
  EPOCH: string;
  MEAN_MOTION: string | number;
  ECCENTRICITY: string | number;
  INCLINATION: string | number;
  RA_OF_ASC_NODE: string | number;
  ARG_OF_PERICENTER: string | number;
  MEAN_ANOMALY: string | number;
  EPHEMERIS_TYPE?: string | number;
  CLASSIFICATION_TYPE?: string;
  NORAD_CAT_ID: string | number;
  ELEMENT_SET_NO?: string | number;
  REV_AT_EPOCH?: string | number;
  BSTAR: string | number;
  MEAN_MOTION_DOT: string | number;
  MEAN_MOTION_DDOT: string | number;
  CENTER_NAME?: string;
  REF_FRAME?: string;
  TIME_SYSTEM?: string;
  MEAN_ELEMENT_THEORY?: string;
  [key: string]: string | number | undefined;
}

export interface NormalizedGp {
  noradId: number;
  objectName: string;
  objectId?: string;
  epoch: string;
  meanMotion: number;
  eccentricity: number;
  inclination: number;
  raOfAscNode: number;
  argOfPericenter: number;
  meanAnomaly: number;
  bstar: number;
  meanMotionDot: number;
  meanMotionDdot: number;
  ephemerisType: number;
  classificationType: string;
  elementSetNo: number;
  revAtEpoch: number;
  centerName: string;
  refFrame: string;
  timeSystem: string;
  meanElementTheory: string;
  raw: Record<string, string | number>;
}

export const GP_CSV_COLUMNS = [
  "OBJECT_NAME",
  "OBJECT_ID",
  "EPOCH",
  "MEAN_MOTION",
  "ECCENTRICITY",
  "INCLINATION",
  "RA_OF_ASC_NODE",
  "ARG_OF_PERICENTER",
  "MEAN_ANOMALY",
  "EPHEMERIS_TYPE",
  "CLASSIFICATION_TYPE",
  "NORAD_CAT_ID",
  "ELEMENT_SET_NO",
  "REV_AT_EPOCH",
  "BSTAR",
  "MEAN_MOTION_DOT",
  "MEAN_MOTION_DDOT",
] as const;
