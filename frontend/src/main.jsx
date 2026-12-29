import CanonicalHead from "./seo/CanonicalHead";
import { StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";

import "./index.css";
import StoreLoader from "./storefront/StoreLoader";
import Storefront, { StoreLayout } from "./Storefront";

import { CustomerPortal, CustomerHub, ManagementLogin, ManagementWorkspace } from "./LazyScreens";

const pathname = window.location.pathname.replace(/\/+$/, "") || "/";
let screen;

if (pathname === "/login") {
  screen = (
    <StoreLayout standalone>
      <StoreLoader />
      <Suspense fallback={<span hidden data-page-pending="" />}>
        <CustomerPortal />
      </Suspense>
    </StoreLayout>
  );
} else if (
  pathname === "/account" ||
  pathname.startsWith("/account/") ||
  pathname === "/orders" ||
  pathname.startsWith("/orders/")
) {
  screen = (
    <StoreLayout>
      <StoreLoader />
      <Suspense fallback={<span hidden data-page-pending="" />}>
        <CustomerHub />
      </Suspense>
    </StoreLayout>
  );
} else if (pathname === "/management/login") {
  screen = <ManagementLogin />;
} else if (pathname === "/dashboard" || pathname.startsWith("/dashboard/")) {
  screen = <ManagementWorkspace />;
} else {
  screen = <Storefront />;
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <CanonicalHead />
    <Suspense fallback={<p dir="rtl" role="status">در حال بارگذاری صفحه…</p>}>
      {screen}
    </Suspense>
  </StrictMode>,
);
