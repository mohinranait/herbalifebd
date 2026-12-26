import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { LOGIN_BASE as base, consentUrl, isSocialProvider, safeNext } from "@/lib/social-login";
import { socialKeys } from "@/lib/social-login-keys";

/** Sends the visitor to Google or Facebook. They come back to ./callback. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const next = safeNext(request.nextUrl.searchParams.get("next"), base);

  const keys = isSocialProvider(provider) ? await socialKeys(provider) : null;
  if (!isSocialProvider(provider) || !keys) {
    return NextResponse.redirect(new URL(`/user-auth?${new URLSearchParams({ social: "off", next })}`, base));
  }

  // Opened on another address of the shop (www. or not): they come back to the main one, and the
  // cookie below has to be there. Once only: a proxy may hide the address the visitor sees.
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (host && host !== new URL(base).host && !request.nextUrl.searchParams.has("moved")) {
    return NextResponse.redirect(new URL(`/api/auth/social/${provider}?${new URLSearchParams({ next, moved: "1" })}`, base));
  }

  const state = randomBytes(24).toString("base64url");
  const verifier = randomBytes(32).toString("base64url");

  const response = NextResponse.redirect(consentUrl(provider, keys, state, verifier));
  // Only the browser that started the login can finish it
  response.cookies.set("social_login", JSON.stringify({ provider, state, verifier, next }), {
    httpOnly: true,
    secure: base.startsWith("https:"),
    sameSite: "lax",
    maxAge: 10 * 60,
    path: "/api/auth/social",
  });
  return response;
}
