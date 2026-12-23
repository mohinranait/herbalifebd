'use client';

import React from 'react';
import { IProduct } from '@/redux/service/products/type';
import VideoSection from '@/app/(root)/products/[slug]/components/VideoSection';

export default function LandingVideo({ product }: { product: IProduct }) {
  if (!product.videoUrl) return null;

  return (
    <section id="video" className="scroll-mt-16 bg-brand/10 py-12 lg:py-20">
      <div className="mx-auto max-w-[960px] px-4">
        <h2 className="text-balance text-center text-2xl font-extrabold leading-snug sm:text-4xl sm:leading-snug">
          কেনার আগে ভিডিওতে দেখে নিন
        </h2>
        <div className="mt-6 lg:mt-10">
          <VideoSection url={product.videoUrl} title={product.name} />
        </div>
      </div>
    </section>
  );
}
