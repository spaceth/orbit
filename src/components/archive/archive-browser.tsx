"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { ArchiveSatelliteList, type SatelliteSummary } from "@/components/archive/archive-overview";
import { archiveOverviewHref, archiveSatelliteHref } from "@/lib/archive/paths";
import { getArchiveCatalogSatellite } from "@/lib/satellites";

const SatelliteArchive = dynamic(
  () => import("@/components/archive/satellite-archive").then((mod) => mod.SatelliteArchive),
  { loading: () => <p className="text-sm text-muted">Loading satellite archive…</p> },
);

export function ArchiveBrowser({
  host,
  initialNoradId,
}: {
  host: string;
  initialNoradId?: number;
}) {
  const router = useRouter();
  const selectedNoradId = initialNoradId ?? null;
  const [satellites, setSatellites] = useState<SatelliteSummary[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const selectedName =
    selectedNoradId === null
      ? null
      : (satellites.find((satellite) => satellite.noradId === selectedNoradId)?.name ??
        getArchiveCatalogSatellite(selectedNoradId)?.name ??
        `NORAD ${selectedNoradId}`);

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

  const selectSatellite = (noradId: number) => {
    router.push(archiveSatelliteHref(host, noradId));
  };

  const showSatellites = () => {
    router.push(archiveOverviewHref(host));
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <nav aria-label="Breadcrumb" className="mb-3 shrink-0 text-xs text-muted md:hidden">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li>
            {selectedName ? (
              <button type="button" onClick={showSatellites} className="transition-colors hover:text-foreground">
                Archive
              </button>
            ) : (
              <span className="text-foreground">Archive</span>
            )}
          </li>
          {selectedName ? (
            <>
              <li aria-hidden>/</li>
              <li className="text-foreground">{selectedName}</li>
            </>
          ) : null}
        </ol>
      </nav>
    <div className="flex min-h-0 flex-1 flex-col md:grid md:grid-cols-[16.5rem_minmax(0,1fr)] md:gap-0">
      <aside
        className={`min-h-0 flex-1 overflow-y-auto overscroll-contain md:block md:border-r md:border-[var(--material-edge)] md:pr-4 ${
          selectedNoradId ? "hidden" : "block"
        }`}
      >
        {error ? <p className="text-sm text-error">{error}</p> : null}
        {loading ? (
          <div className="space-y-3">
            <div className="h-4 w-28 animate-pulse bg-surface-skeleton" />
            <div className="h-8 w-full animate-pulse bg-surface-skeleton" />
          </div>
        ) : null}
        {!loading && !error ? (
          <ArchiveSatelliteList
            satellites={satellites}
            selectedNoradId={selectedNoradId}
            onSelect={selectSatellite}
          />
        ) : null}
      </aside>

      <section
        className={`min-h-0 flex-1 overflow-y-auto overscroll-contain md:block md:pl-5 ${
          selectedNoradId ? "block" : "hidden"
        }`}
      >
        {selectedNoradId ? (
          <SatelliteArchive
            key={selectedNoradId}
            noradId={String(selectedNoradId)}
            onShowSatellites={showSatellites}
          />
        ) : (
          <p className="hidden text-sm text-muted md:block">Select a satellite to see its archive.</p>
        )}
      </section>
    </div>
    </div>
  );
}
