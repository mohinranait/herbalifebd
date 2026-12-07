import { NextRequest, NextResponse } from "next/server";
import { getOptionalAuthUser } from "@/lib/authUser";
import {
  trackServerEvent,
  type ServerTrackItem,
  type ServerUserData,
  type TrackingEventKey,
} from "@/lib/server-tracking";

type ClientForwardedEventBody = {
  eventKey: TrackingEventKey;
  metaEventName: string;
  ga4EventName: string;
  eventId: string;
  eventSourceUrl?: string;
  currency?: string;
  value?: number;
  items?: ServerTrackItem[];
  searchString?: string;
  paymentType?: string;
  contentName?: string;
  contentCategory?: string;
  contentType?: string;
  skipMetaCapi?: boolean;
  userData?: ServerUserData | null;
};

const ALLOWED_CLIENT_FORWARDED_EVENTS = new Set<TrackingEventKey>([
  "pageView",
  "viewContent",
  "addToCart",
  "removeFromCart",
  "viewCart",
  "initiateCheckout",
  "addPaymentInfo",
  "search",
  "lead",
]);

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as ClientForwardedEventBody;

    if (
      !body?.eventKey ||
      !ALLOWED_CLIENT_FORWARDED_EVENTS.has(body.eventKey) ||
      !body.metaEventName ||
      !body.ga4EventName ||
      !body.eventId
    ) {
      return NextResponse.json({ success: false, message: "Invalid tracking event" }, { status: 400 });
    }

    const user = await getOptionalAuthUser();

    await trackServerEvent({
      eventKey: body.eventKey,
      metaEventName: body.metaEventName,
      ga4EventName: body.ga4EventName,
      eventId: body.eventId,
      eventSourceUrl: body.eventSourceUrl,
      currency: body.currency,
      value: body.value,
      items: body.items,
      searchString: body.searchString,
      paymentType: body.paymentType,
      contentName: body.contentName,
      contentCategory: body.contentCategory,
      contentType: body.contentType,
      skipMetaCapi: Boolean(body.skipMetaCapi),
      userData:
        body.userData || user
          ? {
              userId: user?.id || body.userData?.userId || null,
              fullName: body.userData?.fullName || null,
              email: body.userData?.email || null,
              phone: body.userData?.phone || user?.phone || null,
              address: body.userData?.address || null,
              city: body.userData?.city || null,
              postalCode: body.userData?.postalCode || null,
              country: body.userData?.country || "bd",
            }
          : undefined,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Client-to-server tracking error:", error);
    return NextResponse.json({ success: false }, { status: 200 });
  }
}
