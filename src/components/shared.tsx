"use client";

import * as React from "react";
import Link from "next/link";
import { ImageOff, Info, TrendingDown, TrendingUp, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/misc";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/misc";
import { useFmt, useT } from "@/components/app-context";
import type { Status } from "@/lib/types";

export function PageHeader({ title, subtitle, actions, back }: { title: string; subtitle?: React.ReactNode; actions?: React.ReactNode; back?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {back}
        <h1 className="truncate text-2xl font-semibold tracking-tight sm:text-[1.75rem]">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Money with green for gains, red for losses. */
export function Money({ cents, signed, tone = "auto", className, compact }: { cents: number | null | undefined; signed?: boolean; tone?: "auto" | "none"; className?: string; compact?: boolean }) {
  const f = useFmt();
  const color = tone === "auto" && cents !== null && cents !== undefined ? (cents > 0 ? "text-positive" : cents < 0 ? "text-negative" : "") : "";
  return <span className={cn("tabular", color, className)}>{f.money(cents, { signed, compact })}</span>;
}

export function Pct({ value, signed = true, tone = "auto", className }: { value: number | null | undefined; signed?: boolean; tone?: "auto" | "none"; className?: string }) {
  const f = useFmt();
  const color = tone === "auto" && value !== null && value !== undefined ? (value > 0 ? "text-positive" : value < 0 ? "text-negative" : "") : "";
  return <span className={cn("tabular", color, className)}>{f.pct(value, { signed })}</span>;
}

/** Icon as a component (client callers) or a rendered element (server callers: functions cannot cross the RSC boundary). */
export type IconProp = LucideIcon | React.ReactElement;

function renderIcon(icon: IconProp, className: string) {
  if (React.isValidElement<{ className?: string }>(icon)) return React.cloneElement(icon, { className: cn(className, icon.props.className) });
  const Icon = icon as LucideIcon;
  return <Icon className={className} />;
}

export function HintIcon({ text }: { text: string }) {
  return (
    <Popover>
      <PopoverTrigger className="inline-flex size-5 items-center justify-center rounded-full text-muted-foreground hover:text-foreground" aria-label={text}>
        <Info className="size-3.5" />
      </PopoverTrigger>
      <PopoverContent className="w-64 text-xs leading-relaxed text-muted-foreground">{text}</PopoverContent>
    </Popover>
  );
}

export function KpiCard({
  label,
  value,
  sub,
  icon,
  hint,
  tone,
  change,
  className,
}: {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  icon?: IconProp;
  hint?: string;
  tone?: "positive" | "negative" | "default";
  change?: number | null;
  className?: string;
}) {
  const { t } = useT();
  return (
    <Card className={cn("flex min-w-0 flex-col gap-2 p-4", className)}>
      <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        {icon && renderIcon(icon, "size-3.5 shrink-0")}
        <span className="truncate">{label}</span>
        {hint && <HintIcon text={hint} />}
      </div>
      <div className={cn("truncate text-xl font-semibold tracking-tight tabular sm:text-2xl", tone === "positive" && "text-positive", tone === "negative" && "text-negative")}>{value}</div>
      {(sub || change !== undefined) && (
        <div className="flex min-h-4 flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
          {change !== undefined && <ChangeBadge value={change} />}
          {change !== undefined && change !== null && <span className="sr-only">{t.ranges.previousPeriod}</span>}
          {sub}
        </div>
      )}
    </Card>
  );
}

export function ChangeBadge({ value, invert }: { value: number | null | undefined; invert?: boolean }) {
  const f = useFmt();
  if (value === null || value === undefined) return <span className="text-muted-foreground">—</span>;
  const good = invert ? value < 0 : value > 0;
  const bad = invert ? value > 0 : value < 0;
  const Icon = value >= 0 ? TrendingUp : TrendingDown;
  return (
    <span className={cn("inline-flex items-center gap-0.5 font-medium tabular", good && "text-positive", bad && "text-negative")}>
      <Icon className="size-3" />
      {f.pct(value, { signed: true })}
    </span>
  );
}

const STATUS_STYLES: Record<Status, string> = {
  purchased: "bg-secondary text-secondary-foreground",
  preparing: "bg-[oklch(0.95_0.05_80)] text-[oklch(0.45_0.1_70)] dark:bg-[oklch(0.3_0.05_80)] dark:text-[oklch(0.85_0.1_80)]",
  listed: "bg-[oklch(0.95_0.03_250)] text-[oklch(0.45_0.12_255)] dark:bg-[oklch(0.3_0.05_255)] dark:text-[oklch(0.85_0.08_255)]",
  reserved: "bg-[oklch(0.95_0.04_300)] text-[oklch(0.45_0.13_300)] dark:bg-[oklch(0.3_0.06_300)] dark:text-[oklch(0.85_0.08_300)]",
  sold: "bg-positive-soft text-positive",
};

export function StatusBadge({ status, className }: { status: Status; className?: string }) {
  const { t } = useT();
  return <Badge className={cn("border-transparent", STATUS_STYLES[status], className)}>{t.status[status]}</Badge>;
}

export function LossBadge() {
  const { t } = useT();
  return (
    <Badge variant="negative">
      <TrendingDown />
      {t.metrics.lossBadge}
    </Badge>
  );
}

export function EmptyState({ icon, title, text, action, className }: { icon: IconProp; title: string; text?: string; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-12 text-center", className)}>
      <span className="mb-3 flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
        {renderIcon(icon, "size-6")}
      </span>
      <h3 className="font-semibold">{title}</h3>
      {text && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ProductThumb({ src, alt, className }: { src: string | null | undefined; alt: string; className?: string }) {
  const [failed, setFailed] = React.useState(false);
  return (
    <div className={cn("relative shrink-0 overflow-hidden bg-muted", className)}>
      {src && !failed ? (
        // Signed private URLs; plain <img> avoids caching them in a shared optimizer cache.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} loading="lazy" decoding="async" className="size-full object-cover" onError={() => setFailed(true)} />
      ) : (
        <div className="flex size-full items-center justify-center text-muted-foreground/60">
          <ImageOff className="size-1/3 max-h-8 max-w-8" />
        </div>
      )}
    </div>
  );
}

export function SectionCard({ title, description, action, children, className, contentClassName }: { title: React.ReactNode; description?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; className?: string; contentClassName?: string }) {
  return (
    <Card className={cn("min-w-0", className)}>
      <div className="flex items-start justify-between gap-3 px-4 pt-4 sm:px-5 sm:pt-5">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold">{title}</h2>
          {description && <p className="mt-1 text-xs text-muted-foreground">{description}</p>}
        </div>
        {action}
      </div>
      <div className={cn("p-4 sm:p-5", contentClassName)}>{children}</div>
    </Card>
  );
}

export function TextLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="text-xs font-medium text-muted-foreground hover:text-foreground">
      {children}
    </Link>
  );
}

export function StatRow({ label, value, className }: { label: React.ReactNode; value: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-center justify-between gap-4 py-2 text-sm", className)}>
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium tabular">{value}</span>
    </div>
  );
}
