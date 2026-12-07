import { db } from "@/prisma/db";
import { CouponRecord, evaluateCoupon, normalizeCouponCode } from "@/lib/coupon";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const code = normalizeCouponCode(body.code);
    const subtotal = Number(body.subtotal) || 0;

    if (!code) {
      return NextResponse.json(
        { success: false, message: "অনুগ্রহ করে কুপন কোড লিখুন" },
        { status: 400 }
      );
    }

    const coupon = (await db.orm.public.Coupon.where({ code }).first()) as CouponRecord | null;
    const result = evaluateCoupon(coupon, subtotal);

    if (!result.valid) {
      return NextResponse.json(
        { success: false, message: result.error },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `কুপন "${result.code}" সফলভাবে প্রয়োগ হয়েছে!`,
      data: {
        code: result.code,
        discountType: result.discountType,
        discountValue: result.discountValue,
        discountAmount: result.discountAmount,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "কুপন যাচাই করতে সমস্যা হয়েছে";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}
