import { db } from "@/prisma/db";
import type { OrmFieldAccessor } from "@/lib/orm-types";

type NamedRow = { name?: string | null; title?: string | null; isDelete?: boolean | null };

const SHOWN = 3;

/** "Products: Kettle, Iron and 4 more", or nothing when there are none. */
function describe(what: string, rows: NamedRow[]): string[] {
  if (rows.length === 0) return [];
  const names = rows
    .slice(0, SHOWN)
    .map((row) => `${row.name || row.title || "without a name"}${row.isDelete ? " (in trash)" : ""}`)
    .join(", ");
  return [`${what}: ${names}${rows.length > SHOWN ? ` and ${rows.length - SHOWN} more` : ""}`];
}

/**
 * Where an image is still shown, for the question before it is deleted. The trash counts too:
 * what is restored from it would come back without its picture. An image is looked for by its
 * Cloudinary name, which stays the same in every address of it (other size, other format).
 */
export async function findMediaUse(media: { public_id?: string | null; fileUrl?: string | null }): Promise<string[]> {
  const image = media.public_id || media.fileUrl;
  if (!image) return [];

  const named = (fields: string[], ...select: string[]) =>
    [
      (row: OrmFieldAccessor) => row.$or(...fields.map((field) => row[field].contains(image))),
      select,
    ] as const;
  const [inProduct, productFields] = named(["thumbnail", "gallery", "description"], "id", "name", "isDelete");
  const [inPictures, pictureFields] = named(["thumbnail", "banner"], "id", "name", "isDelete");
  const [inBrand, brandFields] = named(["logo", "banner"], "id", "name", "isDelete");

  const [products, variations, categories, brands, sliders, setting, content] = await Promise.all([
    db.orm.public.Product.where(inProduct).select(...productFields).all() as Promise<NamedRow[]>,
    db.orm.public.ProductVariation.where((v: OrmFieldAccessor) => v.images.contains(image))
      .select("id", "name")
      .all() as Promise<NamedRow[]>,
    db.orm.public.Category.where(inPictures).select(...pictureFields).all() as Promise<NamedRow[]>,
    db.orm.public.Brand.where(inBrand).select(...brandFields).all() as Promise<NamedRow[]>,
    db.orm.public.Slider.where((s: OrmFieldAccessor) => s.image.contains(image))
      .select("id", "title", "isDelete")
      .all() as Promise<NamedRow[]>,
    db.orm.public.AppSetting.first(),
    db.orm.public.SiteContent.first(),
  ]);

  // One row each, with the pictures anywhere inside
  const mentions = (row: unknown) => JSON.stringify(row ?? null).includes(JSON.stringify(image).slice(1, -1));

  return [
    ...describe("Products", products),
    ...describe("Product variations", variations),
    ...describe("Categories", categories),
    ...describe("Brands", brands),
    ...describe("Sliders", sliders),
    ...(mentions(setting) ? ["Settings (logo, favicon or share image)"] : []),
    ...(mentions(content) ? ["Site content"] : []),
  ];
}
