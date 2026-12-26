"use client";

import { useSocialProvidersQuery } from "@/redux/service/auth";
import { pageAfterLogin } from "@/hooks/useAfterLogin";
import { FacebookIcon, GoogleIcon } from "./SocialIcons";

/**
 * The browser inside the Facebook, Messenger or Instagram app (an ad opens there). Google
 * refuses to log anyone in from it, so its button would only lead to an error page.
 */
const inAppBrowser = () => /FBAN|FBAV|FB_IAB|Instagram|; wv\)/i.test(navigator.userAgent);

const buttonClass =
  "flex h-11 w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl text-xs font-semibold transition-colors sm:text-sm";

/** Google and Facebook, above the form with the phone number. Nothing while neither is set up. */
export default function SocialLogin() {
  const { data } = useSocialProvidersQuery();
  if (!data) return null;

  const google = data.data.google && !inAppBrowser();
  const { facebook } = data.data;
  if (!google && !facebook) return null;

  // A real page change, not a router one: the server answers with the page of the provider
  const start = (provider: "google" | "facebook") => {
    const url = new URL(`/api/auth/social/${provider}`, window.location.origin);
    url.searchParams.set("next", pageAfterLogin());
    window.location.assign(url);
  };

  return (
    <div className="mb-5 space-y-2.5">
      {google && (
        <button
          type="button"
          onClick={() => start("google")}
          className={`${buttonClass} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50`}
        >
          <GoogleIcon className="h-4.5 w-4.5 shrink-0" />
          <span>Google দিয়ে চালিয়ে যান</span>
        </button>
      )}
      {facebook && (
        <button
          type="button"
          onClick={() => start("facebook")}
          className={`${buttonClass} bg-[#1877F2] text-white hover:bg-[#1467d3]`}
        >
          <FacebookIcon className="h-4.5 w-4.5 shrink-0" />
          <span>Facebook দিয়ে চালিয়ে যান</span>
        </button>
      )}

      <div className="flex items-center gap-3 pt-2 text-[11px] text-slate-400">
        <span className="h-px flex-1 bg-slate-200" />
        <span>অথবা মোবাইল নম্বর দিয়ে</span>
        <span className="h-px flex-1 bg-slate-200" />
      </div>
    </div>
  );
}
