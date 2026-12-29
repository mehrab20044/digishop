import { useRef } from "react";

// Rails keep native touch scrolling. Banners advance one item per gesture.
export function useSlideDrag(onSwipe) {
  const gesture = useRef(null);
  const dragged = useRef(false);

  function finish(event) {
    const state = gesture.current;
    if (!state || event.pointerId !== state.id) return;
    gesture.current = null;
    const node = event.currentTarget;
    node.classList.remove("is-dragging");
    if (!dragged.current || event.type !== "pointerup") return;
    const dx = event.clientX - state.x;
    if (onSwipe) {
      if (Math.abs(dx) >= 38) onSwipe(Math.sign(dx));
    } else {
      const step = node.children[1]?.offsetLeft - node.children[0]?.offsetLeft;
      if (!step) return;
      const distance = Math.abs(step);
      const pages = Math.round(Math.abs(node.scrollLeft) / distance);
      const from = Math.round(Math.abs(state.left) / distance);
      const target = pages === from && Math.abs(dx) >= 38 ? from + Math.sign(dx) : pages;
      node.scrollTo({ left: -Math.max(0, target) * distance });
    }
  }

  return {
    onDragStart: event => event.preventDefault(),
    onPointerDown(event) {
      if (!event.isPrimary || event.button !== 0) return;
      dragged.current = false;
      if ((!onSwipe && event.pointerType !== "mouse") || event.target.closest("button,video,input")) return;
      gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY, left: event.currentTarget.scrollLeft };
    },
    onPointerMove(event) {
      const state = gesture.current;
      if (state?.id !== event.pointerId) return;
      const dx = event.clientX - state.x;
      if (!dragged.current) {
        if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(event.clientY - state.y)) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        event.currentTarget.classList.add("is-dragging");
        dragged.current = true;
      }
      if (!onSwipe) event.currentTarget.scrollTo({ left: state.left - dx, behavior: "instant" });
    },
    onPointerUp: finish,
    onPointerCancel: finish,
    onLostPointerCapture(event) {
      // Touch starts with implicit capture on the child under the finger.
      if (event.target === event.currentTarget) finish(event);
    },
    onPointerLeave(event) {
      if (!dragged.current && event.pointerType === "mouse") gesture.current = null;
    },
    onClickCapture(event) {
      if (dragged.current && event.detail) {
        event.preventDefault();
        event.stopPropagation();
      }
    },
  };
}
