import { UnauthorizedError, getAuthUser } from "@/lib/authUser";
import { getErrorMessage } from "@/lib/orm-types";
import { db } from "@/prisma/db";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    const { id } = await getAuthUser();
    const user = await db.orm.public.User.first({ id });
    if (!user) throw new UnauthorizedError("User not found");

    const { password: _, ...userWithoutPassword } = user;

    return NextResponse.json({
      success: true,
      message: "Authenticated user fetched",
      payload: userWithoutPassword,
    });
  } catch (err: unknown) {
    // 401 logs the visitor out in the browser: only when they really are not logged in
    return NextResponse.json(
      { success: false, error: getErrorMessage(err) },
      { status: err instanceof UnauthorizedError ? 401 : 500 }
    );
  }
}
