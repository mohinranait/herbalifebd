/**
 * Purchase price and reseller details are for the shop owner only. Everything a
 * customer can request goes through one of these before it leaves the server.
 */

type Row = Record<string, unknown>;

function omit<T>(row: T, keys: string[]): T {
  const copy = { ...row } as Row;
  for (const key of keys) delete copy[key];
  return copy as T;
}

/** A product (with its variations) without purchase price and reseller details. */
export function toPublicProduct<T extends object>(product: T): T {
  const row = omit(product, ["costPrice", "resellerId", "reseller", "resellerCode"]) as Row;
  if (Array.isArray(row.variations)) {
    row.variations = row.variations.map((variation) => omit(variation, ["costPrice"]));
  }
  return row as T;
}

/** An order whose items do not reveal what the shop paid for them, or to whom. */
export function toCustomerOrder<T>(order: T): T {
  const row = order as Row | null;
  if (!row || !Array.isArray(row.items)) return order;
  return { ...row, items: row.items.map((item) => omit(item, ["costPrice", "source"])) } as T;
}
