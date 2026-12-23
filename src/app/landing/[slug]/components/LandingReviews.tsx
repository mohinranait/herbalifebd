'use client';

import React from 'react';
import { Star } from 'lucide-react';
import { IProductCommentItem } from '@/lib/storefront-data';

const Stars = ({ value, className }: { value: number; className: string }) => (
  <span className="flex gap-0.5" role="img" aria-label={`৫ এর মধ্যে ${value} স্টার`}>
    {[1, 2, 3, 4, 5].map((n) => (
      <Star
        key={n}
        className={`${className} ${
          n <= Math.round(value) ? 'fill-amber-400 text-amber-400' : 'fill-slate-200 text-slate-200'
        }`}
      />
    ))}
  </span>
);

const reviewerName = (review: IProductCommentItem) =>
  review.user?.name || (typeof review.userId === 'object' ? review.userId?.name : '') || 'ক্রেতা';

const reviewDate = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleDateString('bn-BD', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'Asia/Dhaka',
      });
};

/** Only what customers really wrote. A product without reviews has no review section. */
export default function LandingReviews({
  reviews,
  average,
}: {
  reviews: IProductCommentItem[];
  average: number;
}) {
  if (reviews.length === 0) return null;

  return (
    <section className="border-t border-slate-200 py-12 lg:py-20">
      <div className="mx-auto grid max-w-[1240px] gap-8 px-4 lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-16 lg:px-8">
        <div>
          <h2 className="text-2xl font-extrabold leading-snug sm:text-4xl sm:leading-snug">
            ক্রেতারা যা বলছেন
          </h2>
          <div className="mt-4 flex items-center gap-4">
            <span className="text-6xl font-extrabold">{average.toFixed(1)}</span>
            <div className="space-y-1">
              <Stars value={average} className="h-5 w-5" />
              <p className="text-base text-slate-600">{reviews.length} টি রিভিউ</p>
            </div>
          </div>
        </div>

        <ul className="divide-y divide-slate-200">
          {reviews.slice(0, 6).map((review) => (
            <li key={review.id} className="py-6 first:pt-0 last:pb-0">
              <Stars value={review.rating} className="h-4 w-4" />
              <p className="mt-3 break-words text-lg leading-relaxed text-slate-900">{review.comment}</p>
              <p className="mt-2 text-sm text-slate-600">
                <span className="font-semibold text-slate-900">{reviewerName(review)}</span>
                {reviewDate(review.createdAt) && `, ${reviewDate(review.createdAt)}`}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
