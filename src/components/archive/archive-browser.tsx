"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { ArchiveSatelliteList, type SatelliteSummary } from "@/components/archive/archive-overview";
import { SatelliteArchive } from "@/components/archive/satellite-archive";
import { archiveSatelliteHref } from "@/lib/archive/paths";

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

  return (
    <div className="grid min-h-0 flex-1 grid-rows-[minmax(7.5rem,28%)_minmax(0,1fr)] gap-3 md:grid-cols-[16.5rem_minmax(0,1fr)] md:grid-rows-1 md:gap-0">
      <aside className="min-h-0 overflow-y-auto overscroll-contain md:border-r md:border-[var(--material-edge)] md:pr-4">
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

      <section className="min-h-0 overflow-y-auto overscroll-contain md:pl-5">
        {selectedNoradId ? (
          <SatelliteArchive key={selectedNoradId} noradId={String(selectedNoradId)} />
        ) : (
          <p className="text-sm text-muted">Select a satellite to see its archive.</p>
        )}
      </section>
    </div>
  );
}
