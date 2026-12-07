"use client";

import React from "react";
import Link from "next/link";
import { Heart, Trash2, ShoppingBag } from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/hooks/hooks";
import { clearWishlist } from "@/redux/features/wishlistSlice";
import ProductCard from "@/components/products/ProductCard";
import PersistReady from "@/providers/PersistReady";
import { Button } from "@/components/ui/button";

export default function WishlistPage() {
  return (
    <PersistReady fallback={<div className="min-h-[70vh] bg-[#f8fafc]" />}>
      <WishlistContent />
    </PersistReady>
  );
}

function WishlistContent() {
  const { items } = useAppSelector((state) => state.wishlist);
  const dispatch = useAppDispatch();

  if (items.length === 0) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center px-4 py-16 bg-[#f8fafc]">
        <div className="text-center max-w-md bg-white border border-slate-200 rounded-2xl p-8 sm:p-12">
          <div className="w-20 h-20 rounded-full bg-rose-50 text-rose-500 flex items-center justify-center mx-auto mb-5 border border-rose-100">
            <Heart className="w-10 h-10" />
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-800 mb-2">
            আপনার উইশলিস্ট বর্তমানে খালি
          </h2>
          <p className="text-sm text-slate-500 mb-6 leading-relaxed">
            পছন্দের পণ্যগুলোর হার্ট আইকনে ক্লিক করে এখানে সংরক্ষণ করে রাখতে পারেন।
          </p>
          <Link href="/shop">
            <Button size="lg" className="bg-brand hover:bg-brand-hover text-white font-semibold rounded-xl h-11 px-8 gap-2 cursor-pointer">
              <ShoppingBag className="w-4 h-4" />
              <span>কেনাকাটা শুরু করুন</span>
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] py-8 px-3 sm:px-4">
      <div className="container mx-auto max-w-[1276px] space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-800 flex items-center gap-2.5">
              <Heart className="w-6 h-6 text-rose-500 fill-rose-500" />
              <span>পছন্দের তালিকা (Wishlist)</span>
              <span className="text-xs font-semibold bg-rose-50 text-rose-600 px-2.5 py-0.5 rounded-full border border-rose-200">
                {items.length} টি পণ্য
              </span>
            </h1>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => dispatch(clearWishlist())}
            className="text-rose-600 border-rose-200 hover:bg-rose-50 gap-1.5 self-start sm:self-auto cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>সব মুছুন</span>
          </Button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2 xl:gap-3 2xl:gap-4">
          {items.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </div>
    </div>
  );
}
