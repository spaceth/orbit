import { describe, expect, it } from "vitest";

import { parseOemKvn } from "@/lib/oem/parse";
import { serializeOem } from "@/lib/oem/serialize";
import { generateEphemeris } from "@/lib/reconstruction/generate";
import { transformStatesTemeToGcrf } from "@/lib/frames/teme-gcrf";
import type { SourceOmm } from "@/lib/reconstruction/types";

function source(id: string, epoch: string, meanAnomaly: number): SourceOmm {
  return {
    id,
    noradId: 67683,
    epoch,
    epochMs: Date.parse(`${epoch}Z`),
    revision: 1,
    elementsHash: id,
    gp: {
      OBJECT_NAME: "KnackSat-2",
      OBJECT_ID: "1998-067YA",
      EPOCH: epoch,
      MEAN_MOTION: 15.67932179,
      ECCENTRICITY: 0.00076644,
      INCLINATION: 51.6239,
      RA_OF_ASC_NODE: 235.6372,
      ARG_OF_PERICENTER: 133.3699,
      MEAN_ANOMALY: meanAnomaly,
      BSTAR: 0.00057463223,
      MEAN_MOTION_DOT: 0.00064827,
      MEAN_MOTION_DDOT: 0,
      NORAD_CAT_ID: 67683,
      ELEMENT_SET_NO: 999,
      REV_AT_EPOCH: 3323,
      CLASSIFICATION_TYPE: "U",
      EPHEMERIS_TYPE: 0,
    },
  };
}

describe("OEM segment boundaries", () => {
  it("closes nearest-epoch coverage at the model switch and keeps usable intervals contiguous", () => {
    const a = source("a", "2026-12-20T00:00:00.000000", 10);
    const b = source("b", "2026-12-20T02:00:00.000000", 40);
    const generated = generateEphemeris([a, b], {
      method: "nearest",
      startMs: a.epochMs,
      endMs: b.epochMs,
      stepMs: 30_000,
    });
    expect(generated.segments.length).toBeGreaterThan(1);
    expect(generated.oemSegments.length).toBe(generated.segments.length);

    const switchMs = (a.epochMs + b.epochMs) / 2;
    expect(generated.oemSegments[0].usableStopMs).toBe(switchMs);
    expect(generated.oemSegments[1].usableStartMs).toBe(switchMs);
    expect(generated.oemSegments[0].states.some((state) => state.timeMs === switchMs)).toBe(true);
    expect(generated.oemSegments[1].states.some((state) => state.timeMs === switchMs)).toBe(true);
    expect(generated.oemSegments[0].states.length).toBeGreaterThanOrEqual(4);
    expect(generated.oemSegments[1].states.length).toBeGreaterThanOrEqual(4);

    const oemSegments = generated.oemSegments.map((segment) => ({
      ...segment,
      states: transformStatesTemeToGcrf(segment.states),
    }));
    const parsed = parseOemKvn(
      serializeOem({
        objectName: "KnackSat-2",
        objectId: "1998-067YA",
        method: "nearest",
        stepSeconds: 30,
        sources: [a, b],
        segments: oemSegments.map((segment) => segment.states),
        oemSegments,
        quality: generated.quality,
        extrapolated: false,
        softwareVersion: "0.1.0",
        creationDate: new Date("2026-12-21T00:00:00Z"),
      }),
    );
    expect(parsed.segments[0].metadata.USEABLE_STOP_TIME).toBe(parsed.segments[1].metadata.USEABLE_START_TIME);
    expect(parsed.segments[0].metadata.INTERPOLATION).toBe("HERMITE");
  });
});
