"use client";

import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ReloadButton({ label }: { label: string }) {
  return (
    <Button onClick={() => window.location.reload()}>
      <RefreshCw />
      {label}
    </Button>
  );
}
