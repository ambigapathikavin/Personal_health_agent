import { describe, expect, it } from "vitest";
import { dateRange, pct } from "./utils";

describe("calendar windows", () => {
  it("includes today and returns exactly seven consecutive days", () => {
    const dates = dateRange("2026-12-21", 7);
    expect(dates).toHaveLength(7);
    expect(dates[0]).toBe("2026-12-15");
    expect(dates.at(-1)).toBe("2026-12-21");
  });

  it("handles month boundaries without dropping a day", () => {
    expect(dateRange("2027-01-03", 7)).toEqual([
      "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31",
      "2027-01-01", "2027-01-02", "2027-01-03",
    ]);
  });

  it("keeps over-target percentages accurate while progress visuals can clamp separately", () => {
    expect(pct(10_127, 9_000)).toBe(113);
    expect(pct(0, 9_000)).toBe(0);
  });
});
