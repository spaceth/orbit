"use client";

import { useEffect, useRef } from "react";

import { getPurposeLabel } from "@/lib/localization";
import { getArchiveCatalogSatellite } from "@/lib/satellites";

export interface SatelliteSummary {
  noradId: number;
  name: string;
  recordCount: number;
  legacy?: boolean;
}

function ommCountLabel(count: number): string {
  return count === 1 ? "1 OMM" : `${count} OMMs`;
}

export function ArchiveSatelliteList({
  satellites,
  selectedNoradId,
  onSelect,
}: {
  satellites: SatelliteSummary[];
  selectedNoradId: number | null;
  onSelect: (noradId: number) => void;
}) {
  const active = satellites.filter((satellite) => !satellite.legacy);
  const legacy = satellites.filter((satellite) => satellite.legacy);

  return (
    <div className="flex flex-col gap-5">
      <SatelliteGroup
        title="In Orbit"
        satellites={active}
        selectedNoradId={selectedNoradId}
        onSelect={onSelect}
      />
      {legacy.length > 0 ? (
        <SatelliteGroup
          title="Legacy"
          satellites={legacy}
          selectedNoradId={selectedNoradId}
          onSelect={onSelect}
        />
      ) : null}
    </div>
  );
}

function SatelliteGroup({
  title,
  satellites,
  selectedNoradId,
  onSelect,
}: {
  title: string;
  satellites: SatelliteSummary[];
  selectedNoradId: number | null;
  onSelect: (noradId: number) => void;
}) {
  return (
    <section>
      <div className="flex items-center justify-between text-xs font-medium uppercase tracking-[0.14em] text-panel-heading">
        <span>{title}</span>
        <span className="font-normal tracking-normal text-muted normal-case">{satellites.length}</span>
      </div>
      <ul className="mt-2 space-y-1">
        {satellites.map((satellite) => {
          const catalog = getArchiveCatalogSatellite(satellite.noradId);
          const selected = selectedNoradId === satellite.noradId;
          return (
            <li key={satellite.noradId}>
              <SatelliteButton
                selected={selected}
                onSelect={() => onSelect(satellite.noradId)}
                name={satellite.name}
                detail={catalog ? getPurposeLabel("en", catalog.purpose) : `NORAD ${satellite.noradId}`}
                count={ommCountLabel(satellite.recordCount)}
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function SatelliteButton({
  selected,
  onSelect,
  name,
  detail,
  count,
}: {
  selected: boolean;
  onSelect: () => void;
  name: string;
  detail: string;
  count: string;
}) {
  const ref = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (selected) {
      ref.current?.scrollIntoView({ block: "nearest" });
    }
  }, [selected]);

  return (
    <button
      ref={ref}
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`flex w-full items-center justify-between gap-3 rounded-xl px-2 py-1 text-left transition-colors ${
        selected ? "bg-surface-active" : "hover:bg-surface-hover"
      }`}
    >
      <span className="min-w-0">
        <span className="block text-sm font-medium text-foreground">{name}</span>
        <span className="mt-0.5 hidden text-xs text-muted md:block">{detail}</span>
      </span>
      <span className="shrink-0 text-xs tabular-nums text-muted">{count}</span>
    </button>
  );
}
