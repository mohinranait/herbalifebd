"use client";

import { useState, useRef, useEffect } from "react";
import { Search, User, ShoppingBag, Zap, X, Heart } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAppDispatch, useAppSelector } from "@/hooks/hooks";
import { setLoginModalOpen } from "@/redux/features/uiSlice";
import LoginModal from "./login-modal";
import { toggleCartDroware } from "@/redux/features/cartSlice";
import { useGetCategoriesQuery } from "@/redux/service/categories";
import { useGetAppSettingQuery } from "@/redux/service/setting";

import CategoryMenu from "./CategoryMenu";
import SearchInput from "./SearchInput";
import { MobileMenu } from "./MobileMenu";
import HeaderLogo from "./HeaderLogo";
import MarqueText from "./MarqueText";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/hooks/useTranslation";

export default function Header({ hasBrands = false, hasOffers = false }: { hasBrands?: boolean; hasOffers?: boolean }) {
  const t = useTranslation();
  const [searchQuery, setSearchQuery] = useState("");
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const mobileInputRef = useRef<HTMLInputElement>(null);

  const { user } = useAppSelector((state) => state.auth);
  const { totalItems } = useAppSelector((state) => state.cart);
  const wishlistItems = useAppSelector((state) => state.wishlist?.items || []);
  const { data: appSetting } = useGetAppSettingQuery();
  const dispatch = useAppDispatch();
  const router = useRouter();

  const { data: categoryData } = useGetCategoriesQuery("status=true&isDelete=false&hasProducts=true");
  const categories = categoryData?.data || [];

  // Focus input when mobile search is opened
  useEffect(() => {
    if (isMobileSearchOpen) {
      mobileInputRef.current?.focus();
    }
  }, [isMobileSearchOpen]);

  // The first sentence can be changed from the translations page in the admin panel
  const searchPhrases = [
    t["search-placeholder"] || "আপনার কাঙ্খিত পণ্য সার্চ করুন...",
    "কিচেন টুলস, কেটলি বা আয়রন খুঁজছেন?",
    "হেয়ার ট্রিমার, হেডফোন, ইয়ারবাডস...",
    "রুম হিটার, মিনি ফ্যান ও ঘরোয়া গ্যাজেটস...",
  ];

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/shop?search=${encodeURIComponent(searchQuery)}`);
      setIsMobileSearchOpen(false);
    }
  };

  return (
    <>
      {/* 1. Top Announcement Bar - Not sticky, scrolls away naturally */}
      <MarqueText />

      {/* 2. Main Sticky Header - Sticks to top:0 for the entire page scroll */}
      <header className="sticky top-0 z-50 w-full bg-white border-b border-slate-200 shadow-2xs">
        <div className="container mx-auto px-3 sm:px-4 py-2.5 md:py-3">
          <div className="flex items-center justify-between gap-2 sm:gap-4 md:gap-6">
            {/* Mobile: hamburger left, logo in the middle, search right. The first and the
                last are equally wide, so the logo stays centered. */}
            <MobileMenu hasBrands={hasBrands} hasOffers={hasOffers} />
            <div className="flex md:hidden min-w-0">
              <HeaderLogo />
            </div>

            {/* Desktop Left: Logo & Simple Clean Navigation */}
            <div className="hidden md:flex items-center gap-5 lg:gap-7 shrink-0">
              <HeaderLogo />

              <nav className="flex items-center gap-4 lg:gap-5 text-sm font-medium text-slate-700 whitespace-nowrap">
                {/* Category Dropdown */}
                <CategoryMenu categories={categories} />

                {/* Flash Sale */}
                {hasOffers && (
                  <Link
                    href="/offers"
                    className="flex items-center gap-1 hover:text-brand transition-colors"
                  >
                    <Zap className="w-4 h-4 text-brand fill-brand" />
                    <span>{t["flash-sale"] || "ফ্ল্যাশ সেল"}</span>
                  </Link>
                )}

                {/* All Products */}
                <Link
                  href="/shop"
                  className="hover:text-brand transition-colors"
                >
                  {t["all-products-title"] || "সকল প্রডাক্ট"}
                </Link>
              </nav>
            </div>

            {/* Desktop Center: Simple Clean Search Bar */}
            <form
              onSubmit={handleSearch}
              className="hidden md:flex flex-1 min-w-[160px] max-w-md lg:max-w-lg mx-2"
            >
              <div className="flex w-full items-center">
                <SearchInput
                  phrases={searchPhrases}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full h-10 px-3.5 text-sm bg-slate-50 border border-slate-200 border-r-0 rounded-l-lg focus:outline-hidden focus:bg-white focus:border-brand text-slate-800 placeholder:text-slate-400 transition-colors"
                />
                <button
                  type="submit"
                  className="h-10 px-4 bg-brand hover:bg-brand-hover text-brand-foreground rounded-r-lg flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <Search className="h-4 w-4" />
                </button>
              </div>
            </form>

            {/* Right Action Buttons */}
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              {/* Mobile Search Toggle Button */}
              <button
                type="button"
                onClick={() => setIsMobileSearchOpen((prev) => !prev)}
                aria-label="সার্চ অপশন খুলুন"
                className={cn(
                  "relative h-10 w-10 sm:h-11 sm:w-11 rounded-full border border-slate-200 hover:border-brand hover:text-brand hover:bg-brand-light text-slate-700 flex items-center justify-center transition-all cursor-pointer md:hidden shadow-2xs active:scale-95",
                  isMobileSearchOpen &&
                    "bg-brand-light border-brand text-brand ring-2 ring-brand/30"
                )}
              >
                {isMobileSearchOpen ? (
                  <X className="h-4.5 w-4.5" />
                ) : (
                  <Search className="h-4.5 w-4.5" />
                )}
              </button>

              {/* On mobile account and cart are in the bottom navigation, the wishlist in the menu */}
              {user?.id ? (
                <button
                  type="button"
                  onClick={() =>
                    router.push(user?.role === "Admin" ? "/admin" : "/dashboard")
                  }
                  className="hidden md:flex items-center justify-center w-11 h-11 uppercase text-sm font-bold rounded-full border border-slate-200 hover:border-brand hover:bg-brand-light hover:text-brand text-slate-700 transition-colors cursor-pointer shadow-2xs active:scale-95"
                >
                  {user?.name?.[0]?.toUpperCase()}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => dispatch(setLoginModalOpen({ isOpen: true }))}
                  aria-label="লগইন করুন"
                  className="hidden md:flex items-center justify-center w-11 h-11 rounded-full border border-slate-200 hover:border-brand hover:text-brand hover:bg-brand-light text-slate-700 transition-colors cursor-pointer shadow-2xs active:scale-95"
                >
                  <User className="w-4.5 h-4.5 text-slate-600" />
                </button>
              )}

              {/* Wishlist Link */}
              {appSetting?.features?.wishlist !== false && (
                <Link
                  href="/wishlist"
                  aria-label="উইশলিস্ট"
                  className="relative h-11 w-11 rounded-full border border-slate-200 hover:border-rose-400 hover:text-rose-500 hover:bg-rose-50 text-slate-700 hidden md:flex items-center justify-center transition-colors cursor-pointer shadow-2xs active:scale-95"
                >
                  <Heart className="h-4.5 w-4.5" />
                  {wishlistItems.length > 0 && (
                    <span className="absolute -top-1 -right-1 bg-rose-500 text-white text-[10px] font-bold rounded-full h-5 w-5 flex items-center justify-center shadow-xs">
                      {wishlistItems.length}
                    </span>
                  )}
                </Link>
              )}

              {/* Cart Button */}
              <button
                type="button"
                onClick={() => dispatch(toggleCartDroware())}
                aria-label="শপিং ব্যাগ"
                className="relative h-11 w-11 rounded-full border border-slate-200 hover:border-brand hover:text-brand hover:bg-brand-light text-slate-700 hidden md:flex items-center justify-center transition-colors cursor-pointer shadow-2xs active:scale-95"
              >
                <ShoppingBag className="h-4.5 w-4.5" />
                {totalItems > 0 && (
                  <span className="absolute -top-1 -right-1 bg-brand text-brand-foreground text-[10px] font-bold rounded-full h-5 w-5 flex items-center justify-center shadow-xs">
                    {totalItems}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Mobile Collapsible Search Row */}
          {isMobileSearchOpen && (
            <div className="md:hidden pt-2.5 pb-0.5 animate-in fade-in slide-in-from-top-2 duration-200">
              <form onSubmit={handleSearch} className="relative flex items-center w-full">
                <SearchInput
                  ref={mobileInputRef}
                  phrases={searchPhrases}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full h-10 pl-3.5 pr-20 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:bg-white focus:border-brand text-slate-800 placeholder:text-slate-400 transition-all shadow-xs"
                />
                <div className="absolute right-1 flex items-center gap-1">
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      className="p-1 text-slate-400 hover:text-slate-600 rounded-full cursor-pointer"
                      aria-label="ক্লিয়ার করুন"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="submit"
                    className="h-8 px-3 bg-brand hover:bg-brand-hover text-brand-foreground rounded-md flex items-center justify-center transition-colors cursor-pointer text-xs font-medium gap-1 shadow-xs"
                  >
                    <Search className="h-3.5 w-3.5" />
                    <span>খুঁজুন</span>
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </header>

      <LoginModal />
    </>
  );
}
