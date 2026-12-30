import { useEffect, useRef, useState } from "react";
import { number, money, PRICE_UNIT } from "./store-api";
import { normalizeCategory } from "./category-data";
import { navigateStore } from "./store-navigation";
import CategoryBrowser from "./CategoryBrowser";

const orders = [
  ["-created_at", "جدیدترین"],
  ["-sales", "پرفروش‌ترین"],
  ["effective_price", "ارزان‌ترین"],
  ["-effective_price", "گران‌ترین"],
  ["created_at", "قدیمی‌ترین"],
];

function digits(value) {
  return value.replace(/[۰-۹٠-٩]/g, c => String(c.charCodeAt(0) & 15)).replace(/[٬,\s]/g, "");
}

function readFilters(params) {
  const ids = [params.get("category"), ...(params.get("categories") || "").split(",")];
  return {
    ids: [...new Set(ids.filter(Boolean))],
    brand: params.get("brand") || "",
    search: params.get("search") || "",
    min: params.get("min_price") || "",
    max: params.get("max_price") || "",
    stock: params.get("in_stock") === "true",
    ordering: params.get("ordering") || "",
  };
}

function href(filters, categories) {
  const { ids, search, min, max, stock, ordering } = filters;
  const query = new URLSearchParams();
  if (filters.brand) query.set("brand", filters.brand);
  if (search.trim()) query.set("search", search.trim());
  if (min) query.set("min_price", min);
  if (max) query.set("max_price", max);
  if (stock) query.set("in_stock", "true");
  if (ordering) query.set("ordering", ordering);
  let base = "/products";
  if (ids.length === 1) {
    const category = categories.find(row => String(row.id) === ids[0]);
    if (category?.url) base = category.url;
    else query.set("category", ids[0]);
  } else if (ids.length) {
    query.set("categories", ids.join(","));
    query.set("category_match", "any");
  }
  return base + (query.size ? "?" + query : "");
}

function FilterForm({ filters, categories, close }) {
  const [draft, setDraft] = useState(() => ({
    ...filters,
    min: filters.min ? number(filters.min) : "",
    max: filters.max ? number(filters.max) : "",
  }));
  const [term, setTerm] = useState("");
  const [error, setError] = useState("");
  const priceStart = useRef(null);
  const priceEnd = useRef(null);
  const set = patch => { setDraft(previous => ({...previous, ...patch})); setError(""); };
  const visible = categories.filter(c => normalizeCategory(c.name).includes(normalizeCategory(term)));
  function submit(e) {
    e.preventDefault();
    const min = digits(draft.min), max = digits(draft.max);
    if (draft.ids.length > 10) {
      setError("حداکثر ۱۰ دسته را انتخاب کنید.");
      return;
    }
    if (![min,max].every(value => /^\d{0,15}$/.test(value))) {
      const invalid = /^\d{0,15}$/.test(min) ? priceEnd : priceStart;
      invalid.current.focus();
      setError("قیمت را با عدد مثبت و حداکثر ۱۵ رقم وارد کنید.");
      return;
    }
    if (min && max && Number(min) > Number(max)) {
      priceEnd.current.focus();
      setError("حداقل قیمت باید کمتر از سقف قیمت یا برابر با آن باشد.");
      return;
    }
    close?.();
    navigateStore(href({...draft,min,max}, categories));
  }
  return <form className="cf-form" onSubmit={submit}>
    <div className="cf-top">
      <strong>فیلترها</strong>
      <button type="button" onClick={() => {
        set({...readFilters(new URLSearchParams()),ordering:filters.ordering}); setTerm("");
      }}>پاک کردن</button>
      {close && <button className="cf-close" aria-label="بستن فیلترها" type="button" onClick={close}>×</button>}
    </div>
    <div className="cf-fields">
      <label className="cf-field">جست‌وجو در کالاها
        <input type="search" maxLength={150} value={draft.search} placeholder="نام یا مدل محصول"
          onChange={e => set({search:e.target.value})} />
      </label>
      <label className="cf-stock">فقط کالاهای موجود
        <input type="checkbox" checked={draft.stock} onChange={e => set({stock:e.target.checked})} />
      </label>
      <fieldset>
        <legend>محدوده قیمت <small>({PRICE_UNIT})</small></legend>
        {["min","max"].map(key => <label className="cf-amount" key={key}>
          <span>{key === "min" ? "از" : "تا"}</span>
          <input ref={key === "min" ? priceStart : priceEnd} inputMode="numeric" dir="ltr" placeholder={key === "min" ? "حداقل" : "حداکثر"}
            aria-label={key === "min" ? "حداقل قیمت" : "حداکثر قیمت"}
            value={draft[key]} maxLength={21}
            onChange={e => set({[key]: e.target.value})}
            onBlur={e => {
              const value = digits(e.target.value);
              if (/^\d{1,15}$/.test(value)) setDraft(old => ({...old, [key]:number(value)}));
            }}/>
        </label>)}
      </fieldset>
      <fieldset>
        <legend>دسته‌بندی</legend>
        {categories.length > 6 && <input type="search" value={term} onChange={e=>setTerm(e.target.value)}
          aria-label="یافتن دسته" placeholder="جست‌وجوی دسته..." />}
        <div className="cf-choices">
          {visible.map(c => {
            const id = String(c.id);
            return <label key={id} title={c.path.map(x=>x.name).join(" / ")}>
              <input type="checkbox" checked={draft.ids.includes(id)}
                onChange={e => set({ids:e.target.checked ? [...draft.ids,id] : draft.ids.filter(x=>x!==id)})}/>
              <span>{c.name}</span>
            </label>;
          })}
          {!visible.length && <small>دسته‌ای برای نمایش نیست.</small>}
        </div>
      </fieldset>
    </div>
    <div className="cf-apply">
      {error && <p role="alert">{error}</p>}
      <button className="sf-button" type="submit">اعمال فیلترها</button>
    </div>
  </form>;
}

function FilterSheet({ close, ...props }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    const media = window.matchMedia("(min-width: 901px)");
    const resize = () => { if (media.matches) dialog.close(); };
    media.addEventListener("change", resize);
    return () => { media.removeEventListener("change", resize); dialog.close(); };
  }, []);
  return <dialog className="cf-sheet" ref={ref} aria-label="فیلترهای محصولات"
    onClose={event => { if (!event.currentTarget.open) close(); }}
    onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
    <FilterForm {...props} close={() => ref.current.close()} />
  </dialog>;
}

export default function CatalogLayout({ search, categories, count, children }) {
  const [sheet,setSheet] = useState(false);
  const [list,setList] = useState(() => {
    try { return sessionStorage.getItem("ds-layout") === "list"; } catch { return false; }
  });
  const filters = readFilters(new URLSearchParams(search));
  const {ids, min, max, stock, ordering} = filters;
  const name = id => categories.find(c => String(c.id) === id)?.name;
  const heading = ids.length === 1 ? name(ids[0]) : null;
  const chips = [
    ...ids.map(id => [name(id) || "دسته " + number(id), {ids:ids.filter(x=>x!==id)}]),
    filters.brand && [filters.brand, {brand:""}],
    filters.search && ["«" + filters.search + "»", {search:""}],
    min && ["از " + money(min), {min:""}],
    max && ["تا " + money(max), {max:""}],
    stock && ["فقط موجود", {stock:false}],
  ].filter(Boolean);
  return <section className="cf-catalog" id="products">
    <CategoryBrowser search={search} />
    <div className="cf-heading">
      <h1>{filters.search ? "نتایج جست‌وجوی «" + filters.search + "»" :
        filters.brand ? "محصولات " + filters.brand : heading || (ids.length ? "کالاهای انتخابی" : ordering === "-sales" ? "پرفروش‌ترین‌ها" : "همهٔ محصولات")}</h1>
      <span role="status">{count == null ? "در حال دریافت…" : number(count) + " محصول"}</span>
    </div>
    <div className="cf-layout">
      <aside aria-label="فیلترهای محصولات" className="cf-aside">
        <FilterForm key={search} filters={filters} categories={categories} />
      </aside>
      {sheet && <FilterSheet close={()=>setSheet(false)} filters={filters} categories={categories} />}
      <div className="cf-results" data-view={list ? "list" : "grid"}>
        <div className="cf-tools">
          <button type="button" className="cf-open" aria-haspopup="dialog" onClick={()=>setSheet(true)}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="M3 7h5m5 0h8M3 17h9m5 0h4"/><circle cx="10.5" cy="7" r="2.5"/><circle cx="14.5" cy="17" r="2.5"/>
            </svg>
            فیلترها{chips.length > 0 && " (" + number(chips.length) + ")"}
          </button>
          <label><span>مرتب‌سازی</span>
            <select aria-label="مرتب‌سازی" value={ordering || (filters.search ? "" : "-created_at")}
              onChange={e=>navigateStore(href({...filters,ordering:e.target.value}, categories))}>
              {filters.search && <option value="">مرتبط‌ترین</option>}
              {orders.map(([value,title])=><option key={value} value={value}>{title}</option>)}
            </select>
          </label>
          <button type="button" className="cf-view" aria-label={list ? "نمای شبکه‌ای" : "نمای فهرستی"}
            onClick={()=>{
              setList(!list);
              try { sessionStorage.setItem("ds-layout",list?"grid":"list"); } catch { /* Optional preference */ }
            }}>
            <svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="1.8" aria-hidden="true">
              <path d={list ? "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z" : "M3 5h3m3 0h12M3 12h3m3 0h12M3 19h3m3 0h12"}/>
            </svg>
          </button>
        </div>
        {!!chips.length && <nav className="cf-chips" aria-label="فیلترهای فعال">
          {chips.map(([title, patch],i)=><a key={i} href={href({...filters,...patch}, categories)}
            aria-label={"حذف " + title}>{title} <span aria-hidden="true">×</span></a>)}
          <a href="/products">حذف همه</a>
        </nav>}
        {children}
      </div>
    </div>
  </section>;
}
