import { useState, useEffect } from "react";
import { getStore } from "./store-api";

export default function useStore(path) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ key: "", data: null, error: null });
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
        if (active) setResult({ key, data, error: null });
      })
      .catch((error) => {
        if (active)
          setResult({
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
