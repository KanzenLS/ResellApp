"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { LoaderCircle, Monitor, Moon, Sun } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { CurrencySelect, Field } from "@/components/form";
import { useApp, useT } from "@/components/app-context";
import { changePassword, updatePreferences, updateProfile } from "@/app/actions/settings";
import { cn } from "@/lib/utils";
import type { Currency } from "@/lib/money";
import type { Language, Theme } from "@/lib/types";

export function ProfileForm({ displayName, email }: { displayName: string; email: string }) {
  const { t, tr } = useT();
  const [name, setName] = React.useState(displayName);
  const [password, setPassword] = React.useState("");
  const [pwError, setPwError] = React.useState<string>();
  const [pending, start] = React.useTransition();
  const [pwPending, startPw] = React.useTransition();
  return (
    <>
      <Card className="p-4 sm:p-6">
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const r = await updateProfile({ display_name: name });
              if (r.ok) toast.success(t.common.saved);
              else toast.error(tr(r.error));
            });
          }}
        >
          <Field label={t.settings.displayName} htmlFor="pf-name">
            <Input id="pf-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="name" />
          </Field>
          <Field label={t.settings.email} htmlFor="pf-email">
            <Input id="pf-email" value={email} disabled readOnly />
          </Field>
          <Button type="submit" className="self-start" disabled={pending}>
            {pending && <LoaderCircle className="animate-spin" />}
            {t.common.save}
          </Button>
        </form>
      </Card>
      <Card className="p-4 sm:p-6">
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            startPw(async () => {
              const r = await changePassword({ password });
              if (r.ok) {
                toast.success(t.settings.passwordChanged);
                setPassword("");
                setPwError(undefined);
              } else setPwError(r.fieldErrors?.password ?? r.error);
            });
          }}
        >
          <h2 className="text-sm font-semibold">{t.settings.changePassword}</h2>
          <Field label={t.settings.newPassword} htmlFor="pf-pw" error={pwError} hint={t.auth.passwordHint}>
            <Input id="pf-pw" type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} autoComplete="new-password" aria-invalid={Boolean(pwError) || undefined} />
          </Field>
          <Button type="submit" variant="outline" className="self-start" disabled={pwPending || password.length < 8}>
            {pwPending && <LoaderCircle className="animate-spin" />}
            {t.common.save}
          </Button>
        </form>
      </Card>
    </>
  );
}

export function PreferencesForm() {
  const { t, tr } = useT();
  const { settings } = useApp();
  const { setTheme } = useTheme();
  const [base, setBase] = React.useState<Currency>(settings.base_currency);
  const [def, setDef] = React.useState<Currency>(settings.default_currency);
  const [rate, setRate] = React.useState(String(Number(settings.eur_rate)));
  const [lang, setLang] = React.useState<Language>(settings.language);
  const [theme, setThemeState] = React.useState<Theme>(settings.theme);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [pending, start] = React.useTransition();

  const themes: { v: Theme; label: string; icon: typeof Sun }[] = [
    { v: "light", label: t.settings.light, icon: Sun },
    { v: "dark", label: t.settings.dark, icon: Moon },
    { v: "system", label: t.settings.system, icon: Monitor },
  ];

  return (
    <Card className="p-4 sm:p-6">
      <form
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const r = await updatePreferences({ base_currency: base, default_currency: def, eur_rate: rate, language: lang, theme });
            if (!r.ok) {
              setErrors(r.fieldErrors ?? {});
              toast.error(tr(r.error));
              return;
            }
            setErrors({});
            setTheme(theme);
            toast.success(t.common.saved);
          });
        }}
      >
        <Field label={t.settings.baseCurrency} htmlFor="pr-base" hint={t.settings.baseCurrencyHint}>
          <CurrencySelect id="pr-base" value={base} onChange={setBase} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t.settings.defaultCurrency} htmlFor="pr-def">
            <CurrencySelect id="pr-def" value={def} onChange={setDef} />
          </Field>
          <Field label={t.settings.eurRate} htmlFor="pr-rate" error={errors.eur_rate}>
            <Input id="pr-rate" value={rate} onChange={(e) => setRate(e.target.value.replace(/[^\d.,]/g, ""))} inputMode="decimal" className="tabular" aria-invalid={Boolean(errors.eur_rate) || undefined} />
          </Field>
        </div>
        <p className="-mt-3 text-xs text-muted-foreground">{t.settings.eurRateHint}</p>
        <Field label={t.settings.language} htmlFor="pr-lang">
          <NativeSelect id="pr-lang" value={lang} onChange={(e) => setLang(e.target.value as Language)}>
            <option value="sr">{t.settings.serbian}</option>
            <option value="en">{t.settings.english}</option>
          </NativeSelect>
        </Field>
        <Field label={t.settings.theme}>
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={t.settings.theme}>
            {themes.map(({ v, label, icon: Icon }) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={theme === v}
                onClick={() => setThemeState(v)}
                className={cn("flex flex-col items-center gap-1.5 rounded-xl border p-3 text-sm transition-colors hover:bg-accent", theme === v && "border-foreground bg-accent")}
              >
                <Icon className="size-5" />
                {label}
              </button>
            ))}
          </div>
        </Field>
        <Button type="submit" className="self-start" disabled={pending}>
          {pending && <LoaderCircle className="animate-spin" />}
          {t.common.save}
        </Button>
      </form>
    </Card>
  );
}
