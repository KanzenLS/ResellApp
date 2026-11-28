import type { Metadata } from "next";
import { WifiOff } from "lucide-react";
import { getDict } from "@/lib/i18n";
import { Logo } from "@/components/logo";
import { ReloadButton } from "./reload-button";

export const metadata: Metadata = { title: "Niste na mreži" };
// Static so the service worker can precache it; shown in both languages.
export const dynamic = "force-static";

export default function OfflinePage() {
  const en = getDict("en");
  const sr = getDict("sr");
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-6 pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] text-center">
      <Logo className="size-12" />
      <span className="flex size-14 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <WifiOff className="size-7" />
      </span>
      <div className="max-w-sm space-y-4">
        <div>
          <h1 className="text-xl font-semibold">{sr.offline.title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{sr.offline.text}</p>
        </div>
        <div>
          <h2 className="font-medium">{en.offline.title}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{en.offline.text}</p>
        </div>
      </div>
      <ReloadButton label={`${sr.common.retry} / ${en.common.retry}`} />
    </main>
  );
}
