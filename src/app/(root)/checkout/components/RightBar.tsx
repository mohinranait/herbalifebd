import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { useAppSelector } from "@/hooks/hooks";
import { CURRENCY } from "@/lib/envSecret";
import { Lock, ShieldCheck, Tag, X, CheckCircle2, Loader2 } from "lucide-react";
import Image from "next/image";
import { TMethodList } from "../page";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { UseFormReturn } from "react-hook-form";
import { TCheckoutForm } from "@/components/validations/checkout";
import { useTranslation } from "@/hooks/useTranslation";
import { useState } from "react";
import { useValidateCouponMutation } from "@/redux/service/coupons";
import { toast } from "sonner";
import RegisterOfferNote from "@/components/shared/RegisterOfferNote";

export type AppliedCouponState = {
  code: string;
  discountAmount: number;
};

type Props = {
  deliveryCharge: number;
  selectedMethod: TMethodList | undefined;
  isLoading: boolean;
  form: UseFormReturn<TCheckoutForm>;
  appliedCoupon: AppliedCouponState | null;
  onApplyCoupon: (coupon: AppliedCouponState | null) => void;
  couponEnabled?: boolean;
  /** The discount for customers with an account, and its percentage */
  memberDiscount: number;
  memberPercent: number;
};

const RightBar = ({
  deliveryCharge,
  selectedMethod,
  form,
  isLoading,
  appliedCoupon,
  onApplyCoupon,
  couponEnabled = true,
  memberDiscount,
  memberPercent,
}: Props) => {
  const t = useTranslation();
  const { register, formState: { errors } } = form;
  const { carts, totalItems, subtotal } = useAppSelector((state) => state.cart);
  const [couponInput, setCouponInput] = useState(appliedCoupon?.code || "");
  const [validateCoupon, { isLoading: validatingCoupon }] = useValidateCouponMutation();

  const discount = appliedCoupon ? Math.min(appliedCoupon.discountAmount, subtotal) : 0;
  const total = Math.max(0, subtotal + deliveryCharge - discount - memberDiscount);

  const handleApplyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      toast.error("অনুগ্রহ করে কুপন কোড লিখুন");
      return;
    }
    try {
      const res = await validateCoupon({ code, subtotal }).unwrap();
      if (res?.data) {
        onApplyCoupon({
          code: res.data.code,
          discountAmount: res.data.discountAmount,
        });
        form.setValue("coupon.code", res.data.code);
        form.setValue("coupon.discountAmount", res.data.discountAmount);
        toast.success(res.message || "কুপন প্রয়োগ হয়েছে!");
      }
    } catch (err: unknown) {
      const msg =
        (err as { data?: { message?: string } })?.data?.message ||
        "কুপন কোডটি সঠিক নয়";
      toast.error(msg);
    }
  };

  const handleRemoveCoupon = () => {
    onApplyCoupon(null);
    setCouponInput("");
    form.setValue("coupon.code", "");
    form.setValue("coupon.discountAmount", 0);
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 sticky top-20 space-y-5">
      {/* Title */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <h3 className="font-bold text-base md:text-lg text-slate-800">
          {t["order-summary-title"] || "অর্ডার সারাংশ"}
        </h3>
        <span className="text-xs font-semibold bg-brand-light text-brand px-2.5 py-0.5 rounded-full border border-brand-border">
          {totalItems} {t["item-unit"] || "টি পণ্য"}
        </span>
      </div>

      {/* Cart Items List */}
      <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
        {carts.map((item, idx) => (
          <div key={idx} className="flex gap-3 py-2.5 border-b border-slate-100 last:border-0">
            <div className="w-14 h-14 rounded-lg bg-slate-50 border border-slate-100 overflow-hidden relative shrink-0">
              {item?.productImage && (
                <Image
                  src={`${item.productImage}`}
                  alt={item.productName}
                  className="w-full h-full object-cover"
                  width={60}
                  height={60}
                />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-xs md:text-sm text-slate-800 line-clamp-1 leading-snug">
                {item.productName}
              </p>
              {item?.selectedVariants && Object.keys(item.selectedVariants).length > 0 && (
                <p className="mt-0.5 text-[10px] text-slate-500">
                  {Object.keys(item.selectedVariants).map((key, index, array) => (
                    <span key={key} className="capitalize">
                      {key}: {item.selectedVariants && item.selectedVariants[key]}
                      {index !== array.length - 1 && " • "}
                    </span>
                  ))}
                </p>
              )}
              <p className="text-xs text-slate-500 mt-1 font-medium">
                পরিমাণ: {item.quantity} × {CURRENCY}{item.salePrice}
              </p>
            </div>
            <div className="text-right font-bold text-xs md:text-sm text-slate-800 shrink-0">
              {CURRENCY}{(item.salePrice * item.quantity).toLocaleString("en-IN")}
            </div>
          </div>
        ))}
      </div>

      <Separator />

      {/* Coupon Code Input */}
      {couponEnabled && (
        <div className="space-y-2">
          <Label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
            <Tag className="w-3.5 h-3.5 text-brand" />
            <span>কুপন কোড (যদি থাকে)</span>
          </Label>
          {appliedCoupon ? (
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs">
              <span className="flex items-center gap-1.5 font-semibold text-emerald-800">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>{appliedCoupon.code}</span>
                <span className="text-emerald-600">(-{CURRENCY}{discount})</span>
              </span>
              <button
                type="button"
                onClick={handleRemoveCoupon}
                className="text-slate-500 hover:text-rose-600 p-0.5 cursor-pointer"
                aria-label="Remove coupon"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex gap-2">
              <Input
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                placeholder="কুপন কোড লিখুন..."
                className="h-9 text-xs uppercase border-slate-200 focus-visible:ring-brand"
              />
              <Button
                type="button"
                variant="outline"
                disabled={validatingCoupon}
                onClick={handleApplyCoupon}
                className="h-9 px-3.5 text-xs font-semibold border-brand text-brand hover:bg-brand-light shrink-0 cursor-pointer"
              >
                {validatingCoupon ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  "প্রয়োগ করুন"
                )}
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Pricing Breakdown */}
      <div className="space-y-2.5 text-xs md:text-sm">
        <div className="flex justify-between text-slate-600">
          <span>{t["subtotal-text"] || "মোট পণ্যের মূল্য"}</span>
          <span className="font-semibold text-slate-800">
            {CURRENCY} {subtotal.toLocaleString("en-IN")}
          </span>
        </div>

        <div className="flex justify-between text-slate-600">
          <span>{t["delivery-charge-text"] || "ডেলিভারি চার্জ"}</span>
          {deliveryCharge === 0 ? (
            <span className="font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded text-xs">
              {t["free-text"] || "ফ্রি"}
            </span>
          ) : (
            <span className="font-semibold text-slate-800">
              {CURRENCY} {deliveryCharge}
            </span>
          )}
        </div>

        {discount > 0 && (
          <div className="flex justify-between text-slate-600">
            <span>{t["discount-text"] || "ডিসকাউন্ট"}</span>
            <span className="text-rose-600 font-semibold">-৳ {discount.toFixed(2)}</span>
          </div>
        )}

        {memberDiscount > 0 && (
          <div className="flex justify-between text-slate-600">
            <span>রেজিস্ট্রেশন ছাড় ({memberPercent.toLocaleString("bn-BD")}%)</span>
            <span className="text-rose-600 font-semibold">
              -{CURRENCY} {memberDiscount.toLocaleString("en-IN")}
            </span>
          </div>
        )}

        <Separator />

        <div className="flex justify-between items-baseline pt-1">
          <span className="text-sm md:text-base font-bold text-slate-800">
            {t["grand-total-payable"] || "সর্বমোট প্রদেয়"}
          </span>
          <span className="text-xl md:text-2xl font-bold text-rose-600">
            {CURRENCY} {total.toLocaleString("en-IN")}
          </span>
        </div>
      </div>

      {/* Manual Payment Instructions for bKash/Nagad */}
      {(selectedMethod?.value === "BKASH" || selectedMethod?.value === "NAGAD") && selectedMethod?.number && (
        <div className="p-4 bg-brand-light rounded-xl border border-brand-border space-y-2">
          <p className="text-xs md:text-sm font-semibold text-slate-800">
            {selectedMethod?.label} নাম্বার:{" "}
            <span className="font-bold text-brand select-all">{selectedMethod?.number}</span>
          </p>
          <p className="text-[11px] text-slate-600">
            এই নাম্বারে টাকা পাঠিয়ে নিচের ঘরে Transaction ID টি লিখে দিন:
          </p>

          <div>
            <Label className="text-xs font-medium text-slate-700">
              {selectedMethod?.label} Transaction ID *
            </Label>
            <Input
              placeholder="e.g. 9X29A8K9..."
              {...register("payment.transactionId")}
              className="mt-1 bg-white border-slate-200 text-xs"
            />
            {errors.payment?.transactionId?.message && (
              <p className="text-rose-500 text-[11px] mt-1">
                {errors.payment?.transactionId?.message}
              </p>
            )}
          </div>
        </div>
      )}

      <RegisterOfferNote amount={subtotal - discount} />

      {/* Place Order CTA Button */}
      <Button
        type="submit"
        disabled={isLoading}
        className="w-full h-12 md:h-13 bg-brand hover:bg-brand-hover active:scale-[0.99] text-white font-bold text-sm md:text-base rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2 shadow-xs"
      >
        <ShieldCheck className="w-5 h-5" />
        <span>
          {isLoading
            ? t["order-processing-btn"] || "অর্ডার প্রসেস হচ্ছে..."
            : t["place-order-btn"] || "অর্ডার কনফার্ম করুন"}
        </span>
      </Button>

      {/* Trust Seal */}
      <p className="text-center text-[11px] text-slate-500 flex items-center justify-center gap-1.5 pt-1">
        <Lock className="w-3.5 h-3.5 text-emerald-600" />
        <span>{t["checkout-trust-seal"] || "১০০% নিরাপদ ও এনক্রিপ্টেড চেকআউট"}</span>
      </p>
    </div>
  );
};

export default RightBar;
