export type ComputedPrice = {
  originalPrice: number;
  discountAmount: number;
  finalPrice: number;
  discountPercent: number;
};

/**
 * Computes effective price & discount supporting both fixed discount and percentage fallback.
 * Never returns negative values.
 */
export function computeEffectivePrice(
  price?: number | null,
  fixedDiscount?: number | null,
  percentDiscount?: number | null
): ComputedPrice {
  const originalPrice = Math.max(0, Number(price) || 0);
  const fixed = Math.max(0, Number(fixedDiscount) || 0);
  const percent = Math.min(100, Math.max(0, Number(percentDiscount) || 0));

  let discountAmount = 0;
  if (fixed > 0) {
    discountAmount = Math.min(originalPrice, fixed);
  } else if (percent > 0 && originalPrice > 0) {
    discountAmount = Math.min(
      originalPrice,
      Number(((originalPrice * percent) / 100).toFixed(2))
    );
  }

  const finalPrice = Math.max(0, Number((originalPrice - discountAmount).toFixed(2)));
  const effectivePercent =
    percent > 0
      ? percent
      : originalPrice > 0 && discountAmount > 0
        ? Number(((discountAmount / originalPrice) * 100).toFixed(2))
        : 0;

  return {
    originalPrice,
    discountAmount,
    finalPrice,
    discountPercent: effectivePercent,
  };
}
