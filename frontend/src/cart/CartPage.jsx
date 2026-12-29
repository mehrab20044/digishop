import PurchaseSteps from "../orders/PurchaseSteps";
import { useState } from "react";

import { hasSession } from "../customerAuth";
import {
  money,
  number,
  safeImage,
} from "../storefront/store-api";
import { useCart } from "./useCart";

function CartImage({ image, name }) {
  const [failed, setFailed] = useState(false);
  const src = safeImage(image);

  if (!src || failed) {
    return <span className="sf-cart-noimage">بدون تصویر</span>;
  }

  return (
    <img
      src={src}
      alt={name}
      onError={() => setFailed(true)}
    />
  );
}

export default function CartPage() {
  const {
    cart,
    loading,
    busy,
    error,
    retry,
    update,
    remove,
  } = useCart();

  const loggedIn = hasSession();

  if (loading) {
    return (
      <div className="sf-message" data-page-pending="" role="status">
        در حال دریافت سبد خرید…
      </div>
    );
  }

  return (
    <section className="sf-cart-page buy">
      <PurchaseSteps step={1}/>
      <div className="sf-section-title">
        <div>

          <h1>سبد خرید {!!cart?.item_count && <small>{number(cart.item_count)} کالا</small>}</h1>
        </div>
        <a href="/products">ادامهٔ خرید ←</a>
      </div>

      {error && (
        <div className="sf-cart-error" role="alert">
          <p>{error}</p>
          <button
            type="button"
            disabled={busy}
            onClick={retry}
          >
            بررسی دوبارهٔ سبد
          </button>
        </div>
      )}

      {cart?.notices?.map((notice, index) => (
        <p
          className="sf-cart-warning"
          role="status"
          key={index}
        >
          {notice}
        </p>
      ))}

      {cart && cart.items.length === 0 && (
        <div className="sf-message buy-empty">
          <svg width="62" height="62" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
            <path d="M10 15h28l3 27H7zM17 18V11a7 7 0 0114 0v7M18 29q6 8 12 0"/>
          </svg>
          <h2>سبد خرید شما خالی است</h2>
          <p>
            از فهرست محصولات، مدل دلخواهتان را به سبد اضافه کنید.
          </p>
          <a className="sf-button" href="/products">
            دیدن محصولات
          </a>
        </div>
      )}

      {cart?.items.length > 0 && (
        <div className="sf-cart-layout">
          <div className="sf-cart-items">
            {cart.items.map((item) => (
              <article className="sf-cart-item" key={item.id}>
                <div className="sf-cart-photo">
                  <CartImage
                    key={item.image}
                    image={item.image}
                    name={item.name}
                  />
                </div>

                <div className="sf-cart-item-info">
                  <h2>
                    {item.product_id ? (
                      <a href={`/products/${item.product_id}`}>
                        {item.name}
                      </a>
                    ) : (
                      item.name
                    )}
                  </h2>

                  {item.variant_name && (
                    <p className="sf-cart-muted">
                      {item.variant_name}
                    </p>
                  )}

                  <p>
                    قیمت واحد:{" "}
                    <strong>{money(item.unit_price)}</strong>
                  </p>

                  {item.price_changed && (
                    <p className="sf-cart-muted">
                      قیمت قبلی:{" "}
                      <del>{money(item.previous_unit_price)}</del>
                    </p>
                  )}

                  <div className="sf-cart-quantity">
                    <button
                      type="button"
                      aria-label={`افزایش تعداد ${item.name}`}
                      disabled={
                        busy ||
                        !item.available ||
                        item.quantity >= item.max_quantity
                      }
                      onClick={() =>
                        update(item.id, item.quantity + 1)
                      }
                    >
                      +
                    </button>

                    <span aria-live="polite">
                      {number(item.quantity)}
                    </span>

                    <button
                      type="button"
                      aria-label={`کاهش تعداد ${item.name}`}
                      disabled={
                        busy ||
                        !item.available ||
                        item.quantity <= 1
                      }
                      onClick={() =>
                        update(item.id, item.quantity - 1)
                      }
                    >
                      −
                    </button>

                    <button
                      type="button"
                      className="sf-cart-delete"
                      disabled={busy}
                      onClick={() => remove(item.id)}
                    >
                      حذف
                    </button>
                  </div>

                  {item.issues.map((issue) => (
                    <p
                      className="sf-cart-warning"
                      key={issue}
                    >
                      {issue}
                    </p>
                  ))}

                  {item.available &&
                    item.quantity > item.max_quantity && (
                      <button
                        className="sf-cart-action"
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          update(item.id, item.max_quantity)
                        }
                      >
                        کاهش تعداد به{" "}
                        {number(item.max_quantity)} عدد
                      </button>
                    )}

                  {(item.price_changed ||
                    item.selection_changed) &&
                    item.available &&
                    item.quantity <= item.max_quantity && (
                      <button
                        className="sf-cart-action"
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          update(item.id, item.quantity)
                        }
                      >
                        تأیید تغییرات
                      </button>
                    )}
                </div>

                <strong className="sf-cart-line-total">
                  <small>جمع این کالا</small>
                  {money(item.line_total)}
                </strong>
              </article>
            ))}
          </div>

          <aside className="sf-cart-summary">
            <h2>خلاصهٔ سبد</h2>

            <div>
              <span>تعداد کالاها</span>
              <b>{number(cart.item_count)}</b>
            </div>

            <div>
              <span>جمع مبلغ کالاها</span>
              <b>{money(cart.subtotal)}</b>
            </div>

            <p>
              هزینهٔ ارسال و کد تخفیف در مرحلهٔ بعد محاسبه می‌شوند.
            </p>

            {cart.has_issues && (
              <p className="sf-cart-warning">
                پیش از ادامه، موارد مشخص‌شده در سبد را اصلاح
                کنید. قیمت نامشخص در جمع لحاظ نشده است.
              </p>
            )}

            {!loggedIn ? (
              <a
                className="sf-button"
                href="/login?next=%2Fcart"
              >
                ورود برای ادامهٔ خرید
              </a>
            ) : (
              <button
                className="sf-button"
                type="button"
                disabled={busy || Boolean(error) || !cart.can_checkout}
                onClick={() =>
                  window.location.assign("/checkout")
                }
              >
                انتخاب آدرس و ارسال
              </button>
            )}

            <button
              className="sf-cart-action"
              type="button"
              disabled={busy}
              onClick={retry}
            >
              {busy
                ? "در حال بررسی…"
                : "بررسی قیمت و موجودی"}
            </button>
          </aside>
        </div>
      )}
    </section>
  );
}