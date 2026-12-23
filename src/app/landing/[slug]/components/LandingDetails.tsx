'use client';

import React from 'react';
import Image from 'next/image';
import { ArrowDown } from 'lucide-react';
import { IProduct } from '@/redux/service/products/type';
import ViewHTML from '@/components/shared/html-viewer/HTMLView';

interface LandingDetailsProps {
  product: IProduct;
  images: string[];
  onScrollToOrder: () => void;
}

export default function LandingDetails({ product, images, onScrollToOrder }: LandingDetailsProps) {
  // The hero already shows the short description: without a longer text there is nothing to add
  // (The editor saves many spaces as &nbsp;, which would make lines break inside words.)
  const html = (product.description || '').replace(/&nbsp;|\u00a0/g, ' ');
  if (!html.replace(/<[^>]*>/g, '').trim()) return null;

  // A photo the visitor has not seen yet, when there is one
  const photo = images[1];

  return (
    <section className="py-12 lg:py-20">
      <div
        className={`mx-auto grid gap-8 px-4 lg:gap-16 lg:px-8 ${
          photo ? 'max-w-[1240px] lg:grid-cols-2' : 'max-w-[820px]'
        }`}
      >
        {photo && (
          <div className="lg:sticky lg:top-24 lg:self-start">
            <div className="relative aspect-square overflow-hidden rounded-2xl bg-slate-100">
              <Image
                src={photo}
                alt={product.name}
                fill
                sizes="(max-width: 1024px) 100vw, 580px"
                className="object-contain"
              />
            </div>
          </div>
        )}

        <div className="min-w-0 self-center">
          <h2 className="text-2xl font-extrabold leading-snug sm:text-4xl sm:leading-snug">
            পণ্যের বিস্তারিত
          </h2>
          <ViewHTML
            htmlText={html}
            className="mt-3 break-words text-base leading-relaxed text-slate-700 sm:text-lg"
          />
          <button
            type="button"
            onClick={onScrollToOrder}
            className="mt-6 inline-flex h-14 cursor-pointer items-center justify-center gap-2 rounded-lg bg-brand px-8 text-lg font-bold text-white transition-colors hover:bg-brand-hover"
          >
            <span>অর্ডার করুন</span>
            <ArrowDown className="h-5 w-5" />
          </button>
        </div>
      </div>
    </section>
  );
}
