import { db } from "@/prisma/db";

/** Statuses in which the ordered goods are no longer held for the order. */
export const CLOSED_STATUSES = ["CANCELLED", "RETURNED"];

export type OrderItemStockRef = {
  productId: string;
  variationId?: string | null;
  quantity: number | string;
};

/** Ensures enough stock exists before taking items out of stock (e.g. re-opening a closed order). */
export async function validateOrderStockAvailability(items: OrderItemStockRef[] | null | undefined) {
  const neededByProduct = new Map<string, number>();
  const neededByVariation = new Map<string, number>();

  for (const item of items || []) {
    const qty = Math.max(0, Number(item?.quantity) || 0);
    if (!qty) continue;
    if (item.productId) {
      neededByProduct.set(item.productId, (neededByProduct.get(item.productId) || 0) + qty);
    }
    if (item.variationId) {
      neededByVariation.set(item.variationId, (neededByVariation.get(item.variationId) || 0) + qty);
    }
  }

  const untrackableProductIds = new Set<string>();
  for (const [productId, needed] of neededByProduct.entries()) {
    const product = await db.orm.public.Product.where({ id: productId }).first();
    if (!product) continue;
    if (product.trackStock === false) {
      untrackableProductIds.add(productId);
      continue;
    }
    const available = Number(product.stock) || 0;
    if (available < needed) {
      throw new Error(`Insufficient stock for ${product.name || productId}. Available: ${available}, Requested: ${needed}`);
    }
  }

  for (const [variationId, needed] of neededByVariation.entries()) {
    const variation = await db.orm.public.ProductVariation.where({ id: variationId }).first();
    if (!variation) continue;
    if (variation.productId && untrackableProductIds.has(String(variation.productId))) continue;
    const available = Number(variation.stock) || 0;
    if (available < needed) {
      throw new Error(`Insufficient stock for variation ${variation.name || variationId}. Available: ${available}, Requested: ${needed}`);
    }
  }
}

/** Puts the items of an order back into stock (used on cancel, return and delete). */
export async function restoreOrderStock(items: OrderItemStockRef[] | null | undefined) {
  for (const item of items || []) {
    const qty = Math.max(0, Number(item?.quantity) || 0);
    if (!qty) continue;

    let trackStock = true;
    if (item.productId) {
      const product = await db.orm.public.Product.where({ id: item.productId }).first();
      if (product) {
        trackStock = product.trackStock !== false;
        await db.orm.public.Product.where({ id: product.id }).update({
          ...(trackStock ? { stock: (product.stock || 0) + qty } : {}),
          totalSold: Math.max(0, (product.totalSold || 0) - qty),
        });
      }
    }

    if (item.variationId && trackStock) {
      const variation = await db.orm.public.ProductVariation.where({ id: item.variationId }).first();
      if (variation) {
        await db.orm.public.ProductVariation.where({ id: variation.id }).update({
          stock: (variation.stock || 0) + qty,
        });
      }
    }
  }
}

/** Takes the items of an order out of stock again (a cancelled order is re-opened). */
export async function deductOrderStock(items: OrderItemStockRef[] | null | undefined) {
  for (const item of items || []) {
    const qty = Math.max(0, Number(item?.quantity) || 0);
    if (!qty) continue;

    let trackStock = true;
    if (item.productId) {
      const product = await db.orm.public.Product.where({ id: item.productId }).first();
      if (product) {
        trackStock = product.trackStock !== false;
        await db.orm.public.Product.where({ id: product.id }).update({
          ...(trackStock ? { stock: Math.max(0, (product.stock || 0) - qty) } : {}),
          totalSold: (product.totalSold || 0) + qty,
        });
      }
    }

    if (item.variationId && trackStock) {
      const variation = await db.orm.public.ProductVariation.where({ id: item.variationId }).first();
      if (variation) {
        await db.orm.public.ProductVariation.where({ id: variation.id }).update({
          stock: Math.max(0, (variation.stock || 0) - qty),
        });
      }
    }
  }
}
