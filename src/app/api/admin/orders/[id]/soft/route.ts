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
    const cancels = isDeleted && isOpen;
    const nextStatus = cancels ? "CANCELLED" : order.orderStatus;

    // Only if the status still is what was read, so the goods go back into stock once
    const updatedCount: number = await db.orm.public.Order
      .where({ id, orderStatus: order.orderStatus })
      .updateAndCount({
        isDeleted,
        ...(cancels ? { orderStatus: nextStatus, cancelledAt: new Date() } : {}),
      });
    if (updatedCount === 0) {
      return NextResponse.json(
        { success: false, message: "This order was just changed by someone else. Reload the page and try again." },
        { status: 409 }
      );
    }

    if (cancels) {
      await restoreOrderStock(order.items);
    }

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
