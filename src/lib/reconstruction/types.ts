export type ReconstructionMethod = "nearest" | "quintic" | "previous";

export interface Vector3Km {
  x: number;
  y: number;
  z: number;
}

export interface StateVector {
  timeMs: number;
  positionKm: Vector3Km;
  velocityKmS: Vector3Km;
  sourceIds: string[];
  method: ReconstructionMethod;
  extrapolated: boolean;
}

export interface SourceOmm {
  id: string;
  noradId: number;
  epoch: string;
  epochMs: number;
  firstSeenAt?: string;
  revision: number;
  elementsHash?: string;
  gp: {
    OBJECT_NAME: string;
    OBJECT_ID?: string;
    EPOCH: string;
    MEAN_MOTION: number;
    ECCENTRICITY: number;
    INCLINATION: number;
    RA_OF_ASC_NODE: number;
    ARG_OF_PERICENTER: number;
    MEAN_ANOMALY: number;
    BSTAR: number;
    MEAN_MOTION_DOT: number;
    MEAN_MOTION_DDOT: number;
    NORAD_CAT_ID: number;
    ELEMENT_SET_NO: number;
    REV_AT_EPOCH: number;
    CLASSIFICATION_TYPE: string;
    EPHEMERIS_TYPE: number;
  };
}

export interface QualityThresholds {
  maxEpochGapMs: number;
  maneuverPositionKm: number;
  maneuverVelocityKmS: number;
}

export const DEFAULT_QUALITY_THRESHOLDS: QualityThresholds = {
  maxEpochGapMs: 3 * 24 * 60 * 60 * 1000,
  maneuverPositionKm: 50,
  maneuverVelocityKmS: 0.05,
};

export interface DisagreementSample {
  timeMs: number;
  leftId: string;
  rightId: string;
  positionKm: number;
  velocityKmS: number;
  radialKm: number;
  transverseKm: number;
  normalKm: number;
}

export interface QualitySummary {
  sourceRecordCount: number;
  retrievedSourceCount: number;
  propagationSourceCount: number;
  qualitySourceCount: number;
  segmentCount: number;
  stateCount: number;
  maxEpochSeparationMs: number;
  minPositionDisagreementKm: number | null;
  maxPositionDisagreementKm: number | null;
  rmsPositionDisagreementKm: number | null;
  maxVelocityDisagreementKmS: number | null;
  disagreementSampleCount: number;
  disagreementStartMs: number | null;
  disagreementStopMs: number | null;
  excludedInvalidSamples: number;
  sourceSelectionMethod: string;
  extrapolatedDurationMs: number;
  backwardExtrapolationMs: number;
  forwardExtrapolationMs: number;
  extrapolationPerformed: boolean;
  missingIntervals: Array<{ startMs: number; endMs: number; reason: string }>;
  warnings: string[];
}
