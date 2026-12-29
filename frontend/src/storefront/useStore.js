import { useState, useEffect } from "react";
import { getStore } from "./store-api";

// Reuse only the public storefront snapshot on a quick return, then revalidate it.
// Product details, cart and customer data always use fresh requests.
const SHOWCASE = "products/showcase/";
let lastShowcase;
function initialResult(path) {
  if (path === SHOWCASE && lastShowcase && Date.now() - lastShowcase.at < 30000) {
    return { key: path + ":0", data: lastShowcase.data, error: null };
  }
  return { key: "", data: null, error: null };
}

export default function useStore(path) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(() => initialResult(path));
  const key = `${path}:${attempt}`;
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 15000);
    getStore(path, controller.signal)
      .then((data) => {
        if (!active) return;
        if (path === SHOWCASE) lastShowcase = { data, at: Date.now() };
        setResult({ key, data, error: null });
      })
      .catch((error) => {
        if (active)
          setResult(previous => previous.key === key && previous.data ? previous : {
            key,
            data: null,
            error: timedOut
              ? new Error("پاسخ سرور طول کشید. دوباره تلاش کن.")
              : error,
          });
      })
      .finally(() => clearTimeout(timer));
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [path, key]);
  return {
    data: result.key === key ? result.data : null,
    error: result.key === key ? result.error : null,
    retry: () => setAttempt((value) => value + 1),
  };
}
