/*
 * Swipe to dismiss: drag a toast (any `.toast[data-dismissible]`) or any
 * `[data-swipe-dismiss]` sideways and let go past a third of its width —
 * or flick it — and it flies off; then its own `[data-dismiss]` button is
 * clicked, so whatever dismissing does (dismiss.js removes it, an app
 * listens for the click) still happens; with no such button it is
 * removed. `data-swipe-dismiss="off"` opts a toast out.
 *
 * A mouse gets the same gesture: the drag starts after 4px of sideways
 * movement, so a click still clicks; past the threshold the element is
 * `is-swipe-armed` (CSS fades it) and moves with resistance. A drag that
 * is more vertical than sideways is left to the page (touch-action: pan-y
 * keeps scrolling). Buttons, links and fields inside never start a drag.
 * Under reduced motion it still works — without the fly-off.
 */
(() => {
  const SELECTOR =
    '.toast[data-dismissible]:not([data-swipe-dismiss="off"]), [data-swipe-dismiss]:not([data-swipe-dismiss="off"])';
  const SKIP = "a, button, input, select, textarea, label, [contenteditable], [role=button]";
  let drag = null;

  const set = (el, x, progress) => {
    el.style.setProperty("--swipe-x", `${x}px`);
    el.style.setProperty("--swipe-progress", String(progress));
  };
  const clear = (el) => {
    el.style.removeProperty("--swipe-x");
    el.style.removeProperty("--swipe-progress");
    el.classList.remove("is-swiping", "is-swipe-armed", "is-swipe-settling");
  };

  function dismiss(el) {
    el.dispatchEvent(new CustomEvent("swipe:dismiss", { bubbles: true }));
    const button = el.querySelector("[data-dismiss]");
    if (button) button.click();
    else el.remove();
  }

  document.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    const el = event.target.closest?.(SELECTOR);
    if (!el || event.target.closest(SKIP)) return;
    drag = { el, id: event.pointerId, x: event.clientX, y: event.clientY, t: performance.now(), moved: false };
  });

  document.addEventListener("pointermove", (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.moved) {
      if (Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) {
        drag = null; // a scroll, not a swipe
        return;
      }
      if (Math.abs(dx) < 4) return;
      drag.moved = true;
      drag.width = drag.el.offsetWidth || 1;
      drag.el.classList.add("is-swiping");
      try {
        drag.el.setPointerCapture(event.pointerId);
      } catch { /* a synthetic pointer */ }
    }
    const threshold = drag.width / 3;
    const over = Math.max(0, Math.abs(dx) - threshold);
    // Past the threshold it moves at a third of the pointer's pace.
    const x = Math.sign(dx) * (Math.min(Math.abs(dx), threshold) + over / 3);
    drag.el.classList.toggle("is-swipe-armed", Math.abs(dx) >= threshold);
    set(drag.el, x, Math.min(1, Math.abs(dx) / threshold));
    drag.last = { dx, t: performance.now() };
  });

  function end(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const { el, moved, width } = drag;
    const last = drag.last;
    const elapsed = last ? Math.max(1, last.t - drag.t) : 1;
    drag = null;
    if (!moved) return;
    // The click that ends a drag is not a click on the toast.
    const swallow = (e) => {
      if (el.contains(e.target)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    document.addEventListener("click", swallow, { capture: true, once: true });
    setTimeout(() => document.removeEventListener("click", swallow, true), 0);
    const dx = last?.dx ?? 0;
    const flick = Math.abs(dx) / elapsed > 0.6 && Math.abs(dx) > 24;
    el.classList.remove("is-swiping");
    if (el.classList.contains("is-swipe-armed") || flick) {
      if (globalThis.uiMotion?.reduced()) {
        clear(el);
        dismiss(el);
        return;
      }
      el.classList.add("is-swipe-settling");
      set(el, Math.sign(dx) * (width + 48), 1);
      let done = false;
      const go = () => {
        if (done) return;
        done = true;
        dismiss(el);
      };
      el.addEventListener("transitionend", go, { once: true });
      setTimeout(go, 400);
      return;
    }
    // Not far enough: it springs back.
    el.classList.add("is-swipe-settling");
    set(el, 0, 0);
    el.addEventListener("transitionend", () => clear(el), { once: true });
    setTimeout(() => clear(el), 400);
  }
  document.addEventListener("pointerup", end);
  document.addEventListener("pointercancel", end);
})();
