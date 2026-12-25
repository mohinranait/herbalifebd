import { CURRENCY } from "@/lib/envSecret";
import type { IAppSettings } from "@/models/app-setting";

export type FaqItem = { title: string; contents: string[] };

/** What the delivery costs, from Admin → Settings → Shipping. */
export function deliveryCharge(setting: Partial<IAppSettings> | null | undefined): string {
  const zones = setting?.shipping?.shippingZones || [];
  const freeFrom = Number(setting?.shipping?.freeShippingThreshold) || 0;
  const amount = (value: number) => `${CURRENCY} ${value.toLocaleString()}`;

  return [
    zones.length > 0 && `${zones.map((z) => `${z.areaName}: ${z.fee > 0 ? amount(z.fee) : "ফ্রি"}`).join(", ")}।`,
    freeFrom > 0 && `${amount(freeFrom)} বা তার বেশি অর্ডারে ডেলিভারি ফ্রি।`,
  ]
    .filter(Boolean)
    .join(" ");
}

/* What the shop promises its customers: said once here, for the landing pages, the FAQ page
 * and the delivery and return policy. */
export const DELIVERY_TIME = "ঢাকার ভিতরে সাধারণত ২৪ থেকে ৪৮ ঘণ্টা, ঢাকার বাইরে ২ থেকে ৩ কার্যদিবস।";
export const CHECK_BEFORE_PAYING = "ডেলিভারি ম্যানের সামনে প্যাকেট খুলে পণ্য দেখে নিন, তারপর টাকা দিন।";
export const RETURN_POLICY =
  "ভুল বা ক্ষতিগ্রস্ত পণ্য পেলে সঙ্গে সঙ্গে ডেলিভারি ম্যানকে ফেরত দিন, অথবা ৭ দিনের মধ্যে আমাদের কল করুন। আমরা বদলে দেব।";

/** Questions about ordering only, so the answers are true for every product. */
export function orderingFaqs(setting: Partial<IAppSettings> | null | undefined, isFreeShipping = false): FaqItem[] {
  const charge = isFreeShipping ? "এই পণ্যে সারা দেশে ডেলিভারি সম্পূর্ণ ফ্রি।" : deliveryCharge(setting);

  return [
    { title: "অর্ডার করতে অগ্রিম টাকা দিতে হবে?", contents: ["না। পণ্য হাতে পেয়ে ডেলিভারি ম্যানকে টাকা দেবেন।"] },
    ...(charge ? [{ title: "ডেলিভারি চার্জ কত?", contents: [charge] }] : []),
    { title: "কত দিনে পণ্য হাতে পাব?", contents: [DELIVERY_TIME] },
    { title: "টাকা দেওয়ার আগে পণ্য দেখে নিতে পারব?", contents: [`হ্যাঁ। ${CHECK_BEFORE_PAYING}`] },
    { title: "পণ্যে সমস্যা থাকলে কী করব?", contents: [RETURN_POLICY] },
  ];
}
