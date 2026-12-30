import { useState, useEffect, useRef } from "react";
import { cover, money } from "./store-api";
import AddToCart from "../cart/AddToCart";
import SavedButtons from "../customer-hub/SavedButtons";

export default function QuickView({ product, close }) {
  const ref = useRef(null);
  const variants = (product.variants || []).filter(v => v.is_active);
  const [id, setId] = useState(product.default_variant?.id);
  const selected = variants.find(v => v.id === id) || variants.find(v => v.stock && v.price > 0) || variants[0];
  const available = product.is_available && (!selected || (selected.stock > 0 && selected.price > 0));
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return <dialog className="cf-quick" ref={ref} aria-label="مشاهده سریع محصول"
    onClose={event => { if (!event.currentTarget.open) close(); }}
    onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
    <div className="cq-body">
      <div className="cf-top">
        <strong>مشاهده سریع</strong>
        <button type="button" className="cf-close" aria-label="بستن محصول" onClick={() => ref.current.close()}>×</button>
      </div>
      <div className="cq-main">
        <div className="cq-image">
          {cover(product) && <img alt={product.name} src={cover(product)}/>}
        </div>
        <div className="cq-copy">
          <small>{product.category?.name}</small>
          <h2>{product.name}</h2>
          <p>{product.short_description}</p>
          {!!variants.length && <label>انتخاب مدل
            <select aria-label="انتخاب مدل" value={selected.id} onChange={e=>setId(Number(e.target.value))}>
              {variants.map(v=><option key={v.id} value={v.id}>
                {v.label || [v.color,v.storage].filter(Boolean).join(" / ") || v.sku}
                {v.stock > 0 && v.price > 0 ? "" : " — ناموجود"}
              </option>)}
            </select>
          </label>}
          <strong aria-live="polite">{available ? money(selected?.price ?? product.effective_price) : "ناموجود"}</strong>
          <AddToCart key={selected?.id} product={product} variant={selected} available={available}/>
          <SavedButtons productId={product.id} />
          <a className="cq-link" href={"/products/" + product.id}>مشخصات کامل محصول ←</a>
        </div>
      </div>
    </div>
  </dialog>;
}
