import { requireUser } from "@/lib/supabase/server";
import { getCategories, getPlatforms, getProfile, getSettings } from "@/lib/data";
import { todayISO } from "@/lib/dates";
import { AppProvider } from "@/components/app-context";
import { ThemeSync } from "@/components/providers";
import { BottomNav, Sidebar } from "@/components/nav";
import { OfflineBanner } from "@/components/offline-banner";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireUser();
  const [settings, categories, platforms, profile] = await Promise.all([getSettings(), getCategories(), getPlatforms(), getProfile()]);
  return (
    <AppProvider settings={settings} categories={categories} platforms={platforms} today={todayISO()}>
      <ThemeSync theme={settings.theme} />
      <OfflineBanner />
      <div className="flex min-h-dvh">
        <Sidebar name={profile?.display_name || user.email || null} />
        <main className="min-w-0 flex-1 px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-[calc(env(safe-area-inset-top)+1.25rem)] sm:px-6 md:pb-10 md:pt-8 lg:px-10">
          <div className="mx-auto w-full max-w-6xl">{children}</div>
        </main>
      </div>
      <BottomNav />
    </AppProvider>
  );
}
