import { isNoradId } from "@/lib/celestrak/policy";
import { getArchiveDb } from "@/lib/archive/cloudflare";
import { jsonError, jsonOk, rateLimit } from "@/lib/archive/http";
import { getOmmById, rowToGpJson } from "@/lib/archive/queries";
import { getArchiveSatellite } from "@/lib/archive/registry";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ noradId: string; recordId: string }> },
) {
  if (!rateLimit(request)) {
    return jsonError(429, "Rate limit exceeded");
  }
  const { noradId, recordId } = await params;
  if (!isNoradId(noradId) || !getArchiveSatellite(Number(noradId))) {
    return jsonError(404, "Satellite not found");
  }
  if (!/^[0-9a-f-]{36}$/i.test(recordId)) {
    return jsonError(400, "Invalid record ID");
  }

  const db = await getArchiveDb();
  if (!db) {
    return jsonError(503, "Archive database is unavailable");
  }

  const row = await getOmmById(db, Number(noradId), recordId);
  if (!row) {
    return jsonError(404, "OMM record not found");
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
      importKind: row.import_kind,
      validationStatus: row.validation_status,
      elementsHash: row.elements_hash,
      rawSha256: row.raw_sha256,
      gp: rowToGpJson(row),
      rawSource: row.raw_source,
    },
    { etag: `"${row.elements_hash}"` },
  );
}
