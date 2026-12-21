"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { intervalDurationMs, type AltitudeInterval } from "@/lib/archive/altitude";

interface AltitudePoint {
  start: string;
  altitudeKm: number;
  samples: number;
  firstEpoch: string;
  lastEpoch: string;
}

const HEIGHT = 220;
const PAD = { top: 12, right: 8, bottom: 28, left: 42 };

function formatAltitude(km: number): string {
  return `${km.toFixed(1)} km`;
}

function formatTick(km: number, span: number): string {
  if (span < 1) return km.toFixed(2);
  if (span < 10) return km.toFixed(1);
  return km.toFixed(0);
}

function pointMs(start: string): number {
  return Date.parse(start.includes("T") ? start : `${start}T00:00:00Z`);
}

function formatPoint(start: string, interval: AltitudeInterval): string {
  if (interval === "hour") return start.replace("T", " ").replace("Z", " UTC");
  if (interval === "day") return start;
  return `Week of ${start}`;
}

function intervalLabel(interval: AltitudeInterval, count: number): string {
  if (interval === "hour") return count === 1 ? "Hour" : "Hours";
  if (interval === "day") return count === 1 ? "Day" : "Days";
  return count === 1 ? "Week" : "Weeks";
}

function intervalDescription(interval: AltitudeInterval): string {
  if (interval === "hour") {
    return "Hourly average mean altitude from the first archived OMM to the last.";
  }
  if (interval === "day") {
    return "Daily average mean altitude from the first archived OMM to the last.";
  }
  return "Weekly average mean altitude from the first archived OMM to the last.";
}

export function AltitudeChart({ noradId }: { noradId: number }) {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(640);
  const [points, setPoints] = useState<AltitudePoint[] | null>(null);
  const [interval, setInterval] = useState<AltitudeInterval>("week");
  const [error, setError] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const update = () => setWidth(Math.max(280, Math.floor(frame.clientWidth)));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(frame);
    return () => observer.disconnect();
  }, [points]);

  useEffect(() => {
    void fetch(`/api/v1/satellites/${noradId}/altitude`)
      .then(async (response) => {
        if (!response.ok) throw new Error("Unable to load the altitude history");
        return response.json() as Promise<{ interval: AltitudeInterval; points: AltitudePoint[] }>;
      })
      .then((payload) => {
        setInterval(payload.interval);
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
    const innerWidth = width - PAD.left - PAD.right;
    const innerHeight = HEIGHT - PAD.top - PAD.bottom;
    const firstMs = pointMs(points[0]!.start);
    const lastMs = pointMs(points[points.length - 1]!.start);
    const gapMs = intervalDurationMs(interval);
    const xForStart = (start: string) => {
      if (lastMs === firstMs) return PAD.left + innerWidth / 2;
      return PAD.left + ((pointMs(start) - firstMs) / (lastMs - firstMs)) * innerWidth;
    };
    const xFor = (index: number) => xForStart(points[index]!.start);
    const yFor = (altitude: number) => PAD.top + ((yMax - altitude) / (yMax - yMin)) * innerHeight;
    const line = points
      .map((point, index) => {
        const previous = points[index - 1];
        const gap = previous ? pointMs(point.start) - pointMs(previous.start) : 0;
        const command = index === 0 || gap > gapMs ? "M" : "L";
        return `${command} ${xFor(index).toFixed(2)} ${yFor(point.altitudeKm).toFixed(2)}`;
      })
      .join(" ");
    const yTicks = [0, 0.5, 1].map((fraction) => yMin + (yMax - yMin) * fraction);
    const labelSpan = yMax - yMin;
    const xLabels =
      points.length === 1
        ? [points[0]!.start]
        : [points[0]!.start, points[Math.floor((points.length - 1) / 2)]!.start, points[points.length - 1]!.start].filter(
            (start, position, all) => all.indexOf(start) === position,
          );
    return { yMin, yMax, xFor, yFor, line, yTicks, xLabels, xForStart, labelSpan, minAltitude, maxAltitude };
  }, [interval, points, width]);

  if (error) {
    return (
      <div>
        <h2 className="text-xs font-medium uppercase tracking-[0.14em] text-panel-heading">Mean altitude</h2>
        <p className="mt-2 text-sm text-error">{error}</p>
      </div>
    );
  }

  if (!points) {
    return (
      <div className="space-y-3">
        <div className="h-4 w-40 animate-pulse bg-surface-skeleton" />
        <div className="h-44 w-full animate-pulse bg-surface-skeleton" />
      </div>
    );
  }

  if (!chart || points.length === 0) {
    return <p className="text-sm text-muted">No archived OMM records are available for an altitude history.</p>;
  }

  const active = activeIndex === null ? null : points[activeIndex];

  return (
    <div className="flex flex-col gap-3">
      <div>
        <h2 className="text-xs font-medium uppercase tracking-[0.14em] text-panel-heading">Mean altitude</h2>
        <p className="mt-1 text-xs leading-relaxed text-muted">{intervalDescription(interval)}</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Summary label={intervalLabel(interval, points.length)} value={String(points.length)} />
        <Summary label="Lowest mean" value={formatAltitude(chart.minAltitude)} />
        <Summary label="Highest mean" value={formatAltitude(chart.maxAltitude)} />
      </div>

      {active ? (
        <dl className="grid gap-2 text-xs sm:grid-cols-3">
          <div>
            <dt className="text-muted">{interval === "week" ? "Week" : interval === "day" ? "Day" : "Hour"}</dt>
            <dd className="mt-0.5 font-medium text-foreground">{formatPoint(active.start, interval)}</dd>
          </div>
          <div>
            <dt className="text-muted">Mean altitude</dt>
            <dd className="mt-0.5 font-medium tabular-nums text-foreground">{formatAltitude(active.altitudeKm)}</dd>
          </div>
          <div>
            <dt className="text-muted">Records</dt>
            <dd className="mt-0.5 font-medium tabular-nums text-foreground">{active.samples}</dd>
          </div>
        </dl>
      ) : null}

      <div ref={frameRef} className="w-full">
        <svg
          width={width}
          height={HEIGHT}
          viewBox={`0 0 ${width} ${HEIGHT}`}
          role="img"
          aria-label="Mean altitude from the first archived OMM to the last"
          className="block w-full text-foreground"
          onMouseLeave={() => setActiveIndex(points.length - 1)}
          onMouseMove={(event) => {
            const bounds = event.currentTarget.getBoundingClientRect();
            const x = ((event.clientX - bounds.left) / bounds.width) * width;
            let nearest = 0;
            let nearestDistance = Number.POSITIVE_INFINITY;
            points.forEach((point, index) => {
              const distance = Math.abs(chart.xForStart(point.start) - x);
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
                <line x1={PAD.left} x2={width - PAD.right} y1={y} y2={y} stroke="rgba(255,255,255,0.08)" />
                <text x={PAD.left - 6} y={y + 3} textAnchor="end" fill="#a1a1a6" fontSize="10">
                  {formatTick(tick, chart.labelSpan)}
                </text>
              </g>
            );
          })}
          {chart.xLabels.map((start, index) => (
            <text
              key={start}
              x={chart.xForStart(start)}
              y={HEIGHT - 8}
              textAnchor={index === 0 ? "start" : index === chart.xLabels.length - 1 ? "end" : "middle"}
              fill="#a1a1a6"
              fontSize="10"
            >
              {interval === "hour" ? start.slice(5, 13).replace("T", " ") : start}
            </text>
          ))}
          <path d={chart.line} fill="none" stroke="#f5f5f7" strokeWidth="1.5" />
          {points.map((point, index) => (
            <circle
              key={point.start}
              cx={chart.xFor(index)}
              cy={chart.yFor(point.altitudeKm)}
              r={activeIndex === index ? 3.5 : 2}
              fill="#f5f5f7"
              className="cursor-pointer"
              onMouseEnter={() => setActiveIndex(index)}
            >
              <title>
                {`${formatPoint(point.start, interval)}: ${formatAltitude(point.altitudeKm)}, ${point.samples} OMM`}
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
