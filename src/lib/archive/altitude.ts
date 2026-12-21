const EARTH_MU_KM3_S2 = 398600.4418;
const EARTH_RADIUS_KM = 6378.137;
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export type AltitudeInterval = "hour" | "day" | "week";

export interface AltitudeSample {
  epochUnixUs: number;
  epoch: string;
  meanMotion: number;
  revision: number;
}

export interface AltitudePoint {
  start: string;
  altitudeKm: number;
  samples: number;
  firstEpoch: string;
  lastEpoch: string;
}

export interface WeeklyAltitudePoint {
  weekStart: string;
  altitudeKm: number;
  samples: number;
  firstEpoch: string;
  lastEpoch: string;
}

export interface AltitudeHistory {
  interval: AltitudeInterval;
  points: AltitudePoint[];
}

/** Mean altitude from Kepler's third law, using the archived mean motion. */
export function meanAltitudeKm(meanMotionRevPerDay: number): number {
  const radiansPerSecond = (meanMotionRevPerDay * 2 * Math.PI) / 86400;
  const semiMajorKm = Math.cbrt(EARTH_MU_KM3_S2 / (radiansPerSecond * radiansPerSecond));
  return semiMajorKm - EARTH_RADIUS_KM;
}

export function weekStartUtc(epochUnixUs: number): string {
  const date = new Date(Math.floor(epochUnixUs / 1000));
  const weekday = date.getUTCDay();
  const mondayOffset = weekday === 0 ? -6 : 1 - weekday;
  const monday = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + mondayOffset),
  );
  return monday.toISOString().slice(0, 10);
}

export function intervalDurationMs(interval: AltitudeInterval): number {
  if (interval === "hour") return HOUR_MS;
  if (interval === "day") return DAY_MS;
  return 7 * DAY_MS;
}

/** Short histories use hours or days. Long histories stay on UTC weeks. */
export function chooseAltitudeInterval(firstUs: number, lastUs: number): AltitudeInterval {
  const spanMs = Math.max(0, lastUs - firstUs) / 1000;
  if (spanMs <= 2 * DAY_MS) return "hour";
  if (spanMs <= 90 * DAY_MS) return "day";
  return "week";
}

export function bucketStartUtc(epochUnixUs: number, interval: AltitudeInterval): string {
  const date = new Date(Math.floor(epochUnixUs / 1000));
  if (interval === "hour") {
    return new Date(
      Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), date.getUTCHours()),
    ).toISOString().replace(".000Z", "Z");
  }
  if (interval === "day") {
    return date.toISOString().slice(0, 10);
  }
  return weekStartUtc(epochUnixUs);
}

function latestRevisionPerEpoch(samples: AltitudeSample[]): AltitudeSample[] {
  const latest = new Map<number, AltitudeSample>();
  for (const sample of samples) {
    const current = latest.get(sample.epochUnixUs);
    if (!current || sample.revision >= current.revision) {
      latest.set(sample.epochUnixUs, sample);
    }
  }
  return [...latest.values()].sort((left, right) => left.epochUnixUs - right.epochUnixUs);
}

function bucketMeanAltitude(samples: AltitudeSample[], interval: AltitudeInterval): AltitudePoint[] {
  const buckets = new Map<
    string,
    { total: number; samples: number; firstEpoch: string; lastEpoch: string }
  >();

  for (const sample of latestRevisionPerEpoch(samples)) {
    if (!(sample.meanMotion > 0)) {
      continue;
    }
    const altitude = meanAltitudeKm(sample.meanMotion);
    if (!Number.isFinite(altitude)) {
      continue;
    }
    const start = bucketStartUtc(sample.epochUnixUs, interval);
    const bucket = buckets.get(start);
    if (!bucket) {
      buckets.set(start, {
        total: altitude,
        samples: 1,
        firstEpoch: sample.epoch,
        lastEpoch: sample.epoch,
      });
      continue;
    }
    bucket.total += altitude;
    bucket.samples += 1;
    bucket.lastEpoch = sample.epoch;
  }

  return [...buckets.entries()].map(([start, bucket]) => ({
    start,
    altitudeKm: bucket.total / bucket.samples,
    samples: bucket.samples,
    firstEpoch: bucket.firstEpoch,
    lastEpoch: bucket.lastEpoch,
  }));
}

/** Average mean altitude from the first archived epoch to the last, at a span-based interval. */
export function meanAltitudeHistory(samples: AltitudeSample[]): AltitudeHistory {
  const usable = latestRevisionPerEpoch(samples).filter((sample) => sample.meanMotion > 0);
  if (usable.length === 0) {
    return { interval: "week", points: [] };
  }
  const interval = chooseAltitudeInterval(usable[0]!.epochUnixUs, usable[usable.length - 1]!.epochUnixUs);
  return { interval, points: bucketMeanAltitude(samples, interval) };
}

/** Average mean altitude for each UTC week, from the first archived epoch to the last. */
export function weeklyMeanAltitude(samples: AltitudeSample[]): WeeklyAltitudePoint[] {
  return bucketMeanAltitude(samples, "week").map((point) => ({
    weekStart: point.start,
    altitudeKm: point.altitudeKm,
    samples: point.samples,
    firstEpoch: point.firstEpoch,
    lastEpoch: point.lastEpoch,
  }));
}
