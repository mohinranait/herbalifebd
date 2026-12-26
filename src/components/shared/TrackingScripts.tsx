"use client";

import React, { useEffect, useRef } from "react";
import Script from "next/script";
import { usePathname, useSearchParams } from "next/navigation";
import type { ITrackingSettings } from "@/models/app-setting";
import { useAppSelector } from "@/hooks/hooks";
import {
  ensureMetaPixelInitialized,
  setTrackingUserData,
  trackCompleteRegistration,
  trackPageView,
} from "@/lib/tracking";

interface Props {
  tracking?: ITrackingSettings | null;
}

function sanitizeId(raw?: string | null): string {
  return (raw || "").trim().replace(/[^a-zA-Z0-9_-]/g, "");
}

export default function TrackingScripts({ tracking }: Props) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { user } = useAppSelector((state) => state.auth);
  const lastTrackedPathRef = useRef<string | null>(null);
  const lastUserIdRef = useRef<string | undefined>(undefined);

  const metaPixelId = sanitizeId(tracking?.metaPixelId);
  const metaEnabled = Boolean(tracking?.metaPixelEnabled && metaPixelId);

  const gtmContainerId = sanitizeId(tracking?.gtmContainerId);
  const gtmEnabled = Boolean(tracking?.gtmEnabled && gtmContainerId);
  const gtmBaseUrl = (tracking?.gtmServerUrl?.trim() || "https://www.googletagmanager.com").replace(/\/+$/, "");

  const ga4MeasurementId = sanitizeId(tracking?.ga4MeasurementId);
  const ga4Enabled = Boolean(tracking?.ga4Enabled && ga4MeasurementId);

  // Ensure Meta Pixel stub + Advanced Matching is ready for logged-in users
  useEffect(() => {
    // Logged out: the next customer on this phone is somebody else
    if (lastUserIdRef.current && !user?.id) setTrackingUserData(null);
    lastUserIdRef.current = user?.id;
    if (user?.id) {
      setTrackingUserData({
        userId: user.id,
        fullName: user.name,
        phone: user.phone,
        country: "bd",
      });
    }
    if (!metaEnabled) return;
    ensureMetaPixelInitialized(
      tracking,
      user?.id
        ? {
            userId: user.id,
            fullName: user.name,
            phone: user.phone,
            country: "bd",
          }
        : undefined
    );
  }, [metaEnabled, tracking, user?.id, user?.name, user?.phone]);

  // Fire unified, deduplicated PageView / page_view on initial load and every SPA route change
  useEffect(() => {
    if (!metaEnabled && !gtmEnabled && !ga4Enabled) return;

    const query = searchParams?.toString();
    const routeKey = `${pathname}${query ? `?${query}` : ""}`;
    if (lastTrackedPathRef.current === routeKey) return;
    lastTrackedPathRef.current = routeKey;

    const fullUrl =
      typeof window !== "undefined" ? `${window.location.origin}${routeKey}` : routeKey;

    const userData = user?.id
      ? {
          userId: user.id,
          fullName: user.name,
          phone: user.phone,
          country: "bd",
        }
      : undefined;

    trackPageView(tracking, fullUrl, false, userData);
  }, [pathname, searchParams, metaEnabled, gtmEnabled, ga4Enabled, tracking, user?.id, user?.name, user?.phone]);

  // A new account made with Google or Facebook: the server says so in a cookie, because the
  // visitor comes back from another page. The form for a new account sends this event itself.
  useEffect(() => {
    if ((!metaEnabled && !gtmEnabled && !ga4Enabled) || !user?.id) return;
    const newAccount = document.cookie.split("; ").find((cookie) => cookie.startsWith("new_account="))?.split("=")[1];
    if (!newAccount) return;
    document.cookie = "new_account=; path=/; max-age=0";
    if (newAccount !== user.id) return;
    trackCompleteRegistration(tracking, user.id, { fullName: user.name, phone: user.phone, country: "bd" }, "social");
  }, [metaEnabled, gtmEnabled, ga4Enabled, tracking, user?.id, user?.name, user?.phone]);

  if (!metaEnabled && !gtmEnabled && !ga4Enabled) {
    return null;
  }

  return (
    <>
      {/* 1. Google Tag Manager (GTM) */}
      {gtmEnabled && (
        <>
          <Script
            id="gtm-base-script"
            strategy="afterInteractive"
            dangerouslySetInnerHTML={{
              __html: `
                (function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
                new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
                j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
                '${gtmBaseUrl}/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
                })(window,document,'script','dataLayer','${gtmContainerId}');
              `,
            }}
          />
          <noscript>
            <iframe
              src={`${gtmBaseUrl}/ns.html?id=${encodeURIComponent(gtmContainerId)}`}
              height="0"
              width="0"
              style={{ display: "none", visibility: "hidden" }}
            />
          </noscript>
        </>
      )}

      {/* 2. Google Analytics 4 (GA4 direct when GTM is disabled) */}
      {ga4Enabled && !gtmEnabled && (
        <>
          <Script
            id="ga4-gtag-src"
            strategy="afterInteractive"
            src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4MeasurementId)}`}
          />
          <Script
            id="ga4-gtag-init"
            strategy="afterInteractive"
            dangerouslySetInnerHTML={{
              __html: `
                window.dataLayer = window.dataLayer || [];
                function gtag(){dataLayer.push(arguments);}
                window.gtag = gtag;
                gtag('js', new Date());
                gtag('config', '${ga4MeasurementId}', {
                  send_page_view: false${
                    tracking?.gtmServerUrl?.trim()
                      ? `, transport_url: '${tracking.gtmServerUrl.trim().replace(/\/+$/, "").replace(/'/g, "")}'`
                      : ""
                  }
                });
              `,
            }}
          />
        </>
      )}

      {/* 3. Meta (Facebook) Pixel SDK (Stub & PageView with shared eventID handled by useEffect) */}
      {metaEnabled && (
        <>
          <Script
            id="meta-pixel-sdk"
            strategy="afterInteractive"
            src="https://connect.facebook.net/en_US/fbevents.js"
          />
          <noscript>
            <img
              height="1"
              width="1"
              style={{ display: "none" }}
              alt=""
              src={`https://www.facebook.com/tr?id=${encodeURIComponent(metaPixelId)}&ev=PageView&noscript=1`}
            />
          </noscript>
        </>
      )}
    </>
  );
}
