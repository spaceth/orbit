import { isNoradId } from "@/lib/celestrak/policy";
import { getArchiveDb } from "@/lib/archive/cloudflare";
import { jsonError, jsonOk, rateLimit } from "@/lib/archive/http";
import { getCoverage, getSatellite, getSchedule, listOmmSources } from "@/lib/archive/queries";
import { getArchiveSatellite } from "@/lib/archive/registry";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ noradId: string }> },
) {
  if (!rateLimit(request)) {
    return jsonError(429, "Rate limit exceeded");
  }
  const { noradId } = await params;
  if (!isNoradId(noradId)) {
    return jsonError(400, "Invalid NORAD ID");
  }

  const id = Number(noradId);
  const registry = getArchiveSatellite(id);
  if (!registry) {
    return jsonError(404, "Satellite is not in the archive registry");
  }

  const db = await getArchiveDb();
  if (!db) {
    return jsonOk({ satellite: { ...registry, recordCount: 0, status: "uninitialized" } });
  }

  try {
    const row = await getSatellite(db, id);
    const coverage = await getCoverage(db, id);
    const schedule = await getSchedule(db, id);
    const sources = await listOmmSources(db, id);
    return jsonOk({
      satellite: {
        noradId: id,
        name: row?.name ?? registry.name,
        slug: row?.slug ?? registry.slug,
        objectId: row?.object_id ?? null,
        archiveEnabled: registry.archiveEnabled,
        trackingEnabled: registry.trackingEnabled,
        recordCount: coverage?.record_count ?? 0,
        earliestEpoch: coverage?.earliest_epoch ?? null,
        latestEpoch: coverage?.latest_epoch ?? null,
        lastSuccessAt: schedule?.last_success_at ?? null,
        status: (coverage?.record_count ?? 0) > 0 ? "active" : "awaiting-first-record",
        sources: sources.map((entry) => ({
          source: entry.source,
          importKind: entry.import_kind,
          recordCount: entry.record_count,
        })),
      },
    });
  } catch {
    return jsonOk({ satellite: { ...registry, recordCount: 0, status: "uninitialized" } });
  }
}
