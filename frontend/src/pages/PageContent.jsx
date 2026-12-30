import { useState } from "react";
import StoreMark from "../appearance/StoreMark";
import "./page-content.css";
import "./content-design.css";

function normalize(text) {
  return text.toLowerCase().replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/(?:\s|\u200c|[\u064b-\u065f])/gu, "");
}

function Buttons({ items = [] }) {
  if (!items.length) return null;
  return <div className="pb-buttons">{items.map((button, index) =>
    <a key={index} href={button.href || "#"} className={`pb-button pb-button-${button.style === "outline" ? "outline" : "primary"}`}>{button.label}</a>
  )}</div>;
}

function Contact({ info = {} }) {
  const { phone, email, hours, address } = info;
  return <aside className="pb-info">
    <h2>راه‌های ارتباطی</h2>
    {phone && <a href={`tel:${phone.replace(/[^+0-9]/g, "")}`}>تلفن <bdi>{phone}</bdi></a>}
    {email && <a href={`mailto:${email}`}>ایمیل <bdi>{email}</bdi></a>}
    {!phone && !email && <p>در حال حاضر شماره تماس و ایمیل پشتیبانی در دسترس نیست.</p>}
    {hours && <p><strong>ساعات پاسخ‌گویی</strong><br/>{hours}</p>}
    {address && <p><strong>نشانی</strong><br/>{address}</p>}
  </aside>;
}

function Block({ block, src, layout, index }) {
  const { type, data, id } = block;
  if (type === "hero") return <section className={`pb-hero ${src || layout === "about" ? "pb-hero-image" : ""}`}>
    <div><h2>{data.title}</h2><p className="pb-prose">{data.text}</p><Buttons items={data.buttons}/></div>
    {src ? <img src={src} alt=""/> : layout === "about" && <div aria-hidden="true" className="pb-orbit"><StoreMark/></div>}
  </section>;
  if (type === "text") {
    if (layout === "faq" && data.heading) return <details className="pb-question">
      <summary>{data.heading}</summary><p className="pb-prose">{data.body}</p>
    </details>;
    return <section id={`section-${id}`} className={`pb-text pb-align-${data.align === "center" ? "center" : "right"}`}>
      {index >= 0 && ["about", "terms"].includes(layout) && <span className="pb-index">{(index + 1).toLocaleString("fa-IR", { minimumIntegerDigits: 2 })}</span>}
      {data.heading && <h2>{data.heading}</h2>}<p className="pb-prose">{data.body}</p>
    </section>;
  }
  if (type === "image") return <figure className="pb-image">{src ? <img src={src} alt={data.alt} loading="lazy"/> : <p>تصویر انتخاب نشده</p>}{data.caption && <figcaption>{data.caption}</figcaption>}</figure>;
  if (type === "buttons") return <div className="pb-button-section"><Buttons items={data.items}/></div>;
  if (type === "spacer") return <div style={{ height: data.height }} aria-hidden="true"/>;
  return null;
}

export default function PageContent({ page, images = {}, contact, preview = false }) {
  const [query, setQuery] = useState("");
  const layout = page.layout || "simple";
  const blocks = page.blocks.filter(block => block.enabled);
  const sections = blocks.filter(block => block.type === "text" && block.data.heading);
  const faq = layout === "faq";
  const toc = layout === "terms" && sections.length > 0;
  const matches = sections.filter(({ data }) => normalize(data.heading + " " + data.body).includes(normalize(query)));

  return <article className={`pb-document pb-reader pb-layout-${layout}`} dir="rtl" lang="fa"
    onClick={preview ? event => { if (event.target.closest("a")) event.preventDefault(); } : undefined}>
    <nav className="pb-breadcrumb" aria-label="مسیر صفحه"><a href="/">فروشگاه</a> / <span>{page.title}</span></nav>
    <header className="pb-heading">
      <h1 className="pb-page-title">{page.title || "عنوان صفحه"}</h1>
      {faq && <label className="pb-search">
        <svg width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
        <input type="search" aria-label="جست‌وجو در پرسش‌ها و پاسخ‌ها" placeholder="جست‌وجو در پرسش‌ها و پاسخ‌ها" value={query} onChange={event => setQuery(event.target.value)}/>
      </label>}
    </header>
    {faq && <div className="pb-count" role="status">{matches.length ? matches.length.toLocaleString("fa") + " پرسش" : "پرسشی پیدا نشد."}
      {query && <button type="button" onClick={() => setQuery("")}>پاک کردن جست‌وجو</button>}
    </div>}
    <div className={toc || layout === "contact" ? "pb-split" : ""}>
      {toc && <nav className="pb-info" aria-label="فهرست قوانین"><h2>فهرست بخش‌ها</h2>
        {sections.map(({ id, data }) => <a key={id} href={`#section-${id}`}>{data.heading}</a>)}
      </nav>}
      {layout === "contact" && <Contact info={contact}/>}
      <div className="pb-sections">
        {blocks.map(block => faq && sections.includes(block) && !matches.includes(block) ? null :
          <Block key={block.id} block={block} src={images[block.data.image_id]} layout={layout} index={sections.indexOf(block)}/>)}
      </div>
    </div>
  </article>;
}
