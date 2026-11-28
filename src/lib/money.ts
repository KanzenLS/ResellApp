/**
 * Money is handled exclusively as integer minor units (para / cents).
 * Values arrive from Postgres as numeric strings ("1234.50") and are
 * parsed without floating-point arithmetic. Currency conversion uses
 * BigInt with half-up rounding.
 */

export const CURRENCIES = ["RSD", "EUR"] as const;
export type Currency = (typeof CURRENCIES)[number];

/** Exchange rate in micro-units: RSD per 1 EUR × 1,000,000. */
export type RateMicro = number;

const AMOUNT_RE = /^-?\d{1,12}(?:[.,]\d{0,2})?$/;
const RATE_RE = /^\d{1,6}(?:[.,]\d{0,6})?$/;

/** Parse a decimal string ("1234.5", "1234,50", "-3") into minor units. Returns null if invalid. */
export function parseAmount(input: string | number | null | undefined): number | null {
  if (input === null || input === undefined) return null;
  let s = typeof input === "number" ? numberToFixed2(input) : input.trim().replace(/\s/g, "");
  if (s === "") return null;
  // Accept "1.234,56" (European grouping) by dropping grouping dots when a comma decimal is present.
  if (s.includes(",") && s.includes(".")) s = s.replace(/\./g, "");
  if (!AMOUNT_RE.test(s)) return null;
  const negative = s.startsWith("-");
  if (negative) s = s.slice(1);
  const [intPart = "0", fracPart = ""] = s.split(/[.,]/);
  const cents = Number(intPart) * 100 + Number((fracPart + "00").slice(0, 2));
  return negative ? -cents : cents;
}

/** Only used for numbers that already are exact 2-decimal values (e.g. JSON input). */
function numberToFixed2(n: number): string {
  if (!Number.isFinite(n)) return "";
  return n.toFixed(2);
}

/** Minor units → canonical decimal string for Postgres ("1234.50"). */
export function centsToDecimal(cents: number): string {
  const negative = cents < 0;
  const abs = Math.abs(Math.trunc(cents));
  const int = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, "0");
  return `${negative ? "-" : ""}${int}.${frac}`;
}

/** Parse an exchange rate string ("117.2") into micro-units. */
export function parseRate(input: string | number | null | undefined): RateMicro | null {
  if (input === null || input === undefined) return null;
  const s = (typeof input === "number" ? input.toFixed(6) : input.trim()).replace(",", ".");
  if (!RATE_RE.test(s)) return null;
  const [intPart = "0", fracPart = ""] = s.split(".");
  const micro = Number(intPart) * 1_000_000 + Number((fracPart + "000000").slice(0, 6));
  return micro > 0 ? micro : null;
}

export function rateToDecimal(micro: RateMicro): string {
  const int = Math.floor(micro / 1_000_000);
  const frac = String(micro % 1_000_000).padStart(6, "0");
  return `${int}.${frac}`;
}

function divRoundHalfUp(num: bigint, den: bigint): bigint {
  const negative = num < 0n !== den < 0n;
  const n = num < 0n ? -num : num;
  const d = den < 0n ? -den : den;
  const q = (n * 2n + d) / (d * 2n);
  return negative ? -q : q;
}

/**
 * Convert minor units between currencies using the rate stored with the
 * transaction (RSD per EUR, micro-units).
 */
export function convert(cents: number, from: Currency, to: Currency, rate: RateMicro): number {
  if (from === to) return cents;
  if (from === "EUR" && to === "RSD") return Number(divRoundHalfUp(BigInt(cents) * BigInt(rate), 1_000_000n));
  // RSD → EUR
  return Number(divRoundHalfUp(BigInt(cents) * 1_000_000n, BigInt(rate)));
}

/** Integer-safe sum. */
export function sum(values: Iterable<number>): number {
  let total = 0;
  for (const v of values) total += v;
  return total;
}

/** Ratio in percent, or null when the denominator is zero / missing. */
export function percent(numerator: number | null, denominator: number | null): number | null {
  if (numerator === null || denominator === null || denominator === 0) return null;
  return (numerator / denominator) * 100;
}

/** Integer average (rounded half-up), null when empty. */
export function average(total: number, count: number): number | null {
  if (count === 0) return null;
  return Number(divRoundHalfUp(BigInt(total), BigInt(count)));
}

export function currencySymbol(c: Currency): string {
  return c === "EUR" ? "€" : "RSD";
}

/** Format minor units for display. Uses a decimal string, never a float. */
export function formatMoney(
  cents: number | null | undefined,
  currency: Currency,
  locale: "en" | "sr" = "sr",
  opts: { signed?: boolean; compact?: boolean } = {},
): string {
  if (cents === null || cents === undefined) return "—";
  const intlLocale = locale === "sr" ? "sr-Latn-RS" : "en-GB";
  const abs = Math.abs(cents);
  const whole = abs % 100 === 0;
  let body: string;
  if (opts.compact && abs >= 100_000_00) {
    body = new Intl.NumberFormat(intlLocale, { notation: "compact", maximumFractionDigits: 1 }).format(abs / 100);
  } else {
    const fmt = new Intl.NumberFormat(intlLocale, {
      minimumFractionDigits: whole && currency === "RSD" ? 0 : 2,
      maximumFractionDigits: 2,
    });
    // Intl accepts exact decimal strings.
    body = fmt.format(centsToDecimal(abs) as unknown as number);
  }
  const sign = cents < 0 ? "−" : opts.signed && cents > 0 ? "+" : "";
  return currency === "EUR" ? `${sign}€${body}` : `${sign}${body} RSD`;
}

export function formatPercent(value: number | null | undefined, locale: "en" | "sr" = "sr", opts: { signed?: boolean } = {}): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  const intlLocale = locale === "sr" ? "sr-Latn-RS" : "en-GB";
  const body = new Intl.NumberFormat(intlLocale, { maximumFractionDigits: 1, minimumFractionDigits: 0 }).format(Math.abs(value));
  const sign = value < 0 ? "−" : opts.signed && value > 0 ? "+" : "";
  return `${sign}${body}%`;
}
