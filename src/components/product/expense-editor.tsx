"use client";

import * as React from "react";
import { LoaderCircle, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/misc";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CurrencyRateFields, Field, MoneyInput, useDefaults } from "@/components/form";
import { useT } from "@/components/app-context";
import { addExpense, updateExpense } from "@/app/actions/products";
import type { Currency } from "@/lib/money";
import type { ExpenseRow } from "@/lib/types";

export interface ExpenseDraft {
  key: string;
  name: string;
  amount: string;
  currency: Currency;
  eur_rate: string;
  expense_date: string;
  description: string;
}

export function newExpenseDraft(d: { currency: Currency; rate: string; today: string }, name = ""): ExpenseDraft {
  return { key: crypto.randomUUID(), name, amount: "", currency: d.currency, eur_rate: d.rate, expense_date: d.today, description: "" };
}

export function draftToInput(e: ExpenseDraft) {
  return { name: e.name, amount: e.amount, currency: e.currency, eur_rate: e.eur_rate, expense_date: e.expense_date, description: e.description };
}

function ExpenseNameInput({ id, value, onChange, invalid }: { id: string; value: string; onChange: (v: string) => void; invalid?: boolean }) {
  const { t } = useT();
  return (
    <>
      <Input id={id} list="expense-presets" value={value} onChange={(e) => onChange(e.target.value)} maxLength={100} aria-invalid={invalid || undefined} placeholder={t.expense.presets[0]} />
      <datalist id="expense-presets">
        {t.expense.presets.map((p) => (
          <option key={p} value={p} />
        ))}
      </datalist>
    </>
  );
}

/** Inline list of draft expenses (used in the product form and the mark-as-sold modal). */
export function ExpenseDraftList({ items, onChange, errors, prefix }: { items: ExpenseDraft[]; onChange: (items: ExpenseDraft[]) => void; errors?: Record<string, string>; prefix: string }) {
  const { t } = useT();
  const defaults = useDefaults();
  const update = (key: string, patch: Partial<ExpenseDraft>) => onChange(items.map((i) => (i.key === key ? { ...i, ...patch } : i)));
  return (
    <div className="flex flex-col gap-3">
      {items.map((e, idx) => {
        const err = (f: string) => errors?.[`${prefix}.${idx}.${f}`];
        return (
          <div key={e.key} className="rounded-xl border bg-muted/30 p-3">
            <div className="grid gap-3 sm:grid-cols-[1fr_9rem_6rem_9.5rem_auto] sm:items-end">
              <Field label={t.expense.name} htmlFor={`${e.key}-name`} error={err("name")}>
                <ExpenseNameInput id={`${e.key}-name`} value={e.name} onChange={(v) => update(e.key, { name: v })} invalid={Boolean(err("name"))} />
              </Field>
              <Field label={t.expense.amount} htmlFor={`${e.key}-amount`} error={err("amount")}>
                <MoneyInput id={`${e.key}-amount`} value={e.amount} onChange={(v) => update(e.key, { amount: v })} currency={e.currency} invalid={Boolean(err("amount"))} />
              </Field>
              <Field label={t.product.currency} htmlFor={`${e.key}-cur`}>
                <select
                  id={`${e.key}-cur`}
                  value={e.currency}
                  onChange={(ev) => update(e.key, { currency: ev.target.value as Currency })}
                  className="h-10 rounded-lg border border-input bg-card px-2 text-base md:text-sm"
                >
                  <option value="RSD">RSD</option>
                  <option value="EUR">EUR</option>
                </select>
              </Field>
              <Field label={t.expense.date} htmlFor={`${e.key}-date`} error={err("expense_date")}>
                <Input id={`${e.key}-date`} type="date" value={e.expense_date} onChange={(ev) => update(e.key, { expense_date: ev.target.value })} max={defaults.today} />
              </Field>
              <Button type="button" variant="ghost" size="icon" onClick={() => onChange(items.filter((i) => i.key !== e.key))} aria-label={t.common.delete} className="self-end text-muted-foreground">
                <Trash2 />
              </Button>
            </div>
            {e.currency === "EUR" && (
              <div className="mt-3 max-w-56">
                <Field label={t.product.exchangeRate} htmlFor={`${e.key}-rate`} error={err("eur_rate")}>
                  <Input id={`${e.key}-rate`} value={e.eur_rate} onChange={(ev) => update(e.key, { eur_rate: ev.target.value })} inputMode="decimal" />
                </Field>
              </div>
            )}
          </div>
        );
      })}
      <Button type="button" variant="outline" size="sm" className="self-start" onClick={() => onChange([...items, newExpenseDraft(defaults)])}>
        <Plus />
        {t.expense.add}
      </Button>
    </div>
  );
}

/** Add / edit a persisted expense on the product details page. */
export function ExpenseDialog({ open, onOpenChange, productId, expense }: { open: boolean; onOpenChange: (o: boolean) => void; productId: string; expense?: ExpenseRow | null }) {
  const { t, tr } = useT();
  const defaults = useDefaults();
  const [d, setD] = React.useState<ExpenseDraft>(() => newExpenseDraft(defaults));
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [pending, startTransition] = React.useTransition();

  React.useEffect(() => {
    if (!open) return;
    setErrors({});
    setD(
      expense
        ? {
            key: expense.id,
            name: expense.name,
            amount: expense.amount,
            currency: expense.currency,
            eur_rate: String(Number(expense.eur_rate)),
            expense_date: expense.expense_date,
            description: expense.description ?? "",
          }
        : newExpenseDraft(defaults),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, expense]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const r = expense ? await updateExpense(expense.id, draftToInput(d)) : await addExpense(productId, draftToInput(d));
      if (!r.ok) {
        setErrors(r.fieldErrors ?? {});
        toast.error(tr(r.error));
        return;
      }
      toast.success(expense ? t.expense.updated : t.expense.added);
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>{expense ? t.expense.edit : t.expense.add}</DialogTitle>
            <DialogDescription>{t.product.initialExpensesHint}</DialogDescription>
          </DialogHeader>
          <Field label={t.expense.name} htmlFor="exp-name" error={errors.name}>
            <ExpenseNameInput id="exp-name" value={d.name} onChange={(v) => setD({ ...d, name: v })} invalid={Boolean(errors.name)} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t.expense.amount} htmlFor="exp-amount" error={errors.amount}>
              <MoneyInput id="exp-amount" value={d.amount} onChange={(v) => setD({ ...d, amount: v })} currency={d.currency} invalid={Boolean(errors.amount)} />
            </Field>
            <Field label={t.expense.date} htmlFor="exp-date" error={errors.expense_date}>
              <Input id="exp-date" type="date" value={d.expense_date} onChange={(e) => setD({ ...d, expense_date: e.target.value })} required />
            </Field>
          </div>
          <CurrencyRateFields idPrefix="exp" currency={d.currency} rate={d.eur_rate} onCurrency={(c) => setD({ ...d, currency: c })} onRate={(r) => setD({ ...d, eur_rate: r })} rateError={errors.eur_rate} />
          <Field label={t.expense.description} htmlFor="exp-desc" optional>
            <Textarea id="exp-desc" value={d.description} onChange={(e) => setD({ ...d, description: e.target.value })} maxLength={1000} rows={2} />
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit" disabled={pending}>
              {pending && <LoaderCircle className="animate-spin" />}
              {t.common.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
