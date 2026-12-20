import { getArchiveDb } from "@/lib/archive/cloudflare";
import { jsonError, jsonOk, rateLimit } from "@/lib/archive/http";
import {
  isMissingArchiveSchema,
  loadArchiveOverview,
  uninitializedArchiveOverview,
} from "@/lib/archive/overview";

export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return jsonOk({});
}

export async function GET(request: Request) {
  if (!rateLimit(request)) {
    return jsonError(429, "Rate limit exceeded");
  }

  const db = await getArchiveDb();
  if (!db) {
    return jsonOk({ satellites: uninitializedArchiveOverview() });
  }

  try {
    const satellites = await loadArchiveOverview(db);
    return jsonOk({ satellites }, { cacheSeconds: 60 });
  } catch (error) {
    if (isMissingArchiveSchema(error)) {
      return jsonOk({ satellites: uninitializedArchiveOverview() });
    }
    return jsonError(503, "Archive overview is unavailable");
  }
}
