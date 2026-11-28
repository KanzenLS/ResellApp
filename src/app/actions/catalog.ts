"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/supabase/server";
import { dbFail, fail, ok, zodFail, type ActionResult } from "@/lib/actions";
import { categoryInput, platformInput, uuid } from "@/lib/validation";
import { CATEGORY_COLUMNS, PLATFORM_COLUMNS, type CategoryRow, type PlatformRow } from "@/lib/types";

function refresh() {
  revalidatePath("/", "layout");
}

function mapDb(prefix: "categories" | "platforms", error: { code?: string; message: string }) {
  const r = dbFail(error);
  if (r.error === "duplicate") return fail(`${prefix}.duplicate`, { name: `${prefix}.duplicate` });
  if (r.error === "inUse") return fail(`${prefix}.inUse`);
  return r;
}

// ---------- Categories -------------------------------------------------

export async function createCategory(input: unknown): Promise<ActionResult<CategoryRow>> {
  const { supabase, userId } = await requireUser();
  const parsed = categoryInput.safeParse(input);
  if (!parsed.success) return zodFail(parsed.error);
  const { count } = await supabase.from("categories").select("id", { count: "exact", head: true });
  const { data, error } = await supabase
    .from("categories")
    .insert({ ...parsed.data, user_id: userId, sort_order: (count ?? 0) + 1 })
    .select(CATEGORY_COLUMNS)
    .single<CategoryRow>();
  if (error || !data) return error ? mapDb("categories", error) : fail("common.unexpectedError");
  refresh();
  return ok(data);
}

export async function updateCategory(id: string, input: unknown): Promise<ActionResult> {
  const { supabase } = await requireUser();
  if (!uuid.safeParse(id).success) return fail("common.notFound");
  const parsed = categoryInput.safeParse(input);
  if (!parsed.success) return zodFail(parsed.error);
  const { error } = await supabase.from("categories").update(parsed.data).eq("id", id);
  if (error) return mapDb("categories", error);
  refresh();
  return ok();
}

export async function setCategoryArchived(id: string, archived: boolean): Promise<ActionResult> {
  const { supabase } = await requireUser();
  if (!uuid.safeParse(id).success) return fail("common.notFound");
  const { error } = await supabase.from("categories").update({ archived_at: archived ? new Date().toISOString() : null }).eq("id", id);
  if (error) return mapDb("categories", error);
  refresh();
  return ok();
}

export async function deleteCategory(id: string): Promise<ActionResult> {
  const { supabase } = await requireUser();
  if (!uuid.safeParse(id).success) return fail("common.notFound");
  const { error } = await supabase.from("categories").delete().eq("id", id);
  if (error) return mapDb("categories", error);
  refresh();
  return ok();
}

// ---------- Platforms --------------------------------------------------

export async function createPlatform(input: unknown): Promise<ActionResult<PlatformRow>> {
  const { supabase, userId } = await requireUser();
  const parsed = platformInput.safeParse(input);
  if (!parsed.success) return zodFail(parsed.error);
  const { count } = await supabase.from("platforms").select("id", { count: "exact", head: true });
  const { data, error } = await supabase
    .from("platforms")
    .insert({ ...parsed.data, user_id: userId, sort_order: (count ?? 0) + 1 })
    .select(PLATFORM_COLUMNS)
    .single<PlatformRow>();
  if (error || !data) return error ? mapDb("platforms", error) : fail("common.unexpectedError");
  refresh();
  return ok(data);
}

export async function updatePlatform(id: string, input: unknown): Promise<ActionResult> {
  const { supabase } = await requireUser();
  if (!uuid.safeParse(id).success) return fail("common.notFound");
  const parsed = platformInput.safeParse(input);
  if (!parsed.success) return zodFail(parsed.error);
  const { error } = await supabase.from("platforms").update(parsed.data).eq("id", id);
  if (error) return mapDb("platforms", error);
  refresh();
  return ok();
}

export async function setPlatformArchived(id: string, archived: boolean): Promise<ActionResult> {
  const { supabase } = await requireUser();
  if (!uuid.safeParse(id).success) return fail("common.notFound");
  const { error } = await supabase.from("platforms").update({ archived_at: archived ? new Date().toISOString() : null }).eq("id", id);
  if (error) return mapDb("platforms", error);
  refresh();
  return ok();
}

export async function deletePlatform(id: string): Promise<ActionResult> {
  const { supabase } = await requireUser();
  if (!uuid.safeParse(id).success) return fail("common.notFound");
  const { error } = await supabase.from("platforms").delete().eq("id", id);
  if (error) return mapDb("platforms", error);
  refresh();
  return ok();
}
