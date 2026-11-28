import { pageTitle } from "@/lib/i18n/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { getProductRow, getSettings, signedImageMap } from "@/lib/data";
import { getDict } from "@/lib/i18n";
import { PageHeader } from "@/components/shared";
import { ProductForm } from "@/components/product/product-form";

export const generateMetadata = () => pageTitle((t) => t.product.editTitle);

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [product, settings] = await Promise.all([getProductRow(id), getSettings()]);
  if (!product) notFound();
  const t = getDict(settings.language);
  const images = await signedImageMap([product.image_path]);
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title={t.product.editTitle}
        subtitle={product.name}
        back={
          <Link href={`/inventory/${id}`} className="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ChevronLeft className="size-4" />
            {t.common.back}
          </Link>
        }
      />
      <ProductForm product={product} imageUrl={product.image_path ? images[product.image_path] : null} />
    </div>
  );
}
