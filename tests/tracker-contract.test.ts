import { describe, expect, it } from "vitest";

import { ommToJsonObject } from "@/lib/omm";
import { parseOmm } from "@/lib/orbit";
import { getTelemetry } from "@/lib/orbit";
import fallback from "@/data/omm-fallback.json";

describe("existing tracker numerical contract", () => {
  it("propagates the bundled fallback with satellite.js", () => {
    const omm = fallback.omms[0];
    const satrec = parseOmm(omm);
    const telemetry = getTelemetry(satrec, omm, new Date("2026-09-08T00:00:00Z"));
    expect(telemetry).not.toBeNull();
    expect(telemetry?.altitudeKm).toBeGreaterThan(100);
    expect(ommToJsonObject(omm).NORAD_CAT_ID).toBe(omm.noradId);
  });
});
