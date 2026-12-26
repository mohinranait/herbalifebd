"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, ShoppingBag, ShoppingCart, User } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAppDispatch, useAppSelector } from "@/hooks/hooks";
import { toggleCartDroware } from "@/redux/features/cartSlice";
import { setLoginModalOpen } from "@/redux/features/uiSlice";
import WhatsAppIcon from "../svg/WhatsApp";
import { useGetAppSettingQuery } from "@/redux/service/setting";
import { formatWhatsappNumber } from "./WhatsAppButton";

const itemClass = (isActive: boolean) =>
  cn(
    "flex flex-col items-center justify-center gap-1 py-1 px-3 rounded-xl transition-all active:scale-95",
    isActive ? "text-primary" : "text-muted-foreground hover:text-foreground"
  );

export default function BottomNav() {
  const {totalItems} = useAppSelector(state => state.cart)
  const {user} = useAppSelector(state => state.auth)
  const dispatch = useAppDispatch();
  const {data:appSetting} = useGetAppSettingQuery()
  const pathname = usePathname();
  const isCartPage = pathname === "/cart";
  const isAccountPage = pathname.startsWith("/dashboard");

  const navItems = [
  {
    href: "/",
    label: "Home",
    icon: Home,
  },
  {
    href: "/shop",
    label: "Shop",
    icon: ShoppingBag,
  },
   {
    href:`https://wa.me/${formatWhatsappNumber(appSetting?.contactPhone || "")}`,
    label: "WhatsApp",
    icon: WhatsAppIcon,
  },
];

  return (
    // Gives its place to the add to cart / buy now bar of a product page
    <div className="fixed bottom-0 left-0 right-0 z-50 border-t bg-white backdrop-blur-lg md:hidden [body:has([data-buy-bar])_&]:hidden">
      <nav className="flex items-center justify-around py-2">
        {navItems.map((item) => {
          const isActive = pathname === item.href;
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={itemClass(isActive)}
            >
              <Icon
                size={24}
                strokeWidth={isActive ? 2.5 : 2}
                className="transition-all"
              />
              <span className="text-[10px] font-medium">{item.label}</span>
            </Link>
          );
        })}

        {/* Opens the cart drawer, which has the link to the cart page */}
        <button
          type="button"
          onClick={() => dispatch(toggleCartDroware())}
          className={cn(itemClass(isCartPage), "cursor-pointer")}
        >
          <div className="relative">
            <ShoppingCart size={24} strokeWidth={isCartPage ? 2.5 : 2} />
            <span className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-red-500 text-[10px] font-medium text-white flex items-center justify-center">
              {totalItems}
            </span>
          </div>
          <span className="text-[10px] font-medium">Cart</span>
        </button>

        {/* On mobile the account button is here instead of in the header */}
        {user?.id ? (
          <Link
            href={user.role === "Admin" ? "/admin" : "/dashboard"}
            className={itemClass(isAccountPage)}
          >
            <User size={24} strokeWidth={isAccountPage ? 2.5 : 2} />
            <span className="text-[10px] font-medium">Profile</span>
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => dispatch(setLoginModalOpen({ isOpen: true }))}
            className={cn(itemClass(false), "cursor-pointer")}
          >
            <User size={24} strokeWidth={2} />
            <span className="text-[10px] font-medium">Login</span>
          </button>
        )}
      </nav>
    </div>
  );
}