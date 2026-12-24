import { formatOmmAge } from "@/lib/operation-time";
import type { UiText } from "@/lib/localization";
import type { OmmData } from "@/types/satellite";

/** Fields that identify the tracker OMM among archived records, including revisions of one epoch. */
export interface LiveOmmMatchFields {
  epoch: string;
  meanMotion: number;
  eccentricity: number;
  inclination: number;
  bstar: number;
}

export function archiveRecordMatchesLiveOmm(
  record: LiveOmmMatchFields,
  live: LiveOmmMatchFields | null,
): boolean {
  if (!live) {
    return false;
  }
  return (
    record.epoch === live.epoch &&
    record.meanMotion === live.meanMotion &&
    record.eccentricity === live.eccentricity &&
    record.inclination === live.inclination &&
    record.bstar === live.bstar
  );
}

/** Same relative-time wording as the visualization page, wrapped for the records list. */
export function formatArchiveRecordAge(epoch: string, ui: UiText, live: boolean): string {
  const age = formatOmmAge(epoch, ui);
  return live ? `Live (${age})` : `(${age})`;
}

export function liveOmmMatchFields(omm: OmmData): LiveOmmMatchFields {
  return {
    epoch: omm.epoch,
    meanMotion: omm.meanMotion,
    eccentricity: omm.eccentricity,
    inclination: omm.inclination,
    bstar: omm.bstar,
  };
}
