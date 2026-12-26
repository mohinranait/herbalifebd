import { useRouter } from "next/navigation";
import { useAppDispatch } from "@/hooks/hooks";
import { setUser } from "@/redux/features/authSlice";
import { setLoginModalOpen } from "@/redux/features/uiSlice";
import { User } from "@/redux/service/auth/type";

// Someone who logs in here is about to buy: they stay on the page
const SHOPPING_PAGES = /^\/(checkout|cart|products|landing)(\/|$)/;

/** The page a login leads to: this one while shopping, `?next=` of the login page, or the dashboard. */
export function pageAfterLogin(): string {
  const { pathname, search } = window.location;
  if (SHOPPING_PAGES.test(pathname)) return pathname + search;
  const next = pathname === "/user-auth" ? new URLSearchParams(search).get("next") : null;
  // A path of this shop only: "//other.site" would leave it
  return next && /^\/(?![/\\])/.test(next) ? next : "/dashboard";
}

/** What happens once the server has logged the visitor in. */
export function useAfterLogin() {
  const dispatch = useAppDispatch();
  const router = useRouter();

  return (user: User) => {
    dispatch(setUser({ user }));
    dispatch(setLoginModalOpen({ isOpen: false }));

    const next = pageAfterLogin();
    if (user.role === "Admin") router.push("/admin");
    else if (next !== window.location.pathname + window.location.search) router.push(next);
  };
}
