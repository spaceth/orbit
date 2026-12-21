"use client";

import { CopyNoradId } from "@/components/copy-norad-id";
import { OperationCounter } from "@/components/operation-counter";
import { getLegacySatelliteDescription, getSatelliteDescription } from "@/data/satellite-i18n";
import { getPurposeLabel } from "@/lib/localization";
import { formatLaunchDate } from "@/lib/operation-time";
import { formatArchiveSourceLine, type ArchiveSourceCount } from "@/lib/archive/sources";
import { getArchiveCatalogSatellite } from "@/lib/satellites";

export function ArchiveSatelliteInfo({
  noradId,
  fallbackName,
  latestEpoch,
  earliestEpoch,
  recordCount,
  sources,
}: {
  noradId: number;
  fallbackName?: string;
  latestEpoch?: string | null;
  earliestEpoch?: string | null;
  recordCount?: number;
  sources?: ArchiveSourceCount[];
}) {
  const satellite = getArchiveCatalogSatellite(noradId);
  const ended = satellite && "endOfMission" in satellite ? satellite.endOfMission : undefined;
  const name = satellite?.name ?? fallbackName ?? `NORAD ${noradId}`;
  const description =
    satellite && "endOfMission" in satellite
      ? getLegacySatelliteDescription("en", satellite.id)
      : getSatelliteDescription("en", noradId);

  return (
    <section>
      <h2 className="text-2xl font-semibold tracking-tight text-foreground">{name}</h2>
      {satellite?.launchDate && !ended ? <OperationCounter launchDate={satellite.launchDate} /> : null}
      {ended ? <p className="mt-1 text-sm text-muted">End of mission {ended}</p> : null}
      {satellite ? (
        <p className="mt-1 text-sm text-muted">{getPurposeLabel("en", satellite.purpose)}</p>
      ) : null}
      <p className="mt-1 text-sm text-muted">
        <CopyNoradId key={noradId} noradId={noradId} />
        {latestEpoch ? ` · OMM ${latestEpoch}` : null}
      </p>
      {description ? (
        <p className="mt-2 text-sm leading-relaxed text-muted">{description}</p>
      ) : null}
      {satellite?.launchDate || satellite?.launchVehicle || satellite?.operator ? (
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
          {satellite.launchDate ? (
            <div>
              <dt className="text-muted">Launch date</dt>
              <dd className="mt-0.5 font-medium tabular-nums text-foreground">
                {formatLaunchDate(satellite.launchDate, "en")}
              </dd>
            </div>
          ) : null}
          {satellite.launchVehicle ? (
            <div>
              <dt className="text-muted">Launch vehicle</dt>
              <dd className="mt-0.5 font-medium text-foreground">{satellite.launchVehicle}</dd>
            </div>
          ) : null}
          {satellite.operator ? (
            <div>
              <dt className="text-muted">Operator</dt>
              <dd className="mt-0.5 font-medium text-foreground">{satellite.operator}</dd>
            </div>
          ) : null}
        </dl>
      ) : null}
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
        <div>
          <dt className="text-muted">Archived records</dt>
          <dd className="mt-0.5 font-medium tabular-nums text-foreground">{recordCount ?? 0}</dd>
        </div>
        {earliestEpoch ? (
          <div>
            <dt className="text-muted">First epoch</dt>
            <dd className="mt-0.5 break-all font-medium text-foreground">{earliestEpoch}</dd>
          </div>
        ) : null}
        <div className="col-span-2">
          <dt className="text-muted">Data source</dt>
          <dd className="mt-0.5 font-medium text-foreground">
            {sources && sources.length > 0
              ? sources.map((entry) => formatArchiveSourceLine(entry)).join(" · ")
              : "No archived source yet"}
          </dd>
        </div>
      </dl>
    </section>
  );
}
