"use client";

import { useEffect, useMemo, useState } from "react";

interface WeeklyAltitudePoint {
  weekStart: string;
  altitudeKm: number;
  samples: number;
  firstEpoch: string;
  lastEpoch: string;
}

const WIDTH = 960;
const HEIGHT = 340;
const PAD = { top: 24, right: 20, bottom: 48, left: 64 };

function formatAltitude(km: number): string {
  return `${km.toFixed(1)} km`;
}

function formatTick(km: number, span: number): string {
  if (span < 1) return km.toFixed(2);
  if (span < 10) return km.toFixed(1);
  return km.toFixed(0);
}

function weekMs(weekStart: string): number {
  return Date.parse(`${weekStart}T00:00:00Z`);
}

function formatWeek(weekStart: string): string {
  return `Week of ${weekStart}`;
}

export function AltitudeChart({ noradId }: { noradId: number }) {
  const [points, setPoints] = useState<WeeklyAltitudePoint[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  useEffect(() => {
    void fetch(`/api/v1/satellites/${noradId}/altitude`)
      .then(async (response) => {
        if (!response.ok) throw new Error("Unable to load the altitude history");
        return response.json() as Promise<{ points: WeeklyAltitudePoint[] }>;
      })
      .then((payload) => {
        setPoints(payload.points);
        setActiveIndex(payload.points.length > 0 ? payload.points.length - 1 : null);
      })
      .catch((reason: unknown) => {
        setError(reason instanceof Error ? reason.message : "Unable to load the altitude history");
      });
  }, [noradId]);

  const chart = useMemo(() => {
    if (!points || points.length === 0) return null;
    const altitudes = points.map((point) => point.altitudeKm);
    const minAltitude = Math.min(...altitudes);
    const maxAltitude = Math.max(...altitudes);
    const span = Math.max(maxAltitude - minAltitude, 1);
    const yMin = minAltitude - span * 0.08;
    const yMax = maxAltitude + span * 0.08;
    const innerWidth = WIDTH - PAD.left - PAD.right;
    const innerHeight = HEIGHT - PAD.top - PAD.bottom;
    const firstMs = weekMs(points[0]!.weekStart);
    const lastMs = weekMs(points[points.length - 1]!.weekStart);
    const xForWeek = (weekStart: string) => {
      if (lastMs === firstMs) return PAD.left + innerWidth / 2;
      return PAD.left + ((weekMs(weekStart) - firstMs) / (lastMs - firstMs)) * innerWidth;
    };
    const xFor = (index: number) => xForWeek(points[index]!.weekStart);
    const yFor = (altitude: number) => PAD.top + ((yMax - altitude) / (yMax - yMin)) * innerHeight;
    const line = points
      .map((point, index) => {
        const previous = points[index - 1];
        const gap = previous ? weekMs(point.weekStart) - weekMs(previous.weekStart) : 0;
        const command = index === 0 || gap > 7 * 24 * 60 * 60 * 1000 ? "M" : "L";
        return `${command} ${xFor(index).toFixed(2)} ${yFor(point.altitudeKm).toFixed(2)}`;
      })
      .join(" ");
    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((fraction) => yMin + (yMax - yMin) * fraction);
    const labelSpan = yMax - yMin;
    const xLabels =
      points.length === 1
        ? [points[0]!.weekStart]
        : [points[0]!.weekStart, points[Math.floor((points.length - 1) / 2)]!.weekStart, points[points.length - 1]!.weekStart].filter(
            (week, position, all) => all.indexOf(week) === position,
          );
    return { yMin, yMax, xFor, yFor, line, yTicks, xLabels, xForWeek, labelSpan, minAltitude, maxAltitude };
  }, [points]);

  if (error) {
    return <p className="text-sm text-error">{error}</p>;
  }

  if (!points) {
    return (
      <div className="space-y-3">
        <div className="h-6 w-48 animate-pulse bg-surface-skeleton" />
        <div className="h-64 w-full animate-pulse bg-surface-skeleton" />
      </div>
    );
  }

  if (!chart || points.length === 0) {
    return <p className="text-sm text-muted">No archived OMM records are available for an altitude history.</p>;
  }

  const active = activeIndex === null ? null : points[activeIndex];

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="text-xs font-medium uppercase tracking-[0.14em] text-panel-heading">Mean altitude</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Weekly average mean altitude from the first archived OMM to the last. Each point is one UTC
          week, derived from the archived mean motion.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Summary label="Weeks" value={String(points.length)} />
        <Summary label="Lowest weekly mean" value={formatAltitude(chart.minAltitude)} />
        <Summary label="Highest weekly mean" value={formatAltitude(chart.maxAltitude)} />
      </div>

      {active ? (
        <dl className="grid gap-3 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-muted">Week</dt>
            <dd className="mt-0.5 font-medium text-foreground">{formatWeek(active.weekStart)}</dd>
          </div>
          <div>
            <dt className="text-muted">Mean altitude</dt>
            <dd className="mt-0.5 font-medium tabular-nums text-foreground">
              {formatAltitude(active.altitudeKm)}
            </dd>
          </div>
          <div>
            <dt className="text-muted">Records in week</dt>
            <dd className="mt-0.5 font-medium tabular-nums text-foreground">{active.samples}</dd>
          </div>
          <div className="sm:col-span-3">
            <dt className="text-muted">Epoch span</dt>
            <dd className="mt-0.5 break-all font-mono text-xs text-foreground">
              {active.firstEpoch}
              {active.lastEpoch !== active.firstEpoch ? ` → ${active.lastEpoch}` : ""}
            </dd>
          </div>
        </dl>
      ) : null}

      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          role="img"
          aria-label="Weekly mean altitude from the first archived OMM to the last"
          className="h-auto w-full text-foreground"
          onMouseLeave={() => setActiveIndex(points.length - 1)}
          onMouseMove={(event) => {
            const bounds = event.currentTarget.getBoundingClientRect();
            const x = ((event.clientX - bounds.left) / bounds.width) * WIDTH;
            let nearest = 0;
            let nearestDistance = Number.POSITIVE_INFINITY;
            points.forEach((point, index) => {
              const distance = Math.abs(chart.xForWeek(point.weekStart) - x);
              if (distance < nearestDistance) {
                nearest = index;
                nearestDistance = distance;
              }
            });
            setActiveIndex(nearest);
          }}
        >
          {chart.yTicks.map((tick) => {
            const y = chart.yFor(tick);
            return (
              <g key={tick}>
                <line
                  x1={PAD.left}
                  x2={WIDTH - PAD.right}
                  y1={y}
                  y2={y}
                  stroke="rgba(255,255,255,0.08)"
                />
                <text
                  x={PAD.left - 10}
                  y={y + 4}
                  textAnchor="end"
                  fill="#a1a1a6"
                  fontSize="11"
                >
                  {formatTick(tick, chart.labelSpan)}
                </text>
              </g>
            );
          })}
          <text
            x={16}
            y={HEIGHT / 2}
            fill="#a1a1a6"
            fontSize="11"
            transform={`rotate(-90 16 ${HEIGHT / 2})`}
            textAnchor="middle"
          >
            km
          </text>
          {chart.xLabels.map((weekStart, index) => (
            <text
              key={weekStart}
              x={chart.xForWeek(weekStart)}
              y={HEIGHT - 18}
              textAnchor={index === 0 ? "start" : index === chart.xLabels.length - 1 ? "end" : "middle"}
              fill="#a1a1a6"
              fontSize="11"
            >
              {weekStart}
            </text>
          ))}
          <path d={chart.line} fill="none" stroke="#f5f5f7" strokeWidth="1.75" />
          {points.map((point, index) => (
            <circle
              key={point.weekStart}
              cx={chart.xFor(index)}
              cy={chart.yFor(point.altitudeKm)}
              r={activeIndex === index ? 4.5 : 2.5}
              fill="#f5f5f7"
              className="cursor-pointer"
              onMouseEnter={() => setActiveIndex(index)}
            >
              <title>
                {`${formatWeek(point.weekStart)}: ${formatAltitude(point.altitudeKm)}, ${point.samples} OMM`}
              </title>
            </circle>
          ))}
          {active && activeIndex !== null ? (
            <line
              x1={chart.xFor(activeIndex)}
              x2={chart.xFor(activeIndex)}
              y1={PAD.top}
              y2={HEIGHT - PAD.bottom}
              stroke="rgba(255,255,255,0.28)"
            />
          ) : null}
        </svg>
      </div>
    </div>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-0.5 text-sm font-medium tabular-nums text-foreground">{value}</p>
    </div>
  );
}
