"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Input, NativeSelect } from "@/components/ui/input";
import { Label } from "@/components/ui/misc";
import { useApp, useT } from "@/components/app-context";
import { CURRENCIES, type Currency } from "@/lib/money";

export function Field({ label, htmlFor, error, hint, children, className, optional }: { label: React.ReactNode; htmlFor?: string; error?: string; hint?: React.ReactNode; children: React.ReactNode; className?: string; optional?: boolean }) {
  const { t, tr } = useT();
  return (
    <div className={cn("flex min-w-0 flex-col gap-2", className)}>
      <Label htmlFor={htmlFor} className="text-[13px]">
        {label}
        {optional && <span className="font-normal text-muted-foreground">({t.common.optional})</span>}
      </Label>
      {children}
      {error ? <p className="text-xs text-destructive">{tr(error)}</p> : hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

/** Decimal input with a numeric keypad on mobile. Value stays a string → parsed to minor units server-side. */
export function MoneyInput({ value, onChange, currency, invalid, ...props }: Omit<React.ComponentProps<"input">, "onChange" | "value"> & { value: string; onChange: (v: string) => void; currency?: Currency; invalid?: boolean }) {
  return (
    <div className="relative">
      <Input
        {...props}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/[^\d.,]/g, ""))}
        inputMode="decimal"
        autoComplete="off"
        aria-invalid={invalid || undefined}
        className={cn("pr-14 tabular", props.className)}
        placeholder={props.placeholder ?? "0"}
      />
      {currency && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-muted-foreground">{currency === "EUR" ? "€" : "RSD"}</span>}
    </div>
  );
}

export function CurrencySelect({ value, onChange, id }: { value: Currency; onChange: (c: Currency) => void; id?: string }) {
  return (
    <NativeSelect id={id} value={value} onChange={(e) => onChange(e.target.value as Currency)}>
      {CURRENCIES.map((c) => (
        <option key={c} value={c}>
          {c}
        </option>
      ))}
    </NativeSelect>
  );
}

/** Currency + (for EUR) the exchange rate stored with the transaction. */
export function CurrencyRateFields({
  currency,
  rate,
  onCurrency,
  onRate,
  rateError,
  idPrefix,
}: {
  currency: Currency;
  rate: string;
  onCurrency: (c: Currency) => void;
  onRate: (r: string) => void;
  rateError?: string;
  idPrefix: string;
}) {
  const { t } = useT();
  return (
    <div className="grid grid-cols-2 gap-3">
      <Field label={t.product.currency} htmlFor={`${idPrefix}-currency`}>
        <CurrencySelect id={`${idPrefix}-currency`} value={currency} onChange={onCurrency} />
      </Field>
      <Field label={t.product.exchangeRate} htmlFor={`${idPrefix}-rate`} error={rateError}>
        <Input id={`${idPrefix}-rate`} value={rate} onChange={(e) => onRate(e.target.value.replace(/[^\d.,]/g, ""))} inputMode="decimal" className="tabular" aria-invalid={Boolean(rateError) || undefined} />
      </Field>
    </div>
  );
}

export function useDefaults() {
  const { settings, today } = useApp();
  return { currency: settings.default_currency, rate: String(Number(settings.eur_rate)), today };
}
