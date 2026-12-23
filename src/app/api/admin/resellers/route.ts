import { resellerSchema } from "@/components/validations/reseller";
import { OrmFieldAccessor, getErrorMessage } from "@/lib/orm-types";
import { db } from "@/prisma/db";
import { NextRequest, NextResponse } from "next/server";

// Admin only (see the /api/admin guard): resellers are never shown to customers.

export async function GET() {
  try {
    const [resellers, products] = (await Promise.all([
      db.orm.public.Reseller.orderBy((r: OrmFieldAccessor) => r.name.asc()).all(),
      db.orm.public.Product
        .where((p: OrmFieldAccessor) => p.resellerId.isNotNull())
        .select("id", "resellerId")
        .all(),
    ])) as [{ id: string }[], { resellerId: string }[]];

    const count = new Map<string, number>();
    for (const { resellerId } of products) {
      count.set(String(resellerId), (count.get(String(resellerId)) || 0) + 1);
    }

    return NextResponse.json({
      success: true,
      data: resellers.map((r) => ({ ...r, totalProducts: count.get(String(r.id)) || 0 })),
    });
  } catch (error: unknown) {
    console.error("Fetch resellers error:", error);
    return NextResponse.json(
      { success: false, message: getErrorMessage(error, "Failed to fetch resellers") },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const parsed = resellerSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.error.errors[0]?.message || "Invalid reseller" },
        { status: 400 }
      );
    }

    const { name, phone, address, note } = parsed.data;
    const reseller = await db.orm.public.Reseller.create({
      name,
      phone: phone || null,
      address: address || null,
      note: note || null,
    });

    return NextResponse.json({ success: true, data: reseller }, { status: 201 });
  } catch (error: unknown) {
    console.error("Create reseller error:", error);
    return NextResponse.json(
      { success: false, message: getErrorMessage(error, "Failed to create reseller") },
      { status: 500 }
    );
  }
}
