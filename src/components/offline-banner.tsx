"use client";

import * as React from "react";
import { WifiOff } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/components/app-context";

function subscribe(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

export function useOnline() {
  return React.useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
}

export function OfflineBanner() {
  const online = useOnline();
  const { t } = useT();
  const wasOffline = React.useRef(false);
  React.useEffect(() => {
    if (!online) wasOffline.current = true;
    else if (wasOffline.current) {
      wasOffline.current = false;
      toast.success(t.common.backOnline);
    }
  }, [online, t]);
  if (online) return null;
  return (
    <div role="status" className="sticky top-0 z-50 flex items-center justify-center gap-2 bg-warning px-4 pb-2 pt-[calc(env(safe-area-inset-top)+0.5rem)] text-center text-sm font-medium text-black">
      <WifiOff className="size-4 shrink-0" />
      {t.common.offline}
    </div>
  );
}
