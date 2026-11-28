"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Textarea } from "@/components/ui/misc";
import { Card } from "@/components/ui/card";
import { CurrencyRateFields, Field, MoneyInput, useDefaults } from "@/components/form";
import { ImagePicker, type ImageValue } from "@/components/product/image-picker";
import { ExpenseDraftList, draftToInput, type ExpenseDraft } from "@/components/product/expense-editor";
import { CategoryDialog, PlatformDialog } from "@/components/catalog-dialogs";
import { useApp, useT } from "@/components/app-context";
import { createProduct, updateProduct } from "@/app/actions/products";
import { CONDITIONS, STATUSES, type CategoryRow, type PlatformRow, type ProductRow, type Status, type Condition } from "@/lib/types";
import type { Currency } from "@/lib/money";

interface FormState {
  name: string;
  category_id: string;
  brand: string;
  condition: Condition;
  currency: Currency;
  eur_rate: string;
  retail_price: string;
  purchase_price: string;
  expected_price: string;
  purchase_date: string;
  listing_date: string;
  purchase_source: string;
  platform_id: string;
  status: Status;
  notes: string;
  sale_price: string;
  sale_currency: Currency;
  sale_eur_rate: string;
  sale_date: string;
}

const rateStr = (r: string | null | undefined, fallback: string) => (r ? String(Number(r)) : fallback);

function initialState(p: ProductRow | undefined, d: { currency: Currency; rate: string; today: string }, defaultCategory: string): FormState {
  return {
    name: p?.name ?? "",
    category_id: p?.category_id ?? defaultCategory,
    brand: p?.brand ?? "",
    condition: p?.condition ?? "good",
    currency: p?.currency ?? d.currency,
    eur_rate: rateStr(p?.eur_rate, d.rate),
    retail_price: p?.retail_price ?? "",
    purchase_price: p?.purchase_price ?? "",
    expected_price: p?.expected_price ?? "",
    purchase_date: p?.purchase_date ?? d.today,
    listing_date: p?.listing_date ?? "",
    purchase_source: p?.purchase_source ?? "",
    platform_id: p?.platform_id ?? "",
    status: p?.status ?? "purchased",
    notes: p?.notes ?? "",
    sale_price: p?.sale_price ?? "",
    sale_currency: p?.sale_currency ?? p?.currency ?? d.currency,
    sale_eur_rate: rateStr(p?.sale_eur_rate, d.rate),
    sale_date: p?.sale_date ?? d.today,
  };
}

export function ProductForm({ product, imageUrl }: { product?: ProductRow; imageUrl?: string | null }) {
  const router = useRouter();
  const { t, tr } = useT();
  const app = useApp();
  const defaults = useDefaults();
  const activeCategories = app.categories.filter((c) => !c.archived_at || c.id === product?.category_id);
  const activePlatforms = app.platforms.filter((p) => !p.archived_at || p.id === product?.platform_id);

  const [extraCategories, setExtraCategories] = React.useState<CategoryRow[]>([]);
  const [extraPlatforms, setExtraPlatforms] = React.useState<PlatformRow[]>([]);
  const categories = [...activeCategories, ...extraCategories.filter((c) => !activeCategories.some((a) => a.id === c.id))];
  const platforms = [...activePlatforms, ...extraPlatforms.filter((c) => !activePlatforms.some((a) => a.id === c.id))];

  const [s, setS] = React.useState<FormState>(() => initialState(product, defaults, ""));
  const [image, setImage] = React.useState<ImageValue>({ file: null, previewUrl: imageUrl ?? null, removed: false });
  const [expenses, setExpenses] = React.useState<ExpenseDraft[]>([]);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [catOpen, setCatOpen] = React.useState(false);
  const [platOpen, setPlatOpen] = React.useState(false);
  const [pending, startTransition] = React.useTransition();

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setS((prev) => ({ ...prev, [k]: v }));
  const isSold = s.status === "sold";

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const fd = new FormData();
    for (const [k, v] of Object.entries(s)) {
      if (!isSold && k.startsWith("sale_")) continue;
      fd.set(k, v);
    }
    if (image.file) fd.set("image", image.file);
    if (image.removed && !image.file) fd.set("remove_image", "1");
    if (!product && expenses.length) fd.set("expenses", JSON.stringify(expenses.map(draftToInput)));

    startTransition(async () => {
      const r = product ? await updateProduct(product.id, fd) : await createProduct(fd);
      if (!r.ok) {
        const fe = { ...(r.fieldErrors ?? {}) };
        // Expense errors come back as "0.amount" from the nested array schema.
        for (const [k, v] of Object.entries(r.fieldErrors ?? {})) if (/^\d+\./.test(k)) fe[`exp.${k}`] = v;
        setErrors(fe);
        toast.error(tr(r.error));
        document.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
        return;
      }
      toast.success(product ? t.product.updated : t.product.created);
      router.push(`/inventory/${r.data.id}`);
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
      <Card className="flex flex-col gap-5 p-4 sm:p-6">
        <h2 className="text-sm font-semibold">{t.product.general}</h2>
        <Field label={t.product.image} optional>
          <ImagePicker value={image} onChange={setImage} />
        </Field>
        <Field label={t.product.name} htmlFor="name" error={errors.name}>
          <Input id="name" value={s.name} onChange={(e) => set("name", e.target.value)} placeholder={t.product.namePlaceholder} maxLength={200} required aria-invalid={Boolean(errors.name) || undefined} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t.product.category} htmlFor="category" error={errors.category_id}>
            <div className="flex gap-2">
              <NativeSelect id="category" className="flex-1" value={s.category_id} onChange={(e) => set("category_id", e.target.value)} aria-invalid={Boolean(errors.category_id) || undefined} required>
                <option value="" disabled>
                  {t.product.selectCategory}
                </option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </NativeSelect>
              <Button type="button" variant="outline" size="icon" onClick={() => setCatOpen(true)} aria-label={t.product.newCategory} title={t.product.newCategory}>
                <Plus />
              </Button>
            </div>
          </Field>
          <Field label={t.product.brand} htmlFor="brand" optional error={errors.brand}>
            <Input id="brand" value={s.brand} onChange={(e) => set("brand", e.target.value)} maxLength={100} />
          </Field>
          <Field label={t.product.condition} htmlFor="condition">
            <NativeSelect id="condition" value={s.condition} onChange={(e) => set("condition", e.target.value as Condition)}>
              {CONDITIONS.map((c) => (
                <option key={c} value={c}>
                  {t.condition[c]}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label={t.product.status} htmlFor="status" hint={isSold && product?.status === "sold" ? t.product.soldFieldsHint : undefined}>
            <NativeSelect id="status" value={s.status} onChange={(e) => set("status", e.target.value as Status)}>
              {STATUSES.map((st) => (
                <option key={st} value={st}>
                  {t.status[st]}
                </option>
              ))}
            </NativeSelect>
          </Field>
        </div>
      </Card>

      <Card className="flex flex-col gap-5 p-4 sm:p-6">
        <h2 className="text-sm font-semibold">{t.product.pricing}</h2>
        <CurrencyRateFields idPrefix="p" currency={s.currency} rate={s.eur_rate} onCurrency={(c) => set("currency", c)} onRate={(r) => set("eur_rate", r)} rateError={errors.eur_rate} />
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label={t.product.purchasePrice} htmlFor="purchase_price" error={errors.purchase_price}>
            <MoneyInput id="purchase_price" value={s.purchase_price} onChange={(v) => set("purchase_price", v)} currency={s.currency} invalid={Boolean(errors.purchase_price)} required />
          </Field>
          <Field label={t.product.expectedPrice} htmlFor="expected_price" optional error={errors.expected_price}>
            <MoneyInput id="expected_price" value={s.expected_price} onChange={(v) => set("expected_price", v)} currency={s.currency} invalid={Boolean(errors.expected_price)} />
          </Field>
          <Field label={t.product.retailPrice} htmlFor="retail_price" optional error={errors.retail_price}>
            <MoneyInput id="retail_price" value={s.retail_price} onChange={(v) => set("retail_price", v)} currency={s.currency} invalid={Boolean(errors.retail_price)} />
          </Field>
        </div>
        <p className="-mt-2 text-xs text-muted-foreground">{t.product.exchangeRateHint}</p>
      </Card>

      <Card className="flex flex-col gap-5 p-4 sm:p-6">
        <h2 className="text-sm font-semibold">{t.product.dates}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t.product.purchaseDate} htmlFor="purchase_date" error={errors.purchase_date}>
            <Input id="purchase_date" type="date" value={s.purchase_date} onChange={(e) => set("purchase_date", e.target.value)} required aria-invalid={Boolean(errors.purchase_date) || undefined} />
          </Field>
          <Field label={t.product.listingDate} htmlFor="listing_date" optional error={errors.listing_date}>
            <Input id="listing_date" type="date" value={s.listing_date} onChange={(e) => set("listing_date", e.target.value)} min={s.purchase_date} />
          </Field>
          <Field label={t.product.purchaseSource} htmlFor="purchase_source" optional>
            <Input id="purchase_source" value={s.purchase_source} onChange={(e) => set("purchase_source", e.target.value)} placeholder={t.product.purchaseSourcePlaceholder} maxLength={120} />
          </Field>
          <Field label={t.product.platform} htmlFor="platform" optional={!isSold}>
            <div className="flex gap-2">
              <NativeSelect id="platform" className="flex-1" value={s.platform_id} onChange={(e) => set("platform_id", e.target.value)}>
                <option value="">{t.product.selectPlatform}</option>
                {platforms.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </NativeSelect>
              <Button type="button" variant="outline" size="icon" onClick={() => setPlatOpen(true)} aria-label={t.product.newPlatform} title={t.product.newPlatform}>
                <Plus />
              </Button>
            </div>
          </Field>
        </div>
      </Card>

      {isSold && (
        <Card className="flex flex-col gap-5 border-positive/40 p-4 sm:p-6">
          <h2 className="text-sm font-semibold">{t.product.sale}</h2>
          <CurrencyRateFields idPrefix="s" currency={s.sale_currency} rate={s.sale_eur_rate} onCurrency={(c) => set("sale_currency", c)} onRate={(r) => set("sale_eur_rate", r)} rateError={errors.sale_eur_rate} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t.product.salePrice} htmlFor="sale_price" error={errors.sale_price}>
              <MoneyInput id="sale_price" value={s.sale_price} onChange={(v) => set("sale_price", v)} currency={s.sale_currency} invalid={Boolean(errors.sale_price)} />
            </Field>
            <Field label={t.product.saleDate} htmlFor="sale_date" error={errors.sale_date}>
              <Input id="sale_date" type="date" value={s.sale_date} onChange={(e) => set("sale_date", e.target.value)} min={s.purchase_date} aria-invalid={Boolean(errors.sale_date) || undefined} />
            </Field>
          </div>
        </Card>
      )}

      {!product && (
        <Card className="flex flex-col gap-4 p-4 sm:p-6">
          <div>
            <h2 className="text-sm font-semibold">{t.product.initialExpenses}</h2>
            <p className="mt-1 text-xs text-muted-foreground">{t.product.initialExpensesHint}</p>
          </div>
          <ExpenseDraftList items={expenses} onChange={setExpenses} errors={errors} prefix="exp" />
        </Card>
      )}

      <Card className="flex flex-col gap-4 p-4 sm:p-6">
        <Field label={t.product.notes} htmlFor="notes" optional error={errors.notes}>
          <Textarea id="notes" value={s.notes} onChange={(e) => set("notes", e.target.value)} placeholder={t.product.notesPlaceholder} rows={4} maxLength={5000} />
        </Field>
      </Card>

      <div className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 -mx-4 flex gap-2 border-t bg-background/95 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:justify-end sm:border-0 sm:bg-transparent sm:p-0 md:bottom-0">
        <Button type="button" variant="outline" className="flex-1 sm:flex-none" onClick={() => router.back()} disabled={pending}>
          {t.common.cancel}
        </Button>
        <Button type="submit" className="flex-[2] sm:flex-none sm:min-w-32" disabled={pending} size="lg">
          {pending && <LoaderCircle className="animate-spin" />}
          {pending ? t.common.saving : t.common.save}
        </Button>
      </div>

      <CategoryDialog
        open={catOpen}
        onOpenChange={setCatOpen}
        onSaved={(c) => {
          if (c) {
            setExtraCategories((x) => [...x, c]);
            set("category_id", c.id);
          }
        }}
      />
      <PlatformDialog
        open={platOpen}
        onOpenChange={setPlatOpen}
        onSaved={(p) => {
          if (p) {
            setExtraPlatforms((x) => [...x, p]);
            set("platform_id", p.id);
          }
        }}
      />
    </form>
  );
}
