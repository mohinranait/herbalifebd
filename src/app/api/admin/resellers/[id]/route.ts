import { resellerSchema } from "@/components/validations/reseller";
import { getErrorMessage } from "@/lib/orm-types";
import { db } from "@/prisma/db";
import { NextRequest, NextResponse } from "next/server";

type Params = { params: Promise<{ id: string }> };

const notFound = () =>
  NextResponse.json({ success: false, message: "Reseller not found" }, { status: 404 });

export async function PUT(req: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const parsed = resellerSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.error.errors[0]?.message || "Invalid reseller" },
        { status: 400 }
      );
    }

    const existing = await db.orm.public.Reseller.where({ id }).first();
    if (!existing) return notFound();

    const { name, phone, address, note } = parsed.data;
    await db.orm.public.Reseller.where({ id }).update({
      name,
      phone: phone || null,
      address: address || null,
      note: note || null,
    });

    const updated = await db.orm.public.Reseller.where({ id }).first();
    return NextResponse.json({ success: true, data: updated });
  } catch (error: unknown) {
    console.error("Update reseller error:", error);
    return NextResponse.json(
      { success: false, message: getErrorMessage(error, "Failed to update reseller") },
      { status: 500 }
    );
  }
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const existing = await db.orm.public.Reseller.where({ id }).first();
    if (!existing) return notFound();

    const inUse = await db.orm.public.Product.where({ resellerId: id }).count();
    if (inUse > 0) {
      return NextResponse.json(
        {
          success: false,
          message: `${inUse} product(s) still use this reseller. Change their reseller first.`,
        },
        { status: 409 }
      );
    }

    await db.orm.public.Reseller.where({ id }).delete();
    return NextResponse.json({ success: true, data: existing });
  } catch (error: unknown) {
    console.error("Delete reseller error:", error);
    return NextResponse.json(
      { success: false, message: getErrorMessage(error, "Failed to delete reseller") },
      { status: 500 }
    );
  }
}
