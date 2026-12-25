import { BASE_URL } from "@/lib/envSecret";
import { computeEffectivePrice } from "@/lib/pricing";
import type { IProduct } from "@/redux/service/products/type";

/** The product as Google reads it: price, stock and stars can then stand in the search results. */
export function productJsonLd(product: IProduct, siteName: string): string {
  const url = `${BASE_URL}/products/${encodeURIComponent(product.slug)}`;
  const variations = (product.productType === "variant" && product.variations) || [];
  const isVariant = variations.length > 0;

  const prices = isVariant
    ? variations.map((v) => computeEffectivePrice(v.price, v.offerPriceFixed, v.offerPriceParcent).finalPrice)
    : [computeEffectivePrice(product.price, product.discountPrice, product.discountParcent).finalPrice];
  const inStock =
    product.trackStock === false ||
    (isVariant ? variations.some((v) => Number(v.stock) > 0) : Number(product.stock) > 0);

  const brand = typeof product.brand === "object" ? product.brand?.name : undefined;
  const images = [...new Set([product.thumbnail, ...(product.gallery || [])].filter(Boolean))];

  const data = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.seoDescription || product.shortDescription || product.name,
    image: images,
    url,
    ...(brand ? { brand: { "@type": "Brand", name: brand } } : {}),
    // Only real reviews: made-up stars are against Google's rules
    ...(product.totalReviews && product.ratingsAverage
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: product.ratingsAverage,
            reviewCount: product.totalReviews,
          },
        }
      : {}),
    offers: {
      "@type": isVariant ? "AggregateOffer" : "Offer",
      priceCurrency: "BDT",
      ...(isVariant
        ? { lowPrice: Math.min(...prices), highPrice: Math.max(...prices), offerCount: variations.length }
        : { price: prices[0], itemCondition: "https://schema.org/NewCondition" }),
      availability: `https://schema.org/${inStock ? "InStock" : "OutOfStock"}`,
      url,
      seller: { "@type": "Organization", name: siteName },
    },
  };

  // "</script>" in a product name must not end the script this is written into
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
