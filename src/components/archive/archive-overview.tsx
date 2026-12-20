"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { archiveSatelliteHref } from "@/lib/archive/paths";
import { getPurposeLabel } from "@/lib/localization";
import { getArchiveCatalogSatellite } from "@/lib/satellites";

interface SatelliteSummary {
  noradId: number;
  name: string;
  recordCount: number;
  legacy?: boolean;
}

function ommCountLabel(count: number): string {
  return count === 1 ? "1 OMM" : `${count} OMMs`;
}

export function ArchiveOverview({ host }: { host: string }) {
  const [satellites, setSatellites] = useState<SatelliteSummary[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void fetch("/api/v1/satellites")
      .then(async (response) => {
        if (!response.ok) {
          throw new Error("Unable to load the archive overview");
        }
        return response.json() as Promise<{ satellites: SatelliteSummary[] }>;
      })
      .then((payload) => setSatellites(payload.satellites))
      .catch((reason: unknown) => {
        setError(reason instanceof Error ? reason.message : "Unable to load archive");
      })
      .finally(() => setLoading(false));
  }, []);

  if (error) {
    return <p className="text-sm text-error">{error}</p>;
  }

  if (loading) {
    return (
      <div className="space-y-3">
        <div className="h-6 w-40 animate-pulse bg-surface-skeleton" />
        <div className="h-4 w-28 animate-pulse bg-surface-skeleton" />
      </div>
    );
  }

  const active = satellites.filter((satellite) => !satellite.legacy);
  const legacy = satellites.filter((satellite) => satellite.legacy);

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <SatelliteGroup host={host} title="In Orbit" satellites={active} />
      {legacy.length > 0 ? <SatelliteGroup host={host} title="Legacy" satellites={legacy} /> : null}
    </div>
  );
}

function SatelliteGroup({
  host,
  title,
  satellites,
}: {
  host: string;
  title: string;
  satellites: SatelliteSummary[];
}) {
  return (
    <section>
      <div className="flex items-center justify-between text-xs font-medium uppercase tracking-[0.14em] text-panel-heading">
        <span>{title}</span>
        <span className="font-normal tracking-normal text-muted normal-case">{satellites.length}</span>
      </div>
      <ul className="mt-4 space-y-1">
        {satellites.map((satellite) => {
          const catalog = getArchiveCatalogSatellite(satellite.noradId);
          return (
            <li key={satellite.noradId}>
              <Link
                href={archiveSatelliteHref(host, satellite.noradId)}
                className="flex items-center justify-between gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-surface-hover"
              >
                <span className="min-w-0">
                  <span className="block font-medium text-foreground">{satellite.name}</span>
                  <span className="mt-0.5 block text-xs text-muted">
                    {catalog ? getPurposeLabel("en", catalog.purpose) : `NORAD ${satellite.noradId}`}
                  </span>
                </span>
                <span className="shrink-0 text-sm tabular-nums text-muted">
                  {ommCountLabel(satellite.recordCount)}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
