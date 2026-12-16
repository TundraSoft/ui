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
 * `is-swipe-armed` (CSS fades it) and moves with resistance. A flick
 * counts by speed, not distance: faster than 0.11px/ms over the last
 * 100ms of movement (`uiSwipe.flick`) dismisses it however short it was,
 * and a slow start does not count against it. A drag that
 * is more vertical than sideways is left to the page (touch-action: pan-y
 * keeps scrolling). Buttons, links and fields inside never start a drag.
 * Under reduced motion it still works — without the fly-off.
 */
(() => {
  const SELECTOR =
    '.toast[data-dismissible]:not([data-swipe-dismiss="off"]), [data-swipe-dismiss]:not([data-swipe-dismiss="off"])';
  const SKIP = "a, button, input, select, textarea, label, [contenteditable], [role=button]";
  let drag = null;

  // Speed of the last stretch of a gesture, in px/ms along one axis. The
  // whole drag's average would punish a hesitant start; a quick flick at
  // the end of it is what people mean.
  const FLICK = 0.11;
  const WINDOW = 100;
  function speed(samples) {
    const last = samples[samples.length - 1];
    if (!last) return 0;
    let first = last;
    for (let i = samples.length - 1; i >= 0 && last.t - samples[i].t <= WINDOW; i--) first = samples[i];
    // A pointer that stopped before letting go is not flicking.
    if (performance.now() - last.t > WINDOW) return 0;
    return (last.v - first.v) / Math.max(1, last.t - first.t);
  }
  function track(samples, v) {
    const t = performance.now();
    samples.push({ v, t });
    while (samples.length > 2 && t - samples[0].t > WINDOW * 2) samples.shift();
  }
  // Shared with sheet.js's drag-down.
  globalThis.uiSwipe = { FLICK, speed, track };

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
    drag = { el, id: event.pointerId, x: event.clientX, y: event.clientY, moved: false, samples: [] };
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
    drag.last = { dx };
    track(drag.samples, dx);
  });

  function end(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const { el, moved, width, samples } = drag;
    const last = drag.last;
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
    const v = speed(samples);
    // In the direction it was dragged, and far enough not to be a wobble.
    const flick = Math.abs(v) > FLICK && Math.sign(v) === Math.sign(dx) && Math.abs(dx) > 16;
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
