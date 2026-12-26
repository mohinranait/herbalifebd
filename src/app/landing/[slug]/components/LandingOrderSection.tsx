'use client';

import React, { useState, useMemo, useRef } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { AlertCircle, Loader2, Minus, Plus } from 'lucide-react';
import { CURRENCY } from '@/lib/envSecret';
import { normalizePhone } from '@/lib/phone';
import { computeEffectivePrice } from '@/lib/pricing';
import { IProduct, IProductVariant } from '@/redux/service/products/type';
import { ICartItem, IOutOfStockResponse, IPriceChangedResponse } from '@/redux/service/orders/type';
import { IAppSettings } from '@/models/app-setting';
import { useCreateOrderMutation } from '@/redux/service/orders';
import { useAppSelector } from '@/hooks/hooks';
import { useFormDraft } from '@/hooks/useFormDraft';
import { useRegisterOffer } from '@/hooks/useRegisterOffer';
import RegisterOfferNote from '@/components/shared/RegisterOfferNote';
import { useGetAppSettingQuery } from '@/redux/service/setting';
import { trackAddPaymentInfo, trackInitiateCheckout } from '@/lib/tracking';
import { toast } from 'sonner';
import { PRODUCT_IMG } from '@/lib/default-import';

interface LandingOrderSectionProps {
  product: IProduct;
  appSetting?: IAppSettings | null;
  phone: string;
}

interface VariantSelectionState {
  [variantId: string]: {
    selected: boolean;
    quantity: number;
  };
}

const STEPS = [
  { title: 'ফর্মটি পূরণ করুন', text: 'নাম, মোবাইল নম্বর ও ঠিকানা দিন' },
  { title: 'আমরা পণ্য পাঠিয়ে দেব', text: 'পৌঁছে যাবে আপনার ঠিকানায়' },
  { title: 'দেখে টাকা দিন', text: 'পণ্য হাতে পেয়ে মূল্য পরিশোধ করুন' },
];

const FIELD_CLASS =
  'w-full rounded-lg border bg-white px-4 text-base outline-none transition-shadow placeholder:text-slate-400 focus:border-brand focus:ring-3 focus:ring-brand/25';
const fieldBorder = (error?: string) => (error ? 'border-red-600' : 'border-slate-300');

const FieldError = ({ id, message }: { id: string; message?: string }) =>
  message ? (
    <p id={id} className="mt-1.5 flex items-start gap-1.5 text-sm font-medium text-red-700">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{message}</span>
    </p>
  ) : null;

const QuantityStepper = ({
  value,
  max,
  label,
  onChange,
}: {
  value: number;
  max: number;
  label: string;
  onChange: (delta: number) => void;
}) => (
  <div className="inline-flex items-center rounded-lg border border-slate-300 bg-white" role="group" aria-label={`${label}: পরিমাণ`}>
    <button
      type="button"
      onClick={() => onChange(-1)}
      disabled={value <= 1}
      aria-label="পরিমাণ কমান"
      className="flex h-11 w-11 cursor-pointer items-center justify-center disabled:cursor-default disabled:opacity-30"
    >
      <Minus className="h-4 w-4" />
    </button>
    <span className="w-8 text-center text-base font-bold" aria-live="polite">
      {value}
    </span>
    <button
      type="button"
      onClick={() => onChange(1)}
      disabled={value >= max}
      aria-label="পরিমাণ বাড়ান"
      className="flex h-11 w-11 cursor-pointer items-center justify-center disabled:cursor-default disabled:opacity-30"
    >
      <Plus className="h-4 w-4" />
    </button>
  </div>
);

const SoldOutBadge = () => (
  <span className="shrink-0 rounded-md bg-slate-800 px-2.5 py-1 text-sm font-semibold text-white">স্টক শেষ</span>
);

export default function LandingOrderSection({
  product,
  appSetting,
  phone: shopPhone,
}: LandingOrderSectionProps) {
  const router = useRouter();
  const { user } = useAppSelector((state) => state.auth);
  const [createOrder, { isLoading }] = useCreateOrderMutation();
  const { refetch: refetchAppSetting } = useGetAppSettingQuery();

  const variations: IProductVariant[] = useMemo(
    () => product.variations || [],
    [product.variations]
  );
  const isVariant = product.productType === 'variant' && variations.length > 0;

  const isSoldOut = (stock?: number | null) => product.trackStock !== false && (stock ?? 0) <= 0;
  const allSoldOut = isVariant ? variations.every((v) => isSoldOut(v.stock)) : isSoldOut(product.stock);

  // ---------------------------------------------------------------------------
  // VARIANT SELECTION & QUANTITIES STATE
  // ---------------------------------------------------------------------------
  // The first variant that is in stock is selected with quantity 1
  const [selectedVariantsMap, setSelectedVariantsMap] = useState<VariantSelectionState>(() => {
    const initial: VariantSelectionState = {};
    if (isVariant && variations.length > 0) {
      const firstAvailable = variations.find((v) => !isSoldOut(v.stock));
      variations.forEach((v) => {
        const id = v.id || v.name;
        initial[id] = {
          selected: v === firstAvailable,
          quantity: 1,
        };
      });
    }
    return initial;
  });

  // For single product fallback (no variations)
  const [singleProductQty, setSingleProductQty] = useState(1);

  // The server refuses more than there is, so the stepper quietly stops there
  const maxQuantity = (stock?: number | null) =>
    product.trackStock === false ? 99 : Math.max(1, stock ?? 0);

  const toggleVariantCheckbox = (variantId: string) => {
    setSelectedVariantsMap((prev) => {
      const current = prev[variantId] || { selected: false, quantity: 1 };
      return {
        ...prev,
        [variantId]: {
          selected: !current.selected,
          quantity: current.quantity > 0 ? current.quantity : 1,
        },
      };
    });
  };

  // Adjust quantity for a specific variant
  const updateVariantQty = (variantId: string, delta: number) => {
    setSelectedVariantsMap((prev) => {
      const current = prev[variantId] || { selected: false, quantity: 1 };
      const newQty = Math.max(1, current.quantity + delta);
      return {
        ...prev,
        [variantId]: {
          selected: true, // auto select when adjusting quantity
          quantity: newQty,
        },
      };
    });
  };

  // Calculate selected items list
  const selectedItems = useMemo(() => {
    if (!isVariant || variations.length === 0) {
      // Single product calculation
      const singleComputed = computeEffectivePrice(
        product.price,
        product.discountPrice,
        product.discountParcent
      );

      return [
        {
          id: product.id,
          name: product.name,
          variantName: null,
          image: product.thumbnail || product.gallery?.[0] || `/${PRODUCT_IMG}`,
          sku: 'N/A',
          price: singleComputed.originalPrice,
          offerPrice: singleComputed.finalPrice,
          quantity: singleProductQty,
          rawVariant: null as IProductVariant | null,
        },
      ];
    }

    // Variant products calculation
    const list: Array<{
      id: string;
      name: string;
      variantName: string;
      image: string;
      sku: string;
      price: number;
      offerPrice: number;
      quantity: number;
      rawVariant: IProductVariant;
    }> = [];

    variations.forEach((v) => {
      const id = v.id || v.name;
      const state = selectedVariantsMap[id];
      const available = product.trackStock === false || (v.stock ?? 0) > 0;
      if (available && state && state.selected && state.quantity > 0) {
        const variantComputed = computeEffectivePrice(
          v.price,
          v.offerPriceFixed,
          v.offerPriceParcent
        );

        const img =
          (v.images && v.images.length > 0 ? v.images[0] : null) ||
          product.thumbnail ||
          product.gallery?.[0] ||
          `/${PRODUCT_IMG}`;

        list.push({
          id: id,
          name: product.name,
          variantName: v.name,
          image: img,
          sku: v.sku || 'N/A',
          price: variantComputed.originalPrice,
          offerPrice: variantComputed.finalPrice,
          quantity: state.quantity,
          rawVariant: v,
        });
      }
    });

    return list;
  }, [isVariant, variations, selectedVariantsMap, product, singleProductQty]);

  // ---------------------------------------------------------------------------
  // SHIPPING & TOTAL PRICING
  // ---------------------------------------------------------------------------
  const shippingZones = useMemo(() => {
    if (appSetting?.shipping?.shippingZones && appSetting.shipping.shippingZones.length > 0) {
      return appSetting.shipping.shippingZones;
    }
    // Without delivery areas the server charges the shop's one default fee
    if (appSetting) {
      return [{ areaName: 'সারা বাংলাদেশ', fee: Number(appSetting.shipping?.defaultShippingFee) || 0 }];
    }
    return [
      { areaName: 'ঢাকার ভিতরে', fee: 60 },
      { areaName: 'ঢাকার বাহিরে', fee: 120 },
    ];
  }, [appSetting]);

  const [selectedZoneState, setSelectedZone] = useState<{ areaName: string; fee: number } | null>(null);

  const selectedZone = useMemo(() => {
    const chosen = shippingZones.find((z) => z.areaName === selectedZoneState?.areaName);
    if (chosen) return chosen;
    return shippingZones[0] || { areaName: 'ঢাকার ভিতরে', fee: 60 };
  }, [shippingZones, selectedZoneState]);

  const itemsSubtotal = useMemo(() => {
    return selectedItems.reduce((acc, item) => acc + item.offerPrice * item.quantity, 0);
  }, [selectedItems]);

  const freeShippingThreshold = Number(appSetting?.shipping?.freeShippingThreshold) || 0;
  const qualifiesForFreeShipping = freeShippingThreshold > 0 && itemsSubtotal >= freeShippingThreshold;
  const isFreeShipping = Boolean(product.isFreeShipping) || qualifiesForFreeShipping;
  const deliveryCharge = isFreeShipping ? 0 : selectedZone.fee;

  // The discount for customers with an account; the server refused it when it was used before
  const { percent: offerPercent, eligible, worth } = useRegisterOffer();
  const [offerRefused, setOfferRefused] = useState(false);
  const memberDiscount = eligible && !offerRefused ? worth(itemsSubtotal) : 0;

  const grandTotal = itemsSubtotal - memberDiscount + deliveryCharge;

  // ---------------------------------------------------------------------------
  // FORM FIELDS STATE
  // ---------------------------------------------------------------------------
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [customerNote, setCustomerNote] = useState('');
  const [errors, setErrors] = useState<{ fullName?: string; phone?: string; address?: string }>({});

  // A login with Google or Facebook leaves this page: what was typed is there again afterwards
  useFormDraft(
    `landing-draft-${product.id}`,
    () => ({ fullName, phone, address, customerNote, zone: selectedZoneState, options: selectedVariantsMap, quantity: singleProductQty }),
    (draft) => {
      setFullName(draft.fullName);
      setPhone(draft.phone);
      setAddress(draft.address);
      setCustomerNote(draft.customerNote);
      setSelectedZone(draft.zone);
      setSelectedVariantsMap(draft.options);
      setSingleProductQty(draft.quantity);
    }
  );

  const validate = () => {
    const newErrors: { fullName?: string; phone?: string; address?: string } = {};

    if (!fullName.trim()) {
      newErrors.fullName = 'আপনার সম্পূর্ণ নাম লিখুন';
    }

    if (!normalizePhone(phone)) {
      newErrors.phone = 'সঠিক মোবাইল নম্বর লিখুন, ১১ ডিজিট (যেমন 01XXXXXXXXX)';
    }

    if (!address.trim()) {
      newErrors.address = 'আপনার সম্পূর্ণ ডেলিভারি ঠিকানা লিখুন (যেমন: রোড, বাড়ি, থানা, জেলা)';
    }

    setErrors(newErrors);
    const firstInvalid = (['fullName', 'phone', 'address'] as const).find((key) => newErrors[key]);
    if (firstInvalid) document.getElementById(`order-${firstInvalid}`)?.focus();
    return Object.keys(newErrors).length === 0;
  };

  // ---------------------------------------------------------------------------
  // TRACKING
  // ---------------------------------------------------------------------------
  const trackedItems = () =>
    selectedItems.map((item) => ({
      id: product.id,
      name: product.name,
      price: item.offerPrice,
      quantity: item.quantity,
      category: product.category?.name,
      brand: product.brand?.name,
      variant: item.variantName || undefined,
    }));

  // The form is on the page from the start: checkout begins when the visitor starts using it
  const checkoutTrackedRef = useRef(false);
  const trackCheckoutStart = () => {
    if (checkoutTrackedRef.current || !appSetting?.tracking || selectedItems.length === 0) return;
    checkoutTrackedRef.current = true;
    trackInitiateCheckout(
      appSetting.tracking,
      trackedItems(),
      itemsSubtotal,
      user?.id ? { userId: user.id, fullName: user.name, phone: user.phone, country: 'bd' } : undefined
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    trackCheckoutStart();

    if (selectedItems.length === 0) {
      toast.error('অনুগ্রহ করে অন্তত একটি ভ্যারিয়েন্ট সিলেক্ট করুন');
      return;
    }

    if (!validate()) {
      toast.error('অনুগ্রহ করে প্রয়োজনীয় তথ্য সঠিকভাবে পূরণ করুন');
      return;
    }

    // Build cart items array for createOrder
    const cartItems: ICartItem[] = selectedItems.map((item) => {
      const selectedVariantsObj: Record<string, string> = {};
      if (item.variantName) {
        selectedVariantsObj['Option'] = item.variantName;
      }

      return {
        productId: product.id,
        productName: product.name,
        productSlug: product.slug,
        sku: item.sku || 'N/A',
        quantity: item.quantity,
        price: item.price,
        salePrice: item.offerPrice,
        productType: product.productType,
        productImage: item.image,
        selectedVariants: Object.keys(selectedVariantsObj).length > 0 ? selectedVariantsObj : undefined,
        variationId: item.rawVariant?.id || null,
        freeShipping: isFreeShipping,
      };
    });

    const payload = {
      shippingAddress: {
        fullName: fullName.trim(),
        phone: normalizePhone(phone) ?? phone.trim(),
        address: address.trim(),
        postalCode: null,
      },
      payment: {
        method: 'COD' as const,
        status: 'PENDING' as const,
      },
      deliveryCharge: deliveryCharge,
      customerNote: customerNote.trim() || undefined,
      items: cartItems,
      userId: user?.id || null,
      pricing: {
        shippingCharge: deliveryCharge,
      },
      trackingCity: selectedZone.areaName,
      eventSourceUrl: window.location.href,
      expectedTotal: grandTotal,
      memberDiscount,
    };

    trackAddPaymentInfo(appSetting?.tracking, trackedItems(), grandTotal, 'COD', {
      userId: user?.id || null,
      fullName: payload.shippingAddress.fullName,
      phone: payload.shippingAddress.phone,
      address: payload.shippingAddress.address,
      city: selectedZone.areaName,
      country: 'bd',
    });

    try {
      const res = await createOrder(payload).unwrap();
      toast.success('আপনার অর্ডারটি সফলভাবে গ্রহণ করা হয়েছে!');

      if (res?.data?.trackingNumber) {
        router.push(`/order/success?oid=${res.data.trackingNumber}`);
      } else {
        router.push('/order/success');
      }
    } catch (err: unknown) {
      const answer = (err as { data?: Partial<IPriceChangedResponse> | IOutOfStockResponse })?.data;
      if (answer?.code === 'PRICE_CHANGED') {
        if (answer.memberDiscount === 0) setOfferRefused(true);
        // Load the current price and delivery charge; the customer confirms the new total
        refetchAppSetting();
        router.refresh();
        toast.warning(answer.message, { duration: 10000 });
        return;
      }
      if (answer?.code === 'OUT_OF_STOCK') {
        // Load the current stock, so the form shows what is still there
        router.refresh();
        toast.error(answer.message, { duration: 10000 });
        return;
      }
      console.error(err);
      if ((err as { status?: number })?.status === 429 && answer?.message) {
        toast.error(`${answer.message} অথবা কল করুন: ${shopPhone}`, { duration: 10000 });
        return;
      }
      toast.error(`অর্ডারটি পাঠানো যায়নি। আবার চেষ্টা করুন অথবা কল করুন: ${shopPhone}`);
    }
  };

  return (
    <section id="order-section" className="scroll-mt-16 bg-brand/10 py-12 lg:py-20">
      <div className="mx-auto max-w-[1240px] px-4 lg:px-8">
        <h2 className="text-balance text-3xl font-extrabold leading-snug sm:text-4xl sm:leading-snug">
          অর্ডার করতে নিচের ফর্মটি পূরণ করুন
        </h2>

        <ol className="mt-6 grid gap-4 sm:grid-cols-3 sm:gap-8">
          {STEPS.map((step, i) => (
            <li key={step.title} className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-950 text-base font-bold text-white">
                {(i + 1).toLocaleString('bn-BD')}
              </span>
              <div>
                <p className="text-base font-bold leading-snug">{step.title}</p>
                <p className="text-sm leading-relaxed text-slate-700">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>

        <form
          onSubmit={handleSubmit}
          onFocus={trackCheckoutStart}
          noValidate
          className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-8"
        >
          <div className="space-y-8 rounded-2xl bg-white p-4 sm:p-8">
            {/* What to order */}
            <fieldset>
              <legend className="text-xl font-bold">
                {isVariant ? 'কোনটি নিতে চান?' : 'কয়টি নিতে চান?'}
              </legend>
              {isVariant && variations.length > 1 && (
                <p className="mt-1 text-sm text-slate-600">একসাথে একাধিক নিতে পারবেন</p>
              )}

              <div className="mt-4 space-y-3">
                {isVariant ? (
                  variations.map((v) => {
                    const id = v.id || v.name;
                    const soldOut = isSoldOut(v.stock);
                    const state = selectedVariantsMap[id] || { selected: false, quantity: 1 };
                    const isSelected = state.selected && !soldOut;
                    const { originalPrice, finalPrice } = computeEffectivePrice(
                      v.price,
                      v.offerPriceFixed,
                      v.offerPriceParcent
                    );
                    const image =
                      v.images?.[0] || product.thumbnail || product.gallery?.[0] || `/${PRODUCT_IMG}`;

                    return (
                      <div
                        key={id}
                        className={`rounded-xl border-2 transition-colors ${
                          isSelected
                            ? 'border-brand bg-brand/5'
                            : `border-slate-200 ${soldOut ? 'bg-slate-50' : 'hover:border-slate-400'}`
                        }`}
                      >
                        <label
                          className={`flex items-center gap-3 p-3 sm:gap-4 ${soldOut ? 'cursor-not-allowed' : 'cursor-pointer'}`}
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            disabled={soldOut}
                            onChange={() => toggleVariantCheckbox(id)}
                            className="h-6 w-6 shrink-0 cursor-pointer accent-brand disabled:cursor-not-allowed"
                          />
                          <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-white">
                            <Image src={image} alt="" fill sizes="64px" className="object-contain" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block break-words text-base font-bold leading-snug">{v.name}</span>
                            <span className="mt-0.5 flex flex-wrap items-baseline gap-x-2">
                              <span className="text-lg font-extrabold">
                                {CURRENCY} {finalPrice.toLocaleString()}
                              </span>
                              {originalPrice > finalPrice && (
                                <del className="text-sm text-slate-500">
                                  {CURRENCY} {originalPrice.toLocaleString()}
                                </del>
                              )}
                            </span>
                          </span>
                          {soldOut && <SoldOutBadge />}
                        </label>

                        {isSelected && (
                          <div className="flex items-center justify-between gap-3 px-3 pb-3 sm:pl-[52px]">
                            <span className="text-base text-slate-700">পরিমাণ</span>
                            <QuantityStepper
                              value={state.quantity}
                              max={maxQuantity(v.stock)}
                              label={v.name}
                              onChange={(delta) => updateVariantQty(id, delta)}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-brand bg-brand/5 p-3">
                    <div className="flex min-w-0 flex-1 basis-56 items-center gap-3 sm:gap-4">
                      <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-white">
                        <Image src={selectedItems[0].image} alt="" fill sizes="64px" className="object-contain" />
                      </span>
                      <div className="min-w-0">
                        <p className="break-words text-base font-bold leading-snug">{product.name}</p>
                        <p className="mt-0.5 text-lg font-extrabold">
                          {CURRENCY} {selectedItems[0].offerPrice.toLocaleString()}
                        </p>
                      </div>
                    </div>
                    {allSoldOut ? (
                      <SoldOutBadge />
                    ) : (
                      <QuantityStepper
                        value={singleProductQty}
                        max={maxQuantity(product.stock)}
                        label={product.name}
                        onChange={(delta) => setSingleProductQty((qty) => Math.max(1, qty + delta))}
                      />
                    )}
                  </div>
                )}
              </div>
            </fieldset>

            {/* Where to send it */}
            <fieldset className="space-y-5">
              <legend className="mb-4 text-xl font-bold">কোথায় পাঠাব?</legend>

              <div>
                <label htmlFor="order-fullName" className="mb-1.5 block text-base font-semibold">
                  আপনার নাম
                </label>
                <input
                  id="order-fullName"
                  type="text"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    if (errors.fullName) setErrors((prev) => ({ ...prev, fullName: undefined }));
                  }}
                  aria-invalid={Boolean(errors.fullName)}
                  aria-describedby="order-fullName-error"
                  className={`${FIELD_CLASS} h-13 ${fieldBorder(errors.fullName)}`}
                />
                <FieldError id="order-fullName-error" message={errors.fullName} />
              </div>

              <div>
                <label htmlFor="order-phone" className="mb-1.5 block text-base font-semibold">
                  মোবাইল নম্বর
                </label>
                <input
                  id="order-phone"
                  type="tel"
                  autoComplete="tel"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    if (errors.phone) setErrors((prev) => ({ ...prev, phone: undefined }));
                  }}
                  placeholder="01XXXXXXXXX"
                  aria-invalid={Boolean(errors.phone)}
                  aria-describedby="order-phone-error"
                  className={`${FIELD_CLASS} h-13 ${fieldBorder(errors.phone)}`}
                />
                <FieldError id="order-phone-error" message={errors.phone} />
              </div>

              <div>
                <label htmlFor="order-address" className="mb-1.5 block text-base font-semibold">
                  সম্পূর্ণ ঠিকানা
                </label>
                <textarea
                  id="order-address"
                  rows={3}
                  autoComplete="street-address"
                  value={address}
                  onChange={(e) => {
                    setAddress(e.target.value);
                    if (errors.address) setErrors((prev) => ({ ...prev, address: undefined }));
                  }}
                  placeholder="বাড়ি, রোড, থানা, জেলা"
                  aria-invalid={Boolean(errors.address)}
                  aria-describedby="order-address-error"
                  className={`${FIELD_CLASS} resize-none py-3 ${fieldBorder(errors.address)}`}
                />
                <FieldError id="order-address-error" message={errors.address} />
              </div>

              <div role="radiogroup" aria-labelledby="order-zone-label">
                <p id="order-zone-label" className="mb-1.5 text-base font-semibold">
                  ডেলিভারি এরিয়া
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {shippingZones.map((zone) => {
                    const isSelected = selectedZone.areaName === zone.areaName;
                    return (
                      <label
                        key={zone.areaName}
                        className={`flex min-h-13 cursor-pointer items-center gap-3 rounded-lg border-2 px-4 py-2 text-base transition-colors ${
                          isSelected ? 'border-brand bg-brand/5' : 'border-slate-200 hover:border-slate-400'
                        }`}
                      >
                        <input
                          type="radio"
                          name="order-zone"
                          checked={isSelected}
                          onChange={() => setSelectedZone(zone)}
                          className="h-5 w-5 shrink-0 accent-brand"
                        />
                        <span className="min-w-0 flex-1 font-semibold">{zone.areaName}</span>
                        <span className="shrink-0 font-bold">
                          {isFreeShipping || zone.fee === 0 ? (
                            <span className="text-emerald-700">ফ্রি</span>
                          ) : (
                            `${CURRENCY} ${zone.fee.toLocaleString()}`
                          )}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <label htmlFor="order-note" className="mb-1.5 block text-base font-semibold">
                  বিশেষ কিছু জানাতে চাইলে <span className="font-normal text-slate-600">(ঐচ্ছিক)</span>
                </label>
                <input
                  id="order-note"
                  type="text"
                  value={customerNote}
                  onChange={(e) => setCustomerNote(e.target.value)}
                  className={`${FIELD_CLASS} h-13 border-slate-300`}
                />
              </div>
            </fieldset>
          </div>

          {/* Bill */}
          <div className="rounded-2xl bg-slate-950 p-5 text-white sm:p-7 lg:sticky lg:top-24">
            <h3 className="text-xl font-bold">আপনার অর্ডার</h3>

            <ul className="mt-4 space-y-4">
              {selectedItems.map((item) => (
                <li key={item.id} className="flex items-center gap-3">
                  <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-white">
                    <Image src={item.image} alt="" fill sizes="56px" className="object-contain" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block break-words text-base font-semibold leading-snug">
                      {item.variantName || item.name}
                    </span>
                    <span className="text-sm text-slate-300">
                      {item.quantity} × {CURRENCY} {item.offerPrice.toLocaleString()}
                    </span>
                  </span>
                  <span className="shrink-0 text-base font-bold">
                    {CURRENCY} {(item.offerPrice * item.quantity).toLocaleString()}
                  </span>
                </li>
              ))}
            </ul>
            {selectedItems.length === 0 && !allSoldOut && (
              <p className="text-base text-slate-300">কোনটি নিতে চান, আগে সেটি বেছে নিন।</p>
            )}

            <dl className="mt-5 space-y-2 border-t border-white/20 pt-5 text-base">
              <div className="flex justify-between gap-4">
                <dt className="text-slate-300">পণ্যের দাম</dt>
                <dd className="font-semibold">
                  {CURRENCY} {itemsSubtotal.toLocaleString()}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-300">ডেলিভারি চার্জ</dt>
                <dd className="font-semibold">
                  {deliveryCharge === 0 ? 'ফ্রি' : `${CURRENCY} ${deliveryCharge.toLocaleString()}`}
                </dd>
              </div>
              {memberDiscount > 0 && (
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-300">রেজিস্ট্রেশন ছাড় ({offerPercent.toLocaleString('bn-BD')}%)</dt>
                  <dd className="font-semibold">
                    -{CURRENCY} {memberDiscount.toLocaleString()}
                  </dd>
                </div>
              )}
              <div className="flex items-baseline justify-between gap-4 pt-2">
                <dt className="text-lg font-bold">মোট</dt>
                <dd className="text-3xl font-extrabold">
                  {CURRENCY} {grandTotal.toLocaleString()}
                </dd>
              </div>
            </dl>

            {selectedItems.length > 0 && (
              <div className="mt-5 rounded-lg bg-white">
                <RegisterOfferNote amount={itemsSubtotal} />
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading || allSoldOut || selectedItems.length === 0}
              className="mt-5 flex h-14 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-brand text-lg font-bold text-white transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isLoading && <Loader2 className="h-5 w-5 animate-spin" />}
              <span>
                {allSoldOut ? 'স্টক শেষ' : isLoading ? 'অর্ডার পাঠানো হচ্ছে...' : 'অর্ডার কনফার্ম করুন'}
              </span>
            </button>
            <p className="mt-3 text-center text-sm leading-relaxed text-slate-300">
              {allSoldOut
                ? `পণ্যটি আবার কবে আসবে জানতে কল করুন: ${shopPhone}`
                : 'এখন কোনো টাকা দিতে হবে না। পণ্য হাতে পেয়ে দেখে টাকা দেবেন।'}
            </p>
          </div>
        </form>
      </div>
    </section>
  );
}
