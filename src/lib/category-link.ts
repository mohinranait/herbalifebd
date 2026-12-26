type CategoryAddress = { id: string; slug?: string | null };

/** What stands for a category in an address: its readable name, or its id while it has none. */
export const categoryParam = (category: CategoryAddress) => category.slug || category.id;

/** The page of a category in the shop. */
export const categoryHref = (category: CategoryAddress) => `/shop?category=${encodeURIComponent(categoryParam(category))}`;

/** The category an address means. Links that still have the id keep working. */
export const findCategory = <T extends CategoryAddress>(categories: T[], param: string): T | undefined =>
  param ? categories.find((category) => category.slug === param || category.id === param) : undefined;
