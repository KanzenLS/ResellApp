"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChartColumn, CirclePlus, LayoutDashboard, Boxes, Settings, LogOut } from "lucide-react";
import { cn } from "@/lib/utils";
import { useT } from "@/components/app-context";
import { signOut } from "@/app/actions/auth";
import { Logo } from "@/components/logo";

const ITEMS = [
  { href: "/", key: "dashboard", icon: LayoutDashboard },
  { href: "/inventory", key: "inventory", icon: Boxes },
  { href: "/add", key: "add", icon: CirclePlus },
  { href: "/analytics", key: "analytics", icon: ChartColumn },
  { href: "/settings", key: "settings", icon: Settings },
] as const;

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

export function Sidebar({ name }: { name: string | null }) {
  const pathname = usePathname();
  const { t } = useT();
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r bg-card/50 px-3 py-5 md:flex">
      <Link href="/" className="mb-6 flex items-center gap-2.5 px-2">
        <Logo className="size-8" />
        <span className="text-lg font-semibold tracking-tight">Resell</span>
      </Link>
      <nav className="flex flex-1 flex-col gap-1" aria-label={t.common.mainNav}>
        {ITEMS.map(({ href, key, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
                active && "bg-accent text-foreground",
              )}
            >
              <Icon className="size-[18px]" />
              {t.nav[key]}
            </Link>
          );
        })}
      </nav>
      <div className="flex items-center gap-2 border-t px-2 pt-4">
        <div className="min-w-0 flex-1 truncate text-sm text-muted-foreground">{name}</div>
        <form action={signOut}>
          <button type="submit" className="rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-foreground" title={t.auth.signOut} aria-label={t.auth.signOut}>
            <LogOut className="size-4" />
          </button>
        </form>
      </div>
    </aside>
  );
}

export function BottomNav() {
  const pathname = usePathname();
  const { t } = useT();
  return (
    <nav aria-label={t.common.mainNav} className="fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 pb-safe backdrop-blur supports-[backdrop-filter]:bg-card/80 md:hidden">
      <div className="mx-auto grid h-16 max-w-lg grid-cols-5 px-safe">
        {ITEMS.map(({ href, key, icon: Icon }) => {
          const active = isActive(pathname, href);
          const isAdd = key === "add";
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn("flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-muted-foreground", active && "text-foreground")}
            >
              {isAdd ? (
                <span className={cn("flex size-9 items-center justify-center rounded-full bg-primary text-primary-foreground", active && "ring-2 ring-ring/40")}>
                  <Icon className="size-5" />
                </span>
              ) : (
                <Icon className={cn("size-[22px]", active && "stroke-[2.25]")} />
              )}
              <span className={cn(isAdd && "sr-only")}>{isAdd ? t.nav.add : t.nav[key]}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
