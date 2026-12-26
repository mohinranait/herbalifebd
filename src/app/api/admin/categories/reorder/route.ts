import { byPriority } from "@/lib/category-order";
import { OrmFieldAccessor, getErrorMessage } from "@/lib/orm-types";
import { db } from "@/prisma/db";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const orderSchema = z.object({ ids: z.array(z.string()).min(1).max(1000) });

type CategoryRow = { id: string; parentId?: string | null; priority?: number | null };

/**
 * Saves the order of the main categories as priority 1, 2, 3…
 * `ids` may be a part of them (the list was filtered): these change places among
 * themselves, and the ones that are not in it stay where they are.
 */
export async function PATCH(req: NextRequest) {
  try {
    const parsed = orderSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ success: false, message: "The new order is missing" }, { status: 400 });
    }

    const rows: CategoryRow[] = await db.orm.public.Category.where({ isDelete: false })
      .select("id", "parentId", "priority")
      .orderBy((c: OrmFieldAccessor) => c.createdAt.desc())
      .all();
    const mains = rows.filter((cat) => !cat.parentId).sort(byPriority);

    const byId = new Map(mains.map((cat) => [cat.id, cat]));
    const wanted = [...new Set(parsed.data.ids)].filter((id) => byId.has(id));
    if (wanted.length === 0) {
      return NextResponse.json({ success: false, message: "Category not found" }, { status: 404 });
    }

    const moving = new Set(wanted);
    const nextWanted = wanted.values();
    const data = mains.map((cat, index) => ({
      id: moving.has(cat.id) ? nextWanted.next().value! : cat.id,
      priority: index + 1,
    }));

    await Promise.all(
      data
        .filter(({ id, priority }) => byId.get(id)?.priority !== priority)
        .map(({ id, priority }) => db.orm.public.Category.where({ id }).update({ priority }))
    );

    return NextResponse.json({ success: true, message: "Category order saved", data });
  } catch (error: unknown) {
    console.error("Category order error:", error);
    return NextResponse.json({ success: false, message: getErrorMessage(error) }, { status: 500 });
  }
}
