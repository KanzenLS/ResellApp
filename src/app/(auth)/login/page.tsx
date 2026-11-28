import { pageTitle } from "@/lib/i18n/server";
import { cookies } from "next/headers";
import { getDict } from "@/lib/i18n";
import { registrationOpen } from "@/app/actions/auth";
import { LoginForm } from "../auth-forms";

export const generateMetadata = () => pageTitle((t) => t.auth.signIn);

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const [{ next, error }, jar, open] = await Promise.all([searchParams, cookies(), registrationOpen()]);
  const t = getDict(jar.get("resell-lang")?.value === "en" ? "en" : "sr");
  return (
    <>
      {error === "confirm" && <p className="mb-4 rounded-lg bg-negative-soft px-4 py-3 text-sm text-negative">{t.auth.confirmFailed}</p>}
      <LoginForm t={t} next={next} setupOpen={open} />
    </>
  );
}
