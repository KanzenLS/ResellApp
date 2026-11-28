import { pageTitle } from "@/lib/i18n/server";
import Link from "next/link";
import { ChevronRight, Database, LogOut, SlidersHorizontal, Store, Tags, Target, User } from "lucide-react";
import { getSettings } from "@/lib/data";
import { getDict } from "@/lib/i18n";
import { signOut } from "@/app/actions/auth";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/shared";

export const generateMetadata = () => pageTitle((t) => t.nav.settings);

export default async function SettingsPage() {
  const t = getDict((await getSettings()).language);
  const items = [
    { href: "/settings/profile", icon: User, title: t.settings.profile, text: t.settings.profileText },
    { href: "/settings/preferences", icon: SlidersHorizontal, title: t.settings.preferences, text: t.settings.preferencesText },
    { href: "/settings/categories", icon: Tags, title: t.settings.categories, text: t.settings.categoriesText },
    { href: "/settings/platforms", icon: Store, title: t.settings.platforms, text: t.settings.platformsText },
    { href: "/settings/goals", icon: Target, title: t.settings.goals, text: t.settings.goalsText },
    { href: "/settings/data", icon: Database, title: t.settings.data, text: t.settings.dataText },
  ];
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title={t.settings.title} />
      <Card className="divide-y overflow-hidden">
        {items.map(({ href, icon: Icon, title, text }) => (
          <Link key={href} href={href} className="flex items-center gap-4 px-4 py-3.5 transition-colors hover:bg-accent/60">
            <span className="flex size-9 items-center justify-center rounded-lg bg-muted text-muted-foreground">
              <Icon className="size-[18px]" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">{title}</p>
              <p className="truncate text-xs text-muted-foreground">{text}</p>
            </div>
            <ChevronRight className="size-4 text-muted-foreground" />
          </Link>
        ))}
      </Card>
      <Card className="mt-4 overflow-hidden">
        <form action={signOut}>
          <button type="submit" className="flex w-full items-center gap-4 px-4 py-3.5 text-left text-destructive transition-colors hover:bg-negative-soft/50">
            <span className="flex size-9 items-center justify-center rounded-lg bg-negative-soft">
              <LogOut className="size-[18px]" />
            </span>
            <span className="text-sm font-medium">{t.auth.signOut}</span>
          </button>
        </form>
      </Card>
      <p className="mt-6 text-center text-xs text-muted-foreground">Resell · {t.settings.version} 1.0.0</p>
    </div>
  );
}
