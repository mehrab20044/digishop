import { useLayoutEffect, useRef, useState } from "react";
import StoreMark from "../appearance/StoreMark";
import "./store-loader.css";

export default function StoreLoader({ initial = true, product = false, onReady }) {
  const panel = useRef(null);
  const [done, setDone] = useState(false);

  useLayoutEffect(() => {
    const loader = panel.current;
    const shell = loader.closest(".sf-root");
    const page = shell.querySelector(".sf-incoming") || shell;
    const bar = loader.querySelector(".sf-loading-bar");
    const motion = () => shell.dataset.motion !== "off" && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    const started = performance.now();
    let frame, imageTimeout, reveal;
    let stopped = false;
    const blocked = [];
    let generation = 0;
    let progress = 0;
    const observer = new MutationObserver(check);
    const deadline = setTimeout(finish, 16000);
    // Warm transitions often finish before either threshold.
    const line = initial ? undefined : setTimeout(() => { loader.dataset.phase = "line"; }, 120);
    const card = !product ? undefined : setTimeout(() => {
      if (page.querySelector('[role="alert"]')) return;
      loader.dataset.phase = "product";
      for (const element of shell.children) {
        if (element === loader || element.inert || element.tagName === "MAIN") continue;
        element.inert = true;
        blocked.push(element);
      }
    }, initial ? 480 : 320);

    function cleanup() {
      stopped = true;
      observer.disconnect();
      clearTimeout(line);
      clearTimeout(card);
      clearTimeout(deadline);
      clearTimeout(imageTimeout);
      cancelAnimationFrame(frame);
    }

    function advance(value) {
      if (value <= progress) return;
      progress = value;
      bar.style.transform = "scaleX(" + value + ")";
    }

    function finish() {
      if (stopped) return;
      cleanup();
      const phase = loader.dataset.phase;
      const animate = motion() && (phase === "product" || (phase === "line" && performance.now() - started > 200));
      advance(1);
      if (animate) loader.classList.add("is-finishing");
      reveal = setTimeout(() => {
        if (onReady) onReady();
        else setDone(true);
      }, animate ? 130 : 0);
    }

    function check() {
      const current = ++generation;
      cancelAnimationFrame(frame);
      if (page.querySelector("[data-page-pending]") || shell.querySelector(":scope > [data-page-pending]")) {
        clearTimeout(imageTimeout);
        imageTimeout = undefined;
        return;
      }
      frame = requestAnimationFrame(() => {
        if (stopped) return;
        const visible = [...shell.querySelectorAll("main img, header img")].filter(image => {
          if (image.closest(".sf-outgoing")) return false;
          const box = image.getBoundingClientRect();
          return box.height && box.bottom > 0 && box.top < innerHeight && box.left < innerWidth && box.right > 0;
        });
        const resources = [document.fonts.ready, ...visible.map(image => {
          if (image.loading === "lazy") image.loading = "eager";
          return image.decode();
        })];
        let count = 0;
        advance(.65);
        for (const resource of resources) {
          const settled = () => {
            if (stopped || current !== generation) return;
            count++;
            if (count === resources.length) finish();
            else advance(.65 + .3 * count / resources.length);
          };
          resource.then(settled, settled);
        }
        imageTimeout ??= setTimeout(finish, 2500);
      });
    }

    observer.observe(shell, {
      childList: true, subtree: true, attributes: true, attributeFilter: ["data-page-pending", "src"],
    });
    check();
    return () => {
      cleanup();
      clearTimeout(reveal);
      for (const element of blocked) element.inert = false;
    };
  }, [initial, product, onReady]);

  if (done) return null;
  return <div ref={panel} className="sf-loader" data-phase={initial ? "boot" : "waiting"}
    role="status" aria-label={product ? "در حال بارگذاری محصول" : "در حال بارگذاری صفحه"}>
    <div className="sf-loading-bar" />
    <div className="sf-load-card" aria-hidden="true">
      {product && <div className="sf-load-brand"><StoreMark /><strong>دیجی‌شاپ</strong></div>}
      <span className="sf-load-dots"><i /><i /><i /></span>
    </div>
  </div>;
}
