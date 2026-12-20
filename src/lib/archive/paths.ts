const ARCHIVE_HOSTS = new Set(["data.orbit.spaceth.co", "data.orbit.localhost"]);

export function isArchiveHost(host: string): boolean {
  const hostname = host.split(":")[0]?.toLowerCase() ?? "";
  return ARCHIVE_HOSTS.has(hostname);
}

export function archiveOverviewHref(host: string): string {
  return isArchiveHost(host) ? "/" : "/archive";
}

export function archiveSatelliteHref(host: string, noradId: number | string): string {
  return isArchiveHost(host) ? `/satellites/${noradId}` : `/archive/satellites/${noradId}`;
}

export function visualizationHref(host: string): string {
  return isArchiveHost(host) ? "https://orbit.spaceth.co/" : "/";
}
