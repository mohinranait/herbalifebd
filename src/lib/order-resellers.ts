import { OrmFieldAccessor, OrmIncludeBuilder } from "@/lib/orm-types";
import { db } from "@/prisma/db";

type ResellerInfo = {
  reseller?: { id: string; name: string; phone?: string | null } | null;
  resellerCode?: string | null;
};

/**
 * Adds to each order item who to buy it from and their product code, as set on
 * the product now. For admin responses only.
 */
export async function withResellers<T extends { items?: unknown }>(order: T): Promise<T> {
  const items = (Array.isArray(order.items) ? order.items : []) as { productId?: unknown }[];
  const ids = [...new Set(items.map((item) => item.productId && String(item.productId)).filter(Boolean))];
  if (ids.length === 0) return order;

  const products = (await db.orm.public.Product
    .where((p: OrmFieldAccessor) => p.id.in(ids))
    .select("id", "resellerCode", "resellerId")
    .include("reseller", (r: OrmIncludeBuilder) => r.select("id", "name", "phone"))
    .all()) as ({ id: string } & ResellerInfo)[];

  const byId = new Map(products.map((p) => [String(p.id), p]));
  return {
    ...order,
    items: items.map((item) => {
      const product = byId.get(String(item.productId));
      return {
        ...item,
        reseller: product?.reseller ?? null,
        resellerCode: product?.resellerCode ?? null,
      };
    }),
  };
}
