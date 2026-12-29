import process from "node:process";
import canonicalSEO from "./canonical-seo-plugin.js";
import pageShell from "./page-shell-plugin.js";
import categorySEO from "./category-seo-plugin.js";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const backend = process.env.API_PROXY_TARGET || "http://127.0.0.1:8000";

export default defineConfig({
  plugins: [
    react(),
    categorySEO(backend),
    pageShell(backend),
    canonicalSEO(backend),
  ],
  server: {
    host: "0.0.0.0",
    port: 5173,
    strictPort: true,
    // Docker Desktop bind mounts may miss native file change notifications.
    watch: process.env.API_PROXY_TARGET ? { usePolling: true, interval: 800 } : undefined,
    proxy: Object.fromEntries(
      [
        "/robots.txt",
        "/sitemap.xml",
        "/category-sitemap.xml",
        "/api/v1/seo",
        "/api/v1/cart",
        "/api/v1/orders",
        "/api/v1/payments",
        "/api/v1/customer",
        "/products/api/v1",
        "/api/v1/owner",
        "/api/v1/content",
        "/pages-assets",
        "/pages-sitemap.xml",
        "/pages/",
        "/api/v1/auth",
        "/media",
      ].map((path) => [
        path,
        {
          target: backend,
          changeOrigin: false,
        },
      ]),
    ),
  },
});
