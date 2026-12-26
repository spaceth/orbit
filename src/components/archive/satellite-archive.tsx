"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";

import { AltitudeChart } from "@/components/archive/altitude-chart";
import { ArchiveChevron } from "@/components/archive/archive-chevron";
import { ArchiveSatelliteInfo } from "@/components/archive/satellite-info";
import { UtcDateTimeField } from "@/components/archive/utc-datetime-field";
import { useLocale } from "@/components/locale-provider";
import { fetchAllOmmHistory } from "@/lib/archive/history-client";
import {
  archiveRecordMatchesLiveOmm,
  formatArchiveRecordAge,
  liveOmmMatchFields,
  type LiveOmmMatchFields,
} from "@/lib/archive/live-omm";
import {
  bulkOmmDownloadLabel,
  bulkOmmFilename,
  serializeArchiveOmmCollection,
} from "@/lib/archive/omm-download";
import { formatArchiveSource } from "@/lib/archive/sources";
import { downloadBlob } from "@/lib/archive/zip";
import { serializeOmmKvn } from "@/lib/gp/omm-kvn";
import { normalizeGp } from "@/lib/gp/parse";
import type { GpRecord } from "@/lib/gp/types";
import { getFallbackOmm } from "@/lib/omm-fallback";
import type { OmmData } from "@/types/satellite";

const OemPanel = dynamic(() => import("@/components/archive/oem-panel").then((mod) => mod.OemPanel), {
  loading: () => <p className="text-sm text-muted">Loading ephemeris tools…</p>,
});

interface ArchiveRecord {
  id: string;
  epoch: string;
  firstSeenAt: string;
  revision: number;
  source: string;
  meanMotion: number;
  eccentricity: number;
  inclination: number;
  bstar: number;
  elementsHash?: string;
  gp: Record<string, string | number>;
}

interface SatelliteInfo {
  name: string;
  objectId: string | null;
  recordCount: number;
  earliestEpoch: string | null;
  latestEpoch: string | null;
  sources?: Array<{ source: string; importKind: string; recordCount: number }>;
}

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "records", label: "Records" },
  { id: "oem", label: "Generate Ephemeris" },
] as const;

type RecordOrder = "asc" | "desc";

type ArchiveTab = (typeof TABS)[number]["id"];

function ommFilename(noradId: number, epoch: string): string {
  return `${noradId}_${epoch.replace(/[:.]/g, "")}.omm`;
}

/** Same source the visualization page uses for the satellite currently on the tracker. */
async function fetchLiveOmmForTracker(noradId: number): Promise<OmmData | null> {
  try {
    const response = await fetch(`/api/omm/${noradId}`);
    if (response.ok) {
      return (await response.json()) as OmmData;
    }
  } catch {
    // Fall through to the bundled snapshot, matching the tracker client.
  }
  return getFallbackOmm(noradId) ?? null;
}

export function SatelliteArchive({
  noradId,
  onShowSatellites,
}: {
  noradId: string;
  onShowSatellites?: () => void;
}) {
  const id = Number(noradId);
  const { ui } = useLocale();
  const [info, setInfo] = useState<SatelliteInfo | null>(null);
  const [liveOmmState, setLiveOmmState] = useState<{
    noradId: number;
    omm: LiveOmmMatchFields | null;
  } | null>(null);
  const liveOmm = liveOmmState?.noradId === id ? liveOmmState.omm : null;
  const [records, setRecords] = useState<ArchiveRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [order, setOrder] = useState<RecordOrder>("asc");
  const [tab, setTab] = useState<ArchiveTab>("overview");
  const [oemOpened, setOemOpened] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [openRecordId, setOpenRecordId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [recordsError, setRecordsError] = useState<string | null>(null);
  const [bulkDownloading, setBulkDownloading] = useState(false);
  const [bulkError, setBulkError] = useState<string | null>(null);
  const [bulkMessage, setBulkMessage] = useState<string | null>(null);
  const limit = 50;

  const query = useMemo(() => {
    const params = new URLSearchParams({
      limit: String(limit),
      offset: String(offset),
      order,
    });
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    return params.toString();
  }, [from, to, offset, order]);

  useEffect(() => {
    let cancelled = false;
    void fetchLiveOmmForTracker(id).then((omm) => {
      if (!cancelled) {
        setLiveOmmState({
          noradId: id,
          omm: omm ? liveOmmMatchFields(omm) : null,
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    void fetch(`/api/v1/satellites/${id}`)
      .then(async (response) => {
        if (response.status === 404) throw new Error("Satellite is not in the archive registry");
        if (!response.ok) throw new Error("Satellite archive is unavailable");
        return response.json() as Promise<{ satellite: SatelliteInfo }>;
      })
      .then((payload) => setInfo(payload.satellite))
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Load failed"));
  }, [id]);

  useEffect(() => {
    void fetch(`/api/v1/satellites/${id}/omm?${query}`)
      .then(async (response) => {
        if (response.status === 404) throw new Error("Satellite is not in the archive registry");
        if (!response.ok) throw new Error("Unable to load historical OMM records");
        return response.json() as Promise<{ records: ArchiveRecord[]; total: number }>;
      })
      .then((payload) => {
        setRecords(payload.records);
        setTotal(payload.total);
        setRecordsError(null);
      })
      .catch((reason: unknown) => {
        setRecords([]);
        setTotal(0);
        setRecordsError(reason instanceof Error ? reason.message : "Load failed");
      });
  }, [id, query]);

  const downloadRecord = (record: ArchiveRecord) => {
    const gp = normalizeGp(record.gp as unknown as GpRecord);
    downloadBlob(new Blob([serializeOmmKvn(gp)], { type: "text/plain" }), ommFilename(id, record.epoch));
  };

  const downloadFilteredRecords = async () => {
    setBulkDownloading(true);
    setBulkError(null);
    setBulkMessage(null);
    try {
      const payload = await fetchAllOmmHistory<ArchiveRecord>(id, {
        from: from || undefined,
        to: to || undefined,
      });
      const recordsForFile = order === "desc" ? [...payload.records].reverse() : payload.records;
      if (recordsForFile.length === 0) {
        setBulkError("No records in this range.");
        return;
      }
      downloadBlob(
        new Blob([serializeArchiveOmmCollection(recordsForFile)], { type: "text/plain" }),
        bulkOmmFilename(id, from, to),
      );
      setBulkMessage(
        from || to
          ? `Downloaded ${recordsForFile.length} OMM records in this range.`
          : `Downloaded all ${recordsForFile.length} archived OMM records.`,
      );
    } catch {
      setBulkError("Unable to download OMM records.");
    } finally {
      setBulkDownloading(false);
    }
  };

  if (error) {
    return <p className="text-sm text-error">{error}</p>;
  }

  return (
    <div className="flex min-h-0 flex-col gap-4">
      <div
        role="tablist"
        aria-label="Satellite archive"
        className="flex shrink-0 gap-1 overflow-x-auto"
      >
        {onShowSatellites ? (
          <button
            type="button"
            onClick={onShowSatellites}
            className="round-control shrink-0 px-2.5 py-0.5 text-[10px] text-muted transition-colors hover:text-foreground md:hidden"
          >
            Satellites
          </button>
        ) : null}
        {TABS.map((item) => {
          const selected = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`archive-tab-${item.id}`}
              aria-selected={selected}
              aria-controls={`archive-panel-${item.id}`}
              onClick={() => {
                setTab(item.id);
                if (item.id === "oem") setOemOpened(true);
              }}
              className={`round-control shrink-0 px-2.5 py-0.5 text-[10px] transition-colors ${
                selected
                  ? "bg-surface-active font-medium text-foreground"
                  : "text-muted hover:text-foreground"
              }`}
            >
              {item.label}
              {item.id === "records" ? (
                <span className="ml-1.5 font-mono text-[10px] text-muted">{info?.recordCount ?? total}</span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="min-w-0">
        {tab === "overview" ? (
          <div
            role="tabpanel"
            id="archive-panel-overview"
            aria-labelledby="archive-tab-overview"
            className="flex flex-col gap-6"
          >
            <ArchiveSatelliteInfo
              noradId={id}
              fallbackName={info?.name}
              latestEpoch={info?.latestEpoch}
              earliestEpoch={info?.earliestEpoch}
              recordCount={info?.recordCount}
              sources={info?.sources}
            />
            <AltitudeChart noradId={id} />
          </div>
        ) : null}

        {tab === "records" ? (
          <section
            role="tabpanel"
            id="archive-panel-records"
            aria-labelledby="archive-tab-records"
            className="flex flex-col gap-3"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xs font-medium uppercase tracking-[0.14em] text-panel-heading">
                Records
              </h2>
              <span className="font-mono text-xs text-muted">{info?.recordCount ?? total}</span>
            </div>
            <button
              type="button"
              onClick={() => setFilterOpen((value) => !value)}
              className="flex items-center gap-1.5 self-start text-xs text-muted transition-colors hover:text-foreground"
              aria-expanded={filterOpen}
            >
              <ArchiveChevron expanded={filterOpen} />
              Filter by date
            </button>
            <div className="flex flex-wrap gap-1" role="group" aria-label="Record order">
              {(
                [
                  ["asc", "Ascending"],
                  ["desc", "Descending"],
                ] as const
              ).map(([value, label]) => {
                const selected = order === value;
                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setOffset(0);
                      setOrder(value);
                    }}
                    className={`round-control px-2.5 py-0.5 text-[10px] transition-colors ${
                      selected
                        ? "bg-surface-active font-medium text-foreground"
                        : "text-muted hover:text-foreground"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            {filterOpen ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <UtcDateTimeField
                  label="From (UTC)"
                  value={from}
                  placeholder="2026-12-01T00:00:00Z"
                  onChange={(next) => {
                    setOffset(0);
                    setFrom(next);
                    setBulkError(null);
                    setBulkMessage(null);
                  }}
                />
                <UtcDateTimeField
                  label="To (UTC)"
                  value={to}
                  placeholder="2026-12-07T00:00:00Z"
                  onChange={(next) => {
                    setOffset(0);
                    setTo(next);
                    setBulkError(null);
                    setBulkMessage(null);
                  }}
                />
              </div>
            ) : null}

            {from || to ? (
              <div className="flex flex-col gap-1">
                <button
                  type="button"
                  disabled={bulkDownloading || total === 0 || Boolean(recordsError)}
                  onClick={() => void downloadFilteredRecords()}
                  className="round-control pressable self-start px-2.5 py-0.5 text-xs text-foreground disabled:opacity-30"
                >
                  {bulkDownloading ? "Downloading…" : bulkOmmDownloadLabel(from, to, total)}
                </button>
                {bulkError ? <p className="text-sm text-error">{bulkError}</p> : null}
                {bulkMessage ? <p className="text-sm text-muted">{bulkMessage}</p> : null}
              </div>
            ) : null}

            <div className="space-y-1">
              {recordsError ? <p className="px-2 py-2 text-sm text-error">{recordsError}</p> : null}
              {!recordsError && records.length === 0 ? (
                <p className="px-2 py-2 text-sm text-muted">No records in this range.</p>
              ) : null}
              {(recordsError ? [] : records).map((record) => {
                const open = openRecordId === record.id;
                const live = archiveRecordMatchesLiveOmm(record, liveOmm);
                const ageLabel = formatArchiveRecordAge(record.epoch, ui, live);
                return (
                  <div key={record.id} className="rounded-xl">
                    <div className="flex flex-col gap-2 rounded-xl px-2 py-2 transition-colors hover:bg-surface-hover sm:flex-row sm:items-center">
                      <button
                        type="button"
                        onClick={() => setOpenRecordId(open ? null : record.id)}
                        className="flex min-w-0 flex-1 items-start gap-2 text-left sm:items-center"
                        aria-expanded={open}
                      >
                        <span className="mt-0.5 sm:mt-0">
                          <ArchiveChevron expanded={open} />
                        </span>
                        <span
                          aria-hidden
                          className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full sm:mt-0 ${
                            live ? "bg-[#30d158]" : "bg-transparent"
                          }`}
                        />
                        <span className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-2">
                          <span className="break-all font-mono text-sm text-foreground">{record.epoch}</span>
                          <span className={`shrink-0 text-xs ${live ? "text-foreground" : "text-muted"}`}>
                            {ageLabel}
                          </span>
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadRecord(record)}
                        className="round-control pressable ml-6 shrink-0 self-start px-3 py-1 text-sm text-foreground sm:ml-0 sm:self-auto"
                      >
                        Download
                      </button>
                    </div>
                    {open ? (
                      <dl className="mx-2 mb-2 grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl bg-surface-hover px-3 py-3 text-sm lg:grid-cols-3">
                        <div>
                          <dt className="text-muted">First observed</dt>
                          <dd className="mt-0.5 font-medium tabular-nums text-foreground">
                            {record.firstSeenAt}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-muted">Revision</dt>
                          <dd className="mt-0.5 font-medium tabular-nums text-foreground">
                            {record.revision}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-muted">Mean motion</dt>
                          <dd className="mt-0.5 font-medium tabular-nums text-foreground">
                            {record.meanMotion} rev/d
                          </dd>
                        </div>
                        <div>
                          <dt className="text-muted">Inclination</dt>
                          <dd className="mt-0.5 font-medium tabular-nums text-foreground">
                            {record.inclination}°
                          </dd>
                        </div>
                        <div>
                          <dt className="text-muted">Eccentricity</dt>
                          <dd className="mt-0.5 font-medium tabular-nums text-foreground">
                            {record.eccentricity}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-muted">BSTAR</dt>
                          <dd className="mt-0.5 font-medium tabular-nums text-foreground">
                            {record.bstar}
                          </dd>
                        </div>
                        <div className="col-span-2 lg:col-span-3">
                          <dt className="text-muted">Source</dt>
                          <dd className="mt-0.5 font-medium text-foreground">
                            {formatArchiveSource(record.source)}
                          </dd>
                        </div>
                      </dl>
                    ) : null}
                  </div>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={offset === 0}
                onClick={() => setOffset(Math.max(0, offset - limit))}
                className="round-control pressable px-3 py-1 text-sm text-foreground disabled:opacity-30"
              >
                Previous
              </button>
              <span className="font-mono text-xs text-muted">
                {total === 0 ? "0 of 0" : `${offset + 1}–${Math.min(offset + limit, total)} of ${total}`}
              </span>
              <button
                type="button"
                disabled={offset + limit >= total}
                onClick={() => setOffset(offset + limit)}
                className="round-control pressable px-3 py-1 text-sm text-foreground disabled:opacity-30"
              >
                Next
              </button>
            </div>
          </section>
        ) : null}

        {oemOpened ? (
          <div
            role="tabpanel"
            id="archive-panel-oem"
            aria-labelledby="archive-tab-oem"
            hidden={tab !== "oem"}
          >
            <OemPanel
              noradId={id}
              satelliteName={info?.name ?? `NORAD ${id}`}
              objectId={info?.objectId ?? undefined}
              latestMeanMotion={
                (order === "desc" ? records[0]?.meanMotion : records[records.length - 1]?.meanMotion) ?? 15
              }
              coverageStart={info?.earliestEpoch ?? records[0]?.epoch ?? ""}
              coverageEnd={info?.latestEpoch ?? records[records.length - 1]?.epoch ?? ""}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
