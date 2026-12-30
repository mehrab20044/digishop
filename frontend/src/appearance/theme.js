import { createContext, useContext } from "react";
export const DEFAULT_THEME = { accent: "#cefa79", motion: "expressive", corners: "soft", card_style: "outline", logo_id: null, primary: "#006657", background: "#ffffff", surface: "#e1f3eb", text: "#102d2b", page_width: "standard", font: "system", banner: { enabled: true, title: "یک انتخاب هوشمند، برای هر روز تو.", text: "محصولات را ببین و انتخاب مناسب خودت را پیدا کن.", image_id: null, image_url: null, button_label: "دیدن محصولات", button_href: "/products" } };
export function readBootstrap() {
  try { return JSON.parse(document.getElementById("cms-bootstrap")?.textContent || "null"); } catch { return null; }
}
export const Context = createContext(DEFAULT_THEME);
export function useStoreTheme() { return useContext(Context); }
function brightness(hex) {
  const values = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  const linear = values.map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
  return linear.reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
}

export function themeVariables(theme) {
  const color = (key, fallback) => /^#[0-9a-f]{6}$/i.test(theme[key] || "") ? theme[key] : fallback;
  const primary = color("primary", DEFAULT_THEME.primary);
  const accent = color("accent", DEFAULT_THEME.accent);
  const background = color("background", DEFAULT_THEME.background);
  const text = color("text", DEFAULT_THEME.text);
  const [low, high] = [brightness(primary), brightness(background)].sort((x,y) => x-y);
  const foreground = hex => brightness(hex) < .179 ? "#ffffff" : "#000000";
  return {
    "--sf-blue": primary, "--sf-ink": text,
    "--store-primary": primary, "--store-bg": background,
    "--store-surface": color("surface", DEFAULT_THEME.surface),
    "--store-text": text, "--store-button-text": foreground(primary),
    "--store-accent": accent, "--store-on-accent": foreground(accent),
    "--store-link": (high + .05) / (low + .05) >= 4.5 ? primary : text,
    "--store-radius": ({ square: "0px", compact: "8px", soft: "20px" })[theme.corners] || "20px",
    "--store-width": ({ compact: "980px", standard: "1280px", wide: "1480px" })[theme.page_width] || "1280px",
    "--store-font": theme.font === "system" ? "system-ui,Tahoma,sans-serif" : "Tahoma,Arial,sans-serif",
  };
}
