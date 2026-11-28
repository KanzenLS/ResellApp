import { describe, expect, it } from "vitest";
import { addMonths, autoGranularity, bucketsBetween, daysBetween, endOfMonth, formatDate, isISODate, previousRange, resolveRange, startOfWeek, todayISO } from "@/lib/dates";

describe("dates", () => {
  it("validates ISO dates", () => {
    expect(isISODate("2026-02-28")).toBe(true);
    expect(isISODate("2026-02-30")).toBe(false);
    expect(isISODate("28.02.2026")).toBe(false);
  });
  it("uses Europe/Belgrade for today", () => {
    // 23:30 UTC on 31 Dec is already 1 Jan in Belgrade (UTC+1).
    expect(todayISO(new Date("2026-12-31T23:30:00Z"))).toBe("2027-01-01");
    // Summer time (UTC+2)
    expect(todayISO(new Date("2026-07-10T22:30:00Z"))).toBe("2026-07-11");
  });
  it("starts weeks on Monday", () => {
    expect(startOfWeek("2026-11-28")).toBe("2026-11-23"); // Saturday → Monday
    expect(startOfWeek("2026-11-23")).toBe("2026-11-23");
    expect(startOfWeek("2026-11-29")).toBe("2026-11-23"); // Sunday belongs to the same week
  });
  it("handles month arithmetic", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(endOfMonth("2024-02-10")).toBe("2024-02-29");
    expect(daysBetween("2026-01-01", "2026-03-01")).toBe(59);
  });
  it("formats as DD.MM.YYYY", () => {
    expect(formatDate("2026-11-05")).toBe("05.11.2026");
    expect(formatDate(null)).toBe("—");
  });
  it("resolves presets", () => {
    const t = "2026-11-28";
    expect(resolveRange("this_week", t)).toMatchObject({ from: "2026-11-23", to: "2026-11-29" });
    expect(resolveRange("last_month", t)).toMatchObject({ from: "2026-10-01", to: "2026-10-31" });
    expect(resolveRange("this_year", t)).toMatchObject({ from: "2026-01-01", to: "2026-12-31" });
    expect(resolveRange("all_time", t)).toMatchObject({ from: null, to: null });
    expect(resolveRange("custom", t, { from: "2026-05-10", to: "2026-05-01" })).toMatchObject({ from: "2026-05-01", to: "2026-05-10" });
  });
  it("computes the previous comparable period", () => {
    expect(previousRange(resolveRange("this_month", "2026-03-15"))).toMatchObject({ from: "2026-02-01", to: "2026-02-28" });
    expect(previousRange(resolveRange("this_week", "2026-11-28"))).toMatchObject({ from: "2026-11-16", to: "2026-11-22" });
    expect(previousRange(resolveRange("all_time", "2026-11-28"))).toBeNull();
  });
  it("buckets periods", () => {
    expect(bucketsBetween("2026-01-15", "2026-04-02", "month")).toEqual(["2026-01-01", "2026-02-01", "2026-03-01", "2026-04-01"]);
    expect(bucketsBetween("2026-11-25", "2026-12-02", "week")).toEqual(["2026-11-23", "2026-11-30"]);
    expect(autoGranularity("2026-01-01", "2026-01-31")).toBe("day");
    expect(autoGranularity("2026-01-01", "2026-12-31")).toBe("month");
  });
});
