interface Rankable {
  id: string;
  parentId?: string | null;
  priority?: number | null;
}

/** Main categories first, then by priority (1 comes before 2). Equal ones stay in the order they came in. */
export const byPriority = (a: Rankable, b: Rankable) =>
  Number(Boolean(a.parentId)) - Number(Boolean(b.parentId)) || (a.priority ?? 0) - (b.priority ?? 0);

/** The order of the shop: the main categories, then the sub-categories of the first one, of the second one… */
export function sortCategories<T extends Rankable>(categories: T[]): T[] {
  const ranked = [...categories].sort(byPriority);
  const ids = new Set(ranked.map((cat) => cat.id));

  const result = ranked.filter((cat) => !cat.parentId || !ids.has(cat.parentId));
  // The list grows while it is read: sub-categories are followed by their own sub-categories
  for (const parent of result) {
    result.push(...ranked.filter((cat) => cat.parentId === parent.id));
  }

  // Two categories set as each other's parent are under no main category
  return result.length === ranked.length ? result : [...result, ...ranked.filter((cat) => !result.includes(cat))];
}
