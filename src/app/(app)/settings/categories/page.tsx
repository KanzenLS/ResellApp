import { pageTitle } from "@/lib/i18n/server";
import { getProductRows, getSettings } from "@/lib/data";
import { getDict } from "@/lib/i18n";
import { SettingsShell } from "@/components/settings/settings-shell";
import { CatalogManager } from "@/components/settings/catalog-manager";

export const generateMetadata = () => pageTitle((t) => t.categories.title);

export default async function CategoriesPage() {
  const [settings, rows] = await Promise.all([getSettings(), getProductRows()]);
  const t = getDict(settings.language);
  const counts: Record<string, number> = {};
  for (const r of rows) if (r.category_id) counts[r.category_id] = (counts[r.category_id] ?? 0) + 1;
  return (
    <SettingsShell title={t.categories.title} subtitle={t.settings.categoriesText} back={t.settings.title}>
      <CatalogManager kind="categories" counts={counts} />
    </SettingsShell>
  );
}
