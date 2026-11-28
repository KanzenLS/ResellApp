"use client";

import { useEffect } from "react";
import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared";
import { useT } from "@/components/app-context";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { t } = useT();
  useEffect(() => {
    console.error(error);
  }, [error]);
  return <EmptyState icon={TriangleAlert} title={t.common.somethingWrong} text={t.common.unexpectedError} action={<Button onClick={reset}>{t.common.retry}</Button>} className="mt-10" />;
}
