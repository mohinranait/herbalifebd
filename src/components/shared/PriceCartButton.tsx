"use client";

import { ShoppingBag } from "lucide-react";
import { cn } from "@/lib/utils";
import { CURRENCY } from "@/lib/envSecret";
import { useAppDispatch, useAppSelector } from "@/hooks/hooks";
import { toggleCartDroware } from "@/redux/features/cartSlice";

type Props = {
  className?: string;
};

const FloatingCartButton = ({ className }: Props) => {
  const dispatch = useAppDispatch();
  const { subtotal, totalItems } = useAppSelector((state) => state.cart);

  if (totalItems <= 0) return null;

  const handleClick = () => {
    dispatch(toggleCartDroware());
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label="Shopping Cart Drawer"
      className={cn(
        // On a phone the bar with the buy buttons has the cart, and this one would cover the page
        `fixed right-0 top-1/2 -translate-y-1/2 z-40
        max-md:[body:has([data-buy-bar])_&]:hidden
        cursor-pointer overflow-hidden
        rounded-l-md border border-slate-200 border-r-0
        bg-white
        transition-colors duration-200
        group select-none outline-hidden`,
        className
      )}
      title="কার্ট ওপেন করুন"
    >
      <div className="flex flex-col min-w-16 md:min-w-[68px]">
        {/* Top: Icon & Item Count */}
        <div className="bg-white px-2 py-1.5 flex flex-col items-center justify-center border-b border-slate-100 transition-colors group-hover:bg-brand-light">
          <div className="relative mb-0.5">
            <ShoppingBag className="w-4 h-4 md:w-[18px] md:h-[18px] text-brand" />
            <span className="absolute -top-0.5 -right-1 w-1.5 h-1.5 rounded-full bg-rose-500" />
          </div>
          <span className="text-[10px] md:text-[11px] font-bold text-slate-800 leading-none">
            {totalItems} টি পণ্য
          </span>
        </div>

        {/* Bottom: Price in Brand Color */}
        <div className="bg-brand text-brand-foreground py-1 px-2 text-center font-bold text-[11px] md:text-xs transition-colors group-hover:bg-brand-hover">
          <span>{CURRENCY} {subtotal}</span>
        </div>
      </div>
    </button>
  );
};

export default FloatingCartButton;
