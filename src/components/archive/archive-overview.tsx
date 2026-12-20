"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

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

export function ArchiveOverview() {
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
    return <p className="text-sm text-muted">Loading archive coverage…</p>;
  }

  return (
    <div className="overflow-x-auto border border-white/15">
      <table className="w-full min-w-[720px] border-collapse text-left text-xs">
        <thead className="bg-white/5 text-[10px] uppercase tracking-[0.14em] text-muted">
          <tr>
            <th className="px-3 py-2 font-medium">Satellite</th>
            <th className="px-3 py-2 font-medium">NORAD</th>
            <th className="px-3 py-2 font-medium">International designator</th>
            <th className="px-3 py-2 font-medium">Earliest epoch (UTC)</th>
            <th className="px-3 py-2 font-medium">Latest epoch (UTC)</th>
            <th className="px-3 py-2 font-medium">Records</th>
            <th className="px-3 py-2 font-medium">Last collection</th>
            <th className="px-3 py-2 font-medium">Data age</th>
            <th className="px-3 py-2 font-medium">Status</th>
          </tr>
        </thead>
        <tbody>
          {satellites.map((satellite) => (
            <tr key={satellite.noradId} className="border-t border-white/10 hover:bg-white/5">
              <td className="px-3 py-2">
                <Link href={`/archive/satellites/${satellite.noradId}`} className="hover:underline">
                  {satellite.name}
                </Link>
              </td>
              <td className="px-3 py-2 font-mono tabular-nums">{satellite.noradId}</td>
              <td className="px-3 py-2 font-mono">{satellite.objectId ?? "—"}</td>
              <td className="px-3 py-2 font-mono">{satellite.earliestEpoch ?? "—"}</td>
              <td className="px-3 py-2 font-mono">{satellite.latestEpoch ?? "—"}</td>
              <td className="px-3 py-2 font-mono tabular-nums">{satellite.recordCount}</td>
              <td className="px-3 py-2 font-mono">{satellite.lastSuccessAt ?? "—"}</td>
              <td className="px-3 py-2 font-mono">{formatAge(satellite.dataAgeSeconds)}</td>
              <td className="px-3 py-2">{satellite.status}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
