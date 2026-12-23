import { useId, useEffect, useRef, useState } from "react";
import { categoryLink, flattenCategoryTree, normalizeCategory, useCategoryTree } from "./category-data";
import { navigateStore } from "./store-navigation";
import { cover, getStore, productPrice } from "./store-api";

function Suggestions({ query, close, id }) {
  const { data } = useCategoryTree();
  const [results, setResults] = useState(null);
  const [error, setError] = useState(false);
  const categories = flattenCategoryTree(data || [])
    .filter(row => query ? normalizeCategory(row.name).includes(query) : row.is_home_featured)
    .slice(0, 4);

  useEffect(() => {
    if (query.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await getStore("products/?" + new URLSearchParams({search: query}), controller.signal);
        if (!controller.signal.aborted) setResults((response.results || response).slice(0, 4));
      } catch {
        if (!controller.signal.aborted) setError(true);
      }
    }, 270);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query]);

  return <section id={id} className="ds-results" aria-label="پیشنهادهای جست‌وجو"
    onClick={event => { if (event.target.closest("a")) close(); }}>
    <div className="ds-result-head">
      <strong>{query ? "نتایج جست‌وجو" : "دسترسی سریع"}</strong>
      <button type="button" aria-label="بستن پیشنهادها" onClick={close}>×</button>
    </div>
    <div className="ds-chips">
      {categories.map(row => <a href={categoryLink("", row)} key={row.id}>{row.name}</a>)}
      {!query && <>
        <a href="/products">همهٔ محصولات</a>
        <a href="/categories">همهٔ دسته‌ها</a>
        <a href="/products?ordering=-created_at">جدیدترین‌ها</a>
        <a href="/products?in_stock=true">کالاهای موجود</a>
      </>}
    </div>
    <div role="status">
      {error ? "پیشنهادها در دسترس نیستند." : query.length >= 2 && (
        !results ? "در حال جست‌وجو…" : !results.length && "محصولی پیدا نشد. نام یا مدل دیگری را امتحان کنید."
      )}
    </div>
    {results?.map(product => <a className="ds-hit" href={'/products/' + product.id} key={product.id}>
      {cover(product) && <img alt="" src={cover(product)} />}
      <span>{product.name}</span>
      <b>{product.is_available ? productPrice(product) : "ناموجود"}</b>
    </a>)}
    {query && <button className="ds-all" type="submit">جست‌وجوی «{query}» در همه محصولات ←</button>}
  </section>;
}

export default function StoreSearch({ search, children }) {
  const [value, setValue] = useState(search);
  const [open, setOpen] = useState(false);
  const input = useRef(null);
  const resultsId = useId();
  const form = useRef(null);
  const query = normalizeCategory(value);
  function close() {
    input.current?.focus({preventScroll:true});
    setOpen(false);
  }
  useEffect(() => {
    if (!open) return;
    const node = form.current;
    const doc = node.ownerDocument;
    function outside(e) { if (!node.contains(e.target)) setOpen(false); }
    doc.addEventListener("pointerdown", outside);
    return () => doc.removeEventListener("pointerdown", outside);
  }, [open]);

  function keyboard(event) {
    if (event.key === "Escape" && open) { event.preventDefault(); close(); return; }
    if (!["ArrowDown", "ArrowUp"].includes(event.key)) return;
    event.preventDefault();
    if (!open) { setOpen(true); return; }
    const items = [input.current, ...form.current.querySelectorAll(".ds-results a, .ds-all")];
    const index = items.indexOf(event.target);
    items[(index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length].focus();
  }

  return <form className="sf-search" role="search" aria-label="جست‌وجوی فروشگاه" ref={form} method="get" action="/products"
    onKeyDown={keyboard}
    onBlur={event => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
    onSubmit={event => {
      if (event.defaultPrevented) return;
      event.preventDefault();
      setOpen(false);
      input.current.blur();
      const href = query ? "/products?" + new URLSearchParams({search:query}) : "/products";
      if (/^\/(account|login|orders)(\/|$)/.test(window.location.pathname)) window.location.assign(href);
      else navigateStore(href);
    }}>
    {children}
    <input ref={input} name="search" enterKeyHint="search"
      aria-controls={open ? resultsId : undefined} value={value} autoComplete="off" maxLength={150}
      dir="auto" aria-label="جست‌وجوی محصول" placeholder="جست‌وجوی کالا یا مدل…"
      onFocus={() => setOpen(true)} onClick={() => setOpen(true)}
      onChange={event => { setValue(event.target.value); setOpen(true); }} />
    {value && <button type="button" className="ds-clear" aria-label="پاک کردن عبارت" onClick={() => {
      setValue(""); input.current.focus(); setOpen(true);
    }}>×</button>}
    <button className="ds-go" type="submit">جست‌وجو</button>
    {open && <Suggestions id={resultsId} key={query} query={query} close={close} />}
  </form>;
}
