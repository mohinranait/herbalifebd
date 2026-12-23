import React from 'react';
import { Plus } from 'lucide-react';
import { CURRENCY } from '@/lib/envSecret';
import { IAppSettings } from '@/models/app-setting';

interface LandingFaqProps {
  appSetting?: IAppSettings | null;
  isFreeShipping: boolean;
}

/** Questions about ordering only, so the answers are true for every product. */
export default function LandingFaq({ appSetting, isFreeShipping }: LandingFaqProps) {
  const zones = appSetting?.shipping?.shippingZones || [];
  const freeFrom = Number(appSetting?.shipping?.freeShippingThreshold) || 0;

  const charge = isFreeShipping
    ? 'এই পণ্যে সারা দেশে ডেলিভারি সম্পূর্ণ ফ্রি।'
    : [
        zones
          .map((z) => `${z.areaName}: ${z.fee > 0 ? `${CURRENCY} ${z.fee.toLocaleString()}` : 'ফ্রি'}`)
          .join(', ') + '।',
        freeFrom > 0
          ? `${CURRENCY} ${freeFrom.toLocaleString()} বা তার বেশি অর্ডারে ডেলিভারি ফ্রি।`
          : '',
      ]
        .filter(Boolean)
        .join(' ');

  const faqs = [
    {
      q: 'অর্ডার করতে অগ্রিম টাকা দিতে হবে?',
      a: 'না। পণ্য হাতে পেয়ে ডেলিভারি ম্যানকে টাকা দেবেন।',
    },
    ...(isFreeShipping || zones.length > 0 ? [{ q: 'ডেলিভারি চার্জ কত?', a: charge }] : []),
    {
      q: 'কত দিনে পণ্য হাতে পাব?',
      a: 'ঢাকার ভিতরে সাধারণত ২৪ থেকে ৪৮ ঘণ্টা, ঢাকার বাইরে ২ থেকে ৩ কার্যদিবস।',
    },
    {
      q: 'টাকা দেওয়ার আগে পণ্য দেখে নিতে পারব?',
      a: 'হ্যাঁ। ডেলিভারি ম্যানের সামনে প্যাকেট খুলে পণ্য দেখে নিন, তারপর টাকা দিন।',
    },
    {
      q: 'পণ্যে সমস্যা থাকলে কী করব?',
      a: 'ভুল বা ক্ষতিগ্রস্ত পণ্য পেলে সঙ্গে সঙ্গে ডেলিভারি ম্যানকে ফেরত দিন, অথবা ৭ দিনের মধ্যে আমাদের কল করুন। আমরা বদলে দেব।',
    },
  ];

  return (
    <section className="py-12 lg:py-20">
      <div className="mx-auto grid max-w-[1240px] gap-6 px-4 lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-16 lg:px-8">
        <h2 className="text-2xl font-extrabold leading-snug sm:text-4xl sm:leading-snug">
          সাধারণ কিছু প্রশ্ন
        </h2>

        <div className="divide-y divide-slate-200 border-y border-slate-200">
          {faqs.map((faq, i) => (
            <details key={faq.q} open={i === 0} className="group">
              <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-4 text-lg font-bold [&::-webkit-details-marker]:hidden">
                <span>{faq.q}</span>
                <Plus className="h-5 w-5 shrink-0 text-brand transition-transform group-open:rotate-45" />
              </summary>
              <p className="max-w-[65ch] pb-5 text-base leading-relaxed text-slate-700">{faq.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
