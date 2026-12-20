import { isNoradId } from "@/lib/celestrak/policy";
import { getArchiveDb } from "@/lib/archive/cloudflare";
import { jsonError, jsonOk, rateLimit } from "@/lib/archive/http";
import { getCoverage, getSchedule } from "@/lib/archive/queries";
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

  const coverage = await getCoverage(db, Number(noradId));
  const schedule = await getSchedule(db, Number(noradId));
  return jsonOk({
    noradId: Number(noradId),
    recordCount: coverage?.record_count ?? 0,
    earliestEpoch: coverage?.earliest_epoch ?? null,
    latestEpoch: coverage?.latest_epoch ?? null,
    firstObservedAt: coverage?.first_observed_at ?? null,
    lastObservedAt: coverage?.last_observed_at ?? null,
    lastSuccessAt: schedule?.last_success_at ?? null,
    lastAttemptAt: schedule?.last_attempt_at ?? null,
    nextFetchAt: schedule?.next_fetch_at ?? null,
  });
}
