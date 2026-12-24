import eopTable from "@/data/eop/finals2000A.json";

const ARCSEC_TO_RAD = 4.84813681109536e-6;

export interface EarthOrientationSample {
  mjd: number;
  xpRad: number;
  ypRad: number;
  dut1Seconds: number;
  source: string;
  predicted: boolean;
}

export interface EopTableMetadata {
  source: string;
  sourceUrl: string;
  extractedAt: string;
  bulletinPreference: string;
  interpolation: string;
  startMjd: number;
  endMjd: number;
  sampleCount: number;
}

interface CompactEopTable {
  source: string;
  sourceUrl: string;
  extractedAt: string;
  bulletinPreference: string;
  interpolation: string;
  startMjd: number;
  endMjd: number;
  sampleCount: number;
  mjd: number[];
  xpArcsec: number[];
  ypArcsec: number[];
  dut1: number[];
  eopSource: string;
}

const table = eopTable as CompactEopTable;

export const EOP_METADATA: EopTableMetadata = {
  source: table.source,
  sourceUrl: table.sourceUrl,
  extractedAt: table.extractedAt,
  bulletinPreference: table.bulletinPreference,
  interpolation: table.interpolation,
  startMjd: table.startMjd,
  endMjd: table.endMjd,
  sampleCount: table.sampleCount,
};

function searchIndex(mjd: number): number {
  let lo = 0;
  let hi = table.mjd.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (table.mjd[mid] <= mjd) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return lo;
}

/** Linear interpolation of IERS polar motion and UT1-UTC. Throws outside the bundled table. */
export function interpolateEop(mjdUtc: number): EarthOrientationSample {
  if (!(mjdUtc >= table.startMjd && mjdUtc <= table.endMjd)) {
    throw new Error(
      `Earth orientation data are unavailable for MJD ${mjdUtc.toFixed(6)}; bundled IERS coverage is ${table.startMjd} to ${table.endMjd}`,
    );
  }

  const i0 = searchIndex(mjdUtc);
  const i1 = Math.min(i0 + 1, table.mjd.length - 1);
  const mjd0 = table.mjd[i0];
  const mjd1 = table.mjd[i1];
  const span = mjd1 - mjd0;
  const u = span === 0 ? 0 : (mjdUtc - mjd0) / span;

  let dDut1 = table.dut1[i1] - table.dut1[i0];
  dDut1 -= Math.round(dDut1);

  const source0 = table.eopSource[i0] ?? "A";
  const source1 = table.eopSource[i1] ?? source0;
  const predicted = source0 === "P" || source1 === "P";

  return {
    mjd: mjdUtc,
    xpRad: (table.xpArcsec[i0] + u * (table.xpArcsec[i1] - table.xpArcsec[i0])) * ARCSEC_TO_RAD,
    ypRad: (table.ypArcsec[i0] + u * (table.ypArcsec[i1] - table.ypArcsec[i0])) * ARCSEC_TO_RAD,
    dut1Seconds: table.dut1[i0] + u * dDut1,
    source: predicted ? "P" : source0 === "B" || source1 === "B" ? "B" : "A",
    predicted,
  };
}
