import { NextResponse } from "next/server";
import { socialLoginOn } from "@/lib/social-login-keys";

// Asked for with every visit: the admin may switch them on and off
export const dynamic = "force-dynamic";

/** Which of the two login buttons to show. */
export async function GET() {
  const [google, facebook] = await Promise.all([socialLoginOn("google"), socialLoginOn("facebook")]);
  return NextResponse.json({ success: true, data: { google, facebook } });
}
