import { describe, expect, it } from "vitest";

import { jsonError, rateLimit } from "@/lib/archive/http";
import { listAltitudeSamples, listOmmHistory, listOmmSources } from "@/lib/archive/queries";
import { weeklyMeanAltitude } from "@/lib/archive/altitude";
import { parseUtcParam, utcRangeExceedsMax } from "@/lib/archive/time";
import { fetchAllOmmHistory } from "@/lib/archive/history-client";
import { normalizeGp, parseGpCsv } from "@/lib/gp/parse";
import { insertValidatedOmm, syncRegistry } from "@/lib/ingest/store";
import { readProviderHalt, writeProviderHalt } from "@/lib/ingest/provider-state";

import { createTestDb } from "./sqlite-d1";

const CSV = `OBJECT_NAME,OBJECT_ID,EPOCH,MEAN_MOTION,ECCENTRICITY,INCLINATION,RA_OF_ASC_NODE,ARG_OF_PERICENTER,MEAN_ANOMALY,EPHEMERIS_TYPE,CLASSIFICATION_TYPE,NORAD_CAT_ID,ELEMENT_SET_NO,REV_AT_EPOCH,BSTAR,MEAN_MOTION_DOT,MEAN_MOTION_DDOT
THEOS-2 (T2V),2023-155A,2026-12-20T11:08:15.220320,14.81692843,.0001558,97.9014,62.5323,91.4682,268.6709,0,U,58016,999,17296,.3491E-4,.223E-5,0
`;

describe("archive query bounds", () => {
  it("keeps a displayed CelesTrak epoch inside an inclusive end bound", () => {
    const epochUs = parseUtcParam("2026-12-20T11:08:15.220320", "from");
    const truncatedTo = parseUtcParam("2026-12-20T11:08:15.220Z", "to");
    const exactTo = parseUtcParam("2026-12-20T11:08:15.220320", "to");
    expect(epochUs).toBeDefined();
    expect(truncatedTo).toBeGreaterThanOrEqual(epochUs ?? 0);
    expect(exactTo).toBe(epochUs);
  });

  it("keeps microseconds on an inclusive end that uses a numeric offset", () => {
    const zulu = parseUtcParam("2026-12-20T11:08:15.220320Z", "to");
    const offset = parseUtcParam("2026-12-20T11:08:15.220320+00:00", "to");
    const bangkok = parseUtcParam("2026-12-20T18:08:15.220320+07:00", "from");
    expect(offset).toBe(zulu);
    expect(bangkok).toBe(parseUtcParam("2026-12-20T11:08:15.220320Z", "from"));
  });

  it("includes the rest of a minute-precision inclusive end", () => {
    const later = parseUtcParam("2026-12-20T11:08:15.220320", "from");
    const minuteEnd = parseUtcParam("2026-12-20T11:08Z", "to");
    const hourEnd = parseUtcParam("2026-12-20T11Z", "to");
    expect(minuteEnd).toBeGreaterThan(later ?? 0);
    expect(hourEnd).toBeGreaterThan(later ?? 0);
  });

  it("allows an exact 366-day range after inclusive end expansion", () => {
    expect(utcRangeExceedsMax("2026-01-01T00:00:00Z", "2027-01-02T00:00:00Z")).toBe(false);
    expect(utcRangeExceedsMax("2026-01-01T00:00:00Z", "2027-01-02T00:00:01Z")).toBe(true);
  });

  it("returns a subsecond epoch when the inclusive end is the displayed timestamp", async () => {
    const db = createTestDb();
    await syncRegistry(db, new Date().toISOString());
    await insertValidatedOmm(db, normalizeGp(parseGpCsv(CSV)), CSV, {
      source: "test",
      retrievedAt: "2026-12-20T12:00:00.000Z",
      firstSeenAt: "2026-12-20T12:00:00.000Z",
      importKind: "realtime",
    });

    const history = await listOmmHistory(db, 58016, {
      fromUs: parseUtcParam("2026-12-20T11:08:15.220320", "from"),
      toUs: parseUtcParam("2026-12-20T11:08:15.220320", "to"),
      limit: 50,
      offset: 0,
    });
    expect(history.total).toBe(1);
    expect(history.records[0]?.original_epoch_string).toBe("2026-12-20T11:08:15.220320");
  });

  it("reads only the columns needed for a weekly altitude history", async () => {
    const db = createTestDb();
    await syncRegistry(db, new Date().toISOString());
    await insertValidatedOmm(db, normalizeGp(parseGpCsv(CSV)), CSV, {
      source: "test",
      retrievedAt: "2026-12-20T12:00:00.000Z",
      firstSeenAt: "2026-12-20T12:00:00.000Z",
      importKind: "realtime",
    });

    const samples = await listAltitudeSamples(db, 58016);
    expect(samples).toHaveLength(1);
    expect(samples[0]?.mean_motion).toBeCloseTo(14.81692843, 8);
    const points = weeklyMeanAltitude(
      samples.map((sample) => ({
        epochUnixUs: sample.epoch_unix_us,
        epoch: sample.original_epoch_string,
        meanMotion: sample.mean_motion,
        revision: sample.revision,
      })),
    );
    expect(points).toHaveLength(1);
    expect(points[0]?.weekStart).toBe("2026-12-14");
    expect(points[0]?.samples).toBe(1);
  });

  it("returns historical records in the requested epoch order", async () => {
    const db = createTestDb();
    await syncRegistry(db, new Date().toISOString());
    const later = CSV.replace("2026-12-20T11:08:15.220320", "2026-12-21T11:08:15.220320");
    await insertValidatedOmm(db, normalizeGp(parseGpCsv(CSV)), CSV, {
      source: "spacetrack-tle",
      retrievedAt: "2026-12-20T12:00:00.000Z",
      firstSeenAt: "2026-12-20T12:00:00.000Z",
      importKind: "historical_import",
    });
    await insertValidatedOmm(db, normalizeGp(parseGpCsv(later)), later, {
      source: "celestrak-gp-csv",
      retrievedAt: "2026-12-21T12:00:00.000Z",
      firstSeenAt: "2026-12-21T12:00:00.000Z",
      importKind: "realtime",
    });

    const ascending = await listOmmHistory(db, 58016, { limit: 50, offset: 0, order: "asc" });
    const descending = await listOmmHistory(db, 58016, { limit: 50, offset: 0, order: "desc" });
    expect(ascending.records.map((row) => row.original_epoch_string)).toEqual([
      "2026-12-20T11:08:15.220320",
      "2026-12-21T11:08:15.220320",
    ]);
    expect(descending.records.map((row) => row.original_epoch_string)).toEqual([
      "2026-12-21T11:08:15.220320",
      "2026-12-20T11:08:15.220320",
    ]);

    const sources = await listOmmSources(db, 58016);
    expect(sources).toEqual(
      expect.arrayContaining([
        { source: "spacetrack-tle", import_kind: "historical_import", record_count: 1 },
        { source: "celestrak-gp-csv", import_kind: "realtime", record_count: 1 },
      ]),
    );
  });

  it("keeps the history rate limit separate from the default archive limit", () => {
    const request = new Request("https://orbit.test/api/v1/satellites", {
      headers: { "cf-connecting-ip": "203.0.113.10" },
    });
    for (let i = 0; i < 60; i += 1) {
      expect(rateLimit(request, 120)).toBe(true);
    }
    expect(rateLimit(request)).toBe(true);
    for (let i = 0; i < 59; i += 1) {
      expect(rateLimit(request)).toBe(true);
    }
    expect(rateLimit(request)).toBe(false);
  });

  it("does not cache archive errors", async () => {
    const response = jsonError(404, "Satellite not found");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("records a provider halt that later lookups can read", async () => {
    const db = createTestDb();
    await writeProviderHalt(db, 503, "unavailable", Date.parse("2026-12-20T12:00:00.000Z"));
    const halted = await readProviderHalt(db, "2026-12-20T12:05:00.000Z");
    expect(halted).toBe("unavailable");
  });
});

describe("archive history client", () => {
  it("pages past the 500-record API cap", async () => {
    const records = Array.from({ length: 501 }, (_, index) => ({ id: `r${index}` }));
    const fetchImpl: typeof fetch = async (input) => {
      const url = new URL(String(input), "https://orbit.test");
      const offset = Number(url.searchParams.get("offset") ?? 0);
      const limit = Number(url.searchParams.get("limit") ?? 100);
      return new Response(
        JSON.stringify({
          records: records.slice(offset, offset + limit),
          total: records.length,
          previous: null,
          next: null,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    };

    const payload = await fetchAllOmmHistory<{ id: string }>(58016, { fetchImpl });
    expect(payload.records).toHaveLength(501);
    expect(payload.records[500]?.id).toBe("r500");
  });

  it("splits ranges longer than 366 days", async () => {
    const seen: string[] = [];
    const fetchImpl: typeof fetch = async (input) => {
      const url = new URL(String(input), "https://orbit.test");
      seen.push(`${url.searchParams.get("from")}..${url.searchParams.get("to")}`);
      return new Response(
        JSON.stringify({ records: [], total: 0, previous: null, next: null }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    };

    await fetchAllOmmHistory<{ id: string }>(58016, {
      from: "2024-01-01T00:00:00.000000Z",
      to: "2026-01-02T00:00:00.000000Z",
      fetchImpl,
    });
    expect(seen.length).toBeGreaterThan(1);
  });

  it("forwards the records date filter on every history page", async () => {
    const seen: string[] = [];
    const fetchImpl: typeof fetch = async (input) => {
      const url = new URL(String(input), "https://orbit.test");
      seen.push(`${url.searchParams.get("from")}..${url.searchParams.get("to")}`);
      return new Response(
        JSON.stringify({ records: [], total: 0, previous: null, next: null }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    };

    await fetchAllOmmHistory<{ id: string }>(58016, {
      from: "2026-12-01T00:00:00Z",
      to: "2026-12-07T00:00:00Z",
      fetchImpl,
    });
    expect(seen).toEqual(["2026-12-01T00:00:00Z..2026-12-07T00:00:00Z"]);
  });
});
