import { getArchiveDb } from "@/lib/archive/cloudflare";
import { jsonError, jsonOk, rateLimit } from "@/lib/archive/http";
import { getCoverage, getSchedule, listSatellites } from "@/lib/archive/queries";
import { getArchiveRegistry } from "@/lib/archive/registry";
import { syncRegistry } from "@/lib/ingest/store";

export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return jsonOk({});
}

export async function GET(request: Request) {
  if (!rateLimit(request)) {
    return jsonError(429, "Rate limit exceeded");
  }

  const uninitialized = () =>
    jsonOk({
      satellites: getArchiveRegistry().map((satellite) => ({
        noradId: satellite.noradId,
        name: satellite.name,
        slug: satellite.slug,
        objectId: satellite.objectId ?? null,
        archiveEnabled: satellite.archiveEnabled,
        trackingEnabled: satellite.trackingEnabled,
        recordCount: 0,
        earliestEpoch: null,
        latestEpoch: null,
        lastSuccessAt: null,
        dataAgeSeconds: null,
        status: "uninitialized",
      })),
    });

  const db = await getArchiveDb();
  if (!db) {
    return uninitialized();
  }

  try {
    await syncRegistry(db, new Date().toISOString());
  } catch {
    // A failed registry write must not hide coverage that is already stored.
  }

  try {
    const allowed = new Set(getArchiveRegistry().map((satellite) => satellite.noradId));
    const rows = (await listSatellites(db)).filter((row) => allowed.has(row.norad_id));
    const satellites = await Promise.all(
      rows.map(async (row) => {
        const coverage = await getCoverage(db, row.norad_id);
        const schedule = await getSchedule(db, row.norad_id);
        const latestUs = coverage?.latest_us ?? null;
        return {
          noradId: row.norad_id,
          name: row.name,
          slug: row.slug,
          objectId: row.object_id,
          archiveEnabled: row.archive_enabled === 1,
          trackingEnabled: row.tracking_enabled === 1,
          recordCount: coverage?.record_count ?? 0,
          earliestEpoch: coverage?.earliest_epoch ?? null,
          latestEpoch: coverage?.latest_epoch ?? null,
          lastSuccessAt: schedule?.last_success_at ?? null,
          dataAgeSeconds:
            latestUs === null ? null : Math.max(0, Math.floor((Date.now() * 1000 - latestUs) / 1_000_000)),
          status: (coverage?.record_count ?? 0) > 0 ? "active" : "awaiting-first-record",
        };
      }),
    );

    return jsonOk({ satellites }, { cacheSeconds: 60 });
  } catch {
    return jsonError(503, "Archive overview is unavailable");
  }
}
