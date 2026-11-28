import { pageTitle } from "@/lib/i18n/server";
import { getSettings } from "@/lib/data";
import { getDict } from "@/lib/i18n";
import { SettingsShell } from "@/components/settings/settings-shell";
import { DataManager } from "@/components/settings/data-manager";

export const generateMetadata = () => pageTitle((t) => t.data.title);

export default async function DataPage() {
  const t = getDict((await getSettings()).language);
  return (
    <SettingsShell title={t.data.title} subtitle={t.settings.dataText} back={t.settings.title}>
      <DataManager />
    </SettingsShell>
  );
}
