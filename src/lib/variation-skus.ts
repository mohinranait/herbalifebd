import { db } from "@/prisma/db";
import type { OrmFieldAccessor } from "@/lib/orm-types";

type WithSku = { sku?: string | null };

/** The SKU as it is saved; null when the field was left empty. */
export const savedSku = (variation: WithSku): string | null => String(variation.sku ?? "").trim() || null;

/**
 * A SKU stands for one variation of the whole shop, the database refuses a second one.
 * Tells what is wrong with the SKUs of a product before anything of it is saved.
 */
export async function skuProblem(variations: WithSku[], productId?: string): Promise<string | null> {
  const skus = variations.map(savedSku).filter((sku): sku is string => sku !== null);
  if (skus.length === 0) return null;

  const twice = skus.find((sku, index) => skus.indexOf(sku) !== index);
  if (twice) return `SKU "${twice}" is used by more than one variation. Each variation needs its own SKU.`;

  const rows = (await db.orm.public.ProductVariation.where((v: OrmFieldAccessor) => v.sku.in(skus)).all()) as Array<{
    sku: string;
    productId: string;
  }>;
  const taken = rows.find((row) => String(row.productId) !== String(productId));
  if (!taken) return null;

  const product = (await db.orm.public.Product.first({ id: taken.productId })) as { name?: string } | null;
  return `SKU "${taken.sku}" is already used by ${product?.name ? `"${product.name}"` : "another product"}. Please write another one.`;
}
