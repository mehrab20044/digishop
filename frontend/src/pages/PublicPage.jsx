import { useEffect, useState } from "react";
import { readBootstrap } from "../appearance/theme";
import PageContent from "./PageContent";
import StoreError from "./StoreError";

export default function PublicPage({ slug }) {
  const [data, setData] = useState(() => {
    const initial = readBootstrap();
    return initial?.page?.slug === slug ? initial : null;
  });
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (data) return;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    let active = true;
    fetch(`/api/v1/content/page/${encodeURIComponent(slug)}/`, { signal: controller.signal, cache: "no-store" })
      .then(response => {
        if (!response.ok) throw Object.assign(new Error(), { status: response.status });
        return response.json();
      })
      .then(value => {
        if (!active) return;
        document.title = `${value.page.seo_title || value.page.title} | دیجی‌شاپ`;
        setData(value);
      })
      .catch(err => { if (active) setError(err); })
      .finally(() => clearTimeout(timer));
    return () => { active = false; clearTimeout(timer); controller.abort(); };
  }, [slug, attempt, data]);

  if (error) return <StoreError error={error} retry={() => { setError(null); setAttempt(value => value + 1); }}/>;
  if (!data) return <p data-page-pending="" className="sf-message" role="status">در حال دریافت صفحه…</p>;
  return <PageContent page={data.page} images={data.images} contact={data.contact}/>;
}
