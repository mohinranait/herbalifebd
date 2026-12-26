import { NextResponse } from "next/server";
import { db } from "@/prisma/db";
import { acc } from "@prisma/orm-mongo/query-builder";
import { MongoFieldFilter } from "@prisma/orm-mongo/query-ast/execution";
import { formatOrderForUI } from "@/lib/order-utils";
import { toCustomerOrder } from "@/lib/private-fields";
import { getOptionalAuthUser, isAdminUser } from "@/lib/authUser";
import { COUPON_LIMIT_MESSAGE, CouponRecord, evaluateCoupon, normalizeCouponCode } from "@/lib/coupon";
import { claimCouponUse, releaseCouponUse } from "@/lib/coupon-usage";
import { InsufficientStockError, deductOrderStock } from "@/lib/order-stock";
import { itemSource } from "@/lib/order-resellers";
import { OrmIncludeBuilder } from "@/lib/orm-types";
import { PHONE_MESSAGE, normalizePhone } from "@/lib/phone";
import { computeEffectivePrice } from "@/lib/pricing";
import { offerDiscount, registerOffer } from "@/lib/register-offer";
import { canUseRegisterOffer, claimRegisterOffer } from "@/lib/register-offer-use";
import { clientIp, takeAttempt, tooManyAttempts } from "@/lib/rate-limit";
import { TRANSACTION_ID_MESSAGE, isTransactionId, normalizeTransactionId } from "@/lib/transaction-id";
import { trackServerEvent } from "@/lib/server-tracking";
import {
  ICurrentItemPrice,
  IOrderSummary,
  IOutOfStockResponse,
  IPriceChangedResponse,
} from "@/redux/service/orders/type";

/* -------------------------------------------------------------------------- */
/*                                    TYPES                                   */
/* -------------------------------------------------------------------------- */

type ProductRecord = {
  id: string;
  name: string;
  slug: string;
  price?: number | null;
  discountPrice?: number | null;
  discountParcent?: number | null;
  costPrice?: number | null;
  reseller?: { id: string; name: string } | null;
  resellerCode?: string | null;
  stock?: number | null;
  trackStock?: boolean | null;
  isFreeShipping?: boolean | null;
  productType?: string | null;
  thumbnail?: string | null;
  gallery?: string[] | null;
  isDelete?: boolean | null;
  status?: boolean | null;
};

type ProductVariationRecord = {
  id: string;
  productId: string;
  name?: string | null;
  price?: number | null;
  offerPriceFixed?: number | null;
  offerPriceParcent?: number | null;
  costPrice?: number | null;
  stock?: number | null;
  sku?: string | null;
  images?: string[] | null;
};

type PreparedItem = {
  product: ProductRecord;
  variation: ProductVariationRecord | null;
  quantity: number;
  row: Record<string, unknown>;
};

type CreateOrderItemInput = {
  id?: string;
  productId?: string;
  variationId?: string | null;
  productName?: string;
  productImage?: string | null;
  sku?: string;
  quantity: number;
  selectedVariants?: Record<string, string>;
  categoryName?: string;
  brandName?: string;
};

type CreateOrderRequestBody = {
  items?: CreateOrderItemInput[];
  shippingAddress?: {
    fullName?: string;
    phone?: string;
    address?: string;
    postalCode?: string;
  };
  payment?: {
    method?: "COD" | "BKASH" | "NAGAD";
    status?: "PENDING" | "PAID" | "FAILED" | "REFUNDED";
    transactionId?: string;
  };
  pricing?: {
    shippingCharge?: number;
  };
  customerNote?: string;
  userId?: string | null;
  trackingCity?: string | null;
  eventSourceUrl?: string | null;
  coupon?: {
    code?: string;
    discountAmount?: number;
  };
  /** The total the customer saw when they confirmed the order */
  expectedTotal?: number;
  /** The discount for customers with an account that was part of that total */
  memberDiscount?: number;
};

/** The order would cost more than the customer was shown (prices kept in the cart are old). */
class PriceChangedError extends Error {
  constructor(
    readonly items: ICurrentItemPrice[],
    readonly couponDiscount?: number,
    readonly memberDiscount?: number,
    reason = "পণ্যের দাম, ছাড় বা ডেলিভারি চার্জ পরিবর্তন হয়েছে।"
  ) {
    super(`${reason} নতুন মোট দেখে আবার অর্ডার কনফার্ম করুন।`);
  }
}

const OFFER_USED_MESSAGE = "রেজিস্ট্রেশনের ছাড়টি এই অ্যাকাউন্ট বা মোবাইল নম্বরে আগেই নেওয়া হয়েছে।";

const currentPrices = (prepared: PreparedItem[]): ICurrentItemPrice[] =>
  prepared.map(({ product, variation, row }) => ({
    productId: String(product.id),
    variationId: variation ? String(variation.id) : null,
    price: Number(row.price),
    salePrice: Number(row.salePrice),
    freeShipping: Boolean(product.isFreeShipping),
    maxStock: (variation ? variation.stock : product.stock) ?? 0,
    trackStock: product.trackStock !== false,
  }));

/** The longest text a customer can send with an order. */
const TEXT_LIMITS = { fullName: 100, address: 500, postalCode: 20, customerNote: 1000 };

/**
 * An order holds stock, so nobody may send them without end. Wide per address, because many
 * customers of one mobile operator share one.
 */
const orderLimits = (phone: string, ip: string) => [
  { key: `order-phone:${phone}`, max: 3, minutes: 10 },
  { key: `order-phone:${phone}`, max: 10, minutes: 24 * 60 },
  { key: `order-ip:${ip}`, max: 10, minutes: 10 },
  { key: `order-ip:${ip}`, max: 80, minutes: 24 * 60 },
];

type MobilePayment = "bKash" | "nagad";

/**
 * The transaction ID to save. The shop has no connection to bKash or Nagad, so whether the
 * money came in is for the admin to look up; here only an ID that cannot be right is refused.
 */
async function checkedTransactionId(
  method: string,
  transactionId: string | undefined,
  enabled: Partial<Record<MobilePayment, { enabled?: boolean } | null>> | null | undefined
): Promise<string> {
  if (method === "COD") return "";
  if (method !== "BKASH" && method !== "NAGAD") throw new Error("Unknown payment method");
  if (!enabled?.[method === "BKASH" ? "bKash" : "nagad"]?.enabled) {
    throw new Error("এই পেমেন্ট মেথডটি এখন চালু নেই। অন্য একটি বেছে নিন।");
  }
  if (!isTransactionId(transactionId)) throw new Error(TRANSACTION_ID_MESSAGE);

  const id = normalizeTransactionId(transactionId);
  const usedBefore = await db.orm.public.Order.where({ transactionId: id })
    .where((o: QueryFieldAccessor) => o.orderStatus.ne("CANCELLED"))
    .first();
  if (usedBefore) throw new Error("এই Transaction ID দিয়ে আগেই একটি অর্ডার করা হয়েছে। আপনার নতুন পেমেন্টের ID দিন।");
  return id;
}

type ShippingZone = { fee: number | string };

type ShippingConfig = {
  defaultShippingFee?: number | string;
  freeShippingThreshold?: number | string;
  shippingZones?: ShippingZone[];
};

type QueryFieldAccessor = {
  $or: (...exprs: unknown[]) => unknown;
  $and: (...exprs: unknown[]) => unknown;
} & Record<
  string,
  {
    ne: (val: unknown) => unknown;
    neq: (val: unknown) => unknown;
    eq: (val: unknown) => unknown;
    gte: (val: unknown) => unknown;
    lte: (val: unknown) => unknown;
    ilike: (val: string) => unknown;
    like: (val: string) => unknown;
    contains: (val: string) => unknown;
    desc: () => unknown;
    asc: () => unknown;
  }
>;

/* -------------------------------------------------------------------------- */
/*                              CREATE ORDER API                              */
/* -------------------------------------------------------------------------- */

export async function POST(req: Request) {
  // Takes this order back from the count of orders, when it is not placed after all
  let uncount = () => {};
  try {
    const body: CreateOrderRequestBody = await req.json();

    const { items, shippingAddress, payment, customerNote, pricing } = body;

    /* ---------------------------------------------------------------------- */
    /*                               VALIDATION                               */
    /* ---------------------------------------------------------------------- */

    if (!items || !Array.isArray(items) || items.length === 0) {
      throw new Error("Order items are required");
    }

    if (!shippingAddress?.fullName || !shippingAddress?.phone || !shippingAddress?.address) {
      throw new Error("Shipping name, phone and address are required");
    }

    const requester = await getOptionalAuthUser();
    const isAdmin = isAdminUser(requester);

    // An admin may write down whatever number the customer gave on the phone
    const phone = normalizePhone(shippingAddress.phone) ?? (isAdmin ? String(shippingAddress.phone).trim() : null);
    if (!phone) throw new Error(PHONE_MESSAGE);

    const texts = { ...shippingAddress, customerNote };
    for (const [field, max] of Object.entries(TEXT_LIMITS)) {
      const text = texts[field as keyof typeof TEXT_LIMITS];
      if (text && (typeof text !== "string" || text.length > max)) {
        throw new Error(`${field}: at most ${max} characters`);
      }
    }

    if (!isAdmin) {
      const attempt = takeAttempt(orderLimits(phone, clientIp(req)));
      if (attempt.retryMinutes) {
        return tooManyAttempts(attempt.retryMinutes, "অল্প সময়ে অনেকগুলো অর্ডার করা হয়েছে।");
      }
      uncount = attempt.undo;
    }

    const paymentMethod = payment?.method || "COD";
    const setting = await db.orm.public.AppSetting.first();
    const transactionId = isAdmin
      ? normalizeTransactionId(payment?.transactionId)
      : await checkedTransactionId(paymentMethod, payment?.transactionId, setting?.paymentMethods);

    /* ---------------------------------------------------------------------- */
    /*                     STEP 1: CHECK EVERY ITEM FIRST                     */
    /* ---------------------------------------------------------------------- */

    const prepared: PreparedItem[] = [];
    const requestedByStockKey = new Map<string, number>();
    let subtotal = 0;
    let totalQuantity = 0;
    let needsShipping = false;

    for (const cartItem of items) {
      const quantity = Math.floor(Number(cartItem.quantity));
      if (!Number.isFinite(quantity) || quantity < 1) {
        throw new Error(`Invalid quantity for ${cartItem.productName || "an item"}`);
      }

      const product = (await db.orm.public.Product
        .where({ id: cartItem.productId || cartItem.id })
        .include("reseller", (r: OrmIncludeBuilder) => r.select("id", "name"))
        .first()) as ProductRecord | null;

      if (!product || product.isDelete || product.status === false) {
        throw new Error(`Product is not available: ${cartItem.productName || "unknown"}`);
      }

      let variation: ProductVariationRecord | null = null;
      let unitPrice: number;
      let unitDiscount: number;
      let unitCost: number | null = product.costPrice ?? null;
      let available: number;

      if (product.productType === "variant") {
        if (!cartItem.variationId) {
          throw new Error(`Variation ID is required for ${product.name}`);
        }

        variation = (await db.orm.public.ProductVariation.first({
          id: cartItem.variationId,
        })) as ProductVariationRecord | null;

        if (!variation || String(variation.productId) !== String(product.id)) {
          throw new Error(`Variation not found for ${product.name}`);
        }

        const computed = computeEffectivePrice(
          variation.price,
          variation.offerPriceFixed,
          variation.offerPriceParcent
        );
        unitPrice = computed.originalPrice;
        unitDiscount = computed.discountAmount;
        available = variation.stock || 0;
        if (variation.costPrice !== null && variation.costPrice !== undefined) {
          unitCost = variation.costPrice;
        }
      } else {
        const computed = computeEffectivePrice(
          product.price,
          product.discountPrice,
          product.discountParcent
        );
        unitPrice = computed.originalPrice;
        unitDiscount = computed.discountAmount;
        available = product.stock || 0;
      }

      const salePrice = Math.max(0, unitPrice - unitDiscount);
      if (salePrice <= 0) {
        throw new Error(`${product.name} has no price set and cannot be ordered`);
      }

      const stockKey = variation ? `v:${variation.id}` : `p:${product.id}`;
      const requestedSoFar = (requestedByStockKey.get(stockKey) || 0) + quantity;
      if (product.trackStock !== false && available < requestedSoFar) {
        const label = variation ? `${product.name} (${variation.name || "Variant"})` : product.name;
        throw new InsufficientStockError(
          { productId: String(product.id), variationId: variation ? String(variation.id) : null, label },
          available,
          requestedSoFar
        );
      }
      requestedByStockKey.set(stockKey, requestedSoFar);

      if (!product.isFreeShipping) needsShipping = true;

      const itemSubtotal = salePrice * quantity;
      subtotal += itemSubtotal;
      totalQuantity += quantity;

      prepared.push({
        product,
        variation,
        quantity,
        row: {
          productId: product.id,
          variationId: variation?.id || null,
          productName: product.name,
          productImage:
            variation?.images?.[0] || product.thumbnail || product.gallery?.[0] || cartItem.productImage || null,
          productSlug: product.slug,
          sku: variation?.sku || cartItem.sku || "",
          quantity,
          price: unitPrice,
          salePrice,
          costPrice: unitCost,
          subtotal: itemSubtotal,
          selectedVariants: cartItem.selectedVariants || null,
          categoryName: cartItem.categoryName || "",
          brandName: cartItem.brandName || "",
          source: itemSource(product),
        },
      });
    }

    /* ---------------------------------------------------------------------- */
    /*                                PRICING                                 */
    /* ---------------------------------------------------------------------- */

    let shippingCharge = 0;
    if (needsShipping) {
      const shipping = (setting?.shipping as ShippingConfig | undefined) || {};
      const freeThreshold = Number(shipping.freeShippingThreshold) || 0;

      if (freeThreshold > 0 && subtotal >= freeThreshold) {
        shippingCharge = 0;
      } else {
        const zoneFees: number[] = Array.isArray(shipping.shippingZones)
          ? shipping.shippingZones
              .map((zone: ShippingZone) => Number(zone.fee))
              .filter((fee: number) => Number.isFinite(fee))
          : [];
        const requestedFee = Number(pricing?.shippingCharge);

        if (zoneFees.length === 0) {
          shippingCharge = Number(shipping.defaultShippingFee) || 0;
        } else if (zoneFees.includes(requestedFee)) {
          shippingCharge = requestedFee;
        } else if (isAdmin && Number.isFinite(requestedFee) && requestedFee >= 0) {
          shippingCharge = requestedFee;
        } else if (typeof body.expectedTotal === "number") {
          // The customer saw a delivery charge that is no longer offered
          throw new PriceChangedError(currentPrices(prepared));
        } else {
          throw new Error("Please select a delivery area");
        }
      }
    }

    const requestedCode = normalizeCouponCode(body.coupon?.code || "");
    const requestedDiscount = Number(body.coupon?.discountAmount) || 0;
    let couponDiscount = 0;
    let couponCode = "";
    let appliedCoupon: CouponRecord | null = null;

    if (requestedCode) {
      const couponDoc = (await db.orm.public.Coupon.where({
        code: requestedCode,
      }).first()) as CouponRecord | null;

      if (couponDoc) {
        const evalResult = evaluateCoupon(couponDoc, subtotal);
        if (!evalResult.valid) {
          throw new Error(evalResult.error);
        }
        couponDiscount = evalResult.discountAmount;
        couponCode = evalResult.code;
        appliedCoupon = couponDoc;
      } else if (isAdmin) {
        couponCode = requestedCode;
        couponDiscount = Math.min(Math.max(requestedDiscount, 0), subtotal);
      } else {
        throw new Error("Invalid coupon code");
      }
    } else if (isAdmin && requestedDiscount > 0) {
      couponDiscount = Math.min(requestedDiscount, subtotal);
    }

    // The offer for customers with an account, on what is left after a coupon
    const offer = isAdmin ? null : registerOffer(setting);
    const memberDiscount =
      offer && requester && (await canUseRegisterOffer(offer, requester.id, phone))
        ? offerDiscount(offer, subtotal - couponDiscount)
        : 0;

    const total = Math.max(0, subtotal - couponDiscount - memberDiscount + shippingCharge);

    // Never charge more than the customer agreed to
    const { expectedTotal } = body;
    if (typeof expectedTotal === "number" && total - expectedTotal > 0.01) {
      const offerUsed = Number(body.memberDiscount) > 0 && memberDiscount === 0;
      throw new PriceChangedError(
        currentPrices(prepared),
        couponDiscount,
        memberDiscount,
        offerUsed ? OFFER_USED_MESSAGE : undefined
      );
    }

    let invoiceNumber = "";
    for (let attempt = 0; attempt < 5; attempt++) {
      const stamp = Date.now().toString(36).toUpperCase();
      const random = Math.random().toString(36).slice(2, 5).toUpperCase();
      invoiceNumber = `INV-${stamp}${random}`;
      const taken = await db.orm.public.Order.where({ invoiceNumber }).first();
      if (!taken) break;
    }
    const trackingNumber = `TR-${Math.random().toString(36).slice(2, 12).toUpperCase()}`;

    /* ---------------------------------------------------------------------- */
    /*                  STEP 2: REDUCE STOCK, THEN CREATE ORDER               */
    /* ---------------------------------------------------------------------- */

    // Throws when another order took the last piece since step 1
    const releaseStock = await deductOrderStock(
      prepared.map(({ product, variation, quantity }) => ({
        productId: product.id,
        variationId: variation?.id,
        quantity,
      }))
    );

    let createdOrder: { id: string } | null = null;
    let couponClaimed = false;
    let releaseOffer: (() => Promise<void>) | null = null;
    try {
      if (appliedCoupon) {
        couponClaimed = await claimCouponUse(appliedCoupon);
        if (!couponClaimed) throw new Error(COUPON_LIMIT_MESSAGE);
      }
      if (offer?.firstOrderOnly && memberDiscount > 0 && requester && phone) {
        releaseOffer = await claimRegisterOffer(offer, requester.id, phone);
        // Another order of this customer was faster
        if (!releaseOffer) throw new PriceChangedError(currentPrices(prepared), couponDiscount, 0, OFFER_USED_MESSAGE);
      }

      createdOrder = (await db.orm.public.Order.create({
        invoiceNumber,
        trackingNumber,
        userId: isAdmin ? body.userId || null : requester?.id || null,
        totalItems: prepared.length,
        totalQuantity,
        subtotal,
        discount: couponDiscount + memberDiscount,
        shippingCharge,
        tax: 0,
        total,
        couponCode,
        couponDiscount,
        memberDiscount,
        fullName: shippingAddress.fullName,
        phone,
        address: shippingAddress.address,
        postalCode: shippingAddress.postalCode || "",
        paymentMethod,
        paymentStatus: isAdmin ? payment?.status || "PENDING" : "PENDING",
        transactionId,
        customerNote: customerNote || "",
        orderStatus: "PENDING",
        isDeleted: false,
      })) as { id: string };

      for (const { row } of prepared) {
        await db.orm.public.OrderItem.create({
          ...row,
          orderId: createdOrder.id,
        });
      }
    } catch (orderCreationError) {
      // Leave nothing half-made behind. The steps are independent: one failing must not stop the others.
      const orderId = createdOrder?.id;
      const couponId = couponClaimed ? appliedCoupon?.id : undefined;
      await Promise.allSettled([
        releaseStock(),
        couponId ? releaseCouponUse(couponId) : null,
        orderId ? db.orm.public.OrderItem.where({ orderId }).deleteAndCount() : null,
        orderId ? db.orm.public.Order.where({ id: orderId }).delete() : null,
      ]);
      throw orderCreationError;
    } finally {
      await releaseOffer?.();
    }

    if (!createdOrder) {
      throw new Error("Failed to create order");
    }

    const fullOrder = await db.orm.public.Order
      .where({ id: createdOrder.id })
      .include("items", (i: { all: () => unknown }) => i.all())
      .include("user", (u: { select: (...args: string[]) => unknown }) => u.select("id", "name", "phone"))
      .first();

    // Server-side Purchase tracking (Meta CAPI + GA4 MP) with shared event_id for deduplication
    await trackServerEvent({
      eventKey: "purchase",
      metaEventName: "Purchase",
      ga4EventName: "purchase",
      eventId: `purchase_${createdOrder.id}`,
      eventSourceUrl: body.eventSourceUrl || undefined,
      // Only the checkout of the shop sends its address. An order written in the admin panel came by
      // phone or in a message, and must not be counted for the browser of the admin
      actionSource: isAdmin && !body.eventSourceUrl ? "other" : "website",
      value: total,
      shipping: shippingCharge,
      tax: 0,
      coupon: couponCode || undefined,
      transactionId: invoiceNumber,
      paymentType: paymentMethod,
      contentType: "product",
      userData: {
        userId: isAdmin ? body.userId || null : requester?.id || null,
        fullName: shippingAddress.fullName,
        phone,
        address: shippingAddress.address,
        city: body.trackingCity || undefined,
        postalCode: shippingAddress.postalCode || undefined,
      },
      items: prepared.map((p) => ({
        id: p.product.id,
        name: p.product.name,
        quantity: p.quantity,
        price: Number(p.row.salePrice) || 0,
        category: String(p.row.categoryName || ""),
        brand: String(p.row.brandName || ""),
      })),
    });

    return NextResponse.json(
      {
        success: true,
        message: "Order created successfully",
        data: isAdmin ? formatOrderForUI(fullOrder) : toCustomerOrder(formatOrderForUI(fullOrder)),
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    uncount();

    if (error instanceof PriceChangedError) {
      const answer: IPriceChangedResponse = {
        success: false,
        code: "PRICE_CHANGED",
        message: error.message,
        items: error.items,
        couponDiscount: error.couponDiscount,
        memberDiscount: error.memberDiscount,
      };
      return NextResponse.json(answer, { status: 409 });
    }

    if (error instanceof InsufficientStockError) {
      const { item, available } = error;
      const answer: IOutOfStockResponse = {
        success: false,
        code: "OUT_OF_STOCK",
        message:
          available > 0
            ? `"${item.label}" এখন মাত্র ${available.toLocaleString("bn-BD")} টি আছে। পরিমাণ কমিয়ে আবার অর্ডার করুন।`
            : `"${item.label}" এর স্টক শেষ। এটি বাদ দিয়ে আবার অর্ডার করুন।`,
        productId: item.productId,
        variationId: item.variationId,
        available,
      };
      return NextResponse.json(answer, { status: 409 });
    }

    const err = error instanceof Error ? error : new Error(String(error));
    console.error("Order creation error:", err);
    return NextResponse.json(
      {
        success: false,
        message: err.message || "Failed to create order",
      },
      { status: 400 }
    );
  }
}

/* -------------------------------------------------------------------------- */
/*                                GET ORDERS API                              */
/* -------------------------------------------------------------------------- */

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);

    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "15");
    const userId = searchParams.get("userId");
    const status = searchParams.get("status");
    const method = searchParams.get("method");
    const paymentStatus = searchParams.get("paymentStatus");
    const isDelete = searchParams.get("isDelete");
    const search = searchParams.get("search")?.trim();
    const date = searchParams.get("date")?.trim();

    const skip = (page - 1) * limit;

    let query = db.orm.public.Order;
    if (isDelete === "true") {
      query = query.where({ isDeleted: true });
    } else {
      query = query.where((o: QueryFieldAccessor) => o.isDeleted.ne(true));
    }

    if (userId) query = query.where({ userId });
    if (status && status !== "all") query = query.where({ orderStatus: status });
    if (method && method !== "all") query = query.where({ paymentMethod: method });
    if (paymentStatus && paymentStatus !== "all") query = query.where({ paymentStatus });

    if (search) {
      const cleanSearch = search.replace(/^#/, "").trim();
      query = query.where((o: QueryFieldAccessor) =>
        o.$or(
          o.invoiceNumber.contains(cleanSearch),
          o.fullName.contains(cleanSearch),
          o.phone.contains(cleanSearch),
          o.trackingNumber.contains(cleanSearch)
        )
      );
    }

    if (date) {
      const start = new Date(`${date}T00:00:00.000+06:00`);
      const end = new Date(`${date}T23:59:59.999+06:00`);
      if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime())) {
        query = query
          .where((o: QueryFieldAccessor) => o.createdAt.gte(start))
          .where((o: QueryFieldAccessor) => o.createdAt.lte(end));
      }
    }

    const summaryPlan = db.query
      .from("orders")
      .match(MongoFieldFilter.neq("isDeleted", true))
      .group((o) => ({
        _id: o.orderStatus,
        count: acc.count(),
        revenue: acc.sum(o.total),
      }))
      .build();

    const runtime = await db.runtime();
    const [totalOrders, orders, summaryRows] = await Promise.all([
      query.count(),
      query
        .include("items", (i: { all: () => unknown }) => i.all())
        .include("user", (u: { select: (...args: string[]) => unknown }) => u.select("id", "name", "phone"))
        .orderBy((o: QueryFieldAccessor) => o.createdAt.desc())
        .offset(skip)
        .limit(limit)
        .all(),
      Promise.resolve(runtime.query(summaryPlan)).catch(() => []),
    ]);

    // Compute status summary and metrics from aggregated rows
    let summary: IOrderSummary | undefined = undefined;
    try {
      const summaryData: IOrderSummary = {
        all: 0,
        pending: 0,
        confirmed: 0,
        processing: 0,
        shipped: 0,
        delivered: 0,
        cancelled: 0,
        returned: 0,
        totalRevenue: 0,
      };

      for (const row of summaryRows as Array<{ _id?: string | null; count?: number; revenue?: number }>) {
        const cnt = Number(row.count) || 0;
        summaryData.all += cnt;
        const s = String(row._id || "").toLowerCase() as keyof IOrderSummary;
        if (s in summaryData && typeof summaryData[s] === "number" && s !== "all" && s !== "totalRevenue") {
          (summaryData[s] as number) += cnt;
        }
        if (String(row._id || "").toUpperCase() === "DELIVERED") {
          summaryData.totalRevenue += Number(row.revenue) || 0;
        }
      }

      summary = summaryData;
    } catch (summaryErr) {
      console.error("Failed to compute order summary stats:", summaryErr);
    }

    return NextResponse.json({
      success: true,
      data: orders.map(formatOrderForUI),
      meta: {
        total: totalOrders,
        page,
        limit,
        totalPages: Math.ceil(totalOrders / limit) || 1,
        summary,
      },
    });
  } catch (error: unknown) {
    const err = error instanceof Error ? error : new Error(String(error));
    return NextResponse.json(
      {
        success: false,
        message: err.message || "Failed to fetch orders",
      },
      { status: 500 }
    );
  }
}
