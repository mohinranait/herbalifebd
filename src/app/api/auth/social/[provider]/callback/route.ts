import { NextRequest, NextResponse } from "next/server";
import { startSession } from "@/lib/login-session";
import { isDuplicateError } from "@/lib/orm-types";
import { trackServerEvent } from "@/lib/server-tracking";
import {
  LOGIN_BASE as base,
  SOCIAL_ID_FIELD,
  SocialProfile,
  SocialProvider,
  isSocialProvider,
  safeNext,
  socialProfile,
} from "@/lib/social-login";
import { socialKeys } from "@/lib/social-login-keys";
import { db } from "@/prisma/db";

type Account = { id: string; name: string; phone?: string | null; role?: string | null; status?: string | null };

type Started = { provider?: string; state?: string; verifier?: string; next?: string };

function startedLogin(request: NextRequest): Started {
  try {
    return JSON.parse(request.cookies.get("social_login")?.value ?? "{}") as Started;
  } catch {
    return {};
  }
}

/**
 * The account of this person, made on their first login. An account with the same email is not
 * taken: the email of an account is not checked by the shop, so it proves nothing.
 */
async function accountOf(
  provider: SocialProvider,
  profile: SocialProfile
): Promise<{ account: Account; isNew?: boolean }> {
  const field = SOCIAL_ID_FIELD[provider];
  const find = () => db.orm.public.User.where({ [field]: profile.id }).first() as Promise<Account | null>;

  const known = await find();
  if (known) return { account: known };

  try {
    const created = (await db.orm.public.User.create({
      name: profile.name,
      ...(profile.email ? { email: profile.email } : {}),
      [field]: profile.id,
      role: "User",
      status: "Active",
    })) as Account;

    await trackServerEvent({
      eventKey: "completeRegistration",
      metaEventName: "CompleteRegistration",
      ga4EventName: "sign_up",
      eventId: `reg_${created.id}`,
      eventSourceUrl: base,
      contentName: "Customer Registration",
      userData: { userId: created.id, fullName: created.name },
    });
    return { account: created, isNew: true };
  } catch (error) {
    // The same person twice at the same moment: the other request made the account
    const made = isDuplicateError(error) ? await find() : null;
    if (made) return { account: made };
    throw error;
  }
}

/** The visitor comes back from Google or Facebook. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const query = request.nextUrl.searchParams;
  const started = startedLogin(request);
  const next = safeNext(started.next, base);

  const answer = (path: string) => {
    const response = NextResponse.redirect(new URL(path, base));
    response.cookies.set("social_login", "", { path: "/api/auth/social", maxAge: 0 });
    return response;
  };
  const failed = (social: string) => answer(`/user-auth?${new URLSearchParams({ social, next })}`);

  const code = query.get("code");
  const isTheirs = Boolean(started.state) && started.state === query.get("state") && started.provider === provider;
  if (!isSocialProvider(provider) || !isTheirs) return failed("expired");
  // "Cancel" on the page of Google or Facebook: back to where they were
  if (query.get("error")) return next.startsWith("/dashboard") ? answer("/user-auth") : answer(next);
  if (!code) return failed("expired");

  try {
    const keys = await socialKeys(provider);
    if (!keys) return failed("off"); // switched off in the meantime

    const profile = await socialProfile(provider, keys, code, started.verifier ?? "");
    const { account, isNew } = await accountOf(provider, profile);
    if (account.status === "Banned") return failed("banned");

    const response = answer(next === "/dashboard" && account.role === "Admin" ? "/admin" : next);
    startSession(response, account);
    // Read by TrackingScripts, for the event of the Pixel that belongs to the one sent above
    if (isNew) response.cookies.set("new_account", account.id, { path: "/", maxAge: 600, sameSite: "lax" });
    return response;
  } catch (error) {
    console.error(`Login with ${provider} failed:`, error instanceof Error ? error.message : error);
    return failed("failed");
  }
}
