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

/** Archive page for one satellite, from the tracker host or the archive host. */
export function trackerArchiveSatelliteHref(host: string, noradId: number | string): string {
  const hostname = host.split(":")[0]?.toLowerCase() ?? "";
  if (hostname === "orbit.spaceth.co" || hostname === "www.orbit.spaceth.co") {
    return `https://data.orbit.spaceth.co/satellites/${noradId}`;
  }
  return archiveSatelliteHref(host, noradId);
}

export function visualizationHref(host: string): string {
  const hostname = host.split(":")[0]?.toLowerCase() ?? "";
  const port = host.includes(":") ? host.slice(host.indexOf(":")) : "";
  if (hostname === "data.orbit.spaceth.co") {
    return "https://orbit.spaceth.co/";
  }
  if (hostname === "data.orbit.localhost") {
    return `http://localhost${port}/`;
  }
  return "/";
}
