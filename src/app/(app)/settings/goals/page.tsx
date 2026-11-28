import type { Metadata } from "next";
import { getGoals, getSettings } from "@/lib/data";
import { getDict } from "@/lib/i18n";
import { SettingsShell } from "@/components/settings/settings-shell";
import { GoalsManager } from "@/components/settings/goals-manager";

export const metadata: Metadata = { title: "Goals" };

export default async function GoalsPage() {
  const [settings, goals] = await Promise.all([getSettings(), getGoals()]);
  const t = getDict(settings.language);
  return (
    <SettingsShell title={t.goals.title} subtitle={t.settings.goalsText} back={t.settings.title}>
      <GoalsManager goals={goals} />
    </SettingsShell>
  );
}
