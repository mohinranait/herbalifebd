/** Values of the product form as they arrive at the API. */

type Input = number | string | null | undefined;

/** Whether a field was left empty: an emptied number input holds "". */
export const isEmptyInput = (value: unknown) => value === undefined || value === null || value === "";

/** A price; null when the field was left empty, which is not the same as a price of 0. */
export function priceOrNull(value: Input): number | null {
  return isEmptyInput(value) ? null : parseFloat(String(value));
}

/** Pieces in stock: whole and never negative. */
export function wholeNumber(value: Input): number {
  return Math.max(0, Math.floor(Number(value) || 0));
}
