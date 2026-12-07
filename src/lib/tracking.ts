"use client";

import type { ITrackingEventsConfig, ITrackingSettings } from "@/models/app-setting";

declare global {
  interface Window {
    fbq?: ((...args: unknown[]) => void) & {
      callMethod?: (...args: unknown[]) => void;
      queue?: unknown[];
      loaded?: boolean;
      version?: string;
      push?: (...args: unknown[]) => void;
    };
    _fbq?: unknown;
    dataLayer?: Record<string, unknown>[];
    gtag?: (...args: unknown[]) => void;
  }
}

export interface ClientTrackItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  category?: string;
  brand?: string;
  variant?: string;
}

export interface ClientUserData {
  userId?: string | null;
  fullName?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
  postalCode?: string | null;
  country?: string | null;
}

type TrackingEventKey = keyof ITrackingEventsConfig;

const USER_DATA_STORAGE_KEY = "tracking_user_data_v1";
let cachedUserData: ClientUserData | null = null;
let initializedPixelId: string | null = null;
let lastAppliedMatchKey: string | null = null;

function getCurrency(currency?: string): string {
  return currency || "BDT";
}

function normalizePhoneDigits(rawPhone?: string | null): string | undefined {
  if (!rawPhone) return undefined;
  let digits = rawPhone.replace(/\D/g, "");
  if (!digits) return undefined;
  if (digits.startsWith("0") && digits.length === 11) {
    digits = `88${digits}`;
  } else if (digits.length === 10 && digits.startsWith("1")) {
    digits = `880${digits}`;
  }
  return digits;
}

function splitName(fullName?: string | null): { firstName?: string; lastName?: string } {
  if (!fullName) return {};
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return {};
  return {
    firstName: parts[0],
    lastName: parts.length > 1 ? parts.slice(1).join(" ") : undefined,
  };
}

export function setTrackingUserData(userData: ClientUserData | null) {
  if (!userData) {
    cachedUserData = null;
    if (typeof window !== "undefined") {
      try {
        window.sessionStorage.removeItem(USER_DATA_STORAGE_KEY);
      } catch {
        // ignore
      }
    }
    return;
  }

  const merged: ClientUserData = {
    ...(cachedUserData || {}),
    ...Object.fromEntries(
      Object.entries(userData).filter(([, v]) => v !== undefined && v !== null && v !== "")
    ),
  };
  cachedUserData = merged;

  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.setItem(USER_DATA_STORAGE_KEY, JSON.stringify(merged));
    } catch {
      // ignore
    }
  }
}

export function getTrackingUserData(override?: ClientUserData | null): ClientUserData | undefined {
  if (!cachedUserData && typeof window !== "undefined") {
    try {
      const raw = window.sessionStorage.getItem(USER_DATA_STORAGE_KEY);
      if (raw) {
        cachedUserData = JSON.parse(raw) as ClientUserData;
      }
    } catch {
      // ignore
    }
  }

  if (!cachedUserData && !override) return undefined;
  return {
    ...(cachedUserData || {}),
    ...(override || {}),
  };
}

export function generateEventId(prefix = "evt"): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function isEventEnabled(
  tracking: ITrackingSettings | null | undefined,
  key: TrackingEventKey
): boolean {
  if (!tracking) return false;
  if (!tracking.events) return true;
  return tracking.events[key] !== false;
}

function isMetaActive(tracking?: ITrackingSettings | null): boolean {
  return Boolean(tracking?.metaPixelEnabled && tracking?.metaPixelId?.trim());
}

function isGtmOrGa4Active(tracking?: ITrackingSettings | null): boolean {
  return Boolean(
    (tracking?.gtmEnabled && tracking?.gtmContainerId?.trim()) ||
      (tracking?.ga4Enabled && tracking?.ga4MeasurementId?.trim())
  );
}

function buildMetaMatchData(userData?: ClientUserData | null): Record<string, string> | null {
  if (!userData) return null;
  const { firstName, lastName } = splitName(userData.fullName);
  const phone = normalizePhoneDigits(userData.phone);
  const email = userData.email?.trim().toLowerCase();

  const matchData: Record<string, string> = {};
  if (email) matchData.em = email;
  if (phone) matchData.ph = phone;
  if (firstName) matchData.fn = firstName.toLowerCase();
  if (lastName) matchData.ln = lastName.toLowerCase();
  if (userData.city) matchData.ct = userData.city.trim().toLowerCase();
  if (userData.postalCode) matchData.zp = userData.postalCode.trim().toLowerCase();
  if (userData.userId) matchData.external_id = String(userData.userId);
  if (Object.keys(matchData).length === 0) return null;

  matchData.country = (userData.country || "bd").trim().toLowerCase();
  return matchData;
}

function ensureFbpCookie() {
  if (typeof document === "undefined") return;
  if (document.cookie.split(";").some((c) => c.trim().startsWith("_fbp="))) return;
  const rand10 = Math.floor(1000000000 + Math.random() * 9000000000);
  const fbpValue = `fb.1.${Date.now()}.${rand10}`;
  const maxAge = 60 * 60 * 24 * 90; // 90 days
  document.cookie = `_fbp=${encodeURIComponent(fbpValue)}; path=/; max-age=${maxAge}; SameSite=Lax`;
}

/**
 * Ensures `window.fbq` queue stub exists and is initialized once for `pixelId`
 * (with Advanced Matching if available) so events fired before `fbevents.js`
 * finishes downloading are safely queued and never trigger duplicate init calls.
 */
export function ensureMetaPixelInitialized(
  tracking: ITrackingSettings | null | undefined,
  userData?: ClientUserData | null
) {
  if (typeof window === "undefined" || !isMetaActive(tracking)) return;
  const pixelId = tracking?.metaPixelId?.trim();
  if (!pixelId) return;

  ensureFbpCookie();

  const resolvedUser = getTrackingUserData(userData);
  const matchData = buildMetaMatchData(resolvedUser);
  const matchKey = matchData ? `${pixelId}:${JSON.stringify(matchData)}` : `${pixelId}:anon`;

  if (typeof window.fbq !== "function") {
    const fbqStub = function (...args: unknown[]) {
      if (fbqStub.callMethod) {
        fbqStub.callMethod(...args);
      } else {
        fbqStub.queue?.push(args);
      }
    } as NonNullable<Window["fbq"]>;

    fbqStub.push = fbqStub;
    fbqStub.loaded = true;
    fbqStub.version = "2.0";
    fbqStub.queue = [];
    window.fbq = fbqStub;
    if (!window._fbq) window._fbq = fbqStub;

    if (matchData) {
      window.fbq("init", pixelId, matchData);
    } else {
      window.fbq("init", pixelId);
    }
    initializedPixelId = pixelId;
    lastAppliedMatchKey = matchKey;
    return;
  }

  if (initializedPixelId !== pixelId) {
    if (matchData) {
      window.fbq("init", pixelId, matchData);
    } else {
      window.fbq("init", pixelId);
    }
    initializedPixelId = pixelId;
    lastAppliedMatchKey = matchKey;
    return;
  }

  // Only re-call fbq('init') when actual customer matching data newly arrives/changes
  if (matchData && lastAppliedMatchKey !== matchKey) {
    window.fbq("init", pixelId, matchData);
    lastAppliedMatchKey = matchKey;
  }
}

export function applyMetaAdvancedMatching(
  tracking: ITrackingSettings | null | undefined,
  userData?: ClientUserData | null
) {
  if (userData) {
    setTrackingUserData(userData);
  }
  ensureMetaPixelInitialized(tracking, userData);
}

/**
 * Formats customer info for GTM / Google Ads Enhanced Conversions (`user_data`).
 */
function buildDataLayerUserData(userData?: ClientUserData | null): Record<string, unknown> | undefined {
  const resolved = getTrackingUserData(userData);
  if (!resolved) return undefined;

  const { firstName, lastName } = splitName(resolved.fullName);
  const digits = normalizePhoneDigits(resolved.phone);
  const email = resolved.email?.trim().toLowerCase();

  const addressObj: Record<string, string> = {};
  if (firstName) addressObj.first_name = firstName;
  if (lastName) addressObj.last_name = lastName;
  if (resolved.address) addressObj.street = resolved.address.trim();
  if (resolved.city) addressObj.city = resolved.city.trim();
  if (resolved.postalCode) addressObj.postal_code = resolved.postalCode.trim();
  if (Object.keys(addressObj).length > 0) {
    addressObj.country = (resolved.country || "BD").trim().toUpperCase();
  }

  const out: Record<string, unknown> = {};
  if (email) out.email = email;
  if (digits) out.phone_number = `+${digits}`;
  if (Object.keys(addressObj).length > 0) out.address = addressObj;

  return Object.keys(out).length > 0 ? out : undefined;
}

function fireFbq(
  tracking: ITrackingSettings | null | undefined,
  eventName: string,
  params: Record<string, unknown>,
  eventId: string,
  userData?: ClientUserData | null,
  isCustom = false
) {
  if (typeof window === "undefined" || !isMetaActive(tracking)) return;
  if (userData) setTrackingUserData(userData);
  ensureMetaPixelInitialized(tracking, userData);
  if (typeof window.fbq !== "function") return;
  window.fbq(isCustom ? "trackCustom" : "track", eventName, params, { eventID: eventId });
}

function pushDataLayer(
  tracking: ITrackingSettings | null | undefined,
  eventName: string,
  eventId: string,
  payload: Record<string, unknown>,
  isEcommerce = true,
  userData?: ClientUserData | null
) {
  if (typeof window === "undefined" || !isGtmOrGa4Active(tracking)) return;
  window.dataLayer = window.dataLayer || [];
  if (isEcommerce) {
    window.dataLayer.push({ ecommerce: null });
  }

  const resolvedUser = getTrackingUserData(userData);
  const dlUserData = buildDataLayerUserData(resolvedUser);

  window.dataLayer.push({
    event: eventName,
    event_id: eventId,
    ...(resolvedUser?.userId ? { user_id: String(resolvedUser.userId) } : {}),
    ...(dlUserData ? { user_data: dlUserData } : {}),
    ...payload,
  });

  // Also emit directly via gtag when GA4 is configured independently of GTM
  if (
    tracking?.ga4Enabled &&
    tracking?.ga4MeasurementId?.trim() &&
    !tracking?.gtmEnabled &&
    typeof window.gtag === "function"
  ) {
    const ecommerceData = (payload.ecommerce as Record<string, unknown> | undefined) || payload;
    window.gtag("event", eventName, {
      ...ecommerceData,
      ...(dlUserData ? { user_data: dlUserData } : {}),
      event_id: eventId,
    });
  }
}

function toGa4Items(items: ClientTrackItem[]) {
  return items.map((item, idx) => ({
    item_id: item.id,
    item_name: item.name,
    index: idx,
    price: Number(item.price) || 0,
    quantity: Number(item.quantity) || 1,
    ...(item.category ? { item_category: item.category } : {}),
    ...(item.brand ? { item_brand: item.brand } : {}),
    ...(item.variant ? { item_variant: item.variant } : {}),
  }));
}

function forwardToServer(
  tracking: ITrackingSettings | null | undefined,
  payload: {
    eventKey: TrackingEventKey;
    metaEventName: string;
    ga4EventName: string;
    eventId: string;
    currency?: string;
    value?: number;
    items?: ClientTrackItem[];
    searchString?: string;
    paymentType?: string;
    contentName?: string;
    contentCategory?: string;
    contentType?: string;
    userData?: ClientUserData | null;
    skipMetaCapi?: boolean;
  }
) {
  if (typeof window === "undefined") return;
  const needsMeta = !payload.skipMetaCapi && Boolean(tracking?.metaCapiEnabled);
  const needsGa4 = Boolean(tracking?.ga4Enabled);
  if (!needsMeta && !needsGa4) return;

  const resolvedUser = getTrackingUserData(payload.userData);

  fetch("/api/tracking/event", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...payload,
      ...(resolvedUser ? { userData: resolvedUser } : {}),
      eventSourceUrl: window.location.href,
    }),
    keepalive: true,
  }).catch(() => {});
}

export function trackPageView(
  tracking: ITrackingSettings | null | undefined,
  url?: string,
  skipInitialFbq = false,
  userData?: ClientUserData | null
) {
  if (!isEventEnabled(tracking, "pageView")) return;
  const eventId = generateEventId("pv");
  const pageUrl = url || (typeof window !== "undefined" ? window.location.href : "");

  if (!skipInitialFbq) {
    fireFbq(tracking, "PageView", {}, eventId, userData);
  }

  pushDataLayer(
    tracking,
    "page_view",
    eventId,
    {
      page_location: pageUrl,
      page_path: typeof window !== "undefined" ? window.location.pathname : "",
    },
    false,
    userData
  );

  forwardToServer(tracking, {
    eventKey: "pageView",
    metaEventName: "PageView",
    ga4EventName: "page_view",
    eventId,
    userData,
  });
}

export function trackViewCategory(
  tracking: ITrackingSettings | null | undefined,
  params: {
    listName: string;
    categoryId?: string;
    items: ClientTrackItem[];
  }
) {
  if (!isEventEnabled(tracking, "viewContent") || params.items.length === 0) return;
  const eventId = generateEventId("vcat");
  const currency = getCurrency();

  fireFbq(
    tracking,
    "ViewCategory",
    {
      content_category: params.listName,
      content_ids: params.items.slice(0, 20).map((i) => i.id),
      content_type: "product",
    },
    eventId,
    undefined,
    true
  );

  if (isGtmOrGa4Active(tracking)) {
    pushDataLayer(tracking, "view_item_list", eventId, {
      ecommerce: {
        item_list_id: params.categoryId || params.listName,
        item_list_name: params.listName,
        currency,
        items: toGa4Items(params.items.slice(0, 20)),
      },
    });
  }
}

export function trackContactClick(
  tracking: ITrackingSettings | null | undefined,
  channel: "whatsapp" | "phone" | "messenger",
  context?: string
) {
  if (!isEventEnabled(tracking, "lead")) return;
  const eventId = generateEventId(`cnt_${channel}`);
  const label = context ? `${channel}: ${context}` : channel;

  fireFbq(
    tracking,
    "Contact",
    {
      content_name: label,
      content_category: channel,
    },
    eventId
  );

  if (isGtmOrGa4Active(tracking)) {
    pushDataLayer(
      tracking,
      "generate_lead",
      eventId,
      {
        lead_type: channel,
        contact_target: context || channel,
      },
      false
    );
  }

  forwardToServer(tracking, {
    eventKey: "lead",
    metaEventName: "Contact",
    ga4EventName: "generate_lead",
    eventId,
    contentName: label,
    contentCategory: channel,
  });
}

export function trackViewContent(
  tracking: ITrackingSettings | null | undefined,
  product: ClientTrackItem
) {
  if (!isEventEnabled(tracking, "viewContent")) return;
  const eventId = generateEventId("vc");
  const currency = getCurrency();
  const value = Number(product.price) || 0;

  fireFbq(
    tracking,
    "ViewContent",
    {
      content_ids: [product.id],
      content_name: product.name,
      ...(product.category ? { content_category: product.category } : {}),
      content_type: "product",
      contents: [{ id: product.id, quantity: 1, item_price: value }],
      value,
      currency,
    },
    eventId
  );

  if (isGtmOrGa4Active(tracking)) {
    pushDataLayer(tracking, "view_item", eventId, {
      ecommerce: {
        currency,
        value,
        items: toGa4Items([{ ...product, quantity: 1 }]),
      },
    });
  }

  forwardToServer(tracking, {
    eventKey: "viewContent",
    metaEventName: "ViewContent",
    ga4EventName: "view_item",
    eventId,
    currency,
    value,
    contentName: product.name,
    ...(product.category ? { contentCategory: product.category } : {}),
    contentType: "product",
    items: [{ ...product, quantity: 1 }],
  });
}

export function trackAddToCart(
  tracking: ITrackingSettings | null | undefined,
  item: ClientTrackItem
) {
  if (!isEventEnabled(tracking, "addToCart")) return;
  const eventId = generateEventId("atc");
  const currency = getCurrency();
  const qty = Number(item.quantity) || 1;
  const unitPrice = Number(item.price) || 0;
  const value = Number((unitPrice * qty).toFixed(2));

  fireFbq(
    tracking,
    "AddToCart",
    {
      content_ids: [item.id],
      content_name: item.name,
      ...(item.category ? { content_category: item.category } : {}),
      content_type: "product",
      contents: [{ id: item.id, quantity: qty, item_price: unitPrice }],
      value,
      currency,
    },
    eventId
  );

  if (isGtmOrGa4Active(tracking)) {
    pushDataLayer(tracking, "add_to_cart", eventId, {
      ecommerce: {
        currency,
        value,
        items: toGa4Items([item]),
      },
    });
  }

  forwardToServer(tracking, {
    eventKey: "addToCart",
    metaEventName: "AddToCart",
    ga4EventName: "add_to_cart",
    eventId,
    currency,
    value,
    contentName: item.name,
    ...(item.category ? { contentCategory: item.category } : {}),
    contentType: "product",
    items: [item],
  });
}

export function trackRemoveFromCart(
  tracking: ITrackingSettings | null | undefined,
  item: ClientTrackItem
) {
  if (!isEventEnabled(tracking, "removeFromCart")) return;
  const eventId = generateEventId("rfc");
  const currency = getCurrency();
  const qty = Number(item.quantity) || 1;
  const unitPrice = Number(item.price) || 0;
  const value = Number((unitPrice * qty).toFixed(2));

  if (isGtmOrGa4Active(tracking)) {
    pushDataLayer(tracking, "remove_from_cart", eventId, {
      ecommerce: {
        currency,
        value,
        items: toGa4Items([item]),
      },
    });
  }

  forwardToServer(tracking, {
    eventKey: "removeFromCart",
    metaEventName: "RemoveFromCart",
    ga4EventName: "remove_from_cart",
    eventId,
    currency,
    value,
    contentName: item.name,
    contentType: "product",
    items: [item],
    skipMetaCapi: true,
  });
}

export function trackViewCart(
  tracking: ITrackingSettings | null | undefined,
  items: ClientTrackItem[],
  subtotal: number
) {
  if (!isEventEnabled(tracking, "viewCart") || items.length === 0) return;
  const eventId = generateEventId("vcrt");
  const currency = getCurrency();
  const value = Number(subtotal) || 0;

  if (isGtmOrGa4Active(tracking)) {
    pushDataLayer(tracking, "view_cart", eventId, {
      ecommerce: {
        currency,
        value,
        items: toGa4Items(items),
      },
    });
  }

  forwardToServer(tracking, {
    eventKey: "viewCart",
    metaEventName: "ViewCart",
    ga4EventName: "view_cart",
    eventId,
    currency,
    value,
    items,
    skipMetaCapi: true,
  });
}

export function trackSearch(
  tracking: ITrackingSettings | null | undefined,
  searchTerm: string
) {
  const clean = searchTerm.trim();
  if (!clean || !isEventEnabled(tracking, "search")) return;
  const eventId = generateEventId("srch");

  fireFbq(
    tracking,
    "Search",
    {
      search_string: clean,
    },
    eventId
  );

  pushDataLayer(
    tracking,
    "search",
    eventId,
    {
      search_term: clean,
    },
    false
  );

  forwardToServer(tracking, {
    eventKey: "search",
    metaEventName: "Search",
    ga4EventName: "search",
    eventId,
    searchString: clean,
  });
}

export function trackInitiateCheckout(
  tracking: ITrackingSettings | null | undefined,
  items: ClientTrackItem[],
  totalValue: number,
  userData?: ClientUserData | null
) {
  if (!isEventEnabled(tracking, "initiateCheckout") || items.length === 0) return;
  const eventId = generateEventId("ic");
  const currency = getCurrency();
  const value = Number(totalValue) || 0;
  const numItems = items.reduce((sum, item) => sum + (Number(item.quantity) || 1), 0);

  fireFbq(
    tracking,
    "InitiateCheckout",
    {
      content_ids: items.map((i) => i.id),
      contents: items.map((i) => ({
        id: i.id,
        quantity: i.quantity,
        item_price: i.price,
      })),
      num_items: numItems,
      content_type: "product",
      value,
      currency,
    },
    eventId,
    userData
  );

  if (isGtmOrGa4Active(tracking)) {
    pushDataLayer(
      tracking,
      "begin_checkout",
      eventId,
      {
        ecommerce: {
          currency,
          value,
          items: toGa4Items(items),
        },
      },
      true,
      userData
    );
  }

  forwardToServer(tracking, {
    eventKey: "initiateCheckout",
    metaEventName: "InitiateCheckout",
    ga4EventName: "begin_checkout",
    eventId,
    currency,
    value,
    contentType: "product",
    items,
    userData,
  });
}

export function trackAddPaymentInfo(
  tracking: ITrackingSettings | null | undefined,
  items: ClientTrackItem[],
  totalValue: number,
  paymentType: string,
  userData?: ClientUserData | null
) {
  if (!isEventEnabled(tracking, "addPaymentInfo") || items.length === 0) return;
  const eventId = generateEventId("api");
  const currency = getCurrency();
  const value = Number(totalValue) || 0;
  const numItems = items.reduce((sum, item) => sum + (Number(item.quantity) || 1), 0);

  if (userData) setTrackingUserData(userData);

  fireFbq(
    tracking,
    "AddPaymentInfo",
    {
      content_ids: items.map((i) => i.id),
      contents: items.map((i) => ({
        id: i.id,
        quantity: i.quantity,
        item_price: i.price,
      })),
      num_items: numItems,
      content_type: "product",
      value,
      currency,
    },
    eventId,
    userData
  );

  if (isGtmOrGa4Active(tracking)) {
    pushDataLayer(
      tracking,
      "add_payment_info",
      eventId,
      {
        ecommerce: {
          currency,
          value,
          payment_type: paymentType,
          items: toGa4Items(items),
        },
      },
      true,
      userData
    );
  }

  forwardToServer(tracking, {
    eventKey: "addPaymentInfo",
    metaEventName: "AddPaymentInfo",
    ga4EventName: "add_payment_info",
    eventId,
    currency,
    value,
    paymentType,
    contentType: "product",
    items,
    userData,
  });
}

export function trackPurchase(
  tracking: ITrackingSettings | null | undefined,
  order: {
    id: string;
    invoiceNumber: string;
    total: number;
    shippingCharge?: number;
    tax?: number;
    couponCode?: string;
    items: ClientTrackItem[];
    userData?: ClientUserData | null;
  }
) {
  if (!isEventEnabled(tracking, "purchase") || !order?.id) return;

  const dedupeKey = `tracked_purchase_${order.id}`;
  if (typeof window !== "undefined") {
    try {
      if (
        window.localStorage.getItem(dedupeKey) ||
        window.sessionStorage.getItem(dedupeKey)
      ) {
        return;
      }
      window.localStorage.setItem(dedupeKey, "1");
      window.sessionStorage.setItem(dedupeKey, "1");
    } catch {
      // ignore storage failure
    }
  }

  if (order.userData) setTrackingUserData(order.userData);

  // Must match server-side eventId in POST /api/admin/orders for Meta deduplication
  const eventId = `purchase_${order.id}`;
  const currency = getCurrency();
  const value = Number(order.total) || 0;
  const numItems = order.items.reduce((sum, item) => sum + (Number(item.quantity) || 1), 0);

  fireFbq(
    tracking,
    "Purchase",
    {
      content_ids: order.items.map((i) => i.id),
      contents: order.items.map((i) => ({
        id: i.id,
        quantity: i.quantity,
        item_price: i.price,
      })),
      num_items: numItems,
      content_type: "product",
      value,
      currency,
      order_id: order.invoiceNumber,
    },
    eventId,
    order.userData
  );

  if (isGtmOrGa4Active(tracking)) {
    pushDataLayer(
      tracking,
      "purchase",
      eventId,
      {
        ecommerce: {
          transaction_id: order.invoiceNumber,
          value,
          shipping: Number(order.shippingCharge) || 0,
          tax: Number(order.tax) || 0,
          ...(order.couponCode ? { coupon: order.couponCode } : {}),
          currency,
          items: toGa4Items(order.items),
        },
      },
      true,
      order.userData
    );
  }
}

export function trackCompleteRegistration(
  tracking: ITrackingSettings | null | undefined,
  userId?: string,
  userData?: ClientUserData | null
) {
  if (!isEventEnabled(tracking, "completeRegistration")) return;
  const eventId = userId ? `reg_${userId}` : generateEventId("reg");
  const resolvedUserData = userData
    ? { ...userData, userId: userId || userData.userId }
    : userId
    ? { userId }
    : undefined;

  if (resolvedUserData) setTrackingUserData(resolvedUserData);

  fireFbq(
    tracking,
    "CompleteRegistration",
    {
      status: true,
      content_name: "Customer Registration",
    },
    eventId,
    resolvedUserData
  );

  pushDataLayer(
    tracking,
    "sign_up",
    eventId,
    {
      method: "phone",
    },
    false,
    resolvedUserData
  );
}

export function trackLead(
  tracking: ITrackingSettings | null | undefined,
  leadId?: string,
  item?: { id: string; name: string; price?: number },
  userData?: ClientUserData | null
) {
  if (!isEventEnabled(tracking, "lead")) return;
  const eventId = leadId ? `quote_${leadId}` : generateEventId("lead");
  const currency = getCurrency();
  const value = Number(item?.price) || 0;

  if (userData) setTrackingUserData(userData);

  fireFbq(
    tracking,
    "Lead",
    {
      content_name: item?.name || "Request Quote",
      ...(item?.id ? { content_ids: [item.id] } : {}),
      ...(value > 0 ? { value, currency } : {}),
    },
    eventId,
    userData
  );

  pushDataLayer(
    tracking,
    "generate_lead",
    eventId,
    {
      currency,
      value,
      lead_type: "request_quote",
    },
    false,
    userData
  );
}

export function trackContact(
  tracking: ITrackingSettings | null | undefined,
  contactId?: string,
  subject?: string,
  userData?: ClientUserData | null
) {
  if (!isEventEnabled(tracking, "lead")) return;
  const eventId = contactId ? `contact_${contactId}` : generateEventId("contact");

  if (userData) setTrackingUserData(userData);

  fireFbq(
    tracking,
    "Contact",
    {
      content_name: subject || "Contact Form",
    },
    eventId,
    userData
  );

  pushDataLayer(
    tracking,
    "generate_lead",
    eventId,
    {
      lead_type: "contact",
      subject: subject || "",
    },
    false,
    userData
  );
}
