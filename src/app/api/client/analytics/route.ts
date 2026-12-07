import { getAuthUser } from "@/lib/authUser";
import { db } from "@/prisma/db";
import { TOrderStatus } from "@/redux/service/orders/type";
import { acc } from "@prisma/orm-mongo/query-builder";
import { ObjectId } from "@prisma/orm-mongo/bson";
import { MongoAndExpr, MongoFieldFilter } from "@prisma/orm-mongo/query-ast/execution";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    const decoded = (await getAuthUser()) as {
      id: string;
      phone: string;
    };

    const userId = decoded?.id;
    if (!userId) {
      return NextResponse.json(
        {
          success: false,
          message: "Unauthorized: Invalid token",
        },
        {
          status: 401,
        }
      );
    }

    const runtime = await db.runtime();
    const userObjId = /^[a-f\d]{24}$/i.test(userId) ? new ObjectId(userId) : userId;

    const plan = db.query
      .from("orders")
      .match(
        MongoAndExpr.of([
          MongoFieldFilter.eq("userId", userObjId as unknown as string),
          MongoFieldFilter.neq("isDeleted", true),
        ])
      )
      .group((o) => ({
        _id: o.orderStatus,
        count: acc.count(),
        totalShopping: acc.sum(o.total),
        totalSaving: acc.sum(o.discount),
      }))
      .build();

    const rows = (await runtime.query(plan)) as Array<{
      _id?: string | null;
      count?: number;
      totalShopping?: number;
      totalSaving?: number;
    }>;

    let totalOrders = 0;
    let totalShopping = 0;
    let totalSaving = 0;

    const ordersByStatus: Record<TOrderStatus, number> = {
      PENDING: 0,
      CONFIRMED: 0,
      PROCESSING: 0,
      SHIPPED: 0,
      DELIVERED: 0,
      CANCELLED: 0,
      RETURNED: 0,
    };

    for (const row of rows) {
      const cnt = Number(row.count) || 0;
      totalOrders += cnt;
      totalShopping += Number(row.totalShopping) || 0;
      totalSaving += Number(row.totalSaving) || 0;

      const status = String(row._id || "PENDING").toUpperCase() as TOrderStatus;
      if (ordersByStatus[status] !== undefined) {
        ordersByStatus[status] += cnt;
      }
    }

    return NextResponse.json({
      success: true,
      message: "Customer analytics fetched successfully",
      data: {
        totalOrders,
        totalShopping,
        totalSaving,
        ordersByStatus,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Internal server error";
    console.error("Customer analytics error:", error);
    return NextResponse.json(
      {
        success: false,
        message,
      },
      {
        status: 500,
      }
    );
  }
}
