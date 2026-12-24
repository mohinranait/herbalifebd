"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Fragment, useState, useMemo, useEffect, useRef } from "react";
import { useGetCategoriesQuery } from "@/redux/service/categories";
import { useGetAppSettingQuery } from "@/redux/service/setting";
import { trackSearch, trackViewCategory } from "@/lib/tracking";
import { ArrowUpDown, SlidersHorizontal, X, Filter, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

import ProductCard from "@/components/products/ProductCard";
import { useGetBrandsByCategoryQuery, useGetProductsForFiltersQuery } from "@/redux/client/products";
import { IProductFilterParams } from "@/redux/client/products/type";
import { FilterSidebar } from "./Filter";
import { SORT_OPTIONS, sortForType } from "../sort";

export function ShopContent() {
  const searchParams = useSearchParams();

  const search = searchParams.get("search");
  const activeCat = searchParams.get("category") || "";
  const type = searchParams.get("type") || "";
  // The chosen brands live in the URL (comma separated ids), so a brand link opens filtered
  const brandParam = searchParams.get("brand") || "";
  const selectedBrands = useMemo(() => brandParam.split(",").filter(Boolean), [brandParam]);
  const { data: appSetting } = useGetAppSettingQuery();
  const lastTrackedSearchRef = useRef<string | null>(null);

  useEffect(() => {
    const clean = search?.trim();
    if (!clean || !appSetting?.tracking) return;
    if (lastTrackedSearchRef.current === clean) return;
    lastTrackedSearchRef.current = clean;
    trackSearch(appSetting.tracking, clean);
  }, [search, appSetting?.tracking]);

  const [minPrice, setMinPrice] = useState(0);
  const [maxPrice, setMaxPrice] = useState(0);
  const [activeRating, setActiveRating] = useState(0);
  const [sort, setSort] = useState(() => sortForType(type));
  const [page, setPage] = useState(1);

  // The header search, the category menu and the brand filter change the URL while this page stays open:
  // a new list starts at page 1 again. Done while rendering, so the old page number
  // is never requested for the new list.
  const [shownUrl, setShownUrl] = useState({ search, activeCat, type, brandParam });
  if (
    shownUrl.search !== search ||
    shownUrl.activeCat !== activeCat ||
    shownUrl.type !== type ||
    shownUrl.brandParam !== brandParam
  ) {
    setShownUrl({ search, activeCat, type, brandParam });
    setPage(1);
    if (shownUrl.type !== type) setSort(sortForType(type));
  }

  const { data: catData } = useGetCategoriesQuery("status=true&isDelete=false");
  const categories = catData?.data || [];

  const { data: brandData } = useGetBrandsByCategoryQuery(activeCat || undefined);
  const getAllBrands = brandData?.data || [];
  const brands = getAllBrands.filter((brand) => !brand.isDelete);
  const router = useRouter();

  const queryParams = useMemo((): IProductFilterParams => {
    const p: IProductFilterParams = { sort, page, limit: 20 };
    if (activeCat) p.category = activeCat;
    if (search) p.search = search;
    if (brandParam) p.brand = brandParam;
    if (minPrice > 0) p.minPrice = minPrice;
    if (maxPrice > 0) p.maxPrice = maxPrice;
    if (activeRating > 0) p.minRating = activeRating;
    return p;
  }, [activeCat, brandParam, minPrice, maxPrice, activeRating, sort, page, search]);

  const { data: productData, isLoading } = useGetProductsForFiltersQuery(queryParams);
  const products = productData?.data || [];
  const meta = productData?.meta;

  // Every filter change starts again at page 1: the old page may not exist any more
  const toggleBrand = (id: string) => {
    const next = selectedBrands.includes(id)
      ? selectedBrands.filter((b) => b !== id)
      : [...selectedBrands, id];
    const params = new URLSearchParams(searchParams.toString());
    if (next.length) {
      params.set("brand", next.join(","));
    } else {
      params.delete("brand");
    }
    // Updates useSearchParams without asking the server for the page again
    window.history.replaceState(null, "", `/shop?${params.toString()}`);
    setPage(1);
  };

  const handlePriceChange = (min: number, max: number) => {
    setMinPrice(min);
    setMaxPrice(max);
    setPage(1);
  };

  const handleRatingChange = (rating: number) => {
    setActiveRating(rating);
    setPage(1);
  };

  const handleCatChange = (id: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (id) {
      params.set("category", id);
    } else {
      params.delete("category");
    }
    params.delete("brand");
    router.push(`/shop?${params.toString()}`);
    setPage(1);
  };

  const clearAll = () => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("category");
    params.delete("type");
    params.delete("brand");
    router.push(`/shop?${params.toString()}`);
    setMinPrice(0);
    setMaxPrice(0);
    setActiveRating(0);
    setSort("default");
    setPage(1);
  };

  const activeCategory = categories.find((c) => c.id === activeCat);
  const activeCatName = activeCategory?.name;

  // হোম › শপ › parent › category
  const crumbs: { label: string; href: string }[] = [];
  for (let cat = activeCategory; cat && crumbs.length < 5; ) {
    crumbs.unshift({ label: cat.name, href: `/shop?category=${cat.id}` });
    const parentId: string | undefined = cat.parentId;
    cat = parentId ? categories.find((c) => c.id === parentId) : undefined;
  }
  crumbs.unshift({ label: "শপ", href: "/shop" });

  const total = meta?.total ?? products.length;
  const firstShown = products.length > 0 ? (page - 1) * (meta?.limit || 20) + 1 : 0;
  const lastShown = products.length > 0 ? firstShown + products.length - 1 : 0;
  const lastTrackedListRef = useRef<string | null>(null);

  useEffect(() => {
    if (!appSetting?.tracking || isLoading || products.length === 0) return;
    const listKey = `${activeCat || "all"}_${page}_${sort}_${selectedBrands.join(",")}`;
    if (lastTrackedListRef.current === listKey) return;
    lastTrackedListRef.current = listKey;

    trackViewCategory(appSetting.tracking, {
      listName: activeCatName || (search ? `Search: ${search}` : "All Products"),
      categoryId: activeCat || undefined,
      items: products.map((p) => ({
        id: p.id,
        name: p.name,
        price: Number(p.discountPrice ? (p.price || 0) - p.discountPrice : p.price) || 0,
        quantity: 1,
        category: typeof p.category === "object" ? p.category?.name : undefined,
        brand: typeof p.brand === "object" ? p.brand?.name : undefined,
      })),
    });
  }, [appSetting?.tracking, isLoading, products, activeCat, activeCatName, page, sort, selectedBrands, search]);

  const activeTags = [
    activeCat && { label: activeCatName, clear: () => handleCatChange("") },
    ...selectedBrands.map((id) => {
      // The list only has brands with products here: any other one must still be removable
      const b = brands.find((br) => br.id === id);
      return brandData ? { label: b?.name || "ব্র্যান্ড", clear: () => toggleBrand(id) } : null;
    }).filter(Boolean),
    (minPrice > 0 || maxPrice > 0) && {
      label:
        minPrice > 0 && maxPrice > 0
          ? `৳${minPrice} – ৳${maxPrice}`
          : minPrice > 0
            ? `৳${minPrice} থেকে শুরু`
            : `৳${maxPrice} পর্যন্ত`,
      clear: () => handlePriceChange(0, 0),
    },
    activeRating > 0 && {
      label: activeRating === 5 ? "৫★" : `${activeRating.toLocaleString("bn-BD")}★ ও বেশি`,
      clear: () => handleRatingChange(0),
    },
  ].filter(Boolean) as { label: string; clear: () => void }[];

  const filterProps = {
    categories,
    activeCat,
    handleCatChange,
    brands,
    selectedBrands,
    toggleBrand,
    minPrice,
    maxPrice,
    onPriceChange: handlePriceChange,
    activeRating,
    onRatingChange: handleRatingChange,
    onClearAll: clearAll,
  };

  return (
    <section className="min-h-screen bg-[#f8fafc] pt-5 pb-8">
      <div className="container mx-auto px-3 sm:px-4 max-w-[1276px]">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm text-slate-500">
          <Link href="/" className="shrink-0 hover:text-brand transition-colors">হোম</Link>
          {crumbs.map((crumb, i) => (
            <Fragment key={crumb.href}>
              <ChevronRight className="w-3.5 h-3.5 shrink-0 text-slate-400" />
              {i === crumbs.length - 1 ? (
                <span aria-current="page" className="truncate font-semibold text-slate-900">{crumb.label}</span>
              ) : (
                <Link href={crumb.href} className="shrink-0 hover:text-brand transition-colors">{crumb.label}</Link>
              )}
            </Fragment>
          ))}
        </nav>

        <div className="mt-3 mb-5 border-b border-slate-200 pb-5">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {activeCategory?.name || (search ? `সার্চ ফলাফল: "${search}"` : "সকল প্রডাক্ট")}
          </h1>
        </div>

        {/* Main Content Layout */}
        <div className="flex gap-6 items-start">
          {/* Desktop Left Filter Sidebar */}
          <aside className="hidden lg:block w-64 shrink-0 bg-white border border-slate-200 rounded-2xl px-5 pt-5 pb-1 sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto [scrollbar-width:thin]">
            <FilterSidebar {...filterProps} />
          </aside>

          {/* Right Product Grid Area */}
          <div className="flex-1 min-w-0">
            <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-sm text-slate-500">
                {total > 0 ? (
                  <>
                    Showing{" "}
                    <span className="font-semibold text-slate-900">
                      {firstShown}–{lastShown}
                    </span>{" "}
                    of <span className="font-semibold text-slate-900">{total}</span> products
                  </>
                ) : (
                  !isLoading && "No products found"
                )}
              </p>

              <div className="flex shrink-0 items-center gap-2.5">
                {/* Mobile filter sheet */}
                <Sheet>
                  <SheetTrigger asChild>
                    <button
                      type="button"
                      className="lg:hidden inline-flex h-10 flex-1 sm:flex-none items-center justify-center gap-1.5 px-3.5 rounded-lg border border-slate-200 bg-white text-slate-700 font-medium text-sm transition-colors hover:border-brand cursor-pointer"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5 text-brand" />
                      <span>ফিল্টার</span>
                      {activeTags.length > 0 && (
                        <span className="w-4 h-4 rounded-full bg-brand text-brand-foreground text-[10px] flex items-center justify-center">
                          {activeTags.length}
                        </span>
                      )}
                    </button>
                  </SheetTrigger>
                  <SheetContent side="left" className="w-80 gap-0 p-0 bg-white border-r border-slate-200">
                    <SheetTitle className="sr-only">ফিল্টার</SheetTitle>
                    <div className="flex-1 min-h-0 overflow-y-auto px-5 pt-12 pb-2">
                      <FilterSidebar {...filterProps} />
                    </div>
                    <div className="border-t border-slate-200 p-4">
                      <SheetClose asChild>
                        <button
                          type="button"
                          className="h-11 w-full rounded-lg bg-brand hover:bg-brand-hover text-brand-foreground text-sm font-semibold transition-colors cursor-pointer"
                        >
                          {total} টি পণ্য দেখুন
                        </button>
                      </SheetClose>
                    </div>
                  </SheetContent>
                </Sheet>

                {/* Sort Select */}
                <div className="relative flex-1 sm:flex-none">
                  <select
                    value={sort}
                    aria-label="সাজানোর ধরন"
                    onChange={(e) => {
                      setSort(e.target.value);
                      setPage(1);
                    }}
                    className="h-10 w-full appearance-none truncate rounded-lg border border-slate-200 bg-white pl-9 pr-9 text-sm font-medium text-slate-700 transition-colors hover:border-brand focus:outline-hidden focus:border-brand cursor-pointer"
                  >
                    {SORT_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                  <ArrowUpDown className="pointer-events-none absolute left-3 top-1/2 w-4 h-4 -translate-y-1/2 text-slate-400" />
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 w-4 h-4 -translate-y-1/2 text-slate-400" />
                </div>
              </div>
            </div>

            {/* Active filter pills */}
            {activeTags.length > 0 && (
              <div className="flex items-center gap-2 flex-wrap mb-4 bg-white border border-slate-200 rounded-xl p-3">
                <span className="text-xs font-semibold text-slate-500 mr-1">
                  ফিল্টারসমূহ:
                </span>
                {activeTags.map((tag, i) => (
                  <span
                    key={i}
                    onClick={tag.clear}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-brand-light text-brand border border-brand-border cursor-pointer hover:opacity-90 transition-colors"
                  >
                    <span>{tag.label}</span>
                    <X className="w-3 h-3 text-brand hover:opacity-75" />
                  </span>
                ))}
                <button
                  type="button"
                  onClick={clearAll}
                  className="text-xs text-slate-400 hover:text-rose-600 transition-colors underline underline-offset-2 ml-auto cursor-pointer"
                >
                  সব মুছুন
                </button>
              </div>
            )}

            {/* Products Grid */}
            {isLoading ? (
              <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-72 rounded-xl bg-white border border-slate-200 animate-pulse"
                  />
                ))}
              </div>
            ) : products.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl text-center py-16 px-4">
                <div className="w-14 h-14 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
                  <Filter className="w-7 h-7" />
                </div>
                <h3 className="font-bold text-base text-slate-800">
                  কোনো পণ্য পাওয়া যায়নি
                </h3>
                <p className="text-xs text-slate-400 mt-1 max-w-xs mx-auto">
                  অন্য কোনো ক্যাটাগরি বা ফিল্টার পরিবর্তন করে পুনরায় চেষ্টা করুন।
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-4 border-slate-200 hover:border-brand hover:text-brand rounded-xl text-xs h-9 px-4"
                  onClick={clearAll}
                >
                  সকল ফিল্টার রিসেট করুন
                </Button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
                  {products.map((product) => (
                    <ProductCard key={product.id} product={product} />
                  ))}
                </div>

                {/* Modern Numbered / Pagination Controls */}
                {meta && meta.totalPages > 1 && (
                  <div className="flex items-center justify-center gap-2 mt-8 bg-white border border-slate-200 rounded-2xl p-3">
                    <button
                      type="button"
                      disabled={page === 1}
                      onClick={() => setPage((p) => p - 1)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span>পূর্ববর্তী</span>
                    </button>

                    <span className="text-xs font-semibold text-slate-500 px-3">
                      পৃষ্ঠা {page} / {meta.totalPages}
                    </span>

                    <button
                      type="button"
                      disabled={page === meta.totalPages}
                      onClick={() => setPage((p) => p + 1)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                    >
                      <span>পরবর্তী</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
