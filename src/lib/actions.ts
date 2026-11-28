import type { z } from "zod";

/** Errors are i18n keys ("validation.required") or plain messages; the client translates keys. */
export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

export function ok<T>(data: T): ActionResult<T>;
export function ok(): ActionResult<undefined>;
export function ok<T>(data?: T): ActionResult<T | undefined> {
  return { ok: true, data };
}

export function fail(error: string, fieldErrors?: Record<string, string>): { ok: false; error: string; fieldErrors?: Record<string, string> } {
  return { ok: false, error, fieldErrors };
}

export function zodFail(err: z.ZodError) {
  const fieldErrors: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = issue.path.join(".") || "_";
    if (!fieldErrors[key]) fieldErrors[key] = issue.message.startsWith("validation.") ? issue.message : "validation.invalid";
  }
  return fail("validation.invalid", fieldErrors);
}

/** Map common Postgres / PostgREST error codes to friendly keys. */
export function dbFail(error: { code?: string; message: string } | null, fallback = "common.unexpectedError") {
  if (!error) return fail(fallback);
  if (error.code === "23505") return fail("duplicate");
  if (error.code === "23503") return fail("inUse");
  if (error.code === "23514") return fail("validation.invalid");
  console.error("[db]", error.code, error.message);
  return fail(fallback);
}
