import { useEffect, useRef, useState } from "react";
import { useSlideDrag } from "./useSlideDrag";
import { cover, number } from "./store-api";

export function Chevron({ right = false }) {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={right ? "M9 5l7 7-7 7" : "M15 5l-7 7 7 7"} />
  </svg>;
}

export function Rail({ children, title, type = "" }) {
  const drag = useSlideDrag();
  const track = useRef(null);
  const [edges, setEdges] = useState({ start: true, end: true });
  useEffect(() => {
    const node = track.current;
    function update() {
      const offset = Math.abs(node.scrollLeft);
      const start = offset < 2;
      const end = offset + node.clientWidth >= node.scrollWidth - 2;
      setEdges(old => old.start === start && old.end === end ? old : { start, end });
    }
    const observer = new ResizeObserver(update);
    observer.observe(node);
    node.addEventListener("scroll", update, { passive: true });
    return () => {
      observer.disconnect();
      node.removeEventListener("scroll", update);
    };
  }, [children]);
  function slide(direction) {
    const node = track.current;
    node.classList.remove("is-coasting");
    node.scrollBy({ left: direction * node.clientWidth * 0.85 });
  }
  return <div className={"shelf-frame " + type}>
    <div className="shelf-track" {...drag} ref={track} aria-label={title} role="group" tabIndex={0}>
      {children}
    </div>
    <button className="shelf-prev" disabled={edges.start} type="button" aria-label={title + "، قبلی"} onClick={() => slide(1)}><Chevron right /></button>
    <button className="shelf-next" disabled={edges.end} type="button" aria-label={title + "، بعدی"} onClick={() => slide(-1)}><Chevron /></button>
  </div>;
}

export function ProductRail({ title, products, Card, href, offer, ranked }) {
  if (!products.length) return null;
  return <section className={offer ? "shelf-offer" : "shelf-section"}>
    <div className="home-heading">
      <h2>{title}</h2>
      {offer && <span>{number(offer.percent)}٪ تخفیف در تسویه‌حساب با کد <bdi>{offer.code}</bdi></span>}
      {href && <a href={href}>مشاهدهٔ همه ←</a>}
    </div>
    <Rail title={title}>
      {products.slice(0, 12).map((product, index) =>
        <div className="shelf-item" key={product.id}>
          {index < ranked && <span className="shelf-rank">{number(index + 1)}</span>}
          <Card product={product} />
        </div>)}
    </Rail>
  </section>;
}

export function BrandShelf({ brands }) {
  if (!brands.length) return null;
  return <section className="brand-shelf">
    <div className="home-heading"><h2>برترین برندها</h2></div>
    <Rail title="برترین برندها" type="brand-rail">
      {brands.map(brand => <a className="brand-tile" key={brand.id}
        href={"/products?" + new URLSearchParams({ brand: brand.name })}>
        <span className="brand-art" aria-hidden="true">
          {cover(brand) ? <img src={cover(brand)} alt="" loading="lazy" /> : brand.name[0]}
        </span>
        <strong>{brand.name}</strong>
        <small>{number(brand.count)} کالای موجود</small>
        <Chevron />
      </a>)}
    </Rail>
  </section>;
}
