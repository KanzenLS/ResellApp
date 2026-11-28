"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/misc";
import { useT } from "@/components/app-context";
import { formatDate, RANGE_PRESETS, type DateRange, type RangePreset } from "@/lib/dates";

/** Date range filter; state lives in the URL so the server computes the figures. */
export function RangePicker({ range }: { range: DateRange }) {
  const { t } = useT();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = React.useTransition();
  const [open, setOpen] = React.useState(false);
  const [from, setFrom] = React.useState(range.from ?? "");
  const [to, setTo] = React.useState(range.to ?? "");

  function go(preset: RangePreset, f?: string, tt?: string) {
    const sp = new URLSearchParams(params.toString());
    sp.set("range", preset);
    if (preset === "custom" && f && tt) {
      sp.set("from", f);
      sp.set("to", tt);
    } else {
      sp.delete("from");
      sp.delete("to");
    }
    startTransition(() => router.push(`${pathname}?${sp.toString()}`, { scroll: false }));
  }

  return (
    <div className="flex items-center gap-2" data-pending={pending || undefined}>
      <NativeSelect
        aria-label={t.ranges.custom}
        value={range.preset}
        className="w-44"
        onChange={(e) => {
          const p = e.target.value as RangePreset;
          if (p === "custom") setOpen(true);
          else go(p);
        }}
      >
        {RANGE_PRESETS.map((p) => (
          <option key={p} value={p}>
            {t.ranges[p]}
          </option>
        ))}
      </NativeSelect>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" size={range.preset === "custom" ? "default" : "icon"} aria-label={t.ranges.custom} className="tabular">
            <CalendarDays />
            {range.preset === "custom" && <span className="hidden text-xs sm:inline">{formatDate(range.from)} – {formatDate(range.to)}</span>}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="flex w-72 flex-col gap-3">
          <p className="text-sm font-medium">{t.ranges.custom}</p>
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            {t.common.from}
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            {t.common.to}
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </label>
          <Button
            disabled={!from || !to}
            onClick={() => {
              setOpen(false);
              go("custom", from, to);
            }}
          >
            {t.common.apply}
          </Button>
        </PopoverContent>
      </Popover>
      {pending && <span className="size-2 animate-pulse rounded-full bg-muted-foreground" aria-hidden />}
    </div>
  );
}
