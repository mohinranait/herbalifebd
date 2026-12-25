import type { MetadataRoute } from "next";
import { BASE_URL } from "@/lib/envSecret";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/dashboard", "/api/", "/cart", "/checkout", "/order/", "/user-auth", "/wishlist"],
    },
    sitemap: `${BASE_URL}/sitemap.xml`,
  };
}
