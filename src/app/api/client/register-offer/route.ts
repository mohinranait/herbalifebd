import { NextResponse } from "next/server";
import { getOptionalAuthUser, isAdminUser } from "@/lib/authUser";
import { getAppSetting } from "@/lib/get-app-setting";
import { getErrorMessage } from "@/lib/orm-types";
import { registerOffer } from "@/lib/register-offer";
import { canUseRegisterOffer } from "@/lib/register-offer-use";

/** Whether the logged-in customer gets the discount for customers with an account. */
export async function GET() {
  try {
    const [user, settings] = await Promise.all([getOptionalAuthUser(), getAppSetting()]);
    const offer = registerOffer(settings);
    const eligible = Boolean(offer && user && !isAdminUser(user) && (await canUseRegisterOffer(offer, user.id)));
    return NextResponse.json({ success: true, data: { eligible } });
  } catch (error: unknown) {
    return NextResponse.json({ success: false, message: getErrorMessage(error) }, { status: 500 });
  }
}
