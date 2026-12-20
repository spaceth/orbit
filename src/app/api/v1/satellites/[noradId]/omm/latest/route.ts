import { isNoradId } from "@/lib/celestrak/policy";
import { getArchiveDb } from "@/lib/archive/cloudflare";
import { jsonError, jsonOk, rateLimit } from "@/lib/archive/http";
import { getLatestValidOmm, rowToGpJson } from "@/lib/archive/queries";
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
  if (!isNoradId(noradId) || !getArchiveSatellite(Number(noradId))) {
    return jsonError(404, "Satellite not found");
  }

  const db = await getArchiveDb();
  if (!db) {
    return jsonError(503, "Archive database is unavailable");
  }

  const row = await getLatestValidOmm(db, Number(noradId));
  if (!row) {
    return jsonError(404, "No archived OMM is available");
  }

  return jsonOk(
    {
      id: row.id,
      noradId: row.norad_id,
      epoch: row.original_epoch_string,
      firstSeenAt: row.first_seen_at,
      retrievedAt: row.retrieved_at,
      publishedAt: row.published_at,
      revision: row.revision,
      source: row.source,
      elementsHash: row.elements_hash,
      gp: rowToGpJson(row),
    },
    { etag: `"${row.elements_hash}"`, cacheSeconds: 120 },
  );
}
