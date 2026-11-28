"use client";

import * as React from "react";
import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from "recharts";
import { useFmt } from "@/components/app-context";
import { cn } from "@/lib/utils";

export interface SeriesDef {
  key: string;
  label: string;
  /** CSS color, e.g. var(--chart-1) */
  color: string;
}

type Row = Record<string, number | string>;

function ChartTooltip({ active, payload, label, series }: TooltipContentProps<number, string> & { series: SeriesDef[] }) {
  const f = useFmt();
  if (!active || !payload?.length) return null;
  return (
    <div className="min-w-40 rounded-lg border bg-popover px-3 py-2 text-xs shadow-md">
      <p className="mb-1.5 font-medium">{label}</p>
      {series.map((s) => {
        const item = payload.find((p) => p.dataKey === s.key);
        if (!item) return null;
        return (
          <div key={s.key} className="flex items-center justify-between gap-4 py-0.5">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <span className="size-2.5 rounded-sm" style={{ backgroundColor: s.color }} />
              {s.label}
            </span>
            <span className="font-medium tabular">{f.money(Number(item.value))}</span>
          </div>
        );
      })}
    </div>
  );
}

export function Legend({ series, totals }: { series: SeriesDef[]; totals?: Record<string, number> }) {
  const f = useFmt();
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
      {series.map((s) => (
        <span key={s.key} className="flex items-center gap-1.5 text-muted-foreground">
          <span className="size-2.5 rounded-sm" style={{ backgroundColor: s.color }} />
          {s.label}
          {totals && <span className="font-medium text-foreground tabular">{f.money(totals[s.key] ?? 0)}</span>}
        </span>
      ))}
    </div>
  );
}

function useCompactAxis() {
  const f = useFmt();
  return (v: number) => {
    const abs = Math.abs(v);
    const units = abs / 100;
    const s = units >= 1_000_000 ? `${(units / 1_000_000).toFixed(1)}M` : units >= 1000 ? `${Math.round(units / 1000)}k` : `${Math.round(units)}`;
    return `${v < 0 ? "−" : ""}${f.base === "EUR" ? "€" : ""}${s}`;
  };
}

/** Grouped vertical bars on a single money axis (no dual axes). */
export function GroupedBarChart({ data, series, xKey = "label", height = 260, className }: { data: Row[]; series: SeriesDef[]; xKey?: string; height?: number; className?: string }) {
  const axis = useCompactAxis();
  const hasNegative = data.some((d) => series.some((s) => Number(d[s.key]) < 0));
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);
  return (
    <div className={cn("w-full", className)} style={{ height }} role="img" aria-label={series.map((s) => s.label).join(", ")}>
      {mounted && (
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barGap={2} barCategoryGap="22%">
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey={xKey} tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} minTickGap={12} interval="preserveStartEnd" />
            <YAxis tickFormatter={axis} tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} width={52} />
            {hasNegative && <ReferenceLine y={0} stroke="var(--muted-foreground)" strokeOpacity={0.5} />}
            <Tooltip cursor={{ fill: "var(--accent)", opacity: 0.6 }} content={(props) => <ChartTooltip {...(props as TooltipContentProps<number, string>)} series={series} />} />
            {series.map((s) => (
              <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color} maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}

/** Horizontal ranked bars, one series; names are direct labels. */
export function RankedBars({ items, color = "var(--chart-1)", valueLabel }: { items: { id: string; name: string; value: number; swatch?: string; sub?: string }[]; color?: string; valueLabel?: (v: number) => React.ReactNode }) {
  const f = useFmt();
  const max = Math.max(1, ...items.map((i) => Math.abs(i.value)));
  return (
    <ul className="flex flex-col gap-3">
      {items.map((i) => (
        <li key={i.id} className="group flex flex-col gap-1" title={`${i.name}: ${f.money(i.value)}`}>
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="flex min-w-0 items-center gap-2">
              {i.swatch && <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: i.swatch }} />}
              <span className="truncate">{i.name}</span>
              {i.sub && <span className="shrink-0 text-xs text-muted-foreground">{i.sub}</span>}
            </span>
            <span className={cn("shrink-0 font-medium tabular", i.value < 0 && "text-negative")}>{valueLabel ? valueLabel(i.value) : f.money(i.value)}</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full transition-[width] group-hover:opacity-80" style={{ width: `${(Math.abs(i.value) / max) * 100}%`, backgroundColor: i.value < 0 ? "var(--negative)" : color }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
