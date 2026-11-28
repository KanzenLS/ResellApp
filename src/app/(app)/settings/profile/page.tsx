import { pageTitle } from "@/lib/i18n/server";
import { getProfile, getSettings } from "@/lib/data";
import { getUser } from "@/lib/supabase/server";
import { getDict } from "@/lib/i18n";
import { SettingsShell } from "@/components/settings/settings-shell";
import { ProfileForm } from "@/components/settings/forms";

export const generateMetadata = () => pageTitle((t) => t.settings.profile);

export default async function ProfilePage() {
  const [settings, profile, user] = await Promise.all([getSettings(), getProfile(), getUser()]);
  const t = getDict(settings.language);
  return (
    <SettingsShell title={t.settings.profile} subtitle={t.settings.profileText} back={t.settings.title}>
      <ProfileForm displayName={profile?.display_name ?? ""} email={user?.email ?? ""} />
    </SettingsShell>
  );
}
