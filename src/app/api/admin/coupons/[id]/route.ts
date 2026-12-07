import { db } from "@/prisma/db";
import { normalizeCouponCode } from "@/lib/coupon";
import { NextRequest, NextResponse } from "next/server";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();

    const existing = await db.orm.public.Coupon.where({ id }).first();
    if (!existing) {
      return NextResponse.json({ success: false, message: "Coupon not found" }, { status: 404 });
    }

    const nextCode = body.code !== undefined ? normalizeCouponCode(body.code) : existing.code;
    if (!nextCode) {
      return NextResponse.json({ success: false, message: "Coupon code is required" }, { status: 400 });
    }

    if (nextCode !== existing.code) {
      const duplicate = await db.orm.public.Coupon.where({ code: nextCode }).first();
      if (duplicate) {
        return NextResponse.json(
          { success: false, message: `Coupon code "${nextCode}" already exists` },
          { status: 409 }
        );
      }
    }

    const discountType =
      body.discountType !== undefined
        ? body.discountType === "percentage"
          ? "percentage"
          : "fixed"
        : existing.discountType;

    const discountValue =
      body.discountValue !== undefined ? Number(body.discountValue) : existing.discountValue;

    if (!Number.isFinite(discountValue) || discountValue <= 0) {
      return NextResponse.json(
        { success: false, message: "Valid discount value is required" },
        { status: 400 }
      );
    }

    let expiresAt = existing.expiresAt;
    if (body.expiresAt !== undefined) {
      if (!body.expiresAt) {
        expiresAt = null;
      } else {
        const parsed = new Date(body.expiresAt);
        expiresAt = !Number.isNaN(parsed.getTime()) ? parsed : null;
      }
    }

    await db.orm.public.Coupon.where({ id }).update({
      code: nextCode,
      description: body.description !== undefined ? body.description || null : existing.description,
      discountType,
      discountValue,
      minOrderAmount:
        body.minOrderAmount !== undefined
          ? body.minOrderAmount
            ? Number(body.minOrderAmount)
            : null
          : existing.minOrderAmount,
      maxDiscount:
        body.maxDiscount !== undefined
          ? body.maxDiscount
            ? Number(body.maxDiscount)
            : null
          : existing.maxDiscount,
      usageLimit:
        body.usageLimit !== undefined
          ? body.usageLimit
            ? parseInt(body.usageLimit, 10)
            : null
          : existing.usageLimit,
      expiresAt,
      isActive: body.isActive !== undefined ? Boolean(body.isActive) : existing.isActive,
    });

    const updated = await db.orm.public.Coupon.where({ id }).first();

    return NextResponse.json({
      success: true,
      message: "Coupon updated successfully",
      data: updated,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to update coupon";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const existing = await db.orm.public.Coupon.where({ id }).first();
    if (!existing) {
      return NextResponse.json({ success: false, message: "Coupon not found" }, { status: 404 });
    }

    await db.orm.public.Coupon.where({ id }).delete();
    return NextResponse.json({ success: true, message: "Coupon deleted successfully" });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to delete coupon";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}
