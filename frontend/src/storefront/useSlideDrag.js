import { useCallback, useEffect, useLayoutEffect, useRef } from "react";

// Project release velocity onto the actual RTL snap points, including a partial last page.
function settle(node, velocity, animation) {
  const offset = -node.scrollLeft;
  const end = node.scrollWidth - node.clientWidth;
  const travel = Math.min(node.clientWidth * .85, Math.abs(velocity) * 190);
  const projected = offset + Math.sign(velocity) * travel;
  const first = node.firstElementChild?.offsetLeft;
  let target = end;
  for (const card of node.children) {
    const point = Math.min(end, first - card.offsetLeft);
    if (Math.abs(projected - point) < Math.abs(projected - target)) target = point;
  }
  const distance = target - offset;
  const duration = Math.min(540, 130 + Math.abs(distance) * .65);
  const start = performance.now();
  function frame(now) {
    if (!node.classList.contains("is-coasting")) return;
    const t = Math.min(1, Math.max(0, (now - start) / duration));
    node.scrollTo({ left: -(offset + distance * (1 - (1 - t) ** 3)), behavior: "instant" });
    if (t < 1) animation.current = requestAnimationFrame(frame);
    else node.classList.remove("is-coasting");
  }
  if (node.closest('[data-motion="off"]') || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    node.scrollTo({ left: -target, behavior: "instant" });
    return;
  }
  node.classList.add("is-coasting");
  animation.current = requestAnimationFrame(frame);
}

export function useSlideDrag(onSwipe, enabled = true) {
  const swipe = useRef(onSwipe);
  useLayoutEffect(() => { swipe.current = onSwipe; }, [onSwipe]);

  // Capture only horizontal gestures on banners. Rails use native scrolling.
  const bannerRef = useCallback(node => {
    if (!node) return;
    let last = -Infinity, distance = 0, switched = false;
    function wheel(event) {
      const { deltaX, deltaY, timeStamp } = event;
      if (event.ctrlKey || Math.abs(deltaX) <= Math.abs(deltaY)) return;
      event.preventDefault();
      // Momentum events belong to the same swipe.
      if (timeStamp - last > 160) {
        distance = 0;
        switched = false;
      }
      last = timeStamp;
      if (switched) return;
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? node.clientWidth : 1;
      distance += deltaX * unit;
      if (Math.abs(distance) >= 38) {
        switched = true;
        swipe.current(-Math.sign(distance));
      }
    }
    node.addEventListener("wheel", wheel, { passive: false });
    return () => node.removeEventListener("wheel", wheel);
  }, []);
  const gesture = useRef(null);
  const dragged = useRef(false);
  const animation = useRef(null);
  useEffect(() => () => cancelAnimationFrame(animation.current), []);

  function stop(event) {
    cancelAnimationFrame(animation.current);
    event.currentTarget.classList.remove("is-coasting");
  }

  function finish(event) {
    const state = gesture.current;
    if (!state || event.pointerId !== state.id) return;
    gesture.current = null;
    const node = event.currentTarget;
    if (dragged.current && event.type === "pointerup") {
      const dx = event.clientX - state.x;
      const speed = state.velocity * Math.max(0, 1 - (event.timeStamp - state.time) / 100);
      if (onSwipe) {
        if (Math.abs(dx) >= 38 || Math.abs(speed) > .5) onSwipe(Math.sign(dx));
      } else {
        settle(node, speed, animation);
      }
    }
    node.classList.remove("is-dragging");
  }

  if (!enabled) return {};
  return {
    ...(onSwipe ? { ref: bannerRef } : { onWheel: stop }),
    onKeyDownCapture: stop,
    onDragStart: event => event.preventDefault(),
    onPointerDown(event) {
      if (!event.isPrimary || event.button !== 0) return;
      stop(event);
      dragged.current = false;
      if ((!onSwipe && event.pointerType !== "mouse") || event.target.closest("button,video,input")) return;
      gesture.current = {
        id: event.pointerId, x: event.clientX, y: event.clientY, left: event.currentTarget.scrollLeft,
        lastX: event.clientX, time: event.timeStamp, velocity: 0,
      };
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
      const elapsed = Math.max(1, event.timeStamp - state.time);
      const weight = 1 - Math.exp(-elapsed / 45);
      state.velocity += ((event.clientX - state.lastX) / elapsed - state.velocity) * weight;
      state.lastX = event.clientX;
      state.time = event.timeStamp;
      if (!onSwipe) event.currentTarget.scrollTo({ left: state.left - dx, behavior: "instant" });
    },
    onPointerUp: finish,
    onPointerCancel: finish,
    onLostPointerCapture(event) {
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
