import { z } from "zod";
import { parseAmount, parseRate, CURRENCIES } from "@/lib/money";
import { isISODate } from "@/lib/dates";
import { CONDITIONS, STATUSES } from "@/lib/types";

const V = {
  required: "validation.required",
  amount: "validation.invalidAmount",
  date: "validation.invalidDate",
  rate: "validation.invalidRate",
  tooLong: "validation.tooLong",
  color: "validation.invalidColor",
} as const;

/** Text from a form: trimmed, empty → null. */
export const optText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { error: V.tooLong })
    .nullish()
    .transform((v) => (v ? v : null));

export const reqText = (max: number) => z.string({ error: V.required }).trim().min(1, { error: V.required }).max(max, { error: V.tooLong });

/** Money in minor units. */
export const moneyOpt = z
  .union([z.string(), z.number()])
  .nullish()
  .transform((v, ctx) => {
    if (v === null || v === undefined || (typeof v === "string" && v.trim() === "")) return null;
    const c = parseAmount(v);
    if (c === null || c < 0) {
      ctx.addIssue({ code: "custom", message: V.amount });
      return z.NEVER;
    }
    return c;
  });

export const moneyReq = moneyOpt.transform((v, ctx) => {
  if (v === null) {
    ctx.addIssue({ code: "custom", message: V.required });
    return z.NEVER;
  }
  return v;
});

export const rateReq = z.union([z.string(), z.number()]).transform((v, ctx) => {
  const r = parseRate(v);
  if (r === null) {
    ctx.addIssue({ code: "custom", message: V.rate });
    return z.NEVER;
  }
  return r;
});

export const dateReq = z.string({ error: V.required }).refine(isISODate, { error: V.date });
export const dateOpt = z
  .string()
  .nullish()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || isISODate(v), { error: V.date });

export const uuid = z.uuid();
export const uuidOpt = z
  .string()
  .nullish()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || z.uuid().safeParse(v).success, { error: V.required });

export const currency = z.enum(CURRENCIES);
export const condition = z.enum(CONDITIONS);
export const status = z.enum(STATUSES);

export const expenseInput = z.object({
  name: reqText(100),
  amount: moneyReq,
  currency,
  eur_rate: rateReq,
  expense_date: dateReq,
  description: optText(1000),
});
export type ExpenseInput = z.infer<typeof expenseInput>;

export const productInput = z
  .object({
    name: reqText(200),
    category_id: z.uuid({ error: V.required }),
    brand: optText(100),
    condition,
    currency,
    eur_rate: rateReq,
    retail_price: moneyOpt,
    purchase_price: moneyReq,
    expected_price: moneyOpt,
    purchase_date: dateReq,
    listing_date: dateOpt,
    purchase_source: optText(120),
    platform_id: uuidOpt,
    status,
    notes: optText(5000),
    // Sale data — required only when status = sold.
    sale_price: moneyOpt,
    sale_currency: currency.nullish(),
    sale_eur_rate: z.union([z.string(), z.number()]).nullish(),
    sale_date: dateOpt,
  })
  .superRefine((d, ctx) => {
    if (d.status === "sold") {
      if (d.sale_price === null) ctx.addIssue({ code: "custom", path: ["sale_price"], message: V.required });
      if (!d.sale_date) ctx.addIssue({ code: "custom", path: ["sale_date"], message: V.required });
      if (d.sale_currency !== "RSD" && d.sale_currency !== "EUR") ctx.addIssue({ code: "custom", path: ["sale_currency"], message: V.required });
      if (parseRate(d.sale_eur_rate ?? null) === null) ctx.addIssue({ code: "custom", path: ["sale_eur_rate"], message: V.rate });
    }
    if (d.sale_date && d.sale_date < d.purchase_date) ctx.addIssue({ code: "custom", path: ["sale_date"], message: "validation.saleBeforePurchase" });
  });
export type ProductInput = z.infer<typeof productInput>;

export const saleInput = z.object({
  product_id: z.uuid(),
  sale_price: moneyReq,
  sale_currency: currency,
  sale_eur_rate: rateReq,
  sale_date: dateReq,
  platform_id: uuidOpt,
  expenses: z.array(expenseInput).max(50).default([]),
});

export const categoryInput = z.object({
  name: reqText(60),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, { error: V.color }),
  icon: z.string().min(1).max(40),
});

export const platformInput = z.object({ name: reqText(60) });

export const settingsInput = z.object({
  base_currency: currency,
  default_currency: currency,
  eur_rate: rateReq,
  language: z.enum(["en", "sr"]),
  theme: z.enum(["light", "dark", "system"]),
});

export const goalInput = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/, { error: V.date }),
  profit_target: moneyOpt,
  sales_target: z
    .union([z.string(), z.number()])
    .nullish()
    .transform((v, ctx) => {
      if (v === null || v === undefined || v === "") return null;
      const n = Number(v);
      if (!Number.isInteger(n) || n < 0 || n > 100000) {
        ctx.addIssue({ code: "custom", message: V.amount });
        return z.NEVER;
      }
      return n;
    }),
  currency,
});

/** Read a FormData into a plain object of strings (files are handled separately). */
export function formToObject(fd: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of fd.entries()) if (typeof v === "string") out[k] = v;
  return out;
}
