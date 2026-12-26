// lib/buildCategoryTree.ts

import { byPriority } from "@/lib/category-order";
import { ICategory } from "@/redux/service/categories/type";


export interface ICategoryTreeNode extends ICategory {
  children: ICategoryTreeNode[];
}

export function buildCategoryTree(
  categories: ICategory[]
): ICategoryTreeNode[] {
  const map = new Map<string, ICategoryTreeNode>();
  const roots: ICategoryTreeNode[] = [];

  // First pass: create map with children array
  categories.forEach((cat) => {
    map.set(cat.id, { ...cat, children: [] });
  });

  // Second pass: attach children to parents
  categories.forEach((cat) => {
    const node = map.get(cat.id)!;
    if (cat.parentId && map.has(cat.parentId)) {
      map.get(cat.parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  });

  // Sort by priority at every level
  const sortTree = (nodes: ICategoryTreeNode[]) => {
    nodes.sort(byPriority);
    nodes.forEach((n) => sortTree(n.children));
  };
  sortTree(roots);

  return roots;
}