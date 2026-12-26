import { db } from "@/prisma/db";
import { getErrorMessage } from "@/lib/orm-types";
import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);

    const search = searchParams.get("search") || "";
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "10");
    const status = searchParams.get("status");
    const role = searchParams.get("role");

    const skip = (page - 1) * limit;

    let collection = db.orm.public.User;

    if (status) {
      collection = collection.where({ status });
    }
    if (role) {
      collection = collection.where({ role });
    }
    if (search) {
      collection = collection.where((u: { name: { ilike: (p: string) => unknown } }) =>
        u.name.ilike(`%${search}%`)
      );
    }

    const [total, users] = await Promise.all([
      collection.count(),
      collection
        .select("id", "name", "phone", "email", "role", "status", "createdAt", "updatedAt")
        .orderBy((u: { createdAt: { desc: () => unknown } }) => u.createdAt.desc())
        .offset(skip)
        .limit(limit)
        .all(),
    ]);


    return NextResponse.json({
      success: true,
      data: users,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (error: unknown) {
    return NextResponse.json(
      { success: false, message: getErrorMessage(error, "Error fetching users") },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { name, phone, password, role, status } = body;

    if (!name || !phone || !password) {
      return NextResponse.json(
        { success: false, message: "Name, phone, and password are required" },
        { status: 400 }
      );
    }

    const existing = await db.orm.public.User.where({ phone }).first();
    if (existing) {
      return NextResponse.json(
        { success: false, message: "Phone already exists" },
        { status: 409 }
      );
    }

    const salt = bcrypt.genSaltSync(10);
    const hashedPassword = bcrypt.hashSync(password, salt);

    const user = await db.orm.public.User.create({
      name,
      phone,
      password: hashedPassword,
      role: role || "User",
      status: status || "Active",
    });

    const { password: omittedPassword, ...userWithoutPass } = user as Record<string, unknown>;
    void omittedPassword;

    return NextResponse.json(
      {
        success: true,
        message: "User created successfully",
        data: userWithoutPass,
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    console.error("User API Error:", error);
    return NextResponse.json(
      {
        success: false,
        message: getErrorMessage(error),
      },
      { status: 500 }
    );
  }
}
