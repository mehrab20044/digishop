import { useEffect } from "react";

export function useUnsaved(dirty) {
  useEffect(() => {
    if (!dirty) return;
    const unload = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    const click = (e) => {
      if (
        e.target.closest?.("a[href]") &&
        !window.confirm("تغییرات ذخیره نشده‌اند. از این صفحه خارج می‌شوید؟")
      ) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    };
    const leave = (e) => {
      if (!window.confirm("تغییرات ذخیره نشده‌اند؛ خارج می‌شوید؟"))
        e.preventDefault();
    };
    window.addEventListener("catalog-before-leave", leave);
    window.addEventListener("beforeunload", unload);
    document.addEventListener("click", click, true);
    return () => {
      window.removeEventListener("catalog-before-leave", leave);
      window.removeEventListener("beforeunload", unload);
      document.removeEventListener("click", click, true);
    };
  }, [dirty]);
}
