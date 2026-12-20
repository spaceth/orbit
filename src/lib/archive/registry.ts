import { LEGACY_SATELLITES } from "@/data/legacy-satellites";
import { SATELLITES } from "@/data/satellites";

export interface ArchiveSatellite {
  noradId: number;
  objectId?: string;
  name: string;
  slug: string;
  archiveEnabled: boolean;
  trackingEnabled: boolean;
  legacy: boolean;
}

/** Archive targets: in-orbit satellites plus legacy satellites. My Satellites entries stay excluded. */
export function getArchiveRegistry(): ArchiveSatellite[] {
  const active = SATELLITES.map((satellite) => ({
    noradId: satellite.noradId,
    name: satellite.name,
    slug: satellite.id,
    archiveEnabled: true,
    trackingEnabled: true,
    legacy: false,
  }));
  const legacy = LEGACY_SATELLITES.flatMap((satellite) =>
    satellite.noradId === undefined
      ? []
      : [
          {
            noradId: satellite.noradId,
            name: satellite.name,
            slug: satellite.id,
            archiveEnabled: true,
            trackingEnabled: false,
            legacy: true,
          },
        ],
  );
  return [...active, ...legacy];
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
