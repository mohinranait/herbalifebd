import { contactFormSchema } from "@/components/validations/contact";
import { getOptionalAuthUser } from "@/lib/authUser";
import { clientIp, takeAttempt, tooManyAttempts } from "@/lib/rate-limit";
import { trackServerEvent } from "@/lib/server-tracking";
import { db } from "@/prisma/db";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    const parsed = contactFormSchema.safeParse(body);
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

    const attempt = takeAttempt([{ key: `contact:${clientIp(req)}`, max: 5, minutes: 10 }]);
    if (attempt.retryMinutes) return tooManyAttempts(attempt.retryMinutes, "অনেকগুলো মেসেজ পাঠানো হয়েছে।");

    const contact = await db.orm.public.Contact.create({
      fullName: body.fullName || null,
      email: body.email || null,
      phone: body.phone || null,
      orderNumber: body.orderNumber || null,
      subject: body.subject || null,
      message: body.message || null,
    });

    await trackServerEvent({
      eventKey: "lead",
      metaEventName: "Contact",
      ga4EventName: "generate_lead",
      eventId: `contact_${contact.id}`,
      contentName: body.subject || "Contact Form",
      userData: {
        fullName: body.fullName || null,
        email: body.email || null,
        phone: body.phone || null,
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: "Successfully",
        data: contact,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("Contact API Error:", error);
    return NextResponse.json(
      {
        success: false,
        message: error?.message || "Internal Server Error",
      },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  try {
    const authUser = await getOptionalAuthUser();

    const userId = authUser?.id;
    if (!userId || authUser.role !== "Admin") {
      return NextResponse.json(
        { success: false, message: "Unauthorized: Invalid token" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search");
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "10", 10);

    let collection = db.orm.public.Contact;

    if (search) {
      collection = collection.where((c: any) => c.fullName.ilike(`%${search}%`));
    }

    const total = await collection.count();

    const contacts = await collection
      .orderBy((c: any) => c.createdAt.desc())
      .offset((page - 1) * limit)
      .limit(limit)
      .all();


    return NextResponse.json({
      data: contacts,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (error: any) {
    console.error("Error fetching contacts:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to fetch contacts" },
      { status: 500 }
    );
  }
}
