const EARTH_MU_KM3_S2 = 398600.4418;
const EARTH_RADIUS_KM = 6378.137;

export interface AltitudeSample {
  epochUnixUs: number;
  epoch: string;
  meanMotion: number;
  revision: number;
}

export interface WeeklyAltitudePoint {
  weekStart: string;
  altitudeKm: number;
  samples: number;
  firstEpoch: string;
  lastEpoch: string;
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

/** Average mean altitude for each UTC week, from the first archived epoch to the last. */
export function weeklyMeanAltitude(samples: AltitudeSample[]): WeeklyAltitudePoint[] {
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
    const weekStart = weekStartUtc(sample.epochUnixUs);
    const bucket = buckets.get(weekStart);
    if (!bucket) {
      buckets.set(weekStart, {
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

  return [...buckets.entries()].map(([weekStart, bucket]) => ({
    weekStart,
    altitudeKm: bucket.total / bucket.samples,
    samples: bucket.samples,
    firstEpoch: bucket.firstEpoch,
    lastEpoch: bucket.lastEpoch,
  }));
}
