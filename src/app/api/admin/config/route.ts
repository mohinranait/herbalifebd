import { db } from "@/prisma/db";
import { isSocialProvider } from "@/lib/social-login";
import { SavedSocialLogin, SocialLoginInputError, changeSocialLogin, socialLoginForAdmin } from "@/lib/social-login-keys";
import { NextRequest, NextResponse } from "next/server";

const EMPTY = {
  email: { user: "", password: "", status: false },
  cloudinary: { name: "", key: "", secret: "", status: false },
};

/** The secrets of the login with Google and Facebook stay on the server. */
function forAdmin(config: Record<string, unknown> | null) {
  const saved = config?.socialLogin as SavedSocialLogin | null;
  return {
    ...config,
    socialLogin: { google: socialLoginForAdmin("google", saved), facebook: socialLoginForAdmin("facebook", saved) },
  };
}

// GET: Fetch the configuration
export async function GET() {
  try {
    let config = await db.orm.public.AppConfig.first();

    if (!config) {
      config = await db.orm.public.AppConfig.create(EMPTY);
    }

    return NextResponse.json(
      { success: true, data: forAdmin(config) },
      { status: 200 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: "Failed to fetch configuration" },
      { status: 500 }
    );
  }
}

// POST: Update the configuration
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { section, data, status } = body;

    let config = await db.orm.public.AppConfig.first();

    if (isSocialProvider(String(section))) {
      const provider = section as "google" | "facebook";
      const saved = (config?.socialLogin ?? {}) as SavedSocialLogin;
      const { value, warning } = await changeSocialLogin(provider, saved[provider], {
        ...(data ? { keys: data } : {}),
        ...(typeof status === "boolean" ? { status } : {}),
      });

      const socialLogin = { ...saved, [provider]: value };
      if (config) await db.orm.public.AppConfig.where({ id: config.id }).update({ socialLogin });
      else config = await db.orm.public.AppConfig.create({ ...EMPTY, socialLogin });

      return NextResponse.json({
        success: true,
        message: value.status ? "Saved. The button is on the login page." : "Saved. The button is not shown.",
        ...(warning ? { warning } : {}),
        data: forAdmin({ ...config, socialLogin }),
      });
    }

    const existingEmail = (config?.email as any) || {};
    const existingCloudinary = (config?.cloudinary as any) || {};

    const email =
      section === "email"
        ? {
            ...existingEmail,
            ...data,
            status: status !== undefined ? status : existingEmail.status,
          }
        : existingEmail;

    const cloudinary =
      section === "cloudinary"
        ? {
            ...existingCloudinary,
            ...data,
            status: status !== undefined ? status : existingCloudinary.status,
          }
        : existingCloudinary;

    if (!config) {
      config = await db.orm.public.AppConfig.create({
        email,
        cloudinary,
      });
    } else {
      await db.orm.public.AppConfig.where({ id: config.id }).update({
        email,
        cloudinary,
      });
      config = await db.orm.public.AppConfig.first({ id: config.id });
    }

    return NextResponse.json(
      {
        success: true,
        message: "Configuration updated successfully",
        data: forAdmin(config),
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch (error: any) {
    if (error instanceof SocialLoginInputError) {
      return NextResponse.json({ success: false, message: error.message }, { status: 400 });
    }
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to update configuration" },
      { status: 500 }
    );
  }
}
