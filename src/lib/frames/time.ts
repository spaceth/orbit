import { interpolateEop, type EarthOrientationSample } from "./eop";
import { TSOFA, utcJulianDate } from "./sofa";

export interface TimeScales {
  utc1: number;
  utc2: number;
  tai1: number;
  tai2: number;
  tt1: number;
  tt2: number;
  ut11: number;
  ut12: number;
  mjdUtc: number;
  taiMinusUtcSeconds: number;
  eop: EarthOrientationSample;
}

const UNIX_EPOCH_JD = 2440587.5;

/** Convert a POSIX UTC millisecond timestamp to two-part Julian dates and EOP. */
export function timeScalesFromUtcMs(timeMs: number): TimeScales {
  if (!Number.isFinite(timeMs)) {
    throw new Error("UTC timestamp is not finite");
  }

  const date = new Date(timeMs);
  if (Number.isNaN(date.getTime())) {
    throw new Error("UTC timestamp is invalid");
  }

  const utc = utcJulianDate(
    date.getUTCFullYear(),
    date.getUTCMonth() + 1,
    date.getUTCDate(),
    date.getUTCHours(),
    date.getUTCMinutes(),
    date.getUTCSeconds() + date.getUTCMilliseconds() / 1000,
  );
  const tai = TSOFA.jauUtctai(utc.djm0, utc.djm1);
  const tt = TSOFA.jauTaitt(tai.djm0, tai.djm1);
  const taiMinusUtcSeconds =
    (tai.djm0 - utc.djm0) * 86400 + (tai.djm1 - utc.djm1) * 86400;
  const mjdUtc = utc.djm0 + utc.djm1 - 2400000.5;
  const eop = interpolateEop(mjdUtc);
  const ut1 = TSOFA.jauTaiut1(tai.djm0, tai.djm1, eop.dut1Seconds - taiMinusUtcSeconds);

  return {
    utc1: utc.djm0,
    utc2: utc.djm1,
    tai1: tai.djm0,
    tai2: tai.djm1,
    tt1: tt.djm0,
    tt2: tt.djm1,
    ut11: ut1.djm0,
    ut12: ut1.djm1,
    mjdUtc,
    taiMinusUtcSeconds,
    eop,
  };
}

export function utcMsFromJulianDate(jd1: number, jd2: number): number {
  return Math.round((jd1 + jd2 - UNIX_EPOCH_JD) * 86400_000);
}
