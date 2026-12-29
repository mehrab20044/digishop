import { useState } from "react";
import {
  categoryLink,
  directoryRoots,
  flattenCategoryTree,
  useCategoryTree,
  normalizeCategory,
} from "./category-data";
import { safeImage } from "./store-api";
import "./category-directory.css";

export function CategoryPicture({ category, eager = false }) {
  const [failed, setFailed] = useState("");
  const src = safeImage(category.image_url);
  return (
    <span className="cat-picture" aria-hidden="true">
      {src && failed !== src ? (
        <img
          src={src}
          alt=""
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          onError={() => setFailed(src)}
        />
      ) : (
        <svg
          width="28"
          height="28"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <rect x="3" y="3" width="7" height="7" rx="2" />
          <rect x="14" y="3" width="7" height="7" rx="2" />
          <rect x="3" y="14" width="7" height="7" rx="2" />
          <rect x="14" y="14" width="7" height="7" rx="2" />
        </svg>
      )}
    </span>
  );
}
function directoryLink(node) {
  return node?.children?.length ? "/categories?branch=" + node.id : categoryLink("", node);
}

export default function CategoryDirectory({ search }) {
  const { data, error, loading, retry } = useCategoryTree();
  const [term, setTerm] = useState("");
  const query = normalizeCategory(term.trim());
  const flat = flattenCategoryTree(data);
  const branch = new URLSearchParams(search).get("branch");
  const current = flat.find(node => String(node.id) === branch);
  const ancestors = current?.path.slice(0, -1) || [];
  const rows = query
    ? flat.filter(node => normalizeCategory(node.name).includes(query))
    : current?.children || directoryRoots(data);
  return (
    <section className="cat-directory" data-page-pending={!data && !error ? "" : undefined} aria-labelledby="cat-directory-title">
      <nav className="cat-trail" aria-label="مسیر دسته‌بندی">
        <a href="/">فروشگاه</a>
        {current && <a href="/categories">همهٔ دسته‌ها</a>}
        {ancestors.map(node => <a key={node.id} href={"/categories?branch=" + node.id}>{node.name}</a>)}
        <span aria-current="page">{current?.name || "دسته‌بندی‌ها"}</span>
      </nav>
      <div className="cat-directory-heading">
        <div>
          <h1 id="cat-directory-title">{current?.name || "همهٔ دسته‌بندی‌ها"}</h1>
          <a className="cat-browse" href={current ? categoryLink("", current) : "/products"}>
            {current ? "همهٔ محصولات " + current.name : "دیدن همهٔ محصولات"} ←
          </a>
        </div>
        <label>
          جست‌وجو در همهٔ دسته‌ها
          <input type="search" value={term} maxLength={100} onChange={e => setTerm(e.target.value)}
            placeholder="مثلاً کیبورد یا ساعت هوشمند" />
        </label>
      </div>
      {loading && !data && (
        <p role="status" className="sf-message">
          در حال دریافت دسته‌بندی‌ها…
        </p>
      )}
      {error && (
        <div className="sf-message" role="alert">
          <p>{error}</p>
          <button type="button" className="sf-button" onClick={retry}>
            تلاش دوباره
          </button>
        </div>
      )}
      {data && !rows.length && (
        <div className="sf-message" role="status">
          <h2>{query ? "دسته‌ای پیدا نشد" : "هنوز دسته‌ای ثبت نشده است"}</h2>
          {query && (
            <button
              type="button"
              className="sf-button"
              onClick={() => setTerm("")}
            >
              پاک‌کردن جست‌وجو
            </button>
          )}
        </div>
      )}
      {query && rows.length > 0 && <p role="status" className="cat-match">
        {rows.length.toLocaleString("fa")} دسته پیدا شد
      </p>}
      {rows.length > 0 && (
        <ul className="cat-directory-grid">
          {rows.map(node => {
            const children = node.children || [];
            return <li className="cat-branch" key={node.id}>
              <a className="cat-node-link" href={directoryLink(node)}>
                <CategoryPicture category={node} eager />
                <span>
                  <strong>{node.name}</strong>
                  <small>{query && node.path.length > 1
                    ? node.path.slice(0, -1).map(part => part.name).join(" / ")
                    : children.length ? children.length.toLocaleString("fa") + " زیردسته" : "مشاهدهٔ کالاها"}</small>
                </span>
                <span className="cat-arrow" aria-hidden="true">‹</span>
              </a>
              {!query && children.length > 0 && <div className="cat-preview">
                {children.map(child => <a key={child.id} href={directoryLink(child)}>{child.name}</a>)}
              </div>}
            </li>;
          })}
        </ul>
      )}
    </section>
  );
}
