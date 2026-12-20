import { describe, expect, it } from "vitest";

import { getLatestValidOmm } from "@/lib/archive/queries";
import { ingestSatellite, runScheduledIngestion } from "@/lib/ingest/run";
import { insertValidatedOmm, syncRegistry } from "@/lib/ingest/store";
import { normalizeGp, parseGpCsv } from "@/lib/gp/parse";

import { createTestDb } from "./sqlite-d1";

const CSV = `OBJECT_NAME,OBJECT_ID,EPOCH,MEAN_MOTION,ECCENTRICITY,INCLINATION,RA_OF_ASC_NODE,ARG_OF_PERICENTER,MEAN_ANOMALY,EPHEMERIS_TYPE,CLASSIFICATION_TYPE,NORAD_CAT_ID,ELEMENT_SET_NO,REV_AT_EPOCH,BSTAR,MEAN_MOTION_DOT,MEAN_MOTION_DDOT
THEOS-2 (T2V),2023-155A,2026-12-20T03:57:47.453184,14.81692843,.0001558,97.9014,62.5323,91.4682,268.6709,0,U,58016,999,17296,.3491E-4,.223E-5,0
`;

const REVISED = CSV.replace("14.81692843", "14.81692844");

describe("ingestion", () => {
  it("inserts a new OMM and ignores an identical duplicate", async () => {
    const db = createTestDb();
    await syncRegistry(db, new Date().toISOString());
    const gp = normalizeGp(parseGpCsv(CSV));
    const first = await insertValidatedOmm(db, gp, CSV, {
      source: "test",
      retrievedAt: "2026-12-20T04:00:00.000Z",
      firstSeenAt: "2026-12-20T04:00:00.000Z",
      importKind: "realtime",
    });
    const second = await insertValidatedOmm(db, gp, CSV, {
      source: "test",
      retrievedAt: "2026-12-20T06:00:00.000Z",
      firstSeenAt: "2026-12-20T06:00:00.000Z",
      importKind: "realtime",
    });
    expect(first.inserted).toBe(true);
    expect(second.inserted).toBe(false);
    expect(second.reason).toBe("duplicate");
  });

  it("stores a revised record at the same epoch", async () => {
    const db = createTestDb();
    await syncRegistry(db, new Date().toISOString());
    await insertValidatedOmm(db, normalizeGp(parseGpCsv(CSV)), CSV, {
      source: "test",
      retrievedAt: "2026-12-20T04:00:00.000Z",
      firstSeenAt: "2026-12-20T04:00:00.000Z",
      importKind: "realtime",
    });
    const revised = await insertValidatedOmm(db, normalizeGp(parseGpCsv(REVISED)), REVISED, {
      source: "test",
      retrievedAt: "2026-12-20T05:00:00.000Z",
      firstSeenAt: "2026-12-20T05:00:00.000Z",
      importKind: "realtime",
    });
    expect(revised.inserted).toBe(true);
    expect(revised.revision).toBe(2);
  });

  it("does not overwrite the last valid OMM after a failed fetch", async () => {
    const db = createTestDb();
    await syncRegistry(db, new Date().toISOString());
    await ingestSatellite(db, 58016, {
      fetchGp: async () => ({ status: 200, body: CSV }),
    });
    const before = await getLatestValidOmm(db, 58016);
    await ingestSatellite(db, 58016, {
      fetchGp: async () => ({ status: 200, body: "not,a,valid,csv" }),
    });
    const after = await getLatestValidOmm(db, 58016);
    expect(after?.id).toBe(before?.id);
  });

  it("records a missing object without halting the provider", async () => {
    const db = createTestDb();
    await syncRegistry(db, new Date().toISOString());
    const missing = await ingestSatellite(db, 33396, {
      fetchGp: async () => ({ status: 404, body: "No GP data found" }),
    });
    expect(missing.result).toBe("missing_or_decayed");
    const next = await runScheduledIngestion(db, {
      fetchGp: async (id) => ({
        status: 200,
        body: CSV.replaceAll("58016", String(id)),
      }),
    });
    expect(next.halted).toBeUndefined();
    expect(next.processed).toBeGreaterThan(0);
  });

  it("halts on a provider error even when the body looks like a missing object", async () => {
    const db = createTestDb();
    await syncRegistry(db, new Date().toISOString());
    const failed = await ingestSatellite(db, 58016, {
      fetchGp: async () => ({ status: 503, body: "not found" }),
    });
    expect(failed.result).toBe("provider_error");
    const next = await runScheduledIngestion(db, {
      fetchGp: async () => ({ status: 200, body: CSV }),
    });
    expect(next.halted).toBeTruthy();
  });

  it("halts on provider errors and claims due satellites atomically", async () => {
    const db = createTestDb();
    const first = await runScheduledIngestion(db, {
      fetchGp: async () => ({ status: 503, body: "unavailable" }),
    });
    expect(first.processed).toBeGreaterThan(0);
    const second = await runScheduledIngestion(db, {
      fetchGp: async () => ({ status: 200, body: CSV }),
    });
    expect(second.halted).toBeTruthy();
  });
});
