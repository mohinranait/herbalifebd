import { db } from "@/prisma/db";
import { trackServerEvent } from "@/lib/server-tracking";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") || "";
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "10");
    const skip = (page - 1) * limit;

    let collection = db.orm.public.RequestQuote;

    if (search) {
      collection = collection.where((rq: any) => rq.name.ilike(`%${search}%`));
    }

    const quotes = await collection
      .include("product", (p: any) => p.select("id", "name", "slug", "thumbnail"))
      .orderBy((rq: any) => rq.createdAt.desc())
      .offset(skip)
      .limit(limit)
      .all();

    const formatted = quotes.map((rq: any) => ({
      ...rq,
      productId: rq.product ? rq.product : rq.productId,
      location: {
        address: rq.address,
        zipCode: rq.zipCode,
        district: rq.district,
      },
      request: {
        name: rq.name,
        whatsappNumber: rq.whatsappNumber,
        phone: rq.phone,
      },
    }));

    return NextResponse.json({
      success: true,
      data: formatted,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "An unknown error occurred" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    const result = await db.orm.public.RequestQuote.create({
      productId: body.productId || null,
      address: body.location?.address || body.address || null,
      zipCode: body.location?.zipCode || body.zipCode || null,
      district: body.location?.district || body.district || null,
      name: body.request?.name || body.name || null,
      whatsappNumber: body.request?.whatsappNumber || body.whatsappNumber || null,
      phone: body.request?.phone || body.phone || null,
      quantity: body.quantity ? parseInt(body.quantity) : null,
      notes: body.notes || null,
    });

    const qty = body.quantity ? parseInt(body.quantity) || 1 : 1;
    let productName = "Request Quote";
    let unitPrice = 0;
    if (body.productId) {
      try {
        const prod = await db.orm.public.Product.first({ id: body.productId });
        if (prod) {
          productName = prod.name || productName;
          unitPrice = Math.max(0, (Number(prod.price) || 0) - (Number(prod.discountPrice) || 0));
        }
      } catch {
        // ignore lookup failure
      }
    }
    const leadValue = unitPrice > 0 ? unitPrice * qty : undefined;

    await trackServerEvent({
      eventKey: "lead",
      metaEventName: "Lead",
      ga4EventName: "generate_lead",
      eventId: `quote_${result.id}`,
      contentName: productName,
      ...(leadValue ? { value: leadValue, currency: "BDT" } : {}),
      userData: {
        fullName: body.request?.name || body.name || null,
        phone: body.request?.phone || body.phone || null,
        address: body.location?.address || body.address || null,
        city: body.location?.district || body.district || null,
        postalCode: body.location?.zipCode || body.zipCode || null,
      },
      items: body.productId
        ? [
            {
              id: String(body.productId),
              name: productName,
              quantity: qty,
              price: unitPrice,
            },
          ]
        : undefined,
    });

    return NextResponse.json(
      {
        success: true,
        message: "Request quote created successfully",
        data: result,
      },
      { status: 201 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "An unknown error occurred" },
      { status: 500 }
    );
  }
}
