import { db } from "@/prisma/db";
import { computeEffectivePrice } from "@/lib/pricing";
import { priceOrNull, wholeNumber } from "@/lib/product-input";
import { measurementColumns } from "@/lib/product-measurements";
import { productSlug } from "@/lib/slug";
import { withCategoryAndBrand } from "@/lib/storefront-data";
import { savedSku, skuProblem } from "@/lib/variation-skus";
import { OrmFieldAccessor, OrmIncludeBuilder, getErrorMessage } from "@/lib/orm-types";
import { NextRequest, NextResponse } from "next/server";

// What the table of the admin panel shows. The long texts stay out: with them the answer of the
// database came in several trips instead of one.
const LIST_FIELDS = [
  "id",
  "name",
  "slug",
  "gallery",
  "price",
  "discountPrice",
  "discountParcent",
  "productType",
  "categoryId",
  "brandId",
  "resellerId",
  "resellerCode",
  "stock",
  "trackStock",
  "isFreeShipping",
  "isFeatured",
  "status",
  "totalSold",
  "totalReviews",
  "ratingsAverage",
  "createdAt",
] as const;

type ListRow = { id: string; categoryId?: string | null; brandId?: string | null; resellerId?: string | null };

function computeProductEffectivePrice(
  productType: string | undefined,
  price: number | null | undefined,
  discountPrice: number | null | undefined,
  discountParcent: number | null | undefined,
  variations: Array<{ price?: number | string | null; offerPriceFixed?: number | string | null; offerPriceParcent?: number | string | null }> | undefined
): number {
  if (productType === "variant" && Array.isArray(variations) && variations.length > 0) {
    const prices = variations.map(
      (v) =>
        computeEffectivePrice(
          Number(v.price) || 0,
          Number(v.offerPriceFixed) || 0,
          Number(v.offerPriceParcent) || 0
        ).finalPrice
    );
    return Math.min(...prices);
  }
  return computeEffectivePrice(price, discountPrice, discountParcent).finalPrice;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { productType, variations, stock, categoryId, brandId, category, brand } = body;

    let productStock = wholeNumber(stock);
    if (productType === "variant" && Array.isArray(variations)) {
      productStock = variations.reduce(
        (acc: number, varient: { stock: number }) => acc + wholeNumber(varient.stock),
        0
      );
    }
    const slug = productSlug(body.slug, body.name);

    const catId = categoryId || (typeof category === "object" ? category?.id : category) || null;
    const brId = brandId || (typeof brand === "object" ? brand?.id : brand) || null;

    const existing = await db.orm.public.Product.where({ slug }).first();
    if (existing) {
      return NextResponse.json(
        {
          success: false,
          error: "Slug already exists. Please choose a different slug.",
        },
        { status: 409 }
      );
    }

    const problem =
      productType === "variant" && Array.isArray(variations) ? await skuProblem(variations) : null;
    if (problem) {
      return NextResponse.json({ success: false, error: problem }, { status: 409 });
    }

    const newProduct = await db.orm.public.Product.create({
      name: body.name,
      slug,
      videoUrl: body.videoUrl || null,
      shortDescription: body.shortDescription || null,
      description: body.description || null,
      thumbnail: body.thumbnail || null,
      gallery: Array.isArray(body.gallery) ? body.gallery : [],
      price: body.price !== undefined ? parseFloat(body.price) : null,
      discountPrice: body.discountPrice !== undefined ? parseFloat(body.discountPrice) : null,
      discountParcent: body.discountParcent !== undefined ? parseFloat(body.discountParcent) : null,
      effectivePrice: computeProductEffectivePrice(
        productType || "single",
        body.price !== undefined ? parseFloat(body.price) : null,
        body.discountPrice !== undefined ? parseFloat(body.discountPrice) : null,
        body.discountParcent !== undefined ? parseFloat(body.discountParcent) : null,
        variations
      ),
      costPrice: priceOrNull(body.costPrice),
      productType: productType || "single",
      selectedAttributes: body.selectedAttributes || null,
      categoryId: catId,
      brandId: brId,
      resellerId: body.resellerId || null,
      resellerCode: body.resellerCode?.trim() || null,
      stock: productStock,
      trackStock: body.trackStock !== undefined ? Boolean(body.trackStock) : true,
      // The form sends these under "shipping"
      ...measurementColumns(body),
      ...measurementColumns(body.shipping),
      isFreeShipping: body.shipping?.isFreeShipping !== undefined ? Boolean(body.shipping.isFreeShipping) : Boolean(body.isFreeShipping),
      seoTitle: body.seo?.title || null,
      seoDescription: body.seo?.description || null,
      seoKeywords: Array.isArray(body.seo?.keywords) ? body.seo.keywords : [],
      tags: Array.isArray(body.tags) ? body.tags : [],
      isFeatured: body.isFeatured !== undefined ? Boolean(body.isFeatured) : false,
      isDelete: false,
      status: body.status !== undefined ? Boolean(body.status) : true,
    });

    if (productType === "variant" && Array.isArray(variations)) {
      try {
        for (const v of variations) {
          await db.orm.public.ProductVariation.create({
            productId: newProduct.id,
            name: v.name || "",
            price: v.price ? parseFloat(v.price) : 0,
            offerPriceFixed: v.offerPriceFixed ? parseFloat(v.offerPriceFixed) : null,
            offerPriceParcent: v.offerPriceParcent ? parseFloat(v.offerPriceParcent) : null,
            costPrice: priceOrNull(v.costPrice),
            sku: savedSku(v),
            barcode: v.barcode || null,
            stock: wholeNumber(v.stock),
            lowStockAlert: v.lowStockAlert ? parseInt(v.lowStockAlert) : 5,
            images: Array.isArray(v.images) ? v.images : [],
            attributeConfig: v.attributeConfig || null,
            ...measurementColumns(v),
            isDefault: Boolean(v.isDefault),
          });
        }
      } catch (variationError) {
        // Leave no product behind that has only some of its variations
        await Promise.allSettled([
          db.orm.public.ProductVariation.where({ productId: newProduct.id }).deleteAndCount(),
          db.orm.public.Product.where({ id: newProduct.id }).delete(),
        ]);
        throw variationError;
      }
    }

    const createdProduct = await db.orm.public.Product
      .where({ id: newProduct.id })
      .include("variations", (v: OrmIncludeBuilder) => v.all())
      .include("category", (c: OrmIncludeBuilder) => c.select("id", "name", "slug"))
      .include("brand", (b: OrmIncludeBuilder) => b.select("id", "name", "slug"))
      .first();

    return NextResponse.json(
      { success: true, data: createdProduct },
      { status: 201 }
    );
  } catch (error: unknown) {
    console.error("Product create error:", error);
    return NextResponse.json(
      {
        success: false,
        error: getErrorMessage(error, "Failed to create product"),
      },
      { status: 400 }
    );
  }
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);

    const search = searchParams.get("search") || "";
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "10");

    const status = searchParams.get("status");
    const isFeatured = searchParams.get("isFeatured");
    const isDelete = searchParams.get("isDelete");
    const productType = searchParams.get("productType");

    const skip = (page - 1) * limit;

    let collection = db.orm.public.Product;

    if (status === "true") collection = collection.where({ status: true });
    if (status === "false") collection = collection.where({ status: false });

    if (isDelete === "true") collection = collection.where({ isDelete: true });
    if (isDelete === "false") collection = collection.where({ isDelete: false });

    if (isFeatured === "true") collection = collection.where({ isFeatured: true });
    if (isFeatured === "false") collection = collection.where({ isFeatured: false });

    if (productType && productType !== "all") {
      collection = collection.where({ productType });
    }

    if (search) {
      collection = collection.where((p: OrmFieldAccessor) =>
        p.$or(p.name.contains(search), p.resellerCode.contains(search))
      );
    }

    const listPage = collection
      .orderBy((p: OrmFieldAccessor) => p.createdAt.desc())
      .offset(skip)
      .limit(limit);

    // Side by side, each small enough to arrive in one trip. An `include` of the category, the
    // brand or the reseller would load them for every product there is, before the page is cut out.
    const [total, products, withVariations, resellers] = await Promise.all([
      collection.count() as Promise<number>,
      withCategoryAndBrand(listPage.select(...LIST_FIELDS).all() as Promise<ListRow[]>),
      listPage
        .select("id")
        .include("variations", (v: OrmIncludeBuilder) => v.all())
        .all() as Promise<Array<{ id: string; variations: unknown[] }>>,
      db.orm.public.Reseller.select("id", "name", "phone").all() as Promise<Array<{ id: string }>>,
    ]);

    const variationsOf = new Map(withVariations.map((row) => [row.id, row.variations]));
    const resellerById = new Map(resellers.map((reseller) => [reseller.id, reseller]));

    return NextResponse.json({
      success: true,
      data: products.map((product) => ({
        ...product,
        variations: variationsOf.get(product.id) ?? [],
        reseller: resellerById.get(product.resellerId ?? "") ?? null,
      })),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (error: unknown) {
    console.error("Product GET error:", error);
    return NextResponse.json(
      { success: false, error: getErrorMessage(error, "An unknown error occurred") },
      { status: 500 }
    );
  }
}
