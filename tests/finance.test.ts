import { describe, expect, it } from "vitest";
import {
  cashFlow,
  categoryPerformance,
  computeProduct,
  effectiveGoal,
  goalProgress,
  inventorySummary,
  normalizeExpense,
  platformPerformance,
  productRankings,
  realizedSummary,
  sortGroups,
  timeSeries,
  change,
} from "@/lib/finance";
import type { CategoryRow, ExpenseRow, GoalRow, PlatformRow, ProductWithExpenses } from "@/lib/types";

const TODAY = "2026-11-28";
let seq = 0;

function expense(productId: string, amount: string, date: string, extra: Partial<ExpenseRow> = {}): ExpenseRow {
  return {
    id: `e${++seq}`,
    product_id: productId,
    name: "Repair",
    amount,
    currency: "RSD",
    eur_rate: "117.200000",
    expense_date: date,
    description: null,
    created_at: "",
    updated_at: "",
    ...extra,
  };
}

function product(extra: Partial<ProductWithExpenses> & { id: string }): ProductWithExpenses {
  return {
    name: `Product ${extra.id}`,
    image_path: null,
    category_id: "cat-phones",
    brand: null,
    condition: "good",
    currency: "RSD",
    eur_rate: "117.200000",
    retail_price: null,
    purchase_price: "10000.00",
    expected_price: null,
    sale_price: null,
    sale_currency: null,
    sale_eur_rate: null,
    purchase_date: "2026-11-01",
    listing_date: null,
    sale_date: null,
    purchase_source: null,
    platform_id: null,
    status: "purchased",
    notes: null,
    archived_at: null,
    created_at: "2026-11-01T10:00:00Z",
    updated_at: "2026-11-01T10:00:00Z",
    product_expenses: [],
    ...extra,
  };
}

function sold(id: string, purchase: string, salePrice: string, saleDate: string, extra: Partial<ProductWithExpenses> = {}) {
  return product({ id, purchase_price: purchase, sale_price: salePrice, sale_currency: "RSD", sale_eur_rate: "117.200000", sale_date: saleDate, status: "sold", ...extra });
}

describe("computeProduct", () => {
  it("calculates investment, profit, ROI, margin and discount", () => {
    const p = sold("a", "10000.00", "15000.00", "2026-11-11", {
      retail_price: "30000.00",
      expected_price: "16000.00",
      product_expenses: [expense("a", "500.00", "2026-11-02"), expense("a", "1500.00", "2026-11-03")],
    });
    const m = computeProduct(p, "RSD", TODAY);
    expect(m.purchase).toBe(1_000_000);
    expect(m.expenses).toBe(200_000);
    expect(m.investment).toBe(1_200_000);
    expect(m.profit).toBe(300_000);
    expect(m.roi).toBe(25);
    expect(m.margin).toBe(20);
    expect(m.discount).toBe(50);
    expect(m.expectedProfit).toBe(400_000);
    expect(m.daysToSell).toBe(10);
    expect(m.daysInInventory).toBe(10);
  });

  it("treats negative profit as a loss", () => {
    const m = computeProduct(sold("b", "10000.00", "8000.00", "2026-11-05"), "RSD", TODAY);
    expect(m.profit).toBe(-200_000);
    expect(m.roi).toBe(-20);
  });

  it("handles missing values and zero denominators safely", () => {
    const free = computeProduct(sold("c", "0.00", "0.00", "2026-11-05"), "RSD", TODAY);
    expect(free.roi).toBeNull();
    expect(free.margin).toBeNull();
    expect(free.discount).toBeNull();
    const unsold = computeProduct(product({ id: "d" }), "RSD", TODAY);
    expect(unsold.sale).toBeNull();
    expect(unsold.profit).toBeNull();
    expect(unsold.expectedProfit).toBeNull();
    expect(unsold.daysInInventory).toBe(27);
  });

  it("normalizes mixed currencies using each transaction's stored rate", () => {
    // Bought for €100 at 117, extra 1 000 RSD, sold for €150 at 118.
    const p = product({
      id: "e",
      currency: "EUR",
      eur_rate: "117.000000",
      purchase_price: "100.00",
      status: "sold",
      sale_price: "150.00",
      sale_currency: "EUR",
      sale_eur_rate: "118.000000",
      sale_date: "2026-11-20",
      product_expenses: [expense("e", "1000.00", "2026-11-02")],
    });
    const rsd = computeProduct(p, "RSD", TODAY);
    expect(rsd.purchase).toBe(1_170_000);
    expect(rsd.expenses).toBe(100_000);
    expect(rsd.sale).toBe(1_770_000);
    expect(rsd.profit).toBe(500_000);
    const eur = computeProduct(p, "EUR", TODAY);
    expect(eur.purchase).toBe(10_000);
    expect(eur.expenses).toBe(853); // 1000 RSD / 117.2 = €8.532 → 853 cents
    expect(eur.sale).toBe(15_000);
  });

  it("ignores sale data on a product that is not sold", () => {
    const m = computeProduct(product({ id: "f", status: "reserved", sale_price: "5000.00", sale_date: "2026-11-10" }), "RSD", TODAY);
    expect(m.sold).toBe(false);
    expect(m.profit).toBeNull();
  });
});

describe("aggregates", () => {
  const rows = [
    sold("s1", "10000.00", "15000.00", "2026-11-10", { platform_id: "kp", product_expenses: [expense("s1", "1000.00", "2026-10-30")] }),
    sold("s2", "20000.00", "18000.00", "2026-11-20", { platform_id: "fb", category_id: "cat-audio" }),
    sold("s3", "5000.00", "9000.00", "2026-10-15", { platform_id: "kp", purchase_date: "2026-10-01" }),
    product({ id: "u1", purchase_price: "7000.00", expected_price: "10000.00", purchase_date: "2026-08-01" }),
    product({ id: "u2", purchase_price: "3000.00", purchase_date: "2026-11-25", category_id: "cat-audio" }),
    product({ id: "u3", purchase_price: "9999.00", archived_at: "2026-11-01T00:00:00Z" }),
  ];
  const ms = rows.map((r) => computeProduct(r, "RSD", TODAY));
  const exps = rows.flatMap((r) => r.product_expenses.map((e) => normalizeExpense(e, "RSD")));
  const nov = { from: "2026-11-01", to: "2026-11-30" };

  it("recognizes revenue and profit on the sale date only", () => {
    const s = realizedSummary(ms, nov);
    expect(s.count).toBe(2);
    expect(s.revenue).toBe(3_300_000);
    expect(s.purchaseCost).toBe(3_000_000);
    // The October expense of a November sale is part of that sale's cost, counted once.
    expect(s.expenseCost).toBe(100_000);
    expect(s.profit).toBe(200_000);
    expect(s.roi).toBeCloseTo((200_000 / 3_100_000) * 100, 10);
    expect(s.lossCount).toBe(1);
    expect(realizedSummary(ms, { from: null, to: null }).count).toBe(3);
  });

  it("keeps expected profit out of realized figures and excludes archived items from inventory", () => {
    const inv = inventorySummary(ms);
    expect(inv.count).toBe(2);
    expect(inv.cost).toBe(1_000_000);
    expect(inv.expectedRevenue).toBe(1_000_000);
    expect(inv.expectedProfit).toBe(300_000);
    expect(inv.pricedCount).toBe(1);
    expect(inv.over90).toBe(1);
    expect(inv.over30).toBe(1);
  });

  it("tracks cash flow by each transaction's own date", () => {
    const cf = cashFlow(ms, exps, nov);
    // Purchases in November: s1, s2, u2, u3 (archived still counts as money spent)
    expect(cf.purchases).toBe(1_000_000 + 2_000_000 + 300_000 + 999_900);
    expect(cf.expenses).toBe(0); // the expense happened in October
    expect(cf.inflow).toBe(3_300_000);
    const oct = cashFlow(ms, exps, { from: "2026-10-01", to: "2026-10-31" });
    expect(oct.expenses).toBe(100_000);
    expect(oct.inflow).toBe(900_000);
  });

  it("builds time series buckets", () => {
    const series = timeSeries(ms, exps, "2026-10-01", "2026-11-30", "month");
    expect(series).toHaveLength(2);
    expect(series[0]).toMatchObject({ bucket: "2026-10-01", revenue: 900_000, sales: 1, cashOut: 500_000 + 100_000 });
    expect(series[1]).toMatchObject({ bucket: "2026-11-01", revenue: 3_300_000, profit: 200_000, sales: 2 });
  });

  it("computes category and platform performance", () => {
    const cats: CategoryRow[] = [
      { id: "cat-phones", name: "Phones", color: "#000000", icon: "smartphone", sort_order: 1, archived_at: null, created_at: "", updated_at: "" },
      { id: "cat-audio", name: "Audio", color: "#000000", icon: "headphones", sort_order: 2, archived_at: null, created_at: "", updated_at: "" },
    ];
    const perf = categoryPerformance(ms, cats, nov);
    const phones = perf.find((c) => c.id === "cat-phones")!;
    expect(phones.sold).toBe(1);
    expect(phones.profit).toBe(400_000);
    expect(phones.purchased).toBe(2); // s1, u3
    expect(phones.sellThrough).toBe(50);
    const audio = perf.find((c) => c.id === "cat-audio")!;
    expect(audio.profit).toBe(-200_000);
    expect(sortGroups(perf, "profit")[0]!.id).toBe("cat-phones");

    const plats: PlatformRow[] = [
      { id: "kp", name: "KP", sort_order: 1, archived_at: null, created_at: "", updated_at: "" },
      { id: "fb", name: "FB", sort_order: 2, archived_at: null, created_at: "", updated_at: "" },
    ];
    const pp = platformPerformance(ms, plats, { from: null, to: null });
    expect(pp.find((p) => p.id === "kp")).toMatchObject({ sold: 2, revenue: 2_400_000, profit: 800_000 });
    expect(pp.find((p) => p.id === "kp")!.salesShare).toBeCloseTo(66.666, 2);
  });

  it("ranks products", () => {
    const r = productRankings(ms, { from: null, to: null });
    expect(r.topProfit.map((p) => p.id)).toEqual(["s1", "s3", "s2"]); // s1 and s3 tie at 4 000 RSD; stable order
    expect(r.losses.map((p) => p.id)).toEqual(["s2"]);
    expect(r.topRoi[0]!.id).toBe("s3");
  });

  it("computes period change safely", () => {
    expect(change(150, 100)).toBe(50);
    expect(change(-50, 100)).toBe(-150);
    expect(change(0, 0)).toBe(0);
    expect(change(10, 0)).toBeNull();
  });
});

describe("goals", () => {
  const goals: GoalRow[] = [
    { id: "g1", month: "2026-09-01", profit_target: "50000.00", sales_target: 10, currency: "RSD", created_at: "", updated_at: "" },
    { id: "g2", month: "2026-11-01", profit_target: "100000.00", sales_target: 20, currency: "RSD", created_at: "", updated_at: "" },
  ];
  it("falls back to the most recent earlier goal", () => {
    expect(effectiveGoal(goals, "2026-10-01")?.id).toBe("g1");
    expect(effectiveGoal(goals, "2026-12-01")?.id).toBe("g2");
    expect(effectiveGoal(goals, "2026-01-01")).toBeNull();
  });
  it("calculates progress", () => {
    const ms = [computeProduct(sold("x", "10000.00", "35000.00", "2026-11-03"), "RSD", TODAY)];
    const p = goalProgress(goals[1]!, ms, "RSD");
    expect(p.profitActual).toBe(2_500_000);
    expect(p.profitPct).toBe(25);
    expect(p.salesPct).toBe(5);
  });
});
