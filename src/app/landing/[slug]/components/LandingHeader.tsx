'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Phone } from 'lucide-react';
import { IAppSettings } from '@/models/app-setting';

interface LandingHeaderProps {
  appSetting?: IAppSettings | null;
  phone: string;
  onScrollToOrder: () => void;
}

/** Kept small on purpose: the product below is what the visitor came for. */
export default function LandingHeader({ appSetting, phone, onScrollToOrder }: LandingHeaderProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white">
      <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between gap-4 px-4 lg:px-8">
        <Link href="/" className="flex min-w-0 items-center">
          {appSetting?.logo ? (
            <Image
              src={appSetting.logo}
              alt={appSetting.siteName || 'Home'}
              width={220}
              height={48}
              style={{ width: 'auto' }}
              className="h-8 max-w-[150px] object-contain object-left sm:h-9 sm:max-w-[200px]"
              priority
            />
          ) : (
            <span className="truncate text-lg font-bold">{appSetting?.siteName || 'Shop'}</span>
          )}
        </Link>

        <div className="flex shrink-0 items-center gap-2 sm:gap-5">
          {phone && (
            <a
              href={`tel:${phone}`}
              aria-label={`কল করুন ${phone}`}
              className="inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-lg text-base font-semibold hover:text-brand"
            >
              <Phone className="h-5 w-5" />
              <span className="hidden sm:inline">{phone}</span>
            </a>
          )}
          <button
            type="button"
            onClick={onScrollToOrder}
            className="h-11 cursor-pointer rounded-lg bg-slate-950 px-5 text-base font-bold text-white transition-colors hover:bg-slate-800"
          >
            অর্ডার করুন
          </button>
        </div>
      </div>
    </header>
  );
}
