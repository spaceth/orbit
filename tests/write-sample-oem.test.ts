import { writeFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { transformStatesTemeToGcrf } from "@/lib/frames/teme-gcrf";
import { parseOemKvn } from "@/lib/oem/parse";
import { serializeOem } from "@/lib/oem/serialize";
import { generateEphemeris } from "@/lib/reconstruction/generate";
import type { SourceOmm } from "@/lib/reconstruction/types";

const source: SourceOmm = {
  id: "rec-1",
  noradId: 67683,
  epoch: "2026-12-12T16:54:32.603328",
  epochMs: Date.parse("2026-12-12T16:54:32.603328Z"),
  revision: 1,
  elementsHash: "hash-1",
  gp: {
    OBJECT_NAME: "KnackSat-2",
    OBJECT_ID: "1998-067YA",
    EPOCH: "2026-12-12T16:54:32.603328",
    MEAN_MOTION: 15.67932179,
    ECCENTRICITY: 0.00076644,
    INCLINATION: 51.6239,
    RA_OF_ASC_NODE: 235.6372,
    ARG_OF_PERICENTER: 133.3699,
    MEAN_ANOMALY: 226.7937,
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

describe("sample OEM for independent parser", () => {
  it("writes a GCRF OEM that the local parser accepts", () => {
    const generated = generateEphemeris([source], {
      method: "nearest",
      startMs: Date.parse("2026-12-12T18:13:02.000Z"),
      endMs: Date.parse("2026-12-12T18:16:02.000Z"),
      stepMs: 30_000,
      allowExtrapolation: true,
    });
    const oemSegments = generated.oemSegments.map((segment) => ({
      ...segment,
      states: transformStatesTemeToGcrf(segment.states),
    }));
    const oem = serializeOem({
      objectName: "KnackSat-2",
      objectId: "1998-067YA",
      method: "nearest",
      stepSeconds: 30,
      sources: [source],
      segments: oemSegments.map((segment) => segment.states),
      oemSegments,
      quality: generated.quality,
      extrapolated: true,
      softwareVersion: "0.1.0",
      gitCommit: "validation",
      creationDate: new Date("2026-12-24T06:00:00Z"),
    });
    writeFileSync("/tmp/knacksat-sample-gcrf.oem", oem);
    const parsed = parseOemKvn(oem);
    expect(parsed.segments[0].metadata.REF_FRAME).toBe("GCRF");
    expect(parsed.segments[0].states.length).toBeGreaterThan(0);
  });

  it("writes a multi-segment GCRF OEM with usable interval keywords", () => {
    const later: SourceOmm = {
      ...source,
      id: "rec-2",
      epoch: "2026-12-12T22:54:32.603328",
      epochMs: Date.parse("2026-12-12T22:54:32.603328Z"),
      elementsHash: "hash-2",
      gp: { ...source.gp, EPOCH: "2026-12-12T22:54:32.603328", MEAN_ANOMALY: 250 },
    };
    const generated = generateEphemeris([source, later], {
      method: "nearest",
      startMs: Date.parse("2026-12-12T18:13:02.000Z"),
      endMs: Date.parse("2026-12-12T21:13:02.000Z"),
      stepMs: 30_000,
    });
    const oemSegments = generated.oemSegments.map((segment) => ({
      ...segment,
      states: transformStatesTemeToGcrf(segment.states),
    }));
    const oem = serializeOem({
      objectName: "KnackSat-2",
      objectId: "1998-067YA",
      method: "nearest",
      stepSeconds: 30,
      sources: [source, later],
      segments: oemSegments.map((segment) => segment.states),
      oemSegments,
      quality: generated.quality,
      extrapolated: false,
      softwareVersion: "0.1.0",
      gitCommit: "validation",
      creationDate: new Date("2026-12-24T06:00:00Z"),
    });
    writeFileSync("/tmp/knacksat-multisegment-gcrf.oem", oem);
    const parsed = parseOemKvn(oem);
    expect(parsed.segments.length).toBeGreaterThan(1);
    expect(parsed.segments.every((segment) => segment.metadata.REF_FRAME === "GCRF")).toBe(true);
  });
});
