"use client";

import { ChevronRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

import { PRODUCT_IMG } from "@/lib/default-import";
import { categoryHref } from "@/lib/category-link";
import { cn } from "@/lib/utils";
import { ICategory } from "@/redux/service/categories/type";

interface RowProps {
  category: ICategory;
  all: ICategory[];
  isMain?: boolean;
  onNavigate: () => void;
}

/** The name opens the category, the box on the right opens the sub-categories below it. */
function CategoryRow({ category, all, isMain = false, onNavigate }: RowProps) {
  const [open, setOpen] = useState(false);
  const children = all.filter((cat) => cat.parentId === category.id);

  return (
    <li>
      <div className="flex">
        <Link
          href={categoryHref(category)}
          onClick={onNavigate}
          className={cn(
            "flex min-h-12.5 min-w-0 flex-1 items-center gap-3 border-b border-black/10 py-1.5 pl-4 pr-3 transition-colors hover:text-brand active:text-brand",
            isMain ? "text-[13px] font-semibold uppercase text-slate-800" : "text-sm text-slate-500"
          )}
        >
          <Image
            src={category.thumbnail || `/${PRODUCT_IMG}`}
            alt=""
            width={36}
            height={36}
            className="h-9 w-9 shrink-0 rounded-md bg-slate-100 object-cover"
          />
          <span className="line-clamp-2 leading-snug">{category.name}</span>
        </Link>

        {children.length > 0 && (
          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            aria-expanded={open}
            aria-label={`${category.name} সাব-ক্যাটাগরি`}
            className={cn(
              "flex w-12.5 shrink-0 cursor-pointer items-center justify-center border-b border-l border-black/10 transition-colors duration-200",
              open ? "bg-brand text-brand-foreground" : "text-slate-700"
            )}
          >
            <ChevronRight className={cn("h-4 w-4 transition-transform duration-200", open && "rotate-90")} />
          </button>
        )}
      </div>

      {open && children.length > 0 && (
        <ul>
          {children.map((child) => (
            <CategoryRow key={child.id} category={child} all={all} onNavigate={onNavigate} />
          ))}
        </ul>
      )}
    </li>
  );
}

/** Mobile menu: the main categories, each with its sub-categories folded away under it. */
export default function MobileCategoryList({
  categories,
  onNavigate,
}: {
  categories: ICategory[];
  onNavigate: () => void;
}) {
  const ids = new Set(categories.map((cat) => cat.id));
  const mains = categories.filter((cat) => !cat.parentId || !ids.has(cat.parentId));

  return (
    <ul className="border-t border-black/10">
      {mains.map((cat) => (
        <CategoryRow key={cat.id} category={cat} all={categories} isMain onNavigate={onNavigate} />
      ))}
    </ul>
  );
}
