import { describe, expect, it } from "vitest";

import { getArchiveRegistry, getArchiveSatellite, isArchiveTarget } from "@/lib/archive/registry";
import { listSatellites } from "@/lib/archive/queries";
import { syncRegistry } from "@/lib/ingest/store";
import { SATELLITES } from "@/data/satellites";
import { LEGACY_SATELLITES } from "@/data/legacy-satellites";

import { createTestDb } from "./sqlite-d1";

describe("archive registry", () => {
  it("includes in-orbit and legacy satellites", () => {
    const ids = getArchiveRegistry().map((satellite) => satellite.noradId);
    expect(ids).toEqual([
      ...SATELLITES.map((satellite) => satellite.noradId),
      ...LEGACY_SATELLITES.flatMap((satellite) =>
        satellite.noradId === undefined ? [] : [satellite.noradId],
      ),
    ]);
    for (const legacy of LEGACY_SATELLITES) {
      if (legacy.noradId === undefined) {
        continue;
      }
      expect(isArchiveTarget(legacy.noradId)).toBe(true);
      expect(getArchiveSatellite(legacy.noradId)?.legacy).toBe(true);
      expect(getArchiveSatellite(legacy.noradId)?.trackingEnabled).toBe(false);
    }
    expect(isArchiveTarget(43761)).toBe(true);
    expect(isArchiveTarget(46320)).toBe(true);
  });

  it("keeps legacy satellites archived and disables unknown satellites", async () => {
    const db = createTestDb();
    await db
      .prepare(
        `INSERT INTO satellites (norad_id, object_id, name, slug, archive_enabled, tracking_enabled, created_at, updated_at)
         VALUES (?, ?, ?, ?, 1, 1, ?, ?)`,
      )
      .bind(99999, null, "Unknown", "unknown", "2026-12-20T00:00:00.000Z", "2026-12-20T00:00:00.000Z")
      .run();
    await db
      .prepare(
        `INSERT INTO ingestion_schedule (norad_id, provider, next_fetch_at, enabled)
         VALUES (?, 'celestrak', ?, 1)`,
      )
      .bind(99999, "2026-12-20T00:00:00.000Z")
      .run();

    await syncRegistry(db, "2026-12-21T00:00:00.000Z");

    const listed = await listSatellites(db);
    expect(listed.some((row) => row.norad_id === 43761)).toBe(true);
    expect(listed.some((row) => row.norad_id === 99999)).toBe(false);
    expect(listed).toHaveLength(SATELLITES.length + LEGACY_SATELLITES.length);

    const legacySchedule = await db
      .prepare(`SELECT enabled FROM ingestion_schedule WHERE norad_id = ?`)
      .bind(43761)
      .first<{ enabled: number }>();
    expect(legacySchedule?.enabled).toBe(0);

    const unknownSchedule = await db
      .prepare(`SELECT enabled FROM ingestion_schedule WHERE norad_id = ?`)
      .bind(99999)
      .first<{ enabled: number }>();
    expect(unknownSchedule?.enabled).toBe(0);
  });
});
