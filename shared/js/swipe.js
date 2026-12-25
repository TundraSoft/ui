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
 * 100ms of movement (`uiSwipe.FLICK`) dismisses it however short it was,
 * and a slow start does not count against it. A drag that
 * is more vertical than sideways is left to the page (touch-action: pan-y
 * keeps scrolling). Buttons, links and fields inside never start a drag.
 * Under reduced motion it still works — without the fly-off.
 *
 * Rows (`[data-swipe-dismiss="row"]` inside a `[data-swipe-row]`, what
 * SwipeRow and ListGroup({ dismissible }) render): links inside may start
 * the drag too. While it moves the row gets `--swipe-progress`,
 * `data-swipe-side` (start | end: the side being uncovered) and, past the
 * threshold, `is-swipe-armed` — the layer behind fills in and turns the
 * danger colour, its `[data-swipe-hint]` reading `data-label-release`
 * instead of `data-label-dismiss`. Its `[data-swipe-close]` button and
 * Delete / Backspace on the focused row dismiss it the same way. A
 * dismissed row flies off and folds away (uiMotion.fold); a × that is a
 * submit button then submits its form (the server's reply replaces the
 * hidden row), otherwise the row is removed. Focus inside it moves to the
 * next row (or the previous one).
 *
 * @event swipe:dismiss: on an element that was swiped away, before its dismiss
 *   button is clicked
 */
(() => {
  const SELECTOR =
    '.toast[data-dismissible]:not([data-swipe-dismiss="off"]), [data-swipe-dismiss]:not([data-swipe-dismiss="off"])';
  const SKIP = "a, button, input, select, textarea, label, [contenteditable], [role=button]";
  // In a row, the row's own link may start the drag (it is most of the row).
  const SKIP_ROW = "input, select, textarea, [contenteditable], [data-swipe-close], [role=button]";
  const ROW = '[data-swipe-dismiss="row"]';
  let drag = null;
  const passing = new WeakSet();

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
  // The click that ends a drag is not a click on `el`: the next click
  // inside it, in this task, is cancelled.
  function swallow(el) {
    const eat = (e) => {
      if (el.contains(e.target)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    document.addEventListener("click", eat, { capture: true, once: true });
    setTimeout(() => document.removeEventListener("click", eat, true), 0);
  }
  // Shared with sheet.js's drag-down, swipe-actions.js and card-stack.js.
  globalThis.uiSwipe = { FLICK, speed, track, swallow };

  const rowOf = (el) => (el.matches(ROW) ? el.closest("[data-swipe-row]") : null);

  /** The row's hint reads "Release to dismiss" while armed. */
  function arm(el, on) {
    el.classList.toggle("is-swipe-armed", on);
    const row = rowOf(el);
    if (!row || row.classList.contains("is-swipe-armed") === on) return;
    row.classList.toggle("is-swipe-armed", on);
    const hint = row.querySelector("[data-swipe-hint]");
    const words = el.getAttribute(on ? "data-label-release" : "data-label-dismiss");
    if (hint) hint.textContent = words ?? (on ? "Release to dismiss" : "Dismiss");
  }

  const set = (el, x, progress) => {
    el.style.setProperty("--swipe-x", `${x}px`);
    el.style.setProperty("--swipe-progress", String(progress));
    const row = rowOf(el);
    if (!row) return;
    row.style.setProperty("--swipe-progress", String(progress));
    if (x) {
      // The side the row moved away from is the one uncovered.
      const rtl = getComputedStyle(row).direction === "rtl";
      row.setAttribute("data-swipe-side", (x > 0) !== rtl ? "start" : "end");
    }
  };
  const clear = (el) => {
    el.style.removeProperty("--swipe-x");
    el.style.removeProperty("--swipe-progress");
    el.classList.remove("is-swiping", "is-swipe-settling");
    arm(el, false);
    const row = rowOf(el);
    if (row) {
      row.style.removeProperty("--swipe-progress");
      row.removeAttribute("data-swipe-side");
    }
  };

  function dismiss(el) {
    el.dispatchEvent(new CustomEvent("swipe:dismiss", { bubbles: true }));
    if (el.matches(ROW)) {
      settleRow(el);
      return;
    }
    const button = el.querySelector("[data-dismiss]");
    if (button) button.click();
    else el.remove();
  }

  /** What takes focus after a row leaves: the next row's, else the previous one's. */
  function focusTarget(row) {
    const pick = (r) => {
      const card = r?.querySelector(ROW);
      if (!card) return null;
      return card.hasAttribute("tabindex") ? card : card.querySelector("a[href], button:not([data-swipe-close])");
    };
    for (const step of ["nextElementSibling", "previousElementSibling"]) {
      for (let r = row[step]; r; r = r[step]) {
        if (r.matches("[data-swipe-row]:not([hidden])")) return pick(r);
      }
    }
    return null;
  }

  /** The row has flown off: fold it away, then post (or drop) it. */
  function settleRow(card) {
    const row = rowOf(card);
    if (!row) return;
    const hadFocus = row.contains(document.activeElement);
    const close = card.querySelector("[data-swipe-close]");
    const form = close?.type === "submit" ? close.form : null;
    globalThis.uiMotion.fold(row, () => {
      const next = hadFocus ? focusTarget(row) : null;
      row.hidden = true;
      next?.focus({ preventScroll: true });
      if (form) {
        passing.add(close);
        try {
          form.requestSubmit(close);
        } finally {
          passing.delete(close);
        }
      } else row.remove();
    });
  }

  /** Fly a row off towards `dir` (+1 right, -1 left), then dismiss it. */
  function flyOff(el, dir) {
    if (el.dataset.swipeGone !== undefined) return;
    el.dataset.swipeGone = "";
    if (globalThis.uiMotion.reduced()) {
      clear(el);
      dismiss(el);
      return;
    }
    const width = el.offsetWidth || 1;
    el.classList.add("is-swipe-settling");
    arm(el, true);
    set(el, dir * (width + 48), 1);
    let done = false;
    const go = () => {
      if (done) return;
      done = true;
      dismiss(el);
    };
    el.addEventListener("transitionend", go, { once: true });
    setTimeout(go, 400);
  }

  // A link in a row would start the browser's own drag and cancel ours.
  document.addEventListener("dragstart", (event) => {
    if (event.target.closest?.(ROW)) event.preventDefault();
  });

  // The × of a row, and Delete / Backspace on it: the same fly-off.
  const away = (el) => (getComputedStyle(el).direction === "rtl" ? -1 : 1);
  document.addEventListener("click", (event) => {
    const close = event.target.closest?.("[data-swipe-close]");
    if (!close || passing.has(close)) return;
    const card = close.closest(ROW);
    if (!card) return;
    event.preventDefault();
    flyOff(card, away(card));
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Delete" && event.key !== "Backspace") return;
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    const card = event.target.closest?.(ROW);
    if (!card || event.target.closest("input, select, textarea, [contenteditable]")) return;
    event.preventDefault();
    flyOff(card, away(card));
  });

  document.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    const el = event.target.closest?.(SELECTOR);
    if (!el || event.target.closest(el.matches(ROW) ? SKIP_ROW : SKIP)) return;
    if (el.dataset.swipeGone !== undefined) return;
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
    const far = Math.abs(dx);
    // Past the threshold it moves at a third of the pointer's pace.
    const x = Math.sign(dx) * (Math.min(far, threshold) + Math.max(0, far - threshold) / 3);
    arm(drag.el, far >= threshold);
    set(drag.el, x, Math.min(1, far / threshold));
    drag.dx = dx;
    track(drag.samples, dx);
  });

  function end(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const { el, moved, samples, dx = 0 } = drag;
    drag = null;
    if (!moved) return;
    swallow(el); // the click that ends a drag is not a click on the toast
    const v = speed(samples);
    // In the direction it was dragged, and far enough not to be a wobble.
    const flick = Math.abs(v) > FLICK && Math.sign(v) === Math.sign(dx) && Math.abs(dx) > 16;
    el.classList.remove("is-swiping");
    if (el.classList.contains("is-swipe-armed") || flick) {
      flyOff(el, Math.sign(dx) || 1);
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
