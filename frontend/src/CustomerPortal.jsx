import StoreMark from "./appearance/StoreMark";
import { useEffect, useRef, useState } from "react";

import HubIcon from "./customer-hub/Icons";
import {
  getProfile,
  hasSession,
  logout,
  requestOTP,
  verifyOTP,
} from "./customerAuth";

function customerDestination() {
  const next = new URLSearchParams(window.location.search).get("next");
  if (!next) return "/account";
  try {
    const url = new URL(next, window.location.origin);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    if (
      url.origin === window.location.origin &&
      (path === "/" ||
        path === "/cart" ||
        path === "/checkout" ||
        /^\/account(?:\/orders(?:\/[0-9a-f-]{36})?)?$/.test(path) ||
        /^\/orders(?:\/[0-9a-f-]{36})?$/.test(path) ||
        /^\/products(?:\/[1-9][0-9]*|\/category\/[^?#]+)?$/.test(path))
    ) {
      return path + url.search;
    }
  } catch {
    /* Ignore invalid destinations. */
  }
  return "/account";
}

function normalizeDigits(value) {
  return value
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
}

function normalizePhone(value) {
  const phone = normalizeDigits(value).replace(/\s/g, "");

  if (phone.startsWith("+98")) {
    return `0${phone.slice(3)}`;
  }

  if (phone.startsWith("0098")) {
    return `0${phone.slice(4)}`;
  }

  return phone;
}

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const rest = String(seconds % 60).padStart(2, "0");
  return `${minutes}:${rest}`;
}

export default function CustomerPortal() {
  const [screen, setScreen] = useState(() => hasSession() ? "loading" : "phone");
  const phoneField = useRef(null);
  const otp = useRef(null);
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [retryAt, setRetryAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  const locked = useRef(false);

  const remaining = Math.max(0, Math.ceil((retryAt - now) / 1000));

  useEffect(() => {
    document.title = "ورود و ثبت‌نام | دیجی‌شاپ";
    if (!hasSession()) return;
    let active = true;
    getProfile().then(() => {
      if (active) window.location.replace(customerDestination());
    }).catch(err => {
      if (!active) return;
      setError(err.message);
      setScreen(hasSession() ? "failure" : "phone");
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (screen === "code") otp.current?.focus();
  }, [screen]);

  useEffect(() => {
    if (!retryAt) return undefined;

    const timer = window.setInterval(() => {
      const time = Date.now();
      setNow(time);

      if (time >= retryAt) {
        window.clearInterval(timer);
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [retryAt]);

  function startCountdown(seconds) {
    const time = Date.now();
    const wait = Number(seconds);

    setNow(time);
    setRetryAt(time + (Number.isFinite(wait) && wait > 0 ? wait : 60) * 1000);
  }

  function showError(err) {
    setError(err.message || "درخواست انجام نشد.");

    if (err.retryAfter > 0) {
      startCountdown(err.retryAfter);
    }
  }

  async function sendCode(event) {
    event.preventDefault();

    if (locked.current) return;

    if (remaining > 0) {
      setError("برای درخواست کد جدید، تا پایان زمان نمایش‌داده‌شده صبر کنید.");
      return;
    }

    const normalized = normalizePhone(phone);

    if (!/^09[0-9]{9}$/.test(normalized)) {
      phoneField.current?.focus();
      setError("شماره موبایل معتبر وارد کنید.");
      return;
    }

    locked.current = true;
    setBusy(true);
    setError("");

    try {
      const result = await requestOTP(normalized);

      setPhone(normalized);
      setCode("");
      startCountdown(result.retry_after);
      setScreen("code");
    } catch (err) {
      showError(err);
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  async function confirmCode(event) {
    event.preventDefault();

    if (locked.current) return;

    const normalized = normalizeDigits(code).trim();

    if (!/^[0-9]{6}$/.test(normalized)) {
      otp.current?.focus();
      setError("کد تأیید باید ۶ رقم باشد.");
      return;
    }

    locked.current = true;
    setBusy(true);
    setError("");

    try {
      await verifyOTP(phone, normalized);
      window.location.replace(customerDestination());
    } catch (err) {
      showError(err);
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  async function signOut() {
    if (locked.current) return;

    locked.current = true;
    setBusy(true);
    setError("");

    try {
      await logout();
      window.location.replace("/login");
    } catch (err) {
      showError(err);
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  function changePhone() {
    setCode("");
    setError("");
    setRetryAt(0);
    setScreen("phone");
  }

  function useExistingCode() {
    const normalized = normalizePhone(phone);

    if (!/^09[0-9]{9}$/.test(normalized)) {
      phoneField.current?.focus();
      setError("ابتدا شماره موبایل معتبر وارد کنید.");
      return;
    }

    setPhone(normalized);
    setCode("");
    setError("");
    setScreen("code");
  }

  const feedback = error && (
    <div className="signin-error" id="signin-error" role="alert">
      {error}
    </div>
  );

  return (
    <main id="sf-main" tabIndex={-1} className="signin-page customer-entry" dir="rtl" lang="fa">
      <div className="signin-container">
        <div className="customer-entry-art" aria-hidden="true">
          <div className="customer-entry-orbit">
            <StoreMark/>
            {["orders","heart","truck"].map(icon=><span key={icon}><HubIcon name={icon} size={26}/></span>)}
          </div>
          <strong>خریدهای شما، یک‌جا</strong>
          <p>سفارش‌ها را پیگیری کنید و کالاهای دلخواهتان را برای بعد نگه دارید.</p>
        </div>
        <section className="signin-card">
        <a className="signin-back" href="/">→ بازگشت به صفحهٔ اصلی</a>
        <div className="signin-brand">
          <StoreMark />
          <div>
            <strong>دیجی‌شاپ</strong>
            <span>حساب مشتری</span>
          </div>
        </div>

          {screen === "loading" && (
            <p data-page-pending="" role="status" className="signin-status">
              در حال بررسی حساب کاربری…
            </p>
          )}

          {screen !== "phone" && screen !== "code" && feedback}

          {screen === "failure" && (
            <>
              <h1>حساب دریافت نشد</h1>
              <p className="signin-description">
                اتصال را بررسی کن و دوباره تلاش کن.
              </p>

              <div className="signin-actions">
                <button
                  className="signin-primary"
                  type="button"
                  onClick={() => window.location.reload()}
                  disabled={busy}
                >
                  تلاش دوباره
                </button>
                <button
                  className="signin-link"
                  type="button"
                  onClick={signOut}
                  disabled={busy}
                >
                  خروج از حساب
                </button>
              </div>
            </>
          )}

          {screen === "phone" && (
            <>
              <span className="signin-step">مرحله ۱ از ۲</span>
              <h1>ورود یا ثبت‌نام</h1>
              <p className="signin-description">
                شماره موبایل خود را وارد کنید. اگر اولین بار است، پس از تأیید شماره حساب شما ساخته می‌شود.
              </p>

              <form onSubmit={sendCode}>
                <label className="signin-field">
                  <span>شماره موبایل</span>
                  <input
                    ref={phoneField}
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    dir="ltr"
                    placeholder="09XX XXX XXXX"
                    maxLength={20}
                    value={phone}
                    disabled={busy}
                    aria-describedby={error ? "signin-error" : undefined}
                    onChange={(event) => { setError(""); setPhone(event.target.value); }}
                    required
                  />
                </label>
                {feedback}

                <button
                  className="signin-primary"
                  type="submit"
                  disabled={busy || remaining > 0}
                >
                  {busy
                    ? "در حال درخواست…"
                    : remaining > 0
                      ? `تلاش دوباره در ${formatTime(remaining)}`
                      : "دریافت کد ورود"}
                </button>
              </form>

              <button
                className="signin-link"
                type="button"
                disabled={busy}
                onClick={useExistingCode}
              >
                کد ورود دارم
              </button>
            </>
          )}

          {screen === "code" && (
            <>
              <button
                className="signin-back"
                type="button"
                disabled={busy}
                onClick={changePhone}
              >
                → تغییر شماره
              </button>

              <span className="signin-step">مرحله ۲ از ۲</span>
              <h1>کد ورود را وارد کنید</h1>
              <p className="signin-description">
                کد ۶ رقمی مربوط به شماره <bdi>{phone}</bdi>
              </p>

              <form onSubmit={confirmCode}>
                <label className="signin-field">
                  <span>کد تأیید</span>
                  <input
                    className="signin-code" ref={otp}
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    dir="ltr"
                    placeholder="000000"
                    maxLength={12}
                    value={code}
                    disabled={busy}
                    aria-describedby={error ? "signin-error" : undefined}
                    onChange={(event) => {
                      setError("");
                      setCode(
                        normalizeDigits(event.target.value)
                          .replace(/\D/g, "")
                          .slice(0, 6),
                      );
                    }}
                    required
                  />
                </label>
                {feedback}

                <button
                  className="signin-primary"
                  type="submit"
                  disabled={busy || code.length !== 6}
                >
                  {busy ? "در حال بررسی…" : "تأیید و ورود"}
                </button>
              </form>

              <div className="signin-resend">
                {remaining > 0 ? (
                  <span>
                    دریافت کد جدید تا <bdi>{formatTime(remaining)}</bdi>
                  </span>
                ) : (
                  <button
                    className="signin-link"
                    type="button"
                    disabled={busy}
                    onClick={sendCode}
                  >
                    دریافت کد جدید
                  </button>
                )}
              </div>
            </>
          )}
          <p className="signin-footer"><HubIcon name="shield" size={17}/>کد ورود را در اختیار دیگران قرار ندهید.</p>
        </section>
      </div>
    </main>
  );
}
