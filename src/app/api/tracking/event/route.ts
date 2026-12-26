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

// Orders, new accounts and messages are not in it: the server sends those itself when they are saved
const FORWARDED_EVENTS: Partial<Record<TrackingEventKey, string>> = {
  pageView: "PageView",
  viewContent: "ViewContent",
  addToCart: "AddToCart",
  removeFromCart: "RemoveFromCart",
  viewCart: "ViewCart",
  initiateCheckout: "InitiateCheckout",
  addPaymentInfo: "AddPaymentInfo",
  search: "Search",
  lead: "Contact",
};

/**
 * Safari forgets a cookie written by a script after a day or a week, and with it the ad a customer
 * came from. Sent back by the server, the same cookie stays for the 90 days Meta counts with.
 */
function keepMetaCookies(req: NextRequest, response: NextResponse) {
  const labels = (req.headers.get("host") ?? "").split(":")[0].split(".");
  for (const name of ["_fbp", "_fbc"]) {
    const value = req.cookies.get(name)?.value;
    // The number says on which domain the cookie is: example.com = 1, www.example.com = 2
    const level = /^fb\.(\d)\.\d+\../.exec(value ?? "")?.[1];
    if (!value || level === undefined) continue;
    response.cookies.set(name, value, {
      domain: labels.slice(-(Number(level) + 1)).join("."),
      path: "/",
      maxAge: 60 * 60 * 24 * 90,
      sameSite: "lax",
    });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as ClientForwardedEventBody;

    if (
      !body?.eventKey ||
      !body.metaEventName ||
      FORWARDED_EVENTS[body.eventKey] !== body.metaEventName ||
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

    const response = NextResponse.json({ success: true });
    if (body.eventKey === "pageView") keepMetaCookies(req, response);
    return response;
  } catch (error) {
    console.error("Client-to-server tracking error:", error);
    return NextResponse.json({ success: false }, { status: 200 });
  }
}
