import { pageTitle } from "@/lib/i18n/server";
import { getProductRows, getSettings } from "@/lib/data";
import { getDict } from "@/lib/i18n";
import { SettingsShell } from "@/components/settings/settings-shell";
import { CatalogManager } from "@/components/settings/catalog-manager";

export const generateMetadata = () => pageTitle((t) => t.platforms.title);

export default async function PlatformsPage() {
  const [settings, rows] = await Promise.all([getSettings(), getProductRows()]);
  const t = getDict(settings.language);
  const counts: Record<string, number> = {};
  for (const r of rows) if (r.platform_id) counts[r.platform_id] = (counts[r.platform_id] ?? 0) + 1;
  return (
    <SettingsShell title={t.platforms.title} subtitle={t.settings.platformsText} back={t.settings.title}>
      <CatalogManager kind="platforms" counts={counts} />
    </SettingsShell>
  );
}
