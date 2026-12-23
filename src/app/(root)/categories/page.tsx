"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  ChevronRight,
  Grid2x2,
  Home,
  Layers,
  Package,
  Search,
  Sparkles,
  X,
} from "lucide-react";

import { PRODUCT_IMG } from "@/lib/default-import";
import { cn } from "@/lib/utils";
import { useGetCategoriesQuery } from "@/redux/service/categories";
import { ICategory } from "@/redux/service/categories/type";

interface ITreeCategory extends ICategory {
  children: ITreeCategory[];
}

function buildCategoryTree(categories: ICategory[] = []): ITreeCategory[] {
  const categoryMap = new Map<string, ITreeCategory>();
  const rootCategories: ITreeCategory[] = [];

  for (const cat of categories) {
    categoryMap.set(cat.id, { ...cat, children: [] });
  }

  for (const cat of categories) {
    const node = categoryMap.get(cat.id)!;
    if (!cat.parentId || !categoryMap.has(cat.parentId)) {
      rootCategories.push(node);
    } else {
      categoryMap.get(cat.parentId)!.children.push(node);
    }
  }

  const byPriority = (a: ITreeCategory, b: ITreeCategory) =>
    (a.priority ?? 999) - (b.priority ?? 999) || a.name.localeCompare(b.name);

  const sortTree = (nodes: ITreeCategory[]) => {
    nodes.sort(byPriority);
    for (const node of nodes) {
      if (node.children.length > 0) sortTree(node.children);
    }
  };

  sortTree(rootCategories);
  return rootCategories;
}

const matchesQuery = (node: ITreeCategory, query: string): boolean => {
  const q = query.toLowerCase();
  if (
    node.name.toLowerCase().includes(q) ||
    (node.description && node.description.toLowerCase().includes(q))
  ) {
    return true;
  }
  return node.children.some((child) => matchesQuery(child, q));
};

export default function CategoriesPage() {
  const { data, isLoading } = useGetCategoriesQuery(
    "page=1&limit=1000&status=true&isDelete=false"
  );
  const [search, setSearch] = useState("");
  const [selectedParentId, setSelectedParentId] = useState<string>("all");

  const categories = useMemo(() => data?.data || [], [data]);
  const categoryTree = useMemo(() => buildCategoryTree(categories), [categories]);

  const filteredTree = useMemo(() => {
    const trimmed = search.trim();
    return categoryTree
      .filter((root) => selectedParentId === "all" || root.id === selectedParentId)
      .filter((root) => (!trimmed ? true : matchesQuery(root, trimmed)));
  }, [categoryTree, search, selectedParentId]);

  return (
    <div className="min-h-screen bg-slate-50/60 pb-14">
      {/* Top Banner / Hero Section */}
      <section className="bg-white border-b border-slate-200">
        <div className="container mx-auto px-3 sm:px-4 py-6 sm:py-9">
          {/* Breadcrumb */}
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1.5 text-xs text-slate-500 mb-4"
          >
            <Link href="/" className="inline-flex items-center gap-1 hover:text-brand transition-colors">
              <Home className="w-3.5 h-3.5" />
              <span>হোম</span>
            </Link>
            <ChevronRight className="w-3.5 h-3.5 text-slate-300" />
            <span className="font-semibold text-slate-800">সব ক্যাটাগরি</span>
          </nav>

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-brand-light border border-brand-border text-brand text-xs font-semibold">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Shop by Categories</span>
              </div>
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-slate-900 tracking-tight">
                সব ক্যাটাগরি একসাথে দেখুন
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                আপনার প্রয়োজনীয় কিচেন টুলস, হোম অ্যাপ্লায়েন্স, গ্রুমিং ও গ্যাজেট পণ্য সহজেই খুঁজে পেতে পছন্দের ক্যাটাগরি বেছে নিন।
              </p>
            </div>

            {/* Search & Stats */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 w-full lg:w-auto">
              <div className="relative w-full sm:w-72 md:w-80">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="ক্যাটাগরি খুঁজুন (যেমন: Kettle, Trimmer)..."
                  className="w-full h-10 pl-10 pr-9 text-xs sm:text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand focus:outline-hidden text-slate-800 placeholder:text-slate-400 transition-colors"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {!isLoading && (
                <div className="inline-flex items-center gap-2 px-3.5 h-10 rounded-xl bg-slate-100 border border-slate-200/80 text-xs font-semibold text-slate-700 shrink-0 self-start sm:self-auto">
                  <Layers className="w-4 h-4 text-brand" />
                  <span>
                    {categoryTree.length}টি মূল • {categories.length}টি মোট
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Quick Category Pills */}
          {!isLoading && categoryTree.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-5 mt-5 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setSelectedParentId("all")}
                className={cn(
                  "px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-colors cursor-pointer",
                  selectedParentId === "all"
                    ? "bg-brand text-brand-foreground border-brand"
                    : "bg-white text-slate-700 border-slate-200 hover:border-brand hover:text-brand"
                )}
              >
                সব ক্যাটাগরি ({categoryTree.length})
              </button>

              {categoryTree.map((root) => (
                <button
                  key={root.id}
                  type="button"
                  onClick={() => setSelectedParentId(root.id)}
                  className={cn(
                    "px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-colors cursor-pointer",
                    selectedParentId === root.id
                      ? "bg-brand text-brand-foreground border-brand"
                      : "bg-white text-slate-700 border-slate-200 hover:border-brand hover:text-brand"
                  )}
                >
                  {root.name}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Main Content */}
      <div className="container mx-auto px-3 sm:px-4 pt-6 sm:pt-8">
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-slate-200 bg-white overflow-hidden animate-pulse"
              >
                <div className="p-5 bg-slate-50/70 border-b border-slate-100 flex items-center gap-4">
                  <div className="w-20 h-20 rounded-xl bg-slate-200 shrink-0" />
                  <div className="flex-1 space-y-2.5">
                    <div className="h-5 w-3/4 rounded bg-slate-200" />
                    <div className="h-3.5 w-full rounded bg-slate-100" />
                    <div className="h-5 w-24 rounded-full bg-slate-200" />
                  </div>
                </div>
                <div className="p-4 grid grid-cols-2 gap-2.5">
                  {Array.from({ length: 4 }).map((__, i) => (
                    <div key={i} className="h-12 rounded-xl bg-slate-100" />
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : filteredTree.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl py-16 px-4 text-center max-w-lg mx-auto">
            <div className="w-12 h-12 rounded-2xl bg-brand-light text-brand flex items-center justify-center mx-auto mb-3">
              <Grid2x2 className="w-6 h-6" />
            </div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              কোনো ক্যাটাগরি পাওয়া যায়নি
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1 mb-5">
              অন্য কোনো নাম দিয়ে খুঁজে দেখুন অথবা ফিল্টার রিসেট করুন।
            </p>
            {(search || selectedParentId !== "all") && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setSelectedParentId("all");
                }}
                className="px-4 py-2 rounded-lg bg-brand hover:bg-brand-hover text-brand-foreground text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
              >
                সব ক্যাটাগরি দেখুন
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {filteredTree.map((category) => {
              const trimmed = search.trim().toLowerCase();
              const parentSelfMatches =
                !trimmed ||
                category.name.toLowerCase().includes(trimmed) ||
                Boolean(category.description?.toLowerCase().includes(trimmed));

              const visibleChildren =
                trimmed && !parentSelfMatches
                  ? category.children.filter((child) => matchesQuery(child, trimmed))
                  : category.children;

              return (
                <div
                  key={category.id}
                  className="group/card flex flex-col rounded-2xl border border-slate-200 bg-white overflow-hidden transition-all duration-300 hover:border-brand hover:shadow-md"
                >
                  {/* Parent Category Header */}
                  <Link
                    href={`/shop?category=${category.id}`}
                    className="group/header flex items-start gap-4 p-4 sm:p-5 bg-slate-50/70 border-b border-slate-100 hover:bg-brand-light/40 transition-colors"
                  >
                    <div className="relative w-20 h-20 rounded-xl overflow-hidden bg-white border border-slate-200 shrink-0">
                      <Image
                        src={category.thumbnail || `/${PRODUCT_IMG}`}
                        alt={category.name}
                        fill
                        sizes="80px"
                        className="object-cover transition-transform duration-300 group-hover/card:scale-105"
                      />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="text-base sm:text-lg font-bold text-slate-900 group-hover/header:text-brand transition-colors leading-snug line-clamp-1">
                          {category.name}
                        </h2>
                        <ArrowRight className="w-4 h-4 text-slate-400 group-hover/header:text-brand group-hover/header:translate-x-0.5 transition-all shrink-0 mt-1" />
                      </div>

                      {category.description && (
                        <p className="text-xs text-slate-500 line-clamp-2 mt-1 leading-relaxed">
                          {category.description}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-2 mt-2.5">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[11px] font-semibold text-slate-700">
                          <Layers className="w-3 h-3 text-brand" />
                          {category.children.length} Sub-categories
                        </span>
                        {category.totalProducts > 0 && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-brand-light border border-brand-border text-[11px] font-semibold text-brand">
                            <Package className="w-3 h-3" />
                            {category.totalProducts} পণ্য
                          </span>
                        )}
                      </div>
                    </div>
                  </Link>

                  {/* Sub-Categories Grid */}
                  <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-4">
                    {visibleChildren.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {visibleChildren.map((child) => (
                          <div key={child.id} className="space-y-1.5">
                            <Link
                              href={`/shop?category=${child.id}`}
                              className="group/sub flex items-center gap-2.5 p-2 rounded-xl border border-slate-200/80 bg-white hover:border-brand hover:bg-brand-light/40 transition-all"
                            >
                              {child.thumbnail ? (
                                <div className="relative w-10 h-10 rounded-lg overflow-hidden bg-slate-50 border border-slate-200 shrink-0">
                                  <Image
                                    src={child.thumbnail}
                                    alt={child.name}
                                    fill
                                    sizes="40px"
                                    className="object-cover"
                                  />
                                </div>
                              ) : (
                                <div className="w-10 h-10 rounded-lg bg-brand-light text-brand border border-brand-border/50 flex items-center justify-center shrink-0">
                                  <Grid2x2 className="w-4 h-4" />
                                </div>
                              )}

                              <div className="min-w-0 flex-1">
                                <span className="block text-xs font-semibold text-slate-800 group-hover/sub:text-brand transition-colors line-clamp-2 leading-tight">
                                  {child.name}
                                </span>
                                {child.totalProducts > 0 && (
                                  <span className="block text-[10px] text-slate-400 mt-0.5">
                                    {child.totalProducts} টি পণ্য
                                  </span>
                                )}
                              </div>

                              <ChevronRight className="w-3.5 h-3.5 text-slate-300 group-hover/sub:text-brand group-hover/sub:translate-x-0.5 transition-all shrink-0" />
                            </Link>

                            {/* Level 2 grandchildren if any */}
                            {child.children.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 pl-2">
                                {child.children.map((grandChild) => (
                                  <Link
                                    key={grandChild.id}
                                    href={`/shop?category=${grandChild.id}`}
                                    className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 hover:bg-brand-light hover:text-brand transition-colors"
                                  >
                                    {grandChild.name}
                                  </Link>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400 py-4 text-center">
                        সরাসরি এই ক্যাটাগরির পণ্য দেখুন
                      </p>
                    )}

                    {/* Card Footer Action */}
                    <Link
                      href={`/shop?category=${category.id}`}
                      className="inline-flex items-center justify-center gap-1.5 w-full h-9 rounded-lg border border-slate-200 bg-slate-50/70 hover:bg-brand hover:border-brand hover:text-brand-foreground text-xs font-semibold text-slate-700 transition-colors"
                    >
                      <span>{category.name}-এর সব পণ্য দেখুন</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
