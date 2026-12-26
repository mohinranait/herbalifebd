import type { IAppSettings } from "@/models/app-setting";

export type RegisterOffer = { percent: number; firstOrderOnly: boolean };

/** The discount for customers with an account (Admin → Settings → Register Offer), or null while it is off. */
export function registerOffer(settings: Partial<IAppSettings> | null | undefined): RegisterOffer | null {
  const { enabled, percent, firstOrderOnly } = settings?.registerOffer ?? {};
  const value = Math.min(100, Math.max(0, Number(percent) || 0));
  return enabled && value > 0 ? { percent: value, firstOrderOnly: firstOrderOnly !== false } : null;
}

/**
 * What the offer takes off `amount` (the products, after a coupon). In whole taka: most
 * customers pay in cash at the door.
 */
export const offerDiscount = (offer: RegisterOffer, amount: number) =>
  Math.round((Math.max(0, amount) * offer.percent) / 100);
