let clickedSlug: string | null = null;

/** Called when a product card is clicked. */
export const rememberClickedProduct = (slug: string | undefined) => {
  clickedSlug = slug ?? null;
};

/**
 * Whether this product page was opened from its card. The browser then already has the
 * card's picture, which the gallery can show until the large one has arrived. Always false
 * on the server and after a reload.
 */
export const openedFromCard = (slug: string | undefined) => Boolean(slug) && clickedSlug === slug;
