import { pageTitle } from "@/lib/i18n/server";
import { getGoals, getSettings } from "@/lib/data";
import { getDict } from "@/lib/i18n";
import { SettingsShell } from "@/components/settings/settings-shell";
import { GoalsManager } from "@/components/settings/goals-manager";

export const generateMetadata = () => pageTitle((t) => t.goals.title);

export default async function GoalsPage() {
  const [settings, goals] = await Promise.all([getSettings(), getGoals()]);
  const t = getDict(settings.language);
  return (
    <SettingsShell title={t.goals.title} subtitle={t.settings.goalsText} back={t.settings.title}>
      <GoalsManager goals={goals} />
    </SettingsShell>
  );
}
