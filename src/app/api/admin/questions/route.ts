import { db } from "@/prisma/db";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    const [questions, products] = await Promise.all([
      db.orm.public.ProductQuestion
        .orderBy((q: Record<string, { desc: () => unknown }>) => q.createdAt.desc())
        .all(),
      db.orm.public.Product.select("id", "name", "slug").all(),
    ]);

    const productMap = new Map(
      (products as Array<{ id: string; name: string; slug: string }>).map((p) => [
        String(p.id),
        p,
      ])
    );

    const enriched = (questions as Array<Record<string, unknown>>).map((q) => ({
      ...q,
      product: productMap.get(String(q.productId)) || null,
    }));

    return NextResponse.json({ success: true, data: enriched });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to load questions";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}
