import { pageTitle } from "@/lib/i18n/server";
import { notFound } from "next/navigation";
import { getProductRow, getSettings, signedImageMap } from "@/lib/data";
import { computeProduct } from "@/lib/finance";
import { todayISO } from "@/lib/dates";
import { ProductDetail } from "@/components/product/product-detail";

export const generateMetadata = () => pageTitle((t) => t.common.product);

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [row, settings] = await Promise.all([getProductRow(id), getSettings()]);
  if (!row) notFound();
  const m = computeProduct(row, settings.base_currency, todayISO());
  const images = await signedImageMap([row.image_path]);
  return <ProductDetail row={row} m={m} imageUrl={row.image_path ? (images[row.image_path] ?? null) : null} />;
}
