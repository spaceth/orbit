import { describe, expect, it, vi } from "vitest";

import { LEGACY_SATELLITES } from "@/data/legacy-satellites";
import { SATELLITES } from "@/data/satellites";
import type { D1DatabaseLike, D1PreparedStatement } from "@/lib/archive/d1";
import { isMissingArchiveSchema, loadArchiveOverview } from "@/lib/archive/overview";
import { normalizeGp, parseGpCsv } from "@/lib/gp/parse";
import { insertValidatedOmm, syncRegistry } from "@/lib/ingest/store";

import { createEmptyTestDb, createTestDb } from "./sqlite-d1";

const CSV = `OBJECT_NAME,OBJECT_ID,EPOCH,MEAN_MOTION,ECCENTRICITY,INCLINATION,RA_OF_ASC_NODE,ARG_OF_PERICENTER,MEAN_ANOMALY,EPHEMERIS_TYPE,CLASSIFICATION_TYPE,NORAD_CAT_ID,ELEMENT_SET_NO,REV_AT_EPOCH,BSTAR,MEAN_MOTION_DOT,MEAN_MOTION_DDOT
THEOS-2 (T2V),2023-155A,2026-12-20T11:08:15.220320,14.81692843,.0001558,97.9014,62.5323,91.4682,268.6709,0,U,58016,999,17296,.3491E-4,.223E-5,0
`;

function failWrites(db: D1DatabaseLike): D1DatabaseLike {
  return {
    prepare(query: string) {
      let statement = db.prepare(query);
      const wrapped: D1PreparedStatement = {
        bind(...values: unknown[]) {
          statement = statement.bind(...values);
          return wrapped;
        },
        first: (column) => statement.first(column),
        all: () => statement.all(),
        async run() {
          if (/^\s*(INSERT|UPDATE|DELETE)/i.test(query)) {
            throw new Error("D1 write failed");
          }
          return statement.run();
        },
      };
      return wrapped;
    },
    batch: (statements) => db.batch(statements),
  };
}

describe("archive overview", () => {
  it("keeps stored coverage and every registry satellite when sync writes fail", async () => {
    const db = createTestDb();
    await syncRegistry(db, "2026-12-21T00:00:00.000Z");
    await insertValidatedOmm(db, normalizeGp(parseGpCsv(CSV)), CSV, {
      source: "test",
      retrievedAt: "2026-12-20T12:00:00.000Z",
      firstSeenAt: "2026-12-20T12:00:00.000Z",
      importKind: "realtime",
    });
    await db.prepare(`DELETE FROM ingestion_schedule WHERE norad_id = ?`).bind(67683).run();
    await db.prepare(`DELETE FROM satellites WHERE norad_id = ?`).bind(67683).run();
    await db
      .prepare(`UPDATE satellites SET archive_enabled = 0 WHERE norad_id = ?`)
      .bind(33396)
      .run();

    const overview = await loadArchiveOverview(failWrites(db));
    const ids = overview.map((satellite) => satellite.noradId);

    expect(ids).toEqual(expect.arrayContaining(SATELLITES.map((satellite) => satellite.noradId)));
    expect(overview).toHaveLength(SATELLITES.length + LEGACY_SATELLITES.length);
    expect(overview.find((satellite) => satellite.noradId === 58016)?.recordCount).toBe(1);
    expect(overview.find((satellite) => satellite.noradId === 67683)?.status).toBe(
      "awaiting-first-record",
    );
    expect(overview.find((satellite) => satellite.noradId === 33396)?.name).toBe("THEOS");
    expect(overview.some((satellite) => satellite.noradId === 43761)).toBe(true);
    expect(overview.find((satellite) => satellite.noradId === 43761)?.legacy).toBe(true);
  });

  it("treats a database without archive tables as an unmigrated schema", async () => {
    await expect(loadArchiveOverview(createEmptyTestDb())).rejects.toSatisfy(isMissingArchiveSchema);
  });

  it("does not treat a transient read failure as a missing schema", () => {
    expect(isMissingArchiveSchema(new Error("D1_ERROR: network timeout"))).toBe(false);
    expect(isMissingArchiveSchema(new Error("no such table: satellites"))).toBe(true);
  });
});

describe("archive overview route", () => {
  it("returns the uninitialized registry when archive tables are missing", async () => {
    vi.resetModules();
    vi.doMock("@/lib/archive/cloudflare", () => ({
      getArchiveDb: async () => createEmptyTestDb(),
    }));
    const { GET } = await import("@/app/api/v1/satellites/route");
    const response = await GET(
      new Request("https://orbit.test/api/v1/satellites", {
        headers: { "cf-connecting-ip": "203.0.113.40" },
      }),
    );
    const payload = (await response.json()) as {
      satellites: Array<{ noradId: number; status: string }>;
    };

    expect(response.status).toBe(200);
    expect(payload.satellites).toHaveLength(SATELLITES.length + LEGACY_SATELLITES.length);
    expect(payload.satellites.every((satellite) => satellite.status === "uninitialized")).toBe(true);
    vi.doUnmock("@/lib/archive/cloudflare");
    vi.resetModules();
  });

  it("returns 503 when a migrated archive cannot be read", async () => {
    vi.resetModules();
    vi.doMock("@/lib/archive/cloudflare", () => ({
      getArchiveDb: async () => ({
        prepare() {
          throw new Error("D1_ERROR: network timeout");
        },
        async batch() {
          return [];
        },
      }),
    }));
    const { GET } = await import("@/app/api/v1/satellites/route");
    const response = await GET(
      new Request("https://orbit.test/api/v1/satellites", {
        headers: { "cf-connecting-ip": "203.0.113.41" },
      }),
    );

    expect(response.status).toBe(503);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    vi.doUnmock("@/lib/archive/cloudflare");
    vi.resetModules();
  });
});
