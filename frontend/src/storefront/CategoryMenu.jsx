import { CategoryPicture } from "./CategoryDirectory";
import { useEffect, useId, useRef, useState } from "react";

import {
  categoryLink,
  directoryRoots,
  loadCategoryTree,
  useCategoryTree,
} from "./category-data";

import "./category-dropdown.css";

function GridIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      aria-hidden="true"
    >
      <rect x="3" y="3" width="7" height="7" rx="2" />
      <rect x="14" y="3" width="7" height="7" rx="2" />
      <rect x="3" y="14" width="7" height="7" rx="2" />
      <rect x="14" y="14" width="7" height="7" rx="2" />
    </svg>
  );
}

function Descendants({ nodes }) {
  if (!nodes?.length) return null;
  return <ul className="dg-descendants">
    {nodes.map(node => <li key={node.id}>
      <a href={categoryLink("", node)}>{node.name}</a>
      <Descendants nodes={node.children} />
    </li>)}
  </ul>;
}

export default function CategoryMenu() {
  const { data, error, loading, retry } = useCategoryTree();

  const [open, setOpen] = useState(false);
  const [rootId, setRootId] = useState(null);
  const leaveTimer = useRef();
  const rootTimer = useRef();

  const host = useRef(null);
  const trigger = useRef(null);
  const panel = useRef(null);
  const focusRoot = useRef(false);
  const panelId = useId();

  const roots = directoryRoots(data);
  const desktopRoot = roots.find(root => root.id === rootId) || roots[0];

  function close(restoreFocus = false) {
    setOpen(false);
    clearTimeout(leaveTimer.current);
    clearTimeout(rootTimer.current);
    focusRoot.current = false;
    if (restoreFocus) trigger.current?.focus();
  }

  function show() {
    setOpen(true);
    loadCategoryTree().catch(() => {});
  }

  function selectRoot(id) {
    clearTimeout(rootTimer.current);
    setRootId(id);
  }

  useEffect(() => {
    if (!open) return;

    const document = host.current.ownerDocument;
    const window = document.defaultView;
    function outside(event) {
      if (!host.current?.contains(event.target)) {
        close();
      }
    }

    function onKeyDown(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        close(true);
      }
    }

    function updateHeight() {
      if (window.innerWidth <= 760) {
        close();
        return;
      }
      const element = panel.current;
      if (!element) return;

      const viewport = window.visualViewport;
      const bottom = viewport
        ? viewport.height + viewport.offsetTop
        : window.innerHeight;

      const available = Math.max(
        120,
        bottom - element.getBoundingClientRect().top - 12,
      );

      element.style.setProperty("--dg-space", `${available}px`);
    }

    const frame = window.requestAnimationFrame(updateHeight);

    document.addEventListener("focusin", outside);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", updateHeight);
    window.visualViewport?.addEventListener("resize", updateHeight);

    return () => {
      clearTimeout(leaveTimer.current);
      clearTimeout(rootTimer.current);
      window.cancelAnimationFrame(frame);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", updateHeight);
      window.visualViewport?.removeEventListener("resize", updateHeight);
    };
  }, [open]);

  useEffect(() => {
    if (!open || !focusRoot.current) return;
    const target = panel.current?.querySelector(".dg-roots .is-active, .dg-status button");
    if (target) {
      target.focus();
      focusRoot.current = false;
    }
  }, [open, data, error]);

  return (
    <div className="dg-category" ref={host}
      onPointerEnter={event => {
        clearTimeout(leaveTimer.current);
        if (!open && event.pointerType === "mouse" && window.innerWidth > 760) show();
      }}
      onPointerLeave={event => {
        if (event.pointerType !== "mouse" || !open) return;
        leaveTimer.current = setTimeout(() => {
          if (!host.current?.querySelector(":focus-visible")) close();
        }, 220);
      }}>
      <button
        ref={trigger}
        type="button"
        className={`dg-trigger ${open ? "is-open" : ""}`}
        aria-label="دسته‌بندی کالاها"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={event => {
          if (!open) show();
          else if (!event.detail || event.nativeEvent.pointerType !== "mouse") close();
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") {
            event.preventDefault();
            if (open) panel.current?.querySelector(".dg-roots .is-active, .dg-status button")?.focus();
            else {
              focusRoot.current = true;
              show();
            }
          }
        }}
      >
        <GridIcon />
        <span>دسته‌بندی کالاها</span>
        <span className="dg-trigger-arrow" aria-hidden="true">
          ⌄
        </span>
      </button>

      {open && (
        <section
          ref={panel}
          id={panelId}
          className="dg-panel"
          aria-label="دسته‌بندی کالاها"
          onClick={(event) => {
            if (event.target.closest?.("a[href]")) close();
          }}
        >
          {error && (
            <div className="dg-status" role="alert">
              <span>{error}</span>
              <button type="button" onClick={retry}>
                تلاش دوباره
              </button>
            </div>
          )}

          {data === null ? (
            <div className="dg-status" role="status">
              {loading ? "در حال دریافت دسته‌ها…" : "دسته‌ها دریافت نشدند."}
            </div>
          ) : (
            <>
              <div className="dg-desktop">
                <nav className="dg-roots" aria-label="دسته‌های اصلی">
                  {roots.map((root) => (
                    <a
                      href={categoryLink("", root)}
                      key={root.id}
                      className={desktopRoot?.id === root.id ? "is-active" : ""}
                      onPointerEnter={event => {
                        if (event.pointerType === "mouse") {
                          clearTimeout(rootTimer.current);
                          rootTimer.current = setTimeout(() => selectRoot(root.id), 95);
                        }
                      }}
                      onPointerLeave={() => clearTimeout(rootTimer.current)}
                      onFocus={() => selectRoot(root.id)}
                    >
                      <CategoryPicture category={root} />
                      <span>{root.name}</span>
                      <span className="dg-root-arrow" aria-hidden="true">
                        ‹
                      </span>
                    </a>
                  ))}
                </nav>

                <div className="dg-branches" key={desktopRoot?.id}>
                  {desktopRoot && (
                    <div className="dg-columns">
                      {(desktopRoot.children || []).map((child) => (
                        <section className="dg-group" key={child.id}>
                          <a
                            className="dg-group-title"
                            href={categoryLink("", child)}
                          >
                            <CategoryPicture category={child} />
                            {child.name}
                            <span aria-hidden="true">‹</span>
                          </a>

                          <Descendants nodes={child.children} />
                        </section>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {!roots.length && (
                <p className="dg-status">هنوز دسته‌بندی ثبت نشده است.</p>
              )}
            </>
          )}
        </section>
      )}
    </div>
  );
}
