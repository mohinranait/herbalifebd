import { categorySchema } from "@/components/validations/categories";
import { sortCategories } from "@/lib/category-order";
import { OrmFieldAccessor, getErrorMessage } from "@/lib/orm-types";
import { getCategoryList } from "@/lib/storefront-data";
import { db } from "@/prisma/db";
import { ICategory } from "@/redux/service/categories/type";
import { acc } from "@prisma/orm-mongo/query-builder";
import { MongoAndExpr, MongoFieldFilter } from "@prisma/orm-mongo/query-ast/execution";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") || "";
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "10000");
    const status = searchParams.get("status");
    const isDelete = searchParams.get("isDelete");

    // The shop's list, from the cache its pages are made with
    if (searchParams.get("hasProducts") === "true") {
      return NextResponse.json(await getCategoryList({ page, limit }));
    }

    const skip = (page - 1) * limit;

    let collection = db.orm.public.Category;

    if (status === "true") {
      collection = collection.where({ status: true });
    } else if (status === "false") {
      collection = collection.where({ status: false });
    }

    if (isDelete === "true") {
      collection = collection.where({ isDelete: true });
    } else if (isDelete === "false") {
      collection = collection.where({ isDelete: false });
    }

    if (search) {
      collection = collection.where((c: OrmFieldAccessor) =>
        c.name.ilike(`%${search}%`)
      );
    }

    const runtime = await db.runtime();
    const categoryCountPlan = db.query
      .from("products")
      .match(
        MongoAndExpr.of([
          MongoFieldFilter.eq("status", true),
          MongoFieldFilter.eq("isDelete", false),
        ])
      )
      .group((p) => ({
        _id: p.categoryId,
        count: acc.count(),
      }))
      .build();

    // Run categories, tree, and MongoDB category product aggregation in parallel
    const [rows, tree, directCountRows] = await Promise.all([
      collection.orderBy((c: OrmFieldAccessor) => c.createdAt.desc()).all(),
      db.orm.public.Category.where({ isDelete: false, status: true })
        .select("id", "parentId")
        .all(),
      runtime.query(categoryCountPlan),
    ]);

    // By priority, like getCategoryList() in storefront-data.ts
    const total = rows.length;
    const categories = sortCategories(rows as ICategory[]).slice(skip, skip + limit);

    const childrenOf = new Map<string, string[]>();
    for (const node of tree as Array<{ id: string; parentId?: string | null }>) {
      if (!node.parentId) continue;
      const parentId = String(node.parentId);
      childrenOf.set(parentId, [...(childrenOf.get(parentId) || []), String(node.id)]);
    }

    const directCount = new Map<string, number>();
    for (const row of directCountRows as Array<{ _id?: unknown; count?: number }>) {
      if (!row._id) continue;
      directCount.set(String(row._id), Number(row.count) || 0);
    }

    const countWithDescendants = (categoryId: string) => {
      let count = 0;
      const seen = new Set<string>();
      const queue = [categoryId];
      while (queue.length > 0) {
        const current = queue.shift()!;
        if (seen.has(current)) continue; // guards against a parent/child loop
        seen.add(current);
        count += directCount.get(current) || 0;
        queue.push(...(childrenOf.get(current) || []));
      }
      return count;
    };

    const categoriesWithCount = categories.map((cat) => ({
      ...cat,
      totalProducts: countWithDescendants(String(cat.id)),
    }));

    return NextResponse.json({
      success: true,
      message: "Successfull",
      data: categoriesWithCount,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (error: unknown) {
    console.error("Error fetching categories:", error);
    return NextResponse.json(
      { success: false, message: getErrorMessage(error, "Error fetching categories") },
      { status: 500 }
    );
  }
}

/** Below the ones that were put in order with the arrows. As long as none was, the newest one stays first. */
async function nextPriority(parentId: string | null): Promise<number> {
  const siblings: Array<{ priority?: number | null }> = await db.orm.public.Category.where({ parentId, isDelete: false })
    .select("priority")
    .all();
  const highest = Math.max(0, ...siblings.map((cat) => cat.priority ?? 0));
  return highest && highest + 1;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    const parsed = categorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: "All field are required",
          errors: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { slug } = parsed.data;

    const existing = await db.orm.public.Category.where({ slug }).first();
    if (existing) {
      return NextResponse.json(
        {
          success: false,
          message: `"${existing.name}" already has this slug${
            existing.isDelete ? " (it is in the trash)" : existing.status ? "" : " (it is turned off)"
          }`,
          existing,
        },
        { status: 409 }
      );
    }

    let level = 0;
    let path: string[] = [];

    if (body.parentId) {
      const parent = await db.orm.public.Category.first({ id: body.parentId });
      if (!parent) {
        throw new Error("Parent category not found");
      }
      level = (parent.level || 0) + 1;
      path = [...(parent.path || []), parent.id];
    }

    const category = await db.orm.public.Category.create({
      name: body.name,
      slug: body.slug,
      parentId: body.parentId || null,
      thumbnail: body.thumbnail || null,
      banner: body.banner || null,
      description: body.description || null,
      level,
      path,
      status: body.status !== undefined ? Boolean(body.status) : true,
      priority: parseInt(body.priority) || (await nextPriority(body.parentId || null)),
      isDelete: false,
    });

    return NextResponse.json(
      {
        success: true,
        message: "Category created successfully",
        data: category,
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    console.error("Category API Error:", error);
    return NextResponse.json(
      {
        success: false,
        message: getErrorMessage(error),
      },
      { status: 500 }
    );
  }
}
