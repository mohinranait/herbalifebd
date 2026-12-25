import { db } from "@/prisma/db";
import { formatOrderForUI } from "@/lib/order-utils";
import { OrmFieldAccessor, OrmIncludeBuilder, getErrorMessage } from "@/lib/orm-types";
import { buildProfitReport } from "@/lib/profit-report";
import { acc, fn } from "@prisma/orm-mongo/query-builder";
import { MongoFieldFilter } from "@prisma/orm-mongo/query-ast/execution";
import { NextResponse } from "next/server";

type LowStockItem = {
  id: string;
  name: string;
  slug: string;
  thumbnail?: string | null;
  price: number;
  stock: number;
  status: "out_of_stock" | "low_stock";
};

type DashboardProductRow = {
  id: string;
  name: string;
  slug: string;
  thumbnail?: string | null;
  price?: number | null;
  costPrice?: number | null;
  stock?: number | null;
  trackStock?: boolean | null;
  totalSold?: number | null;
};

export async function GET() {
  try {
    const BD_OFFSET_MS = 6 * 60 * 60 * 1000;
    const now = new Date();
    const bdNow = new Date(now.getTime() + BD_OFFSET_MS);
    const startOfToday = new Date(
      Date.UTC(bdNow.getUTCFullYear(), bdNow.getUTCMonth(), bdNow.getUTCDate(), 0, 0, 0, 0) -
        BD_OFFSET_MS
    );
    const startOfMonth = new Date(
      Date.UTC(bdNow.getUTCFullYear(), bdNow.getUTCMonth(), 1, 0, 0, 0, 0) - BD_OFFSET_MS
    );
    const endOfMonth = new Date(
      Date.UTC(bdNow.getUTCFullYear(), bdNow.getUTCMonth() + 1, 1, 0, 0, 0, 0) - BD_OFFSET_MS - 1
    );
    const runtime = await db.runtime();

    const orderStatsPlan = db.query
      .from("orders")
      .match(MongoFieldFilter.neq("isDeleted", true))
      .group((o) => ({
        _id: o.orderStatus,
        count: acc.count(),
        revenue: acc.sum(o.total),
        todayCount: acc.sum(
          fn.cond(fn.gte(o.createdAt, fn.literal(startOfToday)).node, fn.literal(1), fn.literal(0))
        ),
        monthCount: acc.sum(
          fn.cond(fn.gte(o.createdAt, fn.literal(startOfMonth)).node, fn.literal(1), fn.literal(0))
        ),
        todayRevenue: acc.sum(
          fn.cond(fn.gte(o.createdAt, fn.literal(startOfToday)).node, o.total, fn.literal(0))
        ),
        monthRevenue: acc.sum(
          fn.cond(fn.gte(o.createdAt, fn.literal(startOfMonth)).node, o.total, fn.literal(0))
        ),
      }))
      .build();

    const inventoryStatsPlan = db.query
      .from("products")
      .match(MongoFieldFilter.eq("isDelete", false))
      .group((p) => {
        const threshold = fn.literal(5);
        // Products without stock tracking can always be sold
        const unlimited = fn.eq(p.trackStock, fn.literal(false)).node;
        return {
          _id: null,
          totalProducts: acc.count(),
          outOfStock: acc.sum(
            fn.cond(
              unlimited,
              fn.literal(0),
              fn.cond(fn.gt(p.stock, fn.literal(0)).node, fn.literal(0), fn.literal(1))
            )
          ),
          lowStock: acc.sum(
            fn.cond(
              unlimited,
              fn.literal(0),
              fn.cond(
                fn.gt(p.stock, fn.literal(0)).node,
                fn.cond(fn.lte(p.stock, threshold).node, fn.literal(1), fn.literal(0)),
                fn.literal(0)
              )
            )
          ),
          inStock: acc.sum(
            fn.cond(
              unlimited,
              fn.literal(1),
              fn.cond(fn.gt(p.stock, threshold).node, fn.literal(1), fn.literal(0))
            )
          ),
        };
      })
      .build();

    const customerStatsPlan = db.query
      .from("users")
      .match(MongoFieldFilter.neq("role", "Admin"))
      .group((u) => ({
        _id: null,
        total: acc.count(),
        newThisMonth: acc.sum(
          fn.cond(fn.gte(u.createdAt, fn.literal(startOfMonth)).node, fn.literal(1), fn.literal(0))
        ),
      }))
      .build();

    const expenseStatsPlan = db.query
      .from("expenses")
      .group((e) => ({
        _id: null,
        total: acc.sum(e.amount),
        thisMonth: acc.sum(
          fn.cond(fn.gte(e.date, fn.literal(startOfMonth)).node, e.amount, fn.literal(0))
        ),
      }))
      .build();

    // Execute all server-side aggregations + bounded top-6 queries in parallel
    const [
      orderStatusRows,
      recentOrderDocs,
      inventoryRows,
      topProductDocs,
      lowStockDocs,
      customerRows,
      expenseRows,
      monthProfit,
    ] = await Promise.all([
      runtime.query(orderStatsPlan),
      db.orm.public.Order
        .where((o: OrmFieldAccessor) => o.isDeleted.ne(true))
        .include("user", (u: OrmIncludeBuilder) => u.select("id", "name", "phone"))
        .include("items", (i: OrmIncludeBuilder) => i.all())
        .orderBy((o: OrmFieldAccessor) => o.createdAt.desc())
        .limit(6)
        .all(),
      runtime.query(inventoryStatsPlan),
      db.orm.public.Product
        .where({ isDelete: false })
        .select("id", "name", "slug", "thumbnail", "price", "costPrice", "totalSold", "stock", "trackStock")
        .orderBy((p: OrmFieldAccessor) => p.totalSold.desc())
        .limit(6)
        .all(),
      db.orm.public.Product
        .where({ isDelete: false })
        .where((p: OrmFieldAccessor) => p.trackStock.ne(false))
        .where((p: OrmFieldAccessor) => p.$or(p.stock.lte(5), p.stock.isNull()))
        .select("id", "name", "slug", "thumbnail", "price", "stock")
        .orderBy((p: OrmFieldAccessor) => p.stock.asc())
        .limit(6)
        .all(),
      Promise.resolve(runtime.query(customerStatsPlan)).catch(() => []),
      Promise.resolve(runtime.query(expenseStatsPlan)).catch(() => []),
      // The same calculation as the Profit & Loss page this number links to
      buildProfitReport(startOfMonth, endOfMonth),
    ]);

    // Sales & Order Metrics (aggregated on MongoDB)
    let totalOrdersCount = 0;
    let totalSales = 0;
    let todaySales = 0;
    let thisMonthSales = 0;
    let deliveredCount = 0;
    let ordersToday = 0;
    let ordersThisMonth = 0;

    const orderStatusCounts: Record<string, number> = {
      pending: 0,
      confirmed: 0,
      processing: 0,
      shipped: 0,
      delivered: 0,
      cancelled: 0,
      returned: 0,
    };

    for (const row of orderStatusRows as Array<{
      _id?: string | null;
      count?: number;
      revenue?: number;
      todayCount?: number;
      monthCount?: number;
      todayRevenue?: number;
      monthRevenue?: number;
    }>) {
      const cnt = Number(row.count) || 0;
      totalOrdersCount += cnt;
      ordersToday += Number(row.todayCount) || 0;
      ordersThisMonth += Number(row.monthCount) || 0;

      const statusUpper = String(row._id || "PENDING").toUpperCase();
      const statusLower = statusUpper.toLowerCase();
      if (statusLower in orderStatusCounts) {
        orderStatusCounts[statusLower] += cnt;
      }

      if (statusUpper === "DELIVERED") {
        totalSales += Number(row.revenue) || 0;
        deliveredCount += cnt;
        todaySales += Number(row.todayRevenue) || 0;
        thisMonthSales += Number(row.monthRevenue) || 0;
      }
    }

    const averageOrderValue = deliveredCount > 0 ? Math.round(totalSales / deliveredCount) : 0;

    // Inventory stats (aggregated on MongoDB)
    const invSummary = (inventoryRows as Array<{
      totalProducts?: number;
      inStock?: number;
      lowStock?: number;
      outOfStock?: number;
    }>)[0] || {};

    const totalProductsCount = Number(invSummary.totalProducts) || 0;
    const inStockCount = Number(invSummary.inStock) || 0;
    const lowStockCount = Number(invSummary.lowStock) || 0;
    const outOfStockCount = Number(invSummary.outOfStock) || 0;

    const lowStockItems: LowStockItem[] = (lowStockDocs as DashboardProductRow[]).map((p) => {
      const s = Number(p.stock) || 0;
      return {
        id: p.id,
        name: p.name,
        slug: p.slug,
        thumbnail: p.thumbnail,
        price: Number(p.price) || 0,
        stock: s,
        status: s <= 0 ? "out_of_stock" : "low_stock",
      };
    });

    // Top Selling Products (already sorted & limited to 6 on MongoDB)
    const topProducts = (topProductDocs as DashboardProductRow[]).map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      thumbnail: p.thumbnail,
      price: Number(p.price) || 0,
      costPrice: Number(p.costPrice) || 0,
      totalSold: Number(p.totalSold) || 0,
      stock: Number(p.stock) || 0,
      trackStock: p.trackStock !== false,
    }));

    // Customers & Expenses (1-row MongoDB aggregations)
    const customerSummary = (customerRows as Array<{ total?: number; newThisMonth?: number }>)[0] || {};
    const totalCustomers = Number(customerSummary.total) || 0;
    const newCustomersThisMonth = Number(customerSummary.newThisMonth) || 0;

    const expenseSummary = (expenseRows as Array<{ total?: number; thisMonth?: number }>)[0] || {};
    const totalExpenses = Number(expenseSummary.total) || 0;
    const thisMonthExpenses = Number(expenseSummary.thisMonth) || 0;

    // Recent 6 Orders
    const recentOrders = recentOrderDocs.map(formatOrderForUI);

    return NextResponse.json({
      success: true,
      data: {
        sales: {
          totalRevenue: Math.round(totalSales * 100) / 100,
          todayRevenue: Math.round(todaySales * 100) / 100,
          thisMonthRevenue: Math.round(thisMonthSales * 100) / 100,
          averageOrderValue,
        },
        orders: {
          total: totalOrdersCount,
          today: ordersToday,
          thisMonth: ordersThisMonth,
          ...orderStatusCounts,
        },
        inventory: {
          totalProducts: totalProductsCount,
          inStock: inStockCount,
          lowStock: lowStockCount,
          outOfStock: outOfStockCount,
          lowStockItems,
        },
        customers: {
          total: totalCustomers,
          newThisMonth: newCustomersThisMonth,
        },
        expenses: {
          total: Math.round(totalExpenses * 100) / 100,
          thisMonth: Math.round(thisMonthExpenses * 100) / 100,
        },
        profit: {
          estimatedNet: monthProfit.summary.netProfit,
        },
        topSellingProducts: topProducts,
        recentOrders,
      },
    });
  } catch (error: unknown) {
    console.error("Dashboard analytics error:", error);
    return NextResponse.json(
      {
        success: false,
        message: getErrorMessage(error, "An unknown error occurred"),
      },
      { status: 500 }
    );
  }
}
