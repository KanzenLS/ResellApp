import "server-only";
import { centsToDecimal } from "@/lib/money";
import { categoryPerformance, earliestDate, platformPerformance, timeSeries } from "@/lib/finance";
import type { Dataset } from "@/lib/data";
import type { Dict } from "@/lib/i18n";

export const EXPORT_DATASETS = ["inventory", "sales", "expenses", "financial", "categories", "platforms"] as const;
export type ExportDataset = (typeof EXPORT_DATASETS)[number];

export type Cell = string | number | null;
export interface Column {
  header: string;
  kind?: "money" | "percent" | "int" | "text" | "date";
}
export interface Table {
  name: string;
  columns: Column[];
  rows: Cell[][];
}

const m = (c: number | null) => (c === null ? null : centsToDecimal(c));
const pct = (v: number | null) => (v === null ? null : Math.round(v * 100) / 100);

export function buildTable(ds: Dataset, dataset: ExportDataset, t: Dict): Table {
  const base = ds.settings.base_currency;
  const cat = new Map(ds.categories.map((c) => [c.id, c.name]));
  const plat = new Map(ds.platforms.map((p) => [p.id, p.name]));
  const rowById = new Map(ds.rows.map((r) => [r.id, r]));
  const cur = `(${base})`;

  switch (dataset) {
    case "inventory":
    case "sales": {
      const items = dataset === "sales" ? ds.products.filter((p) => p.sold) : ds.products;
      return {
        name: dataset === "sales" ? t.data.exportSales : t.data.exportInventory,
        columns: [
          { header: "ID" },
          { header: t.product.name },
          { header: t.product.category },
          { header: t.product.brand },
          { header: t.product.condition },
          { header: t.product.status },
          { header: t.common.archived },
          { header: t.product.purchaseDate, kind: "date" },
          { header: t.product.listingDate, kind: "date" },
          { header: t.product.saleDate, kind: "date" },
          { header: t.product.purchaseSource },
          { header: t.product.platform },
          { header: `${t.product.currency}` },
          { header: `${t.product.purchasePrice} (orig.)`, kind: "money" },
          { header: `${t.product.purchasePrice} ${cur}`, kind: "money" },
          { header: `${t.metrics.expenses} ${cur}`, kind: "money" },
          { header: `${t.metrics.totalInvestment} ${cur}`, kind: "money" },
          { header: `${t.product.retailPrice} ${cur}`, kind: "money" },
          { header: `${t.product.expectedPrice} ${cur}`, kind: "money" },
          { header: `${t.product.salePrice} ${cur}`, kind: "money" },
          { header: `${t.metrics.netProfit} ${cur}`, kind: "money" },
          { header: `${t.metrics.roi} %`, kind: "percent" },
          { header: `${t.metrics.margin} %`, kind: "percent" },
          { header: `${t.metrics.discount} %`, kind: "percent" },
          { header: `${t.common.expected} ${t.common.profit} ${cur}`, kind: "money" },
          { header: t.metrics.daysInInventory, kind: "int" },
          { header: t.product.notes },
        ],
        rows: items.map((p) => {
          const r = rowById.get(p.id)!;
          return [
            p.id,
            p.name,
            cat.get(p.categoryId) ?? "",
            p.brand,
            t.condition[p.condition],
            t.status[p.status],
            p.archived ? t.common.yes : t.common.no,
            p.purchaseDate,
            p.listingDate,
            p.saleDate,
            p.purchaseSource,
            p.platformId ? (plat.get(p.platformId) ?? "") : "",
            r.currency,
            r.purchase_price,
            m(p.purchase),
            m(p.expenses),
            m(p.investment),
            m(p.retail),
            m(p.expected),
            m(p.sale),
            m(p.profit),
            pct(p.roi),
            pct(p.margin),
            pct(p.discount),
            p.sold ? null : m(p.expectedProfit),
            p.daysInInventory,
            p.notes,
          ];
        }),
      };
    }
    case "expenses": {
      const rows = ds.rows.flatMap((r) =>
        r.product_expenses.map((e) => {
          const n = ds.expenses.find((x) => x.id === e.id);
          return [e.id, r.name, e.name, e.expense_date, e.currency, e.amount, e.eur_rate, n ? m(n.amount) : null, e.description] as Cell[];
        }),
      );
      rows.sort((a, b) => String(b[3]).localeCompare(String(a[3])));
      return {
        name: t.data.exportExpenses,
        columns: [
          { header: "ID" },
          { header: t.common.product },
          { header: t.expense.name },
          { header: t.expense.date, kind: "date" },
          { header: t.product.currency },
          { header: `${t.expense.amount} (orig.)`, kind: "money" },
          { header: t.product.exchangeRate },
          { header: `${t.expense.amount} ${cur}`, kind: "money" },
          { header: t.expense.description },
        ],
        rows,
      };
    }
    case "financial": {
      const from = earliestDate(ds.products, ds.expenses, ds.today);
      const series = timeSeries(ds.products, ds.expenses, from, ds.today, "month");
      return {
        name: t.data.exportFinancial,
        columns: [
          { header: t.goals.month },
          { header: t.metrics.sales, kind: "int" },
          { header: `${t.metrics.revenue} ${cur}`, kind: "money" },
          { header: `${t.metrics.totalCosts} ${cur}`, kind: "money" },
          { header: `${t.metrics.netProfit} ${cur}`, kind: "money" },
          { header: `${t.dashboard.moneyOut} ${cur}`, kind: "money" },
          { header: `${t.dashboard.moneyIn} ${cur}`, kind: "money" },
          { header: `${t.dashboard.netCash} ${cur}`, kind: "money" },
        ],
        rows: series.map((s) => [s.bucket.slice(0, 7), s.sales, m(s.revenue), m(s.cost), m(s.profit), m(s.cashOut), m(s.cashIn), m(s.cashIn - s.cashOut)]),
      };
    }
    case "categories":
    case "platforms": {
      const all = { from: null, to: null };
      const groups = dataset === "categories" ? categoryPerformance(ds.products, ds.categories, all) : platformPerformance(ds.products, ds.platforms, all);
      return {
        name: dataset === "categories" ? t.data.exportCategories : t.data.exportPlatforms,
        columns: [
          { header: t.common.name },
          { header: t.common.archived },
          { header: t.metrics.purchased, kind: "int" },
          { header: t.metrics.sold, kind: "int" },
          { header: `${t.metrics.revenue} ${cur}`, kind: "money" },
          { header: `${t.metrics.cost} ${cur}`, kind: "money" },
          { header: `${t.common.profit} ${cur}`, kind: "money" },
          { header: `${t.metrics.avgProfit} ${cur}`, kind: "money" },
          { header: `${t.metrics.roi} %`, kind: "percent" },
          { header: `${t.metrics.avgTimeToSell} (${t.common.days})`, kind: "int" },
          { header: `${t.metrics.sellThrough} %`, kind: "percent" },
          { header: `${t.metrics.salesShare} %`, kind: "percent" },
        ],
        rows: groups.map((g) => [
          g.name,
          g.archived ? t.common.yes : t.common.no,
          g.purchased,
          g.sold,
          m(g.revenue),
          m(g.cost),
          m(g.profit),
          m(g.avgProfit),
          pct(g.roi),
          g.avgDaysToSell === null ? null : Math.round(g.avgDaysToSell),
          pct(g.sellThrough),
          pct(g.salesShare),
        ]),
      };
    }
  }
}

function csvCell(v: Cell): string {
  if (v === null || v === undefined) return "";
  const s = String(v);
  // Neutralize spreadsheet formula injection.
  const safe = /^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s) ? `'${s}` : s;
  return /[",\n\r;]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function toCSV(table: Table): string {
  const lines = [table.columns.map((c) => csvCell(c.header)).join(","), ...table.rows.map((r) => r.map(csvCell).join(","))];
  return "﻿" + lines.join("\r\n");
}

export async function toXLSX(table: Table): Promise<ArrayBuffer> {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = "Resell";
  wb.created = new Date();
  const ws = wb.addWorksheet(table.name.slice(0, 31).replace(/[\\/?*[\]:]/g, " "));
  ws.columns = table.columns.map((c) => ({ header: c.header, width: Math.min(40, Math.max(12, c.header.length + 2)) }));
  for (const r of table.rows) {
    ws.addRow(
      r.map((v, i) => {
        const kind = table.columns[i]?.kind;
        if (v === null) return null;
        if ((kind === "money" || kind === "percent" || kind === "int") && typeof v === "string") return Number(v);
        if (kind === "date" && typeof v === "string") {
          const [y, mo, d] = v.split("-").map(Number);
          return new Date(Date.UTC(y!, mo! - 1, d!));
        }
        return v;
      }),
    );
  }
  table.columns.forEach((c, i) => {
    const col = ws.getColumn(i + 1);
    if (c.kind === "money") col.numFmt = "#,##0.00";
    if (c.kind === "percent") col.numFmt = "0.00";
    if (c.kind === "date") col.numFmt = "dd.mm.yyyy";
  });
  ws.getRow(1).font = { bold: true };
  ws.views = [{ state: "frozen", ySplit: 1 }];
  return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
}
