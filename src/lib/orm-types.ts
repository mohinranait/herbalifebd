export type OrmIncludeBuilder = {
  select: (...fields: string[]) => unknown;
  all: () => unknown;
};

export type OrmFieldAccessor = {
  $or: (...exprs: unknown[]) => unknown;
  $and: (...exprs: unknown[]) => unknown;
} & Record<
  string,
  {
    eq: (val: unknown) => unknown;
    neq: (val: unknown) => unknown;
    ne: (val: unknown) => unknown;
    gt: (val: unknown) => unknown;
    gte: (val: unknown) => unknown;
    lt: (val: unknown) => unknown;
    lte: (val: unknown) => unknown;
    in: (values: unknown[]) => unknown;
    nin: (values: unknown[]) => unknown;
    notIn: (values: unknown[]) => unknown;
    isNull: () => unknown;
    isNotNull: () => unknown;
    like: (pattern: string) => unknown;
    ilike: (pattern: string) => unknown;
    contains: (val: string) => unknown;
    matches: (pattern: RegExp) => unknown;
    asc: () => unknown;
    desc: () => unknown;
  }
>;

/** The database refused a second row with the same phone, slug, SKU… (two saves at the same moment). */
export const isDuplicateError = (error: unknown) => error instanceof Error && error.message.includes("E11000");

export function getErrorMessage(error: unknown, fallback = "Internal Server Error"): string {
  if (isDuplicateError(error)) return "This already exists. Please check the list before you save it again.";
  return error instanceof Error ? error.message : fallback;
}
