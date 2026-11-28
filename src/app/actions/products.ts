"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser, type Supabase } from "@/lib/supabase/server";
import { IMAGE_BUCKET } from "@/lib/env";
import { centsToDecimal, rateToDecimal, parseRate } from "@/lib/money";
import { todayISO } from "@/lib/dates";
import { dbFail, fail, ok, zodFail, type ActionResult } from "@/lib/actions";
import { expenseInput, formToObject, productInput, saleInput, uuid, type ExpenseInput, type ProductInput } from "@/lib/validation";
import { PRODUCT_COLUMNS, type ProductRow } from "@/lib/types";
import { getSettings } from "@/lib/data";
import { getDict } from "@/lib/i18n";

const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const IMAGE_TYPES: Record<string, string> = { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png" };

function refresh() {
  revalidatePath("/", "layout");
}

function productPayload(d: ProductInput) {
  const sold = d.status === "sold";
  return {
    name: d.name,
    category_id: d.category_id,
    brand: d.brand,
    condition: d.condition,
    currency: d.currency,
    eur_rate: rateToDecimal(d.eur_rate),
    retail_price: d.retail_price === null ? null : centsToDecimal(d.retail_price),
    purchase_price: centsToDecimal(d.purchase_price),
    expected_price: d.expected_price === null ? null : centsToDecimal(d.expected_price),
    purchase_date: d.purchase_date,
    listing_date: d.listing_date,
    purchase_source: d.purchase_source,
    platform_id: d.platform_id,
    status: d.status,
    notes: d.notes,
    // Sale data only exists for sold products (enforced by a DB constraint as well).
    sale_price: sold && d.sale_price !== null ? centsToDecimal(d.sale_price) : null,
    sale_currency: sold ? (d.sale_currency ?? null) : null,
    sale_eur_rate: sold ? rateToDecimal(parseRate(d.sale_eur_rate ?? null) ?? d.eur_rate) : null,
    sale_date: sold ? d.sale_date : null,
  };
}

function expensePayload(userId: string, productId: string, e: ExpenseInput) {
  return {
    user_id: userId,
    product_id: productId,
    name: e.name,
    amount: centsToDecimal(e.amount),
    currency: e.currency,
    eur_rate: rateToDecimal(e.eur_rate),
    expense_date: e.expense_date,
    description: e.description,
  };
}

/** Validates and uploads an image file. Returns the storage path. */
async function uploadImage(supabase: Supabase, userId: string, file: File): Promise<string | { error: string }> {
  const ext = IMAGE_TYPES[file.type];
  if (!ext) return { error: "product.imageError" };
  if (file.size > MAX_IMAGE_BYTES) return { error: "product.imageError" };
  const path = `${userId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(IMAGE_BUCKET).upload(path, file, { contentType: file.type, cacheControl: "31536000", upsert: false });
  if (error) {
    console.error("[storage] upload", error.message);
    return { error: "common.unexpectedError" };
  }
  return path;
}

async function removeImage(supabase: Supabase, path: string | null) {
  if (!path) return;
  const { error } = await supabase.storage.from(IMAGE_BUCKET).remove([path]);
  if (error) console.error("[storage] remove", error.message);
}

function getImageFile(fd: FormData): File | null {
  const f = fd.get("image");
  return f instanceof File && f.size > 0 ? f : null;
}

function parseExpenses(raw: string | undefined) {
  if (!raw) return { ok: true as const, data: [] as ExpenseInput[] };
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { ok: false as const };
  }
  const r = z.array(expenseInput).max(50).safeParse(json);
  return r.success ? { ok: true as const, data: r.data } : { ok: false as const, error: r.error };
}

export async function createProduct(fd: FormData): Promise<ActionResult<{ id: string }>> {
  const { supabase, userId } = await requireUser();
  const raw = formToObject(fd);
  const parsed = productInput.safeParse(raw);
  if (!parsed.success) return zodFail(parsed.error);
  const expenses = parseExpenses(raw.expenses);
  if (!expenses.ok) return expenses.error ? zodFail(expenses.error) : fail("validation.invalid");

  let imagePath: string | null = null;
  const file = getImageFile(fd);
  if (file) {
    const up = await uploadImage(supabase, userId, file);
    if (typeof up !== "string") return fail(up.error);
    imagePath = up;
  }

  const { data, error } = await supabase
    .from("products")
    .insert({ ...productPayload(parsed.data), user_id: userId, image_path: imagePath })
    .select("id")
    .single<{ id: string }>();
  if (error || !data) {
    await removeImage(supabase, imagePath);
    return dbFail(error);
  }

  if (expenses.data.length) {
    const { error: expError } = await supabase.from("product_expenses").insert(expenses.data.map((e) => expensePayload(userId, data.id, e)));
    if (expError) {
      // Compensate so a half-saved product never remains.
      await supabase.from("products").delete().eq("id", data.id);
      await removeImage(supabase, imagePath);
      return dbFail(expError);
    }
  }
  refresh();
  return ok({ id: data.id });
}

export async function updateProduct(id: string, fd: FormData): Promise<ActionResult<{ id: string }>> {
  const { supabase, userId } = await requireUser();
  if (!uuid.safeParse(id).success) return fail("common.notFound");
  const raw = formToObject(fd);
  const parsed = productInput.safeParse(raw);
  if (!parsed.success) return zodFail(parsed.error);

  const { data: existing } = await supabase.from("products").select("id,image_path").eq("id", id).maybeSingle<{ id: string; image_path: string | null }>();
  if (!existing) return fail("common.notFound");

  let imagePath = existing.image_path;
  let uploaded: string | null = null;
  const file = getImageFile(fd);
  if (file) {
    const up = await uploadImage(supabase, userId, file);
    if (typeof up !== "string") return fail(up.error);
    uploaded = imagePath = up;
  } else if (raw.remove_image === "1") {
    imagePath = null;
  }

  const { error } = await supabase.from("products").update({ ...productPayload(parsed.data), image_path: imagePath }).eq("id", id);
  if (error) {
    await removeImage(supabase, uploaded);
    return dbFail(error);
  }
  // Old file is no longer referenced → delete it.
  if (existing.image_path && existing.image_path !== imagePath) await removeImage(supabase, existing.image_path);
  refresh();
  return ok({ id });
}

export async function duplicateProduct(id: string): Promise<ActionResult<{ id: string }>> {
  const { supabase, userId } = await requireUser();
  if (!uuid.safeParse(id).success) return fail("common.notFound");
  const { data: src } = await supabase.from("products").select(PRODUCT_COLUMNS).eq("id", id).maybeSingle<ProductRow>();
  if (!src) return fail("common.notFound");

  let imagePath: string | null = null;
  if (src.image_path) {
    const ext = src.image_path.split(".").pop() ?? "webp";
    const target = `${userId}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from(IMAGE_BUCKET).copy(src.image_path, target);
    if (!error) imagePath = target;
  }

  const { data, error } = await supabase
    .from("products")
    .insert({
      user_id: userId,
      name: `${src.name} (${getDict((await getSettings()).language).common.copy})`.slice(0, 200),
      image_path: imagePath,
      category_id: src.category_id,
      brand: src.brand,
      condition: src.condition,
      currency: src.currency,
      eur_rate: src.eur_rate,
      retail_price: src.retail_price,
      purchase_price: src.purchase_price,
      expected_price: src.expected_price,
      purchase_date: todayISO(),
      purchase_source: src.purchase_source,
      platform_id: src.platform_id,
      status: "purchased",
      notes: src.notes,
    })
    .select("id")
    .single<{ id: string }>();
  if (error || !data) {
    await removeImage(supabase, imagePath);
    return dbFail(error);
  }
  refresh();
  return ok({ id: data.id });
}

export async function setProductArchived(id: string, archived: boolean): Promise<ActionResult> {
  const { supabase } = await requireUser();
  if (!uuid.safeParse(id).success) return fail("common.notFound");
  const { error } = await supabase.from("products").update({ archived_at: archived ? new Date().toISOString() : null }).eq("id", id);
  if (error) return dbFail(error);
  refresh();
  return ok();
}

export async function deleteProduct(id: string): Promise<ActionResult> {
  const { supabase } = await requireUser();
  if (!uuid.safeParse(id).success) return fail("common.notFound");
  const { data: existing } = await supabase.from("products").select("image_path").eq("id", id).maybeSingle<{ image_path: string | null }>();
  if (!existing) return fail("common.notFound");
  const { error } = await supabase.from("products").delete().eq("id", id);
  if (error) return dbFail(error);
  await removeImage(supabase, existing.image_path);
  refresh();
  return ok();
}

export async function markProductSold(input: unknown): Promise<ActionResult> {
  const { supabase } = await requireUser();
  const parsed = saleInput.safeParse(input);
  if (!parsed.success) return zodFail(parsed.error);
  const d = parsed.data;
  const { data: product } = await supabase.from("products").select("purchase_date").eq("id", d.product_id).maybeSingle<{ purchase_date: string }>();
  if (!product) return fail("common.notFound");
  if (d.sale_date < product.purchase_date) return fail("validation.invalid", { sale_date: "validation.saleBeforePurchase" });

  const { error } = await supabase.rpc("mark_product_sold", {
    p_product_id: d.product_id,
    p_sale_price: centsToDecimal(d.sale_price),
    p_sale_currency: d.sale_currency,
    p_sale_eur_rate: rateToDecimal(d.sale_eur_rate),
    p_sale_date: d.sale_date,
    p_platform_id: d.platform_id,
    p_expenses: d.expenses.map((e) => ({
      name: e.name,
      amount: centsToDecimal(e.amount),
      currency: e.currency,
      eur_rate: rateToDecimal(e.eur_rate),
      expense_date: e.expense_date,
      description: e.description ?? "",
    })),
  });
  if (error) return dbFail(error);
  refresh();
  return ok();
}

export async function revertSale(id: string): Promise<ActionResult> {
  const { supabase } = await requireUser();
  if (!uuid.safeParse(id).success) return fail("common.notFound");
  const { error } = await supabase
    .from("products")
    .update({ status: "listed", sale_price: null, sale_currency: null, sale_eur_rate: null, sale_date: null })
    .eq("id", id);
  if (error) return dbFail(error);
  refresh();
  return ok();
}

// ---------- Expenses ---------------------------------------------------

export async function addExpense(productId: string, input: unknown): Promise<ActionResult> {
  const { supabase, userId } = await requireUser();
  if (!uuid.safeParse(productId).success) return fail("common.notFound");
  const parsed = expenseInput.safeParse(input);
  if (!parsed.success) return zodFail(parsed.error);
  const { error } = await supabase.from("product_expenses").insert(expensePayload(userId, productId, parsed.data));
  if (error) return dbFail(error);
  refresh();
  return ok();
}

export async function updateExpense(expenseId: string, input: unknown): Promise<ActionResult> {
  const { supabase } = await requireUser();
  if (!uuid.safeParse(expenseId).success) return fail("common.notFound");
  const parsed = expenseInput.safeParse(input);
  if (!parsed.success) return zodFail(parsed.error);
  const e = parsed.data;
  const { error } = await supabase
    .from("product_expenses")
    .update({ name: e.name, amount: centsToDecimal(e.amount), currency: e.currency, eur_rate: rateToDecimal(e.eur_rate), expense_date: e.expense_date, description: e.description })
    .eq("id", expenseId);
  if (error) return dbFail(error);
  refresh();
  return ok();
}

export async function deleteExpense(expenseId: string): Promise<ActionResult> {
  const { supabase } = await requireUser();
  if (!uuid.safeParse(expenseId).success) return fail("common.notFound");
  const { error } = await supabase.from("product_expenses").delete().eq("id", expenseId);
  if (error) return dbFail(error);
  refresh();
  return ok();
}
