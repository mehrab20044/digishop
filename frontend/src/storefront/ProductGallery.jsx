import { useEffect, useRef, useState } from "react";
import RichContent from "../richtext/RichContent";
import { number, safeImage } from "./store-api";

export default function ProductGallery({ product, ImageView }) {
  const images = (product.images || []).map(item => ({ ...item, image: safeImage(item.image) }))
    .filter(item => item.image)
    .sort((a,b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order || a.id - b.id);
  if (!images.length && safeImage(product.image)) images.push({ id:"legacy", image:safeImage(product.image) });
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const [zoom, setZoom] = useState(false);
  const modal = useRef(null);
  const start = useRef(null);
  const thumb = useRef(null);
  const current = images[index];
  const multiple = images.length > 1;
  useEffect(() => {
    const active = thumb.current;
    if (active) active.parentElement.scrollLeft = active.offsetLeft - (active.parentElement.clientWidth - active.clientWidth)/2;
  }, [index]);
  function go(next) {
    setIndex((next + images.length) % images.length);
    setZoom(false);
  }
  const swipe = {
    onTouchStart(e) { start.current = e.touches.length === 1 ? e.touches[0] : null; },
    onTouchEnd(e) {
      if (!multiple || zoom || !start.current) return;
      const dx = e.changedTouches[0].clientX - start.current.clientX;
      if (Math.abs(dx) > Math.max(50, Math.abs(e.changedTouches[0].clientY - start.current.clientY))) go(index + Math.sign(dx));
      start.current = null;
    },
    onKeyDown(e) {
      if (multiple && ["ArrowRight","ArrowLeft"].includes(e.key)) {
        e.preventDefault();
        go(index + (e.key === "ArrowLeft" ? 1 : -1));
      }
    },
  };
  const controls = multiple && <div className="pd-arrows">
    <button aria-label="تصویر قبلی" onClick={()=>go(index-1)}>›</button>
    <span aria-live="polite">{number(index+1)} از {number(images.length)}</span>
    <button aria-label="تصویر بعدی" onClick={()=>go(index+1)}>‹</button>
  </div>;
  const photo = <ImageView key={current?.id} src={safeImage(current?.previews?.large) || current?.image} name={current?.alt_text || product.name} eager />;
  return <section className="pd-gallery" aria-label="گالری محصول">
    <div className="pd-stage" {...swipe}>
      <button className="pd-photo" aria-label="بزرگ‌نمایی تصویر" disabled={!current} onClick={()=>{setOpen(true);modal.current.showModal();}}>
        {photo}
        {current && <span><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
          <circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M7 10h6m-3 3V7"/>
        </svg></span>}
      </button>
      {controls}
    </div>
    {multiple && <div className="pd-thumbs">{images.map((item,i)=>
      <button key={item.id} ref={i===index ? thumb : null} aria-label={"تصویر "+number(i+1)} aria-pressed={i===index} onClick={()=>go(i)}>
        <ImageView src={safeImage(item.previews?.card) || item.image} name="" />
      </button>)}</div>}
    {(product.gallery_description_html || product.gallery_description) &&
      <details className="pd-caption">
        <summary>دربارهٔ تصاویر محصول</summary>
        <RichContent html={product.gallery_description_html} plainText={product.gallery_description}/>
      </details>}
    <dialog className="pd-light" ref={modal} aria-label="نمای بزرگ تصویر" onClose={()=>{setOpen(false);setZoom(false);}} {...swipe}>
      <div><button aria-label="بستن تصویر" onClick={()=>modal.current.close()}>×</button>{controls}</div>
      <div className="pd-scroll" key={index}>
        {open && current && <button className="pd-enlarge" aria-label="تغییر بزرگ‌نمایی" aria-pressed={zoom} onClick={()=>setZoom(!zoom)}><ImageView key={current.id} src={current.image} name={current.alt_text || product.name} eager/></button>}
      </div>
    </dialog>
  </section>;
}
