/**
 * The labels on the cached storefront data. src/lib/storefront-data.ts puts them on what it
 * reads, src/prisma/db.ts clears them when something is written.
 */
export const TAG = {
  /** Product lists (home, shop, offers): a change made by the admin shows at once */
  products: "sf:products",
  /** Every product page, and whatever else may show an older product for one more visit */
  productsLater: "sf:products:later",
  categories: "sf:categories",
  brands: "sf:brands",
  sliders: "sf:sliders",
  setting: "sf:setting",
  config: "sf:config",
  comments: "sf:comments",
  questions: "sf:questions",
  faqs: "sf:faqs",
  siteContent: "sf:site-content",
} as const;

// Next.js ignores a tag of more than 256 characters, and it has to fit in an HTTP header
const rowTag = (group: string, key: unknown) => `${group}:${encodeURIComponent(String(key)).slice(0, 200)}`;

/** One product page. */
export const productTag = (slug: unknown) => rowTag("sf:product", slug);
/** The reviews of one product. */
export const commentsTag = (productId: unknown) => rowTag(TAG.comments, productId);
/** The questions about one product. */
export const questionsTag = (productId: unknown) => rowTag(TAG.questions, productId);
