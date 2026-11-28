import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { getCategories, getGoals, getPlatforms, getProductRows, getSettings } from "@/lib/data";
import { todayISO } from "@/lib/dates";
import { BACKUP_FORMAT, BACKUP_VERSION, type Backup } from "@/lib/backup";

export const runtime = "nodejs";

export async function GET() {
  if (!(await getUser())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const [settings, categories, platforms, rows, goals] = await Promise.all([getSettings(), getCategories(), getPlatforms(), getProductRows(), getGoals()]);

  const backup: Backup = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exported_at: new Date().toISOString(),
    settings,
    categories,
    platforms,
    products: rows.map(({ product_expenses: _expenses, ...p }) => p),
    product_expenses: rows.flatMap((r) => r.product_expenses),
    monthly_goals: goals,
  };
  return new NextResponse(JSON.stringify(backup, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="resell-backup-${todayISO()}.json"`,
      "Cache-Control": "private, no-store",
    },
  });
}
