"use client";

import { CopyNoradId } from "@/components/copy-norad-id";
import { useLocale } from "@/components/locale-provider";
import { OperationCounter } from "@/components/operation-counter";
import { getSatelliteDescription } from "@/data/satellite-i18n";
import { getPurposeLabel } from "@/lib/localization";
import { formatLaunchDate } from "@/lib/operation-time";
import { getSatelliteByNoradId } from "@/lib/satellites";

export function ArchiveSatelliteInfo({
  noradId,
  fallbackName,
  latestEpoch,
}: {
  noradId: number;
  fallbackName?: string;
  latestEpoch?: string | null;
}) {
  const { locale, ui } = useLocale();
  const satellite = getSatelliteByNoradId(noradId);
  const name = satellite?.name ?? fallbackName ?? `NORAD ${noradId}`;

  return (
    <section>
      <h2 className="text-2xl font-semibold tracking-tight text-foreground">{name}</h2>
      {satellite?.launchDate ? <OperationCounter launchDate={satellite.launchDate} /> : null}
      {satellite ? (
        <p className="mt-1 text-sm text-muted">{getPurposeLabel(locale, satellite.purpose)}</p>
      ) : null}
      <p className="mt-1 text-sm text-muted">
        <CopyNoradId key={noradId} noradId={noradId} />
        {latestEpoch ? ` · OMM ${latestEpoch}` : null}
      </p>
      {getSatelliteDescription(locale, noradId) ? (
        <p className="mt-3 text-sm leading-relaxed text-muted">
          {getSatelliteDescription(locale, noradId)}
        </p>
      ) : null}
      {satellite?.launchDate || satellite?.launchVehicle || satellite?.operator ? (
        <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
          {satellite.launchDate ? (
            <div>
              <dt className="text-muted">{ui.launchDate}</dt>
              <dd className="mt-0.5 font-medium tabular-nums text-foreground">
                {formatLaunchDate(satellite.launchDate, locale)}
              </dd>
            </div>
          ) : null}
          {satellite.launchVehicle ? (
            <div>
              <dt className="text-muted">{ui.launchVehicle}</dt>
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
    </section>
  );
}
