import { describe, expect, it } from "vitest";

import { getArchiveRegistry, getArchiveSatellite, isArchiveTarget } from "@/lib/archive/registry";
import { listSatellites } from "@/lib/archive/queries";
import { syncRegistry } from "@/lib/ingest/store";
import { SATELLITES } from "@/data/satellites";
import { LEGACY_SATELLITES } from "@/data/legacy-satellites";

import { createTestDb } from "./sqlite-d1";

describe("archive registry", () => {
  it("includes in-orbit satellites and excludes legacy satellites", () => {
    const ids = getArchiveRegistry().map((satellite) => satellite.noradId);
    expect(ids).toEqual(SATELLITES.map((satellite) => satellite.noradId));
    for (const legacy of LEGACY_SATELLITES) {
      if (legacy.noradId === undefined) {
        continue;
      }
      expect(isArchiveTarget(legacy.noradId)).toBe(false);
      expect(getArchiveSatellite(legacy.noradId)).toBeUndefined();
    }
    expect(isArchiveTarget(43761)).toBe(false);
    expect(isArchiveTarget(46320)).toBe(false);
  });

  it("disables satellites that are no longer archive targets", async () => {
    const db = createTestDb();
    await db
      .prepare(
        `INSERT INTO satellites (norad_id, object_id, name, slug, archive_enabled, tracking_enabled, created_at, updated_at)
         VALUES (?, ?, ?, ?, 1, 1, ?, ?)`,
      )
      .bind(43761, null, "KnackSat-1", "knacksat-1", "2026-12-20T00:00:00.000Z", "2026-12-20T00:00:00.000Z")
      .run();
    await db
      .prepare(
        `INSERT INTO ingestion_schedule (norad_id, provider, next_fetch_at, enabled)
         VALUES (?, 'celestrak', ?, 1)`,
      )
      .bind(43761, "2026-12-20T00:00:00.000Z")
      .run();

    await syncRegistry(db, "2026-12-21T00:00:00.000Z");

    const listed = await listSatellites(db);
    expect(listed.some((row) => row.norad_id === 43761)).toBe(false);
    expect(listed).toHaveLength(SATELLITES.length);

    const schedule = await db
      .prepare(`SELECT enabled FROM ingestion_schedule WHERE norad_id = ?`)
      .bind(43761)
      .first<{ enabled: number }>();
    expect(schedule?.enabled).toBe(0);
  });
});
