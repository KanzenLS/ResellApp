"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Download, FileJson, FileSpreadsheet, FileText, HardDrive, LoaderCircle, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { useT } from "@/components/app-context";
import { cleanupStorage, restoreBackup } from "@/app/actions/data";
import { backupSchema, describeBackupError } from "@/lib/backup";
import { fmt } from "@/lib/i18n";

const DATASETS = ["inventory", "sales", "expenses", "financial", "categories", "platforms"] as const;

export function DataManager() {
  const { t, tr } = useT();
  const router = useRouter();
  const fileRef = React.useRef<HTMLInputElement>(null);
  const [pendingRestore, setPendingRestore] = React.useState<{ json: string; counts: { p: number; e: number; c: number; pl: number } } | null>(null);
  const [restoring, startRestore] = React.useTransition();
  const [cleaning, startClean] = React.useTransition();

  const labels: Record<(typeof DATASETS)[number], string> = {
    inventory: t.data.exportInventory,
    sales: t.data.exportSales,
    expenses: t.data.exportExpenses,
    financial: t.data.exportFinancial,
    categories: t.data.exportCategories,
    platforms: t.data.exportPlatforms,
  };

  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const json = await file.text();
    let raw: unknown;
    try {
      raw = JSON.parse(json);
    } catch {
      toast.error(fmt(t.data.invalidBackup, { msg: "not valid JSON" }));
      return;
    }
    // Validate before asking for confirmation; the server validates again.
    const r = backupSchema.safeParse(raw);
    if (!r.success) {
      toast.error(fmt(t.data.invalidBackup, { msg: describeBackupError(r.error) }));
      return;
    }
    setPendingRestore({ json, counts: { p: r.data.products.length, e: r.data.product_expenses.length, c: r.data.categories.length, pl: r.data.platforms.length } });
  }

  return (
    <>
      <Card className="p-4 sm:p-6">
        <h2 className="text-sm font-semibold">{t.data.export}</h2>
        <p className="mt-1 text-xs text-muted-foreground">{t.data.exportText}</p>
        <ul className="mt-4 divide-y">
          {DATASETS.map((d) => (
            <li key={d} className="flex flex-wrap items-center gap-3 py-2.5">
              <FileText className="size-4 text-muted-foreground" />
              <span className="min-w-0 flex-1 text-sm">{labels[d]}</span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" asChild>
                  <a href={`/api/export?dataset=${d}&format=csv`} download>
                    <Download />
                    CSV
                  </a>
                </Button>
                <Button variant="outline" size="sm" asChild>
                  <a href={`/api/export?dataset=${d}&format=xlsx`} download>
                    <FileSpreadsheet />
                    Excel
                  </a>
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </Card>

      <Card className="flex flex-col gap-4 p-4 sm:p-6">
        <div>
          <h2 className="text-sm font-semibold">{t.data.backup}</h2>
          <p className="mt-1 text-xs text-muted-foreground">{t.data.backupText}</p>
        </div>
        <Button variant="outline" className="self-start" asChild>
          <a href="/api/backup" download>
            <FileJson />
            {t.data.downloadBackup}
          </a>
        </Button>
        <div className="rounded-xl border border-negative/30 bg-negative-soft/30 p-4">
          <h3 className="text-sm font-semibold">{t.data.restore}</h3>
          <p className="mt-1 text-xs text-muted-foreground">{t.data.restoreText}</p>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={pick} />
          <Button variant="outline" size="sm" className="mt-3" onClick={() => fileRef.current?.click()} disabled={restoring}>
            {restoring ? <LoaderCircle className="animate-spin" /> : <Upload />}
            {t.data.chooseFile}
          </Button>
        </div>
      </Card>

      <Card className="flex flex-col gap-3 p-4 sm:p-6">
        <div>
          <h2 className="text-sm font-semibold">{t.data.cleanup}</h2>
          <p className="mt-1 text-xs text-muted-foreground">{t.data.cleanupText}</p>
        </div>
        <Button
          variant="outline"
          className="self-start"
          disabled={cleaning}
          onClick={() =>
            startClean(async () => {
              const r = await cleanupStorage();
              if (!r.ok) return void toast.error(tr(r.error));
              toast.success(fmt(t.data.cleanupDone, { n: r.data.removed }));
            })
          }
        >
          {cleaning ? <LoaderCircle className="animate-spin" /> : <HardDrive />}
          {t.data.runCleanup}
        </Button>
      </Card>

      <ConfirmDialog
        open={pendingRestore !== null}
        onOpenChange={(o) => !o && setPendingRestore(null)}
        title={t.data.restoreConfirmTitle}
        description={pendingRestore ? fmt(t.data.restoreConfirmText, pendingRestore.counts) : undefined}
        confirmLabel={t.data.restore}
        destructive
        pending={restoring}
        onConfirm={() =>
          pendingRestore &&
          startRestore(async () => {
            const r = await restoreBackup(pendingRestore.json);
            if (!r.ok) {
              toast.error(tr(r.error, r.fieldErrors));
              return;
            }
            setPendingRestore(null);
            toast.success(t.data.restoreDone);
            router.refresh();
          })
        }
      />
    </>
  );
}
