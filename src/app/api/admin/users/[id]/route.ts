import { userSchema } from "@/components/validations/user.schema";
import { OrmFieldAccessor, getErrorMessage } from "@/lib/orm-types";
import { PHONE_MESSAGE, normalizePhone } from "@/lib/phone";
import { db } from "@/prisma/db";
import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getOptionalAuthUser } from "@/lib/authUser";
import { z } from "zod";

const passwordOnlySchema = z.object({
  password: z.string().trim().min(6, "Password must be at least 6 characters"),
});

const stripPassword = (user: Record<string, unknown>) => {
  const { password: omittedPassword, ...userWithoutPass } = user;
  void omittedPassword;
  return userWithoutPass;
};

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const existingUser = (await db.orm.public.User.first({ id })) as Record<string, unknown> | null;
    if (!existingUser) {
      return NextResponse.json(
        {
          success: false,
          message: "User not found",
        },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Successfully",
        data: stripPassword(existingUser),
      },
      { status: 200 }
    );
  } catch (error: unknown) {
    console.error("Get User Error:", error);
    return NextResponse.json(
      {
        success: false,
        message: getErrorMessage(error),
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
    const body = (await req.json()) as Record<string, unknown>;
    const { id } = await params;

    const requester = await getOptionalAuthUser();
    const isAdmin = requester?.role === "Admin";

    const isPasswordOnly =
      body.password !== undefined &&
      body.name === undefined &&
      body.phone === undefined &&
      body.role === undefined &&
      body.status === undefined;

    if (body.password !== undefined && String(body.password).trim() !== "" && !isAdmin) {
      return NextResponse.json(
        {
          success: false,
          message: "Forbidden: only admins can reset user password here",
        },
        { status: 403 }
      );
    }

    const existingUser = (await db.orm.public.User.first({ id })) as Record<string, unknown> | null;
    if (!existingUser) {
      return NextResponse.json(
        {
          success: false,
          message: "User not found",
        },
        { status: 404 }
      );
    }

    if (isPasswordOnly) {
      const parsedPassword = passwordOnlySchema.safeParse(body);
      if (!parsedPassword.success) {
        return NextResponse.json(
          {
            success: false,
            message: parsedPassword.error.errors[0]?.message || "Invalid password",
            errors: parsedPassword.error.flatten().fieldErrors,
          },
          { status: 400 }
        );
      }

      const salt = bcrypt.genSaltSync(10);
      const hashedPassword = bcrypt.hashSync(parsedPassword.data.password, salt);

      await db.orm.public.User.where({ id }).update({
        password: hashedPassword,
      });

      const updatedUser = (await db.orm.public.User.first({ id })) as Record<string, unknown>;
      return NextResponse.json(
        {
          success: true,
          message: "Password updated successfully",
          data: stripPassword(updatedUser),
        },
        { status: 200 }
      );
    }

    const parsed = userSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Validation failed",
          errors: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { password: nextPassword } = parsed.data;
    let phone = parsed.data.phone || undefined;

    if (!phone && existingUser.phone) {
      return NextResponse.json({ success: false, message: "Phone field is required" }, { status: 400 });
    }

    // Someone who came with Google or Facebook has no number yet: they may add it, once
    const addsPhone = !isAdmin && phone && !existingUser.phone;
    if (addsPhone) {
      phone = normalizePhone(phone) ?? undefined;
      if (!phone) return NextResponse.json({ success: false, message: PHONE_MESSAGE }, { status: 400 });
    }

    if (!isAdmin && !addsPhone && phone && phone !== existingUser.phone) {
      return NextResponse.json(
        {
          success: false,
          message: "Forbidden: only admins can change phone numbers",
        },
        { status: 403 }
      );
    }

    if (phone && phone !== existingUser.phone) {
      const duplicate = await db.orm.public.User
        .where({ phone })
        .where((u: OrmFieldAccessor) => u.id.neq(id))
        .first();

      if (duplicate) {
        return NextResponse.json(
          {
            success: false,
            message: isAdmin ? "Phone already exists" : "এই মোবাইল নম্বরে আগে থেকেই একটি অ্যাকাউন্ট আছে",
          },
          { status: 409 }
        );
      }
    }

    let password: string | undefined;
    if (isAdmin && nextPassword && nextPassword.trim()) {
      const salt = bcrypt.genSaltSync(10);
      password = bcrypt.hashSync(nextPassword.trim(), salt);
    }

    await db.orm.public.User.where({ id }).update({
      name: parsed.data.name,
      // Only an admin may change phone, role, or status; customers edit just their own name
      ...(phone ? { phone } : {}),
      role: isAdmin && body.role !== undefined ? body.role : existingUser.role,
      status: isAdmin && body.status !== undefined ? body.status : existingUser.status,
      ...(password ? { password } : {}),
    });

    const updatedUser = (await db.orm.public.User.first({ id })) as Record<string, unknown>;

    return NextResponse.json(
      {
        success: true,
        message: "User updated successfully",
        data: stripPassword(updatedUser),
      },
      { status: 200 }
    );
  } catch (error: unknown) {
    console.error("Update User Error:", error);
    return NextResponse.json(
      {
        success: false,
        message: getErrorMessage(error),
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

    const user = (await db.orm.public.User.first({ id })) as Record<string, unknown> | null;
    if (!user) {
      return NextResponse.json(
        {
          success: false,
          message: "User not found",
        },
        { status: 404 }
      );
    }

    await db.orm.public.User.where({ id }).delete();

    return NextResponse.json(
      {
        success: true,
        message: "User deleted successfully",
        data: stripPassword(user),
      },
      { status: 200 }
    );
  } catch (error: unknown) {
    console.error("Delete User Error:", error);
    return NextResponse.json(
      {
        success: false,
        message: getErrorMessage(error),
      },
      { status: 500 }
    );
  }
}
