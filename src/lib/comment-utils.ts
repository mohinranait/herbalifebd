import { db } from "@/prisma/db";
import { acc } from "@prisma/orm-mongo/query-builder";
import { ObjectId } from "@prisma/orm-mongo/bson";
import { MongoAndExpr, MongoFieldFilter } from "@prisma/orm-mongo/query-ast/execution";

/** A rating is a whole number from 1 to 5; anything else falls back to 5. */
export function normalizeRating(value: unknown, fallback = 5): number {
  const rating = Math.round(Number(value));
  if (!Number.isFinite(rating)) return fallback;
  return Math.min(5, Math.max(1, rating));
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
