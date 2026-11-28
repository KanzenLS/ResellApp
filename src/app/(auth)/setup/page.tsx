import { pageTitle } from "@/lib/i18n/server";
import Link from "next/link";
import { cookies } from "next/headers";
import { getDict } from "@/lib/i18n";
import { registrationOpen } from "@/app/actions/auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { SetupForm } from "../auth-forms";

export const generateMetadata = () => pageTitle((t) => t.auth.setupTitle);

export default async function SetupPage() {
  const [jar, open] = await Promise.all([cookies(), registrationOpen()]);
  const t = getDict(jar.get("resell-lang")?.value === "en" ? "en" : "sr");
  if (!open) {
    return (
      <Card className="p-6 text-center">
        <p className="text-sm text-muted-foreground">{t.auth.setupClosed}</p>
        <Button asChild className="mt-4">
          <Link href="/login">{t.auth.signIn}</Link>
        </Button>
      </Card>
    );
  }
  return <SetupForm t={t} />;
}
