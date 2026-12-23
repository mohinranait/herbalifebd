import React from 'react';
import { HandCoins, PackageOpen, RefreshCw, Truck } from 'lucide-react';

const POINTS = [
  { icon: HandCoins, title: 'ক্যাশ অন ডেলিভারি', text: 'অগ্রিম কোনো টাকা দিতে হয় না' },
  { icon: PackageOpen, title: 'দেখে তারপর টাকা', text: 'ডেলিভারি ম্যানের সামনেই প্যাকেট খুলে দেখুন' },
  { icon: Truck, title: 'সারা দেশে হোম ডেলিভারি', text: 'পণ্য পৌঁছে যাবে আপনার ঠিকানায়' },
  { icon: RefreshCw, title: '৭ দিনের রিপ্লেসমেন্ট', text: 'ভুল বা ক্ষতিগ্রস্ত পণ্য বদলে নিন' },
];

/** The shop's promises about ordering: the same for every product. */
export default function LandingTrust() {
  return (
    <section className="bg-slate-950 text-white">
      <ul className="mx-auto grid max-w-[1240px] gap-x-8 gap-y-6 px-4 py-8 sm:grid-cols-2 lg:grid-cols-4 lg:px-8 lg:py-10">
        {POINTS.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex items-start gap-4">
            <Icon className="mt-0.5 h-8 w-8 shrink-0 text-brand" strokeWidth={1.75} />
            <div>
              <p className="text-lg font-bold leading-snug lg:text-base xl:text-lg">{title}</p>
              <p className="mt-1 text-sm leading-relaxed text-slate-300">{text}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
