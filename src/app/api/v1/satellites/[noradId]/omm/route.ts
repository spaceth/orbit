import { isNoradId } from "@/lib/celestrak/policy";
import { getArchiveDb } from "@/lib/archive/cloudflare";
import {
  MAX_HISTORY_LIMIT,
  jsonError,
  jsonOk,
  parseUtcParam,
  rateLimit,
} from "@/lib/archive/http";
import { utcRangeExceedsMax } from "@/lib/archive/time";
import { listOmmHistory, rowToGpJson } from "@/lib/archive/queries";
import { getArchiveSatellite } from "@/lib/archive/registry";

export const dynamic = "force-dynamic";

function serialize(row: Awaited<ReturnType<typeof listOmmHistory>>["records"][number]) {
  return {
    id: row.id,
    noradId: row.norad_id,
    epoch: row.original_epoch_string,
    firstSeenAt: row.first_seen_at,
    retrievedAt: row.retrieved_at,
    publishedAt: row.published_at,
    revision: row.revision,
    source: row.source,
    importKind: row.import_kind,
    meanMotion: row.mean_motion,
    eccentricity: row.eccentricity,
    inclination: row.inclination,
    bstar: row.bstar,
    elementsHash: row.elements_hash,
    gp: rowToGpJson(row),
    rawSource: row.raw_source,
  };
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ noradId: string }> },
) {
  if (!rateLimit(request, 120)) {
    return jsonError(429, "Rate limit exceeded");
  }
  const { noradId } = await params;
  if (!isNoradId(noradId) || !getArchiveSatellite(Number(noradId))) {
    return jsonError(404, "Satellite not found");
  }

  const url = new URL(request.url);
  let fromUs: number | undefined;
  let toUs: number | undefined;
  try {
    fromUs = parseUtcParam(url.searchParams.get("from"), "from");
    toUs = parseUtcParam(url.searchParams.get("to"), "to");
  } catch (error) {
    return jsonError(400, error instanceof Error ? error.message : "Invalid time range");
  }

  const fromParam = url.searchParams.get("from");
  const toParam = url.searchParams.get("to");
  if (fromParam && toParam && utcRangeExceedsMax(fromParam, toParam)) {
    return jsonError(400, "Requested time range exceeds the maximum of 366 days");
  }

  const limit = Math.min(
    MAX_HISTORY_LIMIT,
    Math.max(1, Number(url.searchParams.get("limit") ?? 100) || 100),
  );
  const offset = Math.max(0, Number(url.searchParams.get("offset") ?? 0) || 0);
  const includeAdjacent = url.searchParams.get("adjacent") === "1";
  const orderParam = url.searchParams.get("order");
  if (orderParam && orderParam !== "asc" && orderParam !== "desc") {
    return jsonError(400, "order must be asc or desc");
  }
  const order = orderParam === "desc" ? "desc" : "asc";

  const db = await getArchiveDb();
  if (!db) {
    return jsonError(503, "Archive database is unavailable");
  }

  const history = await listOmmHistory(db, Number(noradId), {
    fromUs,
    toUs,
    limit,
    offset,
    includeAdjacent,
    order,
  });

  return jsonOk({
    noradId: Number(noradId),
    total: history.total,
    limit,
    offset,
    order,
    records: history.records.map(serialize),
    previous: history.previous ? serialize(history.previous) : null,
    next: history.next ? serialize(history.next) : null,
  });
}
