'use client';

import { useRouter } from 'next/navigation';
import { startTransition } from 'react';
import { RotateCw } from 'lucide-react';

/** The product could not be read (the database did not answer). It is not a "not found". */
export default function ProductError({ reset }: { error: Error; reset: () => void }) {
  const router = useRouter();

  const retry = () =>
    startTransition(() => {
      router.refresh();
      reset();
    });

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-lg font-bold text-slate-800">পণ্যটি এই মুহূর্তে লোড করা যায়নি</h1>
      <p className="text-sm text-slate-500">ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।</p>
      <button
        type="button"
        onClick={retry}
        className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-lg bg-brand px-6 text-sm font-bold text-white transition-colors hover:bg-brand-hover"
      >
        <RotateCw className="h-4 w-4" />
        আবার চেষ্টা করুন
      </button>
    </div>
  );
}
