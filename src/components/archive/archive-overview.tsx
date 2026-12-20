"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { ArchiveChevron } from "@/components/archive/archive-chevron";
import { useLocale } from "@/components/locale-provider";
import { archiveSatelliteHref } from "@/lib/archive/paths";
import { getPurposeLabel } from "@/lib/localization";
import { getSatelliteByNoradId } from "@/lib/satellites";

interface SatelliteSummary {
  noradId: number;
  name: string;
  objectId: string | null;
  earliestEpoch: string | null;
  latestEpoch: string | null;
  recordCount: number;
  lastSuccessAt: string | null;
  dataAgeSeconds: number | null;
  status: string;
}

function formatAge(seconds: number | null): string {
  if (seconds === null) {
    return "—";
  }
  if (seconds < 3600) {
    return `${Math.floor(seconds / 60)} min`;
  }
  if (seconds < 86400) {
    return `${(seconds / 3600).toFixed(1)} h`;
  }
  return `${(seconds / 86400).toFixed(1)} d`;
}

function statusLabel(status: string): string {
  if (status === "active") {
    return "Collecting";
  }
  if (status === "awaiting-first-record") {
    return "Awaiting first record";
  }
  return "Starting";
}

export function ArchiveOverview({ host }: { host: string }) {
  const { locale, ui } = useLocale();
  const [satellites, setSatellites] = useState<SatelliteSummary[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(true);
  const [openNoradId, setOpenNoradId] = useState<number | null>(null);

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

  return (
    <section>
      <button
        type="button"
        onClick={() => setExpanded((value) => !value)}
        className="flex w-full items-center gap-1.5 text-left text-xs font-medium uppercase tracking-[0.14em] text-panel-heading transition-colors hover:text-foreground"
        aria-expanded={expanded}
      >
        <ArchiveChevron expanded={expanded} />
        {ui.inOrbit}
        <span className="ml-auto font-normal tracking-normal text-muted normal-case">
          {satellites.length}
        </span>
      </button>

      {expanded ? (
        <div className="mt-4 space-y-1">
          {satellites.map((satellite) => {
            const catalog = getSatelliteByNoradId(satellite.noradId);
            const open = openNoradId === satellite.noradId;
            return (
              <div key={satellite.noradId} className="rounded-xl">
                <div className="flex items-center rounded-xl transition-colors hover:bg-surface-hover">
                  <Link
                    href={archiveSatelliteHref(host, satellite.noradId)}
                    className="flex min-w-0 flex-1 items-center justify-between px-2 py-2 text-left text-sm"
                  >
                    <span className="font-medium text-foreground">{satellite.name}</span>
                    <span className="ml-2 shrink-0 text-xs text-muted">
                      {catalog ? getPurposeLabel(locale, catalog.purpose) : `${satellite.recordCount} records`}
                    </span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => setOpenNoradId(open ? null : satellite.noradId)}
                    className="mr-1 flex h-8 w-8 shrink-0 items-center justify-center text-muted transition-colors hover:text-foreground"
                    aria-expanded={open}
                    aria-label={`${open ? "Hide" : "Show"} archive details for ${satellite.name}`}
                  >
                    <ArchiveChevron expanded={open} />
                  </button>
                </div>
                {open ? (
                  <dl className="mx-2 mb-2 grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl bg-surface-hover px-3 py-3 text-sm">
                    <div>
                      <dt className="text-muted">Records</dt>
                      <dd className="mt-0.5 font-medium tabular-nums text-foreground">
                        {satellite.recordCount}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted">Status</dt>
                      <dd className="mt-0.5 font-medium text-foreground">
                        {statusLabel(satellite.status)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted">Latest epoch</dt>
                      <dd className="mt-0.5 font-medium tabular-nums text-foreground">
                        {satellite.latestEpoch ?? "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted">Data age</dt>
                      <dd className="mt-0.5 font-medium tabular-nums text-foreground">
                        {formatAge(satellite.dataAgeSeconds)}
                      </dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-muted">NORAD</dt>
                      <dd className="mt-0.5 font-medium tabular-nums text-foreground">
                        {satellite.noradId}
                        {satellite.objectId ? ` · ${satellite.objectId}` : ""}
                      </dd>
                    </div>
                    <div className="col-span-2">
                      <Link
                        href={archiveSatelliteHref(host, satellite.noradId)}
                        className="round-control pressable inline-flex px-3 py-1 text-sm text-foreground"
                      >
                        Open records
                      </Link>
                    </div>
                  </dl>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : null}
    </section>
  );
}
