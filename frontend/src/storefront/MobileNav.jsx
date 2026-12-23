import { useSyncExternalStore } from "react";
import HubIcon from "../customer-hub/Icons";
import { useCart } from "../cart/CartProvider";
import { subscribeStoreLocation } from "./store-navigation";
import { number } from "./store-api";

function SymbolIcon({ path }) {
  return <svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor"
    strokeWidth="1.7" fill="none" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
    <path d={path} />
  </svg>;
}

function subscribe(listener) {
  window.addEventListener("customer-hub:navigate", listener);
  const unsubscribe = subscribeStoreLocation(listener);
  return () => {
    window.removeEventListener("customer-hub:navigate", listener);
    unsubscribe();
  };
}

export default function MobileNav() {
  const { cart } = useCart();
  const { pathname, search } = new URL(useSyncExternalStore(subscribe, () => window.location.href));
  const path = pathname.replace(/\/+$/, "") || "/";
  const favorite = path === "/account" && new URLSearchParams(search).get("tab") === "favorites";
  const count = cart?.item_count || 0;
  const items = [
    ["/", "خانه", <SymbolIcon path="M3 10 12 3l9 7v11h-6v-7H9v7H3Z" />, path === "/"],
    ["/categories", "دسته‌ها", <SymbolIcon path="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z" />, path === "/categories" || path.startsWith("/products/category/")],
    ["/cart", "سبد خرید", <SymbolIcon path="M5 7h14l1 14H4ZM8 8V6a4 4 0 0 1 8 0v2" />, path === "/cart" || path === "/checkout"],
    ["/account?tab=favorites", "علاقه‌مندی‌ها", <HubIcon name="heart" />, favorite],
    ["/account", "حساب من", <HubIcon name="user" />, !favorite && /^\/(account|login|orders)(\/|$)/.test(path)],
  ];
  return <nav className="ds-bottom" aria-label="ناوبری موبایل">
    {items.map(([href, label, icon, active]) =>
      <a key={href} href={href} aria-label={href === "/cart" && count ? "سبد خرید، " + number(count) + " کالا" : undefined} aria-current={active ? "page" : undefined}>
        {icon}
        {href === "/cart" && count > 0 && <b key={count}>{number(count)}</b>}
        {label}
      </a>)}
  </nav>;
}
