"use client";

import * as React from "react";
import Link from "next/link";
import { BadgeCheck, CalendarDays, ChevronLeft, Ellipsis, Pencil, Plus, Receipt, Store, Tag, Trash2, TrendingDown } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/misc";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Money, Pct, ProductThumb, StatRow, StatusBadge, SectionCard } from "@/components/shared";
import { CategoryIcon } from "@/components/category-icon";
import { MarkSoldDialog } from "@/components/product/mark-sold-dialog";
import { ExpenseDialog } from "@/components/product/expense-editor";
import { ProductActions } from "@/components/product/product-actions";
import { useApp, useFmt, useT } from "@/components/app-context";
import { deleteExpense } from "@/app/actions/products";
import { fmt } from "@/lib/i18n";
import { formatMoney, parseAmount } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { ProductMetrics } from "@/lib/finance";
import type { ExpenseRow, ProductWithExpenses } from "@/lib/types";

export function ProductDetail({ row, m, imageUrl }: { row: ProductWithExpenses; m: ProductMetrics; imageUrl: string | null }) {
  const { t, tr } = useT();
  const f = useFmt();
  const app = useApp();
  const [soldOpen, setSoldOpen] = React.useState(false);
  const [expenseOpen, setExpenseOpen] = React.useState(false);
  const [editingExpense, setEditingExpense] = React.useState<ExpenseRow | null>(null);
  const [deletingExpense, setDeletingExpense] = React.useState<ExpenseRow | null>(null);
  const [pending, startTransition] = React.useTransition();

  const category = app.categories.find((c) => c.id === row.category_id);
  const platform = app.platforms.find((p) => p.id === row.platform_id);
  const expenses = [...row.product_expenses].sort((a, b) => (a.expense_date < b.expense_date ? 1 : -1));
  const isLoss = m.profit !== null && m.profit < 0;
  const original = (amount: string | null, cur: "RSD" | "EUR" | null) => (amount !== null && cur && cur !== f.base ? formatMoney(parseAmount(amount), cur, f.lang) : null);

  function removeExpense() {
    if (!deletingExpense) return;
    startTransition(async () => {
      const r = await deleteExpense(deletingExpense.id);
      if (!r.ok) return void toast.error(tr(r.error));
      toast.success(t.expense.deleted);
      setDeletingExpense(null);
    });
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <Link href="/inventory" className="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ChevronLeft className="size-4" />
            {t.nav.inventory}
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-[1.75rem]">{row.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <StatusBadge status={row.status} />
            {m.archived && <Badge variant="outline">{t.common.archived}</Badge>}
            {isLoss && (
              <Badge variant="negative">
                <TrendingDown />
                {t.product.lossLabel}
              </Badge>
            )}
            <span className="text-xs text-muted-foreground">
              {m.sold ? fmt(t.product.soldAfter, { n: m.daysToSell ?? 0 }) : fmt(t.product.inventoryAge, { n: m.daysInInventory })}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {!m.sold && (
            <Button variant="positive" size="lg" onClick={() => setSoldOpen(true)} className="flex-1 sm:flex-none">
              <BadgeCheck />
              {t.product.markSold}
            </Button>
          )}
          <ProductActions id={row.id} archived={m.archived} sold={m.sold} />
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,340px)_1fr]">
        <div className="flex flex-col gap-5">
          <Card className="overflow-hidden">
            <ProductThumb src={imageUrl} alt={row.name} className="aspect-square w-full" />
          </Card>
          <SectionCard title={t.product.info} contentClassName="pt-1">
            <div className="divide-y">
              <StatRow
                label={t.product.category}
                value={
                  category ? (
                    <Link href={`/inventory?category=${category.id}`} className="inline-flex items-center gap-2 hover:underline">
                      <CategoryIcon icon={category.icon} color={category.color} size="sm" />
                      {category.name}
                    </Link>
                  ) : (
                    "—"
                  )
                }
              />
              <StatRow label={t.product.brand} value={row.brand || "—"} />
              <StatRow label={t.product.condition} value={t.condition[row.condition]} />
              <StatRow label={t.product.purchaseSource} value={row.purchase_source || "—"} />
              <StatRow label={t.product.platform} value={platform ? platform.name : "—"} />
            </div>
          </SectionCard>
        </div>

        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Card className="p-4">
              <p className="text-xs text-muted-foreground">{t.metrics.totalInvestment}</p>
              <Money cents={m.investment} tone="none" className="mt-1 block text-lg font-semibold" />
            </Card>
            <Card className="p-4">
              <p className="text-xs text-muted-foreground">{m.sold ? t.metrics.salePrice : t.metrics.expectedPrice}</p>
              <Money cents={m.sold ? m.sale : m.expected} tone="none" className="mt-1 block text-lg font-semibold" />
            </Card>
            <Card className={cn("p-4", m.sold && isLoss && "border-negative/40 bg-negative-soft/40", m.sold && !isLoss && "border-positive/30 bg-positive-soft/40")}>
              <p className="text-xs text-muted-foreground">{m.sold ? t.metrics.netProfit : t.common.expected + " " + t.common.profit.toLowerCase()}</p>
              <Money cents={m.sold ? m.profit : m.expectedProfit} signed className={cn("mt-1 block text-lg font-semibold", !m.sold && "opacity-80")} />
            </Card>
            <Card className="p-4">
              <p className="text-xs text-muted-foreground">{t.metrics.roi}</p>
              <Pct value={m.sold ? m.roi : m.expectedRoi} className={cn("mt-1 block text-lg font-semibold", !m.sold && "opacity-80")} />
            </Card>
          </div>
          {!m.sold && <p className="-mt-2 text-xs text-muted-foreground">{t.product.expectedOnly}</p>}

          <SectionCard title={t.product.financials} contentClassName="pt-1">
            <div className="divide-y">
              <StatRow label={t.metrics.purchasePrice} value={<>{f.money(m.purchase)}{original(row.purchase_price, row.currency) && <span className="ml-2 text-xs text-muted-foreground">({original(row.purchase_price, row.currency)})</span>}</>} />
              <StatRow label={t.metrics.expenses} value={f.money(m.expenses)} />
              <StatRow label={<span className="font-medium text-foreground">{t.metrics.totalInvestment}</span>} value={f.money(m.investment)} />
              <StatRow label={t.product.retailPrice} value={f.money(m.retail)} />
              <StatRow label={t.metrics.expectedPrice} value={f.money(m.expected)} />
              {!m.sold && <StatRow label={t.product.breakEvenPrice} value={f.money(m.investment)} />}
              {m.sold && (
                <>
                  <StatRow label={t.metrics.salePrice} value={<>{f.money(m.sale)}{original(row.sale_price, row.sale_currency) && <span className="ml-2 text-xs text-muted-foreground">({original(row.sale_price, row.sale_currency)})</span>}</>} />
                  <StatRow label={<span className="font-medium text-foreground">{t.metrics.netProfit}</span>} value={<Money cents={m.profit} signed />} />
                  <StatRow label={t.metrics.roi} value={<Pct value={m.roi} />} />
                  <StatRow label={t.metrics.margin} value={<Pct value={m.margin} />} />
                  <StatRow label={t.metrics.discount} value={<Pct value={m.discount} signed={false} tone="none" />} />
                </>
              )}
            </div>
          </SectionCard>

          <div className="grid gap-5 sm:grid-cols-2">
            <SectionCard title={t.product.purchaseInfo} contentClassName="pt-1">
              <div className="divide-y">
                <StatRow label={t.product.purchaseDate} value={f.date(row.purchase_date)} />
                <StatRow label={t.product.listingDate} value={f.date(row.listing_date)} />
                <StatRow label={t.metrics.daysInInventory} value={m.daysInInventory} />
              </div>
            </SectionCard>
            <SectionCard title={t.product.saleInfo} contentClassName="pt-1">
              {m.sold ? (
                <div className="divide-y">
                  <StatRow label={t.product.saleDate} value={f.date(row.sale_date)} />
                  <StatRow label={t.product.platform} value={platform?.name ?? "—"} />
                  <StatRow label={t.metrics.daysToSell} value={m.daysToSell ?? "—"} />
                </div>
              ) : (
                <div className="flex flex-col items-start gap-3 py-2">
                  <p className="text-sm text-muted-foreground">{t.product.notSoldYet}</p>
                  <Button size="sm" variant="outline" onClick={() => setSoldOpen(true)}>
                    <BadgeCheck />
                    {t.product.markSold}
                  </Button>
                </div>
              )}
            </SectionCard>
          </div>

          <SectionCard
            title={t.product.expenseHistory}
            description={`${t.expense.total}: ${f.money(m.expenses)}`}
            action={
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setEditingExpense(null);
                  setExpenseOpen(true);
                }}
              >
                <Plus />
                {t.expense.add}
              </Button>
            }
            contentClassName="pt-1"
          >
            {expenses.length === 0 ? (
              <p className="py-3 text-sm text-muted-foreground">{t.expense.none}</p>
            ) : (
              <ul className="divide-y">
                {expenses.map((e) => {
                  const cents = parseAmount(e.amount);
                  return (
                    <li key={e.id} className="flex items-center gap-3 py-2.5">
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                        <Receipt className="size-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{e.name}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {f.date(e.expense_date)}
                          {e.description ? ` · ${e.description}` : ""}
                        </p>
                      </div>
                      <span className="text-sm font-medium tabular">{formatMoney(cents, e.currency, f.lang)}</span>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon-sm" aria-label={t.common.actions}>
                            <Ellipsis />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            onSelect={() => {
                              setEditingExpense(e);
                              setExpenseOpen(true);
                            }}
                          >
                            <Pencil />
                            {t.common.edit}
                          </DropdownMenuItem>
                          <DropdownMenuItem variant="destructive" onSelect={() => setDeletingExpense(e)}>
                            <Trash2 />
                            {t.common.delete}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </li>
                  );
                })}
              </ul>
            )}
          </SectionCard>

          <SectionCard title={t.product.notes}>
            <p className="whitespace-pre-wrap text-sm text-muted-foreground">{row.notes || t.product.noNotes}</p>
          </SectionCard>

          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="size-3.5" />
              {f.date(row.purchase_date)}
            </span>
            {category && (
              <span className="inline-flex items-center gap-1">
                <Tag className="size-3.5" />
                {category.name}
              </span>
            )}
            {platform && (
              <span className="inline-flex items-center gap-1">
                <Store className="size-3.5" />
                {platform.name}
              </span>
            )}
          </p>
        </div>
      </div>

      <MarkSoldDialog open={soldOpen} onOpenChange={setSoldOpen} product={row} />
      <ExpenseDialog open={expenseOpen} onOpenChange={setExpenseOpen} productId={row.id} expense={editingExpense} />
      <ConfirmDialog
        open={deletingExpense !== null}
        onOpenChange={(o) => !o && setDeletingExpense(null)}
        title={t.expense.deleteTitle}
        description={deletingExpense ? `${deletingExpense.name} · ${formatMoney(parseAmount(deletingExpense.amount), deletingExpense.currency, f.lang)}` : undefined}
        confirmLabel={t.common.delete}
        destructive
        pending={pending}
        onConfirm={removeExpense}
      />
    </div>
  );
}

