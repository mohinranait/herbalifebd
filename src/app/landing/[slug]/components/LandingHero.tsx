'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { ArrowDown, MessageCircle, Phone, Play, Star, Truck } from 'lucide-react';
import { CURRENCY } from '@/lib/envSecret';
import { IProduct } from '@/redux/service/products/type';
import type { LandingPrice } from './LandingView';

interface LandingHeroProps {
  product: IProduct;
  images: string[];
  price: LandingPrice;
  rating: number;
  reviewCount: number;
  phone: string;
  waUrl: string;
  onScrollToOrder: () => void;
}

export default function LandingHero({
  product,
  images,
  price,
  rating,
  reviewCount,
  phone,
  waUrl,
  onScrollToOrder,
}: LandingHeroProps) {
  const [active, setActive] = useState(0);
  const saving = price.originalPrice - price.finalPrice;

  return (
    <section className="relative">
      {/* The shop's theme colour carries the product photo, up to the edge of the screen */}
      <div className="absolute inset-y-0 right-0 hidden w-[52%] bg-brand lg:block" aria-hidden />

      <div className="relative mx-auto grid max-w-[1240px] lg:min-h-[640px] lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:px-8">
        {/* Photo */}
        <div className="bg-brand px-4 pb-5 pt-5 lg:order-2 lg:flex lg:flex-col lg:justify-center lg:bg-transparent lg:py-12 lg:pl-14 lg:pr-0">
          <div className="relative mx-auto w-full max-w-[540px]">
            <div className="relative aspect-square overflow-hidden rounded-2xl bg-white shadow-xl shadow-black/15">
              <Image
                key={images[active]}
                src={images[active]}
                alt={product.name}
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 540px"
                className="object-contain"
              />
            </div>

            {price.discountPercent >= 1 && (
              <div className="absolute -top-2 right-3 flex h-20 w-20 rotate-6 flex-col items-center justify-center rounded-full bg-slate-950 text-white ring-4 ring-white sm:h-24 sm:w-24 lg:-right-5 lg:-top-5">
                <span className="text-xl font-extrabold leading-tight sm:text-2xl">
                  {Math.round(price.discountPercent)}%
                </span>
                <span className="text-sm font-semibold leading-tight">ছাড়</span>
              </div>
            )}
          </div>

          {images.length > 1 && (
            <div className="mx-auto mt-4 flex w-full max-w-[540px] gap-3 overflow-x-auto p-1">
              {images.map((img, i) => (
                <button
                  key={img}
                  type="button"
                  onClick={() => setActive(i)}
                  aria-label={`ছবি ${i + 1} দেখুন`}
                  aria-pressed={i === active}
                  className={`relative h-16 w-16 shrink-0 cursor-pointer overflow-hidden rounded-lg bg-white transition-opacity sm:h-20 sm:w-20 ${
                    i === active ? 'ring-3 ring-slate-950' : 'opacity-75 hover:opacity-100'
                  }`}
                >
                  <Image src={img} alt="" fill sizes="80px" className="object-contain" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Name, price, order */}
        <div className="flex flex-col justify-center px-4 py-8 lg:order-1 lg:py-12 lg:pl-0 lg:pr-14">
          <h1 className="text-balance break-words text-3xl font-extrabold leading-tight sm:text-4xl xl:text-5xl xl:leading-[1.12]">
            {product.name}
          </h1>

          {reviewCount > 0 && (
            <p className="mt-4 flex items-center gap-2 text-base text-slate-700">
              <Star className="h-5 w-5 fill-amber-400 text-amber-400" />
              <span className="font-bold text-slate-950">{rating.toFixed(1)}</span>
              <span>({reviewCount} টি রিভিউ)</span>
            </p>
          )}

          {product.shortDescription && (
            <p className="mt-4 max-w-[52ch] text-base leading-relaxed text-slate-700 sm:text-lg sm:leading-relaxed">
              {product.shortDescription}
            </p>
          )}

          <div className="mt-6 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-4xl font-extrabold sm:text-5xl">
              {CURRENCY} {price.finalPrice.toLocaleString()}
            </span>
            {saving > 0 && (
              <del className="text-xl text-slate-500">
                {CURRENCY} {price.originalPrice.toLocaleString()}
              </del>
            )}
            {price.startsFrom && <span className="text-lg text-slate-700">থেকে শুরু</span>}
          </div>

          {saving > 0 && (
            <p className="mt-2 text-base font-semibold text-emerald-700">
              আপনার সাশ্রয় {CURRENCY} {saving.toLocaleString()}
            </p>
          )}

          {product.isFreeShipping && (
            <p className="mt-2 flex items-center gap-2 text-base font-semibold text-emerald-700">
              <Truck className="h-5 w-5" />
              <span>এই পণ্যে ডেলিভারি ফ্রি</span>
            </p>
          )}

          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <button
              type="button"
              onClick={onScrollToOrder}
              className="inline-flex h-14 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-brand px-6 xl:px-8 text-lg font-bold text-white transition-colors hover:bg-brand-hover"
            >
              <span>এখনই অর্ডার করুন</span>
              <ArrowDown className="h-5 w-5" />
            </button>
            {product.videoUrl && (
              <a
                href="#video"
                className="inline-flex h-14 items-center justify-center gap-2 whitespace-nowrap rounded-lg border-2 border-slate-950 px-6 text-lg font-bold transition-colors hover:bg-slate-950 hover:text-white"
              >
                <Play className="h-5 w-5 fill-current" />
                <span>ভিডিও দেখুন</span>
              </a>
            )}
          </div>

          {(phone || waUrl) && (
            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-1 text-base">
              <span className="text-slate-600">কিছু জানতে চান?</span>
              {phone && (
                <a
                  href={`tel:${phone}`}
                  className="inline-flex min-h-11 items-center gap-2 font-semibold underline-offset-4 hover:underline"
                >
                  <Phone className="h-4 w-4" /> কল করুন
                </a>
              )}
              {waUrl && (
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-2 font-semibold text-emerald-700 underline-offset-4 hover:underline"
                >
                  <MessageCircle className="h-4 w-4" /> WhatsApp
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
