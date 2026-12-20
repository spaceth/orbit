import type { D1DatabaseLike, SatelliteRow } from "./d1";
import { getCoverage, getSatellite, getSchedule } from "./queries";
import { getArchiveRegistry, type ArchiveSatellite } from "./registry";
import { syncRegistry } from "@/lib/ingest/store";

export interface ArchiveOverviewSatellite {
  noradId: number;
  name: string;
  slug: string;
  objectId: string | null;
  archiveEnabled: boolean;
  trackingEnabled: boolean;
  legacy: boolean;
  recordCount: number;
  earliestEpoch: string | null;
  latestEpoch: string | null;
  lastSuccessAt: string | null;
  dataAgeSeconds: number | null;
  status: "active" | "awaiting-first-record" | "uninitialized";
}

export function uninitializedArchiveOverview(): ArchiveOverviewSatellite[] {
  return getArchiveRegistry().map((satellite) => ({
    noradId: satellite.noradId,
    name: satellite.name,
    slug: satellite.slug,
    objectId: satellite.objectId ?? null,
    archiveEnabled: satellite.archiveEnabled,
    trackingEnabled: satellite.trackingEnabled,
    legacy: satellite.legacy,
    recordCount: 0,
    earliestEpoch: null,
    latestEpoch: null,
    lastSuccessAt: null,
    dataAgeSeconds: null,
    status: "uninitialized",
  }));
}

export function isMissingArchiveSchema(error: unknown): boolean {
  const messages: string[] = [];
  let current: unknown = error;
  for (let depth = 0; depth < 4 && current; depth += 1) {
    if (current instanceof Error) {
      messages.push(current.message);
      current = current.cause;
      continue;
    }
    messages.push(String(current));
    break;
  }
  return messages.some((message) => /no such table/i.test(message));
}

function overviewRow(
  satellite: ArchiveSatellite,
  row: SatelliteRow | null,
  coverage: Awaited<ReturnType<typeof getCoverage>>,
  schedule: Awaited<ReturnType<typeof getSchedule>>,
): ArchiveOverviewSatellite {
  const latestUs = coverage?.latest_us ?? null;
  const recordCount = coverage?.record_count ?? 0;
  return {
    noradId: satellite.noradId,
    name: row?.name ?? satellite.name,
    slug: row?.slug ?? satellite.slug,
    objectId: row?.object_id ?? satellite.objectId ?? null,
    archiveEnabled: satellite.archiveEnabled,
    trackingEnabled: satellite.trackingEnabled,
    legacy: satellite.legacy,
    recordCount,
    earliestEpoch: coverage?.earliest_epoch ?? null,
    latestEpoch: coverage?.latest_epoch ?? null,
    lastSuccessAt: schedule?.last_success_at ?? null,
    dataAgeSeconds:
      latestUs === null ? null : Math.max(0, Math.floor((Date.now() * 1000 - latestUs) / 1_000_000)),
    status: recordCount > 0 ? "active" : "awaiting-first-record",
  };
}

export async function loadArchiveOverview(db: D1DatabaseLike): Promise<ArchiveOverviewSatellite[]> {
  try {
    await syncRegistry(db, new Date().toISOString());
  } catch {
    // The code registry still lists every archive satellite if the write fails.
  }

  const satellites = await Promise.all(
    getArchiveRegistry().map(async (satellite) => {
      const row = await getSatellite(db, satellite.noradId);
      const coverage = await getCoverage(db, satellite.noradId);
      const schedule = await getSchedule(db, satellite.noradId);
      return overviewRow(satellite, row, coverage, schedule);
    }),
  );

  return satellites.sort((left, right) => left.name.localeCompare(right.name));
}
