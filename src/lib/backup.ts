import { z } from "zod";
import { CONDITIONS, STATUSES } from "@/lib/types";

export const BACKUP_FORMAT = "resell-backup";
export const BACKUP_VERSION = 1;

const decimal = z.string().regex(/^\d{1,12}(\.\d{1,2})?$/, "invalid amount");
const rate = z.string().regex(/^\d{1,6}(\.\d{1,6})?$/, "invalid rate");
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "invalid date");
const ts = z.string().min(10).max(40);
const cur = z.enum(["RSD", "EUR"]);

const category = z.object({
  id: z.uuid(),
  name: z.string().trim().min(1).max(60),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  icon: z.string().min(1).max(40),
  sort_order: z.number().int(),
  archived_at: ts.nullable(),
  created_at: ts,
  updated_at: ts,
});

const platform = z.object({
  id: z.uuid(),
  name: z.string().trim().min(1).max(60),
  sort_order: z.number().int(),
  archived_at: ts.nullable(),
  created_at: ts,
  updated_at: ts,
});

const product = z
  .object({
    id: z.uuid(),
    name: z.string().trim().min(1).max(200),
    image_path: z.string().max(300).nullable(),
    category_id: z.uuid(),
    brand: z.string().max(100).nullable(),
    condition: z.enum(CONDITIONS),
    currency: cur,
    eur_rate: rate,
    retail_price: decimal.nullable(),
    purchase_price: decimal,
    expected_price: decimal.nullable(),
    sale_price: decimal.nullable(),
    sale_currency: cur.nullable(),
    sale_eur_rate: rate.nullable(),
    purchase_date: date,
    listing_date: date.nullable(),
    sale_date: date.nullable(),
    purchase_source: z.string().max(120).nullable(),
    platform_id: z.uuid().nullable(),
    status: z.enum(STATUSES),
    notes: z.string().max(5000).nullable(),
    archived_at: ts.nullable(),
    created_at: ts,
    updated_at: ts,
  })
  .refine(
    (p) =>
      p.status === "sold"
        ? p.sale_price !== null && p.sale_date !== null && p.sale_currency !== null && p.sale_eur_rate !== null
        : p.sale_price === null && p.sale_date === null && p.sale_currency === null && p.sale_eur_rate === null,
    "sale data inconsistent with status",
  );

const expense = z.object({
  id: z.uuid(),
  product_id: z.uuid(),
  name: z.string().trim().min(1).max(100),
  amount: decimal,
  currency: cur,
  eur_rate: rate,
  expense_date: date,
  description: z.string().max(1000).nullable(),
  created_at: ts,
  updated_at: ts,
});

const goal = z.object({
  id: z.uuid(),
  month: date.refine((d) => d.endsWith("-01"), "month must be first day"),
  profit_target: decimal.nullable(),
  sales_target: z.number().int().min(0).nullable(),
  currency: cur,
  created_at: ts,
  updated_at: ts,
});

const settings = z.object({
  base_currency: cur,
  default_currency: cur,
  eur_rate: rate,
  language: z.enum(["en", "sr"]),
  theme: z.enum(["light", "dark", "system"]),
});

export const backupSchema = z
  .object({
    format: z.literal(BACKUP_FORMAT),
    version: z.literal(BACKUP_VERSION),
    exported_at: z.string(),
    settings: settings.nullable(),
    categories: z.array(category).max(10_000),
    platforms: z.array(platform).max(10_000),
    products: z.array(product).max(100_000),
    product_expenses: z.array(expense).max(500_000),
    monthly_goals: z.array(goal).max(10_000),
  })
  .superRefine((b, ctx) => {
    // Referential integrity, so the transactional restore can't fail half-way.
    const cats = new Set(b.categories.map((c) => c.id));
    const plats = new Set(b.platforms.map((p) => p.id));
    const prods = new Set(b.products.map((p) => p.id));
    if (cats.size !== b.categories.length || plats.size !== b.platforms.length || prods.size !== b.products.length) {
      ctx.addIssue({ code: "custom", message: "duplicate ids" });
    }
    const lower = (xs: { name: string }[]) => new Set(xs.map((x) => x.name.trim().toLowerCase())).size === xs.length;
    if (!lower(b.categories) || !lower(b.platforms)) ctx.addIssue({ code: "custom", message: "duplicate names" });
    b.products.forEach((p, i) => {
      if (!cats.has(p.category_id)) ctx.addIssue({ code: "custom", path: ["products", i, "category_id"], message: "unknown category" });
      if (p.platform_id && !plats.has(p.platform_id)) ctx.addIssue({ code: "custom", path: ["products", i, "platform_id"], message: "unknown platform" });
      if (p.sale_date && p.sale_date < p.purchase_date) ctx.addIssue({ code: "custom", path: ["products", i, "sale_date"], message: "sale before purchase" });
    });
    b.product_expenses.forEach((e, i) => {
      if (!prods.has(e.product_id)) ctx.addIssue({ code: "custom", path: ["product_expenses", i, "product_id"], message: "unknown product" });
    });
    if (new Set(b.monthly_goals.map((g) => g.month)).size !== b.monthly_goals.length) ctx.addIssue({ code: "custom", message: "duplicate goal months" });
  });

export type Backup = z.infer<typeof backupSchema>;

export function describeBackupError(err: z.ZodError): string {
  const first = err.issues[0];
  if (!first) return "unknown error";
  const path = first.path.length ? `${first.path.join(".")}: ` : "";
  return `${path}${first.message}`;
}
