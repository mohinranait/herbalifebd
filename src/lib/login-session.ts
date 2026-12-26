import type { NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import { JWT_SECRET, NODE_ENV } from "./envSecret";

const ONE_DAY = 60 * 60 * 24;

/** Logs this user in: the cookie that `getAuthUser` and the proxy read. */
export function startSession(response: NextResponse, user: { id: string; phone?: string | null; role?: string | null }) {
  const token = jwt.sign({ id: user.id, phone: user.phone ?? "", role: user.role }, JWT_SECRET, { expiresIn: "1d" });
  response.cookies.set("access_token", token, {
    httpOnly: true,
    secure: NODE_ENV === "production",
    sameSite: "lax",
    maxAge: ONE_DAY,
    path: "/",
  });
}
