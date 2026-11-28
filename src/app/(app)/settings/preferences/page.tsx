import type { Metadata } from "next";
import { getSettings } from "@/lib/data";
import { getDict } from "@/lib/i18n";
import { SettingsShell } from "@/components/settings/settings-shell";
import { PreferencesForm } from "@/components/settings/forms";

export const metadata: Metadata = { title: "Preferences" };

export default async function PreferencesPage() {
  const t = getDict((await getSettings()).language);
  return (
    <SettingsShell title={t.settings.preferences} subtitle={t.settings.preferencesText} back={t.settings.title}>
      <PreferencesForm />
    </SettingsShell>
  );
}
