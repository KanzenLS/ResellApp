import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { PageHeader } from "@/components/shared";

export function SettingsShell({ title, subtitle, back, actions, children }: { title: string; subtitle?: string; back: string; actions?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title={title}
        subtitle={subtitle}
        actions={actions}
        back={
          <Link href="/settings" className="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ChevronLeft className="size-4" />
            {back}
          </Link>
        }
      />
      <div className="flex flex-col gap-4">{children}</div>
    </div>
  );
}
