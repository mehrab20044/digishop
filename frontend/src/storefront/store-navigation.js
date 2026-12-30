import { useEffect, useSyncExternalStore } from "react";

const EVENT = "digishop:store-navigation";

function getSnapshot() {
  return window.location.pathname + window.location.search;
}

export function subscribeStoreLocation(listener) {
  window.addEventListener(EVENT, listener);
  window.addEventListener("popstate", listener);

  return () => {
    window.removeEventListener(EVENT, listener);
    window.removeEventListener("popstate", listener);
  };
}

function isCatalogPath(pathname) {
  const path = pathname.replace(/\/+$/, "") || "/";

  return (
    path === "/" ||
    path === "/products" ||
    /^\/products\/[1-9]\d*$/.test(path) ||
    path === "/categories" ||
    path.startsWith("/products/category/")
  );
}

export function navigateStore(href) {
  const url = new URL(href, window.location.origin);

  if (url.origin !== window.location.origin || !isCatalogPath(url.pathname)) {
    window.location.assign(url.href);
    return;
  }

  if (url.hash) {
    window.location.assign(url.href);
    return;
  }

  const next = url.pathname + url.search;

  if (next !== getSnapshot()) {
    window.history.pushState(null, "", next);
    window.dispatchEvent(new Event(EVENT));
  }

  requestAnimationFrame(() => {
    window.scrollTo({ top: 0, behavior: "instant" });

    const main = document.getElementById("sf-main");

    if (main) {
      main.setAttribute("tabindex", "-1");
      main.focus({ preventScroll: true });
    }
  });
}

export function useStoreLocation() {
  const location = useSyncExternalStore(subscribeStoreLocation, getSnapshot, getSnapshot);

  useEffect(() => {
    function onClick(event) {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      // Menus can unmount on click before the event reaches document.
      const path = event.composedPath();
      const anchor = path.find(node => node.matches?.("a[href]"));

      if (
        !anchor ||
        !path.some(node => node.matches?.(".sf-root")) ||
        anchor.hasAttribute("download") ||
        (anchor.target && anchor.target !== "_self") ||
        path.some(node => node.matches?.('[contenteditable="true"]'))
      ) {
        return;
      }

      const url = new URL(anchor.href, window.location.origin);

      if (
        url.origin !== window.location.origin ||
        url.hash ||
        !isCatalogPath(url.pathname)
      ) {
        return;
      }

      event.preventDefault();
      navigateStore(url.href);
    }

    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  const queryIndex = location.indexOf("?");

  return {
    pathname:
      (queryIndex < 0 ? location : location.slice(0, queryIndex)).replace(
        /\/+$/,
        "",
      ) || "/",
    search: queryIndex < 0 ? "" : location.slice(queryIndex),
  };
}
