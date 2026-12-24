import { describe, expect, it } from "vitest";

import { parseOemKvn } from "@/lib/oem/parse";
import { oemFilename, serializeOem } from "@/lib/oem/serialize";
import { generateEphemeris } from "@/lib/reconstruction/generate";
import { transformStatesTemeToGcrf } from "@/lib/frames/teme-gcrf";
import type { SourceOmm } from "@/lib/reconstruction/types";

const source: SourceOmm = {
  id: "rec-1",
  noradId: 58016,
  epoch: "2026-12-20T03:57:47.453184",
  epochMs: Date.parse("2026-12-20T03:57:47.453184Z"),
  revision: 1,
  elementsHash: "abc123",
  gp: {
    OBJECT_NAME: "THEOS-2 (T2V)",
    OBJECT_ID: "2023-155A",
    EPOCH: "2026-12-20T03:57:47.453184",
    MEAN_MOTION: 14.81692843,
    ECCENTRICITY: 0.0001558,
    INCLINATION: 97.9014,
    RA_OF_ASC_NODE: 62.5323,
    ARG_OF_PERICENTER: 91.4682,
    MEAN_ANOMALY: 268.6709,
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

const later: SourceOmm = {
  ...source,
  id: "rec-2",
  epoch: "2026-12-20T04:57:47.453184",
  epochMs: Date.parse("2026-12-20T04:57:47.453184Z"),
  gp: { ...source.gp, EPOCH: "2026-12-20T04:57:47.453184", MEAN_ANOMALY: 280 },
};

describe("OEM serialization", () => {
  it("writes parseable GCRF OEM metadata and chronological states", () => {
    const generated = generateEphemeris([source, later], {
      method: "nearest",
      startMs: source.epochMs,
      endMs: source.epochMs + 90_000,
      stepMs: 30_000,
    });
    const oemSegments = generated.oemSegments.map((segment) => ({
      ...segment,
      states: transformStatesTemeToGcrf(segment.states),
    }));
    const oem = serializeOem({
      objectName: "THEOS-2",
      objectId: "2023-155A",
      method: "nearest",
      stepSeconds: 30,
      sources: [source, later],
      segments: oemSegments.map((segment) => segment.states),
      oemSegments,
      quality: generated.quality,
      extrapolated: false,
      softwareVersion: "0.1.0",
      gitCommit: "test",
      creationDate: new Date("2026-12-21T00:00:00Z"),
    });
    const parsed = parseOemKvn(oem);
    expect(parsed.header.CCSDS_OEM_VERS).toBe("2.0");
    expect(parsed.segments[0].metadata.REF_FRAME).toBe("GCRF");
    expect(parsed.segments[0].metadata.TIME_SYSTEM).toBe("UTC");
    expect(parsed.segments[0].metadata.CENTER_NAME).toBe("EARTH");
    expect(parsed.segments[0].states.length).toBeGreaterThanOrEqual(4);
    expect(parsed.segments[0].states[0].epoch <= parsed.segments[0].states[1].epoch).toBe(true);
    expect(Math.abs(parsed.segments[0].states[0].x)).toBeGreaterThan(1000);
    expect(parsed.comments.some((line) => line.includes("Output reference frame: GCRF"))).toBe(true);
    expect(parsed.comments.some((line) => line.includes("Extrapolation performed: NO"))).toBe(true);
    expect(oem.split("\n").every((line) => line.length <= 254)).toBe(true);
  });

  it("reports extrapolation from the actual output coverage", () => {
    const generated = generateEphemeris([source, later], {
      method: "nearest",
      startMs: source.epochMs,
      endMs: source.epochMs + 90_000,
      stepMs: 30_000,
      allowExtrapolation: true,
    });
    expect(generated.quality.extrapolationPerformed).toBe(false);
    expect(generated.quality.backwardExtrapolationMs).toBe(0);
    expect(generated.quality.forwardExtrapolationMs).toBe(0);
  });

  it("uses a deterministic filename", () => {
    expect(
      oemFilename("THEOS-2", 58016, Date.parse("2026-12-01T00:00:00Z"), Date.parse("2026-12-07T00:00:00Z"), "nearest", 30),
    ).toBe("THEOS-2_58016_20261201_20261207_SGP4_30s.oem");
  });
});
