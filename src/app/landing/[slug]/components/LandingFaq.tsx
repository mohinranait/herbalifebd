import React from 'react';
import { Plus } from 'lucide-react';
import { orderingFaqs } from '@/lib/ordering-faqs';
import { IAppSettings } from '@/models/app-setting';

interface LandingFaqProps {
  appSetting?: IAppSettings | null;
  isFreeShipping: boolean;
}

export default function LandingFaq({ appSetting, isFreeShipping }: LandingFaqProps) {
  return (
    <section className="py-12 lg:py-20">
      <div className="mx-auto grid max-w-[1240px] gap-6 px-4 lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-16 lg:px-8">
        <h2 className="text-2xl font-extrabold leading-snug sm:text-4xl sm:leading-snug">
          সাধারণ কিছু প্রশ্ন
        </h2>

        <div className="divide-y divide-slate-200 border-y border-slate-200">
          {orderingFaqs(appSetting, isFreeShipping).map((faq, i) => (
            <details key={faq.title} open={i === 0} className="group">
              <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-4 text-lg font-bold [&::-webkit-details-marker]:hidden">
                <span>{faq.title}</span>
                <Plus className="h-5 w-5 shrink-0 text-brand transition-transform group-open:rotate-45" />
              </summary>
              <p className="max-w-[65ch] pb-5 text-base leading-relaxed text-slate-700">{faq.contents.join(' ')}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
