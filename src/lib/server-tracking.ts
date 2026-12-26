import crypto from "node:crypto";
import { cookies, headers } from "next/headers";
import { after } from "next/server";
import { db } from "@/prisma/db";
import type { ITrackingEventsConfig, ITrackingSettings } from "@/models/app-setting";
import { BASE_URL } from "./envSecret";
import { metaMatchData, phoneDigits } from "./meta-match";

// Meta switches a version off about two years after it came out
const META_API = "https://graph.facebook.com/v27.0";

export type TrackingEventKey = keyof ITrackingEventsConfig;

export interface ServerUserData {
  userId?: string | null;
  fullName?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
  postalCode?: string | null;
  country?: string | null;
}

export interface ServerTrackItem {
  id: string;
  name?: string;
  quantity: number;
  price: number;
  category?: string;
  brand?: string;
  variant?: string;
}

export interface ServerTrackInput {
  eventKey: TrackingEventKey;
  metaEventName: string;
  ga4EventName: string;
  eventId: string;
  eventSourceUrl?: string;
  /** "other": not done by the customer on the website, for example an order the shop wrote down for them. */
  actionSource?: "website" | "other";
  userData?: ServerUserData;
  currency?: string;
  value?: number;
  items?: ServerTrackItem[];
  transactionId?: string;
  shipping?: number;
  tax?: number;
  coupon?: string;
  searchString?: string;
  paymentType?: string;
  contentName?: string;
  contentCategory?: string;
  contentType?: string;
  skipMetaCapi?: boolean;
  trackingOverride?: ITrackingSettings | null;
}

function sha256(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function extractGa4ClientId(gaCookie?: string): string {
  if (gaCookie) {
    const parts = gaCookie.split(".");
    if (parts.length >= 4) {
      return `${parts[2]}.${parts[3]}`;
    }
  }
  return `${Math.floor(Math.random() * 1e9)}.${Math.floor(Date.now() / 1000)}`;
}

function extractFbclidFbc(url?: string): string | undefined {
  if (!url) return undefined;
  try {
    const parsed = new URL(url);
    const fbclid = parsed.searchParams.get("fbclid");
    if (fbclid) {
      return `fb.1.${Date.now()}.${fbclid}`;
    }
  } catch {
    // ignore malformed URL
  }
  return undefined;
}

export function isTrackingEventEnabled(
  tracking: ITrackingSettings | null | undefined,
  eventKey: TrackingEventKey
): boolean {
  if (!tracking) return false;
  if (!tracking.events) return true;
  const val = tracking.events[eventKey];
  return val !== false;
}

/** The address of the visitor, or nothing when only the one of the shop's own network is known. */
function publicIp(address: string): string | undefined {
  const ip = address.trim().replace(/^::ffff:(?=\d+\.)/i, "");
  const isPrivate = /^(10\.|127\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|::1$|f[cd]|fe80:)/i.test(ip);
  return ip && !isPrivate ? ip : undefined;
}

type RequestContext = {
  ipAddress?: string;
  userAgent?: string;
  eventSourceUrl?: string;
  fbp?: string;
  fbc?: string;
  gaCookie?: string;
};

async function getRequestContext(explicitSourceUrl?: string): Promise<RequestContext> {
  let ipAddress = "";
  let userAgent = "";
  let referer = "";
  let fbp: string | undefined;
  let fbc: string | undefined;
  let gaCookie: string | undefined;

  try {
    const hdrs = await headers();
    const cfIp = hdrs.get("cf-connecting-ip");
    const trueClientIp = hdrs.get("true-client-ip");
    const xff = hdrs.get("x-forwarded-for");
    const realIp = hdrs.get("x-real-ip");
    ipAddress = cfIp || trueClientIp || (xff ? xff.split(",")[0] : "") || realIp || "";
    userAgent = hdrs.get("user-agent") || "";
    referer = hdrs.get("referer") || "";
  } catch {
    // Outside request context
  }

  try {
    const cookieStore = await cookies();
    fbp = cookieStore.get("_fbp")?.value;
    fbc = cookieStore.get("_fbc")?.value;
    gaCookie = cookieStore.get("_ga")?.value;
  } catch {
    // Outside request context
  }

  const eventSourceUrl = explicitSourceUrl || referer || BASE_URL || undefined;
  if (!fbc && eventSourceUrl) {
    fbc = extractFbclidFbc(eventSourceUrl);
  }

  return {
    ipAddress: publicIp(ipAddress),
    userAgent: userAgent || undefined,
    eventSourceUrl,
    fbp,
    fbc,
    gaCookie,
  };
}

function buildMetaUserData(
  userData: ServerUserData | undefined,
  ctx: RequestContext
): Record<string, unknown> {
  const payload: Record<string, unknown> = {};

  if (ctx.ipAddress) payload.client_ip_address = ctx.ipAddress;
  if (ctx.userAgent) payload.client_user_agent = ctx.userAgent;
  if (ctx.fbp) payload.fbp = ctx.fbp;
  if (ctx.fbc) payload.fbc = ctx.fbc;

  for (const [name, value] of Object.entries(metaMatchData(userData) ?? { country: "bd" })) {
    payload[name] = [sha256(value)];
  }

  return payload;
}

/** Sends events to Meta. A second time when Meta could not be reached: it knows the event by its id. */
async function postToMeta(pixelId: string, accessToken: string, body: Record<string, unknown>, timeout: number) {
  const send = () =>
    fetch(`${META_API}/${encodeURIComponent(pixelId)}/events?access_token=${encodeURIComponent(accessToken)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeout),
    });
  const first = await send().catch(() => null);
  return first && first.status < 500 ? first : send();
}

async function sendMetaCapi(
  tracking: ITrackingSettings,
  input: ServerTrackInput,
  ctx: RequestContext,
  eventTime: number
) {
  if (
    !tracking.metaPixelEnabled ||
    !tracking.metaCapiEnabled ||
    !tracking.metaPixelId ||
    !tracking.metaCapiAccessToken
  ) {
    return;
  }

  const customData: Record<string, unknown> = {};
  if (input.currency) customData.currency = input.currency;
  if (typeof input.value === "number" && Number.isFinite(input.value)) {
    customData.value = Number(input.value.toFixed(2));
  }
  if (input.contentName) customData.content_name = input.contentName;
  if (input.contentCategory) customData.content_category = input.contentCategory;
  if (input.contentType) customData.content_type = input.contentType;
  if (input.searchString) customData.search_string = input.searchString;
  if (input.transactionId) customData.order_id = input.transactionId;
  if (input.metaEventName === "CompleteRegistration") customData.status = true;

  if (input.items && input.items.length > 0) {
    customData.content_ids = input.items.map((item) => item.id);
    customData.contents = input.items.map((item) => ({
      id: item.id,
      quantity: item.quantity,
      item_price: item.price,
    }));
    if (input.metaEventName === "InitiateCheckout" || input.metaEventName === "Purchase") {
      customData.num_items = input.items.reduce((sum, item) => sum + item.quantity, 0);
    }
    if (!customData.content_type) {
      customData.content_type = "product";
    }
  }

  const eventPayload: Record<string, unknown> = {
    event_name: input.metaEventName,
    event_time: eventTime,
    action_source: input.actionSource ?? "website",
    event_id: input.eventId,
    user_data: buildMetaUserData(input.userData, ctx),
  };

  if (ctx.eventSourceUrl) {
    eventPayload.event_source_url = ctx.eventSourceUrl;
  }
  if (Object.keys(customData).length > 0) {
    eventPayload.custom_data = customData;
  }

  const body: Record<string, unknown> = {
    data: [eventPayload],
  };

  if (tracking.metaTestEventCode?.trim()) {
    body.test_event_code = tracking.metaTestEventCode.trim();
  }

  const res = await postToMeta(tracking.metaPixelId.trim(), tracking.metaCapiAccessToken.trim(), body, 5000);

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    console.error(`Meta CAPI [${input.metaEventName}] failed (${res.status}):`, errText);
  }
}

async function sendGa4MeasurementProtocol(
  tracking: ITrackingSettings,
  input: ServerTrackInput,
  ctx: RequestContext
) {
  if (!tracking.ga4Enabled || !tracking.ga4MeasurementId || !tracking.ga4ApiSecret) {
    return;
  }

  const params: Record<string, unknown> = {
    event_id: input.eventId,
  };

  if (input.currency) params.currency = input.currency;
  if (typeof input.value === "number" && Number.isFinite(input.value)) {
    params.value = Number(input.value.toFixed(2));
  }
  if (input.transactionId) params.transaction_id = input.transactionId;
  if (typeof input.shipping === "number") params.shipping = input.shipping;
  if (typeof input.tax === "number") params.tax = input.tax;
  if (input.coupon) params.coupon = input.coupon;
  if (input.searchString) params.search_term = input.searchString;
  if (input.paymentType) params.payment_type = input.paymentType;
  if (ctx.eventSourceUrl) params.page_location = ctx.eventSourceUrl;

  if (input.items && input.items.length > 0) {
    params.items = input.items.map((item, idx) => ({
      item_id: item.id,
      item_name: item.name || item.id,
      index: idx,
      price: item.price,
      quantity: item.quantity,
      ...(item.category ? { item_category: item.category } : {}),
      ...(item.brand ? { item_brand: item.brand } : {}),
      ...(item.variant ? { item_variant: item.variant } : {}),
    }));
  }

  const body: Record<string, unknown> = {
    client_id: extractGa4ClientId(ctx.gaCookie),
    events: [
      {
        name: input.ga4EventName,
        params,
      },
    ],
  };

  if (input.userData?.userId) {
    body.user_id = String(input.userData.userId);
  }

  // GA4 Measurement Protocol User Data (hashed per Google Enhanced Conversions spec)
  if (input.userData) {
    const gaUserData: Record<string, unknown> = {};
    const email = input.userData.email?.trim().toLowerCase();
    if (email) gaUserData.sha256_email_address = [sha256(email)];

    const phone = phoneDigits(input.userData.phone);
    if (phone) gaUserData.sha256_phone_number = [sha256(`+${phone}`)];

    const addrEntry: Record<string, string> = {};
    if (input.userData.fullName) {
      const parts = input.userData.fullName.trim().split(/\s+/).filter(Boolean);
      if (parts.length > 0) addrEntry.sha256_first_name = sha256(parts[0].toLowerCase());
      if (parts.length > 1) addrEntry.sha256_last_name = sha256(parts.slice(1).join(" ").toLowerCase());
    }
    if (input.userData.address) {
      addrEntry.sha256_street = sha256(input.userData.address.trim().toLowerCase());
    }
    if (input.userData.city) addrEntry.city = input.userData.city.trim();
    if (input.userData.postalCode) addrEntry.postal_code = input.userData.postalCode.trim();
    if (Object.keys(addrEntry).length > 0) {
      addrEntry.country = (input.userData.country || "BD").trim().toUpperCase();
      gaUserData.address = [addrEntry];
    }

    if (Object.keys(gaUserData).length > 0) {
      body.user_data = gaUserData;
    }
  }

  const endpoint = `https://www.google-analytics.com/mp/collect?measurement_id=${encodeURIComponent(
    tracking.ga4MeasurementId.trim()
  )}&api_secret=${encodeURIComponent(tracking.ga4ApiSecret.trim())}`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(4000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    console.error(`GA4 MP [${input.ga4EventName}] failed (${res.status}):`, errText);
  }
}

/**
 * Fires configured server-side events (Meta Conversion API + GA4 Measurement Protocol).
 * They go out after the answer to the customer, who neither waits for Meta nor notices when it fails.
 */
export async function trackServerEvent(input: ServerTrackInput): Promise<void> {
  try {
    const eventTime = Math.floor(Date.now() / 1000);
    // Whoever wrote the order down is not the customer: nothing of their browser belongs to the event
    const ctx = input.actionSource === "other" ? {} : await getRequestContext(input.eventSourceUrl);
    after(() => sendServerEvent(input, ctx, eventTime));
  } catch (err) {
    console.error("Server tracking error:", err);
  }
}

async function sendServerEvent(input: ServerTrackInput, ctx: RequestContext, eventTime: number): Promise<void> {
  try {
    let tracking = input.trackingOverride;
    if (!tracking) {
      const setting = await db.orm.public.AppSetting.first();
      tracking = (setting?.tracking as ITrackingSettings | null) || null;
    }

    if (!tracking || !isTrackingEventEnabled(tracking, input.eventKey)) {
      return;
    }

    const shouldSendMeta =
      !input.skipMetaCapi &&
      Boolean(
        tracking.metaPixelEnabled &&
          tracking.metaCapiEnabled &&
          tracking.metaPixelId &&
          tracking.metaCapiAccessToken
      );
    const shouldSendGa4 = Boolean(
      tracking.ga4Enabled && tracking.ga4MeasurementId && tracking.ga4ApiSecret
    );

    if (!shouldSendMeta && !shouldSendGa4) {
      return;
    }

    const hasMonetaryValue = typeof input.value === "number" && Number.isFinite(input.value);
    const enrichedInput: ServerTrackInput = {
      ...input,
      ...(input.currency || hasMonetaryValue ? { currency: input.currency || "BDT" } : {}),
    };

    const results = await Promise.allSettled([
      shouldSendMeta ? sendMetaCapi(tracking, enrichedInput, ctx, eventTime) : Promise.resolve(),
      shouldSendGa4 ? sendGa4MeasurementProtocol(tracking, enrichedInput, ctx) : Promise.resolve(),
    ]);
    for (const result of results) {
      if (result.status === "rejected") console.error(`Tracking [${input.metaEventName}] not sent:`, result.reason?.message);
    }
  } catch (err) {
    console.error("Server tracking error:", err);
  }
}

/**
 * Sends a diagnostic test event directly to Meta Graph API and returns the raw
 * status/response so admins can verify Pixel ID + CAPI Access Token in Settings.
 */
export async function testMetaCapiConnection(params?: {
  pixelId?: string;
  accessToken?: string;
  testEventCode?: string;
}): Promise<{ ok: boolean; status: number; result: unknown }> {
  const setting = await db.orm.public.AppSetting.first();
  const tracking = (setting?.tracking as ITrackingSettings | null) || {};

  const pixelId = (params?.pixelId ?? tracking.metaPixelId ?? "").trim();
  const accessToken = (params?.accessToken ?? tracking.metaCapiAccessToken ?? "").trim();
  const testEventCode = (params?.testEventCode ?? tracking.metaTestEventCode ?? "").trim();

  if (!pixelId || !accessToken) {
    return {
      ok: false,
      status: 400,
      result: { error: { message: "Meta Pixel ID and CAPI Access Token are required." } },
    };
  }

  const ctx = await getRequestContext();
  const body: Record<string, unknown> = {
    data: [
      {
        event_name: "PageView",
        event_time: Math.floor(Date.now() / 1000),
        action_source: "website",
        event_id: `test_${Date.now()}`,
        event_source_url: ctx.eventSourceUrl || BASE_URL || "https://localhost",
        user_data: {
          ...buildMetaUserData(undefined, ctx),
          // Meta refuses an event with nothing but a browser name and a country
          fbp: ctx.fbp || `fb.1.${Date.now()}.${Math.floor(1e9 + Math.random() * 9e9)}`,
        },
      },
    ],
    ...(testEventCode ? { test_event_code: testEventCode } : {}),
  };

  const res = await postToMeta(pixelId, accessToken, body, 8000);

  const result = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, result };
}
