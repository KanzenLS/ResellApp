import { pageTitle } from "@/lib/i18n/server";
import Link from "next/link";
import { Suspense } from "react";
import { CirclePlus } from "lucide-react";
import { loadDataset, signedImageMap } from "@/lib/data";
import { getDict } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared";
import { InventoryView } from "@/components/inventory/inventory-view";
import { isInInventory } from "@/lib/finance";
import { fmt } from "@/lib/i18n";

export const generateMetadata = () => pageTitle((t) => t.nav.inventory);

export default async function InventoryPage() {
  const ds = await loadDataset();
  const t = getDict(ds.settings.language);
  const images = await signedImageMap(ds.products.map((p) => p.imagePath));
  const active = ds.products.filter(isInInventory).length;
  return (
    <>
      <PageHeader
        title={t.inventory.title}
        subtitle={`${t.metrics.activeInventory}: ${fmt(t.inventory.subtitle, { n: active })}`}
        actions={
          <Button asChild className="hidden md:inline-flex">
            <Link href="/add">
              <CirclePlus />
              {t.nav.add}
            </Link>
          </Button>
        }
      />
      <Suspense>
        <InventoryView products={ds.products} images={images} />
      </Suspense>
    </>
  );
}
