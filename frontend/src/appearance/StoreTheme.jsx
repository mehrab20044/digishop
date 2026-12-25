import { useEffect, useState } from "react";
import { Context, DEFAULT_THEME, readBootstrap, useStoreTheme } from "./theme";
import "./store-theme.css";
export function StoreThemeProvider({ children, override }) {
  const [theme, setTheme] = useState(() => readBootstrap()?.theme || DEFAULT_THEME);
  useEffect(() => {
    if (override || readBootstrap()?.theme) return undefined;
    const controller = new AbortController();
    fetch("/api/v1/content/theme/", { signal: controller.signal, cache: "no-store" }).then(response => { if (!response.ok) throw new Error("theme"); return response.json(); }).then(setTheme).catch(() => {});
    return () => controller.abort();
  }, [override]);
  return <Context.Provider value={override || theme}>{children}</Context.Provider>;
}
export function ThemeBanner() {
  const { banner } = useStoreTheme();
  if (!banner?.enabled) return null;
  return <section className={`st-banner ${banner.image_url ? "st-banner-image" : ""}`}><div><span className="st-overline">به فروشگاه ما خوش آمدید</span><h1>{banner.title}</h1><p>{banner.text}</p>{banner.button_label && <a className="sf-button" href={banner.button_href}>{banner.button_label} ←</a>}</div>{banner.image_url && <img src={banner.image_url} alt="" fetchPriority="high" />}</section>;
}
