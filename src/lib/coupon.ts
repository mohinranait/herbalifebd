export type CouponRecord = {
  id: string;
  code: string;
  description?: string | null;
  discountType: string;
  discountValue: number;
  minOrderAmount?: number | null;
  maxDiscount?: number | null;
  usageLimit?: number | null;
  usedCount?: number | null;
  expiresAt?: string | Date | null;
  isActive?: boolean | null;
};

export type CouponEvalResult =
  | {
      valid: true;
      couponId: string;
      code: string;
      discountType: "percentage" | "fixed";
      discountValue: number;
      discountAmount: number;
    }
  | {
      valid: false;
      error: string;
    };

export const COUPON_LIMIT_MESSAGE = "এই কুপন কোডটির ব্যবহার সীমা শেষ হয়ে গেছে";

export function normalizeCouponCode(code: string): string {
  return String(code || "").trim().toUpperCase();
}

export function evaluateCoupon(
  coupon: CouponRecord | null | undefined,
  subtotal: number
): CouponEvalResult {
  if (!coupon) {
    return { valid: false, error: "কুপন কোডটি সঠিক নয়" };
  }

  if (coupon.isActive === false) {
    return { valid: false, error: "এই কুপন কোডটি বর্তমানে বন্ধ রয়েছে" };
  }

  if (coupon.expiresAt) {
    const expiry = new Date(coupon.expiresAt);
    if (!Number.isNaN(expiry.getTime()) && expiry.getTime() < Date.now()) {
      return { valid: false, error: "এই কুপন কোডটির মেয়াদ শেষ হয়ে গেছে" };
    }
  }

  const limit = Number(coupon.usageLimit) || 0;
  const used = Number(coupon.usedCount) || 0;
  if (limit > 0 && used >= limit) {
    return { valid: false, error: COUPON_LIMIT_MESSAGE };
  }

  const safeSubtotal = Math.max(0, Number(subtotal) || 0);
  const minOrder = Number(coupon.minOrderAmount) || 0;
  if (minOrder > 0 && safeSubtotal < minOrder) {
    return {
      valid: false,
      error: `এই কুপন ব্যবহার করতে কমপক্ষে ৳${minOrder} টাকার পণ্য থাকতে হবে`,
    };
  }

  const type = coupon.discountType === "percentage" ? "percentage" : "fixed";
  const value = Math.max(0, Number(coupon.discountValue) || 0);

  let discountAmount = 0;
  if (type === "percentage") {
    discountAmount = Number(((safeSubtotal * Math.min(100, value)) / 100).toFixed(2));
    const maxCap = Number(coupon.maxDiscount) || 0;
    if (maxCap > 0) {
      discountAmount = Math.min(discountAmount, maxCap);
    }
  } else {
    discountAmount = value;
  }

  discountAmount = Math.max(0, Math.min(safeSubtotal, Number(discountAmount.toFixed(2))));

  return {
    valid: true,
    couponId: coupon.id,
    code: coupon.code,
    discountType: type,
    discountValue: value,
    discountAmount,
  };
}
