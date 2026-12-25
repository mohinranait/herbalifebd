import { db } from "@/prisma/db";
import { getOptionalAuthUser, isAdminUser } from "@/lib/authUser";
import { OrmIncludeBuilder, getErrorMessage } from "@/lib/orm-types";
import { formatOrderForUI } from "@/lib/order-utils";
import { toCustomerOrder } from "@/lib/private-fields";
import { withResellers } from "@/lib/order-resellers";
import { CLOSED_STATUSES, deductOrderStock, restoreOrderStock } from "@/lib/order-stock";
import { NextRequest, NextResponse } from "next/server";

const orderChangedMeanwhile = () =>
  NextResponse.json(
    { success: false, message: "This order was just changed by someone else. Reload the page and try again." },
    { status: 409 }
  );

const ORDER_STATUSES = ["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED", "RETURNED"];

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const requester = await getOptionalAuthUser();
    if (!requester) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const order = await db.orm.public.Order
      .where({ id })
      .include("items", (i: OrmIncludeBuilder) => i.all())
      .include("user", (u: OrmIncludeBuilder) => u.select("id", "name", "phone"))
      .first();

    if (!order) {
      return NextResponse.json({ error: "Not Found" }, { status: 404 });
    }

    if (!isAdminUser(requester) && (!order.userId || String(order.userId) !== String(requester.id))) {
      return NextResponse.json({ success: false, message: "Forbidden" }, { status: 403 });
    }

    const formatted = formatOrderForUI(order);
    return NextResponse.json({
      data: isAdminUser(requester) ? await withResellers(formatted) : toCustomerOrder(formatted),
    });
  } catch (error: unknown) {
    console.error("Get order Error:", error);
    return NextResponse.json(
      { success: false, message: getErrorMessage(error) },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const body = await req.json();
    const { id } = await params;
    const { orderStatus, payment, courierName, trackingNumber, adminNote } = body;

    const order = await db.orm.public.Order
      .where({ id })
      .include("items", (i: OrmIncludeBuilder) => i.all())
      .first();

    if (!order) {
      return NextResponse.json(
        { success: false, message: "Order not found" },
        { status: 404 }
      );
    }

    const previousStatus = order.orderStatus;

    if (orderStatus && !ORDER_STATUSES.includes(orderStatus)) {
      return NextResponse.json(
        { success: false, message: `Unknown order status: ${orderStatus}` },
        { status: 400 }
      );
    }

    const wasClosed = CLOSED_STATUSES.includes(previousStatus);
    const willBeClosed = orderStatus ? CLOSED_STATUSES.includes(orderStatus) : wasClosed;

    const statusChanges = Boolean(orderStatus) && orderStatus !== previousStatus;

    // A cancelled order that is re-opened takes its goods out of stock again, if they are there
    let releaseStock: (() => Promise<void>) | null = null;
    if (wasClosed && !willBeClosed) {
      try {
        releaseStock = await deductOrderStock(order.items);
      } catch (stockError: unknown) {
        return NextResponse.json(
          { success: false, message: getErrorMessage(stockError, "Insufficient stock to re-open order") },
          { status: 400 }
        );
      }
    }

    // The status only changes if it still is what was read above. A double click or
    // two admins at once would otherwise move the same goods in stock twice.
    let updatedCount = 0;
    try {
      updatedCount = await db.orm.public.Order
        .where(statusChanges ? { id, orderStatus: previousStatus } : { id })
        .updateAndCount({
          ...(statusChanges ? { orderStatus } : {}),
          ...(statusChanges && orderStatus === "DELIVERED" ? { deliveredAt: new Date() } : {}),
          ...(statusChanges && orderStatus === "CANCELLED" ? { cancelledAt: new Date() } : {}),
          paymentStatus: payment?.status || order.paymentStatus,
          ...(payment?.status === "PAID" && order.paymentStatus !== "PAID" ? { paidAt: new Date() } : {}),
          paymentMethod: payment?.method || order.paymentMethod,
          ...(courierName !== undefined ? { courierName } : {}),
          ...(trackingNumber !== undefined ? { trackingNumber } : {}),
          ...(adminNote !== undefined ? { adminNote } : {}),
        });
    } catch (updateError) {
      await releaseStock?.();
      throw updateError;
    }

    if (statusChanges && updatedCount === 0) {
      await releaseStock?.();
      return orderChangedMeanwhile();
    }

    // Cancelled or returned: goods go back into stock
    if (!wasClosed && willBeClosed) {
      await restoreOrderStock(order.items);
    }

    const updated = await db.orm.public.Order
      .where({ id })
      .include("items", (i: OrmIncludeBuilder) => i.all())
      .include("user", (u: OrmIncludeBuilder) => u.select("id", "name", "phone"))
      .first();

    return NextResponse.json({
      success: true,
      message: "Order updated successfully",
      data: formatOrderForUI(updated),
    });
  } catch (error: unknown) {
    console.error("Update order Error:", error);
    return NextResponse.json(
      { success: false, message: getErrorMessage(error) },
      { status: 500 }
    );
  }
}

// Deleting an order moves it to the trash (it can be restored) instead of erasing
// the sales record. If its goods were still held for it, they go back into stock.
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const order = await db.orm.public.Order
      .where({ id })
      .include("items", (i: OrmIncludeBuilder) => i.all())
      .first();

    if (!order) {
      return NextResponse.json(
        { success: false, message: "Order not found" },
        { status: 404 }
      );
    }

    const isOpen = ![...CLOSED_STATUSES, "DELIVERED"].includes(order.orderStatus);

    // Only if the status still is what was read, so the goods go back into stock once
    const updatedCount: number = await db.orm.public.Order
      .where({ id, orderStatus: order.orderStatus })
      .updateAndCount({
        isDeleted: true,
        ...(isOpen ? { orderStatus: "CANCELLED", cancelledAt: new Date() } : {}),
      });
    if (updatedCount === 0) return orderChangedMeanwhile();

    if (isOpen) {
      await restoreOrderStock(order.items);
    }

    return NextResponse.json({
      success: true,
      message: "Order moved to trash",
      data: formatOrderForUI({ ...order, isDeleted: true }),
    });
  } catch (error: unknown) {
    console.error("Delete order Error:", error);
    return NextResponse.json(
      { success: false, message: getErrorMessage(error) },
      { status: 500 }
    );
  }
}
