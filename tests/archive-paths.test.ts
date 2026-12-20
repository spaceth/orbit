import { describe, expect, it } from "vitest";

import {
  archiveOverviewHref,
  archiveSatelliteHref,
  visualizationHref,
} from "@/lib/archive/paths";

describe("archive paths", () => {
  it("keeps the local archive host on the development visualizer", () => {
    expect(visualizationHref("data.orbit.localhost:3000")).toBe("http://localhost:3000/");
    expect(archiveOverviewHref("data.orbit.localhost:3000")).toBe("/");
    expect(archiveSatelliteHref("data.orbit.localhost:3000", 58016)).toBe("/satellites/58016");
  });

  it("sends the production archive host back to the production visualizer", () => {
    expect(visualizationHref("data.orbit.spaceth.co")).toBe("https://orbit.spaceth.co/");
    expect(archiveOverviewHref("orbit.spaceth.co")).toBe("/archive");
    expect(visualizationHref("orbit.spaceth.co")).toBe("/");
  });
});
