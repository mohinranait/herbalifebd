import { db } from "@/prisma/db";
import type { OrmFieldAccessor } from "@/lib/orm-types";
import { acc } from "@prisma/orm-mongo/query-builder";
import { ObjectId } from "@prisma/orm-mongo/bson";
import { MongoAndExpr, MongoFieldFilter } from "@prisma/orm-mongo/query-ast/execution";

/** A rating is a whole number from 1 to 5; anything else falls back to 5. */
export function normalizeRating(value: unknown, fallback = 5): number {
  const rating = Math.round(Number(value));
  if (!Number.isFinite(rating)) return fallback;
  return Math.min(5, Math.max(1, rating));
}

/** The longest review, as the review form allows it. */
export const MAX_REVIEW_LENGTH = 500;

/** Only someone who received a product may review it. */
export async function hasReceivedProduct(userId: string, productId: string): Promise<boolean> {
  const orders = (await db.orm.public.Order.where({ userId, orderStatus: "DELIVERED" })
    .where((o: OrmFieldAccessor) => o.isDeleted.ne(true))
    .select("id")
    .all()) as Array<{ id: string }>;
  if (orders.length === 0) return false;

  const item = await db.orm.public.OrderItem.where({ productId })
    .where((i: OrmFieldAccessor) => i.orderId.in(orders.map((order) => String(order.id))))
    .first();
  return Boolean(item);
}

/** Recomputes a product's average rating and review count via MongoDB aggregation. */
export async function recalculateProductRating(productId: string) {
  const runtime = await db.runtime();
  const productObjId = /^[a-f\d]{24}$/i.test(productId) ? new ObjectId(productId) : productId;

  const plan = db.query
    .from("comments")
    .match(
      MongoAndExpr.of([
        MongoFieldFilter.eq("productId", productObjId as unknown as string),
        MongoFieldFilter.eq("isApproved", true),
      ])
    )
    .group((c) => ({
      _id: null,
      total: acc.count(),
      avg: acc.avg(c.rating),
    }))
    .build();

  const rows = (await runtime.query(plan)) as Array<{ total?: number; avg?: number | null }>;
  const total = Number(rows[0]?.total) || 0;
  const avg = Number(rows[0]?.avg) || 0;

  await db.orm.products.where({ id: productId }).update({
    totalReviews: total,
    ratingsAverage: total > 0 ? Number(avg.toFixed(1)) : 0,
  });
}
