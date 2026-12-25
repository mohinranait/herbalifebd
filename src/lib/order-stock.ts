import { db } from "@/prisma/db";
import type { OrmFieldAccessor } from "@/lib/orm-types";

/** Statuses in which the ordered goods are no longer held for the order. */
export const CLOSED_STATUSES = ["CANCELLED", "RETURNED"];

export type OrderItemStockRef = {
  productId: string;
  variationId?: string | null;
  quantity: number | string;
};

type ProductRow = {
  id: string;
  name?: string | null;
  stock?: number | null;
  totalSold?: number | null;
  trackStock?: boolean | null;
};

type VariationRow = { id: string; name?: string | null; stock?: number | null };

type StockOps = Record<"stock" | "totalSold", { inc: (by: number) => unknown; set: (value: number) => unknown }>;

/* Every stock change below is one atomic `$inc` in the database, never "read the
 * number, then write a new one": two orders at the same moment would both read the
 * last piece and both sell it. */

/** The usable lines of an order with their product and variation, read in one go. */
async function loadLines(items: OrderItemStockRef[] | null | undefined) {
  const lines = (items || [])
    .map((item) => ({
      productId: item?.productId ? String(item.productId) : "",
      variationId: item?.variationId ? String(item.variationId) : "",
      qty: Math.max(0, Math.floor(Number(item?.quantity)) || 0),
    }))
    .filter((line) => line.productId && line.qty > 0);
  if (lines.length === 0) return [];

  const productIds = [...new Set(lines.map((line) => line.productId))];
  const variationIds = [...new Set(lines.map((line) => line.variationId).filter(Boolean))];

  const [products, variations] = (await Promise.all([
    db.orm.public.Product.where((p: OrmFieldAccessor) => p.id.in(productIds))
      .select("id", "name", "stock", "totalSold", "trackStock")
      .all(),
    variationIds.length > 0
      ? db.orm.public.ProductVariation.where((v: OrmFieldAccessor) => v.id.in(variationIds))
          .select("id", "name", "stock")
          .all()
      : [],
  ])) as [ProductRow[], VariationRow[]];

  const productById = new Map(products.map((p) => [String(p.id), p]));
  const variationById = new Map(variations.map((v) => [String(v.id), v]));

  return lines.flatMap((line) => {
    const product = productById.get(line.productId);
    // The product was deleted since: there is no stock left to keep
    if (!product) return [];
    return [{ qty: line.qty, product, variation: variationById.get(line.variationId) ?? null }];
  });
}

/** MongoDB cannot increment null: rows that never had a number start from 0. */
async function startFromZero(model: "Product" | "ProductVariation", row: ProductRow, field: "stock" | "totalSold") {
  if (row[field] !== null && row[field] !== undefined) return;
  await db.orm.public[model].where({ id: row.id, [field]: null }).updateAndCount({ [field]: 0 });
}

/** An order asks for more pieces than there are. */
export class InsufficientStockError extends Error {
  readonly available: number;

  constructor(
    readonly item: { productId: string; variationId: string | null; label: string },
    stock: number | null | undefined,
    readonly requested: number
  ) {
    const available = Math.max(0, Number(stock) || 0);
    super(`Insufficient stock for ${item.label}. Available: ${available}, Requested: ${requested}`);
    this.available = available;
  }
}

async function insufficientStock(product: ProductRow, variation: VariationRow | null, qty: number) {
  const model = variation ? "ProductVariation" : "Product";
  const row = (await db.orm.public[model].where({ id: (variation ?? product).id }).first()) as VariationRow | null;
  const name = product.name || product.id;
  return new InsufficientStockError(
    {
      productId: String(product.id),
      variationId: variation ? String(variation.id) : null,
      label: variation ? `${name} (${variation.name || "Variant"})` : name,
    },
    row?.stock,
    qty
  );
}

/** Adds to a stock number, or takes from it when `by` is negative. It stops at 0. */
export async function changeStock(
  model: "Product" | "ProductVariation",
  row: { id: string; stock?: number | null },
  by: number
) {
  if (by === 0) return;
  await startFromZero(model, row, "stock");
  const changed: number = await db.orm.public[model].where({ id: row.id })
    .where((r: OrmFieldAccessor) => r.stock.gte(-by))
    .updateAndCount((r: StockOps) => [r.stock.inc(by)]);
  if (!changed) await db.orm.public[model].where({ id: row.id }).updateAndCount({ stock: 0 });
}

/**
 * Takes the items of an order out of stock. All or nothing: when one item is not
 * available any more, what was already taken goes back and it throws.
 *
 * Returns a function that puts exactly the taken items back, for when the order
 * itself cannot be saved afterwards.
 */
export async function deductOrderStock(
  items: OrderItemStockRef[] | null | undefined
): Promise<() => Promise<void>> {
  const undo: (() => Promise<unknown>)[] = [];
  const release = async () => {
    for (const step of undo.splice(0).reverse()) {
      await step().catch((error: unknown) => console.error("Could not put stock back:", error));
    }
  };

  try {
    for (const { product, variation, qty } of await loadLines(items)) {
      const { id } = product;
      await startFromZero("Product", product, "totalSold");

      if (product.trackStock === false) {
        await db.orm.public.Product.where({ id }).updateAndCount((p: StockOps) => [p.totalSold.inc(qty)]);
        undo.push(() => db.orm.public.Product.where({ id }).updateAndCount((p: StockOps) => [p.totalSold.inc(-qty)]));
        continue;
      }

      if (variation) {
        const variationId = variation.id;
        const taken: number = await db.orm.public.ProductVariation.where({ id: variationId })
          .where((v: OrmFieldAccessor) => v.stock.gte(qty))
          .updateAndCount((v: StockOps) => [v.stock.inc(-qty)]);
        if (!taken) throw await insufficientStock(product, variation, qty);
        undo.push(() =>
          db.orm.public.ProductVariation.where({ id: variationId }).updateAndCount((v: StockOps) => [v.stock.inc(qty)])
        );
      }

      const taken: number = await db.orm.public.Product.where({ id })
        .where((p: OrmFieldAccessor) => p.stock.gte(qty))
        .updateAndCount((p: StockOps) => [p.stock.inc(-qty), p.totalSold.inc(qty)]);
      if (taken) {
        undo.push(() =>
          db.orm.public.Product.where({ id }).updateAndCount((p: StockOps) => [p.stock.inc(qty), p.totalSold.inc(-qty)])
        );
        continue;
      }

      if (!variation) throw await insufficientStock(product, null, qty);

      // The variation had enough, so it can be sold; only the product's total was out of step
      const before = Math.max(0, Number(product.stock) || 0);
      await db.orm.public.Product.where({ id }).updateAndCount((p: StockOps) => [p.stock.set(0), p.totalSold.inc(qty)]);
      undo.push(() =>
        db.orm.public.Product.where({ id }).updateAndCount((p: StockOps) => [
          p.stock.inc(Math.min(before, qty)),
          p.totalSold.inc(-qty),
        ])
      );
    }
  } catch (error) {
    await release();
    throw error;
  }

  return release;
}

/** Puts the items of an order back into stock (used on cancel, return and delete). */
export async function restoreOrderStock(items: OrderItemStockRef[] | null | undefined) {
  for (const { product, variation, qty } of await loadLines(items)) {
    const { id } = product;
    const tracked = product.trackStock !== false;
    if (tracked) await startFromZero("Product", product, "stock");

    const stockBack = (p: StockOps) => (tracked ? [p.stock.inc(qty)] : []);
    const updated: number = await db.orm.public.Product.where({ id })
      .where((p: OrmFieldAccessor) => p.totalSold.gte(qty))
      .updateAndCount((p: StockOps) => [...stockBack(p), p.totalSold.inc(-qty)]);
    if (!updated) {
      // Fewer sold than this order had: the counter stops at 0
      await db.orm.public.Product.where({ id }).updateAndCount((p: StockOps) => [...stockBack(p), p.totalSold.set(0)]);
    }

    if (variation && tracked) {
      await startFromZero("ProductVariation", variation, "stock");
      await db.orm.public.ProductVariation.where({ id: variation.id }).updateAndCount((v: StockOps) => [
        v.stock.inc(qty),
      ]);
    }
  }
}
