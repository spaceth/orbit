import { describe, expect, it } from "vitest";

import {
  isoFromUtcParts,
  utcPartsFromIso,
  utcWeekday,
} from "@/lib/archive/utc-datetime";

describe("UTC datetime picker conversion", () => {
  it("treats picker numbers as UTC and writes a Zulu ISO timestamp", () => {
    expect(
      isoFromUtcParts({
        year: 2026,
        month: 12,
        day: 20,
        hour: 11,
        minute: 8,
        second: 15,
      }),
    ).toBe("2026-12-20T11:08:15Z");
  });

  it("reads zoneless archive epochs as UTC", () => {
    expect(utcPartsFromIso("2026-12-20T11:08:15.220320")).toEqual({
      year: 2026,
      month: 12,
      day: 20,
      hour: 11,
      minute: 8,
      second: 15,
    });
  });

  it("converts an offset timestamp into UTC parts", () => {
    expect(utcPartsFromIso("2026-12-20T18:08:15+07:00")).toEqual({
      year: 2026,
      month: 12,
      day: 20,
      hour: 11,
      minute: 8,
      second: 15,
    });
  });

  it("keeps ISO field edits as the source of truth when they parse", () => {
    expect(utcPartsFromIso("2026-12-01T00:00:00Z")?.day).toBe(1);
    expect(utcPartsFromIso("not-a-time")).toBeNull();
  });

  it("uses the UTC weekday for the calendar grid", () => {
    expect(utcWeekday(2026, 12, 20)).toBe(0);
  });
});
