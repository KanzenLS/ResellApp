"use client";

import * as React from "react";
import { Camera, ImagePlus, LoaderCircle, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { compressImage } from "@/lib/image";
import { useT } from "@/components/app-context";

export interface ImageValue {
  /** Newly picked (already compressed) file. */
  file: File | null;
  /** Currently displayed URL (signed URL of existing image or object URL of new file). */
  previewUrl: string | null;
  /** The existing stored image should be removed. */
  removed: boolean;
}

export function ImagePicker({ value, onChange }: { value: ImageValue; onChange: (v: ImageValue) => void }) {
  const { t } = useT();
  const cameraRef = React.useRef<HTMLInputElement>(null);
  const libraryRef = React.useRef<HTMLInputElement>(null);
  const [busy, setBusy] = React.useState(false);
  const objectUrl = React.useRef<string | null>(null);

  React.useEffect(() => () => {
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
  }, []);

  async function handle(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setBusy(true);
    try {
      const compressed = await compressImage(f);
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
      objectUrl.current = URL.createObjectURL(compressed);
      onChange({ file: compressed, previewUrl: objectUrl.current, removed: false });
    } catch {
      toast.error(t.product.imageError);
    } finally {
      setBusy(false);
    }
  }

  function remove() {
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = null;
    onChange({ file: null, previewUrl: null, removed: true });
  }

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <div className="relative flex aspect-square w-full max-w-[220px] items-center justify-center overflow-hidden rounded-xl border bg-muted sm:w-40">
        {value.previewUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value.previewUrl} alt={t.product.image} className="size-full object-cover" />
        ) : (
          <ImagePlus className="size-8 text-muted-foreground/60" />
        )}
        {busy && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-background/80 text-xs text-muted-foreground">
            <LoaderCircle className="size-5 animate-spin" />
            {t.product.compressing}
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-2 sm:flex-col">
        <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handle} />
        <input ref={libraryRef} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,image/*" className="hidden" onChange={handle} />
        <Button type="button" variant="outline" size="sm" onClick={() => cameraRef.current?.click()} disabled={busy}>
          <Camera />
          {t.product.takePhoto}
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={() => libraryRef.current?.click()} disabled={busy}>
          {value.previewUrl ? <RefreshCw /> : <ImagePlus />}
          {value.previewUrl ? t.product.replacePhoto : t.product.choosePhoto}
        </Button>
        {value.previewUrl && (
          <Button type="button" variant="ghost" size="sm" onClick={remove} disabled={busy} className="text-destructive hover:text-destructive">
            <Trash2 />
            {t.product.removePhoto}
          </Button>
        )}
      </div>
    </div>
  );
}
