"use client";

import { ArrowRight, ChevronDown, ChevronRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { PointerEvent, useEffect, useRef, useState } from "react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { categoryHref } from "@/lib/category-link";
import { PRODUCT_IMG } from "@/lib/default-import";
import { cn } from "@/lib/utils";
import { ICategory } from "@/redux/service/categories/type";

// Opening waits a moment so the mouse can pass over the header without opening
// the menu; closing waits so it can cross the gap between button and panel.
const OPEN_DELAY = 80;
const CLOSE_DELAY = 200;

/** Desktop header menu: main categories as picture rows, sub-categories under their parent. */
export default function CategoryMenu({ categories }: { categories: ICategory[] }) {
  const ids = new Set(categories.map((cat) => cat.id));
  const roots = categories.filter((cat) => !cat.parentId || !ids.has(cat.parentId));
  const twoColumns = roots.length > 4;

  const [open, setOpen] = useState(false);
  // Opened by hover: closes when the mouse leaves. A click keeps it open.
  const byHover = useRef(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const handleEnter = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return; // touch opens it with a tap
    clearTimeout(timer.current);
    if (open) return;
    timer.current = setTimeout(() => {
      byHover.current = true;
      setOpen(true);
    }, OPEN_DELAY);
  };

  const handleLeave = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    clearTimeout(timer.current);
    if (open && byHover.current) timer.current = setTimeout(() => setOpen(false), CLOSE_DELAY);
  };

  const handleOpenChange = (next: boolean) => {
    clearTimeout(timer.current);
    if (next) byHover.current = false;
    setOpen(next);
  };

  return (
    <DropdownMenu modal={false} open={open} onOpenChange={handleOpenChange}>
      <DropdownMenuTrigger asChild>
        <button
          ref={triggerRef}
          type="button"
          onPointerEnter={handleEnter}
          onPointerLeave={handleLeave}
          onPointerDown={(e) => {
            // First click after a hover keeps the menu open instead of closing it
            if (open && byHover.current) {
              e.preventDefault();
              byHover.current = false;
            }
          }}
          className="group flex items-center gap-1.5 hover:text-brand data-[state=open]:text-brand transition-colors cursor-pointer py-1 outline-hidden focus-visible:text-brand"
        >
          <span>ক্যাটাগরি</span>
          <ChevronDown className="w-4 h-4 text-slate-400 transition-transform duration-200 group-data-[state=open]:rotate-180 group-data-[state=open]:text-brand" />
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="start"
        sideOffset={14}
        collisionPadding={16}
        // Only cancels a pending close: entering a panel that is fading out must not reopen it
        onPointerEnter={() => open && clearTimeout(timer.current)}
        onPointerLeave={handleLeave}
        // The button decides for itself what a click on it does
        onInteractOutside={(e) => {
          if (triggerRef.current?.contains(e.target as Node)) e.preventDefault();
        }}
        // Moving the mouse away must not pull the focus back to the button
        onCloseAutoFocus={(e) => byHover.current && e.preventDefault()}
        className={cn(
          "flex flex-col p-0 overflow-hidden bg-white border border-slate-200 rounded-xl shadow-lg z-50",
          "max-h-[min(36rem,var(--radix-dropdown-menu-content-available-height))]",
          twoColumns ? "w-[600px]" : "w-[320px]"
        )}
      >
        <div
          className={cn(
            "grid gap-1 p-3 overflow-y-auto min-h-0",
            twoColumns ? "grid-cols-2" : "grid-cols-1"
          )}
        >
          {roots.map((cat) => {
            const children = categories.filter((child) => child.parentId === cat.id);

            return (
              <div key={cat.id} className="min-w-0">
                <DropdownMenuItem asChild>
                  <Link
                    href={categoryHref(cat)}
                    className="group/item flex items-center gap-3 p-2 rounded-xl border border-transparent cursor-pointer transition-colors focus:border-brand-border focus:bg-brand-light"
                  >
                    <span className="w-14 h-14 rounded-lg overflow-hidden bg-slate-50 border border-slate-200 shrink-0">
                      <Image
                        src={cat.thumbnail || `/${PRODUCT_IMG}`}
                        alt=""
                        width={112}
                        height={112}
                        className="w-full h-full object-cover transition-transform duration-300 group-focus/item:scale-110"
                      />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-slate-800 transition-colors group-focus/item:text-brand!">
                        {cat.name}
                      </span>
                      {cat.totalProducts > 0 && (
                        <span className="block mt-0.5 text-xs text-slate-500 group-focus/item:text-slate-500!">{cat.totalProducts} টি পণ্য</span>
                      )}
                    </span>
                    <ChevronRight className="w-4 h-4 shrink-0 text-slate-300 transition-all group-focus/item:translate-x-0.5 group-focus/item:text-brand!" />
                  </Link>
                </DropdownMenuItem>

                {children.length > 0 && (
                  <div className="ml-9 mb-1 pl-[41px] border-l border-slate-200">
                    {children.map((child) => (
                      <DropdownMenuItem key={child.id} asChild>
                        <Link
                          href={categoryHref(child)}
                          className="block truncate px-2 py-1 rounded-md text-[13px] text-slate-600 cursor-pointer transition-colors focus:bg-brand-light focus:text-brand"
                        >
                          {child.name}
                        </Link>
                      </DropdownMenuItem>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <DropdownMenuItem asChild>
          <Link
            href="/categories"
            className="flex items-center justify-center gap-1.5 rounded-none border-t border-slate-200 bg-slate-50 py-3 text-sm font-semibold text-brand cursor-pointer transition-colors focus:bg-brand-light focus:text-brand"
          >
            <span>সব ক্যাটাগরি দেখুন</span>
            <ArrowRight className="w-4 h-4 text-brand" />
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
