"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/supabase/server";
import { IMAGE_BUCKET } from "@/lib/env";
import { dbFail, fail, ok, type ActionResult } from "@/lib/actions";
import { backupSchema, describeBackupError } from "@/lib/backup";

const MAX_BACKUP_CHARS = 3_500_000;

export async function restoreBackup(json: string): Promise<ActionResult> {
  const { supabase } = await requireUser();
  if (typeof json !== "string" || json.length > MAX_BACKUP_CHARS) return fail("data.invalidBackup", { msg: "file too large" });
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return fail("data.invalidBackup", { msg: "not valid JSON" });
  }
  // Server-side validation — never trust the client-side preview check.
  const parsed = backupSchema.safeParse(raw);
  if (!parsed.success) return fail("data.invalidBackup", { msg: describeBackupError(parsed.error) });

  const { error } = await supabase.rpc("restore_backup", { p_backup: parsed.data });
  if (error) return dbFail(error);
  revalidatePath("/", "layout");
  return ok();
}

/** Deletes files in the owner's storage folder that no product references. */
export async function cleanupStorage(): Promise<ActionResult<{ removed: number }>> {
  const { supabase, userId } = await requireUser();
  const { data: rows, error } = await supabase.from("products").select("image_path").not("image_path", "is", null).returns<{ image_path: string }[]>();
  if (error) return dbFail(error);
  const used = new Set(rows.map((r) => r.image_path));

  const orphans: string[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data: files, error: listError } = await supabase.storage.from(IMAGE_BUCKET).list(userId, { limit: 1000, offset });
    if (listError) return fail("common.unexpectedError");
    for (const f of files ?? []) {
      if (!f.id) continue; // folder placeholder
      const path = `${userId}/${f.name}`;
      if (!used.has(path)) orphans.push(path);
    }
    if (!files || files.length < 1000) break;
  }
  for (let i = 0; i < orphans.length; i += 500) {
    const { error: rmError } = await supabase.storage.from(IMAGE_BUCKET).remove(orphans.slice(i, i + 500));
    if (rmError) return fail("common.unexpectedError");
  }
  return ok({ removed: orphans.length });
}
