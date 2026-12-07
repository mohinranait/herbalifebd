import { db } from "@/prisma/db";
import { formatOrderForUI } from "@/lib/order-utils";
import { CLOSED_STATUSES, restoreOrderStock } from "@/lib/order-stock";
import { NextRequest, NextResponse } from "next/server";

// Toggle an order between the trash and the normal list
export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const order = await db.orm.public.Order
      .where({ id })
      .include("items", (i: { all: () => unknown }) => i.all())
      .first();

    if (!order) {
      return NextResponse.json(
        { success: false, message: "Order not found" },
        { status: 404 }
      );
    }

    const isDeleted = !order.isDeleted;
    const isOpen = ![...CLOSED_STATUSES, "DELIVERED"].includes(order.orderStatus);
    let nextStatus = order.orderStatus;

    if (isDeleted && isOpen) {
      await restoreOrderStock(order.items);
      nextStatus = "CANCELLED";
    }

    await db.orm.public.Order.where({ id }).update({
      isDeleted,
      ...(isDeleted && isOpen ? { orderStatus: nextStatus, cancelledAt: new Date() } : {}),
    });

    return NextResponse.json({
      success: true,
      message: isDeleted ? "Moved to trash" : "Restored successfully",
      data: formatOrderForUI({ ...order, isDeleted, orderStatus: nextStatus }),
    });
  } catch (error: unknown) {
    console.error("Soft delete order Error:", error);
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : "Internal Server Error" },
      { status: 500 }
    );
  }
}
