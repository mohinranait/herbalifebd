import { NextRequest, NextResponse } from "next/server";
import { testMetaCapiConnection } from "@/lib/server-tracking";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      pixelId?: string;
      accessToken?: string;
      testEventCode?: string;
    };

    const outcome = await testMetaCapiConnection(body);

    return NextResponse.json(
      {
        success: outcome.ok,
        status: outcome.status,
        data: outcome.result,
      },
      { status: outcome.ok ? 200 : 400 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to test Meta CAPI";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}
