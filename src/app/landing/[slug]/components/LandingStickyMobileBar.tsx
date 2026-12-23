'use client';

import React, { useEffect, useState } from 'react';
import { MessageCircle, Phone } from 'lucide-react';
import { CURRENCY } from '@/lib/envSecret';
import type { LandingPrice } from './LandingView';

interface LandingStickyMobileBarProps {
  price: LandingPrice;
  phone: string;
  waUrl: string;
  onScrollToOrder: () => void;
}

export default function LandingStickyMobileBar({
  price,
  phone,
  waUrl,
  onScrollToOrder,
}: LandingStickyMobileBarProps) {
  const [orderVisible, setOrderVisible] = useState(false);

  // Steps aside while the order form is on screen, so it never covers the form
  useEffect(() => {
    const section = document.getElementById('order-section');
    if (!section) return;
    const observer = new IntersectionObserver(([entry]) => setOrderVisible(entry.isIntersecting));
    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  if (orderVisible) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-50 border-t border-slate-200 bg-white px-4 pb-[max(10px,env(safe-area-inset-bottom))] pt-2.5 lg:hidden">
      <div className="mx-auto flex max-w-xl items-center gap-2">
        <p className="mr-auto min-w-0 text-lg font-extrabold leading-tight">
          {CURRENCY} {price.finalPrice.toLocaleString()}
          {price.startsFrom && (
            <span className="block text-xs font-medium text-slate-600">থেকে শুরু</span>
          )}
        </p>
        {waUrl && (
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="WhatsApp এ কথা বলুন"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-slate-300 text-emerald-700"
          >
            <MessageCircle className="h-5 w-5" />
          </a>
        )}
        {phone && (
          <a
            href={`tel:${phone}`}
            aria-label="কল করুন"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-slate-300"
          >
            <Phone className="h-5 w-5" />
          </a>
        )}
        <button
          type="button"
          onClick={onScrollToOrder}
          className="h-12 shrink-0 cursor-pointer rounded-lg bg-brand px-5 text-base font-bold text-white"
        >
          অর্ডার করুন
        </button>
      </div>
    </div>
  );
}
