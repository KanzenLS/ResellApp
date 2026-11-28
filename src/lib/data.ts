import "server-only";
import { cache } from "react";
import { requireUser, type Supabase } from "@/lib/supabase/server";
import { IMAGE_BUCKET } from "@/lib/env";
import { todayISO } from "@/lib/dates";
import { computeProduct, normalizeExpense, type NormalizedExpense, type ProductMetrics } from "@/lib/finance";
import {
  CATEGORY_COLUMNS,
  GOAL_COLUMNS,
  PLATFORM_COLUMNS,
  PRODUCT_WITH_EXPENSES,
  SETTINGS_COLUMNS,
  type CategoryRow,
  type GoalRow,
  type PlatformRow,
  type ProductWithExpenses,
  type ProfileRow,
  type SettingsRow,
} from "@/lib/types";

export const DEFAULT_SETTINGS: SettingsRow = { base_currency: "RSD", default_currency: "RSD", eur_rate: "117.200000", language: "sr", theme: "system" };

export const getSettings = cache(async (): Promise<SettingsRow> => {
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase.from("user_settings").select(SETTINGS_COLUMNS).maybeSingle<SettingsRow>();
  if (error) throw new Error(error.message);
  if (data) return data;
  // Self-heal if the settings row is missing (e.g. created before the trigger existed).
  await supabase.from("user_settings").insert({ user_id: userId });
  return DEFAULT_SETTINGS;
});

export const getProfile = cache(async (): Promise<ProfileRow | null> => {
  const { supabase } = await requireUser();
  const { data } = await supabase.from("profiles").select("id,display_name,email").maybeSingle<ProfileRow>();
  return data;
});

export const getCategories = cache(async (): Promise<CategoryRow[]> => {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.from("categories").select(CATEGORY_COLUMNS).order("sort_order").order("name").returns<CategoryRow[]>();
  if (error) throw new Error(error.message);
  return data ?? [];
});

export const getPlatforms = cache(async (): Promise<PlatformRow[]> => {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.from("platforms").select(PLATFORM_COLUMNS).order("sort_order").order("name").returns<PlatformRow[]>();
  if (error) throw new Error(error.message);
  return data ?? [];
});

export const getGoals = cache(async (): Promise<GoalRow[]> => {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.from("monthly_goals").select(GOAL_COLUMNS).order("month", { ascending: false }).returns<GoalRow[]>();
  if (error) throw new Error(error.message);
  return data ?? [];
});

/** Fetches every product with its expenses (paged, so large inventories are complete). */
export const getProductRows = cache(async (): Promise<ProductWithExpenses[]> => {
  const { supabase } = await requireUser();
  const pageSize = 1000;
  const rows: ProductWithExpenses[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabase
      .from("products")
      .select(PRODUCT_WITH_EXPENSES)
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, from + pageSize - 1)
      .returns<ProductWithExpenses[]>();
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []));
    if (!data || data.length < pageSize) break;
  }
  return rows;
});

export async function getProductRow(id: string): Promise<ProductWithExpenses | null> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.from("products").select(PRODUCT_WITH_EXPENSES).eq("id", id).maybeSingle<ProductWithExpenses>();
  if (error) {
    if (error.code === "22P02") return null; // invalid uuid
    throw new Error(error.message);
  }
  return data;
}

export interface Dataset {
  settings: SettingsRow;
  categories: CategoryRow[];
  platforms: PlatformRow[];
  rows: ProductWithExpenses[];
  products: ProductMetrics[];
  expenses: NormalizedExpense[];
  today: string;
}

export const loadDataset = cache(async (): Promise<Dataset> => {
  const [settings, categories, platforms, rows] = await Promise.all([getSettings(), getCategories(), getPlatforms(), getProductRows()]);
  const today = todayISO();
  const base = settings.base_currency;
  return {
    settings,
    categories,
    platforms,
    rows,
    products: rows.map((r) => computeProduct(r, base, today)),
    expenses: rows.flatMap((r) => r.product_expenses.map((e) => normalizeExpense(e, base))),
    today,
  };
});

/** Short-lived signed URLs for private images. */
export async function signImages(supabase: Supabase, paths: (string | null)[], expiresIn = 3600): Promise<Record<string, string>> {
  const unique = [...new Set(paths.filter((p): p is string => Boolean(p)))];
  if (unique.length === 0) return {};
  const out: Record<string, string> = {};
  for (let i = 0; i < unique.length; i += 500) {
    const chunk = unique.slice(i, i + 500);
    const { data } = await supabase.storage.from(IMAGE_BUCKET).createSignedUrls(chunk, expiresIn);
    for (const item of data ?? []) if (item.path && item.signedUrl) out[item.path] = item.signedUrl;
  }
  return out;
}

export async function signedImageMap(paths: (string | null)[]): Promise<Record<string, string>> {
  const { supabase } = await requireUser();
  return signImages(supabase, paths);
}
