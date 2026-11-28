"use client";

import * as React from "react";
import { LoaderCircle, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { CurrencySelect, Field, MoneyInput } from "@/components/form";
import { useApp, useFmt, useT } from "@/components/app-context";
import { deleteGoal, saveGoal } from "@/app/actions/settings";
import { formatMoney, parseAmount, type Currency } from "@/lib/money";
import type { GoalRow } from "@/lib/types";

export function GoalsManager({ goals }: { goals: GoalRow[] }) {
  const { t, tr } = useT();
  const f = useFmt();
  const app = useApp();
  const thisMonth = app.today.slice(0, 7);
  const current = goals.find((g) => g.month.startsWith(thisMonth));
  const [month, setMonth] = React.useState(thisMonth);
  const [profit, setProfit] = React.useState(current?.profit_target ?? "");
  const [sales, setSales] = React.useState(current?.sales_target?.toString() ?? "");
  const [currency, setCurrency] = React.useState<Currency>(current?.currency ?? app.settings.base_currency);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [deleting, setDeleting] = React.useState<GoalRow | null>(null);
  const [pending, start] = React.useTransition();

  function loadMonth(m: string) {
    setMonth(m);
    const g = goals.find((x) => x.month.startsWith(m));
    setProfit(g?.profit_target ?? "");
    setSales(g?.sales_target?.toString() ?? "");
    if (g) setCurrency(g.currency);
  }

  return (
    <>
      <Card className="p-4 sm:p-6">
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const r = await saveGoal({ month, profit_target: profit, sales_target: sales, currency });
              if (!r.ok) {
                setErrors(r.fieldErrors ?? {});
                toast.error(tr(r.error));
                return;
              }
              setErrors({});
              toast.success(t.goals.saved);
            });
          }}
        >
          <Field label={t.goals.month} htmlFor="g-month" error={errors.month}>
            <Input id="g-month" type="month" value={month} onChange={(e) => loadMonth(e.target.value)} required />
          </Field>
          <div className="grid gap-4 sm:grid-cols-[1fr_7rem]">
            <Field label={t.goals.profitTarget} htmlFor="g-profit" error={errors.profit_target} optional>
              <MoneyInput id="g-profit" value={profit} onChange={setProfit} currency={currency} invalid={Boolean(errors.profit_target)} />
            </Field>
            <Field label={t.product.currency} htmlFor="g-cur">
              <CurrencySelect id="g-cur" value={currency} onChange={setCurrency} />
            </Field>
          </div>
          <Field label={t.goals.salesTarget} htmlFor="g-sales" error={errors.sales_target} optional>
            <Input id="g-sales" value={sales} onChange={(e) => setSales(e.target.value.replace(/\D/g, ""))} inputMode="numeric" className="tabular" />
          </Field>
          <p className="text-xs text-muted-foreground">{t.goals.hint}</p>
          <Button type="submit" className="self-start" disabled={pending || !month}>
            {pending && <LoaderCircle className="animate-spin" />}
            {t.common.save}
          </Button>
        </form>
      </Card>

      <Card className="p-4 sm:p-6">
        <h2 className="mb-2 text-sm font-semibold">{t.goals.history}</h2>
        {goals.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t.goals.none}</p>
        ) : (
          <ul className="divide-y">
            {goals.map((g) => (
              <li key={g.id} className="flex items-center gap-3 py-2.5">
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => loadMonth(g.month.slice(0, 7))}>
                  <p className="text-sm font-medium tabular">
                    {t.months[Number(g.month.slice(5, 7)) - 1]} {g.month.slice(0, 4)}
                  </p>
                  <p className="text-xs text-muted-foreground tabular">
                    {g.profit_target ? formatMoney(parseAmount(g.profit_target), g.currency, f.lang) : "—"} · {g.sales_target ?? "—"} {t.metrics.sold.toLowerCase()}
                  </p>
                </button>
                <Button variant="ghost" size="icon-sm" onClick={() => setDeleting(g)} aria-label={t.common.delete}>
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={t.common.delete}
        description={deleting ? `${t.months[Number(deleting.month.slice(5, 7)) - 1]} ${deleting.month.slice(0, 4)}` : undefined}
        confirmLabel={t.common.delete}
        destructive
        pending={pending}
        onConfirm={() =>
          deleting &&
          start(async () => {
            const r = await deleteGoal(deleting.id);
            if (!r.ok) return void toast.error(tr(r.error));
            toast.success(t.goals.deleted);
            setDeleting(null);
          })
        }
      />
    </>
  );
}
