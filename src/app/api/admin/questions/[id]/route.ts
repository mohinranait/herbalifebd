import { db } from "@/prisma/db";
import { NextRequest, NextResponse } from "next/server";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();

    const existing = await db.orm.public.ProductQuestion.where({ id }).first();
    if (!existing) {
      return NextResponse.json({ success: false, message: "Question not found" }, { status: 404 });
    }

    const answer =
      body.answer !== undefined
        ? body.answer
          ? String(body.answer).trim()
          : null
        : existing.answer;

    await db.orm.public.ProductQuestion.where({ id }).update({
      answer,
      answeredAt: answer ? new Date() : null,
      // The first answer also shows the question; one that was hidden later stays hidden
      isPublished:
        body.isPublished !== undefined
          ? Boolean(body.isPublished)
          : existing.isPublished || Boolean(answer && !existing.answer),
    });

    const updated = await db.orm.public.ProductQuestion.where({ id }).first();

    return NextResponse.json({
      success: true,
      message: "Question updated successfully",
      data: updated,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to update question";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const existing = await db.orm.public.ProductQuestion.where({ id }).first();
    if (!existing) {
      return NextResponse.json({ success: false, message: "Question not found" }, { status: 404 });
    }

    await db.orm.public.ProductQuestion.where({ id }).delete();
    return NextResponse.json({ success: true, message: "Question deleted successfully" });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to delete question";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}
