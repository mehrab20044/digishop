import StoreError from "./pages/StoreError";
import useStore from "./storefront/useStore";
import StoreMark from "./appearance/StoreMark";
import CategoryDirectory from "./storefront/CategoryDirectory";
import StoreLoader from "./storefront/StoreLoader";
import StoreHome from "./storefront/StoreHome";
import { StoreThemeProvider } from "./appearance/StoreTheme";
import {
  useStoreTheme,
  themeVariables,
} from "./appearance/theme";
import StoreFooter from "./storefront/StoreFooter";
import CategoryRoute from "./storefront/CategoryRoute";
import CatalogLayout from "./storefront/CatalogLayout";
import QuickView from "./storefront/QuickView";

import { CartProvider, CartBadge } from "./cart/CartProvider";
import CartPage from "./cart/CartPage";
import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import {
  catalogHref,
  cover,
  productPrice,
  number,
  pageNumber,
} from "./storefront/store-api";
import "./storefront/storefront.css";
import StoreCustomerLink from "./StoreCustomerLink";
import StoreSearch from "./storefront/StoreSearch";
import MobileNav from "./storefront/MobileNav";
import CategoryMenu from "./storefront/CategoryMenu";

import { useStoreLocation } from "./storefront/store-navigation";

import { flattenCategoryTree, useCategoryTree } from "./storefront/category-data";


import StoreExperience from "./appearance/StoreExperience";
import "./appearance/design-system.css";
import "./storefront/navigation.css";
import "./storefront/home.css";
import "./storefront/catalog.css";
import "./orders/purchase.css";
import "./customer-hub/account.css";
import "./appearance/store-polish.css";
import "./storefront/showcase.css";

const ProductContent = lazy(() => import("./storefront/ProductContent"));
const PublicPage = lazy(() => import("./pages/PublicPage"));
const CheckoutPage = lazy(() => import("./orders/CheckoutPage"));
const OrdersPage = lazy(() => import("./orders/OrdersPage"));
const OrderDetailPage = lazy(() => import("./orders/OrderDetailPage"));
const FakePaymentPage = lazy(() => import("./payments/FakePaymentPage"));

function Icon({ name, size = 22, ...props }) {
  const paths = {
    search: (
      <>
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="m16 16 4.5 4.5" />
      </>
    ),
    user: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 22v-3a8 8 0 0 1 16 0v3" />
      </>
    ),
    bag: (
      <>
        <path d="M5 7h14l1 14H4L5 7Z" />
        <path d="M8 8V6a4 4 0 0 1 8 0v2" />
      </>
    ),
    arrow: (
      <>
        <path d="M19 12H5m6-6-6 6 6 6" />
      </>
    ),
    grid: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="2" />
        <rect x="14" y="3" width="7" height="7" rx="2" />
        <rect x="3" y="14" width="7" height="7" rx="2" />
        <rect x="14" y="14" width="7" height="7" rx="2" />
      </>
    ),
    phone: (
      <>
        <rect x="6" y="2" width="12" height="20" rx="3" />
        <path d="M10 18h4M10 5h4" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    close: <path d="m6 6 12 12M6 18 18 6" />,
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {paths[name] || paths.grid}
    </svg>
  );
}

function ProductImage({ src, name, eager = false }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed)
    return (
      <div className="sf-no-image">
        <Icon name="phone" size={54} />
        <span>تصویر ثبت نشده</span>
      </div>
    );
  return (
    <img
      src={src}
      alt={name}
      decoding="async"
      fetchPriority={eager ? "high" : "auto"}
      loading={eager ? "eager" : "lazy"}
      onError={() => setFailed(true)}
    />
  );
}

function Header({ search }) {
  return (
    <>
      {document.querySelector('meta[name="portfolio-demo"]') && (
        <aside className="sf-demo" aria-label="نسخهٔ نمایشی">
          <span>نسخهٔ نمایشی · پرداخت و ارسال آزمایشی</span>
          <span>۱۰٪ تخفیف با کد <bdi dir="ltr">DEMO10</bdi></span>
        </aside>
      )}
      <header className="sf-header">
        <div className="sf-container sf-header-main">
          <a className="sf-brand" href="/" aria-label="دیجی‌شاپ، صفحهٔ اصلی">
            <StoreMark />
            <span>
              دیجی‌شاپ<small>DIGISHOP</small>
            </span>
          </a>
          <StoreSearch key={search} search={search}><Icon name="search" /></StoreSearch>
          <StoreCustomerLink />
          <CartBadge />
        </div>
        <nav
          className="sf-container sf-nav sf-category-nav"
          aria-label="منوی فروشگاه"
        >
          <CategoryMenu />
          <a href="/products" aria-label="همهٔ محصولات"><span><span className="ds-all-prefix">همهٔ </span>محصولات</span></a>
          <a href="/products?ordering=-sales">پرفروش‌ترین‌ها</a>
          <a href="/products?ordering=-created_at">جدیدترین‌ها</a>
        </nav>
      </header>
    </>
  );
}

function HomePage() {
  const list = useStore("products/showcase/");
  return (
    <StoreHome
      products={Array.isArray(list.data) ? list.data : list.data?.results || []}
      hotIds={list.data?.hot_ids}
      brands={list.data?.top_brands}
      offer={list.data?.offer}
      loading={!list.data && !list.error}
      failure={list.error && <StoreError heading="h2" error={list.error} retry={list.retry} />}
      Card={ProductCard}
    />
  );
}

export function AppearanceProducts() {
  const { data } = useStore("products/?page=1");
  const items = Array.isArray(data) ? data : data?.results;
  const samples = items?.length ? items.slice(0, 4) : [
    { id: 0, name: "هدفون بی‌سیم", is_available: true, effective_price: 6490000 },
  ];
  return <div className="sf-products">{samples.map(product =>
    <ProductCard key={product.id} product={product} preview />
  )}</div>;
}

function ProductCard({ product, preview = false }) {
  const [quick, setQuick] = useState(false);
  const models = product.variants?.filter(v => v.is_active && v.stock > 0 && v.price > 0).length;
  const image = cover(product);
  return (
    <article className="sf-product-card cf-card">
      <a href={`/products/${product.id}`} className="sf-product-link" aria-label={product.name + "، " + (product.is_available ? productPrice(product) : "ناموجود")}>
        <div className="sf-product-image">
          <span
            className={`sf-stock ${product.is_available ? "" : "sf-unavailable"}`}
          >
            {product.is_available ? "موجود" : "ناموجود"}
          </span>
          <ProductImage key={image} src={image} name={product.name} />
        </div>
        <div className="sf-product-info">
          <span className="sf-product-brand">
            {product.category?.name || product.brand?.name || "دیجی‌شاپ"}
            {models > 1 && <small>{number(models)} مدل</small>}
          </span>
          <h3><bdi>{product.name}</bdi></h3>
          <p>
            {product.short_description ||
              product.category?.name ||
              "مشاهدهٔ مشخصات محصول"}
          </p>
          <div className="sf-product-bottom">
            <strong>
              {product.is_available
                ? productPrice(product)
                : "ناموجود"}
            </strong>
            <span className="sf-card-arrow">
              <Icon name="arrow" size={18} />
            </span>
          </div>
        </div>
      </a>
      <button type="button" className="cf-peek" disabled={preview} aria-haspopup="dialog"
        aria-label={"مشاهده سریع " + product.name} onClick={() => setQuick(true)}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="1.7" aria-hidden="true">
          <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" />
        </svg>
        <span>مشاهده سریع</span>
      </button>
      {quick && <QuickView product={product} close={() => setQuick(false)} />}
    </article>
  );
}

function Skeletons() {
  return (
    <div
      className="sf-products"
      role="status"
      data-page-pending=""
      aria-label="در حال دریافت محصولات"
    >
      {[1, 2, 3, 4].map((key) => (
        <div className="sf-skeleton" key={key}>
          <span />
          <i />
          <i />
        </div>
      ))}
    </div>
  );
}

function pageHref(search, page) {
  if (!window.location.pathname.startsWith("/products/category/"))
    return catalogHref(search, { page });
  const params = new URLSearchParams(search);
  params.delete("category");
  params.set("page", String(page));
  return window.location.pathname + `?${params}`;
}
function Catalog({ search }) {
  const params = new URLSearchParams(search);
  const page = pageNumber(params.get("page"));
  const allowed = [
    "search",
    "brand",
    "category",
    "categories",
    "category_match",
    "min_price",
    "max_price",
    "in_stock",
    "ordering",
  ];
  const query = new URLSearchParams();
  for (const key of allowed)
    if (params.get(key)) query.set(key, params.get(key));
  query.set("page", String(page));
  const list = useStore(`products/?${query}`);
  const categories = useCategoryTree();
  const categoryRows = flattenCategoryTree(categories.data || []);
  const rows = Array.isArray(list.data) ? list.data : list.data?.results || [];
  const count = list.data?.count ?? rows.length;
  return (
    <CatalogLayout search={search} categories={categoryRows} count={list.data ? count : null}>
      {!categories.data && !categories.error && <span hidden data-page-pending="" />}
      {categories.error && (
        <div className="sf-inline-error" role="alert">
          فهرست دسته‌بندی‌ها دریافت نشد. <button onClick={categories.retry}>تلاش مجدد</button>
        </div>
      )}
      {list.error ? (
        <StoreError heading="h2" error={list.error} retry={list.retry} />
      ) : !list.data ? (
        <Skeletons />
      ) : rows.length === 0 ? (
        <div className="sf-message" role="status">
          <Icon name="search" size={36} />
          <h2>محصولی پیدا نشد</h2>
          <p>عبارت کوتاه‌تری جست‌وجو کنید یا یکی از فیلترها را بردارید.</p>
          <a className="sf-button" href="/products">
            دیدن همهٔ محصولات
          </a>
        </div>
      ) : (
        <>
          <div className="sf-products">
            {rows.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
          {list.data.next || list.data.previous ? (
            <nav className="sf-pagination" aria-label="صفحه‌بندی محصولات">
              {list.data.previous ? (
                <a href={pageHref(search, page - 1)}>صفحهٔ قبل</a>
              ) : (
                <span aria-disabled="true">صفحهٔ قبل</span>
              )}
              <b>صفحهٔ {number(page)}</b>
              {list.data.next ? (
                <a href={pageHref(search, page + 1)}>صفحهٔ بعد</a>
              ) : (
                <span aria-disabled="true">صفحهٔ بعد</span>
              )}
            </nav>
          ) : null}
        </>
      )}
    </CatalogLayout>
  );
}

function ProductDetail({ id }) {
  const result = useStore(`products/${id}/`);
  if (result.error)
    return <StoreError subject="محصول" error={result.error} retry={result.retry} />;
  if (!result.data) return <ProductPlaceholder />;
  return <ProductContent ImageView={ProductImage} key={id} product={result.data} />;
}

function ProductPlaceholder() {
  return <div className="sf-product-placeholder" data-page-pending="" aria-hidden="true">
    <div /><div><i /><i /><i /></div><div />
  </div>;
}

// Keep the last complete route mounted until its replacement can be painted.
function StorePages({ route, product, children }) {
  const [shown, setShown] = useState(null);
  const pending = shown?.route !== route;
  const previous = pending && shown;
  const ready = useCallback(() => setShown({ route, children }), [route, children]);
  const pages = previous ? [previous, { route, children }] : [{ route, children }];
  return <>
    {pending && <StoreLoader key={route} initial={!shown} product={product} onReady={ready} />}
    <main id="sf-main" tabIndex={-1} className="sf-container" aria-busy={pending}>
      <div className="sf-route-stage">
        {pages.map(page => {
          const outgoing = page.route !== route;
          return <div key={page.route} inert={pending}
            className={outgoing ? "sf-outgoing" : previous ? "sf-incoming" : undefined}>
            <Suspense fallback={product ? <ProductPlaceholder /> : <span hidden data-page-pending="" />}>
              {page.children}
            </Suspense>
          </div>;
        })}
      </div>
    </main>
  </>;
}

export default function Storefront() {
  const { pathname, search } = useStoreLocation();

  const home = pathname === "/";
  const isCart = pathname === "/cart";
  const isCheckout = pathname === "/checkout";
  const isOrders = pathname === "/orders";

  const orderDetail = pathname.match(
    /^\/orders\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i,
  );

  const fakePayment = pathname.match(
    /^\/payments\/fake\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i,
  );

  const detail = pathname.match(/^\/products\/([1-9][0-9]*)$/);

  const found = home || pathname === "/products" || Boolean(detail);

  useEffect(() => {
    document.documentElement.lang = "fa";

    let title = "صفحه پیدا نشد";

    if (
      /^\/payments\/fake\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        pathname,
      )
    ) {
      title = "پرداخت آزمایشی";
    } else if (pathname === "/orders") {
      title = "سفارش‌های من";
    } else if (
      /^\/orders\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        pathname,
      )
    ) {
      title = "جزئیات سفارش";
    } else if (pathname === "/checkout") {
      title = "تأیید سفارش";
    } else if (pathname === "/cart") {
      title = "سبد خرید";
    } else if (["/", "/products", "/categories"].includes(pathname) ||
      /^\/(products\/(?:[1-9]\d*$|category\/)|pages\/)/.test(pathname)) {
      return; // CanonicalHead owns public titles, including search and pagination.
    }

    document.title = `${title} | دیجی‌شاپ`;
  }, [pathname]);

  let content;

  if (fakePayment) {
    content = (
      <FakePaymentPage key={fakePayment[1]} paymentId={fakePayment[1]} />
    );
  } else if (isOrders) {
    content = <OrdersPage />;
  } else if (orderDetail) {
    content = <OrderDetailPage key={orderDetail[1]} orderId={orderDetail[1]} />;
  } else if (isCheckout) {
    content = <CheckoutPage />;
  } else if (isCart) {
    content = <CartPage />;
  } else if (detail) {
    content = <ProductDetail id={detail[1]} />;
  } else if (pathname === "/categories") {
    content = <CategoryDirectory key={search} search={search} />;
  } else if (pathname.startsWith("/products/category/")) {
    content = (
      <CategoryRoute
        key={pathname}
        pathname={pathname}
        search={search}
        renderCatalog={(categorySearch) => (
          <Catalog
            key={`${pathname}:${categorySearch}`}
            search={categorySearch}
          />
        )}
      />
    );
  } else if (pathname.startsWith("/pages/")) {
    let slug;
    try {
      slug = decodeURIComponent(pathname.slice(7)).replace(/\/$/, "");
    } catch {
      slug = "";
    }
    content = slug && !slug.includes("/")
      ? <PublicPage key={slug} slug={slug} />
      : <StoreError error={{ status: 404 }} />;
  } else if (found) {
    content = home ? <HomePage /> : <Catalog search={search} />;
  } else {
    content = <StoreError error={{ status: 404 }} />;
  }

  return (
    <StoreLayout>
      <StorePages route={pathname + search} product={Boolean(detail)}>
        {content}
      </StorePages>
    </StoreLayout>
  );
}

export function StoreLayout({
  children,
  themeOverride,
  standalone = false,
  preview = false,
  linksOverride,
}) {
  return (
    <CartProvider>
      <StoreThemeProvider override={themeOverride}>
        <ThemedShell standalone={standalone} preview={preview} linksOverride={linksOverride}>
          {children}
        </ThemedShell>
      </StoreThemeProvider>
    </CartProvider>
  );
}
function ThemedShell({ children, standalone, preview, linksOverride }) {
  const theme = useStoreTheme();

  return (
    <div
      className="sf-root sf-themed sf-experience sf-studio"
      dir="rtl"
      lang="fa"
      data-cards={theme.card_style || "outline"}
      data-motion={theme.motion || "expressive"}
      style={themeVariables(theme)}
      onClickCapture={
        preview
          ? (event) => {
              if (event.target.closest?.("a[href]")) {
                event.preventDefault();
              }
            }
          : undefined
      }
      onSubmitCapture={preview ? (event) => event.preventDefault() : undefined}
    >
      {theme.pending && <span hidden data-page-pending="" />}
      <StoreExperience motion={theme.motion} />
      <a className="sf-skip" href="#sf-main">
        رفتن به محتوای اصلی
      </a>

      {!standalone && <Header
        search={
          preview
            ? ""
            : new URLSearchParams(window.location.search).get("search") || ""
        }
      />}

      {children}

      {!standalone && <><StoreFooter linksOverride={linksOverride} /><MobileNav /></>}
    </div>
  );
}
