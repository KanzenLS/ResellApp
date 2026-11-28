"use client";

import Link from "next/link";
import { SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared";
import { useT } from "@/components/app-context";

export default function NotFound() {
  const { t } = useT();
  return (
    <EmptyState
      icon={SearchX}
      title={t.common.notFound}
      text={t.common.notFoundText}
      className="mt-10"
      action={
        <Button asChild>
          <Link href="/">{t.common.goHome}</Link>
        </Button>
      }
    />
  );
}
