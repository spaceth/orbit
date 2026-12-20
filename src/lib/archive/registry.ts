import { SATELLITES } from "@/data/satellites";

export interface ArchiveSatellite {
  noradId: number;
  objectId?: string;
  name: string;
  slug: string;
  archiveEnabled: boolean;
  trackingEnabled: boolean;
}

/** Source of truth: the in-orbit registry. Legacy and My Satellites entries are excluded. */
export function getArchiveRegistry(): ArchiveSatellite[] {
  return SATELLITES.map((satellite) => ({
    noradId: satellite.noradId,
    name: satellite.name,
    slug: satellite.id,
    archiveEnabled: true,
    trackingEnabled: true,
  }));
}

export function getArchiveSatellite(noradId: number): ArchiveSatellite | undefined {
  return getArchiveRegistry().find((satellite) => satellite.noradId === noradId);
}

export function isArchiveTarget(noradId: number): boolean {
  return getArchiveSatellite(noradId)?.archiveEnabled === true;
}

export function isTrackedRegistrySatellite(noradId: number): boolean {
  return SATELLITES.some((satellite) => satellite.noradId === noradId);
}
