import { useSlideDrag } from "../storefront/useSlideDrag";
import { Chevron } from "../storefront/HomeRails";
import { useEffect, useRef, useState } from "react";
import "./banners.css";
import "./campaign.css";


export function BannerCard({ banner, eager = false, onFailure }) {
  const videoRef = useRef(null);
  const [paused, setPaused] = useState(true);

  const [mobile, setMobile] = useState(
    () => Boolean(window.matchMedia?.("(max-width: 650px)").matches),
  );

  const isVideo = banner.media_type === "video";

  const image = mobile
    ? banner.mobile_image_url || banner.image_url
    : banner.image_url || banner.mobile_image_url;

  const video = mobile
    ? banner.mobile_video_url || banner.video_url
    : banner.video_url || banner.mobile_video_url;

  const label = banner.alt || banner.title || "بنر فروشگاه";

  useEffect(() => {
    const query = window.matchMedia?.("(max-width: 650px)");
    if (!query) return undefined;

    const update = () => setMobile(query.matches);

    query.addEventListener?.("change", update);

    return () => query.removeEventListener?.("change", update);
  }, []);

  useEffect(() => {
    const element = videoRef.current;
    if (!element) return undefined;

    const reducedMotion = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    if (
      banner.autoplay &&
      !reducedMotion &&
      !navigator.connection?.saveData
    ) {
      element.play().catch(() => {
        // مرورگر ممکن است پخش خودکار را نپذیرد.
      });
    }

    function visibilityChanged() {
      if (document.hidden) element.pause();
    }

    document.addEventListener("visibilitychange", visibilityChanged);

    return () => {
      document.removeEventListener(
        "visibilitychange",
        visibilityChanged,
      );
      element.pause();
    };
  }, [video, banner.autoplay]);

  if ((!isVideo && !image) || (isVideo && !video)) return null;

  const media = isVideo ? (
    <video
      ref={videoRef}
      key={video}
      onError={onFailure}
      src={video}
      poster={image || undefined}
      muted
      loop
      playsInline
      preload="metadata"
      aria-label={label}
      onPlay={() => setPaused(false)}
      onPause={() => setPaused(true)}
    />
  ) : (
    <img
      onError={onFailure}
      src={image}
      alt={label}
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager ? "high" : "auto"}
      decoding="async"
    />
  );

  async function togglePlayback() {
    const element = videoRef.current;
    if (!element) return;

    if (element.paused) {
      try {
        await element.play();
      } catch {
        setPaused(true);
      }
    } else {
      element.pause();
    }
  }

  if (!isVideo && banner.placement === "hero" && banner.show_text && banner.layout === "split" && banner.href) {
    return <a className="campaign" data-campaign={banner.id} href={banner.href}>
      <div className="campaign-copy">
        {banner.body && <bdi dir="auto">{banner.body}</bdi>}
        <h2>{banner.title}</h2>
        <span>{banner.button_label || "مشاهده"} <Chevron /></span>
      </div>
      <div className="campaign-art">
        <i aria-hidden="true" />
        {media}
      </div>
    </a>;
  }

  return (
    <div className="ad-banner">
      {banner.href ? (
        <a
          className="ad-banner-link"
          href={banner.href}
          aria-label={label}
        >
          {media}
        </a>
      ) : (
        <div className="ad-banner-link">{media}</div>
      )}

      {isVideo && (
        <button
          type="button"
          className="ad-video-control"
          aria-label={paused ? "پخش ویدیو" : "توقف ویدیو"}
          onClick={togglePlayback}
        >
          {paused ? "▶" : "Ⅱ"}
        </button>
      )}
    </div>
  );
}

const EMPTY_BANNERS = {
  hero: [],
  tiles: [],
  top: [],
  bottom: [],
};

let lastFeed;
function useBannerFeed() {
  const [data, setData] = useState(() => lastFeed && Date.now() < lastFeed.until ? lastFeed.data : null);

  useEffect(() => {
    const controller = new AbortController();
    let timer;
    const fallback = setTimeout(() => setData(value => value || EMPTY_BANNERS), 4000);

    async function load() {
      let delay = 15000;

      try {
        const response = await fetch("/api/v1/content/banners/", {
          cache: "no-store",
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error("دریافت بنرها انجام نشد.");
        }

        const result = await response.json();

        if (controller.signal.aborted) return;

        setData(result || EMPTY_BANNERS);
        delay = 60000;

        if (result.next_change_at && result.server_time) {
          const remaining =
            Date.parse(result.next_change_at) -
            Date.parse(result.server_time);

          if (Number.isFinite(remaining)) {
            delay = Math.max(1000, Math.min(60000, remaining + 100));
          }
        }
        lastFeed = { data: result, until: Date.now() + delay };
      } catch {
        if (!controller.signal.aborted) {
          lastFeed = null;
          // بنر زمان‌دارِ قدیمی پس از قطع ارتباط باقی نماند.
          setData(EMPTY_BANNERS);
        }
      } finally {
        if (!controller.signal.aborted) {
          timer = window.setTimeout(load, delay);
        }
      }
    }

    load();

    return () => {
      controller.abort();
      clearTimeout(fallback);
      window.clearTimeout(timer);
    };
  }, []);

  return data;
}

function BannerSlider({ rows, onFailure }) {
  const [index, setIndex] = useState(0);
  const drag = useSlideDrag(step => goTo(current + step), rows.length > 1);
  const [interacting, setInteracting] = useState(false);
  const [playing, setPlaying] = useState(false);

  const current = Math.min(index, Math.max(0, rows.length - 1));
  const interval = rows[current]?.interval || 6;

  useEffect(() => {
    if (
      rows.length < 2 ||
      interacting ||
      playing ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ) {
      return undefined;
    }

    const timer = window.setInterval(() => {
      if (!document.hidden) {
        setIndex((value) => (value + 1) % rows.length);
      }
    }, interval * 1000);

    return () => window.clearInterval(timer);
  }, [rows.length, current, interval, interacting, playing]);

  if (!rows.length) return null;
  const next = rows[(current + 1) % rows.length];

  function goTo(next) {
    setPlaying(false);
    setIndex((next + rows.length) % rows.length);
  }

  return (
    <section
      className="bn-carousel"
      {...drag}
      aria-label="پیشنهادهای فروشگاه"
      onPointerEnter={event => setInteracting(event.pointerType === "mouse")}
      onMouseLeave={() => {
        setInteracting(
          document.activeElement instanceof Element &&
          document.activeElement.closest(".bn-carousel") !== null,
        );
      }}
      onFocusCapture={() => setInteracting(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setInteracting(event.currentTarget.matches(":hover"));
        }
      }}
      onPlayCapture={() => setPlaying(true)}
      onPauseCapture={() => setPlaying(false)}
      onEndedCapture={() => setPlaying(false)}
    >
      {rows.length > 1 && next.media_type === "image" && next.image_url &&
        <link rel="prefetch" as="image" href={next.image_url} />}
      <BannerCard
        key={rows[current].id}
        banner={rows[current]}
        onFailure={onFailure}
        eager
      />

      {rows.length > 1 && (
        <div className="bn-controls">
          <button
            type="button"
            aria-label="بنر قبلی"
            onClick={() => goTo(current - 1)}
          >
            <Chevron right />
          </button>

          <div className="bn-dots">
            {rows.map((row, position) => (
              <button
                key={row.id}
                type="button"
                aria-label={`نمایش بنر ${position + 1}`}
                aria-pressed={position === current}
                className={position === current ? "is-active" : ""}
                onClick={() => goTo(position)}
              />
            ))}
          </div>

          <button
            type="button"
            aria-label="بنر بعدی"
            onClick={() => goTo(current + 1)}
          >
            <Chevron />
          </button>

        </div>
      )}
    </section>
  );
}

export function Promotions({ placement }) {
  const data = useBannerFeed();
  return <Placement placement={placement} rows={data?.[placement] || []} />;
}

function mediaKey(row) {
  return row.media_type === "video"
    ? row.video_url || row.mobile_video_url
    : row.image_url || row.mobile_image_url;
}

export function HomeBanners({ children }) {
  const feed = useBannerFeed();
  const data = feed || EMPTY_BANNERS;
  const [failed, setFailed] = useState([]);
  const hero = (data.hero || []).filter(row => mediaKey(row) && !failed.includes(mediaKey(row)));
  function markFailed(event) {
    const file = event.currentTarget.getAttribute("src");
    const row = hero.find(item => [item.image_url, item.mobile_image_url, item.video_url, item.mobile_video_url].includes(file));
    if (row) setFailed(previous => [...previous, mediaKey(row)]);
  }
  return children({
    pending: !feed,
    hero: hero.length ? <BannerSlider rows={hero} onFailure={markFailed} /> : null,
    tiles: data.tiles?.length ? <Placement placement="tiles" rows={data.tiles} /> : null,
    bottom: data.bottom?.length ? <Placement placement="bottom" rows={data.bottom} /> : null,
  });
}

function Placement({ placement, rows }) {

  if (!rows.length) return null;

  if (placement === "hero") {
    return <BannerSlider rows={rows} />;
  }

  return (
<section
  className={
    placement === "tiles"
      ? "bn-tiles"
      : `ads-placement ads-placement--${placement}`
  }
  aria-label="تبلیغ‌های فروشگاه"
>
      {rows.map((row) => (
        <BannerCard key={row.id} banner={row} />
      ))}
    </section>
  );
}

export function TopPromotions() {
  return (
    <div className="bn-top">
      <Promotions placement="top" />
    </div>
  );
}
