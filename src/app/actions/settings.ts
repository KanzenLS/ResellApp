"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { requireUser } from "@/lib/supabase/server";
import { dbFail, fail, ok, zodFail, type ActionResult } from "@/lib/actions";
import { goalInput, settingsInput, uuid } from "@/lib/validation";
import { centsToDecimal, rateToDecimal } from "@/lib/money";

function refresh() {
  revalidatePath("/", "layout");
}

export async function updateProfile(input: unknown): Promise<ActionResult> {
  const { supabase, userId } = await requireUser();
  const parsed = z.object({ display_name: z.string().trim().max(80, { error: "validation.tooLong" }) }).safeParse(input);
  if (!parsed.success) return zodFail(parsed.error);
  const { error } = await supabase.from("profiles").update({ display_name: parsed.data.display_name || null }).eq("id", userId);
  if (error) return dbFail(error);
  refresh();
  return ok();
}

export async function changePassword(input: unknown): Promise<ActionResult> {
  const { supabase } = await requireUser();
  const parsed = z.object({ password: z.string().min(8, { error: "validation.passwordShort" }).max(200) }).safeParse(input);
  if (!parsed.success) return zodFail(parsed.error);
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return fail(/password/i.test(error.message) ? "validation.passwordShort" : "common.unexpectedError");
  return ok();
}

export async function updatePreferences(input: unknown): Promise<ActionResult> {
  const { supabase, userId } = await requireUser();
  const parsed = settingsInput.safeParse(input);
  if (!parsed.success) return zodFail(parsed.error);
  const d = parsed.data;
  const { error } = await supabase
    .from("user_settings")
    .upsert({ user_id: userId, base_currency: d.base_currency, default_currency: d.default_currency, eur_rate: rateToDecimal(d.eur_rate), language: d.language, theme: d.theme });
  if (error) return dbFail(error);
  // Mirrors the language for pages rendered before sign-in (login, offline).
  (await cookies()).set("resell-lang", d.language, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  refresh();
  return ok();
}

export async function saveGoal(input: unknown): Promise<ActionResult> {
  const { supabase, userId } = await requireUser();
  const parsed = goalInput.safeParse(input);
  if (!parsed.success) return zodFail(parsed.error);
  const d = parsed.data;
  const { error } = await supabase.from("monthly_goals").upsert(
    {
      user_id: userId,
      month: `${d.month}-01`,
      profit_target: d.profit_target === null ? null : centsToDecimal(d.profit_target),
      sales_target: d.sales_target,
      currency: d.currency,
    },
    { onConflict: "user_id,month" },
  );
  if (error) return dbFail(error);
  refresh();
  return ok();
}

export async function deleteGoal(id: string): Promise<ActionResult> {
  const { supabase } = await requireUser();
  if (!uuid.safeParse(id).success) return fail("common.notFound");
  const { error } = await supabase.from("monthly_goals").delete().eq("id", id);
  if (error) return dbFail(error);
  refresh();
  return ok();
}
