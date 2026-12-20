import { describe, expect, it } from "vitest";

import { meanAltitudeKm, weekStartUtc, weeklyMeanAltitude } from "@/lib/archive/altitude";

describe("mean altitude", () => {
  it("places a geostationary mean motion near 35,786 km", () => {
    const altitude = meanAltitudeKm(1.0027);
    expect(altitude).toBeGreaterThan(35700);
    expect(altitude).toBeLessThan(35900);
  });

  it("places a low Earth orbit mean motion a few hundred kilometres up", () => {
    const altitude = meanAltitudeKm(15.5);
    expect(altitude).toBeGreaterThan(400);
    expect(altitude).toBeLessThan(600);
  });

  it("groups samples into UTC weeks and keeps the latest revision of an epoch", () => {
    const monday = Date.parse("2026-12-14T00:00:00Z") * 1000;
    const points = weeklyMeanAltitude([
      {
        epochUnixUs: monday + 3_600_000_000,
        epoch: "2026-12-14T01:00:00.000000",
        meanMotion: 15.5,
        revision: 1,
      },
      {
        epochUnixUs: monday + 3_600_000_000,
        epoch: "2026-12-14T01:00:00.000000",
        meanMotion: 15.1,
        revision: 2,
      },
      {
        epochUnixUs: Date.parse("2026-12-21T12:00:00Z") * 1000,
        epoch: "2026-12-21T12:00:00.000000",
        meanMotion: 15.5,
        revision: 1,
      },
    ]);

    expect(weekStartUtc(monday)).toBe("2026-12-14");
    expect(points).toHaveLength(2);
    expect(points[0]?.weekStart).toBe("2026-12-14");
    expect(points[0]?.samples).toBe(1);
    expect(points[0]?.altitudeKm).toBeCloseTo(meanAltitudeKm(15.1), 6);
    expect(points[1]?.weekStart).toBe("2026-12-21");
  });
});
