import { describe, expect, it } from "vitest";

import { parseGpEpoch } from "@/lib/gp/epoch";
import { hashElements } from "@/lib/gp/hash";
import { serializeOmmKvn } from "@/lib/gp/omm-kvn";
import { normalizeGp, parseGpCsv, parseGpJsonPayload } from "@/lib/gp/parse";
import { validateNormalizedGp } from "@/lib/gp/validate";

const CSV = `OBJECT_NAME,OBJECT_ID,EPOCH,MEAN_MOTION,ECCENTRICITY,INCLINATION,RA_OF_ASC_NODE,ARG_OF_PERICENTER,MEAN_ANOMALY,EPHEMERIS_TYPE,CLASSIFICATION_TYPE,NORAD_CAT_ID,ELEMENT_SET_NO,REV_AT_EPOCH,BSTAR,MEAN_MOTION_DOT,MEAN_MOTION_DDOT
THEOS-2 (T2V),2023-155A,2026-12-20T03:57:47.453184,14.81692843,.0001558,97.9014,62.5323,91.4682,268.6709,0,U,58016,999,17296,.3491E-4,.223E-5,0
`;

describe("GP parsing and validation", () => {
  it("preserves epoch precision beyond milliseconds", () => {
    const parsed = parseGpEpoch("2026-12-20T03:57:47.453184");
    expect(parsed.original).toBe("2026-12-20T03:57:47.453184");
    expect(parsed.unixMicroseconds % 1000).toBe(184);
  });

  it("parses CelesTrak CSV and JSON into the same NORAD ID", () => {
    const csv = normalizeGp(parseGpCsv(CSV));
    const json = normalizeGp(
      parseGpJsonPayload([
        {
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
      ]),
    );
    expect(csv.noradId).toBe(58016);
    expect(json.noradId).toBe(58016);
    expect(validateNormalizedGp(csv, 58016).ok).toBe(true);
  });

  it("rejects a mismatched NORAD ID", () => {
    const gp = normalizeGp(parseGpCsv(CSV));
    expect(validateNormalizedGp(gp, 33396).ok).toBe(false);
  });

  it("hashes identical elements equally and ignores ELEMENT_SET_NO", async () => {
    const a = normalizeGp(parseGpCsv(CSV));
    const b = { ...a, elementSetNo: 1 };
    expect(await hashElements(a)).toBe(await hashElements(b));
  });

  it("serializes CCSDS OMM KVN rather than renaming JSON", () => {
    const kvn = serializeOmmKvn(normalizeGp(parseGpCsv(CSV)));
    expect(kvn).toContain("CCSDS_OMM_VERS = 2.0");
    expect(kvn).toContain("REF_FRAME = TEME");
    expect(kvn).not.toContain("{");
  });
});
