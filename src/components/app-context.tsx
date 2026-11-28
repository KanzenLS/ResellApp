"use client";

import * as React from "react";
import { getDict, type Dict } from "@/lib/i18n";
import { tr } from "@/lib/i18n/translate";
import { formatMoney, formatPercent, type Currency } from "@/lib/money";
import { formatDate } from "@/lib/dates";
import type { CategoryRow, Language, PlatformRow, SettingsRow } from "@/lib/types";

interface AppContextValue {
  lang: Language;
  dict: Dict;
  settings: SettingsRow;
  categories: CategoryRow[];
  platforms: PlatformRow[];
  today: string;
}

const AppContext = React.createContext<AppContextValue | null>(null);

export function AppProvider({
  settings,
  categories,
  platforms,
  today,
  children,
}: { settings: SettingsRow; categories: CategoryRow[]; platforms: PlatformRow[]; today: string; children: React.ReactNode }) {
  const value = React.useMemo(
    () => ({ lang: settings.language, dict: getDict(settings.language), settings, categories, platforms, today }),
    [settings, categories, platforms, today],
  );
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = React.useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside <AppProvider>");
  return ctx;
}

/** Translation helpers for client components. */
export function useT() {
  const { dict } = useApp();
  return React.useMemo(() => ({ t: dict, tr: (key: string | null | undefined, values?: Record<string, string | number>) => tr(dict, key, values) }), [dict]);
}

/** Formatting bound to the user's base currency and language. */
export function useFmt() {
  const { lang, settings } = useApp();
  return React.useMemo(
    () => ({
      money: (cents: number | null | undefined, opts?: { signed?: boolean; compact?: boolean; currency?: Currency }) =>
        formatMoney(cents, opts?.currency ?? settings.base_currency, lang, opts),
      pct: (v: number | null | undefined, opts?: { signed?: boolean }) => formatPercent(v, lang, opts),
      date: formatDate,
      base: settings.base_currency,
      lang,
    }),
    [lang, settings.base_currency],
  );
}
