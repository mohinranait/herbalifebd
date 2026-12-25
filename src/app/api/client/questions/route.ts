import { db } from "@/prisma/db";
import { getOptionalAuthUser } from "@/lib/authUser";
import { clientIp, takeAttempt, tooManyAttempts } from "@/lib/rate-limit";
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
    const userName = String(body.userName || "").trim().slice(0, 60);
    const userPhone = body.userPhone ? String(body.userPhone).trim().slice(0, 20) : null;
    const question = String(body.question || "").trim().slice(0, 1000);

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

    const attempt = takeAttempt([{ key: `question:${clientIp(req)}`, max: 5, minutes: 10 }]);
    if (attempt.retryMinutes) return tooManyAttempts(attempt.retryMinutes, "অনেকগুলো প্রশ্ন পাঠানো হয়েছে।");

    const authUser = await getOptionalAuthUser();

    const created = await db.orm.public.ProductQuestion.create({
      productId,
      userId: authUser?.id || null,
      userName,
      userPhone,
      question,
      answer: null,
      answeredAt: null,
      // Anyone can write anything here: shown once the admin answers it
      isPublished: false,
    });

    return NextResponse.json(
      {
        success: true,
        message: "আপনার প্রশ্নটি জমা হয়েছে। উত্তর দেওয়া হলে এখানে দেখতে পাবেন।",
        data: created,
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to submit question";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}
