import { db } from "@/prisma/db";
import { normalizeCouponCode } from "@/lib/coupon";
import { parseReportDate } from "@/lib/profit-report";
import { NextRequest, NextResponse } from "next/server";

export async function GET() {
  try {
    const coupons = await db.orm.public.Coupon
      .orderBy((c: Record<string, { desc: () => unknown }>) => c.createdAt.desc())
      .all();

    return NextResponse.json({
      success: true,
      data: coupons,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to fetch coupons";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const code = normalizeCouponCode(body.code);

    if (!code) {
      return NextResponse.json(
        { success: false, message: "Coupon code is required" },
        { status: 400 }
      );
    }

    const discountType = body.discountType === "percentage" ? "percentage" : "fixed";
    const discountValue = Number(body.discountValue);
    if (!Number.isFinite(discountValue) || discountValue <= 0) {
      return NextResponse.json(
        { success: false, message: "Valid discount value is required" },
        { status: 400 }
      );
    }

    if (discountType === "percentage" && discountValue > 100) {
      return NextResponse.json(
        { success: false, message: "Percentage discount cannot exceed 100%" },
        { status: 400 }
      );
    }

    const existing = await db.orm.public.Coupon.where({ code }).first();
    if (existing) {
      return NextResponse.json(
        { success: false, message: `Coupon code "${code}" already exists` },
        { status: 409 }
      );
    }

    const created = await db.orm.public.Coupon.create({
      code,
      description: body.description ? String(body.description).trim() : null,
      discountType,
      discountValue,
      minOrderAmount: body.minOrderAmount ? Number(body.minOrderAmount) : null,
      maxDiscount: body.maxDiscount ? Number(body.maxDiscount) : null,
      usageLimit: body.usageLimit ? parseInt(body.usageLimit, 10) : null,
      usedCount: 0,
      // Valid until the end of that day in the shop's timezone
      expiresAt: parseReportDate(body.expiresAt || null, true),
      isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
    });

    return NextResponse.json(
      { success: true, message: "Coupon created successfully", data: created },
      { status: 201 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to create coupon";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}
