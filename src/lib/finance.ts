/**
 * Financial engine. Pure functions, integer minor units, base-currency
 * normalized using the exchange rate stored on each transaction.
 *
 * Accounting rules:
 *  - Revenue and realized profit are recognized on the sale date, for sold products only.
 *  - Cost of a sold product = purchase price + all of its expenses (each counted once).
 *  - Cash flow uses the transaction's own date (purchase date, expense date, sale date).
 *  - Unsold inventory is never a realized loss; expected figures are kept separate.
 *  - Aggregate ROI = Σ realized profit / Σ cost of sold products.
 */
import { convert, parseAmount, parseRate, percent, average, sum, type Currency } from "./money";
import { daysBetween, inRange, bucketsBetween, bucketStart, type DateRange, type Granularity, type ISODate } from "./dates";
import type { CategoryRow, Condition, PlatformRow, ProductWithExpenses, Status, ExpenseRow, GoalRow } from "./types";

export interface ProductMetrics {
  id: string;
  name: string;
  brand: string | null;
  imagePath: string | null;
  categoryId: string;
  platformId: string | null;
  status: Status;
  condition: Condition;
  purchaseDate: ISODate;
  listingDate: ISODate | null;
  saleDate: ISODate | null;
  purchaseSource: string | null;
  notes: string | null;
  archived: boolean;
  createdAt: string;
  sold: boolean;
  /** All amounts below in base-currency minor units. */
  purchase: number;
  expenses: number;
  investment: number;
  retail: number | null;
  expected: number | null;
  sale: number | null;
  profit: number | null;
  roi: number | null;
  margin: number | null;
  discount: number | null;
  expectedProfit: number | null;
  expectedRoi: number | null;
  daysInInventory: number;
  daysToSell: number | null;
  expenseCount: number;
}

export interface NormalizedExpense {
  id: string;
  productId: string;
  date: ISODate;
  amount: number;
}

function toBase(amount: string | null, currency: Currency | null, rate: string | null, base: Currency): number | null {
  const cents = parseAmount(amount);
  if (cents === null || !currency) return null;
  if (currency === base) return cents;
  const r = parseRate(rate);
  if (r === null) return null;
  return convert(cents, currency, base, r);
}

export function normalizeExpense(e: ExpenseRow, base: Currency): NormalizedExpense {
  return { id: e.id, productId: e.product_id, date: e.expense_date, amount: toBase(e.amount, e.currency, e.eur_rate, base) ?? 0 };
}

export function computeProduct(p: ProductWithExpenses, base: Currency, today: ISODate): ProductMetrics {
  const purchase = toBase(p.purchase_price, p.currency, p.eur_rate, base) ?? 0;
  const expenses = sum((p.product_expenses ?? []).map((e) => normalizeExpense(e, base).amount));
  const investment = purchase + expenses;
  const retail = toBase(p.retail_price, p.currency, p.eur_rate, base);
  const expected = toBase(p.expected_price, p.currency, p.eur_rate, base);
  const sold = p.status === "sold" && p.sale_price !== null && p.sale_date !== null;
  const sale = sold ? toBase(p.sale_price, p.sale_currency, p.sale_eur_rate, base) : null;
  const profit = sale !== null ? sale - investment : null;
  const expectedProfit = expected !== null ? expected - investment : null;
  const endDate = sold && p.sale_date ? p.sale_date : today;
  return {
    id: p.id,
    name: p.name,
    brand: p.brand,
    imagePath: p.image_path,
    categoryId: p.category_id,
    platformId: p.platform_id,
    status: p.status,
    condition: p.condition,
    purchaseDate: p.purchase_date,
    listingDate: p.listing_date,
    saleDate: sold ? p.sale_date : null,
    purchaseSource: p.purchase_source,
    notes: p.notes,
    archived: p.archived_at !== null,
    createdAt: p.created_at,
    sold,
    purchase,
    expenses,
    investment,
    retail,
    expected,
    sale,
    profit,
    roi: percent(profit, investment),
    margin: percent(profit, sale),
    discount: retail !== null && sale !== null ? percent(retail - sale, retail) : null,
    expectedProfit,
    expectedRoi: percent(expectedProfit, investment),
    daysInInventory: Math.max(0, daysBetween(p.purchase_date, endDate)),
    daysToSell: sold && p.sale_date ? Math.max(0, daysBetween(p.purchase_date, p.sale_date)) : null,
    expenseCount: p.product_expenses?.length ?? 0,
  };
}

export function isInInventory(p: ProductMetrics): boolean {
  return !p.sold && !p.archived;
}

export function soldInRange(products: ProductMetrics[], range: Pick<DateRange, "from" | "to">): ProductMetrics[] {
  return products.filter((p) => p.sold && inRange(p.saleDate, range.from, range.to));
}

// ---------- Realized summary -------------------------------------------

export interface RealizedSummary {
  count: number;
  revenue: number;
  purchaseCost: number;
  expenseCost: number;
  cost: number;
  profit: number;
  avgProfit: number | null;
  roi: number | null;
  margin: number | null;
  avgDaysToSell: number | null;
  lossCount: number;
}

export function summarizeSold(sold: ProductMetrics[]): RealizedSummary {
  const revenue = sum(sold.map((p) => p.sale ?? 0));
  const purchaseCost = sum(sold.map((p) => p.purchase));
  const expenseCost = sum(sold.map((p) => p.expenses));
  const cost = purchaseCost + expenseCost;
  const profit = revenue - cost;
  const days = sold.map((p) => p.daysToSell ?? 0);
  return {
    count: sold.length,
    revenue,
    purchaseCost,
    expenseCost,
    cost,
    profit,
    avgProfit: average(profit, sold.length),
    roi: percent(profit, cost),
    margin: percent(profit, revenue),
    avgDaysToSell: sold.length ? sum(days) / sold.length : null,
    lossCount: sold.filter((p) => (p.profit ?? 0) < 0).length,
  };
}

export function realizedSummary(products: ProductMetrics[], range: Pick<DateRange, "from" | "to">): RealizedSummary {
  return summarizeSold(soldInRange(products, range));
}

// ---------- Inventory --------------------------------------------------

export interface InventorySummary {
  count: number;
  cost: number;
  expectedRevenue: number;
  expectedProfit: number;
  /** Products with an expected price (expected figures only cover these). */
  pricedCount: number;
  avgAge: number | null;
  over30: number;
  over60: number;
  over90: number;
  byCategory: { categoryId: string; cost: number; count: number }[];
}

export function inventorySummary(products: ProductMetrics[]): InventorySummary {
  const inv = products.filter(isInInventory);
  const priced = inv.filter((p) => p.expected !== null);
  const byCat = new Map<string, { categoryId: string; cost: number; count: number }>();
  for (const p of inv) {
    const e = byCat.get(p.categoryId) ?? { categoryId: p.categoryId, cost: 0, count: 0 };
    e.cost += p.investment;
    e.count += 1;
    byCat.set(p.categoryId, e);
  }
  return {
    count: inv.length,
    cost: sum(inv.map((p) => p.investment)),
    expectedRevenue: sum(priced.map((p) => p.expected ?? 0)),
    expectedProfit: sum(priced.map((p) => p.expectedProfit ?? 0)),
    pricedCount: priced.length,
    avgAge: inv.length ? sum(inv.map((p) => p.daysInInventory)) / inv.length : null,
    over30: inv.filter((p) => p.daysInInventory > 30).length,
    over60: inv.filter((p) => p.daysInInventory > 60).length,
    over90: inv.filter((p) => p.daysInInventory > 90).length,
    byCategory: [...byCat.values()].sort((a, b) => b.cost - a.cost),
  };
}

// ---------- Cash flow --------------------------------------------------

export interface CashFlow {
  purchases: number;
  expenses: number;
  outflow: number;
  inflow: number;
  net: number;
}

export function cashFlow(products: ProductMetrics[], expenses: NormalizedExpense[], range: Pick<DateRange, "from" | "to">): CashFlow {
  const purchases = sum(products.filter((p) => inRange(p.purchaseDate, range.from, range.to)).map((p) => p.purchase));
  const exp = sum(expenses.filter((e) => inRange(e.date, range.from, range.to)).map((e) => e.amount));
  const inflow = sum(soldInRange(products, range).map((p) => p.sale ?? 0));
  return { purchases, expenses: exp, outflow: purchases + exp, inflow, net: inflow - purchases - exp };
}

// ---------- Time series ------------------------------------------------

export interface SeriesPoint {
  bucket: ISODate;
  revenue: number;
  cost: number;
  profit: number;
  sales: number;
  cashOut: number;
  cashIn: number;
}

export function timeSeries(products: ProductMetrics[], expenses: NormalizedExpense[], from: ISODate, to: ISODate, g: Granularity): SeriesPoint[] {
  const buckets = bucketsBetween(from, to, g);
  const map = new Map<ISODate, SeriesPoint>(buckets.map((b) => [b, { bucket: b, revenue: 0, cost: 0, profit: 0, sales: 0, cashOut: 0, cashIn: 0 }]));
  for (const p of products) {
    if (p.sold && p.saleDate && inRange(p.saleDate, from, to)) {
      const pt = map.get(bucketStart(p.saleDate, g));
      if (pt) {
        pt.revenue += p.sale ?? 0;
        pt.cost += p.investment;
        pt.profit += p.profit ?? 0;
        pt.sales += 1;
        pt.cashIn += p.sale ?? 0;
      }
    }
    if (inRange(p.purchaseDate, from, to)) {
      const pt = map.get(bucketStart(p.purchaseDate, g));
      if (pt) pt.cashOut += p.purchase;
    }
  }
  for (const e of expenses) {
    if (inRange(e.date, from, to)) {
      const pt = map.get(bucketStart(e.date, g));
      if (pt) pt.cashOut += e.amount;
    }
  }
  return buckets.map((b) => map.get(b)!);
}

/** Earliest transaction date in the dataset (for "all time" charts). */
export function earliestDate(products: ProductMetrics[], expenses: NormalizedExpense[], fallback: ISODate): ISODate {
  let min = fallback;
  for (const p of products) if (p.purchaseDate < min) min = p.purchaseDate;
  for (const e of expenses) if (e.date < min) min = e.date;
  return min;
}

// ---------- Category / platform performance ----------------------------

export interface GroupPerformance {
  id: string;
  name: string;
  color?: string;
  icon?: string;
  archived: boolean;
  purchased: number;
  sold: number;
  revenue: number;
  cost: number;
  profit: number;
  avgProfit: number | null;
  roi: number | null;
  avgDaysToSell: number | null;
  /** Of the products purchased in the period, the share that has been sold. */
  sellThrough: number | null;
  /** Share of all sales (count) in the period. */
  salesShare: number | null;
}

function groupPerformance(
  products: ProductMetrics[],
  range: Pick<DateRange, "from" | "to">,
  groups: { id: string; name: string; color?: string; icon?: string; archived: boolean }[],
  key: (p: ProductMetrics) => string | null,
): GroupPerformance[] {
  const sold = soldInRange(products, range);
  const totalSales = sold.length;
  return groups
    .map((g) => {
      const gSold = sold.filter((p) => key(p) === g.id);
      const purchased = products.filter((p) => key(p) === g.id && inRange(p.purchaseDate, range.from, range.to));
      const s = summarizeSold(gSold);
      return {
        ...g,
        purchased: purchased.length,
        sold: s.count,
        revenue: s.revenue,
        cost: s.cost,
        profit: s.profit,
        avgProfit: s.avgProfit,
        roi: s.roi,
        avgDaysToSell: s.avgDaysToSell,
        sellThrough: purchased.length ? (purchased.filter((p) => p.sold).length / purchased.length) * 100 : null,
        salesShare: totalSales ? (s.count / totalSales) * 100 : null,
      };
    })
    .filter((g) => g.purchased > 0 || g.sold > 0 || !g.archived);
}

export function categoryPerformance(products: ProductMetrics[], categories: CategoryRow[], range: Pick<DateRange, "from" | "to">): GroupPerformance[] {
  return groupPerformance(
    products,
    range,
    categories.map((c) => ({ id: c.id, name: c.name, color: c.color, icon: c.icon, archived: c.archived_at !== null })),
    (p) => p.categoryId,
  );
}

export function platformPerformance(products: ProductMetrics[], platforms: PlatformRow[], range: Pick<DateRange, "from" | "to">): GroupPerformance[] {
  return groupPerformance(
    products,
    range,
    platforms.map((p) => ({ id: p.id, name: p.name, archived: p.archived_at !== null })),
    (p) => p.platformId,
  ).filter((g) => g.sold > 0 || !g.archived);
}

export type GroupSort = "profit" | "volume" | "roi" | "speed" | "revenue";
export function sortGroups(groups: GroupPerformance[], by: GroupSort): GroupPerformance[] {
  const nullLast = (v: number | null, dir: 1 | -1) => (v === null ? Number.POSITIVE_INFINITY : v * dir);
  const copy = [...groups];
  switch (by) {
    case "profit":
      return copy.sort((a, b) => b.profit - a.profit);
    case "revenue":
      return copy.sort((a, b) => b.revenue - a.revenue);
    case "volume":
      return copy.sort((a, b) => b.sold - a.sold);
    case "roi":
      return copy.sort((a, b) => nullLast(a.roi, -1) - nullLast(b.roi, -1));
    case "speed":
      return copy.sort((a, b) => nullLast(a.avgDaysToSell, 1) - nullLast(b.avgDaysToSell, 1));
  }
}

export function bestBy<T>(items: T[], score: (t: T) => number | null): T | null {
  let best: T | null = null;
  let bestScore = Number.NEGATIVE_INFINITY;
  for (const it of items) {
    const s = score(it);
    if (s !== null && s > bestScore) {
      best = it;
      bestScore = s;
    }
  }
  return best;
}

// ---------- Product rankings -------------------------------------------

export interface ProductRankings {
  topProfit: ProductMetrics[];
  leastProfit: ProductMetrics[];
  losses: ProductMetrics[];
  topRoi: ProductMetrics[];
  fastest: ProductMetrics[];
}

export function productRankings(products: ProductMetrics[], range: Pick<DateRange, "from" | "to">, n = 10): ProductRankings {
  const sold = soldInRange(products, range);
  const byProfit = [...sold].sort((a, b) => (b.profit ?? 0) - (a.profit ?? 0));
  return {
    topProfit: byProfit.slice(0, n),
    leastProfit: [...byProfit].reverse().slice(0, n),
    losses: byProfit.filter((p) => (p.profit ?? 0) < 0).reverse(),
    topRoi: [...sold].filter((p) => p.roi !== null).sort((a, b) => (b.roi ?? 0) - (a.roi ?? 0)).slice(0, n),
    fastest: [...sold].sort((a, b) => (a.daysToSell ?? 0) - (b.daysToSell ?? 0)).slice(0, n),
  };
}

// ---------- Period comparison ------------------------------------------

export function change(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return ((current - previous) / Math.abs(previous)) * 100;
}

// ---------- Monthly goals ----------------------------------------------

/** Goal effective for a month: that month's goal, else the most recent earlier one. */
export function effectiveGoal(goals: GoalRow[], month: ISODate): GoalRow | null {
  const sorted = [...goals].filter((g) => g.month <= month).sort((a, b) => (a.month < b.month ? 1 : -1));
  return sorted[0] ?? null;
}

export interface GoalProgress {
  profitTarget: number | null;
  profitActual: number;
  profitPct: number | null;
  salesTarget: number | null;
  salesActual: number;
  salesPct: number | null;
  currency: Currency;
}

/**
 * Progress against the goal. The profit target is stored in its own currency;
 * realized profit is normalized into that currency using historical rates.
 */
export function goalProgress(goal: GoalRow | null, soldThisMonthInGoalCurrency: ProductMetrics[], fallbackCurrency: Currency): GoalProgress {
  const s = summarizeSold(soldThisMonthInGoalCurrency);
  const profitTarget = goal ? parseAmount(goal.profit_target) : null;
  const salesTarget = goal?.sales_target ?? null;
  return {
    profitTarget,
    profitActual: s.profit,
    profitPct: profitTarget ? (s.profit / profitTarget) * 100 : null,
    salesTarget,
    salesActual: s.count,
    salesPct: salesTarget ? (s.count / salesTarget) * 100 : null,
    currency: goal?.currency ?? fallbackCurrency,
  };
}
