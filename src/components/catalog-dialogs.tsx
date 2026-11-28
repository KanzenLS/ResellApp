"use client";

import * as React from "react";
import { LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/form";
import { CATEGORY_COLORS, CATEGORY_ICONS, CategoryIcon } from "@/components/category-icon";
import { useT } from "@/components/app-context";
import { createCategory, createPlatform, updateCategory, updatePlatform } from "@/app/actions/catalog";
import { cn } from "@/lib/utils";
import type { CategoryRow, PlatformRow } from "@/lib/types";

export function CategoryDialog({
  open,
  onOpenChange,
  category,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  category?: CategoryRow | null;
  onSaved?: (c: CategoryRow | null) => void;
}) {
  const { t } = useT();
  const [name, setName] = React.useState("");
  const [color, setColor] = React.useState(CATEGORY_COLORS[0]!);
  const [icon, setIcon] = React.useState("package");
  const [error, setError] = React.useState<string>();
  const [pending, startTransition] = React.useTransition();

  React.useEffect(() => {
    if (open) {
      setName(category?.name ?? "");
      setColor(category?.color ?? CATEGORY_COLORS[Math.floor(Math.random() * CATEGORY_COLORS.length)]!);
      setIcon(category?.icon ?? "package");
      setError(undefined);
    }
  }, [open, category]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    e.stopPropagation();
    startTransition(async () => {
      const input = { name, color, icon };
      if (category) {
        const r = await updateCategory(category.id, input);
        if (!r.ok) return setError(r.fieldErrors?.name ?? r.error);
        toast.success(t.categories.updated);
        onSaved?.(null);
      } else {
        const r = await createCategory(input);
        if (!r.ok) return setError(r.fieldErrors?.name ?? r.error);
        toast.success(t.categories.created);
        onSaved?.(r.data);
      }
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>{category ? t.categories.edit : t.categories.add}</DialogTitle>
            <DialogDescription className="sr-only">{t.settings.categoriesText}</DialogDescription>
          </DialogHeader>
          <div className="flex items-center gap-3">
            <CategoryIcon icon={icon} color={color} size="lg" />
            <Field label={t.common.name} htmlFor="cat-name" error={error} className="flex-1">
              <Input id="cat-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required autoFocus aria-invalid={Boolean(error) || undefined} />
            </Field>
          </div>
          <Field label={t.common.color}>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t.common.color}>
              {CATEGORY_COLORS.map((c) => (
                <button
                  type="button"
                  key={c}
                  role="radio"
                  aria-checked={color === c}
                  aria-label={c}
                  onClick={() => setColor(c)}
                  className={cn("size-8 rounded-full border-2 border-transparent outline-none focus-visible:ring-2 focus-visible:ring-ring", color === c && "border-foreground")}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </Field>
          <Field label={t.common.icon}>
            <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-10" role="radiogroup" aria-label={t.common.icon}>
              {Object.keys(CATEGORY_ICONS).map((k) => (
                <button
                  type="button"
                  key={k}
                  role="radio"
                  aria-checked={icon === k}
                  aria-label={k}
                  onClick={() => setIcon(k)}
                  className={cn("flex aspect-square items-center justify-center rounded-lg border border-transparent hover:bg-accent", icon === k && "border-foreground bg-accent")}
                >
                  <CategoryIcon icon={k} color={icon === k ? color : "#71717a"} size="sm" className="bg-transparent!" />
                </button>
              ))}
            </div>
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit" disabled={pending || !name.trim()}>
              {pending && <LoaderCircle className="animate-spin" />}
              {category ? t.common.save : t.common.create}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function PlatformDialog({
  open,
  onOpenChange,
  platform,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  platform?: PlatformRow | null;
  onSaved?: (p: PlatformRow | null) => void;
}) {
  const { t } = useT();
  const [name, setName] = React.useState("");
  const [error, setError] = React.useState<string>();
  const [pending, startTransition] = React.useTransition();

  React.useEffect(() => {
    if (open) {
      setName(platform?.name ?? "");
      setError(undefined);
    }
  }, [open, platform]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    e.stopPropagation();
    startTransition(async () => {
      if (platform) {
        const r = await updatePlatform(platform.id, { name });
        if (!r.ok) return setError(r.fieldErrors?.name ?? r.error);
        toast.success(t.platforms.updated);
        onSaved?.(null);
      } else {
        const r = await createPlatform({ name });
        if (!r.ok) return setError(r.fieldErrors?.name ?? r.error);
        toast.success(t.platforms.created);
        onSaved?.(r.data);
      }
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>{platform ? t.platforms.edit : t.platforms.add}</DialogTitle>
            <DialogDescription className="sr-only">{t.settings.platformsText}</DialogDescription>
          </DialogHeader>
          <Field label={t.common.name} htmlFor="plat-name" error={error}>
            <Input id="plat-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required autoFocus aria-invalid={Boolean(error) || undefined} />
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit" disabled={pending || !name.trim()}>
              {pending && <LoaderCircle className="animate-spin" />}
              {platform ? t.common.save : t.common.create}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
