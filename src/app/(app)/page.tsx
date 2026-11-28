import Link from "next/link";
import { pageTitle } from "@/lib/i18n/server";
import { Suspense } from "react";
import { Banknote, Boxes, CirclePlus, Coins, Package, PackageCheck, Percent, PiggyBank, Receipt, ShoppingBag, Sparkles, TrendingUp, Wallet, Wrench } from "lucide-react";
import { getGoals, loadDataset, signedImageMap } from "@/lib/data";
import { getDict } from "@/lib/i18n";
import { autoGranularity, endOfMonth, parseRangeParams, previousRange, startOfMonth } from "@/lib/dates";
import {
  bestBy,
  cashFlow,
  categoryPerformance,
  change,
  computeProduct,
  earliestDate,
  effectiveGoal,
  goalProgress,
  inventorySummary,
  isInInventory,
  platformPerformance,
  realizedSummary,
  soldInRange,
  timeSeries,
} from "@/lib/finance";
import { Button } from "@/components/ui/button";
import { EmptyState, KpiCard, Money, PageHeader, Pct, SectionCard, StatRow } from "@/components/shared";
import { RangePicker } from "@/components/range-picker";
import { GoalsCard, HighlightCard, ProductList, RevenueProfitChart, type MiniProduct } from "@/components/dashboard/widgets";

export const generateMetadata = () => pageTitle((t) => t.nav.dashboard);

type SP = Promise<{ range?: string; from?: string; to?: string }>;

export default async function DashboardPage({ searchParams }: { searchParams: SP }) {
  const [ds, goals, sp] = await Promise.all([loadDataset(), getGoals(), searchParams]);
  const t = getDict(ds.settings.language);
  const range = parseRangeParams(sp, ds.today, "this_month");
  const { products, expenses, today } = ds;

  if (products.length === 0) {
    return (
      <>
        <PageHeader title={t.dashboard.title} subtitle={t.dashboard.subtitle} />
        <EmptyState
          icon={<Sparkles />}
          title={t.dashboard.emptyTitle}
          text={t.dashboard.emptyText}
          action={
            <Button asChild size="lg">
              <Link href="/add">
                <CirclePlus />
                {t.nav.add}
              </Link>
            </Button>
          }
        />
      </>
    );
  }

  const realized = realizedSummary(products, range);
  const prev = previousRange(range);
  const prevRealized = prev ? realizedSummary(products, prev) : null;
  const inv = inventorySummary(products);
  const flow = cashFlow(products, expenses, range);

  const from = range.from ?? earliestDate(products, expenses, today);
  const to = range.to ?? today;
  const granularity = autoGranularity(from, to);
  const series = timeSeries(products, expenses, from, to, granularity);

  const sold = soldInRange(products, range);
  const recentSales = [...sold].sort((a, b) => ((a.saleDate ?? "") < (b.saleDate ?? "") ? 1 : -1)).slice(0, 5);
  const recentlyAdded = [...products].filter((p) => !p.archived).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)).slice(0, 5);
  const waiting = products.filter(isInInventory).sort((a, b) => b.daysInInventory - a.daysInInventory).slice(0, 5);
  const bestCat = bestBy(categoryPerformance(products, ds.categories, range).filter((c) => c.sold > 0), (c) => c.profit);
  const bestPlat = bestBy(platformPerformance(products, ds.platforms, range).filter((p) => p.sold > 0), (p) => p.profit);
  const topProduct = bestBy(sold, (p) => p.profit);

  // Monthly goal: always the current month, independent of the selected range.
  const month = startOfMonth(today);
  const goal = effectiveGoal(goals, month);
  const goalCurrency = goal?.currency ?? ds.settings.base_currency;
  const monthSold = ds.rows
    .filter((r) => r.status === "sold" && r.sale_date && r.sale_date >= month && r.sale_date <= endOfMonth(today))
    .map((r) => computeProduct(r, goalCurrency, today));
  const progress = goalProgress(goal, monthSold, goalCurrency);

  const images = await signedImageMap([...recentSales, ...recentlyAdded, ...waiting, ...(topProduct ? [topProduct] : [])].map((p) => p.imagePath));
  const img = (path: string | null) => (path ? images[path] : undefined);
  const mini = (p: (typeof products)[number], mode: "sale" | "added" | "waiting"): MiniProduct => ({
    id: p.id,
    name: p.name,
    image: img(p.imagePath),
    primary: mode === "sale" ? p.sale : mode === "added" ? p.investment : p.investment,
    secondary: mode === "sale" ? p.profit : p.expectedProfit,
    date: mode === "sale" ? (p.saleDate ?? "") : p.purchaseDate,
    sold: p.sold,
    days: p.daysInInventory,
  });
  const cat = bestCat ? ds.categories.find((c) => c.id === bestCat.id) : undefined;
  const ch = (cur: number, key: "revenue" | "profit" | "count" | "purchaseCost" | "expenseCost") => (prevRealized ? change(cur, prevRealized[key]) : undefined);

  return (
    <>
      <PageHeader
        title={t.dashboard.title}
        subtitle={t.dashboard.subtitle}
        actions={
          <Suspense>
            <RangePicker range={range} />
          </Suspense>
        }
      />

      <div className="flex flex-col gap-4 sm:gap-5">
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label={t.common.realized}>
          <KpiCard label={t.metrics.revenue} icon={<Banknote />} value={<Money cents={realized.revenue} tone="none" />} change={ch(realized.revenue, "revenue")} />
          <KpiCard
            label={t.metrics.realizedProfit}
            icon={<TrendingUp />}
            value={<Money cents={realized.profit} signed />}
            change={ch(realized.profit, "profit")}
            sub={realized.lossCount > 0 ? <span className="text-negative">{realized.lossCount}× {t.common.loss.toLowerCase()}</span> : undefined}
          />
          <KpiCard label={t.metrics.productsSold} icon={<PackageCheck />} value={realized.count} change={ch(realized.count, "count")} />
          <KpiCard label={t.metrics.avgRoi} icon={<Percent />} hint={t.metrics.avgRoiHint} value={<Pct value={realized.roi} />} sub={<>{t.metrics.margin} <Pct value={realized.margin} tone="none" signed={false} /></>} />
          <KpiCard label={t.metrics.purchaseCosts} icon={<ShoppingBag />} value={<Money cents={realized.purchaseCost} tone="none" />} />
          <KpiCard label={t.metrics.additionalExpenses} icon={<Wrench />} value={<Money cents={realized.expenseCost} tone="none" />} />
          <KpiCard label={t.metrics.avgProfit} icon={<Coins />} value={<Money cents={realized.avgProfit} signed />} />
          <KpiCard label={t.metrics.avgTimeToSell} icon={<Receipt />} value={realized.avgDaysToSell === null ? "—" : `${Math.round(realized.avgDaysToSell)} ${t.common.days}`} />
        </section>

        <div className="grid gap-4 sm:gap-5 lg:grid-cols-3">
          <RevenueProfitChart series={series} granularity={granularity} />
          <GoalsCard progress={progress} />
        </div>

        <section aria-label={t.nav.inventory}>
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <h2 className="text-sm font-semibold">{t.nav.inventory}</h2>
            <p className="text-xs text-muted-foreground">{t.dashboard.inventoryNote}</p>
          </div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <KpiCard label={t.metrics.activeInventory} icon={<Boxes />} value={inv.count} />
            <KpiCard label={t.metrics.capitalInvested} icon={<Wallet />} value={<Money cents={inv.cost} tone="none" />} />
            <KpiCard label={t.metrics.expectedRevenue} icon={<Package />} hint={t.metrics.expectedHint} value={<Money cents={inv.expectedRevenue} tone="none" className="opacity-80" />} sub={`${inv.pricedCount}/${inv.count}`} />
            <KpiCard label={t.metrics.expectedProfit} icon={<PiggyBank />} hint={t.metrics.expectedHint} value={<Money cents={inv.expectedProfit} signed className="opacity-80" />} sub={<span className="italic">{t.common.expected}</span>} />
          </div>
        </section>

        <div className="grid gap-4 sm:gap-5 md:grid-cols-3">
          <HighlightCard title={t.dashboard.bestCategory} name={bestCat?.name} icon={cat?.icon} color={cat?.color} profit={bestCat?.profit} roi={bestCat?.roi} sub={bestCat ? `${bestCat.sold} × ${t.metrics.sold.toLowerCase()}` : undefined} href={bestCat ? `/inventory?category=${bestCat.id}` : undefined} empty={t.dashboard.noSales} />
          <HighlightCard title={t.dashboard.bestPlatform} name={bestPlat?.name} profit={bestPlat?.profit} roi={bestPlat?.roi} sub={bestPlat ? `${bestPlat.sold} × ${t.metrics.sold.toLowerCase()}` : undefined} href={bestPlat ? `/inventory?platform=${bestPlat.id}&scope=sold` : undefined} empty={t.dashboard.noSales} />
          <HighlightCard title={t.dashboard.mostProfitable} name={topProduct?.name} image={topProduct ? (img(topProduct.imagePath) ?? null) : undefined} profit={topProduct?.profit ?? undefined} roi={topProduct?.roi} href={topProduct ? `/inventory/${topProduct.id}` : undefined} empty={t.dashboard.noSales} />
        </div>

        <div className="grid gap-4 sm:gap-5 lg:grid-cols-3">
          <ProductList title={t.dashboard.recentSales} items={recentSales.map((p) => mini(p, "sale"))} empty={t.dashboard.noSales} href="/inventory?scope=sold" mode="sale" />
          <ProductList title={t.dashboard.recentlyAdded} items={recentlyAdded.map((p) => mini(p, "added"))} empty={t.dashboard.noProducts} href="/inventory" mode="added" />
          <ProductList title={t.dashboard.waiting} items={waiting.map((p) => mini(p, "waiting"))} empty={t.dashboard.nothingWaiting} href="/inventory?scope=active&sort=age" mode="waiting" />
        </div>

        <SectionCard title={t.dashboard.cashFlow} description={t.dashboard.cashFlowHint}>
          <div className="grid gap-x-8 sm:grid-cols-2">
            <div className="divide-y">
              <StatRow label={t.dashboard.purchasesOut} value={<Money cents={-flow.purchases} />} />
              <StatRow label={t.dashboard.expensesOut} value={<Money cents={-flow.expenses} />} />
              <StatRow label={t.dashboard.moneyOut} value={<Money cents={-flow.outflow} />} />
            </div>
            <div className="divide-y">
              <StatRow label={t.dashboard.moneyIn} value={<Money cents={flow.inflow} />} />
              <StatRow label={<span className="font-medium text-foreground">{t.dashboard.netCash}</span>} value={<Money cents={flow.net} signed className="font-semibold" />} />
            </div>
          </div>
        </SectionCard>
      </div>
    </>
  );
}
