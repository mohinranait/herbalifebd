import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { loginSchema } from "@/components/validations/auth.schema";
import { startSession } from "@/lib/login-session";
import { clientIp, forgetAttempts, takeAttempt, tooManyAttempts } from "@/lib/rate-limit";
import { db } from "@/prisma/db";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { phone, password } = body || {};

    const result = loginSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { success: false, errors: result.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    // Guessing passwords: counted before the password is looked at, so that many guesses sent
    // at the same moment count too. The limits per address and per phone are wide, because
    // many customers of one mobile operator share an address.
    const ip = clientIp(request);
    const guessKey = `login:${ip}:${phone}`;
    const attempt = takeAttempt([
      { key: guessKey, max: 5, minutes: 15 },
      { key: `login-ip:${ip}`, max: 40, minutes: 15 },
      { key: `login-phone:${phone}`, max: 50, minutes: 60 },
    ]);
    if (attempt.retryMinutes) {
      return tooManyAttempts(attempt.retryMinutes, "অনেকবার ভুল চেষ্টা হয়েছে।");
    }

    const userDoc = await db.orm.public.User.where({ phone }).first();
    if (!userDoc) {
      return NextResponse.json(
        { success: false, error: "Invalid credentials" },
        { status: 401 }
      );
    }

    if (userDoc.status === "Banned") {
      return NextResponse.json(
        { success: false, error: "Your account has banned. Please contact Admin" },
        { status: 403 }
      );
    }

    if (!userDoc.password) {
      return NextResponse.json(
        { success: false, error: "এই অ্যাকাউন্টটি Google বা Facebook দিয়ে তৈরি। সেই বাটন দিয়ে লগইন করুন।" },
        { status: 401 }
      );
    }

    const isMatch = await bcrypt.compare(password, userDoc.password);
    if (!isMatch) {
      return NextResponse.json(
        { success: false, error: "Invalid credentials" },
        { status: 401 }
      );
    }

    attempt.undo();
    forgetAttempts(guessKey);

    const { password: _, ...userWithoutPassword } = userDoc as any;
    const user = userWithoutPassword;

    const response = NextResponse.json({
      success: true,
      message: "Login successful",
      statusCode: 200,
      payload: user,
    });

    startSession(response, user);
    return response;
  } catch (error: any) {
    console.error("Login error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Internal server error" },
      { status: 500 }
    );
  }
}
