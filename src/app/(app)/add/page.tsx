import type { Metadata } from "next";
import { getSettings } from "@/lib/data";
import { getDict } from "@/lib/i18n";
import { PageHeader } from "@/components/shared";
import { ProductForm } from "@/components/product/product-form";

export const metadata: Metadata = { title: "Add product" };

export default async function AddProductPage() {
  const t = getDict((await getSettings()).language);
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={t.product.newTitle} />
      <ProductForm />
    </div>
  );
}
