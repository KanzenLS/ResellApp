import type { Metadata } from "next";
import { getSettings } from "@/lib/data";
import { getDict } from "@/lib/i18n";
import { SettingsShell } from "@/components/settings/settings-shell";
import { DataManager } from "@/components/settings/data-manager";

export const metadata: Metadata = { title: "Data" };

export default async function DataPage() {
  const t = getDict((await getSettings()).language);
  return (
    <SettingsShell title={t.data.title} subtitle={t.settings.dataText} back={t.settings.title}>
      <DataManager />
    </SettingsShell>
  );
}
