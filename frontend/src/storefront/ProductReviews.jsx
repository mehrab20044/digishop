import { useState } from "react";
import { hasSession } from "../customerAuth";
import { customerRequest } from "../customer-hub/api";
import { getStore, number } from "./store-api";

function WriteReview({ id }) {
  const [rating,setRating] = useState(0);
  const [status,setStatus] = useState("");
  const [error,setError] = useState("");
  if (!hasSession()) return <a className="sf-button" href={"/login?next="+encodeURIComponent(location.pathname+"#reviews")}>ورود و ثبت دیدگاه</a>;
  if (status === "sent") return <p role="status">دیدگاه شما ثبت شد و پس از تأیید منتشر می‌شود.</p>;
  async function submit(event) {
    event.preventDefault();
    const body = event.currentTarget.elements.body.value.trim();
    if (!rating || body.length < 3) return setError("امتیاز و حداقل سه حرف برای دیدگاه وارد کنید.");
    setError("");
    setStatus("sending");
    try {
      await customerRequest("products/"+id+"/reviews/", {rating,body}, "POST");
      setStatus("sent");
    } catch (e) {
      setError(e.status === 409 ? "قبلاً برای این محصول دیدگاه ثبت کرده‌اید." : e.message);
      setStatus("");
    }
  }
  return <form className="pd-write" onSubmit={submit}>
    <fieldset disabled={status==="sending"}>
      <legend>امتیاز شما</legend>
      {[1,2,3,4,5].map(n=><button type="button" key={n} aria-label={number(n)+" ستاره"} aria-pressed={rating===n}
        className={n<=rating ? "pd-lit" : ""} onClick={()=>setRating(n)}>★</button>)}
      <textarea name="body" aria-label="متن دیدگاه" required minLength={3} maxLength={1500} placeholder="تجربه‌تان از این محصول را بنویسید…" />
      {error && <p role="alert">{error}</p>}
      <button className="sf-button">{status==="sending" ? "در حال ارسال…" : "ثبت دیدگاه"}</button>
    </fieldset>
  </form>;
}

export default function ProductReviews({ id, result }) {
  const { data,error,retry } = result;
  const [next,setNext] = useState(null);
  const [status,setStatus] = useState("");
  const rows = next || data;
  async function loadMore() {
    setStatus("loading");
    try {
      const page = await getStore("products/"+id+"/reviews/?before="+rows.results.at(-1).id);
      setNext({...page,results:[...rows.results,...page.results]});
      setStatus("");
    } catch { setStatus("error"); }
  }
  return <section className="pd-panel" id="reviews">
    <h2>دیدگاه کاربران</h2>
    <div className="pd-reviews">
      <div>
        {!!data?.count && <p><strong className="pd-score">★ {number(+data.average.toFixed(1))}</strong> از ۵ · {number(data.count)} دیدگاه</p>}
        <WriteReview id={id}/>
      </div>
      <div>
        {error ? <button className="pd-more" onClick={retry}>دریافت دوبارهٔ دیدگاه‌ها</button> :
          !rows ? <p role="status">در حال دریافت دیدگاه‌ها…</p> :
          !rows.count ? <p>هنوز دیدگاهی منتشر نشده. اولین نفری باشید که تجربه‌اش را می‌نویسد.</p> :
          rows.results.map(item=><article key={item.id}>
            <strong>کاربر فروشگاه</strong> · <time dateTime={item.created_at}>{new Date(item.created_at).toLocaleDateString("fa-IR")}</time>
            <b>★ {number(item.rating)}</b><p>{item.body}</p>
          </article>)}
        {rows?.more && <button className="pd-more" disabled={status==="loading"} onClick={loadMore}>
          {status==="error" ? "تلاش دوباره" : "دیدگاه‌های بیشتر"}</button>}
      </div>
    </div>
  </section>;
}
