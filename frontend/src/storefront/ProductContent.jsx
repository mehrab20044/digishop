import { useState, useRef, useEffect } from "react";
import VariantPicker from "../attributes/VariantPicker";
import RichContent from "../richtext/RichContent";
import SavedButtons from "../customer-hub/SavedButtons";
import AddToCart from "../cart/AddToCart";
import { catalogHref, money, number } from "./store-api";
import ProductGallery from "./ProductGallery";
import ProductReviews from "./ProductReviews";
import useStore from "./useStore";
import "./product-detail.css";

const inStock = v => v.stock > 0 && v.price > 0;

export default function ProductContent({ product:p, ImageView }) {
  const variants = (p.variants || []).filter(v=>v.is_active);
  const [id,select] = useState(p.default_variant?.id);
  const selected = variants.find(v=>v.id===id) || variants.find(inStock) || variants[0];
  const available = p.is_available && (!selected || inStock(selected));
  const price = available ? money(selected?.price ?? p.effective_price) : "ناموجود";
  const reviews = useStore("products/"+p.id+"/reviews/");
  const buy = useRef(null);
  const [dock,setDock] = useState(false);
  useEffect(()=>{
    const action = buy.current;
    const footer = action.closest(".sf-root")?.querySelector("footer");
    let buying = true;
    let atFooter = false;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.target === action) buying = entry.isIntersecting;
        if (entry.target === footer) atFooter = entry.isIntersecting;
      }
      setDock(!buying && !atFooter);
    }, {rootMargin:"0px 0px -110px"});
    observer.observe(action);
    if (footer) observer.observe(footer);
    if (["#reviews", "#intro", "#specs", "#choose", "#purchase"].includes(location.hash)) {
      document.getElementById(location.hash.slice(1))?.scrollIntoView();
    }
    return ()=>observer.disconnect();
  },[]);
  const specs = (p.attribute_values || []).map(a=>[a.attribute,[a.value,a.unit].filter(Boolean).join(" ")]);
  const details = [
    ["برند",p.brand?.name],["دسته‌بندی",p.category?.name], ...specs,
    ...((p.variant_schema || []).length ? p.variant_schema.map(a=>[a.label,selected?.options?.[a.key]]) :
      [["رنگ",selected?.color],["حافظه",selected?.storage]]),
    ["کد کالا",selected?.sku],
  ].filter(([,value])=>value);
  const intro = p.long_description_html || p.long_description || p.description;
  const category = catalogHref("",{category:p.category?.id});
  return <div className="pd">
    <nav className="pd-crumb" aria-label="مسیر صفحه">
      <a href="/">فروشگاه</a> ‹ <a href="/products">محصولات</a>
      {p.category && <> ‹ <a href={category}>{p.category.name}</a></>}
      <span>‹ {p.name}</span>
    </nav>
    <div className="pd-layout">
      <div className="pd-hero">
        <ProductGallery product={p} ImageView={ImageView}/>
        <section className="pd-copy">
          <div className="pd-meta">
            <a href={category}>{p.brand?.name || p.category?.name}</a>
            <a href="#reviews">{reviews.data?.count ? "★ "+number(+reviews.data.average.toFixed(1))+" · "+number(reviews.data.count)+" دیدگاه" : "ثبت دیدگاه"}</a>
          </div>
          <h1>{p.name}</h1>
          {p.short_description && <p>{p.short_description}</p>}
          {!!specs.length && <dl className="pd-highlights">
            {specs.slice(0,3).map(([label,value],i)=><div key={i}><dt>{label}</dt><dd>{value}</dd></div>)}
          </dl>}
          {variants.length>0 && <div id="choose"><VariantPicker axes={p.variant_schema || []} variants={variants} selectedId={selected.id} onChange={select}/></div>}
          <a className="pd-more" href="#specs">مشخصات کامل ↓</a>
        </section>
      </div>
      <aside className="pd-buy pd-panel" id="purchase" aria-label="خرید محصول">
        <div className="pd-meta"><strong>انتخاب شما</strong>
          <span className={available ? "pd-stock" : ""}>{available ? "موجود" : "ناموجود"}</span>
        </div>
        <p aria-live="polite">{selected?.label || p.name}</p>
        {selected?.sku && <small>کد کالا <bdi>{selected.sku}</bdi></small>}
        <div className="pd-price" aria-live="polite"><span>قیمت واحد</span><strong key={id}>{price}</strong></div>
        <div ref={buy}>
          <AddToCart key={selected?.id} product={p} variant={selected} available={available} showTotal/>
        </div>
        <SavedButtons productId={p.id}/>
      </aside>
      <div className="pd-info">
        <nav aria-label="اطلاعات محصول">
          {intro && <a href="#intro">معرفی</a>}<a href="#specs">مشخصات فنی</a><a href="#reviews">دیدگاه‌ها{reviews.data && " ("+number(reviews.data.count)+")"}</a>
        </nav>
        {intro && <section className="pd-panel" id="intro"><h2>معرفی محصول</h2>
          <RichContent html={p.long_description_html} plainText={p.long_description || p.description}/>
        </section>}
        <section className="pd-panel" id="specs"><h2>مشخصات فنی</h2>
          <dl>{details.map(([label,value],i)=><div key={i}><dt>{label}</dt><dd><bdi>{value}</bdi></dd></div>)}</dl>
          {!details.length && <p>مشخصات فنی هنوز ثبت نشده است.</p>}
        </section>
        <ProductReviews id={p.id} result={reviews}/>
      </div>
    </div>
    {dock && p.is_available && <div className="pd-dock">
      <div><small>{selected?.label || p.name}</small><strong>{price}</strong></div>
      <a className="sf-button" href={variants.length ? "#choose" : "#purchase"}>{variants.length ? "انتخاب مدل" : "خرید محصول"}</a>
    </div>}
  </div>;
}
