import { useLayoutEffect, useRef } from "react";

const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

function rowHeight(list) {
  return list.firstElementChild.getBoundingClientRect().height;
}

function settle(list, index) {
  list.scrollTo({
    top: index * rowHeight(list),
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
  });
}

// Touch and trackpad gestures use the browser's inertia and scroll snapping.
// The input in the selection band remains available for direct entry.
export default function TermWheel({ min, max, value, onChange, children }) {
  const wheel = useRef(null);
  const drag = useRef(null);

  useLayoutEffect(() => {
    const list = wheel.current;
    const pitch = rowHeight(list);
    // Let an active gesture keep its fractional position as the quote updates.
    if (Math.round(list.scrollTop / pitch) !== value - min) {
      list.scrollTop = (value - min) * pitch;
      list.style.setProperty("--position", value);
    }
  }, [value, min, max]);

  function scroll(event) {
    const list = event.currentTarget;
    const position = min + list.scrollTop / rowHeight(list);
    list.style.setProperty("--position", position);
    const selected = clamp(Math.round(position), min, max);
    if (selected !== value) onChange(selected);
  }

  function pick(event) {
    const list = event.currentTarget;
    if (drag.current?.moved) return;
    const { top, height } = list.getBoundingClientRect();
    const offset = Math.round((event.clientY - top - height / 2) / rowHeight(list));
    if (!offset) {
      list.parentElement.querySelector("input").focus({ preventScroll: true });
    } else {
      settle(list, clamp(value + offset, min, max) - min);
    }
  }

  function startDrag(event) {
    drag.current = null;
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    event.preventDefault();
    const list = event.currentTarget;
    list.setPointerCapture(event.pointerId);
    drag.current = { y: event.clientY, top: list.scrollTop, moved: false };
  }

  function moveDrag(event) {
    const start = drag.current;
    const list = event.currentTarget;
    if (!start || !list.hasPointerCapture(event.pointerId)) return;
    const dy = start.y - event.clientY;
    if (!start.moved && Math.abs(dy) < 3) return;
    start.moved = true;
    list.dataset.dragging = "true";
    list.scrollTop = start.top + dy;
  }

  function endDrag(event) {
    if (!drag.current?.moved) return;
    const list = event.currentTarget;
    const index = Math.round(list.scrollTop / rowHeight(list));
    delete list.dataset.dragging;
    settle(list, index);
  }

  return (
    <div className="term-wheel" style={{ "--initial-term": value }}>
      {children}
      <div
        ref={wheel} className="term-reel" tabIndex={-1}
        onScroll={scroll} onClick={pick}
        onPointerDown={startDrag} onPointerMove={moveDrag} onLostPointerCapture={endDrag}
      >
        {Array.from({ length: max - min + 1 }, (_, index) => (
          <div key={index} aria-hidden="true" style={{ "--month": min + index }}>
            <span>{min + index}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
