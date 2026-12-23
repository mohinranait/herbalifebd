"use client";

import { cn } from "@/lib/utils";
import { ICategory } from "@/redux/service/categories/type";
import { ChevronRight } from "lucide-react";
import { useState } from "react";

interface CategoryNodeProps {
  node: ICategory;
  all: ICategory[];
  activeCat: string;
  handleCatChange: (id: string) => void;
}

function isDescendantActive(id: string, all: ICategory[], activeCat: string): boolean {
  if (activeCat === id) return true;
  return all.filter((c) => c.parentId === id).some((c) => isDescendantActive(c.id, all, activeCat));
}

const rowClass = (isActive: boolean) =>
  cn(
    "relative flex w-full items-center gap-2 rounded-lg px-2 text-sm transition-colors",
    isActive
      ? "bg-brand-light text-brand font-semibold"
      : "text-slate-700 hover:bg-slate-50 hover:text-slate-900"
  );

const Count = ({ value, isActive }: { value: number; isActive: boolean }) => (
  <span className={cn("shrink-0 text-xs", isActive ? "text-brand" : "text-slate-400")}>{value}</span>
);

function CategoryNode({ node, all, activeCat, handleCatChange }: CategoryNodeProps) {
  const children = all.filter((c) => c.parentId === node.id);
  const hasKids = children.length > 0;
  const isActive = activeCat === node.id;
  const [open, setOpen] = useState(() => isDescendantActive(node.id, all, activeCat));

  return (
    <div>
      <div className={rowClass(isActive)}>
        {/* The name's click area covers the whole row, except the arrow */}
        <button
          type="button"
          onClick={() => handleCatChange(isActive ? "" : node.id)}
          className="min-w-0 flex-1 truncate py-2 text-left cursor-pointer after:absolute after:inset-0 after:rounded-lg"
        >
          {node.name}
        </button>

        <Count value={node.totalProducts || 0} isActive={isActive} />

        {hasKids && (
          <button
            type="button"
            onClick={() => setOpen((p) => !p)}
            aria-expanded={open}
            aria-label={`${node.name} সাব-ক্যাটাগরি`}
            className="relative z-10 -mr-1 p-1 rounded-md shrink-0 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 transition-colors cursor-pointer"
          >
            <ChevronRight className={cn("w-4 h-4 transition-transform duration-200", open && "rotate-90")} />
          </button>
        )}
      </div>

      {/* Children Subcategories */}
      {hasKids && open && (
        <div className="ml-3">
          {children.map((child) => (
            <CategoryNode
              key={child.id}
              node={child}
              all={all}
              activeCat={activeCat}
              handleCatChange={handleCatChange}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function CategoryTree({
  categories,
  activeCat,
  handleCatChange,
}: {
  categories: ICategory[];
  activeCat: string;
  handleCatChange: (id: string) => void;
}) {
  const roots = categories.filter((c) => c.parentId === null);
  // A category's count already includes its sub-categories
  const total = roots.reduce((sum, root) => sum + (root.totalProducts || 0), 0);

  return (
    <div className="-mx-2">
      <button
        type="button"
        onClick={() => handleCatChange("")}
        className={cn(rowClass(!activeCat), "py-2 text-left cursor-pointer")}
      >
        <span className="flex-1">সব ক্যাটাগরি</span>
        <Count value={total} isActive={!activeCat} />
      </button>

      {roots.map((root) => (
        <CategoryNode
          key={root.id}
          node={root}
          all={categories}
          activeCat={activeCat}
          handleCatChange={handleCatChange}
        />
      ))}
    </div>
  );
}
