"use client";

import React, { useEffect, useRef } from "react";
import Script from "next/script";
import { usePathname, useSearchParams } from "next/navigation";
import type { ITrackingSettings } from "@/models/app-setting";
import { useAppSelector } from "@/hooks/hooks";
import {
  ensureMetaPixelInitialized,
  setTrackingUserData,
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

  const metaPixelId = sanitizeId(tracking?.metaPixelId);
  const metaEnabled = Boolean(tracking?.metaPixelEnabled && metaPixelId);

  const gtmContainerId = sanitizeId(tracking?.gtmContainerId);
  const gtmEnabled = Boolean(tracking?.gtmEnabled && gtmContainerId);
  const gtmBaseUrl = (tracking?.gtmServerUrl?.trim() || "https://www.googletagmanager.com").replace(/\/+$/, "");

  const ga4MeasurementId = sanitizeId(tracking?.ga4MeasurementId);
  const ga4Enabled = Boolean(tracking?.ga4Enabled && ga4MeasurementId);

  // Persist `_fbc` cookie when arriving from a Facebook Ad click (`?fbclid=...`)
  // so CAPI Purchase/Checkout events still carry attribution even if fbevents.js is blocked.
  useEffect(() => {
    const fbclid = searchParams?.get("fbclid");
    if (!fbclid || typeof document === "undefined") return;
    const fbcValue = `fb.1.${Date.now()}.${fbclid}`;
    const maxAge = 60 * 60 * 24 * 90; // 90 days
    document.cookie = `_fbc=${encodeURIComponent(fbcValue)}; path=/; max-age=${maxAge}; SameSite=Lax`;
  }, [searchParams]);

  // Ensure Meta Pixel stub + Advanced Matching is ready for logged-in users
  useEffect(() => {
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
