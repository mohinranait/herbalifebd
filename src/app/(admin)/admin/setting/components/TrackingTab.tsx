"use client";

import React, { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Eye, EyeOff, Target, BarChart3, ShieldCheck, Activity, Send, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import type { IAppSettings, ITrackingEventsConfig } from "@/models/app-setting";

type TrackingEventItem = {
  key: keyof ITrackingEventsConfig;
  label: string;
  metaName: string;
  gtmName: string;
};

const TRACKING_EVENTS: TrackingEventItem[] = [
  { key: "pageView", label: "Page View", metaName: "PageView", gtmName: "page_view" },
  { key: "viewContent", label: "Product View", metaName: "ViewContent", gtmName: "view_item" },
  { key: "addToCart", label: "Add to Cart", metaName: "AddToCart", gtmName: "add_to_cart" },
  { key: "removeFromCart", label: "Remove from Cart", metaName: "RemoveFromCart (GTM)", gtmName: "remove_from_cart" },
  { key: "viewCart", label: "View Cart", metaName: "ViewCart (GTM)", gtmName: "view_cart" },
  { key: "initiateCheckout", label: "Initiate Checkout", metaName: "InitiateCheckout", gtmName: "begin_checkout" },
  { key: "addPaymentInfo", label: "Add Payment Info", metaName: "AddPaymentInfo", gtmName: "add_payment_info" },
  { key: "purchase", label: "Purchase / Order", metaName: "Purchase", gtmName: "purchase" },
  { key: "search", label: "Product Search", metaName: "Search", gtmName: "search" },
  { key: "lead", label: "Lead / Contact / Quote", metaName: "Lead / Contact", gtmName: "generate_lead" },
  { key: "completeRegistration", label: "Customer Sign Up", metaName: "CompleteRegistration", gtmName: "sign_up" },
];

type Props = {
  settings: IAppSettings;
  callBack: (key: string, value: string | boolean) => void;
};

const TrackingTab = ({ settings, callBack }: Props) => {
  const [showCapiToken, setShowCapiToken] = useState(false);
  const [showGa4Secret, setShowGa4Secret] = useState(false);
  const [isTestingCapi, setIsTestingCapi] = useState(false);
  const [capiTestStatus, setCapiTestStatus] = useState<{ ok: boolean; message: string } | null>(null);

  const tracking = settings.tracking || {};

  const handleTestCapi = async () => {
    setIsTestingCapi(true);
    setCapiTestStatus(null);
    try {
      const res = await fetch("/api/admin/tracking/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pixelId: tracking.metaPixelId || "",
          accessToken: tracking.metaCapiAccessToken || "",
          testEventCode: tracking.metaTestEventCode || "",
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        const received = json?.data?.events_received ?? 1;
        const msg = `Success! Meta received ${received} server test event${
          tracking.metaTestEventCode ? ` (Test Code: ${tracking.metaTestEventCode})` : ""
        }.`;
        setCapiTestStatus({ ok: true, message: msg });
        toast.success(msg);
      } else {
        const errMsg =
          json?.data?.error?.message ||
          json?.message ||
          "Meta Graph API rejected the test event. Check Pixel ID and Access Token.";
        setCapiTestStatus({ ok: false, message: errMsg });
        toast.error(errMsg);
      }
    } catch {
      const errMsg = "Network error while testing Meta CAPI.";
      setCapiTestStatus({ ok: false, message: errMsg });
      toast.error(errMsg);
    } finally {
      setIsTestingCapi(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. FACEBOOK / META PIXEL + CAPI */}
      <Card className="py-5">
        <CardHeader>
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-blue-500/10 text-blue-600 flex items-center justify-center">
                <Target className="w-5 h-5" />
              </div>
              <div>
                <CardTitle className="text-lg">Meta (Facebook) Pixel & Conversion API</CardTitle>
                <CardDescription>
                  Client-side Pixel and Server-side Conversion API (CAPI) with automatic event deduplication
                </CardDescription>
              </div>
            </div>
            <Switch
              checked={Boolean(tracking.metaPixelEnabled)}
              onCheckedChange={(v) => callBack("tracking.metaPixelEnabled", v)}
            />
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          <div className="grid lg:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Meta Pixel ID</Label>
              <Input
                value={tracking.metaPixelId || ""}
                onChange={(e) => callBack("tracking.metaPixelId", e.target.value)}
                placeholder="e.g. 123456789012345"
                className="font-mono"
              />
              <p className="text-xs text-muted-foreground">
                Found in Meta Events Manager → Data Sources → Settings
              </p>
            </div>

            <div className="space-y-2">
              <Label>Domain Verification Code (Optional)</Label>
              <Input
                value={tracking.metaDomainVerification || ""}
                onChange={(e) => callBack("tracking.metaDomainVerification", e.target.value)}
                placeholder="e.g. abc123xyz456..."
                className="font-mono"
              />
              <p className="text-xs text-muted-foreground">
                Meta tag verification code for Business Manager domain ownership
              </p>
            </div>
          </div>

          <Separator />

          {/* Server-Side CAPI */}
          <div className="flex items-center justify-between bg-muted/40 p-3.5 rounded-lg border">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-semibold text-sm">Server-Side Conversion API (CAPI)</p>
                  <Badge variant="secondary" className="text-[10px]">
                    Recommended
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  Sends hashed customer data & purchases directly from server to bypass ad-blockers
                </p>
              </div>
            </div>
            <Switch
              checked={Boolean(tracking.metaCapiEnabled)}
              onCheckedChange={(v) => callBack("tracking.metaCapiEnabled", v)}
            />
          </div>

          <div className="grid lg:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>CAPI Access Token (Server-Side Secret)</Label>
              <div className="relative">
                <Input
                  type={showCapiToken ? "text" : "password"}
                  value={tracking.metaCapiAccessToken || ""}
                  onChange={(e) => callBack("tracking.metaCapiAccessToken", e.target.value)}
                  placeholder="EAAG..."
                  className="pr-10 font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowCapiToken((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                  aria-label="Toggle token visibility"
                >
                  {showCapiToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-xs text-muted-foreground">
                Never exposed to visitors; stored and used strictly on the server
              </p>
            </div>

            <div className="space-y-2">
              <Label>Test Event Code (Optional)</Label>
              <Input
                value={tracking.metaTestEventCode || ""}
                onChange={(e) => callBack("tracking.metaTestEventCode", e.target.value)}
                placeholder="e.g. TEST12345"
                className="font-mono"
              />
              <p className="text-xs text-muted-foreground">
                Used only while testing server events in Events Manager. Clear before production
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleTestCapi}
              disabled={isTestingCapi || !tracking.metaPixelId || !tracking.metaCapiAccessToken}
              className="gap-2"
            >
              {isTestingCapi ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              <span>{isTestingCapi ? "Sending Test Event..." : "Test Meta CAPI Connection"}</span>
            </Button>

            {capiTestStatus && (
              <div
                className={`flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-md border ${
                  capiTestStatus.ok
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800"
                    : "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800"
                }`}
              >
                {capiTestStatus.ok ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{capiTestStatus.message}</span>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* 2. GOOGLE TAG MANAGER & GA4 */}
      <Card className="py-5">
        <CardHeader>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-amber-500/10 text-amber-600 flex items-center justify-center">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <CardTitle className="text-lg">Google Tag Manager (GTM) & GA4</CardTitle>
              <CardDescription>
                Pushes GA4 standard ecommerce dataLayer events and optional server-side Measurement Protocol
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* GTM */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold text-sm">Enable Google Tag Manager (GTM)</p>
                <p className="text-xs text-muted-foreground">
                  Injects GTM container script and fires full ecommerce dataLayer events
                </p>
              </div>
              <Switch
                checked={Boolean(tracking.gtmEnabled)}
                onCheckedChange={(v) => callBack("tracking.gtmEnabled", v)}
              />
            </div>

            <div className="grid lg:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>GTM Container ID</Label>
                <Input
                  value={tracking.gtmContainerId || ""}
                  onChange={(e) => callBack("tracking.gtmContainerId", e.target.value)}
                  placeholder="e.g. GTM-XXXXXXX"
                  className="font-mono"
                />
              </div>

              <div className="space-y-2">
                <Label>Server-Side GTM URL (Optional)</Label>
                <Input
                  value={tracking.gtmServerUrl || ""}
                  onChange={(e) => callBack("tracking.gtmServerUrl", e.target.value)}
                  placeholder="e.g. https://gtm.yourdomain.com"
                  className="font-mono"
                />
              </div>
            </div>
          </div>

          <Separator />

          {/* GA4 */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold text-sm">Enable Google Analytics 4 (GA4)</p>
                <p className="text-xs text-muted-foreground">
                  Tracks events directly via gtag.js and optionally Measurement Protocol on server
                </p>
              </div>
              <Switch
                checked={Boolean(tracking.ga4Enabled)}
                onCheckedChange={(v) => callBack("tracking.ga4Enabled", v)}
              />
            </div>

            <div className="grid lg:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>GA4 Measurement ID</Label>
                <Input
                  value={tracking.ga4MeasurementId || ""}
                  onChange={(e) => callBack("tracking.ga4MeasurementId", e.target.value)}
                  placeholder="e.g. G-XXXXXXXXXX"
                  className="font-mono"
                />
              </div>

              <div className="space-y-2">
                <Label>GA4 API Secret (Server-Side MP, Optional)</Label>
                <div className="relative">
                  <Input
                    type={showGa4Secret ? "text" : "password"}
                    value={tracking.ga4ApiSecret || ""}
                    onChange={(e) => callBack("tracking.ga4ApiSecret", e.target.value)}
                    placeholder="Measurement Protocol API Secret"
                    className="pr-10 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowGa4Secret((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                    aria-label="Toggle GA4 secret visibility"
                  >
                    {showGa4Secret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 3. EVENT CONTROLS */}
      <Card className="py-5">
        <CardHeader>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <CardTitle className="text-lg">Event Tracking Controls</CardTitle>
              <CardDescription>
                Control which storefront events are sent to Facebook Pixel, CAPI, and GTM / GA4
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="grid lg:grid-cols-2 gap-3">
          {TRACKING_EVENTS.map((ev) => {
            const isChecked = tracking.events?.[ev.key] !== false;
            return (
              <div
                key={ev.key}
                className="flex items-center justify-between bg-muted/50 border rounded-lg px-3.5 py-2.5"
              >
                <div className="min-w-0 pr-3">
                  <p className="font-medium text-sm">{ev.label}</p>
                  <p className="text-[11px] text-muted-foreground font-mono truncate">
                    FB: {ev.metaName} • GTM: {ev.gtmName}
                  </p>
                </div>
                <Switch
                  checked={isChecked}
                  onCheckedChange={(v) => callBack(`tracking.events.${ev.key}`, v)}
                />
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
};

export default TrackingTab;
