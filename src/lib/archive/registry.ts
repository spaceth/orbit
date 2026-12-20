import { LEGACY_SATELLITES } from "@/data/legacy-satellites";
import { SATELLITES } from "@/data/satellites";

export interface ArchiveSatellite {
  noradId: number;
  objectId?: string;
  name: string;
  slug: string;
  archiveEnabled: boolean;
  trackingEnabled: boolean;
}

/** Source of truth: project registries. User-added My Satellites are excluded. */
export function getArchiveRegistry(): ArchiveSatellite[] {
  const tracked = SATELLITES.map((satellite) => ({
    noradId: satellite.noradId,
    name: satellite.name,
    slug: satellite.id,
    archiveEnabled: true,
    trackingEnabled: true,
  }));

  const legacy = LEGACY_SATELLITES.flatMap((satellite) => {
    if (!satellite.noradId) {
      return [];
    }
    return [
      {
        noradId: satellite.noradId,
        name: satellite.name,
        slug: satellite.id,
        archiveEnabled: true,
        trackingEnabled: false,
      },
    ];
  });

  return [...tracked, ...legacy];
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
