import { appSettingsSchema } from "@/components/validations/app-setting";
import { getOptionalAuthUser, isAdminUser } from "@/lib/authUser";
import { sanitizeSettingsForPublic } from "@/lib/tracking-sanitize";
import type { IAppSettings } from "@/models/app-setting";
import { db } from "@/prisma/db";
import { NextRequest, NextResponse } from "next/server";

// GET - Fetch Settings (strips server-side tracking secrets for non-admin visitors)
export async function GET() {
  try {
    let settings = await db.orm.public.AppSetting.first();

    if (!settings) {
      settings = await db.orm.public.AppSetting.create({
        siteName: "My Ecommerce",
        contactEmail: "admin@yourstore.com",
      });
    }

    const requester = await getOptionalAuthUser();
    const isAdmin = isAdminUser(requester);

    return NextResponse.json(
      isAdmin ? settings : sanitizeSettingsForPublic(settings as unknown as IAppSettings)
    );
  } catch (error: unknown) {
    console.error("Fetch settings error:", error);
    return NextResponse.json(
      { error: "Failed to fetch settings" },
      { status: 500 }
    );
  }
}

// PATCH - Update Settings (Auto-reloaded for schema changes)
export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const validatedData = appSettingsSchema.parse(body);

    const existing = await db.orm.public.AppSetting.first();
    let updated;

    if (existing) {
      const existingTracking = (existing.tracking as Record<string, unknown> | null) || {};
      const nextTracking = validatedData.tracking
        ? {
            ...existingTracking,
            ...validatedData.tracking,
          }
        : existing.tracking;

      await db.orm.public.AppSetting.where({ id: existing.id }).update({
        ...validatedData,
        ...(nextTracking !== undefined ? { tracking: nextTracking } : {}),
      });
      updated = await db.orm.public.AppSetting.first({ id: existing.id });
    } else {
      updated = await db.orm.public.AppSetting.create({
        ...validatedData,
      });
    }

    return NextResponse.json({
      success: true,
      message: "Settings updated successfully",
      data: updated,
    });
  } catch (error: unknown) {
    console.error("Update settings error:", error);
    const err = error as { errors?: unknown; message?: string };
    return NextResponse.json(
      {
        error: err.errors || err.message || "Failed to update settings",
      },
      { status: 400 }
    );
  }
}
