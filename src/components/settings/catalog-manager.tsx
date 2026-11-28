"use client";

import * as React from "react";
import Link from "next/link";
import { Archive, ArchiveRestore, Boxes, Ellipsis, Pencil, Plus, Store, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/misc";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { CategoryDialog, PlatformDialog } from "@/components/catalog-dialogs";
import { CategoryIcon } from "@/components/category-icon";
import { EmptyState } from "@/components/shared";
import { useApp, useT } from "@/components/app-context";
import { deleteCategory, deletePlatform, setCategoryArchived, setPlatformArchived } from "@/app/actions/catalog";
import { cn } from "@/lib/utils";
import type { ActionResult } from "@/lib/actions";
import type { CategoryRow, PlatformRow } from "@/lib/types";

type Kind = "categories" | "platforms";

export function CatalogManager({ kind, counts }: { kind: Kind; counts: Record<string, number> }) {
  const { t, tr } = useT();
  const app = useApp();
  const items: (CategoryRow | PlatformRow)[] = kind === "categories" ? app.categories : app.platforms;
  const [editing, setEditing] = React.useState<CategoryRow | PlatformRow | null>(null);
  const [open, setOpen] = React.useState(false);
  const [deleting, setDeleting] = React.useState<CategoryRow | PlatformRow | null>(null);
  const [pending, start] = React.useTransition();
  const tk = t[kind];

  const sorted = [...items].sort((a, b) => Number(Boolean(a.archived_at)) - Number(Boolean(b.archived_at)) || a.sort_order - b.sort_order);

  function run(fn: () => Promise<ActionResult>, msg: string, done?: () => void) {
    start(async () => {
      const r = await fn();
      if (!r.ok) return void toast.error(tr(r.error));
      toast.success(msg);
      done?.();
    });
  }

  return (
    <>
      <div className="flex justify-end">
        <Button
          onClick={() => {
            setEditing(null);
            setOpen(true);
          }}
        >
          <Plus />
          {tk.add}
        </Button>
      </div>
      {sorted.length === 0 ? (
        <EmptyState icon={kind === "categories" ? Boxes : Store} title={tk.empty} />
      ) : (
        <Card className="divide-y overflow-hidden">
          {sorted.map((item) => {
            const count = counts[item.id] ?? 0;
            const archived = Boolean(item.archived_at);
            return (
              <div key={item.id} className={cn("flex items-center gap-3 px-4 py-3", archived && "opacity-60")}>
                {"color" in item ? (
                  <CategoryIcon icon={item.icon} color={item.color} />
                ) : (
                  <span className="flex size-8 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                    <Store className="size-4" />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{item.name}</p>
                  <p className="text-xs text-muted-foreground tabular">
                    {count} {t.common.products}
                  </p>
                </div>
                {archived && <Badge variant="outline">{t.common.archived}</Badge>}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon-sm" aria-label={t.common.actions} disabled={pending}>
                      <Ellipsis />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem asChild>
                      <Link href={`/inventory?${kind === "categories" ? "category" : "platform"}=${item.id}&archived=1`}>
                        <Boxes />
                        {t.categories.viewProducts}
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onSelect={() => {
                        setEditing(item);
                        setOpen(true);
                      }}
                    >
                      <Pencil />
                      {t.common.edit}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onSelect={() =>
                        run(
                          () => (kind === "categories" ? setCategoryArchived(item.id, !archived) : setPlatformArchived(item.id, !archived)),
                          archived ? tk.restored : tk.archived,
                        )
                      }
                    >
                      {archived ? <ArchiveRestore /> : <Archive />}
                      {archived ? t.common.unarchive : t.common.archive}
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" disabled={count > 0} onSelect={() => setDeleting(item)}>
                      <Trash2 />
                      {t.common.delete}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            );
          })}
        </Card>
      )}
      <p className="text-xs text-muted-foreground">{tk.deleteText}</p>

      {kind === "categories" ? (
        <CategoryDialog open={open} onOpenChange={setOpen} category={editing as CategoryRow | null} />
      ) : (
        <PlatformDialog open={open} onOpenChange={setOpen} platform={editing as PlatformRow | null} />
      )}
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={tk.deleteTitle}
        description={deleting?.name}
        confirmLabel={t.common.delete}
        destructive
        pending={pending}
        onConfirm={() => deleting && run(() => (kind === "categories" ? deleteCategory(deleting.id) : deletePlatform(deleting.id)), tk.deleted, () => setDeleting(null))}
      />
    </>
  );
}
