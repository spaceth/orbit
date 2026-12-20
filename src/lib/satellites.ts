import { LEGACY_SATELLITES } from "@/data/legacy-satellites";
import { SATELLITES } from "@/data/satellites";
import type { LegacySatelliteRecord, SatelliteRecord } from "@/types/satellite";

export { SATELLITES };

const satelliteByNoradId = new Map<number, SatelliteRecord>(
  SATELLITES.map((satellite) => [satellite.noradId, satellite]),
);

const legacyByNoradId = new Map<number, LegacySatelliteRecord>(
  LEGACY_SATELLITES.flatMap((satellite) =>
    satellite.noradId === undefined ? [] : [[satellite.noradId, satellite]],
  ),
);

export function getSatelliteByNoradId(noradId: number): SatelliteRecord | undefined {
  return satelliteByNoradId.get(noradId);
}

export function getArchiveCatalogSatellite(
  noradId: number,
): SatelliteRecord | LegacySatelliteRecord | undefined {
  return satelliteByNoradId.get(noradId) ?? legacyByNoradId.get(noradId);
}
