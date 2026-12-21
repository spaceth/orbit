import { isNoradId } from "@/lib/celestrak/policy";
import { meanAltitudeHistory } from "@/lib/archive/altitude";
import { getArchiveDb } from "@/lib/archive/cloudflare";
import { jsonError, jsonOk, rateLimit } from "@/lib/archive/http";
import { listAltitudeSamples } from "@/lib/archive/queries";
import { getArchiveSatellite } from "@/lib/archive/registry";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ noradId: string }> },
) {
  if (!rateLimit(request, 60)) {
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

  try {
    const rows = await listAltitudeSamples(db, Number(noradId));
    const history = meanAltitudeHistory(
      rows.map((row) => ({
        epochUnixUs: row.epoch_unix_us,
        epoch: row.original_epoch_string,
        meanMotion: row.mean_motion,
        revision: row.revision,
      })),
    );
    return jsonOk(
      {
        noradId: Number(noradId),
        interval: history.interval,
        points: history.points,
      },
      { cacheSeconds: 60 },
    );
  } catch {
    return jsonError(503, "Altitude history is unavailable");
  }
}
