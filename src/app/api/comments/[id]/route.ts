import { getOptionalAuthUser, isAdminUser } from "@/lib/authUser";
import { MAX_REVIEW_LENGTH, normalizeRating, recalculateProductRating } from "@/lib/comment-utils";
import { db } from "@/prisma/db";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(req.url);

    const productId = id;
    const accessMode = searchParams.get("accessMode") || "public";

    // Who is asking decides what they may see; the query string is not trusted for that
    const viewer = await getOptionalAuthUser();

    if (!productId) {
      return NextResponse.json(
        { success: false, message: "Product ID is required" },
        { status: 400 }
      );
    }

    let collection = db.orm.public.Comment.where({ productId });

    if (accessMode === "auth" && viewer) {
      collection = collection.where({ userId: viewer.id });
    } else if (accessMode === "admin" && isAdminUser(viewer)) {
      // Admin sees all
    } else {
      collection = collection.where({ isApproved: true });
    }

    const limit = Math.min(200, Math.max(1, parseInt(searchParams.get("limit") || "100", 10) || 100));

    const comments = await collection
      .include("user", (u: any) => u.select("id", "name"))
      .orderBy((c: any) => c.createdAt.desc())
      .limit(limit)
      .all();

    const formatted = comments.map((c: any) => ({
      ...c,
      userId: c.user ? c.user : c.userId,
    }));

    return NextResponse.json(
      {
        success: true,
        message: "Successfully",
        data: formatted,
      },
      { status: 200 }
    );
  } catch (error: any) {
    return NextResponse.json(
      {
        success: false,
        message: error?.message || "Failed to fetch comments",
      },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const body = await req.json();
    const { id } = await params;

    const authUser = await getOptionalAuthUser();
    if (!authUser) {
      return NextResponse.json(
        { success: false, message: "Unauthorized access" },
        { status: 401 }
      );
    }

    const existComment = await db.orm.public.Comment.first({ id });
    if (!existComment) {
      return NextResponse.json(
        { success: false, message: "Comment not found" },
        { status: 404 }
      );
    }

    const isModerator = isAdminUser(authUser);
    const comment =
      body.comment !== undefined ? String(body.comment ?? "").trim().slice(0, MAX_REVIEW_LENGTH) : existComment.comment;
    if (!comment) {
      return NextResponse.json({ success: false, message: "Comment is required" }, { status: 400 });
    }

    if (!isModerator && authUser.id !== existComment.userId) {
      return NextResponse.json(
        { success: false, message: "Can't update comments without permission" },
        { status: 403 }
      );
    }

    await db.orm.public.Comment.where({ id }).update({
      comment,
      rating: body.rating !== undefined ? normalizeRating(body.rating, existComment.rating ?? 5) : existComment.rating,
      // Approving and featuring is moderation. What a customer changes has to be approved again,
      // or anything could be written into a review that is already shown
      isApproved: isModerator
        ? body.isApproved !== undefined ? Boolean(body.isApproved) : existComment.isApproved
        : false,
      isFeature: isModerator && body.isFeature !== undefined ? Boolean(body.isFeature) : existComment.isFeature,
    });

    await recalculateProductRating(existComment.productId);

    const updated = await db.orm.public.Comment.first({ id });

    return NextResponse.json(
      {
        success: true,
        message: "Successfully",
        data: updated,
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error("Update comment Error:", error);
    return NextResponse.json(
      {
        success: false,
        message: error?.message || "Internal Server Error",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const authUser = await getOptionalAuthUser();
    if (!authUser) {
      return NextResponse.json(
        { success: false, message: "Unauthorized access" },
        { status: 401 }
      );
    }

    const comment = await db.orm.public.Comment.first({ id });
    if (!comment) {
      return NextResponse.json(
        {
          success: false,
          message: "Comment not found",
        },
        { status: 404 }
      );
    }

    if (!isAdminUser(authUser) && authUser.id !== comment.userId) {
      return NextResponse.json(
        { success: false, message: "Can't delete comments without permission" },
        { status: 403 }
      );
    }

    await db.orm.public.Comment.where({ id }).delete();
    await recalculateProductRating(comment.productId);

    return NextResponse.json(
      {
        success: true,
        message: "comment deleted successfully",
        data: comment,
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error("Delete comment Error:", error);
    return NextResponse.json(
      {
        success: false,
        message: error?.message || "Internal Server Error",
      },
      { status: 500 }
    );
  }
}
