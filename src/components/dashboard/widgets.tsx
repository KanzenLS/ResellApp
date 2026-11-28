"use client";

import Link from "next/link";
import { Target } from "lucide-react";
import { Progress } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { GroupedBarChart, Legend, type SeriesDef } from "@/components/charts";
import { Money, Pct, ProductThumb, SectionCard, TextLink } from "@/components/shared";
import { CategoryIcon } from "@/components/category-icon";
import { useFmt, useT } from "@/components/app-context";
import { fmt } from "@/lib/i18n";
import { formatMoney } from "@/lib/money";
import { formatBucket, type Granularity } from "@/lib/dates";
import type { GoalProgress, SeriesPoint } from "@/lib/finance";
import { cn } from "@/lib/utils";

export interface MiniProduct {
  id: string;
  name: string;
  image?: string;
  primary: number | null;
  secondary?: number | null;
  date: string;
  sold: boolean;
  days: number;
}

export function RevenueProfitChart({ series, granularity }: { series: SeriesPoint[]; granularity: Granularity }) {
  const { t } = useT();
  const defs: SeriesDef[] = [
    { key: "revenue", label: t.metrics.revenue, color: "var(--chart-1)" },
    { key: "profit", label: t.metrics.netProfit, color: "var(--chart-3)" },
  ];
  const data = series.map((p) => ({ label: formatBucket(p.bucket, granularity, t.months), revenue: p.revenue, profit: p.profit }));
  const totals = { revenue: series.reduce((a, p) => a + p.revenue, 0), profit: series.reduce((a, p) => a + p.profit, 0) };
  return (
    <SectionCard title={t.dashboard.revenueProfit} action={<Legend series={defs} totals={totals} />} className="lg:col-span-2">
      {series.every((p) => p.sales === 0) ? <p className="py-16 text-center text-sm text-muted-foreground">{t.dashboard.noSales}</p> : <GroupedBarChart data={data} series={defs} />}
    </SectionCard>
  );
}

export function GoalsCard({ progress }: { progress: GoalProgress }) {
  const { t } = useT();
  const f = useFmt();
  const hasGoal = progress.profitTarget !== null || progress.salesTarget !== null;
  return (
    <SectionCard title={t.dashboard.goals} action={<TextLink href="/settings/goals">{t.dashboard.setGoals}</TextLink>}>
      {!hasGoal ? (
        <div className="flex flex-col items-start gap-3">
          <p className="text-sm text-muted-foreground">{t.dashboard.noGoals}</p>
          <Button size="sm" variant="outline" asChild>
            <Link href="/settings/goals">
              <Target />
              {t.dashboard.setGoals}
            </Link>
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {progress.profitTarget !== null && (
            <GoalBar
              label={t.dashboard.profitGoal}
              pct={progress.profitPct}
              text={fmt(t.goals.progress, { a: formatMoney(progress.profitActual, progress.currency, f.lang), b: formatMoney(progress.profitTarget, progress.currency, f.lang) })}
            />
          )}
          {progress.salesTarget !== null && <GoalBar label={t.dashboard.salesGoal} pct={progress.salesPct} text={fmt(t.goals.progress, { a: progress.salesActual, b: progress.salesTarget })} />}
        </div>
      )}
    </SectionCard>
  );
}

function GoalBar({ label, pct, text }: { label: string; pct: number | null; text: string }) {
  const f = useFmt();
  const done = (pct ?? 0) >= 100;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="font-medium">{label}</span>
        <span className={cn("text-xs font-medium tabular", done ? "text-positive" : "text-muted-foreground")}>{f.pct(pct)}</span>
      </div>
      <Progress value={Math.max(0, pct ?? 0)} indicatorClassName={done ? "bg-positive" : undefined} aria-label={label} />
      <span className="text-xs text-muted-foreground tabular">{text}</span>
    </div>
  );
}

export function ProductList({ title, items, empty, href, mode }: { title: string; items: MiniProduct[]; empty: string; href?: string; mode: "sale" | "added" | "waiting" }) {
  const { t } = useT();
  const f = useFmt();
  return (
    <SectionCard title={title} action={href ? <TextLink href={href}>{t.common.viewAll}</TextLink> : undefined} contentClassName="pt-1">
      {items.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="-mx-2 flex flex-col">
          {items.map((p) => (
            <li key={p.id}>
              <Link href={`/inventory/${p.id}`} className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-accent/60">
                <ProductThumb src={p.image} alt={p.name} className="size-10 rounded-lg" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{p.name}</p>
                  <p className="text-xs text-muted-foreground tabular">{mode === "waiting" ? `${p.days} ${t.common.days}` : f.date(p.date)}</p>
                </div>
                <div className="text-right">
                  {mode === "sale" ? (
                    <>
                      <Money cents={p.primary} tone="none" className="block text-sm font-medium" />
                      <Money cents={p.secondary} signed className="text-xs" />
                    </>
                  ) : (
                    <>
                      <Money cents={p.primary} tone="none" className="block text-sm font-medium" />
                      {p.secondary !== null && p.secondary !== undefined && <span className="text-xs italic text-muted-foreground">{t.common.expected} {f.money(p.secondary, { signed: true })}</span>}
                    </>
                  )}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  );
}

export function HighlightCard({
  title,
  name,
  icon,
  color,
  profit,
  roi,
  sub,
  href,
  image,
  empty,
}: {
  title: string;
  name?: string;
  icon?: string;
  color?: string;
  profit?: number;
  roi?: number | null;
  sub?: string;
  href?: string;
  image?: string | null;
  empty: string;
}) {
  const { t } = useT();
  const body = (
    <div className="flex items-center gap-3">
      {image !== undefined ? <ProductThumb src={image} alt={name ?? ""} className="size-11 rounded-xl" /> : icon && color ? <CategoryIcon icon={icon} color={color} size="lg" /> : null}
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{name}</p>
        {sub && <p className="truncate text-xs text-muted-foreground">{sub}</p>}
      </div>
      <div className="text-right">
        <Money cents={profit} signed className="block text-sm font-semibold" />
        <span className="text-xs text-muted-foreground">
          {t.metrics.roi} <Pct value={roi} tone="none" signed={false} />
        </span>
      </div>
    </div>
  );
  return (
    <SectionCard title={title}>
      {!name ? (
        <p className="text-sm text-muted-foreground">{empty}</p>
      ) : href ? (
        <Link href={href} className="-m-2 block rounded-lg p-2 hover:bg-accent/60">
          {body}
        </Link>
      ) : (
        body
      )}
    </SectionCard>
  );
}
