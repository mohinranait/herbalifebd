import type { MetadataRoute } from "next";
import { BASE_URL } from "@/lib/envSecret";
import { categoryHref } from "@/lib/category-link";
import { getCategoryList, getProductPages, hasOffers } from "@/lib/storefront-data";

export const dynamic = "force-dynamic"; // no database at build time; the lists come from the cache

const PAGES = ["", "/shop", "/categories", "/about-us", "/contact-us", "/faqs", "/shipping-and-delivery", "/terms-conditions", "/privacy-policy"];

// A database error is not caught: Google keeps the last sitemap when this one fails, but an
// empty one would tell it that the products are gone.
const asPicture = (image: string) => (image.startsWith("http") ? image : `${BASE_URL}${image}`).replace(/&/g, "&amp;");

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, categories, offers] = await Promise.all([getProductPages(), getCategoryList(), hasOffers()]);

  return [
    ...[...PAGES, ...(offers ? ["/offers"] : [])].map((path) => ({ url: `${BASE_URL}${path}` })),
    ...categories.data.map((category) => ({ url: `${BASE_URL}${categoryHref(category)}` })),
    ...products.map((product) => ({
      url: `${BASE_URL}/products/${encodeURIComponent(product.slug)}`,
      lastModified: product.updatedAt,
      images: product.images.map(asPicture),
    })),
  ];
}
