"use client";

import { ReactNode, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ChevronDown, Star } from "lucide-react";

import { Checkbox } from "@/components/ui/checkbox";
import { CURRENCY } from "@/lib/envSecret";
import { cn } from "@/lib/utils";
import { IBrand } from "@/redux/service/brand/type";
import { ICategory } from "@/redux/service/categories/type";
import { CategoryTree } from "./CategoryTree";

type TFilterProps = {
  categories: ICategory[];
  activeCat: string;
  handleCatChange: (id: string) => void;
  brands: IBrand[];
  selectedBrands: string[];
  toggleBrand: (id: string) => void;
  minPrice: number;
  maxPrice: number;
  onPriceChange: (min: number, max: number) => void;
  activeRating: number;
  onRatingChange: (rating: number) => void;
  onClearAll: () => void;
};

const BRANDS_SHOWN = 6;

const toBangla = (value: number) => value.toLocaleString("bn-BD");

function FilterSection({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(true);

  return (
    <section className="border-t border-slate-200 py-4 lg:first-of-type:border-t-0 lg:first-of-type:pt-0">
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        aria-expanded={open}
        className="flex w-full items-center justify-between text-sm font-bold text-slate-800 cursor-pointer"
      >
        <span>{title}</span>
        <ChevronDown className={cn("w-4 h-4 text-slate-400 transition-transform duration-200", open && "rotate-180")} />
      </button>
      {open && <div className="pt-3">{children}</div>}
    </section>
  );
}

type PriceFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
};

function PriceField({ label, value, onChange, onBlur }: PriceFieldProps) {
  return (
    <div className="relative min-w-0 flex-1">
      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-slate-400">{CURRENCY}</span>
      <input
        type="number"
        min={0}
        inputMode="numeric"
        placeholder={label}
        aria-label={`${label} মূল্য`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-6 pr-1.5 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-hidden focus:border-brand [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
      />
    </div>
  );
}

const PRICE_DELAY = 500;

/** Applies itself shortly after typing stops, so the list does not reload on every digit. */
function PriceFilter({ minPrice, maxPrice, onPriceChange }: Pick<TFilterProps, "minPrice" | "maxPrice" | "onPriceChange">) {
  const [min, setMin] = useState(minPrice ? String(minPrice) : "");
  const [max, setMax] = useState(maxPrice ? String(maxPrice) : "");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  // The price was changed elsewhere (cleared, for example): show that in the fields
  const [applied, setApplied] = useState({ min: minPrice, max: maxPrice });
  if (applied.min !== minPrice || applied.max !== maxPrice) {
    setApplied({ min: minPrice, max: maxPrice });
    setMin(minPrice ? String(minPrice) : "");
    setMax(maxPrice ? String(maxPrice) : "");
  }

  const apply = (minText: string, maxText: string) => {
    clearTimeout(timer.current);
    let low = Math.max(0, Number(minText) || 0);
    let high = Math.max(0, Number(maxText) || 0);
    // Typed the wrong way round: still show what was meant
    if (high > 0 && low > high) [low, high] = [high, low];
    if (low === applied.min && high === applied.max) return;
    setApplied({ min: low, max: high });
    onPriceChange(low, high);
  };

  const handleType = (minText: string, maxText: string) => {
    setMin(minText);
    setMax(maxText);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => apply(minText, maxText), PRICE_DELAY);
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        apply(min, max);
      }}
      className="flex items-center gap-2"
    >
      <PriceField label="সর্বনিম্ন" value={min} onChange={(value) => handleType(value, max)} onBlur={() => apply(min, max)} />
      <span className="text-slate-400">–</span>
      <PriceField label="সর্বোচ্চ" value={max} onChange={(value) => handleType(min, value)} onBlur={() => apply(min, max)} />
    </form>
  );
}

function RatingFilter({ activeRating, onRatingChange }: Pick<TFilterProps, "activeRating" | "onRatingChange">) {
  return (
    <div className="-mx-2 space-y-0.5">
      {[5, 4, 3, 2, 1].map((rating) => {
        const isSelected = activeRating === rating;
        return (
          <button
            key={rating}
            type="button"
            aria-pressed={isSelected}
            aria-label={rating === 5 ? "৫ স্টার" : `${toBangla(rating)} স্টার ও তার বেশি`}
            onClick={() => onRatingChange(isSelected ? 0 : rating)}
            className={cn(
              "flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm transition-colors cursor-pointer",
              isSelected ? "bg-brand-light font-semibold text-brand" : "text-slate-600 hover:bg-slate-50"
            )}
          >
            <span
              className={cn(
                "flex w-4 h-4 shrink-0 items-center justify-center rounded-full border",
                isSelected ? "border-brand" : "border-slate-300"
              )}
            >
              {isSelected && <span className="w-2 h-2 rounded-full bg-brand" />}
            </span>
            <span className="flex gap-0.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <Star
                  key={star}
                  className={cn(
                    "w-4 h-4",
                    star <= rating ? "fill-amber-400 text-amber-400" : "fill-slate-200 text-slate-200"
                  )}
                />
              ))}
            </span>
            {rating < 5 && <span className="text-xs">ও বেশি</span>}
          </button>
        );
      })}
    </div>
  );
}

export function FilterSidebar({
  categories,
  activeCat,
  handleCatChange,
  brands,
  selectedBrands,
  toggleBrand,
  minPrice,
  maxPrice,
  onPriceChange,
  activeRating,
  onRatingChange,
  onClearAll,
}: TFilterProps) {
  const [showAllBrands, setShowAllBrands] = useState(false);
  const visibleBrands = showAllBrands ? brands : brands.slice(0, BRANDS_SHOWN);

  const hasFilters =
    Boolean(activeCat) || selectedBrands.length > 0 || minPrice > 0 || maxPrice > 0 || activeRating > 0;

  return (
    <div>
      {/* Mobile sheet only: on desktop "clear all" is next to the active filters */}
      <div className="flex h-6 items-center justify-between mb-4 lg:hidden">
        <h2 className="text-base font-bold text-slate-900">ফিল্টার</h2>
        {hasFilters && (
          <button
            type="button"
            onClick={onClearAll}
            className="text-xs font-semibold text-brand hover:underline underline-offset-2 cursor-pointer"
          >
            সব মুছুন
          </button>
        )}
      </div>

      <FilterSection title="ক্যাটাগরি">
        <CategoryTree categories={categories} activeCat={activeCat} handleCatChange={handleCatChange} />
      </FilterSection>

      <FilterSection title="মূল্য">
        <PriceFilter minPrice={minPrice} maxPrice={maxPrice} onPriceChange={onPriceChange} />
      </FilterSection>

      {brands.length > 0 && (
        <FilterSection title="ব্র্যান্ড">
          <div className="-mx-2 space-y-0.5">
            {visibleBrands.map((brand) => (
              <label
                key={brand.id}
                className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <Checkbox
                  checked={selectedBrands.includes(brand.id)}
                  onCheckedChange={() => toggleBrand(brand.id)}
                  className="data-[state=checked]:bg-brand data-[state=checked]:border-brand"
                />
                {brand.logo && (
                  <Image
                    src={brand.logo}
                    width={40}
                    height={40}
                    alt=""
                    className="w-5 h-5 rounded object-cover shrink-0"
                  />
                )}
                <span className="truncate">{brand.name}</span>
              </label>
            ))}
          </div>
          {brands.length > BRANDS_SHOWN && (
            <button
              type="button"
              onClick={() => setShowAllBrands((p) => !p)}
              className="mt-2 text-xs font-semibold text-brand hover:underline underline-offset-2 cursor-pointer"
            >
              {showAllBrands ? "কম দেখুন" : `আরও ${toBangla(brands.length - BRANDS_SHOWN)} টি দেখুন`}
            </button>
          )}
        </FilterSection>
      )}

      <FilterSection title="রেটিং">
        <RatingFilter activeRating={activeRating} onRatingChange={onRatingChange} />
      </FilterSection>
    </div>
  );
}
