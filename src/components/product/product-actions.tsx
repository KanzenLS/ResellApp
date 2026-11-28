"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Archive, ArchiveRestore, Copy, Ellipsis, Pencil, Trash2, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { useT } from "@/components/app-context";
import { deleteProduct, duplicateProduct, revertSale, setProductArchived } from "@/app/actions/products";
import type { ActionResult } from "@/lib/actions";

export function ProductActions({ id, archived, sold }: { id: string; archived: boolean; sold: boolean }) {
  const { t, tr } = useT();
  const router = useRouter();
  const [confirm, setConfirm] = React.useState<null | "delete" | "archive" | "revert">(null);
  const [pending, startTransition] = React.useTransition();

  function run<T>(fn: () => Promise<ActionResult<T>>, msg: string, after?: (r: T) => void) {
    startTransition(async () => {
      const r = await fn();
      if (!r.ok) {
        toast.error(tr(r.error));
        return;
      }
      toast.success(msg);
      setConfirm(null);
      after?.(r.data);
    });
  }

  return (
    <>
      <Button variant="outline" asChild>
        <Link href={`/inventory/${id}/edit`}>
          <Pencil />
          {t.common.edit}
        </Link>
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="icon" aria-label={t.common.actions} disabled={pending}>
            <Ellipsis />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => run(() => duplicateProduct(id), t.product.duplicated, (d) => router.push(`/inventory/${d.id}/edit`))}>
            <Copy />
            {t.common.duplicate}
          </DropdownMenuItem>
          {sold && (
            <DropdownMenuItem onSelect={() => setConfirm("revert")}>
              <Undo2 />
              {t.product.unmarkSold}
            </DropdownMenuItem>
          )}
          {archived ? (
            <DropdownMenuItem onSelect={() => run(() => setProductArchived(id, false), t.product.unarchivedMsg)}>
              <ArchiveRestore />
              {t.common.unarchive}
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem onSelect={() => setConfirm("archive")}>
              <Archive />
              {t.common.archive}
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={() => setConfirm("delete")}>
            <Trash2 />
            {t.common.delete}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <ConfirmDialog
        open={confirm === "delete"}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={t.product.deleteTitle}
        description={t.product.deleteText}
        confirmLabel={t.common.delete}
        destructive
        pending={pending}
        onConfirm={() => run(() => deleteProduct(id), t.product.deleted, () => router.replace("/inventory"))}
      />
      <ConfirmDialog
        open={confirm === "archive"}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={t.common.archive}
        description={t.product.archiveText}
        confirmLabel={t.common.archive}
        pending={pending}
        onConfirm={() => run(() => setProductArchived(id, true), t.product.archivedMsg)}
      />
      <ConfirmDialog
        open={confirm === "revert"}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={t.product.unmarkSoldTitle}
        description={t.product.unmarkSoldText}
        confirmLabel={t.product.unmarkSold}
        destructive
        pending={pending}
        onConfirm={() => run(() => revertSale(id), t.product.revertedMsg)}
      />
    </>
  );
}
