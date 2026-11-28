import { NextResponse, type NextRequest } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { loadDataset } from "@/lib/data";
import { getDict } from "@/lib/i18n";
import { todayISO } from "@/lib/dates";
import { buildTable, EXPORT_DATASETS, toCSV, toXLSX, type ExportDataset } from "@/lib/export";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  if (!(await getUser())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const dataset = request.nextUrl.searchParams.get("dataset") as ExportDataset;
  const format = request.nextUrl.searchParams.get("format");
  if (!EXPORT_DATASETS.includes(dataset) || (format !== "csv" && format !== "xlsx")) {
    return NextResponse.json({ error: "Invalid export request" }, { status: 400 });
  }
  const ds = await loadDataset();
  const table = buildTable(ds, dataset, getDict(ds.settings.language));
  const filename = `resell-${dataset}-${todayISO()}.${format}`;
  const headers = {
    "Content-Disposition": `attachment; filename="${filename}"`,
    "Cache-Control": "private, no-store",
  };
  if (format === "csv") {
    return new NextResponse(toCSV(table), { headers: { ...headers, "Content-Type": "text/csv; charset=utf-8" } });
  }
  const buf = await toXLSX(table);
  return new NextResponse(buf, { headers: { ...headers, "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" } });
}
