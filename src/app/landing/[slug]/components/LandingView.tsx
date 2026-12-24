'use client';

import React, { useEffect, useRef } from 'react';
import { IProduct } from '@/redux/service/products/type';
import { IProductCommentItem } from '@/lib/storefront-data';
import { computeEffectivePrice } from '@/lib/pricing';
import { PRODUCT_IMG } from '@/lib/default-import';
import { trackViewContent } from '@/lib/tracking';
import { useGetAppSettingQuery } from '@/redux/service/setting';
import LandingHeader from './LandingHeader';
import LandingHero from './LandingHero';
import LandingTrust from './LandingTrust';
import LandingVideo from './LandingVideo';
import LandingDetails from './LandingDetails';
import LandingReviews from './LandingReviews';
import LandingOrderSection from './LandingOrderSection';
import LandingFaq from './LandingFaq';
import LandingFooter from './LandingFooter';
import LandingStickyMobileBar from './LandingStickyMobileBar';

interface LandingViewProps {
  product: IProduct;
  initialComments?: IProductCommentItem[] | null;
}

/** Cheapest way to buy the product, and whether other options cost more. */
function getLandingPrice(product: IProduct) {
  const options =
    product.productType === 'variant' && product.variations?.length
      ? product.variations.map((v) =>
          computeEffectivePrice(v.price, v.offerPriceFixed, v.offerPriceParcent)
        )
      : [computeEffectivePrice(product.price, product.discountPrice, product.discountParcent)];

  const lowest = options.reduce((best, item) => (item.finalPrice < best.finalPrice ? item : best));
  return {
    ...lowest,
    startsFrom: options.some((item) => item.finalPrice !== lowest.finalPrice),
  };
}

export type LandingPrice = ReturnType<typeof getLandingPrice>;

const scrollToOrder = () =>
  document.getElementById('order-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });

/**
 * One landing page for every product of the shop. Whatever describes the product
 * (photos, texts, video, options, reviews) comes from the product itself; the fixed
 * texts only speak about ordering, delivery and payment, so they fit a lunch box as
 * well as a headphone. Keep product claims out of these components.
 */
export default function LandingView({ product, initialComments }: LandingViewProps) {
  const { data: appSetting } = useGetAppSettingQuery();
  const price = getLandingPrice(product);

  const tracking = appSetting?.tracking;
  const trackedProductIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!tracking || trackedProductIdRef.current === product.id) return;
    trackedProductIdRef.current = product.id;
    trackViewContent(tracking, {
      id: product.id,
      name: product.name,
      price: price.finalPrice,
      quantity: 1,
      category: product.category?.name,
      brand: product.brand?.name,
    });
  }, [tracking, product, price.finalPrice]);

  // Counted from the reviews shown below, so the two can never disagree
  const reviews = initialComments || [];
  const rating = reviews.length
    ? reviews.reduce((sum, review) => sum + (review.rating || 0), 0) / reviews.length
    : 0;

  const images = Array.from(
    new Set([product.thumbnail, ...(product.gallery || [])].filter((img): img is string => Boolean(img)))
  );
  if (images.length === 0) images.push(`/${PRODUCT_IMG}`);

  const phone = appSetting?.contactPhone || '';
  const localPhone = phone.replace(/[^0-9]/g, '').replace(/^88/, '');
  const waUrl = localPhone
    ? `https://wa.me/88${localPhone}?text=${encodeURIComponent(
        `হ্যালো! আমি "${product.name}" সম্পর্কে জানতে এবং অর্ডার করতে চাই।`
      )}`
    : '';

  return (
    <div className="min-h-screen bg-white text-slate-950 antialiased selection:bg-brand selection:text-white">
      <LandingHeader appSetting={appSetting} phone={phone} onScrollToOrder={scrollToOrder} />

      <main>
        <LandingHero
          product={product}
          images={images}
          price={price}
          rating={rating}
          reviewCount={reviews.length}
          phone={phone}
          waUrl={waUrl}
          onScrollToOrder={scrollToOrder}
        />
        <LandingTrust />
        <LandingVideo product={product} />
        <LandingDetails product={product} images={images} onScrollToOrder={scrollToOrder} />
        <LandingReviews reviews={reviews} average={rating} />
        <LandingOrderSection product={product} appSetting={appSetting} phone={phone} />
        <LandingFaq appSetting={appSetting} isFreeShipping={Boolean(product.isFreeShipping)} />
      </main>

      <LandingFooter appSetting={appSetting} phone={phone} />
      <LandingStickyMobileBar
        price={price}
        phone={phone}
        waUrl={waUrl}
        onScrollToOrder={scrollToOrder}
      />
    </div>
  );
}
