'use client';

import React from 'react';
import Image from 'next/image';
import { IProduct } from '@/redux/service/products/type';
import { CURRENCY } from '@/lib/envSecret';
import findProductImage from '@/hooks/useFindProductImage';
import { getSingleProductPrice } from '@/hooks/useGerPrice';
import { showTwoDecimals } from '@/lib/helpers';
import ProductLink from './ProductLink';
import { useTranslation } from '@/hooks/useTranslation';

type Props = {
  product: IProduct;
};

const formatPrice = (price: number) => {
  return price % 1 === 0 ? Math.round(price) : showTwoDecimals(price);
};

const HorizontalProductCard = ({ product }: Props) => {
  const t = useTranslation();
  const {
    name,
    productType,
    variations,
    brand,
    stock,
  } = product || {};

  const productImage = findProductImage({ product });
  const singleProductPrice = getSingleProductPrice(product);

  let displayPrice = 0;
  let originalPrice = 0;
  let discountPercent = 0;

  if (productType === 'single') {
    displayPrice = singleProductPrice?.finalPrice || 0;
    originalPrice = singleProductPrice?.price || 0;
    if (originalPrice > displayPrice && originalPrice > 0) {
      discountPercent = Math.round(((originalPrice - displayPrice) / originalPrice) * 100);
    }
  } else if (productType === 'variant' && variations?.length) {
    const prices = variations.map((v) => ({
      final: (v.price || 0) - (v.offerPriceFixed || 0),
      orig: v.price || 0,
    }));
    const minVariant = prices.reduce(
      (prev, curr) => (curr.final < prev.final ? curr : prev),
      prices[0]
    );
    displayPrice = minVariant?.final || 0;
    originalPrice = minVariant?.orig || 0;
    if (originalPrice > displayPrice && originalPrice > 0) {
      discountPercent = Math.round(((originalPrice - displayPrice) / originalPrice) * 100);
    }
  }

  const isStockOut = product?.trackStock !== false && (stock ?? 0) <= 0;

  return (
    <ProductLink
      product={product}
      className="group relative bg-white border border-slate-200/90 hover:border-brand rounded-2xl p-2.5 sm:p-3 transition-all duration-300 hover:shadow-sm flex items-center gap-2.5 sm:gap-3.5 block overflow-hidden"
    >
      {/* Product Image */}
      <div className="relative w-24 h-24 sm:w-28 sm:h-28 shrink-0 rounded-xl overflow-hidden bg-slate-50 border border-slate-100">
        {productImage && (
          <Image
            src={productImage}
            alt={name || 'Product'}
            fill
            sizes="(max-width: 640px) 96px, 112px"
            className="object-cover p-1 rounded-lg group-hover:scale-105 transition-transform duration-300"
          />
        )}

        {isStockOut && (
          <div className="absolute inset-0 bg-black/40 backdrop-blur-[1px] flex items-center justify-center">
            <span className="bg-white text-slate-900 text-[10px] font-bold px-2 py-0.5 rounded">
              {t["out-of-stock"] || "স্টক নেই"}
            </span>
          </div>
        )}
      </div>

      {/* Product Details */}
      <div className="flex-1 min-w-0">
        {/* Brand */}
        {brand?.name && (
          <span className="text-[11px] sm:text-xs font-medium text-brand capitalize block truncate mb-0.5">
            {brand.name}
          </span>
        )}

        {/* Title */}
        <h3
          className="text-xs sm:text-sm md:text-[15px] font-bold text-slate-800 group-hover:text-brand transition-colors line-clamp-2 leading-snug"
          title={name}
        >
          {name}
        </h3>

        {/* Price & Discount */}
        <div className="flex items-center gap-2 flex-wrap mt-1.5">
          <span className="text-rose-600 font-bold text-sm sm:text-base md:text-lg">
            {CURRENCY}
            {formatPrice(displayPrice)}
          </span>

          {discountPercent > 0 && originalPrice > displayPrice && (
            <>
              <del className="text-xs sm:text-sm text-slate-400 line-through font-normal">
                {CURRENCY}
                {formatPrice(originalPrice)}
              </del>
              <span className="bg-rose-500 text-white font-bold text-[10px] sm:text-xs px-1.5 py-0.5 rounded shrink-0">
                {discountPercent}% OFF
              </span>
            </>
          )}
        </div>
      </div>
    </ProductLink>
  );
};

export default HorizontalProductCard;
