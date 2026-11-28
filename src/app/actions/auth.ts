"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { fail, ok, zodFail, type ActionResult } from "@/lib/actions";

const credentials = z.object({
  email: z.email({ error: "validation.invalidEmail" }).max(200),
  password: z.string().min(8, { error: "validation.passwordShort" }).max(200),
});

function safeNext(next: unknown): string {
  // Only allow internal relative paths to prevent open redirects.
  return typeof next === "string" && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/";
}

export async function signIn(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const parsed = credentials.safeParse({ email: fd.get("email"), password: fd.get("password") });
  if (!parsed.success) return fail("auth.invalidCredentials");
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return fail("auth.invalidCredentials");
  redirect(safeNext(fd.get("next")));
}

export async function registrationOpen(): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("registration_open");
  if (error) return false;
  return data === true;
}

export async function signUpOwner(_prev: ActionResult<{ confirm: boolean }> | null, fd: FormData): Promise<ActionResult<{ confirm: boolean }>> {
  const parsed = credentials.extend({ display_name: z.string().trim().max(80).optional() }).safeParse({
    email: fd.get("email"),
    password: fd.get("password"),
    display_name: fd.get("display_name") ?? undefined,
  });
  if (!parsed.success) return zodFail(parsed.error);
  if (!(await registrationOpen())) return fail("auth.setupClosed");

  const h = await headers();
  const origin = process.env.NEXT_PUBLIC_SITE_URL || h.get("origin") || `https://${h.get("host")}`;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: { emailRedirectTo: `${origin}/auth/confirm`, data: { display_name: parsed.data.display_name ?? "" } },
  });
  if (error) {
    // The database trigger rejects any second account.
    if (/closed|database error/i.test(error.message)) return fail("auth.setupClosed");
    // Never surface raw (English) provider messages; map to localized keys.
    if (/password/i.test(error.message)) return fail("validation.passwordShort", { password: "validation.passwordShort" });
    if (/email/i.test(error.message)) return fail("validation.invalidEmail", { email: "validation.invalidEmail" });
    return fail("common.unexpectedError");
  }
  if (data.session) redirect("/");
  return ok({ confirm: true });
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
