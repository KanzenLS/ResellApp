"use client";

import * as React from "react";
import { LoaderCircle, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CurrencyRateFields, Field, MoneyInput, useDefaults } from "@/components/form";
import { ExpenseDraftList, draftToInput, type ExpenseDraft } from "@/components/product/expense-editor";
import { PlatformDialog } from "@/components/catalog-dialogs";
import { Money, Pct } from "@/components/shared";
import { useApp, useT } from "@/components/app-context";
import { markProductSold } from "@/app/actions/products";
import { computeProduct } from "@/lib/finance";
import type { Currency } from "@/lib/money";
import type { PlatformRow, ProductWithExpenses } from "@/lib/types";

export function MarkSoldDialog({ open, onOpenChange, product }: { open: boolean; onOpenChange: (o: boolean) => void; product: ProductWithExpenses }) {
  const { t, tr } = useT();
  const app = useApp();
  const defaults = useDefaults();
  const [price, setPrice] = React.useState("");
  const [currency, setCurrency] = React.useState<Currency>(product.currency);
  const [rate, setRate] = React.useState(defaults.rate);
  const [date, setDate] = React.useState(defaults.today);
  const [platformId, setPlatformId] = React.useState(product.platform_id ?? "");
  const [expenses, setExpenses] = React.useState<ExpenseDraft[]>([]);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [extraPlatforms, setExtraPlatforms] = React.useState<PlatformRow[]>([]);
  const [platOpen, setPlatOpen] = React.useState(false);
  const [pending, startTransition] = React.useTransition();

  React.useEffect(() => {
    if (open) {
      setPrice(product.expected_price ?? "");
      setCurrency(product.currency);
      setRate(defaults.rate);
      setDate(defaults.today < product.purchase_date ? product.purchase_date : defaults.today);
      setPlatformId(product.platform_id ?? "");
      setExpenses([]);
      setErrors({});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const platforms = [...app.platforms.filter((p) => !p.archived_at || p.id === product.platform_id), ...extraPlatforms];

  // Live preview using the same engine as the analytics.
  const preview = React.useMemo(() => {
    if (!price) return null;
    const draft: ProductWithExpenses = {
      ...product,
      status: "sold",
      sale_price: price.replace(",", "."),
      sale_currency: currency,
      sale_eur_rate: rate.replace(",", "."),
      sale_date: date,
      product_expenses: [
        ...product.product_expenses,
        ...expenses
          .filter((e) => e.amount)
          .map((e) => ({ id: e.key, product_id: product.id, name: e.name, amount: e.amount.replace(",", "."), currency: e.currency, eur_rate: e.eur_rate.replace(",", "."), expense_date: e.expense_date, description: null, created_at: "", updated_at: "" })),
      ],
    };
    return computeProduct(draft, app.settings.base_currency, app.today);
  }, [price, currency, rate, date, expenses, product, app.settings.base_currency, app.today]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const r = await markProductSold({
        product_id: product.id,
        sale_price: price,
        sale_currency: currency,
        sale_eur_rate: rate,
        sale_date: date,
        platform_id: platformId || null,
        expenses: expenses.map(draftToInput),
      });
      if (!r.ok) {
        setErrors(r.fieldErrors ?? {});
        toast.error(tr(r.error));
        return;
      }
      toast.success(t.product.soldMsg);
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <form onSubmit={submit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>{t.product.markSoldTitle}</DialogTitle>
            <DialogDescription>{t.product.markSoldText}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t.product.salePrice} htmlFor="ms-price" error={errors.sale_price}>
              <MoneyInput id="ms-price" value={price} onChange={setPrice} currency={currency} invalid={Boolean(errors.sale_price)} autoFocus />
            </Field>
            <Field label={t.product.saleDate} htmlFor="ms-date" error={errors.sale_date}>
              <Input id="ms-date" type="date" value={date} min={product.purchase_date} onChange={(e) => setDate(e.target.value)} aria-invalid={Boolean(errors.sale_date) || undefined} />
            </Field>
          </div>
          <CurrencyRateFields idPrefix="ms" currency={currency} rate={rate} onCurrency={setCurrency} onRate={setRate} rateError={errors.sale_eur_rate} />
          <Field label={t.product.platform} htmlFor="ms-platform">
            <div className="flex gap-2">
              <NativeSelect id="ms-platform" className="flex-1" value={platformId} onChange={(e) => setPlatformId(e.target.value)}>
                <option value="">{t.product.selectPlatform}</option>
                {platforms.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </NativeSelect>
              <Button type="button" variant="outline" size="icon" onClick={() => setPlatOpen(true)} aria-label={t.product.newPlatform}>
                <Plus />
              </Button>
            </div>
          </Field>
          <div className="flex flex-col gap-2">
            <div>
              <p className="text-[13px] font-medium">{t.product.finalExpenses}</p>
              <p className="text-xs text-muted-foreground">{t.product.finalExpensesHint}</p>
            </div>
            <ExpenseDraftList items={expenses} onChange={setExpenses} errors={Object.fromEntries(Object.entries(errors).map(([k, v]) => [k.replace(/^expenses\./, "x."), v]))} prefix="x" />
          </div>
          {preview && preview.profit !== null && (
            <div className="grid grid-cols-3 gap-3 rounded-xl bg-muted/50 p-3 text-center">
              <div>
                <p className="text-xs text-muted-foreground">{t.metrics.totalInvestment}</p>
                <Money cents={preview.investment} tone="none" className="text-sm font-semibold" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{t.metrics.netProfit}</p>
                <Money cents={preview.profit} signed className="text-sm font-semibold" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{t.metrics.roi}</p>
                <Pct value={preview.roi} className="text-sm font-semibold" />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit" variant="positive" disabled={pending || !price}>
              {pending && <LoaderCircle className="animate-spin" />}
              {t.product.markSold}
            </Button>
          </DialogFooter>
        </form>
        <PlatformDialog
          open={platOpen}
          onOpenChange={setPlatOpen}
          onSaved={(p) => {
            if (p) {
              setExtraPlatforms((x) => [...x, p]);
              setPlatformId(p.id);
            }
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
