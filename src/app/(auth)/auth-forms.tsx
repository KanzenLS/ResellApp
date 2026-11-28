"use client";

import * as React from "react";
import Link from "next/link";
import { CircleCheck, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/misc";
import { Card } from "@/components/ui/card";
import { signIn, signUpOwner } from "@/app/actions/auth";
import type { Dict } from "@/lib/i18n";
import { tr } from "@/lib/i18n/translate";

export function LoginForm({ t, next, setupOpen }: { t: Dict; next?: string; setupOpen: boolean }) {
  const [state, action, pending] = React.useActionState(signIn, null);
  return (
    <Card className="p-6">
      <h1 className="text-xl font-semibold">{t.auth.welcome}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{t.auth.signInText}</p>
      <form action={action} className="mt-6 flex flex-col gap-4">
        <input type="hidden" name="next" value={next ?? "/"} />
        <div className="flex flex-col gap-2">
          <Label htmlFor="email">{t.auth.email}</Label>
          <Input id="email" name="email" type="email" autoComplete="email" required autoFocus inputMode="email" />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="password">{t.auth.password}</Label>
          <Input id="password" name="password" type="password" autoComplete="current-password" required minLength={8} />
        </div>
        {state && !state.ok && (
          <p role="alert" className="text-sm text-destructive">
            {tr(t, state.error)}
          </p>
        )}
        <Button type="submit" size="lg" disabled={pending}>
          {pending && <LoaderCircle className="animate-spin" />}
          {pending ? t.auth.signingIn : t.auth.signIn}
        </Button>
      </form>
      {setupOpen && (
        <p className="mt-6 text-center text-sm text-muted-foreground">
          {t.auth.firstRun}{" "}
          <Link href="/setup" className="font-medium text-foreground underline-offset-4 hover:underline">
            {t.auth.runSetup}
          </Link>
        </p>
      )}
    </Card>
  );
}

export function SetupForm({ t }: { t: Dict }) {
  const [state, action, pending] = React.useActionState(signUpOwner, null);
  if (state?.ok) {
    return (
      <Card className="flex flex-col items-center p-6 text-center">
        <CircleCheck className="mb-3 size-10 text-positive" />
        <p className="text-sm">{t.auth.checkEmail}</p>
        <Button asChild className="mt-5" variant="outline">
          <Link href="/login">{t.auth.signIn}</Link>
        </Button>
      </Card>
    );
  }
  const fe = state && !state.ok ? state.fieldErrors : undefined;
  return (
    <Card className="p-6">
      <h1 className="text-xl font-semibold">{t.auth.setupTitle}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{t.auth.setupText}</p>
      <form action={action} className="mt-6 flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="display_name">{t.auth.displayName}</Label>
          <Input id="display_name" name="display_name" autoComplete="name" maxLength={80} />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="email">{t.auth.email}</Label>
          <Input id="email" name="email" type="email" autoComplete="email" required aria-invalid={Boolean(fe?.email)} />
          {fe?.email && <p className="text-xs text-destructive">{tr(t, fe.email)}</p>}
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="password">{t.auth.password}</Label>
          <Input id="password" name="password" type="password" autoComplete="new-password" required minLength={8} aria-invalid={Boolean(fe?.password)} />
          <p className={fe?.password ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>{fe?.password ? tr(t, fe.password) : t.auth.passwordHint}</p>
        </div>
        {state && !state.ok && !fe && (
          <p role="alert" className="text-sm text-destructive">
            {tr(t, state.error)}
          </p>
        )}
        <Button type="submit" size="lg" disabled={pending}>
          {pending && <LoaderCircle className="animate-spin" />}
          {t.auth.createAccount}
        </Button>
      </form>
    </Card>
  );
}
