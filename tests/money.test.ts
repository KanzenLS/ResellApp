import { describe, expect, it } from "vitest";
import { average, centsToDecimal, convert, formatMoney, parseAmount, parseRate, percent, rateToDecimal } from "@/lib/money";

describe("parseAmount", () => {
  it("parses decimal strings into minor units", () => {
    expect(parseAmount("1234.50")).toBe(123450);
    expect(parseAmount("1234,5")).toBe(123450);
    expect(parseAmount("0.01")).toBe(1);
    expect(parseAmount("15000")).toBe(1500000);
    expect(parseAmount("-20.10")).toBe(-2010);
    expect(parseAmount("1.234,56")).toBe(123456);
    expect(parseAmount(" 1 500 ")).toBe(150000);
  });
  it("rejects invalid input", () => {
    expect(parseAmount("")).toBeNull();
    expect(parseAmount(null)).toBeNull();
    expect(parseAmount("abc")).toBeNull();
    expect(parseAmount("1.234")).toBeNull();
    expect(parseAmount("12.345.678")).toBeNull();
  });
  it("avoids float drift", () => {
    // 0.1 + 0.2 style issues never occur because values stay integers.
    expect(parseAmount("0.10")! + parseAmount("0.20")!).toBe(30);
    expect(parseAmount("19.99")! * 3).toBe(5997);
  });
  it("round-trips through the decimal string", () => {
    for (const s of ["0.00", "1.05", "99999999.99", "-4.20"]) expect(centsToDecimal(parseAmount(s)!)).toBe(s);
  });
});

describe("rates and conversion", () => {
  it("parses rates into micro-units", () => {
    expect(parseRate("117.2")).toBe(117_200_000);
    expect(parseRate("117,234567")).toBe(117_234_567);
    expect(parseRate("0")).toBeNull();
    expect(parseRate("-1")).toBeNull();
    expect(rateToDecimal(117_200_000)).toBe("117.200000");
  });
  it("converts EUR → RSD and RSD → EUR with half-up rounding", () => {
    const rate = parseRate("117.2")!;
    expect(convert(10000, "EUR", "RSD", rate)).toBe(1172000); // €100 → 11 720 RSD
    expect(convert(1172000, "RSD", "EUR", rate)).toBe(10000);
    expect(convert(100, "RSD", "EUR", rate)).toBe(1); // 1 RSD ≈ €0.0085 → 1 cent
    expect(convert(50, "RSD", "EUR", rate)).toBe(0);
    expect(convert(-10000, "EUR", "RSD", rate)).toBe(-1172000);
    expect(convert(12345, "RSD", "RSD", rate)).toBe(12345);
  });
  it("handles large amounts without precision loss", () => {
    const rate = parseRate("117.123456")!;
    expect(convert(999_999_999_99, "EUR", "RSD", rate)).toBe(11712345599883);
  });
});

describe("percent / average", () => {
  it("guards division by zero", () => {
    expect(percent(100, 0)).toBeNull();
    expect(percent(null, 100)).toBeNull();
    expect(percent(50, 200)).toBe(25);
    expect(average(100, 0)).toBeNull();
    expect(average(100, 3)).toBe(33);
    expect(average(-100, 3)).toBe(-33);
  });
});

describe("formatMoney", () => {
  it("formats RSD and EUR", () => {
    expect(formatMoney(1234500, "RSD", "sr")).toBe("12.345 RSD");
    expect(formatMoney(1234550, "RSD", "sr")).toBe("12.345,50 RSD");
    expect(formatMoney(-150, "EUR", "en")).toBe("−€1.50");
    expect(formatMoney(150, "EUR", "en", { signed: true })).toBe("+€1.50");
    expect(formatMoney(null, "EUR")).toBe("—");
  });
});
