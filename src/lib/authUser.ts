import { cookies } from "next/headers";
import jwt from "jsonwebtoken";
import { db } from "@/prisma/db";
import { Account, cachedAccount } from "./account-cache";
import { JWT_SECRET } from "./envSecret";

export type AuthUser = { id: string; phone: string; role?: string };

/** The visitor is not logged in, or may not be any more. Any other error is a real failure. */
export class UnauthorizedError extends Error {}

const readAccount = async (id: string) =>
  (await db.orm.public.User.where({ id }).select("role", "status").first()) as Account | null;

/**
 * The user a login token belongs to, or null when the token is not valid. The token is good for
 * a day, so the account itself is asked too: a banned or deleted user is out at once, and
 * someone who is no longer an admin is not one here either.
 */
export async function userOfToken(token: string | undefined): Promise<AuthUser | null> {
  if (!token) return null;

  let decoded: string | jwt.JwtPayload;
  try {
    decoded = jwt.verify(token, JWT_SECRET as string);
  } catch {
    return null;
  }
  if (typeof decoded === "string" || !decoded.id) return null;

  const account = await cachedAccount(String(decoded.id), readAccount);
  if (!account || account.status === "Banned") return null;
  return { id: String(decoded.id), phone: String(decoded.phone ?? ""), role: account.role ?? undefined };
}

/** The logged-in user. Throws UnauthorizedError for a guest. */
export async function getAuthUser(): Promise<AuthUser> {
  const user = await userOfToken((await cookies()).get("access_token")?.value);
  if (!user) throw new UnauthorizedError("Unauthorized: please log in");
  return user;
}

/** The logged-in user, or null for a guest (never throws). */
export async function getOptionalAuthUser(): Promise<AuthUser | null> {
  try {
    return await getAuthUser();
  } catch {
    return null;
  }
}

export const isAdminUser = (user: AuthUser | null) => user?.role === "Admin";
