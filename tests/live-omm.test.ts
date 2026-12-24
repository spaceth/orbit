import { describe, expect, it } from "vitest";

import {
  archiveRecordMatchesLiveOmm,
  formatArchiveRecordAge,
} from "@/lib/archive/live-omm";
import { UI_TEXT } from "@/lib/localization";
import { formatOmmAge } from "@/lib/operation-time";

const live = {
  epoch: "2026-12-23T19:29:02.467968",
  meanMotion: 14.81694878,
  eccentricity: 0.0001551,
  inclination: 97.9008,
  bstar: 0.000034336,
};

describe("archive live OMM matching", () => {
  it("matches the tracker OMM by epoch and elements, not by list position", () => {
    expect(archiveRecordMatchesLiveOmm(live, live)).toBe(true);
    expect(
      archiveRecordMatchesLiveOmm(
        { ...live, epoch: "2026-12-23T11:22:48.872928" },
        live,
      ),
    ).toBe(false);
  });

  it("does not treat a same-epoch revision with different elements as live", () => {
    expect(
      archiveRecordMatchesLiveOmm(
        { ...live, meanMotion: 14.8169, bstar: 0.00004 },
        live,
      ),
    ).toBe(false);
  });

  it("reuses visualization relative-time wording", () => {
    const ui = UI_TEXT.en;
    const recent = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString();
    const older = new Date(Date.now() - 30 * 60 * 60 * 1000).toISOString();
    expect(formatArchiveRecordAge(recent, ui, false)).toBe(`(${formatOmmAge(recent, ui)})`);
    expect(formatArchiveRecordAge(older, ui, true)).toBe(`Live (${formatOmmAge(older, ui)})`);
    expect(formatOmmAge(recent, ui)).toMatch(/^\d+\.\dh ago$/);
    expect(formatOmmAge(older, ui)).toMatch(/^\d+\.\dd ago$/);
  });
});
