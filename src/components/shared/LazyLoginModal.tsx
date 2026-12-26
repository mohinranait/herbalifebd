"use client";

import dynamic from "next/dynamic";
import { useAppSelector } from "@/hooks/hooks";

const LoginModal = dynamic(() => import("./login-modal"), { ssr: false });

/** The login window for a page without the shop header (landing pages): loaded when it is first opened. */
export default function LazyLoginModal() {
  const isOpen = useAppSelector((state) => state.ui.loginModal.isOpen);
  return isOpen ? <LoginModal /> : null;
}
