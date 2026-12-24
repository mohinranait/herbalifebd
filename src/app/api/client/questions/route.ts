import { db } from "@/prisma/db";
import { getOptionalAuthUser } from "@/lib/authUser";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  try {
    const productId = req.nextUrl.searchParams.get("productId")?.trim();
    if (!productId) {
      return NextResponse.json(
        { success: false, message: "productId is required" },
        { status: 400 }
      );
    }

    const limitParam = parseInt(req.nextUrl.searchParams.get("limit") || "50", 10);
    const limit = Number.isFinite(limitParam) ? Math.min(200, Math.max(1, limitParam)) : 50;

    // Everyone can read this: the phone number of who asked stays out
    const questions = await db.orm.public.ProductQuestion
      .where({ productId, isPublished: true })
      .select("id", "productId", "userName", "question", "answer", "answeredAt", "isPublished", "createdAt")
      .orderBy((q: Record<string, { desc: () => unknown }>) => q.createdAt.desc())
      .limit(limit)
      .all();

    return NextResponse.json({
      success: true,
      data: questions,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to load questions";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const productId = String(body.productId || "").trim();
    const userName = String(body.userName || "").trim();
    const userPhone = body.userPhone ? String(body.userPhone).trim() : null;
    const question = String(body.question || "").trim();

    if (!productId) {
      return NextResponse.json({ success: false, message: "Product ID is required" }, { status: 400 });
    }
    if (!userName || userName.length < 2) {
      return NextResponse.json({ success: false, message: "আপনার নাম লিখুন" }, { status: 400 });
    }
    if (!question || question.length < 4) {
      return NextResponse.json({ success: false, message: "আপনার প্রশ্নটি বিস্তারিত লিখুন" }, { status: 400 });
    }

    const product = await db.orm.public.Product.where({ id: productId }).first();
    if (!product) {
      return NextResponse.json({ success: false, message: "Product not found" }, { status: 404 });
    }

    const authUser = await getOptionalAuthUser();

    const created = await db.orm.public.ProductQuestion.create({
      productId,
      userId: authUser?.id || null,
      userName,
      userPhone,
      question,
      answer: null,
      answeredAt: null,
      isPublished: true,
    });

    return NextResponse.json(
      {
        success: true,
        message: "আপনার প্রশ্নটি সফলভাবে জমা হয়েছে!",
        data: created,
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to submit question";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}
