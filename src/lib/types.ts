import type { Currency } from "./money";
import type { ISODate } from "./dates";

export const CONDITIONS = ["brand_new", "like_new", "very_good", "good", "fair", "damaged"] as const;
export type Condition = (typeof CONDITIONS)[number];

export const STATUSES = ["purchased", "preparing", "listed", "reserved", "sold"] as const;
export type Status = (typeof STATUSES)[number];

export type Language = "en" | "sr";
export type Theme = "light" | "dark" | "system";

/** Raw rows as returned by Supabase (numeric columns selected as ::text). */
export interface CategoryRow {
  id: string;
  name: string;
  color: string;
  icon: string;
  sort_order: number;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PlatformRow {
  id: string;
  name: string;
  sort_order: number;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ExpenseRow {
  id: string;
  product_id: string;
  name: string;
  amount: string;
  currency: Currency;
  eur_rate: string;
  expense_date: ISODate;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProductRow {
  id: string;
  name: string;
  image_path: string | null;
  category_id: string;
  brand: string | null;
  condition: Condition;
  currency: Currency;
  eur_rate: string;
  retail_price: string | null;
  purchase_price: string;
  expected_price: string | null;
  sale_price: string | null;
  sale_currency: Currency | null;
  sale_eur_rate: string | null;
  purchase_date: ISODate;
  listing_date: ISODate | null;
  sale_date: ISODate | null;
  purchase_source: string | null;
  platform_id: string | null;
  status: Status;
  notes: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProductWithExpenses extends ProductRow {
  product_expenses: ExpenseRow[];
}

export interface SettingsRow {
  base_currency: Currency;
  default_currency: Currency;
  eur_rate: string;
  language: Language;
  theme: Theme;
}

export interface ProfileRow {
  id: string;
  display_name: string | null;
  email: string | null;
}

export interface GoalRow {
  id: string;
  month: ISODate;
  profit_target: string | null;
  sales_target: number | null;
  currency: Currency;
  created_at: string;
  updated_at: string;
}

/** Select lists that cast numeric → text so money never passes through floats. */
export const PRODUCT_COLUMNS =
  "id,name,image_path,category_id,brand,condition,currency,eur_rate::text,retail_price::text,purchase_price::text,expected_price::text,sale_price::text,sale_currency,sale_eur_rate::text,purchase_date,listing_date,sale_date,purchase_source,platform_id,status,notes,archived_at,created_at,updated_at";
export const EXPENSE_COLUMNS = "id,product_id,name,amount::text,currency,eur_rate::text,expense_date,description,created_at,updated_at";
export const PRODUCT_WITH_EXPENSES = `${PRODUCT_COLUMNS},product_expenses(${EXPENSE_COLUMNS})`;
export const CATEGORY_COLUMNS = "id,name,color,icon,sort_order,archived_at,created_at,updated_at";
export const PLATFORM_COLUMNS = "id,name,sort_order,archived_at,created_at,updated_at";
export const SETTINGS_COLUMNS = "base_currency,default_currency,eur_rate::text,language,theme";
export const GOAL_COLUMNS = "id,month,profit_target::text,sales_target,currency,created_at,updated_at";
