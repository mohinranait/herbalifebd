import { getOptionalAuthUser, isAdminUser } from "@/lib/authUser";
import { db } from "@/prisma/db";
import { MAX_REVIEW_LENGTH, hasReceivedProduct, normalizeRating } from "@/lib/comment-utils";
import { NextRequest, NextResponse } from "next/server";

// get all comments
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search");
    const isFeature = searchParams.get("isFeature");
    const status = searchParams.get("isApproved");
    const star = searchParams.get("rating");
    const productId = searchParams.get("productId");
    const page = parseInt(searchParams.get("page") || "1", 10);
    const requestedLimit = parseInt(searchParams.get("limit") || "10", 10);

    // The admin list shows phone numbers and reviews waiting for approval; a visitor gets neither
    const isAdmin = isAdminUser(await getOptionalAuthUser());
    const limit = isAdmin ? requestedLimit : Math.min(100, Math.max(1, requestedLimit || 10));

    let collection = db.orm.public.Comment;

    if (!isAdmin) {
      collection = collection.where({ isApproved: true });
    } else if (status !== null && status !== undefined) {
      collection = collection.where({ isApproved: status === "true" });
    }
    if (isFeature !== null && isFeature !== undefined) {
      collection = collection.where({ isFeature: isFeature === "true" });
    }
    if (star) {
      collection = collection.where({ rating: parseInt(star) });
    }
    if (productId) {
      collection = collection.where({ productId });
    }
    if (search) {
      collection = collection.where((c: any) => c.comment.ilike(`%${search}%`));
    }

    const total = await collection.count();

    const comments = await collection
      .include("product", (p: any) => p.select("id", "name", "slug", "thumbnail"))
      .include("user", (u: any) => (isAdmin ? u.select("id", "name", "phone") : u.select("id", "name")))
      .orderBy((c: any) => c.createdAt.desc())
      .offset((page - 1) * limit)
      .limit(limit)
      .all();

    const formattedComments = comments.map((c: any) => ({
      ...c,
      productId: c.product ? c.product : c.productId,
      userId: c.user ? c.user : c.userId,
    }));

    return NextResponse.json({
      data: formattedComments,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (error: any) {
    console.error("Error fetching comments:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to fetch comments" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const authUser = await getOptionalAuthUser();
    if (!authUser) {
      return NextResponse.json(
        { success: false, message: "রিভিউ দিতে লগইন করুন" },
        { status: 401 }
      );
    }

    const { productId, rating } = body;
    const comment = String(body.comment ?? "").trim().slice(0, MAX_REVIEW_LENGTH);
    if (!productId || !comment) {
      return NextResponse.json(
        { success: false, message: "Product ID and comment are required" },
        { status: 400 }
      );
    }

    const product = await db.orm.public.Product.first({ id: productId });
    if (!product) {
      return NextResponse.json(
        { success: false, message: "Product not found" },
        { status: 404 }
      );
    }

    const [received, earlier] = await Promise.all([
      hasReceivedProduct(authUser.id, productId),
      db.orm.public.Comment.where({ productId, userId: authUser.id }).first(),
    ]);
    if (!received) {
      return NextResponse.json(
        { success: false, message: "পণ্যটি হাতে পাওয়ার পর রিভিউ দিতে পারবেন" },
        { status: 403 }
      );
    }
    if (earlier) {
      return NextResponse.json(
        { success: false, message: "আপনি এই পণ্যের রিভিউ আগেই দিয়েছেন। সেটি পরিবর্তন করতে পারেন।" },
        { status: 409 }
      );
    }

    // Shown, and counted in the product's rating, once an admin approves it
    const savedComment = await db.orm.public.Comment.create({
      productId,
      userId: authUser.id,
      comment,
      rating: normalizeRating(rating),
      isApproved: false,
      isFeature: false,
    });

    return NextResponse.json(
      {
        success: true,
        message: "Successfully",
        data: savedComment,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("Comment API Error:", error);
    return NextResponse.json(
      {
        success: false,
        message: error?.message || "Internal Server Error",
      },
      { status: 500 }
    );
  }
}
