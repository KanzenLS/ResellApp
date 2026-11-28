import { cn } from "@/lib/utils";

/** Simple monogram: a rising arrow inside a rounded square. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("shrink-0", className)} aria-hidden>
      <rect width="64" height="64" rx="16" className="fill-primary" />
      <path d="M18 42 L30 30 L37 37 L47 24" fill="none" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" className="stroke-primary-foreground" />
      <path d="M38 22 H48 V32" fill="none" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" className="stroke-primary-foreground" />
    </svg>
  );
}
