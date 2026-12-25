import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { unlink, writeFile } from "fs/promises";
import path from "path";
import os from "os";

import { v2 as cloudinary } from "cloudinary";
import { applyCloudinaryConfig } from "@/lib/loudinary";
import { db } from "@/prisma/db";
import { getOptionalAuthUser } from "@/lib/authUser";

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File;

    if (!file) {
      return NextResponse.json(
        { success: false, message: "Invalid filed", error: "No file provided" },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = new Uint8Array(bytes);

    await applyCloudinaryConfig();

    const tempFilePath = path.join(os.tmpdir(), `${randomUUID()}${path.extname(file.name)}`);
    let result;
    try {
      await writeFile(tempFilePath, buffer);
      result = await cloudinary.uploader.upload(tempFilePath, {
        folder: "celi-app",
      });
    } finally {
      await unlink(tempFilePath).catch(() => {});
    }

    const { format, width, height, bytes: iBytes, secure_url, public_id } = result;

    const newMedia = await db.orm.public.Media.create({
      fileUrl: secure_url,
      width,
      height,
      extension: format,
      size: iBytes,
      public_id,
      secure_url,
    });

    return NextResponse.json({
      success: true,
      payload: {
        file: newMedia,
      },
    });
  } catch (error) {
    console.error("Upload error:", error);
    return NextResponse.json(
      { success: false, error: "Upload failed" },
      { status: 500 }
    );
  }
}

// Get all images API
export async function GET(request: NextRequest) {
  try {
    await applyCloudinaryConfig();
    const decoded = await getOptionalAuthUser();

    const userId = decoded?.id;
    if (!userId) {
      return NextResponse.json(
        { success: false, message: "Unauthorized: Invalid token" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "10");
    const skip = (page - 1) * limit;

    const [total, medias] = await Promise.all([
      db.orm.public.Media.count(),
      db.orm.public.Media
        .orderBy((m: { createdAt: { desc: () => unknown } }) => m.createdAt.desc())
        .offset(skip)
        .limit(limit)
        .all(),
    ]);


    return NextResponse.json({
      success: true,
      statusCode: 200,
      data: {
        medias: medias,
      },
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (error) {
    console.error("GET /api/media error:", error);
    return NextResponse.json(
      { success: false, message: "Internal Server Error" },
      { status: 500 }
    );
  }
}
