import { useEffect, useState } from "react";
import { Context, DEFAULT_THEME, readBootstrap, useStoreTheme } from "./theme";
import "./store-theme.css";
export function StoreThemeProvider({ children, override }) {
  const [theme, setTheme] = useState(() => readBootstrap()?.theme || null);
  useEffect(() => {
    if (override || readBootstrap()?.theme) return undefined;
    const controller = new AbortController();
    const fallback = setTimeout(() => setTheme(value => value || DEFAULT_THEME), 3000);
    fetch("/api/v1/content/theme/", { signal: controller.signal, cache: "no-store" }).then(response => { if (!response.ok) throw new Error("theme"); return response.json(); }).then(setTheme).catch(() => { if (!controller.signal.aborted) setTheme(DEFAULT_THEME); });
    return () => { clearTimeout(fallback); controller.abort(); };
  }, [override]);
  return <Context.Provider value={override || theme || { ...DEFAULT_THEME, pending: true }}>{children}</Context.Provider>;
}
export function ThemeBanner() {
  const { banner } = useStoreTheme();
  if (!banner?.enabled) return null;
  return <section className={`st-banner ${banner.image_url ? "st-banner-image" : ""}`}><div><span className="st-overline">به فروشگاه ما خوش آمدید</span><h1>{banner.title}</h1><p>{banner.text}</p>{banner.button_label && <a className="sf-button" href={banner.button_href}>{banner.button_label} ←</a>}</div>{banner.image_url && <img src={banner.image_url} alt="" fetchPriority="high" />}</section>;
}
