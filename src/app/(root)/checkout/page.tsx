"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { trackAddPaymentInfo, trackInitiateCheckout } from "@/lib/tracking";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Separator } from "@/components/ui/separator";
import { ShoppingBag, MapPin, CheckCircle2 } from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/hooks/hooks";
import { useFormDraft } from "@/hooks/useFormDraft";
import { useRegisterOffer } from "@/hooks/useRegisterOffer";
import { CURRENCY } from "@/lib/envSecret";
import PersistReady from "@/providers/PersistReady";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { checkoutSchema, TCheckoutForm } from "@/components/validations/checkout";
import { useCreateOrderMutation } from "@/redux/service/orders";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { useGetAppSettingQuery } from "@/redux/service/setting";
import RightBar, { AppliedCouponState } from "./components/RightBar";
import PaymentMethod from "./components/PaymentMethod";
import { IOutOfStockResponse, IPriceChangedResponse, TPaymentMethod } from "@/redux/service/orders/type";
import { clearShoppingCarts, syncCartPrices, syncCartStock } from "@/redux/features/cartSlice";
import handleErrors, { ErrorResponse } from "@/lib/handle-error";
import Link from "next/link";
import { Button } from "@/components/ui/button";

type TPaymentMethodType = {
  cod: boolean;
  bKash: {
    enabled: boolean;
    merchantNumber?: string;
  };
  nagad: {
    enabled: boolean;
    merchantNumber?: string;
  };
};

export type TMethodList = {
  value: TPaymentMethod;
  label: string;
  icon: string | null;
  number?: string | null;
};

// The cart lives in localStorage: wait for it instead of flashing "nothing to check out"
export default function CheckoutPage() {
  return (
    <PersistReady fallback={<div className="min-h-[70vh] bg-[#f8fafc]" />}>
      <CheckoutPageContent />
    </PersistReady>
  );
}

function CheckoutPageContent() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { user } = useAppSelector((state) => state.auth);
  const { data: appSetting, refetch: refetchAppSetting } = useGetAppSettingQuery();
  const [createOrder, { isLoading }] = useCreateOrderMutation();
  const { carts, subtotal } = useAppSelector((state) => state.cart);
  const trackedCheckoutRef = useRef(false);
  const [zone, setZone] = useState<{
    areaName: string;
    fee: number;
  } | null>(null);
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCouponState | null>(null);
  // The discount for customers with an account; the server refused it when it was used before
  const { percent: offerPercent, eligible, worth } = useRegisterOffer();
  const [offerRefused, setOfferRefused] = useState(false);
  const couponDiscount = appliedCoupon ? Math.min(appliedCoupon.discountAmount, subtotal) : 0;
  const memberDiscount = eligible && !offerRefused ? worth(subtotal - couponDiscount) : 0;

  const isShippingProduct = carts?.some((item) => !item.freeShipping);
  const freeShippingThreshold = Number(appSetting?.shipping?.freeShippingThreshold) || 0;
  const qualifiesForFreeShipping = freeShippingThreshold > 0 && subtotal >= freeShippingThreshold;

  const paymentMethodss = useMemo(() => {
    const methods = appSetting?.paymentMethods as TPaymentMethodType;
    const list: TMethodList[] = [];

    if (methods?.cod) {
      list.push({
        value: "COD",
        label: "ক্যাশ অন ডেলিভারি",
        icon: "cod.png",
      });
    }
    if (methods?.bKash?.enabled) {
      list.push({
        value: "BKASH",
        label: "বিকাশ (bKash)",
        icon: "bkash.png",
        number: methods.bKash.merchantNumber || "017XXXXXXXX",
      });
    }
    if (methods?.nagad?.enabled) {
      list.push({
        value: "NAGAD",
        label: "নগদ (Nagad)",
        icon: "Nagad-png.png",
        number: methods.nagad.merchantNumber || "019XXXXXXXX",
      });
    }

    return list;
  }, [appSetting?.paymentMethods]);

  let deliveryCharge = 0;
  if (isShippingProduct && !qualifiesForFreeShipping) {
    deliveryCharge = zone ? zone?.fee : (Number(appSetting?.shipping?.defaultShippingFee) || 0);
  }

  const zones = useMemo(() => {
    return appSetting?.shipping?.shippingZones || [];
  }, [appSetting?.shipping?.shippingZones]);

  const form = useForm<TCheckoutForm>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      payment: {
        method: "COD",
        status: "PENDING",
      },
    },
  });

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = form;

  const paymentMethod = watch("payment.method");

  // A login with Google or Facebook leaves this page: what was typed is there again afterwards
  useFormDraft(
    "checkout-draft",
    () => {
      const { shippingAddress, customerNote } = form.getValues();
      return { shippingAddress, customerNote, area: zone?.areaName };
    },
    (draft) => {
      if (draft.shippingAddress) setValue("shippingAddress", draft.shippingAddress);
      if (draft.customerNote) setValue("customerNote", draft.customerNote);
      const area = zones.find((z) => z.areaName === draft.area);
      if (area) setZone(area);
    }
  );

  // Cash on delivery is chosen from the start, but the shop may not offer it
  useEffect(() => {
    if (paymentMethodss.length > 0 && !paymentMethodss.some((method) => method.value === paymentMethod)) {
      setValue("payment.method", paymentMethodss[0].value);
    }
  }, [paymentMethodss, paymentMethod, setValue]);

  useEffect(() => {
    if (!trackedCheckoutRef.current && carts && carts.length > 0 && appSetting?.tracking) {
      trackedCheckoutRef.current = true;
      const calculatedSubtotal =
        subtotal || carts.reduce((sum, c) => sum + (Number(c.salePrice) || 0) * (c.quantity || 1), 0);
      trackInitiateCheckout(
        appSetting.tracking,
        carts.map((c) => ({
          id: c.productId,
          name: c.productName,
          price: c.salePrice,
          quantity: c.quantity,
          category: c.categoryName,
          brand: c.brandName,
        })),
        calculatedSubtotal,
        user?.id
          ? {
              userId: user.id,
              fullName: user.name,
              phone: user.phone ?? undefined,
              country: "bd",
            }
          : undefined
      );
    }
  }, [carts, subtotal, appSetting?.tracking, user]);

  const onSubmit = async (data: TCheckoutForm) => {
    if (!carts || carts.length === 0) {
      toast.warning("আপনার কার্ট খালি রয়েছে");
      return;
    }

    const orderItems = carts.map((c) => ({
      id: c.productId,
      name: c.productName,
      price: c.salePrice,
      quantity: c.quantity,
      category: c.categoryName,
      brand: c.brandName,
    }));
    const calculatedSubtotal =
      subtotal || carts.reduce((sum, c) => sum + (Number(c.salePrice) || 0) * (c.quantity || 1), 0);

    const total = Math.max(0, calculatedSubtotal - couponDiscount - memberDiscount + deliveryCharge);

    trackAddPaymentInfo(
      appSetting?.tracking,
      orderItems,
      total,
      data.payment?.method || "COD",
      {
        userId: user?.id || null,
        fullName: data.shippingAddress?.fullName || user?.name || null,
        phone: data.shippingAddress?.phone || user?.phone || null,
        address: data.shippingAddress?.address || null,
        city: zone?.areaName || null,
        postalCode: data.shippingAddress?.postalCode || null,
        country: "bd",
      }
    );

    const payload = {
      ...data,
      coupon: appliedCoupon
        ? { code: appliedCoupon.code, discountAmount: couponDiscount }
        : undefined,
      userId: user?.id || null,
      items: carts,
      pricing: {
        shippingCharge: deliveryCharge,
      },
      trackingCity: zone?.areaName || undefined,
      eventSourceUrl: typeof window !== "undefined" ? window.location.href : undefined,
      expectedTotal: total,
      memberDiscount,
    };

    try {
      const { data: resData } = await createOrder(payload).unwrap();
      toast.success("অর্ডার সফলভাবে সম্পন্ন হয়েছে!");
      dispatch(clearShoppingCarts());
      router.push(`/order/success?oid=${resData?.trackingNumber}`);
    } catch (error) {
      const answer = (error as { data?: Partial<IPriceChangedResponse> | IOutOfStockResponse })?.data;
      if (answer?.code === "OUT_OF_STOCK") {
        dispatch(syncCartStock(answer));
        toast.error(answer.message, {
          duration: 10000,
          action: { label: "কার্ট দেখুন", onClick: () => router.push("/cart") },
        });
        return;
      }
      if (answer?.code === "PRICE_CHANGED") {
        // Show the real total first; nothing is ordered until the customer confirms again
        dispatch(syncCartPrices(answer.items || []));
        if (appliedCoupon && answer.couponDiscount !== undefined) {
          setAppliedCoupon({ ...appliedCoupon, discountAmount: answer.couponDiscount });
        }
        if (answer.memberDiscount === 0) setOfferRefused(true);
        const { data: latest } = await refetchAppSetting();
        const latestZones = latest?.shipping?.shippingZones;
        if (latestZones) {
          setZone((current) => latestZones.find((z) => z.areaName === current?.areaName) ?? null);
        }
        toast.warning(answer.message, { duration: 10000 });
        return;
      }
      console.log(error);
      handleErrors(error as ErrorResponse);
    }
  };

  useEffect(() => {
    // Only when there is still none: the draft may have put the chosen one back in this same moment
    if (zones.length > 0 && !zone) {
      setZone((current) => current ?? zones[0]);
    }
  }, [zones, zone]);

  const selectedMethod = useMemo(() => {
    if (!paymentMethod) return;
    return paymentMethodss?.find((item) => item.value === paymentMethod);
  }, [paymentMethod, paymentMethodss]);

  if (!carts || carts.length === 0) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center px-4 py-16 bg-[#f8fafc]">
        <div className="text-center max-w-md bg-white border border-slate-200 rounded-2xl p-8 sm:p-12">
          <div className="w-20 h-20 rounded-full bg-brand-light text-brand flex items-center justify-center mx-auto mb-5 border border-brand-border">
            <ShoppingBag className="w-10 h-10" />
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-800 mb-2">
            চেকআউট করার জন্য কোনো পণ্য নেই
          </h2>
          <p className="text-sm text-slate-500 mb-6 leading-relaxed">
            আপনার কার্ট খালি। পছন্দের পণ্য নির্বাচন করে কার্টে যোগ করুন।
          </p>
          <Link href="/shop">
            <Button size="lg" className="bg-brand hover:bg-brand-hover text-brand-foreground font-semibold rounded-xl h-11 px-8">
              কেনাকাটা করুন
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] py-6 sm:py-10 px-3 sm:px-4">
      <div className="container mx-auto max-w-[1276px]">
        {/* Page Title */}
        <div className="mb-6 pb-4 border-b border-slate-200">
          <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-slate-800 tracking-tight flex items-center gap-2.5">
            <ShoppingBag className="w-6 h-6 md:w-7 md:h-7 text-brand" />
            <span>চেকআউট ও অর্ডার কনফার্মেশন</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            সঠিক নাম, ঠিকানা ও মোবাইল নাম্বার দিয়ে অর্ডারটি কনফার্ম করুন
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)}>
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            {/* Left Side: Delivery Information & Payment (3 Cols) */}
            <div className="lg:col-span-3 space-y-6">
              {/* Delivery Information Card */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 md:p-6 space-y-5">
                <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                  <div className="w-8 h-8 rounded-lg bg-brand-light text-brand flex items-center justify-center">
                    <MapPin className="w-4 h-4" />
                  </div>
                  <h2 className="text-base md:text-lg font-bold text-slate-800">
                    ডেলিভারি তথ্য
                  </h2>
                </div>

                {/* Name & Phone */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label className="text-xs font-semibold text-slate-700">
                      আপনার নাম <span className="text-rose-500">*</span>
                    </Label>
                    <Input
                      {...register("shippingAddress.fullName")}
                      placeholder="e.g. মোঃ রহিম"
                      className="mt-1.5 h-10 border-slate-200 text-sm focus-visible:ring-brand"
                    />
                    {errors.shippingAddress?.fullName?.message && (
                      <p className="text-rose-500 text-xs mt-1">
                        {errors.shippingAddress?.fullName?.message}
                      </p>
                    )}
                  </div>

                  <div>
                    <Label className="text-xs font-semibold text-slate-700">
                      মোবাইল নাম্বার <span className="text-rose-500">*</span>
                    </Label>
                    <Input
                      {...register("shippingAddress.phone")}
                      type="tel"
                      placeholder="e.g. 017XXXXXXXX"
                      className="mt-1.5 h-10 border-slate-200 text-sm focus-visible:ring-brand"
                    />
                    {errors.shippingAddress?.phone?.message && (
                      <p className="text-rose-500 text-xs mt-1">
                        {errors.shippingAddress?.phone?.message}
                      </p>
                    )}
                  </div>
                </div>

                <Separator />

                {/* Delivery Zone */}
                {isShippingProduct && !qualifiesForFreeShipping ? (
                  <div>
                    <Label className="text-xs font-semibold text-slate-700 mb-2.5 block">
                      ডেলিভারি এরিয়া বেছে নিন <span className="text-rose-500">*</span>
                    </Label>
                    <RadioGroup
                      value={zone?.areaName}
                      onValueChange={(v) => {
                        const findZone = zones?.find((ite) => ite.areaName === v);
                        setZone(findZone || null);
                      }}
                      className="grid grid-cols-1 sm:grid-cols-2 gap-3"
                    >
                      {zones?.map((zon, index) => {
                        const isSelected = zone?.areaName === zon.areaName;
                        return (
                          <div
                            key={index}
                            onClick={() => setZone(zon)}
                            className={`border rounded-xl p-3.5 cursor-pointer transition-all ${
                              isSelected
                                ? "border-2 border-brand bg-brand-light text-slate-900 shadow-xs"
                                : "border-slate-200 hover:border-slate-300 bg-white text-slate-700"
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <RadioGroupItem
                                value={zon.areaName}
                                id={`zone-${index}`}
                              />
                              <Label
                                htmlFor={`zone-${index}`}
                                className="flex flex-col cursor-pointer items-start flex-1"
                              >
                                <span className="font-semibold text-xs md:text-sm text-left">
                                  {zon.areaName}
                                </span>
                                <span className="text-xs font-bold text-brand mt-0.5">
                                  ডেলিভারি চার্জ: {CURRENCY}{zon.fee}
                                </span>
                              </Label>
                            </div>
                          </div>
                        );
                      })}
                    </RadioGroup>
                  </div>
                ) : (
                  <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>এই অর্ডারে সম্পূর্ণ ফ্রি ডেলিভারি পাচ্ছেন!</span>
                  </div>
                )}

                {/* Address */}
                <div>
                  <Label className="text-xs font-semibold text-slate-700">
                    সম্পূর্ণ ঠিকানা <span className="text-rose-500">*</span>
                  </Label>
                  <Textarea
                    {...register("shippingAddress.address")}
                    placeholder="বাড়ি নম্বর, রোড নম্বর, এলাকা, থানা, জেলা..."
                    className="mt-1.5 min-h-20 border-slate-200 text-sm focus-visible:ring-brand"
                  />
                  {errors.shippingAddress?.address?.message && (
                    <p className="text-rose-500 text-xs mt-1">
                      {errors.shippingAddress?.address?.message}
                    </p>
                  )}
                </div>

                {/* Customer Note */}
                <div>
                  <Label className="text-xs font-semibold text-slate-700">
                    অর্ডার নোট (ঐচ্ছিক)
                  </Label>
                  <Textarea
                    {...register("customerNote")}
                    placeholder="ডেলিভারি সংক্রান্ত কোনো নির্দেশনা থাকলে লিখতে পারেন..."
                    className="mt-1.5 min-h-16 border-slate-200 text-sm focus-visible:ring-brand"
                  />
                </div>
              </div>

              {/* Payment Method Card */}
              <PaymentMethod
                paymentMethod={paymentMethod}
                paymentMethodss={paymentMethodss}
                callBack={(value) => setValue("payment.method", value as "COD" | "BKASH")}
              />
            </div>

            {/* Right Side: Order Summary (2 Cols) */}
            <div className="lg:col-span-2">
              <RightBar
                deliveryCharge={deliveryCharge}
                selectedMethod={selectedMethod}
                form={form}
                isLoading={isLoading}
                appliedCoupon={appliedCoupon}
                onApplyCoupon={setAppliedCoupon}
                memberDiscount={memberDiscount}
                memberPercent={offerPercent}
                couponEnabled={appSetting?.features?.couponSystem !== false}
              />
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
