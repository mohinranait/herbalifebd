import type { MetadataRoute } from "next";
import { BASE_URL } from "@/lib/envSecret";
import { getCategoryList, getProductPages } from "@/lib/storefront-data";

export const dynamic = "force-dynamic"; // no database at build time; the lists come from the cache

const PAGES = ["", "/shop", "/offers", "/categories", "/about-us", "/contact-us", "/faqs", "/shipping-and-delivery", "/terms-conditions", "/privacy-policy"];

// A database error is not caught: Google keeps the last sitemap when this one fails, but an
// empty one would tell it that the products are gone.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, categories] = await Promise.all([getProductPages(), getCategoryList()]);

  return [
    ...PAGES.map((path) => ({ url: `${BASE_URL}${path}` })),
    ...categories.data
      .filter((category) => category.totalProducts > 0)
      .map((category) => ({ url: `${BASE_URL}/shop?category=${category.id}` })),
    ...products.map((product) => ({
      url: `${BASE_URL}/products/${encodeURIComponent(product.slug)}`,
      lastModified: product.updatedAt,
    })),
  ];
}
