// Dev server fallback, including when Django cannot supply theme or HTML.
export function sendStoreError(req, res, status, title) {
  res.statusCode = status;
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  const heading = title || (status === 404 ? "صفحه پیدا نشد" : "فروشگاه موقتاً در دسترس نیست");
  res.end(req.method === "HEAD" ? undefined : `<!doctype html><html dir="rtl" lang="fa">
    <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <meta name="robots" content="noindex,nofollow"><title>${heading}</title>
    ${status === 404 ? '<link rel="stylesheet" href="/pages-assets/theme.css">' : ""}
    <style>
      body{margin:0;display:grid;min-height:100svh;place-items:center;text-align:center;background:var(--store-bg,white);color:var(--store-text,#102d2b);font:16px/2 system-ui}
      main{width:min(90%,660px);background:var(--store-surface,#e1f3eb);border-radius:24px;padding:48px 12px;box-sizing:border-box}
      strong{font:900 clamp(76px,15vw,140px)/1 system-ui;color:var(--store-primary,#006657)}
      h1{font-size:clamp(20px,4vw,30px)}
      a{display:inline-block;margin:6px;padding:9px 18px;border-radius:12px;background:var(--store-primary,#006657);color:var(--store-button-text,white);text-decoration:none}
      a+a{background:var(--store-bg,white);color:inherit}
    </style>
    <main><strong>${status.toLocaleString("fa")}</strong><h1>${heading}</h1>
    ${status === 404 ? '<a href="/products">دیدن محصولات</a>' : '<a href="">تلاش دوباره</a>'}
    <a href="/">بازگشت به فروشگاه</a></main></html>`);
}
