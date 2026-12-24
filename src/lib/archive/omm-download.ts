import { serializeOmmKvn } from "@/lib/gp/omm-kvn";
import { normalizeGp } from "@/lib/gp/parse";
import type { GpRecord } from "@/lib/gp/types";

export function hasArchiveDateFilter(from: string, to: string): boolean {
  return Boolean(from || to);
}

export function bulkOmmDownloadLabel(from: string, to: string, total: number): string {
  if (!hasArchiveDateFilter(from, to)) {
    return `Download all ${total} archived OMM records`;
  }
  return `Download ${total} OMM records in this range`;
}

function stamp(value: string): string {
  return value.replace(/[:.]/g, "");
}

export function bulkOmmFilename(noradId: number, from: string, to: string): string {
  if (!hasArchiveDateFilter(from, to)) {
    return `${noradId}_all.omm`;
  }
  const start = from ? stamp(from) : "start";
  const end = to ? stamp(to) : "end";
  return `${noradId}_${start}_${end}.omm`;
}

/** Concatenate archived GP records as CCSDS OMM KVN, matching a single-record download. */
export function serializeArchiveOmmCollection(
  records: Array<{ gp: Record<string, string | number> }>,
  options?: { creationDate?: Date },
): string {
  const creationDate = options?.creationDate ?? new Date();
  return records
    .map((record) => serializeOmmKvn(normalizeGp(record.gp as unknown as GpRecord), { creationDate }))
    .join("");
}
