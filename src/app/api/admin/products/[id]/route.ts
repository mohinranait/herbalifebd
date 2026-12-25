import { productSchema } from "@/components/validations/product";
import { changeStock } from "@/lib/order-stock";
import { computeEffectivePrice } from "@/lib/pricing";
import { priceOrNull, wholeNumber } from "@/lib/product-input";
import { measurementColumns } from "@/lib/product-measurements";
import { productSlug } from "@/lib/slug";
import { savedSku, skuProblem } from "@/lib/variation-skus";
import { OrmFieldAccessor, OrmIncludeBuilder, getErrorMessage } from "@/lib/orm-types";
import { db, expireProductPages } from "@/prisma/db";
import { NextRequest, NextResponse } from "next/server";

type StockInput = { stock?: number | string | null; stockBefore?: number | string | null };

/**
 * How many pieces the admin added or took away. The form sends the stock it was opened
 * with: customers may have ordered since, and saving the form must not undo their orders.
 */
const stockEdit = (sent: StockInput, current: number | null | undefined) =>
  wholeNumber(sent.stock) - wholeNumber(sent.stockBefore === undefined ? current : sent.stockBefore);

const totalStock = (rows: { stock?: number | string | null }[]) =>
  rows.reduce((sum, row) => sum + wholeNumber(row.stock), 0);

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const product = await db.orm.public.Product
      .where({ id })
      .include("category", (c: OrmIncludeBuilder) => c.select("id", "name", "slug"))
      .include("brand", (b: OrmIncludeBuilder) => b.select("id", "name", "slug"))
      .include("variations", (v: OrmIncludeBuilder) => v.all())
      .first();

    if (!product) {
      return NextResponse.json({ error: "Not Found" }, { status: 404 });
    }

    return NextResponse.json({ data: product });
  } catch (error: unknown) {
    return NextResponse.json(
      { error: getErrorMessage(error) },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const body = await req.json();
    const { id } = await params;

    const parsed = productSchema.safeParse(body);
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

    const existingProduct = await db.orm.public.Product.first({ id });
    if (!existingProduct) {
      return NextResponse.json(
        {
          success: false,
          message: "Product not found",
        },
        { status: 404 }
      );
    }

    const slug =
      existingProduct.slug && (body.slug || existingProduct.slug) === existingProduct.slug
        ? existingProduct.slug
        : productSlug(body.slug, body.name);

    if (slug !== existingProduct.slug) {
      const duplicate = await db.orm.public.Product
        .where({ slug })
        .where((p: OrmFieldAccessor) => p.id.neq(id))
        .first();

      if (duplicate) {
        return NextResponse.json(
          {
            success: false,
            message: "Slug already exists",
          },
          { status: 409 }
        );
      }
    }

    const { productType, variations, stock, categoryId, brandId, category, brand } = body;

    const problem = Array.isArray(variations) ? await skuProblem(variations, id) : null;
    if (problem) {
      return NextResponse.json({ success: false, message: problem }, { status: 409 });
    }

    const catId = categoryId || (typeof category === "object" ? category?.id : category) || existingProduct.categoryId;
    // An empty brand takes it off the product; one that was not sent stays as it is
    const sentBrand = brandId ?? (typeof brand === "object" ? brand?.id : brand);
    const brId = sentBrand === undefined ? existingProduct.brandId : sentBrand || null;

    const nextType = productType !== undefined ? productType : existingProduct.productType;
    const nextPrice = body.price !== undefined ? parseFloat(body.price) : existingProduct.price;
    const nextDiscountPrice =
      body.discountPrice !== undefined ? parseFloat(body.discountPrice) : existingProduct.discountPrice;
    const nextDiscountPercent =
      body.discountParcent !== undefined
        ? parseFloat(body.discountParcent)
        : existingProduct.discountParcent;

    let computedEffectivePrice = existingProduct.effectivePrice;
    if (nextType === "variant" && Array.isArray(variations) && variations.length > 0) {
      computedEffectivePrice = Math.min(
        ...variations.map(
          (v: { price?: number | string | null; offerPriceFixed?: number | string | null; offerPriceParcent?: number | string | null }) =>
            computeEffectivePrice(
              Number(v.price) || 0,
              Number(v.offerPriceFixed) || 0,
              Number(v.offerPriceParcent) || 0
            ).finalPrice
        )
      );
    } else if (nextType !== "variant") {
      computedEffectivePrice = computeEffectivePrice(
        nextPrice,
        nextDiscountPrice,
        nextDiscountPercent
      ).finalPrice;
    }

    // The page at the old address must not stay around
    if (slug !== existingProduct.slug) await expireProductPages(existingProduct.slug);

    await db.orm.public.Product.where({ id }).update({
      name: body.name !== undefined ? body.name : existingProduct.name,
      slug,
      videoUrl: body.videoUrl !== undefined ? body.videoUrl : existingProduct.videoUrl,
      shortDescription: body.shortDescription !== undefined ? body.shortDescription : existingProduct.shortDescription,
      description: body.description !== undefined ? body.description : existingProduct.description,
      thumbnail: body.thumbnail !== undefined ? body.thumbnail : existingProduct.thumbnail,
      gallery: Array.isArray(body.gallery) ? body.gallery : existingProduct.gallery,
      price: nextPrice,
      discountPrice: nextDiscountPrice,
      discountParcent: nextDiscountPercent,
      effectivePrice: computedEffectivePrice,
      costPrice: body.costPrice !== undefined ? priceOrNull(body.costPrice) : existingProduct.costPrice,
      productType: nextType,
      selectedAttributes: body.selectedAttributes !== undefined ? body.selectedAttributes : existingProduct.selectedAttributes,
      categoryId: catId,
      brandId: brId,
      resellerId: body.resellerId !== undefined ? body.resellerId || null : existingProduct.resellerId,
      resellerCode:
        body.resellerCode !== undefined ? body.resellerCode?.trim() || null : existingProduct.resellerCode,
      trackStock: body.trackStock !== undefined ? Boolean(body.trackStock) : existingProduct.trackStock,
      ...measurementColumns(body.shipping),
      isFreeShipping: body.shipping?.isFreeShipping !== undefined ? Boolean(body.shipping.isFreeShipping) : existingProduct.isFreeShipping,
      seoTitle: body.seo?.title !== undefined ? body.seo.title || null : existingProduct.seoTitle,
      seoDescription: body.seo?.description !== undefined ? body.seo.description || null : existingProduct.seoDescription,
      seoKeywords: Array.isArray(body.seo?.keywords) ? body.seo.keywords : existingProduct.seoKeywords,
      tags: Array.isArray(body.tags) ? body.tags : existingProduct.tags,
      isFeatured: body.isFeatured !== undefined ? Boolean(body.isFeatured) : existingProduct.isFeatured,
      status: body.status !== undefined ? Boolean(body.status) : existingProduct.status,
      isDelete: body.isDelete !== undefined ? Boolean(body.isDelete) : existingProduct.isDelete,
    });

    const savesVariantStock = nextType === "variant" && Array.isArray(variations);
    if (!savesVariantStock && stock !== undefined) {
      await changeStock("Product", existingProduct, stockEdit(body, existingProduct.stock));
    }

    // Preserve existing ProductVariation IDs so Cart & OrderItem references never break
    if (Array.isArray(variations)) {
      const existingVars = (await db.orm.public.ProductVariation.where({
        productId: id,
      }).all()) as Array<{ id: string; name?: string | null; sku?: string | null; stock?: number | null }>;

      const byId = new Map(existingVars.map((ev) => [String(ev.id), ev]));
      const byName = new Map(existingVars.map((ev) => [String(ev.name || ""), ev]));
      const keptIds = new Set<string>();
      let stockChange = 0;

      const pairs = [];
      for (const v of variations) {
        const candidateId = v.variationId || v.id;
        let matched = candidateId ? byId.get(String(candidateId)) : undefined;
        if (!matched || keptIds.has(String(matched.id))) {
          const byNameMatch = byName.get(String(v.name || ""));
          matched = byNameMatch && !keptIds.has(String(byNameMatch.id)) ? byNameMatch : undefined;
        }
        if (matched) keptIds.add(String(matched.id));
        pairs.push({ v, matched });
      }

      // The database refuses a SKU that is still in use, so let go of the old ones first:
      // those of removed variations, and those that now belong to another variation
      for (const ev of existingVars) {
        if (!keptIds.has(String(ev.id))) {
          await db.orm.public.ProductVariation.where({ id: ev.id }).delete();
          stockChange -= wholeNumber(ev.stock);
        }
      }
      const wantedSkus = new Set(variations.map(savedSku));
      for (const { v, matched } of pairs) {
        if (matched?.sku && matched.sku !== savedSku(v) && wantedSkus.has(matched.sku)) {
          await db.orm.public.ProductVariation.where({ id: matched.id }).update({ sku: null });
        }
      }

      for (const { v, matched } of pairs) {
        const payload = {
          productId: id,
          name: v.name || "",
          price: v.price ? parseFloat(v.price) : 0,
          offerPriceFixed: v.offerPriceFixed ? parseFloat(v.offerPriceFixed) : null,
          offerPriceParcent: v.offerPriceParcent ? parseFloat(v.offerPriceParcent) : null,
          costPrice: priceOrNull(v.costPrice),
          sku: savedSku(v),
          barcode: v.barcode || null,
          lowStockAlert: v.lowStockAlert ? parseInt(v.lowStockAlert) : 5,
          images: Array.isArray(v.images) ? v.images : [],
          attributeConfig: v.attributeConfig || null,
          ...measurementColumns(v),
          isDefault: Boolean(v.isDefault),
        };

        if (matched) {
          await db.orm.public.ProductVariation.where({ id: matched.id }).update(payload);
          const change = stockEdit(v, matched.stock);
          await changeStock("ProductVariation", matched, change);
          stockChange += change;
        } else {
          await db.orm.public.ProductVariation.create({ ...payload, stock: wholeNumber(v.stock) });
          stockChange += wholeNumber(v.stock);
        }
      }

      // The product's own stock is the total of its variations
      if (savesVariantStock) {
        const outOfStep = wholeNumber(existingProduct.stock) - totalStock(existingVars);
        await changeStock("Product", existingProduct, stockChange - outOfStep);
      }

      // The page may have been made anew while the variations above were still being saved
      await expireProductPages(slug);
    }

    const updated = await db.orm.public.Product
      .where({ id })
      .include("category", (c: OrmIncludeBuilder) => c.select("id", "name", "slug"))
      .include("brand", (b: OrmIncludeBuilder) => b.select("id", "name", "slug"))
      .include("variations", (v: OrmIncludeBuilder) => v.all())
      .first();

    return NextResponse.json(
      {
        success: true,
        message: "Product updated successfully",
        data: updated,
      },
      { status: 200 }
    );
  } catch (error: unknown) {
    console.error("Update Product Error:", error);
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

    const product = await db.orm.public.Product.first({ id });
    if (!product) {
      return NextResponse.json(
        {
          success: false,
          message: "Product not found",
        },
        { status: 404 }
      );
    }

    await db.orm.public.ProductVariation.where({ productId: id }).deleteAll();
    await db.orm.public.Product.where({ id }).delete();

    return NextResponse.json(
      {
        success: true,
        message: "Product delete successfully",
        data: product,
      },
      { status: 200 }
    );
  } catch (error: unknown) {
    console.error("Delete Product Error:", error);
    return NextResponse.json(
      {
        success: false,
        message: getErrorMessage(error),
      },
      { status: 500 }
    );
  }
}
