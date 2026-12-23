import React from 'react';
import { IAppSettings } from '@/models/app-setting';

interface LandingFooterProps {
  appSetting?: IAppSettings | null;
  phone: string;
}

export default function LandingFooter({ appSetting, phone }: LandingFooterProps) {
  const email = appSetting?.contactEmail;

  return (
    // The extra space at the bottom keeps the text clear of the mobile order bar
    <footer className="bg-slate-950 pb-28 pt-8 text-sm text-slate-300 lg:pb-8">
      <div className="mx-auto flex max-w-[1240px] flex-col items-center justify-between gap-3 px-4 text-center sm:flex-row sm:text-left lg:px-8">
        <p>
          © {new Date().getFullYear()} {appSetting?.siteName}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-1">
          <a href={`tel:${phone}`} className="inline-flex min-h-11 items-center hover:text-white">
            {phone}
          </a>
          {email && (
            <a href={`mailto:${email}`} className="inline-flex min-h-11 items-center hover:text-white">
              {email}
            </a>
          )}
        </div>
      </div>
    </footer>
  );
}
