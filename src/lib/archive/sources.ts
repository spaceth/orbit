export interface ArchiveSourceCount {
  source: string;
  importKind: string;
  recordCount: number;
}

export function formatArchiveSource(source: string): string {
  if (source === "celestrak-gp-csv") return "CelesTrak";
  if (source === "spacetrack-tle") return "Space-Track";
  return source;
}

export function formatArchiveImportKind(importKind: string): string {
  if (importKind === "historical_import") return "historical import";
  if (importKind === "realtime") return "live collection";
  return importKind.replaceAll("_", " ");
}

export function formatArchiveSourceLine(entry: ArchiveSourceCount): string {
  const count = entry.recordCount === 1 ? "1 record" : `${entry.recordCount} records`;
  return `${formatArchiveSource(entry.source)}, ${formatArchiveImportKind(entry.importKind)}, ${count}`;
}
