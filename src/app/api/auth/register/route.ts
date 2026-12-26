import { startSession } from "@/lib/login-session";
import { isDuplicateError } from "@/lib/orm-types";
import { db } from "@/prisma/db";
import { PHONE_MESSAGE, normalizePhone } from "@/lib/phone";
import { clientIp, takeAttempt, tooManyAttempts } from "@/lib/rate-limit";
import { trackServerEvent } from "@/lib/server-tracking";
import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { name, password } = body;

    // validation
    if (!name || !body.phone || !password) {
      return NextResponse.json(
        { success: false, message: "All fields are required" },
        { status: 400 }
      );
    }

    const phone = normalizePhone(body.phone);
    if (!phone) {
      return NextResponse.json({ success: false, error: PHONE_MESSAGE }, { status: 400 });
    }

    const attempt = takeAttempt([{ key: `register:${clientIp(req)}`, max: 10, minutes: 60 }]);
    if (attempt.retryMinutes) return tooManyAttempts(attempt.retryMinutes);

    // Duplicate check
    const isExists = await db.orm.public.User.where({ phone }).first();
    if (isExists) {
      return NextResponse.json(
        { success: false, error: "This phone already exists" },
        { status: 409 }
      );
    }

    // Hash password
    const salt = bcrypt.genSaltSync(10);
    const hashedPassword = bcrypt.hashSync(password, salt);

    // Create user
    const newUser = await db.orm.public.User.create({
      name,
      phone,
      password: hashedPassword,
      // Public sign-up always creates a normal customer; admins are made from the admin panel
      role: "User",
      status: "Active",
    });

    const { password: _, ...user } = newUser as any;

    await trackServerEvent({
      eventKey: "completeRegistration",
      metaEventName: "CompleteRegistration",
      ga4EventName: "sign_up",
      eventId: `reg_${newUser.id}`,
      contentName: "Customer Registration",
      userData: {
        userId: newUser.id,
        fullName: name,
        phone,
      },
    });

    // Whoever makes an account is logged in with it at once
    const response = NextResponse.json({
      success: true,
      message: "User registered successfully",
      data: user,
    });
    startSession(response, user);
    return response;
  } catch (error: any) {
    // Sent twice at the same moment: the database refused the second one
    if (isDuplicateError(error)) {
      return NextResponse.json({ success: false, error: "This phone already exists" }, { status: 409 });
    }
    console.error("Register error:", error);
    return NextResponse.json(
      { success: false, message: error?.message || "Something went wrong" },
      { status: 500 }
    );
  }
}
