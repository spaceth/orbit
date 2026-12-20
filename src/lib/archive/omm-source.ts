import { getFallbackOmm } from "@/lib/omm-fallback";
import { fetchOmmFromCelestrak } from "@/lib/omm";
import type { OmmData } from "@/types/satellite";
import {
  LOOKUP_CACHE_TTL_MS,
  celestrakGpCsvUrl,
  isNoradId,
  shouldHaltProvider,
} from "@/lib/celestrak/policy";
import { normalizeGp, parseGpCsv } from "@/lib/gp/parse";
import { validateNormalizedGp } from "@/lib/gp/validate";
import { readProviderHalt, writeProviderHalt } from "@/lib/ingest/provider-state";

import { getArchiveDb } from "./cloudflare";
import {
  getCachedLatestOmm,
  getLatestValidOmm,
  getLookupCache,
  putLookupCache,
  rowToOmmData,
} from "./queries";
import { isTrackedRegistrySatellite } from "./registry";

function gpToAppOmm(raw: ReturnType<typeof normalizeGp>): OmmData {
  return {
    noradId: raw.noradId,
    name: raw.objectName,
    objectId: raw.objectId,
    epoch: raw.epoch,
    meanMotion: raw.meanMotion,
    eccentricity: raw.eccentricity,
    inclination: raw.inclination,
    raOfAscNode: raw.raOfAscNode,
    argOfPericenter: raw.argOfPericenter,
    meanAnomaly: raw.meanAnomaly,
    bstar: raw.bstar,
    meanMotionDot: raw.meanMotionDot,
    meanMotionDdot: raw.meanMotionDdot,
    ephemerisType: raw.ephemerisType,
    classificationType: raw.classificationType,
    elementSetNo: raw.elementSetNo,
    revAtEpoch: raw.revAtEpoch,
    raw: raw.raw,
  };
}

async function lookupUserSatellite(noradId: number): Promise<OmmData> {
  const db = await getArchiveDb();
  const nowIso = new Date().toISOString();
  if (db) {
    const cached = await getLookupCache(db, noradId, nowIso);
    if (cached) {
      return cached;
    }
    const halted = await readProviderHalt(db, nowIso);
    if (halted) {
      throw new Error(`CelesTrak provider halted: ${halted}`);
    }
  }

  const transientStatuses = new Set([522, 523, 524, 525, 530]);
  let response: Response | undefined;
  let body = "";
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      response = await fetch(celestrakGpCsvUrl(noradId), {
        headers: {
          Accept: "text/csv",
          "Accept-Encoding": "gzip, deflate, br",
          "User-Agent": "Spaceth-Orbit-Archive/1.0 (https://orbit.spaceth.co)",
        },
        next: { revalidate: Math.floor(LOOKUP_CACHE_TTL_MS / 1000) },
      });
      body = await response.text();
      lastError = undefined;
      if (!transientStatuses.has(response.status) || attempt === 2) {
        break;
      }
    } catch (error) {
      lastError = error;
      response = undefined;
      if (attempt === 2) {
        break;
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 1500 * (attempt + 1)));
  }

  if (lastError && !response) {
    throw lastError instanceof Error ? lastError : new Error("CelesTrak lookup failed");
  }

  if (!response || response.status !== 200) {
    if (db && response && shouldHaltProvider(response.status)) {
      await writeProviderHalt(db, response.status, body.slice(0, 500), Date.now());
    }
    throw new Error(`OMM lookup failed with status ${response?.status ?? "unknown"}`);
  }

  const gp = normalizeGp(parseGpCsv(body));
  const validation = validateNormalizedGp(gp, noradId);
  if (!validation.ok) {
    throw new Error(validation.errors.join("; "));
  }

  const omm = gpToAppOmm(gp);
  if (db) {
    await putLookupCache(
      db,
      noradId,
      omm,
      nowIso,
      new Date(Date.now() + LOOKUP_CACHE_TTL_MS).toISOString(),
    );
  }
  return omm;
}

/**
 * Resolve an OMM for the existing Orbit frontend contract.
 * Registered satellites never trigger a live CelesTrak request.
 */
export async function resolveOmmForTracker(id: string): Promise<
  | { ok: true; omm: OmmData }
  | { ok: false; status: 404 | 503; error: string }
> {
  if (!isNoradId(id)) {
    return { ok: false, status: 404, error: "Satellite not found" };
  }

  const noradId = Number(id);
  const db = await getArchiveDb();

  if (isTrackedRegistrySatellite(noradId)) {
    if (db) {
      try {
        const latest = await getLatestValidOmm(db, noradId);
        if (latest) {
          return { ok: true, omm: rowToOmmData(latest) };
        }
        const cached = await getCachedLatestOmm(db, noradId);
        if (cached) {
          return { ok: true, omm: cached };
        }
      } catch {
        // Fall through to the bundled snapshot if the archive is unavailable.
      }
    }
    const fallback = getFallbackOmm(noradId);
    if (fallback) {
      return { ok: true, omm: fallback };
    }
    return { ok: false, status: 503, error: "Failed to fetch OMM" };
  }

  try {
    const omm = db ? await lookupUserSatellite(noradId) : await fetchOmmFromCelestrak(noradId);
    return { ok: true, omm };
  } catch {
    return { ok: false, status: 503, error: "Failed to fetch OMM" };
  }
}
