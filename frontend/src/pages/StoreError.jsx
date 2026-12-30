import "./page-content.css";
import "./content-design.css";

export default function StoreError({ error, retry, subject = "صفحه", heading: Heading = "h1" }) {
  const missing = error?.status === 404;
  return <div className="pb-reader pb-document" dir="rtl">
    <section className="pb-failure" role="alert">
      <strong aria-hidden="true">{error?.status?.toLocaleString("fa") || "!"}</strong>
      <Heading>{missing ? subject + " پیدا نشد" : "دریافت اطلاعات ممکن نشد"}</Heading>
      <p>{missing ? "ممکن است نشانی تغییر کرده باشد یا این مورد دیگر در دسترس نباشد." : "اتصال اینترنت را بررسی کنید و کمی بعد دوباره تلاش کنید."}</p>
      <div className="pb-buttons">
        {!missing && retry && <button className="pb-button" onClick={retry}>تلاش دوباره</button>}
        <a className="pb-button" href="/">بازگشت به فروشگاه</a>
        <a className="pb-button pb-button-outline" href="/products">دیدن محصولات</a>
      </div>
    </section>
  </div>;
}
