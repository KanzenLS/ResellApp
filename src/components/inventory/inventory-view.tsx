"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Boxes, CirclePlus, LayoutGrid, List, Search, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge, Switch, Label } from "@/components/ui/misc";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/form";
import { CategoryIcon } from "@/components/category-icon";
import { EmptyState, LossBadge, Money, Pct, ProductThumb, StatusBadge } from "@/components/shared";
import { useApp, useFmt, useT } from "@/components/app-context";
import { fmt } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { CONDITIONS, STATUSES, type Condition, type Status } from "@/lib/types";
import type { ProductMetrics } from "@/lib/finance";

const SORTS = ["newest", "oldest", "profit_high", "profit_low", "investment", "roi", "age"] as const;
type Sort = (typeof SORTS)[number];
type Profitability = "" | "profitable" | "loss" | "break_even" | "unsold";
type Scope = "active" | "sold" | "all";

interface Filters {
  q: string;
  scope: Scope;
  category: string;
  platform: string;
  status: "" | Status;
  condition: "" | Condition;
  purchaseFrom: string;
  purchaseTo: string;
  saleFrom: string;
  saleTo: string;
  profitability: Profitability;
  archived: boolean;
  sort: Sort;
}

const EMPTY: Filters = { q: "", scope: "all", category: "", platform: "", status: "", condition: "", purchaseFrom: "", purchaseTo: "", saleFrom: "", saleTo: "", profitability: "", archived: false, sort: "newest" };

function readFilters(sp: URLSearchParams): Filters {
  const get = (k: string) => sp.get(k) ?? "";
  const sort = get("sort") as Sort;
  const scope = get("scope") as Scope;
  return {
    ...EMPTY,
    q: get("q"),
    scope: ["active", "sold", "all"].includes(scope) ? scope : "all",
    category: get("category"),
    platform: get("platform"),
    status: (STATUSES as readonly string[]).includes(get("status")) ? (get("status") as Status) : "",
    condition: (CONDITIONS as readonly string[]).includes(get("condition")) ? (get("condition") as Condition) : "",
    purchaseFrom: get("pf"),
    purchaseTo: get("pt"),
    saleFrom: get("sf"),
    saleTo: get("st"),
    profitability: (["profitable", "loss", "break_even", "unsold"].includes(get("profit")) ? get("profit") : "") as Profitability,
    archived: get("archived") === "1",
    sort: SORTS.includes(sort) ? sort : "newest",
  };
}

function writeFilters(f: Filters): string {
  const sp = new URLSearchParams();
  const set = (k: string, v: string) => v && sp.set(k, v);
  set("q", f.q);
  if (f.scope !== "all") set("scope", f.scope);
  set("category", f.category);
  set("platform", f.platform);
  set("status", f.status);
  set("condition", f.condition);
  set("pf", f.purchaseFrom);
  set("pt", f.purchaseTo);
  set("sf", f.saleFrom);
  set("st", f.saleTo);
  set("profit", f.profitability);
  if (f.archived) set("archived", "1");
  if (f.sort !== "newest") set("sort", f.sort);
  const s = sp.toString();
  return s ? `?${s}` : "";
}

function applyFilters(items: ProductMetrics[], f: Filters): ProductMetrics[] {
  const q = f.q.trim().toLowerCase();
  const out = items.filter((p) => {
    if (!f.archived && p.archived) return false;
    if (f.scope === "active" && p.sold) return false;
    if (f.scope === "sold" && !p.sold) return false;
    if (q && ![p.name, p.brand, p.notes, p.purchaseSource].some((s) => s?.toLowerCase().includes(q))) return false;
    if (f.category && p.categoryId !== f.category) return false;
    if (f.platform && p.platformId !== f.platform) return false;
    if (f.status && p.status !== f.status) return false;
    if (f.condition && p.condition !== f.condition) return false;
    if (f.purchaseFrom && p.purchaseDate < f.purchaseFrom) return false;
    if (f.purchaseTo && p.purchaseDate > f.purchaseTo) return false;
    if ((f.saleFrom || f.saleTo) && !p.saleDate) return false;
    if (f.saleFrom && p.saleDate && p.saleDate < f.saleFrom) return false;
    if (f.saleTo && p.saleDate && p.saleDate > f.saleTo) return false;
    switch (f.profitability) {
      case "profitable":
        return p.profit !== null && p.profit > 0;
      case "loss":
        return p.profit !== null && p.profit < 0;
      case "break_even":
        return p.profit === 0;
      case "unsold":
        return !p.sold;
      default:
        return true;
    }
  });
  const profitOf = (p: ProductMetrics) => p.profit ?? p.expectedProfit;
  const cmpNullLast = (a: number | null, b: number | null) => (a === null ? (b === null ? 0 : 1) : b === null ? -1 : b - a);
  switch (f.sort) {
    case "newest":
      return out.sort((a, b) => (a.purchaseDate === b.purchaseDate ? (a.createdAt < b.createdAt ? 1 : -1) : a.purchaseDate < b.purchaseDate ? 1 : -1));
    case "oldest":
      return out.sort((a, b) => (a.purchaseDate === b.purchaseDate ? (a.createdAt > b.createdAt ? 1 : -1) : a.purchaseDate > b.purchaseDate ? 1 : -1));
    case "profit_high":
      return out.sort((a, b) => cmpNullLast(profitOf(a), profitOf(b)));
    case "profit_low":
      return out.sort((a, b) => {
        const x = profitOf(a);
        const y = profitOf(b);
        if (x === null) return y === null ? 0 : 1;
        if (y === null) return -1;
        return x - y;
      });
    case "investment":
      return out.sort((a, b) => b.investment - a.investment);
    case "roi":
      return out.sort((a, b) => cmpNullLast(a.roi ?? a.expectedRoi, b.roi ?? b.expectedRoi));
    case "age":
      return out.sort((a, b) => b.daysInInventory - a.daysInInventory);
  }
}

const VIEW_KEY = "resell-inventory-view";

export function InventoryView({ products, images }: { products: ProductMetrics[]; images: Record<string, string> }) {
  const { t } = useT();
  const app = useApp();
  const searchParams = useSearchParams();
  const [filters, setFilters] = React.useState<Filters>(() => readFilters(new URLSearchParams(searchParams.toString())));
  const [view, setView] = React.useState<"grid" | "list">("grid");
  const [filtersOpen, setFiltersOpen] = React.useState(false);

  React.useEffect(() => {
    try {
      const v = localStorage.getItem(VIEW_KEY);
      if (v === "grid" || v === "list") setView(v);
    } catch {
      /* storage unavailable */
    }
  }, []);

  const changeView = (v: "grid" | "list") => {
    setView(v);
    try {
      localStorage.setItem(VIEW_KEY, v);
    } catch {
      /* ignore */
    }
  };

  const update = (patch: Partial<Filters>) => {
    const next = { ...filters, ...patch };
    setFilters(next);
    // Native history API: keeps the URL shareable without refetching server data.
    window.history.replaceState(null, "", `/inventory${writeFilters(next)}`);
  };

  const list = React.useMemo(() => applyFilters(products, filters), [products, filters]);
  const advancedCount = [filters.category, filters.platform, filters.status, filters.condition, filters.purchaseFrom || filters.purchaseTo, filters.saleFrom || filters.saleTo, filters.profitability, filters.archived ? "1" : ""].filter(Boolean).length;

  const catMap = React.useMemo(() => new Map(app.categories.map((c) => [c.id, c])), [app.categories]);

  if (products.length === 0) {
    return (
      <EmptyState
        icon={Boxes}
        title={t.inventory.emptyTitle}
        text={t.inventory.emptyText}
        action={
          <Button asChild>
            <Link href="/add">
              <CirclePlus />
              {t.nav.add}
            </Link>
          </Button>
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={filters.q} onChange={(e) => update({ q: e.target.value })} placeholder={t.inventory.searchPlaceholder} className="pl-9" type="search" aria-label={t.common.search} />
        </div>
        <div className="flex gap-2">
          <NativeSelect value={filters.sort} onChange={(e) => update({ sort: e.target.value as Sort })} aria-label={t.inventory.sort} className="min-w-0 flex-1 sm:w-48 sm:flex-none">
            <option value="newest">{t.inventory.sortNewest}</option>
            <option value="oldest">{t.inventory.sortOldest}</option>
            <option value="profit_high">{t.inventory.sortProfitHigh}</option>
            <option value="profit_low">{t.inventory.sortProfitLow}</option>
            <option value="investment">{t.inventory.sortInvestment}</option>
            <option value="roi">{t.inventory.sortRoi}</option>
            <option value="age">{t.inventory.sortAge}</option>
          </NativeSelect>
          <Button variant="outline" onClick={() => setFiltersOpen(true)} className="shrink-0">
            <SlidersHorizontal />
            <span className="hidden sm:inline">{t.inventory.filters}</span>
            {advancedCount > 0 && <Badge className="h-5 min-w-5 justify-center px-1">{advancedCount}</Badge>}
          </Button>
          <div className="hidden shrink-0 rounded-lg border bg-card p-0.5 sm:flex">
            <Button variant="ghost" size="icon-sm" className={cn(view === "grid" && "bg-accent")} onClick={() => changeView("grid")} aria-label={t.inventory.grid} aria-pressed={view === "grid"}>
              <LayoutGrid />
            </Button>
            <Button variant="ghost" size="icon-sm" className={cn(view === "list" && "bg-accent")} onClick={() => changeView("list")} aria-label={t.inventory.list} aria-pressed={view === "list"}>
              <List />
            </Button>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3">
        <div className="flex gap-1 rounded-lg bg-muted p-1">
          {(["all", "active", "sold"] as const).map((s) => (
            <button
              key={s}
              onClick={() => update({ scope: s })}
              className={cn("rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors", filters.scope === s && "bg-card text-foreground shadow-sm")}
              aria-pressed={filters.scope === s}
            >
              {s === "all" ? t.common.all : s === "active" ? t.inventory.activeOnly : t.inventory.soldOnly}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground tabular">{fmt(t.inventory.subtitle, { n: list.length })}</span>
          <div className="flex rounded-lg border bg-card p-0.5 sm:hidden">
            <Button variant="ghost" size="icon-sm" className={cn(view === "grid" && "bg-accent")} onClick={() => changeView("grid")} aria-label={t.inventory.grid}>
              <LayoutGrid />
            </Button>
            <Button variant="ghost" size="icon-sm" className={cn(view === "list" && "bg-accent")} onClick={() => changeView("list")} aria-label={t.inventory.list}>
              <List />
            </Button>
          </div>
        </div>
      </div>

      {advancedCount > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {filters.category && <FilterChip label={catMap.get(filters.category)?.name ?? t.inventory.category} onClear={() => update({ category: "" })} />}
          {filters.platform && <FilterChip label={app.platforms.find((p) => p.id === filters.platform)?.name ?? t.inventory.platform} onClear={() => update({ platform: "" })} />}
          {filters.status && <FilterChip label={t.status[filters.status]} onClear={() => update({ status: "" })} />}
          {filters.condition && <FilterChip label={t.condition[filters.condition]} onClear={() => update({ condition: "" })} />}
          {(filters.purchaseFrom || filters.purchaseTo) && <FilterChip label={`${t.inventory.purchaseDate}: ${filters.purchaseFrom || "…"} – ${filters.purchaseTo || "…"}`} onClear={() => update({ purchaseFrom: "", purchaseTo: "" })} />}
          {(filters.saleFrom || filters.saleTo) && <FilterChip label={`${t.inventory.saleDate}: ${filters.saleFrom || "…"} – ${filters.saleTo || "…"}`} onClear={() => update({ saleFrom: "", saleTo: "" })} />}
          {filters.profitability && <FilterChip label={profitLabel(filters.profitability, t)} onClear={() => update({ profitability: "" })} />}
          {filters.archived && <FilterChip label={t.common.showArchived} onClear={() => update({ archived: false })} />}
          <button className="text-xs font-medium text-muted-foreground hover:text-foreground" onClick={() => update({ ...EMPTY, q: filters.q, sort: filters.sort, scope: filters.scope })}>
            {t.inventory.clearFilters}
          </button>
        </div>
      )}

      {list.length === 0 ? (
        <EmptyState icon={Search} title={t.inventory.noResults} action={<Button variant="outline" onClick={() => update(EMPTY)}>{t.inventory.clearFilters}</Button>} />
      ) : view === "grid" ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {list.map((p) => (
            <GridCard key={p.id} p={p} img={p.imagePath ? images[p.imagePath] : undefined} cat={catMap.get(p.categoryId)} />
          ))}
        </div>
      ) : (
        <Card className="divide-y overflow-hidden">
          {list.map((p) => (
            <ListRow key={p.id} p={p} img={p.imagePath ? images[p.imagePath] : undefined} cat={catMap.get(p.categoryId)} />
          ))}
        </Card>
      )}

      <FiltersDialog open={filtersOpen} onOpenChange={setFiltersOpen} filters={filters} onApply={(f) => update(f)} />
    </div>
  );
}

function profitLabel(p: Profitability, t: ReturnType<typeof useT>["t"]) {
  return p === "profitable" ? t.inventory.profitable : p === "loss" ? t.inventory.lossMaking : p === "break_even" ? t.inventory.breakEven : t.inventory.unsold;
}

function FilterChip({ label, onClear }: { label: string; onClear: () => void }) {
  const { t } = useT();
  return (
    <span className="inline-flex items-center gap-1 rounded-full border bg-card py-1 pl-3 pr-1 text-xs font-medium">
      {label}
      <button onClick={onClear} className="rounded-full p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground" aria-label={t.common.removeFilter}>
        <X className="size-3.5" />
      </button>
    </span>
  );
}

type Cat = { name: string; color: string; icon: string } | undefined;

function ProfitLine({ p }: { p: ProductMetrics }) {
  const { t } = useT();
  const value = p.sold ? p.profit : p.expectedProfit;
  const roi = p.sold ? p.roi : p.expectedRoi;
  return (
    <div className="flex items-baseline justify-between gap-2">
      <span className={cn("text-[11px] text-muted-foreground", !p.sold && "italic")}>{p.sold ? t.common.profit : t.common.expected}</span>
      <span className={cn("flex items-baseline gap-1.5 text-sm font-semibold", !p.sold && "opacity-75")}>
        <Money cents={value} signed />
        {roi !== null && <Pct value={roi} className="text-[11px] font-medium" />}
      </span>
    </div>
  );
}

function GridCard({ p, img, cat }: { p: ProductMetrics; img?: string; cat: Cat }) {
  const { t } = useT();
  const f = useFmt();
  return (
    <Link href={`/inventory/${p.id}`} className="group outline-none">
      <Card className={cn("flex h-full flex-col overflow-hidden transition-shadow group-hover:shadow-md group-focus-visible:ring-2 group-focus-visible:ring-ring", p.archived && "opacity-60")}>
        <div className="relative">
          <ProductThumb src={img} alt={p.name} className="aspect-[4/3] w-full" />
          <div className="absolute left-2 top-2 flex gap-1">
            <StatusBadge status={p.status} className="shadow-sm" />
          </div>
          {p.sold && p.profit !== null && p.profit < 0 && (
            <div className="absolute right-2 top-2">
              <LossBadge />
            </div>
          )}
        </div>
        <div className="flex flex-1 flex-col gap-2 p-3">
          <div className="min-w-0">
            <p className="line-clamp-2 text-sm font-medium leading-snug">{p.name}</p>
            <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted-foreground">
              {cat && <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: cat.color }} />}
              {cat?.name}
            </p>
          </div>
          <div className="mt-auto flex flex-col gap-1 border-t pt-2 text-xs">
            <div className="flex justify-between gap-2 text-muted-foreground">
              <span>{t.metrics.purchasePrice}</span>
              <span className="tabular text-foreground">{f.money(p.purchase)}</span>
            </div>
            <div className="flex justify-between gap-2 text-muted-foreground">
              <span>{t.metrics.totalInvestment}</span>
              <span className="tabular text-foreground">{f.money(p.investment)}</span>
            </div>
            <div className="flex justify-between gap-2 text-muted-foreground">
              <span>{p.sold ? t.metrics.salePrice : t.metrics.expectedPrice}</span>
              <span className="tabular text-foreground">{f.money(p.sold ? p.sale : p.expected)}</span>
            </div>
            <ProfitLine p={p} />
            <div className="text-right text-[11px] text-muted-foreground tabular">
              {p.daysInInventory} {t.common.days}
            </div>
          </div>
        </div>
      </Card>
    </Link>
  );
}

function ListRow({ p, img, cat }: { p: ProductMetrics; img?: string; cat: Cat }) {
  const { t } = useT();
  const f = useFmt();
  return (
    <Link href={`/inventory/${p.id}`} className={cn("flex items-center gap-3 p-3 transition-colors hover:bg-accent/50 focus-visible:bg-accent/50 focus-visible:outline-none sm:gap-4", p.archived && "opacity-60")}>
      <ProductThumb src={img} alt={p.name} className="size-14 rounded-lg sm:size-16" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{p.name}</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          {cat && (
            <span className="inline-flex items-center gap-1">
              <CategoryIcon icon={cat.icon} color={cat.color} size="sm" className="size-4 rounded" />
              {cat.name}
            </span>
          )}
          <StatusBadge status={p.status} />
          <span className="tabular">
            {p.daysInInventory} {t.common.daysShort}
          </span>
        </div>
      </div>
      <div className="hidden w-28 text-right text-xs sm:block">
        <p className="text-muted-foreground">{t.metrics.purchasePrice}</p>
        <p className="font-medium tabular">{f.money(p.purchase)}</p>
      </div>
      <div className="hidden w-28 text-right text-xs md:block">
        <p className="text-muted-foreground">{t.metrics.totalInvestment}</p>
        <p className="font-medium tabular">{f.money(p.investment)}</p>
      </div>
      <div className="hidden w-28 text-right text-xs lg:block">
        <p className="text-muted-foreground">{p.sold ? t.metrics.salePrice : t.metrics.expectedPrice}</p>
        <p className="font-medium tabular">{f.money(p.sold ? p.sale : p.expected)}</p>
      </div>
      <div className="w-28 text-right">
        <Money cents={p.sold ? p.profit : p.expectedProfit} signed className={cn("block text-sm font-semibold", !p.sold && "opacity-75")} />
        <span className="text-[11px] text-muted-foreground">
          {p.sold ? t.common.profit : t.common.expected} · <Pct value={p.sold ? p.roi : p.expectedRoi} tone="none" signed={false} />
        </span>
      </div>
    </Link>
  );
}

function FiltersDialog({ open, onOpenChange, filters, onApply }: { open: boolean; onOpenChange: (o: boolean) => void; filters: Filters; onApply: (f: Partial<Filters>) => void }) {
  const { t } = useT();
  const app = useApp();
  const [d, setD] = React.useState(filters);
  React.useEffect(() => {
    if (open) setD(filters);
  }, [open, filters]);
  const set = (patch: Partial<Filters>) => setD((x) => ({ ...x, ...patch }));
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t.inventory.filters}</DialogTitle>
          <DialogDescription className="sr-only">{t.inventory.filters}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t.inventory.category} htmlFor="f-cat">
            <NativeSelect id="f-cat" value={d.category} onChange={(e) => set({ category: e.target.value })}>
              <option value="">{t.common.all}</option>
              {app.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.archived_at ? ` (${t.common.archived})` : ""}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label={t.inventory.platform} htmlFor="f-plat">
            <NativeSelect id="f-plat" value={d.platform} onChange={(e) => set({ platform: e.target.value })}>
              <option value="">{t.common.all}</option>
              {app.platforms.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label={t.inventory.status} htmlFor="f-status">
            <NativeSelect id="f-status" value={d.status} onChange={(e) => set({ status: e.target.value as Status | "" })}>
              <option value="">{t.common.all}</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {t.status[s]}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label={t.inventory.condition} htmlFor="f-cond">
            <NativeSelect id="f-cond" value={d.condition} onChange={(e) => set({ condition: e.target.value as Condition | "" })}>
              <option value="">{t.common.all}</option>
              {CONDITIONS.map((c) => (
                <option key={c} value={c}>
                  {t.condition[c]}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label={t.inventory.purchaseDate}>
            <div className="grid grid-cols-2 gap-2">
              <Input type="date" value={d.purchaseFrom} onChange={(e) => set({ purchaseFrom: e.target.value })} aria-label={t.common.from} />
              <Input type="date" value={d.purchaseTo} onChange={(e) => set({ purchaseTo: e.target.value })} aria-label={t.common.to} />
            </div>
          </Field>
          <Field label={t.inventory.saleDate}>
            <div className="grid grid-cols-2 gap-2">
              <Input type="date" value={d.saleFrom} onChange={(e) => set({ saleFrom: e.target.value })} aria-label={t.common.from} />
              <Input type="date" value={d.saleTo} onChange={(e) => set({ saleTo: e.target.value })} aria-label={t.common.to} />
            </div>
          </Field>
          <Field label={t.inventory.profitability} htmlFor="f-profit">
            <NativeSelect id="f-profit" value={d.profitability} onChange={(e) => set({ profitability: e.target.value as Profitability })}>
              <option value="">{t.common.all}</option>
              <option value="profitable">{t.inventory.profitable}</option>
              <option value="loss">{t.inventory.lossMaking}</option>
              <option value="break_even">{t.inventory.breakEven}</option>
              <option value="unsold">{t.inventory.unsold}</option>
            </NativeSelect>
          </Field>
          <div className="flex items-center gap-3 self-end pb-2">
            <Switch id="f-arch" checked={d.archived} onCheckedChange={(v) => set({ archived: v })} />
            <Label htmlFor="f-arch">{t.common.showArchived}</Label>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setD({ ...EMPTY, q: d.q, sort: d.sort, scope: d.scope })}>
            {t.common.reset}
          </Button>
          <Button
            onClick={() => {
              onApply(d);
              onOpenChange(false);
            }}
          >
            {t.common.apply}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
