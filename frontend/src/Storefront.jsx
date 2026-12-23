import useStore from "./storefront/useStore";
import VariantPicker from "./attributes/VariantPicker";
import RichContent from "./richtext/RichContent";
import SavedButtons from "./customer-hub/SavedButtons";
import AddToCart from "./cart/AddToCart";
import { money, safeImage } from "./storefront/store-api";
import StoreMark from "./appearance/StoreMark";
import CategoryDirectory from "./storefront/CategoryDirectory";
import StoreHome from "./storefront/StoreHome";
import PublicPage from "./pages/PublicPage";
import { StoreThemeProvider } from "./appearance/StoreTheme";
import {
  useStoreTheme,
  themeVariables,
  readBootstrap,
} from "./appearance/theme";
import StoreFooter from "./storefront/StoreFooter";
import CategoryRoute from "./storefront/CategoryRoute";
import CatalogLayout from "./storefront/CatalogLayout";
import QuickView from "./storefront/QuickView";

import { CartProvider, CartBadge } from "./cart/CartProvider";
import CartPage from "./cart/CartPage";
import { useEffect, useState } from "react";
import {
  catalogHref,
  cover,
  productPrice,
  number,
  pageNumber,
} from "./storefront/store-api";
import "./storefront/storefront.css";
import StoreCustomerLink from "./StoreCustomerLink";
import CheckoutPage from "./orders/CheckoutPage";
import OrdersPage from "./orders/OrdersPage";
import OrderDetailPage from "./orders/OrderDetailPage";
import FakePaymentPage from "./payments/FakePaymentPage";
import StoreSearch from "./storefront/StoreSearch";
import MobileNav from "./storefront/MobileNav";
import HubIcon from "./customer-hub/Icons";
import CategoryMenu from "./storefront/CategoryMenu";

import { useStoreLocation } from "./storefront/store-navigation";

import { flattenCategoryTree, useCategoryTree } from "./storefront/category-data";


import StoreExperience from "./appearance/StoreExperience";
import "./appearance/design-system.css";
import "./storefront/navigation.css";
import "./storefront/home.css";
import "./storefront/catalog.css";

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

function Failure({ error, retry }) {
  return (
    <div className="sf-message" role="alert">
      <h2>اطلاعات دریافت نشد</h2>
      <p>{error.message}</p>
      <button className="sf-button" onClick={retry}>
        تلاش دوباره
      </button>
    </div>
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
      loading={eager ? "eager" : "lazy"}
      onError={() => setFailed(true)}
    />
  );
}

function Header({ search }) {
  return (
    <>
      <header className="sf-header">
        <div className="sf-container sf-header-main">
          <a className="sf-brand" href="/" aria-label="دیجی‌شاپ، صفحهٔ اصلی">
            <StoreMark />
            <span>
              دیجی‌شاپ<small>DIGISHOP</small>
            </span>
          </a>
          <StoreSearch key={search} search={search}><Icon name="search" /></StoreSearch>
          <a className="ds-favorites" href="/account?tab=favorites" aria-label="علاقه‌مندی‌ها"><HubIcon name="heart" /></a>
          <StoreCustomerLink />
          <CartBadge />
        </div>
        <nav
          className="sf-container sf-nav sf-category-nav"
          aria-label="منوی فروشگاه"
        >
          <CategoryMenu />
          <a href="/products">همهٔ محصولات</a>
          <a href="/products?in_stock=true">کالاهای موجود</a>
          <a href="/products?ordering=-created_at">جدیدترین‌ها</a>
          <a href="/orders" className="ds-orders"><HubIcon name="orders" size={18} /> پیگیری سفارش</a>
        </nav>
      </header>
    </>
  );
}

function HomePage() {
  const list = useStore("products/?ordering=-created_at");
  return (
    <StoreHome
      products={Array.isArray(list.data) ? list.data : list.data?.results || []}
      loading={!list.data && !list.error}
      failure={list.error && <Failure error={list.error} retry={list.retry} />}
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
      <a href={`/products/${product.id}`} className="sf-product-link">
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
          <h3>{product.name}</h3>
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
      {categories.error && (
        <div className="sf-inline-error" role="alert">
          فهرست دسته‌بندی‌ها دریافت نشد. <button onClick={categories.retry}>تلاش مجدد</button>
        </div>
      )}
      {list.error ? (
        <Failure error={list.error} retry={list.retry} />
      ) : !list.data ? (
        <Skeletons />
      ) : rows.length === 0 ? (
        <div className="sf-message">
          <Icon name="search" size={36} />
          <h2>محصولی پیدا نشد</h2>
          <p>جست‌وجو یا فیلترها را تغییر بده.</p>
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
    return <Failure error={result.error} retry={result.retry} />;
  if (!result.data)
    return (
      <div className="sf-message" role="status">
        در حال دریافت محصول…
      </div>
    );
  return <ProductContent ImageView={ProductImage} key={id} product={result.data} />;
}

function ProductContent({ product }) {
  const gallery = (product.images || [])
    .map((image) => ({
      ...image,
      image: safeImage(image.image),
    }))
    .filter((image) => image.image)
    .sort(
      (a, b) =>
        Number(b.is_primary) - Number(a.is_primary) ||
        a.sort_order - b.sort_order ||
        a.id - b.id,
    );

  if (!gallery.length && safeImage(product.image)) {
    gallery.push({
      id: "legacy",
      image: safeImage(product.image),
    });
  }

  const variants = (product.variants || []).filter(
    (variant) => variant.is_active,
  );

  const [selectedId, setSelectedId] = useState(
    product.default_variant?.id || variants[0]?.id || null,
  );

  const [imageIndex, setImageIndex] = useState(0);

  const selected = variants.find((variant) => variant.id === selectedId);

  const price = selected ? selected.price : product.effective_price;

  const available = Boolean(
    product.is_available &&
    (!selected || (selected.stock > 0 && selected.price > 0)),
  );

  return (
    <>
      <nav className="sf-breadcrumb" aria-label="مسیر صفحه">
        <a href="/">فروشگاه</a>
        <span>/</span>
        <a href={catalogHref("", { category: product.category?.id })}>
          {product.category?.name || "محصولات"}
        </a>
        <span>/</span>
        <span>{product.name}</span>
      </nav>

      <div className="sf-product-layout">
        <section className="sf-detail">
          <div className="sf-gallery">
            <div className="sf-main-image">
              <ProductImage
                key={gallery[imageIndex]?.image}
                src={gallery[imageIndex]?.image}
                name={product.name}
                eager
              />
            </div>

            {gallery.length > 1 && (
              <div className="sf-thumbnails" aria-label="تصاویر محصول">
                {gallery.map((image, index) => (
                  <button
                    key={image.id}
                    type="button"
                    className={index === imageIndex ? "is-active" : ""}
                    aria-label={`تصویر ${number(index + 1)}`}
                    aria-pressed={index === imageIndex}
                    onClick={() => setImageIndex(index)}
                  >
                    <ProductImage
                      src={image.image}
                      name={`${product.name}، تصویر ${number(index + 1)}`}
                    />
                  </button>
                ))}
              </div>
            )}

            {(product.gallery_description_html ||
              product.gallery_description) && (
              <RichContent
                className="sf-gallery-caption"
                html={product.gallery_description_html}
                plainText={product.gallery_description}
              />
            )}
          </div>

          <div className="sf-detail-copy">
            <span className="sf-overline">
              {product.brand?.name || product.category?.name}
            </span>

            <h1>{product.name}</h1>
            <p className="sf-detail-intro">{product.short_description}</p>

            <span
              className={`sf-availability ${
                available ? "" : "sf-availability-off"
              }`}
            >
              <span />
              {available ? "موجود در فروشگاه" : "این انتخاب فعلاً ناموجود است"}
            </span>

            {variants.length > 0 && (
              <VariantPicker
                axes={product.variant_schema || []}
                variants={variants}
                selectedId={selectedId}
                onChange={setSelectedId}
              />
            )}
          </div>
        </section>

        <aside className="sf-purchase-column" aria-label="خرید محصول">
          <div className="sf-purchase sf-purchase-sticky">
            <div className="sf-purchase-heading">
              <span>انتخاب شما</span>
              <h2>{product.name}</h2>

              {selected && (
                <p>
                  {selected.label ||
                    [selected.color, selected.storage]
                      .filter(Boolean)
                      .join(" / ")}
                </p>
              )}
            </div>
            <span>قیمت {selected ? "تنوع انتخاب‌شده" : "محصول"}</span>

            <strong>{available ? money(price) : "ناموجود"}</strong>

            {selected && (
              <small>
                کد کالا: <bdi>{selected.sku}</bdi>
              </small>
            )}

            <AddToCart
              key={`${product.id}:${selected?.id || 0}`}
              product={product}
              variant={selected}
              available={available}
            />
            <SavedButtons productId={product.id} />
          </div>
        </aside>

        <div className="sf-detail-sections">
          <section>
            <h2>دربارهٔ محصول</h2>
            <RichContent
              html={product.long_description_html}
              plainText={
                product.long_description ||
                product.description ||
                "توضیحات تکمیلی ثبت نشده است."
              }
            />
          </section>

          <section>
            <h2>مشخصات فنی</h2>

            <dl>
              {product.brand && (
                <div>
                  <dt>برند</dt>
                  <dd>{product.brand.name}</dd>
                </div>
              )}

              <div>
                <dt>دسته‌بندی</dt>
                <dd>{product.category?.name || "—"}</dd>
              </div>

              {(product.attribute_values || []).map((item) => (
                <div key={item.id}>
                  <dt>{item.attribute}</dt>
                  <dd>
                    {item.value}
                    {item.unit ? ` ${item.unit}` : ""}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </div>
    </>
  );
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

    let title =
      pathname === "/categories" ? "همهٔ دسته‌بندی‌ها" : "صفحه پیدا نشد";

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
    } else if (pathname === "/") {
      title = "انتخاب بهتر برای زندگی امروز";
    } else if (/^\/products\/[1-9][0-9]*$/.test(pathname)) {
      title = "جزئیات محصول";
    } else if (pathname.startsWith("/pages/")) {
      const boot = readBootstrap();
      title = boot?.page?.seo_title || boot?.page?.title || "صفحهٔ فروشگاه";
    } else if (pathname === "/products") {
      title = "محصولات";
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
    content = <CategoryDirectory />;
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
    content = <PublicPage slug={decodeURIComponent(pathname.slice(7))} />;
  } else if (found) {
    content = home ? <HomePage /> : <Catalog search={search} />;
  } else {
    content = (
      <div className="sf-message">
        <h1>صفحه پیدا نشد</h1>
        <a className="sf-button" href="/">
          بازگشت به فروشگاه
        </a>
      </div>
    );
  }

  return (
    <StoreLayout>
      <main id="sf-main" className="sf-container">{content}</main>
    </StoreLayout>
  );
}

export function StoreLayout({
  children,
  themeOverride,
  preview = false,
  linksOverride,
}) {
  return (
    <CartProvider>
      <StoreThemeProvider override={themeOverride}>
        <ThemedShell preview={preview} linksOverride={linksOverride}>
          {children}
        </ThemedShell>
      </StoreThemeProvider>
    </CartProvider>
  );
}
function ThemedShell({ children, preview, linksOverride }) {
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
      <StoreExperience motion={theme.motion} />
      <a className="sf-skip" href="#sf-main">
        رفتن به محتوای اصلی
      </a>

      <Header
        search={
          preview
            ? ""
            : new URLSearchParams(window.location.search).get("search") || ""
        }
      />

      {children}

      <StoreFooter linksOverride={linksOverride} />
      <MobileNav />
    </div>
  );
}
