/**
 * Calendar dates are handled as ISO strings ("YYYY-MM-DD"), matching the
 * Postgres `date` type. "Today" is resolved in the Europe/Belgrade
 * timezone; weeks start on Monday. Display format: DD.MM.YYYY.
 */

export const TIMEZONE = "Europe/Belgrade";
export type ISODate = string;

const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isISODate(s: unknown): s is ISODate {
  if (typeof s !== "string" || !ISO_RE.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export function todayISO(now: Date = new Date()): ISODate {
  // en-CA yields YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

function toUTC(d: ISODate): Date {
  return new Date(`${d}T00:00:00Z`);
}
function fromUTC(d: Date): ISODate {
  return d.toISOString().slice(0, 10);
}

export function addDays(d: ISODate, n: number): ISODate {
  const x = toUTC(d);
  x.setUTCDate(x.getUTCDate() + n);
  return fromUTC(x);
}

export function addMonths(d: ISODate, n: number): ISODate {
  const x = toUTC(d);
  const day = x.getUTCDate();
  x.setUTCDate(1);
  x.setUTCMonth(x.getUTCMonth() + n);
  const last = new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0)).getUTCDate();
  x.setUTCDate(Math.min(day, last));
  return fromUTC(x);
}

/** Whole days between two dates (b − a). */
export function daysBetween(a: ISODate, b: ISODate): number {
  return Math.round((toUTC(b).getTime() - toUTC(a).getTime()) / 86_400_000);
}

/** Monday = start of week. */
export function startOfWeek(d: ISODate): ISODate {
  const dow = toUTC(d).getUTCDay(); // 0 = Sunday
  const offset = (dow + 6) % 7;
  return addDays(d, -offset);
}
export function startOfMonth(d: ISODate): ISODate {
  return `${d.slice(0, 7)}-01`;
}
export function endOfMonth(d: ISODate): ISODate {
  return addDays(addMonths(startOfMonth(d), 1), -1);
}
export function startOfYear(d: ISODate): ISODate {
  return `${d.slice(0, 4)}-01-01`;
}

export function formatDate(d: ISODate | null | undefined): string {
  if (!d) return "—";
  const [y, m, day] = d.slice(0, 10).split("-");
  return `${day}.${m}.${y}`;
}

export function formatDateTime(ts: string | null | undefined): string {
  if (!ts) return "—";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIMEZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(ts));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("day")}.${get("month")}.${get("year")} ${get("hour")}:${get("minute")}`;
}

export function inRange(d: ISODate | null | undefined, from: ISODate | null, to: ISODate | null): boolean {
  if (!d) return false;
  if (from && d < from) return false;
  if (to && d > to) return false;
  return true;
}

// ---------- Ranges -----------------------------------------------------

export const RANGE_PRESETS = ["today", "this_week", "this_month", "last_month", "this_year", "all_time", "custom"] as const;
export type RangePreset = (typeof RANGE_PRESETS)[number];

export interface DateRange {
  preset: RangePreset;
  /** Inclusive; null = unbounded (all time). */
  from: ISODate | null;
  to: ISODate | null;
}

export function resolveRange(preset: RangePreset, today: ISODate, custom?: { from?: string | null; to?: string | null }): DateRange {
  switch (preset) {
    case "today":
      return { preset, from: today, to: today };
    case "this_week":
      return { preset, from: startOfWeek(today), to: addDays(startOfWeek(today), 6) };
    case "this_month":
      return { preset, from: startOfMonth(today), to: endOfMonth(today) };
    case "last_month": {
      const s = addMonths(startOfMonth(today), -1);
      return { preset, from: s, to: endOfMonth(s) };
    }
    case "this_year":
      return { preset, from: startOfYear(today), to: `${today.slice(0, 4)}-12-31` };
    case "custom": {
      let from = isISODate(custom?.from) ? custom.from : startOfMonth(today);
      let to = isISODate(custom?.to) ? custom.to : today;
      if (from > to) [from, to] = [to, from];
      return { preset, from, to };
    }
    case "all_time":
    default:
      return { preset: "all_time", from: null, to: null };
  }
}

/** The equally long period immediately preceding `range` (for period-over-period comparison). */
export function previousRange(range: DateRange): DateRange | null {
  if (!range.from || !range.to) return null;
  switch (range.preset) {
    case "this_month":
    case "last_month": {
      const s = addMonths(range.from, -1);
      return { preset: "custom", from: s, to: endOfMonth(s) };
    }
    case "this_year": {
      const y = Number(range.from.slice(0, 4)) - 1;
      return { preset: "custom", from: `${y}-01-01`, to: `${y}-12-31` };
    }
    default: {
      const len = daysBetween(range.from, range.to) + 1;
      return { preset: "custom", from: addDays(range.from, -len), to: addDays(range.from, -1) };
    }
  }
}

export function parseRangeParams(params: { range?: string | string[]; from?: string | string[]; to?: string | string[] }, today: ISODate, fallback: RangePreset = "this_month"): DateRange {
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const raw = one(params.range);
  const preset = (RANGE_PRESETS as readonly string[]).includes(raw ?? "") ? (raw as RangePreset) : fallback;
  return resolveRange(preset, today, { from: one(params.from), to: one(params.to) });
}

// ---------- Bucketing --------------------------------------------------

export const GRANULARITIES = ["day", "week", "month", "year"] as const;
export type Granularity = (typeof GRANULARITIES)[number];

export function bucketStart(d: ISODate, g: Granularity): ISODate {
  switch (g) {
    case "day":
      return d;
    case "week":
      return startOfWeek(d);
    case "month":
      return startOfMonth(d);
    case "year":
      return startOfYear(d);
  }
}

export function nextBucket(d: ISODate, g: Granularity): ISODate {
  switch (g) {
    case "day":
      return addDays(d, 1);
    case "week":
      return addDays(d, 7);
    case "month":
      return addMonths(d, 1);
    case "year":
      return `${Number(d.slice(0, 4)) + 1}-01-01`;
  }
}

/** All bucket starts covering [from, to]. Capped to avoid runaway loops. */
export function bucketsBetween(from: ISODate, to: ISODate, g: Granularity, max = 400): ISODate[] {
  const out: ISODate[] = [];
  let cur = bucketStart(from, g);
  while (cur <= to && out.length < max) {
    out.push(cur);
    cur = nextBucket(cur, g);
  }
  return out;
}

export function autoGranularity(from: ISODate, to: ISODate): Granularity {
  const days = daysBetween(from, to) + 1;
  if (days <= 31) return "day";
  if (days <= 120) return "week";
  if (days <= 1100) return "month";
  return "year";
}

export function formatBucket(d: ISODate, g: Granularity, monthNames: readonly string[]): string {
  const [y, m, day] = d.split("-");
  switch (g) {
    case "day":
      return `${day}.${m}.`;
    case "week":
      return `${day}.${m}.`;
    case "month":
      return `${monthNames[Number(m) - 1] ?? m} ${y?.slice(2)}`;
    case "year":
      return y ?? d;
  }
}
