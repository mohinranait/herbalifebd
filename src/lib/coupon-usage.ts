import { db } from "@/prisma/db";
import type { CouponRecord } from "@/lib/coupon";
import type { OrmFieldAccessor } from "@/lib/orm-types";

type CounterOps = { usedCount: { inc: (by: number) => unknown } };

/**
 * Counts one use of a coupon, unless its limit is already reached. The check and
 * the count are one atomic update, so two orders cannot share the last use.
 */
export async function claimCouponUse(coupon: CouponRecord): Promise<boolean> {
  if (coupon.usedCount === null || coupon.usedCount === undefined) {
    // MongoDB cannot increment null
    await db.orm.public.Coupon.where({ id: coupon.id, usedCount: null }).updateAndCount({ usedCount: 0 });
  }

  let query = db.orm.public.Coupon.where({ id: coupon.id });
  const limit = Number(coupon.usageLimit) || 0;
  if (limit > 0) {
    query = query.where((c: OrmFieldAccessor) => c.usedCount.lt(limit));
  }

  const counted: number = await query.updateAndCount((c: CounterOps) => [c.usedCount.inc(1)]);
  return counted > 0;
}

/** Gives a claimed use back (the order could not be created). */
export async function releaseCouponUse(couponId: string) {
  await db.orm.public.Coupon.where({ id: couponId })
    .where((c: OrmFieldAccessor) => c.usedCount.gt(0))
    .updateAndCount((c: CounterOps) => [c.usedCount.inc(-1)]);
}
