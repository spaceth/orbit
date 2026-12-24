import { describe, expect, it } from "vitest";

import {
  bulkOmmDownloadLabel,
  bulkOmmFilename,
  serializeArchiveOmmCollection,
} from "@/lib/archive/omm-download";
import { parseGpCsv } from "@/lib/gp/parse";

const CSV = `OBJECT_NAME,OBJECT_ID,EPOCH,MEAN_MOTION,ECCENTRICITY,INCLINATION,RA_OF_ASC_NODE,ARG_OF_PERICENTER,MEAN_ANOMALY,EPHEMERIS_TYPE,CLASSIFICATION_TYPE,NORAD_CAT_ID,ELEMENT_SET_NO,REV_AT_EPOCH,BSTAR,MEAN_MOTION_DOT,MEAN_MOTION_DDOT
THEOS-2 (T2V),2023-155A,2026-12-20T11:08:15.220320,14.81692843,.0001558,97.9014,62.5323,91.4682,268.6709,0,U,58016,999,17296,.3491E-4,.223E-5,0
`;

describe("archive OMM bulk download", () => {
  it("labels an empty date filter as the full archived set", () => {
    expect(bulkOmmDownloadLabel("", "", 4960)).toBe("Download all 4960 archived OMM records");
    expect(bulkOmmFilename(58016, "", "")).toBe("58016_all.omm");
  });

  it("labels a From/To filter as the current range", () => {
    expect(bulkOmmDownloadLabel("2026-12-01T00:00:00Z", "2026-12-07T00:00:00Z", 12)).toBe(
      "Download 12 OMM records in this range",
    );
    expect(bulkOmmFilename(58016, "2026-12-01T00:00:00Z", "2026-12-07T00:00:00Z")).toBe(
      "58016_2026-12-01T000000Z_2026-12-07T000000Z.omm",
    );
  });

  it("concatenates CCSDS OMM KVN records in list order", () => {
    const first = parseGpCsv(CSV);
    const second = { ...first, EPOCH: "2026-12-21T11:08:15.220320" };
    const kvn = serializeArchiveOmmCollection(
      [{ gp: first }, { gp: second }],
      { creationDate: new Date("2026-12-24T00:00:00Z") },
    );
    expect(kvn.match(/CCSDS_OMM_VERS = 2.0/g)).toHaveLength(2);
    expect(kvn).toContain("EPOCH = 2026-12-20T11:08:15.220320");
    expect(kvn).toContain("EPOCH = 2026-12-21T11:08:15.220320");
    expect(kvn.indexOf("EPOCH = 2026-12-20T11:08:15.220320")).toBeLessThan(
      kvn.indexOf("EPOCH = 2026-12-21T11:08:15.220320"),
    );
    expect(kvn).not.toContain("{");
  });
});
