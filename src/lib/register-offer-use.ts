import { createHash } from "node:crypto";
import { db } from "@/prisma/db";
import { isDuplicateError, type OrmFieldAccessor } from "./orm-types";
import type { RegisterOffer } from "./register-offer";

const notCancelled = (order: OrmFieldAccessor) => order.orderStatus.ne("CANCELLED");

/**
 * Whether this customer gets the offer. When it is for the first order only, neither the
 * account may have an order yet, nor may the phone number of the delivery have had the offer
 * before: a second account of the same person gets nothing.
 */
export async function canUseRegisterOffer(offer: RegisterOffer, userId: string, phone?: string): Promise<boolean> {
  if (!offer.firstOrderOnly) return true;

  const [ofAccount, ofPhone] = await Promise.all([
    db.orm.public.Order.where({ userId }).where(notCancelled).select("id").first(),
    phone
      ? db.orm.public.Order.where({ phone })
          .where((order: OrmFieldAccessor) => order.memberDiscount.gt(0))
          .where(notCancelled)
          .select("id")
          .first()
      : null,
  ]);
  return !ofAccount && !ofPhone;
}

/** The database takes an id only once: whoever saves it first has the lock. */
const lockId = (value: string) => createHash("sha256").update(value).digest("hex").slice(0, 24);

const LOCK_SECONDS = 30;
const LOCK_TRIES = 25;

async function takeLock(id: string): Promise<boolean> {
  try {
    await db.orm.public.OfferLock.create({ id });
    return true;
  } catch (error) {
    if (!isDuplicateError(error)) throw error;
  }
  // Left behind by a server that stopped in the middle of an order
  await db.orm.public.OfferLock.where({ id })
    .where((lock: OrmFieldAccessor) => lock.createdAt.lt(new Date(Date.now() - LOCK_SECONDS * 1000)))
    .deleteAndCount();
  return false;
}

/**
 * Makes orders with the first-order offer wait for each other when they are of the same account
 * or go to the same phone number, and then looks again: several orders sent at the same moment
 * get the offer once. Answers null when it is used up. Otherwise the order is to be saved now,
 * and the returned function to be called after that.
 */
export async function claimRegisterOffer(
  offer: RegisterOffer,
  userId: string,
  phone: string
): Promise<(() => Promise<void>) | null> {
  const held: string[] = [];
  const release = async () => {
    // What stays is thrown away after LOCK_SECONDS, so it is no reason to refuse the order
    await Promise.allSettled(held.map((id) => db.orm.public.OfferLock.where({ id }).delete()));
  };

  try {
    // Always in the same order, so that two orders cannot wait for each other
    for (const id of [lockId(`account:${userId}`), lockId(`phone:${phone}`)].sort()) {
      for (let tries = 1; !(await takeLock(id)); tries++) {
        if (tries >= LOCK_TRIES) throw new Error("আপনার আরেকটি অর্ডার সম্পন্ন হচ্ছে। একটু পরে আবার চেষ্টা করুন।");
        await new Promise((resolve) => setTimeout(resolve, 200));
      }
      held.push(id);
    }
    if (await canUseRegisterOffer(offer, userId, phone)) return release;
  } catch (error) {
    await release();
    throw error;
  }

  await release();
  return null;
}
