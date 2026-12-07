import { db } from "@/prisma/db";
import { acc, fn } from "@prisma/orm-mongo/query-builder";
import { MongoAndExpr, MongoFieldFilter } from "@prisma/orm-mongo/query-ast/execution";
import { format } from "date-fns";
import { NextRequest, NextResponse } from "next/server";

const BD_OFFSET_MS = 6 * 60 * 60 * 1000;

function toBdDate(d: Date): Date {
  return new Date(d.getTime() + BD_OFFSET_MS);
}

export async function GET(req: NextRequest) {
  try {
    const searchParams = req.nextUrl.searchParams;
    const period = searchParams.get("period") || "week";

    const now = new Date();
    const bdNow = toBdDate(now);
    let startDate: Date;
    let dateFormatStr = "%Y-%m-%d";

    if (period === "today") {
      // Midnight 00:00:00 Asia/Dhaka in UTC
      startDate = new Date(
        Date.UTC(bdNow.getUTCFullYear(), bdNow.getUTCMonth(), bdNow.getUTCDate(), 0, 0, 0, 0) -
          BD_OFFSET_MS
      );
      dateFormatStr = "%H";
    } else if (period === "year") {
      startDate = new Date(
        Date.UTC(bdNow.getUTCFullYear(), bdNow.getUTCMonth() - 11, 1, 0, 0, 0, 0) - BD_OFFSET_MS
      );
      dateFormatStr = "%Y-%m";
    } else {
      const daysBack = period === "week" ? 6 : 29;
      startDate = new Date(
        Date.UTC(
          bdNow.getUTCFullYear(),
          bdNow.getUTCMonth(),
          bdNow.getUTCDate() - daysBack,
          0,
          0,
          0,
          0
        ) - BD_OFFSET_MS
      );
      dateFormatStr = "%Y-%m-%d";
    }

    // Aggregate revenue and order count directly in MongoDB (no full-collection load)
    const runtime = await db.runtime();
    const plan = db.query
      .from("orders")
      .match(
        MongoAndExpr.of([
          MongoFieldFilter.eq("orderStatus", "DELIVERED"),
          MongoFieldFilter.neq("isDeleted", true),
          MongoFieldFilter.gte("createdAt", startDate),
        ])
      )
      .group((o) => ({
        _id: fn.dateToString({
          date: o.createdAt,
          format: fn.literal(dateFormatStr),
          timezone: fn.literal("+06:00"),
        }),
        revenue: acc.sum(o.total),
        orders: acc.count(),
      }))
      .build();

    const rows = (await runtime.query(plan)) as Array<{
      _id?: string | null;
      revenue?: number;
      orders?: number;
    }>;

    const byKey = new Map<string, { revenue: number; orders: number }>();
    for (const r of rows) {
      if (r._id) {
        byKey.set(String(r._id), {
          revenue: Number(r.revenue) || 0,
          orders: Number(r.orders) || 0,
        });
      }
    }

    // Pre-populate time slots so the chart renders a continuous line
    const slots: { id: string; label: string; revenue: number; orders: number }[] = [];

    if (period === "today") {
      const currentHour = bdNow.getUTCHours();
      for (let h = 0; h <= currentHour; h++) {
        const id = h < 10 ? `0${h}` : `${h}`;
        const labelDate = new Date(2026, 0, 1, h, 0, 0, 0);
        const label = format(labelDate, "ha");
        const bucket = byKey.get(id);
        slots.push({
          id,
          label,
          revenue: bucket ? Math.round(bucket.revenue * 100) / 100 : 0,
          orders: bucket?.orders || 0,
        });
      }
    } else if (period === "year") {
      for (let i = 11; i >= 0; i--) {
        const d = new Date(Date.UTC(bdNow.getUTCFullYear(), bdNow.getUTCMonth() - i, 1));
        const y = d.getUTCFullYear();
        const m = String(d.getUTCMonth() + 1).padStart(2, "0");
        const id = `${y}-${m}`;
        const label = format(new Date(y, d.getUTCMonth(), 1), "MMM yyyy");
        const bucket = byKey.get(id);
        slots.push({
          id,
          label,
          revenue: bucket ? Math.round(bucket.revenue * 100) / 100 : 0,
          orders: bucket?.orders || 0,
        });
      }
    } else {
      const numDays = period === "week" ? 7 : 30;
      for (let i = numDays - 1; i >= 0; i--) {
        const d = new Date(
          Date.UTC(bdNow.getUTCFullYear(), bdNow.getUTCMonth(), bdNow.getUTCDate() - i)
        );
        const y = d.getUTCFullYear();
        const m = String(d.getUTCMonth() + 1).padStart(2, "0");
        const day = String(d.getUTCDate()).padStart(2, "0");
        const id = `${y}-${m}-${day}`;
        const label = format(
          new Date(y, d.getUTCMonth(), d.getUTCDate()),
          period === "week" ? "EEE, dd MMM" : "dd MMM"
        );
        const bucket = byKey.get(id);
        slots.push({
          id,
          label,
          revenue: bucket ? Math.round(bucket.revenue * 100) / 100 : 0,
          orders: bucket?.orders || 0,
        });
      }
    }

    const totalRevenue = slots.reduce((s, x) => s + x.revenue, 0);
    const totalOrders = slots.reduce((s, x) => s + x.orders, 0);

    return NextResponse.json({
      success: true,
      data: slots,
      meta: {
        totalRevenue: Math.round(totalRevenue * 100) / 100,
        totalOrders,
      },
    });
  } catch (error: unknown) {
    const err = error instanceof Error ? error : new Error(String(error));
    console.error("Dashboard revenue query error:", err);
    return NextResponse.json(
      {
        success: false,
        message: err.message || "An unknown error occurred",
      },
      { status: 500 }
    );
  }
}
