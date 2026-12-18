/*
 * Swipe actions (`[data-swipe-actions]`, SwipeRow({ actions })): the row's
 * moving part `[data-swipe-open]` follows a sideways drag — a finger or a
 * mouse, after 4px so a click still clicks; a drag more vertical than
 * sideways is left to the page — and uncovers the action box on the side
 * it leaves, `[data-swipe-actions-side="start|end"]`. Past the box it
 * resists; with no box on that side it barely moves. Let go past a third
 * of the box (or flicked that way, uiSwipe.speed over the last 100ms) it
 * stays open on it (`data-swipe-opened` on the row), otherwise it springs
 * back. With `data-swipe-full` a drag past half the row arms the outermost
 * action (`is-swipe-full`, the button `data-swipe-outer`) and letting go
 * runs it.
 *
 * One row is open at a time. A tap outside, Escape (focus returns to the
 * row) or a click on one of its actions closes it; ←/→ on the focused row
 * open and close it; focus moving into an action opens its side, and
 * leaving the row closes it. A plain action button (`[data-swipe-act]`)
 * dispatches `swipe:action` (`detail: { action }`); a link or a submit does
 * what it does. Mirrored right to left. Under reduced motion it snaps.
 *
 * A swipe is never the only way in (WCAG 2.5.1): the row's ⋮
 * (`[data-swipe-toggle]`, visible on a touch screen) opens it — the end
 * side, else the start — and closes it again, its `aria-expanded` kept in
 * step; opened from the keyboard, focus moves to the first action.
 */
(() => {
  const ROW = "[data-swipe-actions]";
  const CARD = "[data-swipe-open]";
  const ACTION = ".swipe-row__action";
  const SKIP = "input, select, textarea, [contenteditable], button, [role=button]";
  const RESIST = 0.35;
  let drag = null;
  let open = null;

  const rtl = (el) => getComputedStyle(el).direction === "rtl";
  /** The side a card moved by x uncovers. */
  const sideOf = (row, x) => ((x > 0) !== rtl(row) ? "start" : "end");
  const boxOf = (row, side) => row.querySelector(`:scope > [data-swipe-actions-side="${side}"]`);
  const widthOf = (row, side) => boxOf(row, side)?.offsetWidth ?? 0;
  /** The action at the row's edge on that side. */
  const outerOf = (row, side) => {
    const items = [...(boxOf(row, side)?.querySelectorAll(ACTION) ?? [])];
    return side === "start" ? items[0] : items[items.length - 1];
  };
  const xOf = (row) => Number(row.dataset.swipeX || 0);
  const cardOf = (row) => row.querySelector(`:scope > ${CARD}`);

  function draw(row, x) {
    row.dataset.swipeX = String(x);
    cardOf(row)?.style.setProperty("--swipe-x", `${x}px`);
  }

  function arm(row, side, on, x) {
    row.classList.toggle("is-swipe-full", on);
    row.querySelectorAll("[data-swipe-outer]").forEach((el) => el.removeAttribute("data-swipe-outer"));
    if (!on) {
      row.style.removeProperty("--swipe-open");
      return;
    }
    outerOf(row, side)?.setAttribute("data-swipe-outer", "");
    row.style.setProperty("--swipe-open", `${Math.abs(x)}px`);
  }

  /** Move the card to `x` on the drawer curve: open on a side, or closed at 0. */
  function settle(row, x) {
    if (!row.isConnected) return;
    arm(row, null, false);
    row.classList.add("is-swipe-settling");
    draw(row, x);
    const card = cardOf(row);
    let done = false;
    const end = () => {
      if (done) return;
      done = true;
      row.classList.remove("is-swipe-settling");
    };
    card?.addEventListener("transitionend", end, { once: true });
    setTimeout(end, 500);
    row.querySelector(":scope > [data-swipe-open] [data-swipe-toggle]")?.setAttribute(
      "aria-expanded",
      x ? "true" : "false",
    );
    if (x) {
      row.setAttribute("data-swipe-opened", sideOf(row, x));
      if (open && open !== row) close(open);
      open = row;
    } else {
      row.removeAttribute("data-swipe-opened");
      if (open === row) open = null;
    }
  }
  const close = (row) => settle(row, 0);
  /** Open on a side: the card moves away from it by the box's width. */
  function openSide(row, side) {
    const width = widthOf(row, side);
    if (!width) return;
    const sign = (side === "start") !== rtl(row) ? 1 : -1;
    settle(row, sign * width);
  }

  function run(row, action) {
    close(row);
    action?.click();
  }

  // A link in the row would start the browser's own drag and cancel ours.
  document.addEventListener("dragstart", (event) => {
    if (event.target.closest?.(`${ROW} ${CARD}`)) event.preventDefault();
  });

  document.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || !event.isPrimary) return;
    const card = event.target.closest?.(CARD);
    const row = card?.closest(ROW);
    if (!row || cardOf(row) !== card || event.target.closest(SKIP)) return;
    drag = {
      row,
      card,
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      base: xOf(row),
      moved: false,
      samples: [],
    };
  });

  document.addEventListener("pointermove", (event) => {
    const d = drag;
    if (!d || event.pointerId !== d.id) return;
    const dx = event.clientX - d.x;
    const dy = event.clientY - d.y;
    if (!d.moved) {
      if (Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) {
        drag = null; // a scroll, not a swipe
        return;
      }
      if (Math.abs(dx) < 4) return;
      d.moved = true;
      d.rowWidth = d.row.offsetWidth || 1;
      d.full = d.row.hasAttribute("data-swipe-full");
      d.row.classList.remove("is-swipe-settling");
      d.row.classList.add("is-swipe-dragging");
      if (open && open !== d.row) close(open);
      try {
        d.card.setPointerCapture(event.pointerId);
      } catch { /* a synthetic pointer */ }
    }
    let x = d.base + dx;
    const side = sideOf(d.row, x);
    const limit = widthOf(d.row, side);
    const outer = d.full && outerOf(d.row, side);
    if (!limit) x *= 0.15; // nothing on that side
    else if (Math.abs(x) > limit) {
      // Past the buttons it resists — less while a long swipe can still run the outer one.
      x = Math.sign(x) * (limit + (Math.abs(x) - limit) * (outer ? 0.75 : RESIST));
    }
    const full = !!outer && Math.abs(x) > d.rowWidth * 0.5;
    arm(d.row, side, full, x);
    draw(d.row, x);
    d.last = x;
    globalThis.uiSwipe?.track(d.samples, x);
  });

  function end(event) {
    const d = drag;
    if (!d || event.pointerId !== d.id) return;
    drag = null;
    d.row.classList.remove("is-swipe-dragging");
    if (!d.moved) return;
    // The click that ends a drag is not a click on the row.
    const swallow = (e) => {
      if (d.row.contains(e.target)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    document.addEventListener("click", swallow, { capture: true, once: true });
    setTimeout(() => document.removeEventListener("click", swallow, true), 0);
    const x = d.last ?? 0;
    if (event.type === "pointercancel") return close(d.row);
    if (d.row.classList.contains("is-swipe-full")) {
      const outer = d.row.querySelector("[data-swipe-outer]");
      // After the click this release makes, which the swallow above eats.
      setTimeout(() => run(d.row, outer), 0);
      return;
    }
    const side = sideOf(d.row, x);
    const width = widthOf(d.row, side);
    const v = globalThis.uiSwipe?.speed(d.samples) ?? 0;
    const flick = Math.abs(v) > (globalThis.uiSwipe?.FLICK ?? 0.11);
    // A flick decides by its direction; otherwise a third of the buttons is enough.
    const toward = flick && Math.sign(v) === Math.sign(x);
    const back = flick && Math.sign(v) === -Math.sign(x);
    if (width && x && !back && (toward || Math.abs(x) > width / 3)) openSide(d.row, side);
    else close(d.row);
  }
  document.addEventListener("pointerup", end);
  document.addEventListener("pointercancel", end);

  document.addEventListener("click", (event) => {
    const toggle = event.target.closest?.("[data-swipe-toggle]");
    const owner = toggle?.closest(ROW);
    if (owner) {
      if (xOf(owner)) close(owner);
      else {
        const side = boxOf(owner, "end") ? "end" : "start";
        openSide(owner, side);
        if (event.detail === 0) boxOf(owner, side)?.querySelector(ACTION)?.focus({ preventScroll: true });
      }
      return;
    }
    const action = event.target.closest?.(ACTION);
    const row = action?.closest(ROW);
    if (row) {
      if (action.hasAttribute("data-swipe-act")) {
        action.dispatchEvent(new CustomEvent("swipe:action", { bubbles: true, detail: { action } }));
      }
      if (open === row) close(row);
      return;
    }
    if (open && !open.contains(event.target)) close(open);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && open) {
      const row = open;
      const inside = row.contains(document.activeElement);
      close(row);
      if (inside) cardOf(row)?.focus({ preventScroll: true });
      return;
    }
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const card = event.target.closest?.(CARD);
    const row = card?.closest(ROW);
    if (!row || event.target !== card) return;
    const dir = event.key === "ArrowRight" ? 1 : -1;
    const x = xOf(row);
    event.preventDefault();
    if (x && Math.sign(x) !== dir) close(row);
    else if (!x) openSide(row, sideOf(row, dir));
  });

  // Tab into an action uncovers its side; leaving the row covers it again.
  document.addEventListener("focusin", (event) => {
    const box = event.target.closest?.("[data-swipe-actions-side]");
    const row = box?.closest(ROW);
    if (!row) return;
    const side = box.getAttribute("data-swipe-actions-side");
    if (row.getAttribute("data-swipe-opened") !== side) openSide(row, side);
  });
  document.addEventListener("focusout", (event) => {
    const row = event.target.closest?.(ROW);
    if (!row || row !== open || row.contains(event.relatedTarget)) return;
    // Focus going nowhere (a press on the page) is the outside click's to judge.
    if (event.relatedTarget) close(row);
  });
})();
