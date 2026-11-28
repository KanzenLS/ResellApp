"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { NativeSelect } from "@/components/ui/input";
import { GroupedBarChart, Legend, RankedBars, type SeriesDef } from "@/components/charts";
import { ChangeBadge, HintIcon, KpiCard, Money, Pct, ProductThumb, SectionCard } from "@/components/shared";
import { CategoryIcon } from "@/components/category-icon";
import { useApp, useFmt, useT } from "@/components/app-context";
import { formatBucket, GRANULARITIES, type Granularity } from "@/lib/dates";
import { change, sortGroups, type GroupPerformance, type GroupSort, type InventorySummary, type ProductMetrics, type ProductRankings, type RealizedSummary, type SeriesPoint, type CashFlow } from "@/lib/finance";
import { cn } from "@/lib/utils";

export interface AnalyticsData {
  granularity: Granularity;
  series: SeriesPoint[];
  current: RealizedSummary;
  previous: RealizedSummary | null;
  flow: CashFlow;
  prevFlow: CashFlow | null;
  categories: GroupPerformance[];
  platforms: GroupPerformance[];
  inventory: InventorySummary;
  oldest: ProductMetrics[];
  rankings: ProductRankings;
  images: Record<string, string>;
}

const TABS = ["financial", "categories", "platforms", "inventory", "products"] as const;

export function AnalyticsView({ data }: { data: AnalyticsData }) {
  const { t } = useT();
  const [tab, setTab] = React.useState<(typeof TABS)[number]>("financial");
  React.useEffect(() => {
    const h = window.location.hash.slice(1) as (typeof TABS)[number];
    if (TABS.includes(h)) setTab(h);
  }, []);
  return (
    <Tabs
      value={tab}
      onValueChange={(v) => {
        setTab(v as (typeof TABS)[number]);
        window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}#${v}`);
      }}
    >
      <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <TabsList>
          {TABS.map((k) => (
            <TabsTrigger key={k} value={k}>
              {t.analytics[k]}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      <TabsContent value="financial">
        <Financial data={data} />
      </TabsContent>
      <TabsContent value="categories">
        <GroupTable groups={data.categories} kind="category" />
      </TabsContent>
      <TabsContent value="platforms">
        <GroupTable groups={data.platforms} kind="platform" />
      </TabsContent>
      <TabsContent value="inventory">
        <Inventory data={data} />
      </TabsContent>
      <TabsContent value="products">
        <Products data={data} />
      </TabsContent>
    </Tabs>
  );
}

function GranularityPicker({ value }: { value: Granularity }) {
  const { t } = useT();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return (
    <NativeSelect
      aria-label={t.analytics.groupBy}
      value={value}
      className="w-32"
      onChange={(e) => {
        const sp = new URLSearchParams(params.toString());
        sp.set("g", e.target.value);
        router.push(`${pathname}?${sp.toString()}${window.location.hash}`, { scroll: false });
      }}
    >
      {GRANULARITIES.map((g) => (
        <option key={g} value={g}>
          {t.granularity[g]}
        </option>
      ))}
    </NativeSelect>
  );
}

function Financial({ data }: { data: AnalyticsData }) {
  const { t } = useT();
  const f = useFmt();
  const { current: c, previous: p } = data;
  const defs: SeriesDef[] = [
    { key: "revenue", label: t.metrics.revenue, color: "var(--chart-1)" },
    { key: "cost", label: t.metrics.totalCosts, color: "var(--chart-2)" },
    { key: "profit", label: t.metrics.netProfit, color: "var(--chart-3)" },
  ];
  const flowDefs: SeriesDef[] = [
    { key: "cashIn", label: t.dashboard.moneyIn, color: "var(--chart-1)" },
    { key: "cashOut", label: t.dashboard.moneyOut, color: "var(--chart-2)" },
  ];
  const rows = data.series.map((s) => ({ ...s, label: formatBucket(s.bucket, data.granularity, t.months) }));
  const compare: { label: string; cur: number; prev: number | undefined; money: boolean; invert?: boolean }[] = [
    { label: t.metrics.revenue, cur: c.revenue, prev: p?.revenue, money: true },
    { label: t.metrics.totalCosts, cur: c.cost, prev: p?.cost, money: true, invert: true },
    { label: t.metrics.netProfit, cur: c.profit, prev: p?.profit, money: true },
    { label: t.metrics.productsSold, cur: c.count, prev: p?.count, money: false },
    { label: t.dashboard.moneyOut, cur: data.flow.outflow, prev: data.prevFlow?.outflow, money: true, invert: true },
    { label: t.dashboard.netCash, cur: data.flow.net, prev: data.prevFlow?.net, money: true },
  ];

  return (
    <div className="flex flex-col gap-4 sm:gap-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label={t.metrics.revenue} value={<Money cents={c.revenue} tone="none" />} change={p ? change(c.revenue, p.revenue) : undefined} />
        <KpiCard label={t.metrics.totalCosts} value={<Money cents={c.cost} tone="none" />} sub={`${t.metrics.purchased} ${f.money(c.purchaseCost)} · ${t.metrics.expenses.toLowerCase()} ${f.money(c.expenseCost)}`} />
        <KpiCard label={t.metrics.netProfit} value={<Money cents={c.profit} signed />} change={p ? change(c.profit, p.profit) : undefined} />
        <KpiCard label={t.metrics.roi} hint={t.metrics.avgRoiHint} value={<Pct value={c.roi} />} sub={<>{t.metrics.margin} <Pct value={c.margin} tone="none" signed={false} /></>} />
      </div>

      <SectionCard title={t.analytics.performance} action={<GranularityPicker value={data.granularity} />}>
        <div className="mb-3">
          <Legend series={defs} />
        </div>
        <GroupedBarChart data={rows} series={defs} height={280} />
        <div className="-mx-4 mt-5 overflow-x-auto sm:-mx-5">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-y text-xs text-muted-foreground">
                <th className="px-4 py-2 text-left font-medium sm:px-5">{t.analytics.period}</th>
                <th className="px-3 py-2 text-right font-medium">{t.metrics.sales}</th>
                <th className="px-3 py-2 text-right font-medium">{t.metrics.revenue}</th>
                <th className="px-3 py-2 text-right font-medium">{t.metrics.totalCosts}</th>
                <th className="px-3 py-2 text-right font-medium">{t.metrics.netProfit}</th>
                <th className="px-4 py-2 text-right font-medium sm:px-5">{t.analytics.change}</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {[...rows].reverse().map((r, i, arr) => {
                const prevRow = arr[i + 1];
                return (
                  <tr key={r.bucket} className="tabular">
                    <td className="px-4 py-2 sm:px-5">{r.label}</td>
                    <td className="px-3 py-2 text-right">{r.sales}</td>
                    <td className="px-3 py-2 text-right">{f.money(r.revenue)}</td>
                    <td className="px-3 py-2 text-right">{f.money(r.cost)}</td>
                    <td className="px-3 py-2 text-right">
                      <Money cents={r.profit} signed />
                    </td>
                    <td className="px-4 py-2 text-right text-xs sm:px-5">{prevRow ? <ChangeBadge value={change(r.profit, prevRow.profit)} /> : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </SectionCard>

      <div className="grid gap-4 sm:gap-5 lg:grid-cols-2">
        <SectionCard title={t.analytics.comparison} description={p ? t.ranges.previousPeriod : t.analytics.noComparison}>
          {p && (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-muted-foreground">
                  <th className="py-1.5 text-left font-medium" />
                  <th className="py-1.5 text-right font-medium">{t.analytics.current}</th>
                  <th className="py-1.5 text-right font-medium">{t.analytics.previous}</th>
                  <th className="py-1.5 text-right font-medium">{t.analytics.change}</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {compare.map((r) => (
                  <tr key={r.label} className="tabular">
                    <td className="py-2 text-muted-foreground">{r.label}</td>
                    <td className="py-2 text-right font-medium">{r.money ? f.money(r.cur) : r.cur}</td>
                    <td className="py-2 text-right text-muted-foreground">{r.prev === undefined ? "—" : r.money ? f.money(r.prev) : r.prev}</td>
                    <td className="py-2 text-right text-xs">{r.prev === undefined ? "—" : <ChangeBadge value={change(r.cur, r.prev)} invert={r.invert} />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </SectionCard>
        <SectionCard title={t.dashboard.cashFlow} description={t.dashboard.cashFlowHint}>
          <div className="mb-3">
            <Legend series={flowDefs} totals={{ cashIn: data.flow.inflow, cashOut: data.flow.outflow }} />
          </div>
          <GroupedBarChart data={rows} series={flowDefs} height={220} />
        </SectionCard>
      </div>
    </div>
  );
}

function GroupTable({ groups, kind }: { groups: GroupPerformance[]; kind: "category" | "platform" }) {
  const { t } = useT();
  const f = useFmt();
  const app = useApp();
  const [sort, setSort] = React.useState<GroupSort>("profit");
  const sorted = sortGroups(groups, sort);
  const chartItems = sortGroups(groups.filter((g) => g.sold > 0), "profit").map((g) => ({ id: g.id, name: g.name, value: g.profit, swatch: g.color, sub: `${g.sold}×` }));
  return (
    <div className="flex flex-col gap-4 sm:gap-5">
      <div className="grid gap-4 sm:gap-5 lg:grid-cols-[1fr_2fr]">
        <SectionCard title={`${t.metrics.realizedProfit}`}>
          {chartItems.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">{t.dashboard.noSales}</p> : <RankedBars items={chartItems} />}
        </SectionCard>
        <SectionCard
          title={kind === "category" ? t.analytics.categories : t.analytics.platforms}
          action={
            <NativeSelect aria-label={t.analytics.rankBy} value={sort} onChange={(e) => setSort(e.target.value as GroupSort)} className="w-40">
              <option value="profit">{t.analytics.rankProfit}</option>
              <option value="volume">{t.analytics.rankVolume}</option>
              <option value="roi">{t.analytics.rankRoi}</option>
              <option value="speed">{t.analytics.rankSpeed}</option>
            </NativeSelect>
          }
          contentClassName="px-0 sm:px-0 pb-2"
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="border-y text-xs text-muted-foreground">
                  <th className="px-4 py-2 text-left font-medium sm:px-5">{t.common.name}</th>
                  {kind === "category" && <th className="px-2 py-2 text-right font-medium">{t.metrics.purchased}</th>}
                  <th className="px-2 py-2 text-right font-medium">{t.metrics.sold}</th>
                  <th className="px-2 py-2 text-right font-medium">{t.metrics.revenue}</th>
                  {kind === "category" && <th className="px-2 py-2 text-right font-medium">{t.metrics.cost}</th>}
                  <th className="px-2 py-2 text-right font-medium">{t.common.profit}</th>
                  <th className="px-2 py-2 text-right font-medium">{t.metrics.avgProfit}</th>
                  <th className="px-2 py-2 text-right font-medium">{t.metrics.roi}</th>
                  <th className="px-2 py-2 text-right font-medium">{t.metrics.avgTimeToSell}</th>
                  <th className="px-4 py-2 text-right font-medium sm:px-5">
                    <span className="inline-flex items-center gap-1">
                      {kind === "category" ? t.metrics.sellThrough : t.metrics.salesShare}
                      {kind === "category" && <HintIcon text={t.metrics.sellThroughHint} />}
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {sorted.map((g) => {
                  const cat = kind === "category" ? app.categories.find((c) => c.id === g.id) : undefined;
                  return (
                    <tr key={g.id} className={cn("tabular", g.archived && "text-muted-foreground")}>
                      <td className="px-4 py-2.5 sm:px-5">
                        <Link href={kind === "category" ? `/inventory?category=${g.id}` : `/inventory?platform=${g.id}`} className="inline-flex items-center gap-2 font-medium hover:underline">
                          {cat && <CategoryIcon icon={cat.icon} color={cat.color} size="sm" />}
                          {g.name}
                          {g.archived && <span className="text-xs font-normal">({t.common.archived})</span>}
                        </Link>
                      </td>
                      {kind === "category" && <td className="px-2 py-2.5 text-right">{g.purchased}</td>}
                      <td className="px-2 py-2.5 text-right">{g.sold}</td>
                      <td className="px-2 py-2.5 text-right">{f.money(g.revenue)}</td>
                      {kind === "category" && <td className="px-2 py-2.5 text-right">{f.money(g.cost)}</td>}
                      <td className="px-2 py-2.5 text-right font-medium">
                        <Money cents={g.profit} signed />
                      </td>
                      <td className="px-2 py-2.5 text-right">
                        <Money cents={g.avgProfit} signed />
                      </td>
                      <td className="px-2 py-2.5 text-right">
                        <Pct value={g.roi} />
                      </td>
                      <td className="px-2 py-2.5 text-right">{g.avgDaysToSell === null ? "—" : `${Math.round(g.avgDaysToSell)} ${t.common.daysShort}`}</td>
                      <td className="px-4 py-2.5 text-right sm:px-5">{f.pct(kind === "category" ? g.sellThrough : g.salesShare)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </SectionCard>
      </div>
    </div>
  );
}

function Inventory({ data }: { data: AnalyticsData }) {
  const { t } = useT();
  const f = useFmt();
  const app = useApp();
  const inv = data.inventory;
  const capital = inv.byCategory.map((b) => {
    const c = app.categories.find((x) => x.id === b.categoryId);
    return { id: b.categoryId, name: c?.name ?? "—", value: b.cost, swatch: c?.color, sub: `${b.count}×` };
  });
  return (
    <div className="flex flex-col gap-4 sm:gap-5">
      <p className="text-xs text-muted-foreground">{t.dashboard.inventoryNote}</p>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label={t.analytics.unsoldCost} value={<Money cents={inv.cost} tone="none" />} sub={`${inv.count} ${t.common.products}`} />
        <KpiCard label={t.analytics.expectedValue} hint={t.metrics.expectedHint} value={<Money cents={inv.expectedRevenue} tone="none" className="opacity-80" />} sub={`${inv.pricedCount}/${inv.count}`} />
        <KpiCard label={t.metrics.expectedProfit} hint={t.metrics.expectedHint} value={<Money cents={inv.expectedProfit} signed className="opacity-80" />} sub={<span className="italic">{t.common.expected}</span>} />
        <KpiCard label={t.analytics.avgAge} value={inv.avgAge === null ? "—" : `${Math.round(inv.avgAge)} ${t.common.days}`} />
      </div>
      <div className="grid gap-4 sm:gap-5 lg:grid-cols-2">
        <SectionCard title={t.analytics.capitalByCategory}>{capital.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">{t.dashboard.nothingWaiting}</p> : <RankedBars items={capital} />}</SectionCard>
        <SectionCard title={t.analytics.ageing}>
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: t.analytics.over30, v: inv.over30 },
              { label: t.analytics.over60, v: inv.over60 },
              { label: t.analytics.over90, v: inv.over90 },
            ].map((x, i) => (
              <div key={x.label} className={cn("rounded-xl border p-3", i === 2 && x.v > 0 && "border-negative/40 bg-negative-soft/40")}>
                <p className="text-2xl font-semibold tabular">{x.v}</p>
                <p className="mt-1 text-xs text-muted-foreground">{x.label}</p>
              </div>
            ))}
          </div>
          <h3 className="mb-1 mt-5 text-xs font-medium text-muted-foreground">{t.analytics.oldestUnsold}</h3>
          <ProductRows items={data.oldest} images={data.images} metric={(p) => <span className="text-sm font-medium tabular">{p.daysInInventory} {t.common.days}</span>} sub={(p) => f.money(p.investment)} />
        </SectionCard>
      </div>
    </div>
  );
}

function ProductRows({ items, images, metric, sub, empty }: { items: ProductMetrics[]; images: Record<string, string>; metric: (p: ProductMetrics) => React.ReactNode; sub?: (p: ProductMetrics) => React.ReactNode; empty?: string }) {
  const { t } = useT();
  if (items.length === 0) return <p className="py-6 text-center text-sm text-muted-foreground">{empty ?? t.common.noData}</p>;
  return (
    <ol className="-mx-2 flex flex-col">
      {items.map((p, i) => (
        <li key={p.id}>
          <Link href={`/inventory/${p.id}`} className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-accent/60">
            <span className="w-5 text-right text-xs text-muted-foreground tabular">{i + 1}</span>
            <ProductThumb src={p.imagePath ? images[p.imagePath] : undefined} alt={p.name} className="size-9 rounded-lg" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{p.name}</p>
              {sub && <p className="truncate text-xs text-muted-foreground tabular">{sub(p)}</p>}
            </div>
            {metric(p)}
          </Link>
        </li>
      ))}
    </ol>
  );
}

function Products({ data }: { data: AnalyticsData }) {
  const { t } = useT();
  const f = useFmt();
  const r = data.rankings;
  const profit = (p: ProductMetrics) => <Money cents={p.profit} signed className="text-sm font-semibold" />;
  const saleSub = (p: ProductMetrics) => `${f.money(p.sale)} · ${f.date(p.saleDate)}`;
  return (
    <div className="grid gap-4 sm:gap-5 lg:grid-cols-2">
      <SectionCard title={t.analytics.topProfit}>
        <ProductRows items={r.topProfit} images={data.images} metric={profit} sub={saleSub} empty={t.dashboard.noSales} />
      </SectionCard>
      <SectionCard title={t.analytics.leastProfit}>
        <ProductRows items={r.leastProfit} images={data.images} metric={profit} sub={saleSub} empty={t.dashboard.noSales} />
      </SectionCard>
      <SectionCard title={t.analytics.losses}>
        <ProductRows items={r.losses} images={data.images} metric={profit} sub={saleSub} empty={t.analytics.noLosses} />
      </SectionCard>
      <SectionCard title={t.analytics.topRoi}>
        <ProductRows items={r.topRoi} images={data.images} metric={(p) => <Pct value={p.roi} className="text-sm font-semibold" />} sub={(p) => f.money(p.profit, { signed: true })} empty={t.dashboard.noSales} />
      </SectionCard>
      <SectionCard title={t.analytics.fastest} className="lg:col-span-2">
        <ProductRows items={r.fastest} images={data.images} metric={(p) => <span className="text-sm font-semibold tabular">{p.daysToSell} {t.common.days}</span>} sub={(p) => f.money(p.profit, { signed: true })} empty={t.dashboard.noSales} />
      </SectionCard>
    </div>
  );
}
