import { createHash, createHmac } from "node:crypto";
import { BASE_URL } from "./envSecret";

/**
 * Login with Google and Facebook, spoken directly with the two of them (OAuth 2.0
 * authorization code flow). The keys come from src/lib/social-login-keys.ts.
 */

export const SOCIAL_PROVIDERS = ["google", "facebook"] as const;
export type SocialProvider = (typeof SOCIAL_PROVIDERS)[number];

export type SocialProfile = { id: string; name: string; email?: string };

export type SocialKeys = { id: string; secret: string };

/** The field of the user that holds the person's id at the provider */
export const SOCIAL_ID_FIELD = { google: "googleId", facebook: "facebookId" } as const;

const FACEBOOK_API = "v26.0";

const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const FACEBOOK_TOKEN_URL = `https://graph.facebook.com/${FACEBOOK_API}/oauth/access_token`;

/** The address of the shop that the visitor comes back to */
export const LOGIN_BASE = BASE_URL || "http://localhost:3000";

/** Has to be entered at the provider exactly like this */
export const callbackUrl = (provider: SocialProvider) => `${LOGIN_BASE}/api/auth/social/${provider}/callback`;

export const isSocialProvider = (value: string): value is SocialProvider =>
  (SOCIAL_PROVIDERS as readonly string[]).includes(value);

/** The page of the provider that asks the visitor. `verifier` is shown to Google only later, with the code. */
export function consentUrl(provider: SocialProvider, { id }: SocialKeys, state: string, verifier: string): string {
  const common = { client_id: id, redirect_uri: callbackUrl(provider), response_type: "code", state };

  if (provider === "google") {
    return `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
      ...common,
      scope: "openid email profile",
      code_challenge: createHash("sha256").update(verifier).digest("base64url"),
      code_challenge_method: "S256",
      prompt: "select_account",
    })}`;
  }
  return `https://www.facebook.com/${FACEBOOK_API}/dialog/oauth?${new URLSearchParams({
    ...common,
    scope: "public_profile,email",
  })}`;
}

async function answerOf(request: Promise<Response>, what: string): Promise<Record<string, unknown>> {
  const response = await request;
  const data = (await response.json().catch(() => null)) as Record<string, unknown> | null;
  // The answer may say why, but it is not logged whole: a token could be in it
  if (!response.ok || !data) {
    const error = data?.error as { message?: string } | string | undefined;
    throw new Error(`${what}: ${response.status} ${typeof error === "string" ? error : (error?.message ?? "")}`);
  }
  return data;
}

/** Trades the code that the visitor came back with for who they are. */
export async function socialProfile(
  provider: SocialProvider,
  { id, secret }: SocialKeys,
  code: string,
  verifier: string
): Promise<SocialProfile> {
  const timeout = { signal: AbortSignal.timeout(10_000), cache: "no-store" } as const;
  const form = { client_id: id, client_secret: secret, redirect_uri: callbackUrl(provider), code };

  if (provider === "google") {
    const token = await answerOf(
      fetch(GOOGLE_TOKEN_URL, {
        method: "POST",
        body: new URLSearchParams({ ...form, grant_type: "authorization_code", code_verifier: verifier }),
        ...timeout,
      }),
      "Google token"
    );
    const person = await answerOf(
      fetch("https://openidconnect.googleapis.com/v1/userinfo", {
        headers: { Authorization: `Bearer ${token.access_token}` },
        ...timeout,
      }),
      "Google profile"
    );
    return toProfile(person.sub, person.name, person.email_verified ? person.email : undefined);
  }

  const token = await answerOf(
    fetch(FACEBOOK_TOKEN_URL, {
      method: "POST",
      body: new URLSearchParams(form),
      ...timeout,
    }),
    "Facebook token"
  );
  const accessToken = String(token.access_token);
  const person = await answerOf(
    fetch(
      `https://graph.facebook.com/${FACEBOOK_API}/me?${new URLSearchParams({
        fields: "id,name,email",
        // Proves to Facebook that the token is used by this app
        appsecret_proof: createHmac("sha256", secret).update(accessToken).digest("hex"),
      })}`,
      { headers: { Authorization: `Bearer ${accessToken}` }, ...timeout }
    ),
    "Facebook profile"
  );
  return toProfile(person.id, person.name, person.email);
}

function toProfile(id: unknown, name: unknown, email: unknown): SocialProfile {
  if (!id) throw new Error("The provider did not say who the visitor is");
  const mail = typeof email === "string" && email ? email.toLowerCase() : undefined;
  const shown = typeof name === "string" ? name.trim().slice(0, 60) : "";
  return { id: String(id), name: shown || mail?.split("@")[0] || "Customer", email: mail };
}

/**
 * Asks the provider whether it knows this id with this secret, without a visitor. `accepted` is
 * null when it did not say. Google only answers about a code, so it gets one that cannot be
 * right: it complains about the code when the keys are good, and about the client when not.
 */
export async function checkKeys(
  provider: SocialProvider,
  { id, secret }: SocialKeys
): Promise<{ accepted: boolean | null; reason?: string }> {
  const google = provider === "google";
  try {
    const response = await fetch(google ? GOOGLE_TOKEN_URL : FACEBOOK_TOKEN_URL, {
      method: "POST",
      body: new URLSearchParams({
        client_id: id,
        client_secret: secret,
        ...(google
          ? { grant_type: "authorization_code", code: "key-check", redirect_uri: callbackUrl(provider) }
          : { grant_type: "client_credentials" }),
      }),
      signal: AbortSignal.timeout(8_000),
      cache: "no-store",
    });
    if (response.ok) return { accepted: true };
    const data = await response.json();

    if (google) {
      if (["invalid_grant", "redirect_uri_mismatch"].includes(data.error)) return { accepted: true };
      const refused = ["invalid_client", "unauthorized_client", "deleted_client", "disabled_client"].includes(data.error);
      return { accepted: refused ? false : null, reason: data.error_description };
    }
    // 1: wrong secret, 101: no such app. Others are about too many requests and the like
    return { accepted: [1, 101].includes(data.error?.code) ? false : null, reason: data.error?.message };
  } catch {
    return { accepted: null };
  }
}

/** Where to go after the login: a page of this shop, whatever the address says. */
export function safeNext(next: string | null | undefined, baseUrl: string): string {
  try {
    const url = new URL(next || "/dashboard", baseUrl);
    if (url.origin !== new URL(baseUrl).origin || url.pathname.startsWith("/api/")) return "/dashboard";
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return "/dashboard";
  }
}
