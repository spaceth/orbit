import { getAdminToken, getArchiveDb } from "@/lib/archive/cloudflare";
import { jsonError, jsonOk } from "@/lib/archive/http";
import { runScheduledIngestion } from "@/lib/ingest/run";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const token = await getAdminToken();
  const provided = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token || provided !== token) {
    return jsonError(401, "Unauthorized");
  }

  const db = await getArchiveDb();
  if (!db) {
    return jsonError(503, "Archive database is unavailable");
  }

  const result = await runScheduledIngestion(db);
  return jsonOk(result);
}
