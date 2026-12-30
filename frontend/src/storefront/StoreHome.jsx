import { useSlideDrag } from "./useSlideDrag";
import { Chevron, Rail, ProductRail, BrandShelf } from "./HomeRails";
import { useEffect, useState } from "react";
import { HomeBanners } from "../banners/Promotions";
import { CategoryPicture } from "./CategoryDirectory";
import { categoryLink, flattenCategoryTree, useCategoryTree } from "./category-data";
import { cover, number, productPrice, PRICE_UNIT } from "./store-api";
import { navigateStore } from "./store-navigation";

// Editorial copy belongs to the sample catalog. Other stores use their own product fields.
const stories = {
  "digishop-demo-studio-h1": ["شهر شلوغ،", "موسیقی تو.", "هدفون Studio H1 با حذف نویز فعال"],
  "digishop-demo-orbit-x1": ["هر حرکت،", "روان و روشن.", "گوشی Orbit X1 با نمایشگر ۱۲۰ هرتزی"],
  "digishop-demo-airbook-14": ["دفتر کارت،", "همراهت.", "لپ‌تاپ AirBook 14 با وزن ۱٫۲۸ کیلوگرم"],
  "digishop-demo-pulse-s1": ["هر قدم،", "روی مچ تو.", "ساعت Pulse S1 با نمایشگر AMOLED"],
};

function Arrow() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" aria-hidden="true">
    <path d="M20 12H4m7-7-7 7 7 7" />
  </svg>;
}

function Spotlight({ items }) {
  const [selected, setSelected] = useState(0);
  const drag = useSlideDrag(move, items.length > 1);
  const [paused, setPaused] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [hovering, setHovering] = useState(false);
  useEffect(() => {
    if (paused || hovering || items.length < 2) return;
    const timer = window.setInterval(() => {
      if (!document.hidden && !document.querySelector(".home-hero:active")) setSelected(i => (i + 1) % items.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [paused, hovering, items.length, selected]);
  const index = selected % items.length;
  const item = items[index];
  const [first, second, caption] = stories[item.slug] || [
    item.name.length > 42 ? item.brand?.name || item.category?.name || item.name : item.name,
    "",
    item.name.length > 42 ? item.name : item.short_description,
  ];
  const href = "/products/" + item.id;
  function move(step) { setSelected((index + step + items.length) % items.length); }

  return <section className="home-hero" aria-label="پیشنهادهای فروشگاه" aria-roledescription="اسلایدر"
    {...drag}
    onPointerEnter={e => setHovering(e.pointerType === "mouse")}
    onMouseLeave={() => setHovering(false)}
    onFocus={e => { if (e.target.matches(":focus-visible")) setPaused(true); }}
    onBlur={() => setPaused(window.matchMedia("(prefers-reduced-motion: reduce)").matches)}>
    <div className="home-copy" aria-live={paused ? "polite" : "off"} aria-atomic="true">
      <div key={item.id}>
        <span className="home-kicker">{item.category?.name || "انتخاب دیجی‌شاپ"}</span>
        <h2>{first}{second && <><br/><em>{second}</em></>}</h2>
        {caption && <p>{caption}</p>}
        <div className="home-buy">
          <a className="sf-button" href={href}>دیدن محصول <Arrow /></a>
          <strong>{productPrice(item)}</strong>
        </div>
      </div>
    </div>
    <a className="home-visual" href={href} tabIndex={-1} aria-label={item.name}>
      <span className="home-orbit" aria-hidden="true" />
      <img key={item.id} alt={item.name} src={cover(item, "large")} fetchPriority="high"
        srcSet={cover(item) !== cover(item, "large") ? cover(item) + " 480w, " + cover(item, "large") + " 960w" : undefined}
        sizes="(max-width: 760px) 42vw, 480px" />
    </a>
    {items.length > 1 && <div className="home-controls">
      <button type="button" onClick={() => move(-1)} aria-label="پیشنهاد قبلی"><Chevron right /></button>
      <span aria-label={`پیشنهاد ${number(index + 1)} از ${number(items.length)}`}>{number(index + 1)} / {number(items.length)}</span>
      <button type="button" onClick={() => move(1)} aria-label="پیشنهاد بعدی"><Chevron /></button>
    </div>}
  </section>;
}

function SectionTitle({ title, href, label }) {
  return <div className="home-heading">
    <h2>{title}</h2><a href={href}>{label} <Arrow /></a>
  </div>;
}

function CategoryShelf({ products }) {
  const { data, error } = useCategoryTree();
  if (!data && !error) return <span hidden data-page-pending="" />;
  const tree = flattenCategoryTree(data || []);
  const featured = tree.filter(c => c.is_home_featured)
    .sort((a,b) => a.home_featured_order - b.home_featured_order || a.id - b.id);
  const byCategory = new Map();
  for (const product of products) {
    const id = product.category?.id;
    if (id && (!byCategory.has(id) || !cover(byCategory.get(id)))) byCategory.set(id, product);
  }
  const categories = [...featured, ...tree.filter(c => !c.is_home_featured && (byCategory.has(c.id) || c.image_url))];
  if (!categories.length) return null;
  return <section className="home-categories">
    <SectionTitle title="دسته‌بندی‌ها" href="/categories" label="همهٔ دسته‌ها" />
    <Rail title="دسته‌بندی‌ها" type="home-shelf">
      {categories.map(category => {
        const sample = byCategory.get(category.id);
        const image = category.image_url || (sample && cover(sample));
        return <a key={category.id} href={categoryLink("", category)}>
          <CategoryPicture category={{ ...category, image_url: image }} eager />
          <span>{category.name}</span>
        </a>;
      })}
    </Rail>
  </section>;
}

function BudgetFinder() {
  const [limit, setLimit] = useState("20000000");
  return <section className="home-budget">
    <div>
      <h2>بودجهٔ خریدتان چقدر است؟</h2>
      <p>کالاهای موجود تا سقف بودجهٔ انتخابی را ببینید.</p>
    </div>
    <form onSubmit={event => {
      event.preventDefault();
      navigateStore("/products?in_stock=true&max_price=" + limit + "&ordering=effective_price");
    }}>
      <select aria-label="سقف بودجه" value={limit} onChange={event => setLimit(event.target.value)}>
        {[2,5,10,20,30,50,80].map(n => <option key={n} value={n*1000000}>{number(n)} میلیون {PRICE_UNIT}</option>)}
      </select>
      <button type="submit">دیدن کالاها <Arrow /></button>
    </form>
  </section>;
}

export default function StoreHome({ products, brands = [], hotIds = [], offer, loading, failure, Card }) {
  const available = products.filter(p => p.is_available && cover(p));
  const editorial = Object.keys(stories).map(slug => available.find(p => p.slug === slug)).filter(Boolean);
  const slides = editorial.length ? editorial : available.filter((p, index) =>
    available.findIndex(other => other.category?.id === p.category?.id) === index
  ).slice(0, 4);
  if (slides.length < 2 && available.length > 1) slides.push(...available.slice(1, 4));
  const rows = products.slice(0, 10);
  const hot = hotIds.map(id => available.find(p => p.id === id)).filter(Boolean);
  const groups = new Map();
  for (const product of available) {
    const id = product.category?.id;
    if (!id) continue;
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(product);
  }
  const shelves = [...groups.values()].filter(group => group.length >= 4)
    .sort((a, b) => b.length - a.length).slice(0, 2);
  const picks = [...groups.values()].map(group => group.at(-1));
  const deals = [...available].sort((a, b) => a.effective_price - b.effective_price).slice(0, 10);
  return <HomeBanners>{({hero, tiles, bottom, pending}) =>
    <div className="shop-home" data-page-pending={loading || pending ? "" : undefined}>
      <h1 className="home-reader">فروشگاه اینترنتی دیجی‌شاپ</h1>
      {hero || (loading ? <div className="home-placeholder" role="status">در حال بارگذاری ویترین…</div>
        : slides.length > 0 && <Spotlight items={slides} />)}
      {failure}
      <CategoryShelf products={products} />
      {tiles}
      {rows.length > 0 && <>
        {offer && <ProductRail title="شگفت‌انگیزها" products={deals} Card={Card} offer={offer} />}
        <div id="products">
          <ProductRail title="تازه‌های دیجی‌شاپ" products={rows} Card={Card} href="/products?ordering=-created_at" />
        </div>
        {shelves.slice(0, 1).map(group => <ProductRail key={group[0].category.id}
          title={group[0].category.name} href={categoryLink("", group[0].category)} products={group} Card={Card} />)}
        <BudgetFinder />
        <ProductRail title={hot.length >= 4 ? "داغ‌ترین‌های ۳۰ روز اخیر" : hot.length ? "داغ‌ترین‌ها و پیشنهادهای دیجی‌شاپ" : "انتخاب‌های دیجی‌شاپ"}
          products={hot.length >= 4 ? hot : [...hot, ...picks.filter(p => !hotIds.includes(p.id))]} Card={Card} ranked={hot.length} />
        <BrandShelf brands={brands} />
        {shelves.slice(1).map(group => <ProductRail key={group[0].category.id}
          title={group[0].category.name} href={categoryLink("", group[0].category)} products={group} Card={Card} />)}
      </>}
      {!loading && !failure && !rows.length && <section className="sf-message">
        <h2>هنوز محصولی برای نمایش نداریم</h2>
        <a className="sf-button" href="/categories">دیدن دسته‌بندی‌ها</a>
      </section>}
      {bottom}
    </div>
  }</HomeBanners>;
}
