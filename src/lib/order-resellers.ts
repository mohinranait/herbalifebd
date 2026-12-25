import { OrmFieldAccessor, OrmIncludeBuilder } from "@/lib/orm-types";
import { db } from "@/prisma/db";

type Reseller = { id: string; name: string; phone?: string | null };

type ResellerInfo = {
  reseller?: Reseller | null;
  resellerCode?: string | null;
};

/** Who an order item was bought from, saved with the order. All null: the shop's own stock. */
type ItemSource = {
  resellerId: string | null;
  resellerName: string | null;
  resellerCode: string | null;
};

export const itemSource = ({ reseller, resellerCode }: ResellerInfo): ItemSource => ({
  resellerId: reseller ? String(reseller.id) : null,
  resellerName: reseller?.name ?? null,
  resellerCode: resellerCode ?? null,
});

type ItemRow = { productId?: unknown; source?: ItemSource | null };

const uniqueIds = (values: unknown[]) => [...new Set(values.filter(Boolean).map(String))];

/**
 * Adds to each order item who to buy it from and their product code, as they were when
 * it was ordered. Orders from before that was saved show what is set on the product now.
 * For admin responses only.
 */
export async function withResellers<T extends { items?: unknown }>(order: T): Promise<T> {
  const items = (Array.isArray(order.items) ? order.items : []) as ItemRow[];
  const resellerIds = uniqueIds(items.map((item) => item.source?.resellerId));
  const productIds = uniqueIds(items.map((item) => !item.source && item.productId));

  const [resellers, products] = (await Promise.all([
    resellerIds.length > 0
      ? db.orm.public.Reseller.where((r: OrmFieldAccessor) => r.id.in(resellerIds))
          .select("id", "name", "phone")
          .all()
      : [],
    productIds.length > 0
      ? db.orm.public.Product.where((p: OrmFieldAccessor) => p.id.in(productIds))
          .select("id", "resellerCode", "resellerId")
          .include("reseller", (r: OrmIncludeBuilder) => r.select("id", "name", "phone"))
          .all()
      : [],
  ])) as [Reseller[], ({ id: string } & ResellerInfo)[]];

  const resellerById = new Map(resellers.map((r) => [String(r.id), r]));
  const productById = new Map(products.map((p) => [String(p.id), p]));

  const infoOf = ({ source, productId }: ItemRow): ResellerInfo => {
    if (!source) return productById.get(String(productId)) ?? {};
    const { resellerId, resellerName, resellerCode } = source;
    if (!resellerId) return { resellerCode };
    // The current name and phone, or the saved name when the reseller was deleted since
    return { reseller: resellerById.get(resellerId) ?? { id: resellerId, name: resellerName ?? "" }, resellerCode };
  };

  return {
    ...order,
    items: items.map((item) => {
      const { reseller, resellerCode } = infoOf(item);
      return { ...item, reseller: reseller ?? null, resellerCode: resellerCode ?? null };
    }),
  };
}
