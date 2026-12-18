/*
 * Kanban: move cards between and within columns. A board `[data-kanban]`,
 * its columns `[data-kanban-column]`, each with one list
 * `[data-kanban-list]` of cards `[data-kanban-card]` (KanbanColumn and
 * KanbanCard render them; a column swapped in alone is picked up too).
 *
 * Pointer: pointer events, not HTML5 drag and drop (which has no touch).
 * A press becomes a drag after 5px, so a click still clicks; a finger has
 * to rest on the card for a moment first, so a swipe still scrolls the
 * page and the board (a handle would be a small target on a phone card).
 * The card turns `position: fixed` where it was — it stays in its list,
 * so it keeps the pointer capture, and a fixed box escapes the list's
 * scroll clip — and follows the pointer through --kanban-x / --kanban-y
 * (CSSOM), tilting a little with its horizontal speed (eased back when it
 * slows; none under reduced motion). A placeholder `<li>` shows where it
 * will land, the other cards slide out of its way (FLIP), the column
 * under the pointer is marked `data-kanban-target`, the column's list,
 * the board and the page scroll when the pointer nears their edge, and on
 * release the card settles from where it was let go into the gap.
 *
 * Keyboard: on a focused card Space or Enter lifts it, ←/→ move it to the
 * next column (mirrored right to left), ↑/↓ within its column, Space or
 * Enter drops it, Escape or focus leaving puts it back. Nothing slides
 * for a key. Each step is written to a polite live region from the
 * board's `data-label-lifted|moved|dropped|cancelled` ({card}, {column},
 * {position}, {total}); the card is described by the board's
 * `[data-kanban-help]`.
 *
 * A move that changed something: column counts follow (`data-kanban-count`,
 * `data-over` past `data-kanban-limit`, words from `data-label-count` /
 * `data-label-count-limit`), then a cancelable `kanban:move` on the card
 * (`detail: { card, from, to, index, fromIndex }`) — refused, the card goes
 * back. Otherwise, when the board has a `[data-kanban-form]` (an action),
 * its `card` / `from` / `column` / `index` fields are filled and the form
 * is submitted with `requestSubmit()`: with rAPId's runtime a swap, without
 * it a plain post. The card's id is remembered and focused again after the
 * swap. The English here is only for hand-written markup that left the
 * labels out.
 */
(() => {
  const BOARD = "[data-kanban]";
  const COLUMN = "[data-kanban-column]";
  const LIST = "[data-kanban-list]";
  const CARD = "[data-kanban-card]";
  const EMPTY = "[data-kanban-empty]";
  // A press on one of these inside a card is theirs, not a drag (a title link still drags).
  const CONTROLS = "button, input, select, textarea, label, summary, details, [contenteditable], [data-kanban-ignore]";
  const THRESHOLD = 5; // px a press travels before it is a drag
  const HOLD = 300; // ms a finger rests on a card before it lifts
  const EDGE = 48; // px from a scroll box's edge where it starts to scroll
  const SPEED = 16; // px per frame at the edge itself
  const MAX_TILT = 5; // degrees
  const TILT_GAIN = 6; // degrees per px/ms of horizontal speed

  let press = null;
  let drag = null;
  let lift = null;
  /** The card a post is about to swap: focused again once the swap lands. */
  let refocus = null;
  const running = new WeakMap();

  const reduced = () =>
    globalThis.uiMotion?.reduced?.() ??
      (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const boardOf = (el) => el?.closest?.(BOARD) ?? null;
  const columnOf = (el) => el?.closest?.(COLUMN) ?? null;
  const columnsOf = (board) => Array.from(board.querySelectorAll(COLUMN)).filter((c) => boardOf(c) === board);
  const listOf = (column) => column.querySelector(LIST);
  const cardsIn = (list, skip) => Array.from(list.children).filter((el) => el.matches(CARD) && el !== skip);
  const movable = (card) => !!card && !card.hasAttribute("data-kanban-locked") && !!boardOf(card);
  const titleOf = (card) =>
    card.getAttribute("data-kanban-title") || card.textContent.trim().replace(/\s+/g, " ").slice(0, 80);
  const columnTitle = (column) =>
    column.getAttribute("data-kanban-column-title") ||
    column.querySelector(".kanban__title")?.textContent.trim() || "";

  /* --------------------------------------------- words and live region */
  const LABELS = {
    lifted: ["data-label-lifted", "{card} lifted. {column}, position {position} of {total}."],
    moved: ["data-label-moved", "Moved {card} to {column}, position {position} of {total}."],
    dropped: ["data-label-dropped", "{card} dropped in {column}, position {position} of {total}."],
    cancelled: ["data-label-cancelled", "Move cancelled. {card} is back in {column}, position {position} of {total}."],
    count: ["data-label-count", "Cards: {count}"],
    countLimit: ["data-label-count-limit", "Cards: {count} of {limit}"],
  };
  const wording = (board, key) => board.getAttribute(LABELS[key][0]) || LABELS[key][1];
  const fill = (template, values) => template.replace(/\{(\w+)\}/g, (whole, name) => values[name] ?? whole);

  // In the dialog when the board is in one: everything outside a modal is inert.
  function status(board) {
    const host = board.closest("dialog") ?? document.body;
    let holder = Array.from(host.children).find((el) => el.hasAttribute("data-kanban-live"));
    if (!holder) {
      holder = document.createElement("div");
      holder.className = "sr-only";
      holder.setAttribute("data-kanban-live", "");
      holder.setAttribute("role", "status");
      holder.setAttribute("aria-live", "polite");
      host.append(holder);
    }
    return holder;
  }

  function announce(board, key, card) {
    const list = card.parentElement;
    const column = columnOf(card);
    if (!list || !column) return;
    const cards = cardsIn(list);
    status(board).textContent = fill(wording(board, key), {
      card: titleOf(card),
      column: columnTitle(column),
      position: String(cards.indexOf(card) + 1),
      total: String(cards.length),
    });
  }

  /* ------------------------------------------------------------- setup */
  function setupCard(card) {
    const board = boardOf(card);
    if (!board) return;
    if (card.hasAttribute("data-kanban-locked")) return;
    if (!card.hasAttribute("tabindex")) card.setAttribute("tabindex", "0");
    const help = Array.from(board.querySelectorAll("[data-kanban-help]")).find((h) => boardOf(h) === board);
    if (help?.id) {
      const ids = (card.getAttribute("aria-describedby") || "").split(/\s+/).filter(Boolean);
      if (!ids.includes(help.id)) card.setAttribute("aria-describedby", [...ids, help.id].join(" "));
    }
  }

  /* ----------------------------------------------------- counts, empty */
  function setCount(column, delta) {
    const el = column.querySelector("[data-kanban-count]");
    if (!el) return;
    const board = boardOf(column);
    const count = Math.max(0, (Number(el.getAttribute("data-kanban-count")) || 0) + delta);
    const raw = el.getAttribute("data-kanban-limit");
    const limit = raw === null ? null : Number(raw);
    el.setAttribute("data-kanban-count", String(count));
    const text = el.querySelector("[data-kanban-count-text]");
    if (text) text.textContent = limit === null ? String(count) : `${count} / ${limit}`;
    const spoken = el.querySelector("[data-kanban-count-spoken]");
    if (spoken && board) {
      spoken.textContent = fill(wording(board, limit === null ? "count" : "countLimit"), {
        count: String(count),
        limit: String(limit ?? ""),
      });
    }
    column.toggleAttribute("data-over", limit !== null && count > limit);
  }

  function syncEmpty(list) {
    const empty = Array.from(list.children).find((el) => el.matches(EMPTY));
    if (!empty) return;
    const filled = Array.from(list.children).some(
      (el) =>
        (el.matches(CARD) && !el.hasAttribute("data-kanban-dragging")) || el.hasAttribute("data-kanban-placeholder"),
    );
    empty.hidden = filled;
  }

  /** Puts `card` at `index` among the other cards of `list` (before the empty note when last). */
  function placeAt(list, card, index) {
    const others = cardsIn(list, card);
    const ref = others[index] ?? Array.from(list.children).find((el) => el.matches(EMPTY)) ?? null;
    if (ref !== card && card.nextElementSibling !== ref || card.parentElement !== list) list.insertBefore(card, ref);
  }

  /* -------------------------------------------------- committing a move */
  /**
   * The card now sits where it was dropped. Returns "same" when nothing
   * changed, "refused" when a `kanban:move` listener put it back, "moved".
   */
  function commit(board, card, origin) {
    const column = columnOf(card);
    const list = card.parentElement;
    const index = cardsIn(list).indexOf(card);
    if (column === origin.column && index === origin.index) return "same";
    const detail = {
      card: card.getAttribute("data-kanban-card"),
      from: origin.column.getAttribute("data-kanban-column"),
      to: column.getAttribute("data-kanban-column"),
      index,
      fromIndex: origin.index,
    };
    const allowed = card.dispatchEvent(new CustomEvent("kanban:move", { bubbles: true, cancelable: true, detail }));
    if (!allowed) {
      const focused = document.activeElement === card;
      placeAt(origin.list, card, origin.index);
      syncEmpty(list);
      syncEmpty(origin.list);
      if (focused) card.focus({ preventScroll: true });
      return "refused";
    }
    if (column !== origin.column) {
      setCount(origin.column, -1);
      setCount(column, 1);
    }
    syncEmpty(list);
    syncEmpty(origin.list);
    post(board, card, detail);
    return "moved";
  }

  function post(board, card, detail) {
    const form = Array.from(board.querySelectorAll("[data-kanban-form]")).find((f) => boardOf(f) === board);
    if (!form) return;
    const set = (name, value) => {
      const field = form.querySelector(`[data-kanban-field="${name}"]`);
      if (field) field.value = value;
    };
    set("card", detail.card);
    set("from", detail.from);
    set("column", detail.to);
    set("index", String(detail.index));
    refocus = document.activeElement === card && card.id ? card.id : null;
    if (typeof form.requestSubmit === "function") form.requestSubmit();
    else form.submit();
  }

  /* -------------------------------------------------------------- FLIP */
  function timing(board) {
    const style = getComputedStyle(board);
    const raw = style.getPropertyValue("--kanban-settle-duration").trim();
    const ms = raw.endsWith("ms") ? parseFloat(raw) : parseFloat(raw) * 1000;
    return {
      duration: Number.isFinite(ms) ? ms : 200,
      easing: style.getPropertyValue("--kanban-settle-ease").trim() || "ease-out",
    };
  }

  function animate(el, frames, board) {
    const { duration, easing } = timing(board);
    let animation;
    try {
      animation = el.animate(frames, { duration, easing });
    } catch {
      animation = el.animate(frames, { duration }); // a theme's easing the engine cannot parse
    }
    running.set(el, animation);
    const done = () => {
      if (running.get(el) === animation) running.delete(el);
      el.removeAttribute("data-kanban-settling");
    };
    animation.addEventListener("finish", done);
    animation.addEventListener("cancel", done);
    return animation;
  }

  const stop = (el) => {
    running.get(el)?.cancel();
    running.delete(el);
  };
  const canAnimate = () => !reduced() && typeof Element.prototype.animate === "function";

  /** The cards slide from where they are drawn to where `mutate` puts them. */
  function flip(lists, board, skip, mutate) {
    const els = lists.flatMap((list) => cardsIn(list, skip));
    const play = canAnimate();
    const first = play ? els.map((el) => el.getBoundingClientRect()) : [];
    els.forEach(stop);
    mutate();
    if (!play) return;
    els.forEach((el, i) => {
      const last = el.getBoundingClientRect();
      const dx = first[i].left - last.left;
      const dy = first[i].top - last.top;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
      animate(el, [{ translate: `${dx}px ${dy}px` }, { translate: "0px 0px" }], board);
    });
  }

  /** A card's box as layout places it, in viewport coordinates — no running slide in it. */
  function layoutBox(el) {
    const list = el.parentElement;
    const r = list.getBoundingClientRect();
    const top = r.top + list.clientTop - list.scrollTop + el.offsetTop;
    const left = r.left + list.clientLeft - list.scrollLeft + el.offsetLeft;
    return { top, left, height: el.offsetHeight, width: el.offsetWidth };
  }

  /** Where `left: 0; top: 0` puts a fixed box beside `el` (a transformed ancestor moves it off the viewport). */
  function frameOrigin(el) {
    const probe = document.createElement("li");
    probe.setAttribute("aria-hidden", "true");
    for (const [k, v] of [["position", "fixed"], ["left", "0"], ["top", "0"], ["width", "0"], ["height", "0"]]) {
      probe.style.setProperty(k, v);
    }
    probe.style.setProperty("visibility", "hidden");
    el.parentElement.insertBefore(probe, el);
    const r = probe.getBoundingClientRect();
    probe.remove();
    return { x: r.left, y: r.top };
  }

  /* ----------------------------------------------------------- pointer */
  const blockScroll = (event) => {
    if (drag) event.preventDefault();
  };

  function listen(on) {
    const act = on ? "addEventListener" : "removeEventListener";
    document[act]("pointermove", onMove, true);
    document[act]("pointerup", onUp, true);
    document[act]("pointercancel", onCancel, true);
    if (!on) document.removeEventListener("touchmove", blockScroll);
  }

  function abortPress() {
    if (!press) return;
    clearTimeout(press.timer);
    press = null;
    if (!drag) listen(false);
  }

  function start(p) {
    clearTimeout(p.timer);
    press = null;
    endLift(false);
    const { card, board } = p;
    const list = card.parentElement;
    const column = columnOf(card);
    if (!list || !column) return;
    const rect = card.getBoundingClientRect();
    stop(card);
    const ph = document.createElement("li");
    ph.className = "kanban__placeholder";
    ph.setAttribute("aria-hidden", "true");
    ph.setAttribute("data-kanban-placeholder", "");
    ph.style.setProperty("--kanban-placeholder-height", `${rect.height}px`);
    card.after(ph);
    const track = board.querySelector("[data-kanban-columns]");
    drag = {
      id: p.id,
      card,
      board,
      ph,
      track,
      origin: { list, column, index: cardsIn(list).indexOf(card) },
      focused: document.activeElement === card,
      gx: p.x - rect.left,
      gy: p.y - rect.top,
      w: rect.width,
      h: rect.height,
      px: p.x,
      py: p.y,
      ox: 0,
      oy: 0,
      x: 0,
      y: 0,
      tilt: 0,
      samples: [],
      target: null,
      frame: 0,
    };
    try {
      card.setPointerCapture(p.id);
    } catch {
      // The pointer is already gone: the next event ends the drag.
    }
    document.documentElement.classList.add("is-kanban-dragging");
    getSelection()?.removeAllRanges();
    card.style.setProperty("--kanban-w", `${rect.width}px`);
    const origin = frameOrigin(card);
    drag.ox = origin.x;
    drag.oy = origin.y;
    card.setAttribute("data-kanban-dragging", "");
    board.setAttribute("data-kanban-active", "");
    globalThis.uiSwipe?.track(drag.samples, p.x);
    follow();
    drag.frame = requestAnimationFrame(tick);
  }

  /** The column the pointer is over, or the nearest one the board shows. */
  function columnAt(d) {
    const clip = d.track?.getBoundingClientRect();
    let best = null;
    let nearest = Infinity;
    for (const column of columnsOf(d.board)) {
      const r = column.getBoundingClientRect();
      const left = Math.max(r.left, clip?.left ?? -Infinity);
      const right = Math.min(r.right, clip?.right ?? Infinity);
      if (right <= left) continue; // scrolled out of the board's view
      const gap = d.px < left ? left - d.px : d.px > right ? d.px - right : 0;
      if (gap < nearest) {
        nearest = gap;
        best = column;
      }
    }
    return best;
  }

  function draw(d) {
    d.x = d.px - d.gx - d.ox;
    d.y = d.py - d.gy - d.oy;
    d.card.style.setProperty("--kanban-x", `${d.x}px`);
    d.card.style.setProperty("--kanban-y", `${d.y}px`);
  }

  /** Draws the card under the pointer and moves the placeholder to where it would land. */
  function follow() {
    const d = drag;
    if (!d) return;
    if (!d.card.isConnected || !d.ph.isConnected) return finish(false);
    draw(d);
    const column = columnAt(d);
    if (column !== d.target) {
      d.target?.removeAttribute("data-kanban-target");
      column?.setAttribute("data-kanban-target", "");
      d.target = column;
    }
    const list = column && listOf(column);
    if (!list) return;
    const centre = d.py - d.gy + d.h / 2;
    const others = cardsIn(list, d.card);
    const before = others.find((el) => {
      const box = layoutBox(el);
      return centre < box.top + box.height / 2;
    }) ?? null;
    // Already there?
    if (d.ph.parentElement === list) {
      let next = d.ph.nextElementSibling;
      while (next && (next === d.card || !next.matches(CARD))) next = next.nextElementSibling;
      if (next === before) return;
    }
    const from = d.ph.parentElement;
    const ref = before ?? Array.from(list.children).find((el) => el.matches(EMPTY)) ?? null;
    flip(from === list ? [list] : [from, list], d.board, d.card, () => {
      list.insertBefore(d.ph, ref);
      syncEmpty(from);
      syncEmpty(list);
    });
  }

  /** Scrolls `box` (or the page) when the pointer is near one of its edges on `axes`. */
  function nudge(box, d, axes) {
    const page = box === document.scrollingElement;
    const r = page ? { left: 0, top: 0, right: innerWidth, bottom: innerHeight } : box.getBoundingClientRect();
    const lo = { x: Math.max(r.left, 0), y: Math.max(r.top, 0) };
    const hi = { x: Math.min(r.right, innerWidth), y: Math.min(r.bottom, innerHeight) };
    const pace = (at, from, to) => {
      if (at < from || at > to) return 0;
      if (at < from + EDGE) return -Math.ceil(SPEED * Math.min(1, (from + EDGE - at) / EDGE));
      if (at > to - EDGE) return Math.ceil(SPEED * Math.min(1, (at - (to - EDGE)) / EDGE));
      return 0;
    };
    const left = axes.includes("x") ? pace(d.px, lo.x, hi.x) : 0;
    const top = axes.includes("y") ? (page ? pace(d.py, 0, innerHeight) : pace(d.py, lo.y, hi.y)) : 0;
    if (!left && !top) return false;
    const was = [box.scrollLeft, box.scrollTop];
    try {
      box.scrollBy({ left, top, behavior: "instant" });
    } catch {
      box.scrollLeft += left;
      box.scrollTop += top;
    }
    return box.scrollLeft !== was[0] || box.scrollTop !== was[1];
  }

  function tick() {
    const d = drag;
    if (!d) return;
    // The tilt: towards the horizontal speed of the last 100ms, eased, back to level when it slows.
    if (!reduced()) {
      const v = globalThis.uiSwipe?.speed(d.samples) ?? 0;
      const aim = clamp(v * TILT_GAIN, -MAX_TILT, MAX_TILT);
      d.tilt += (aim - d.tilt) * 0.2;
      if (Math.abs(d.tilt) < 0.01) d.tilt = 0;
      d.card.style.setProperty("--kanban-tilt", `${d.tilt.toFixed(2)}deg`);
    }
    let scrolled = false;
    const list = d.target && listOf(d.target);
    if (list) scrolled = nudge(list, d, "y") || scrolled;
    if (d.track) scrolled = nudge(d.track, d, "x") || scrolled;
    if (document.scrollingElement) scrolled = nudge(document.scrollingElement, d, "y") || scrolled;
    if (scrolled) follow();
    d.frame = requestAnimationFrame(tick);
  }

  /** Ends a drag: `keep` lands the card in the placeholder's place, otherwise it goes home. */
  function finish(keep) {
    const d = drag;
    if (!d) return;
    drag = null;
    cancelAnimationFrame(d.frame);
    listen(false);
    document.documentElement.classList.remove("is-kanban-dragging");
    d.board.removeAttribute("data-kanban-active");
    d.target?.removeAttribute("data-kanban-target");
    try {
      d.card.releasePointerCapture(d.id);
    } catch {
      // Already released.
    }
    const first = { left: d.ox + d.x, top: d.oy + d.y };
    const tilt = d.tilt;
    const rest = () => {
      d.card.removeAttribute("data-kanban-dragging");
      for (const name of ["--kanban-x", "--kanban-y", "--kanban-w", "--kanban-tilt"]) d.card.style.removeProperty(name);
    };
    if (!d.card.isConnected) {
      // The board was swapped away mid-drag.
      rest();
      d.ph.remove();
      return;
    }
    const target = keep && d.ph.isConnected ? d.ph.parentElement : null;
    rest();
    if (target) d.ph.replaceWith(d.card);
    else d.ph.remove();
    syncEmpty(d.origin.list);
    if (target) syncEmpty(target);
    if (d.focused) d.card.focus({ preventScroll: true });
    if (canAnimate()) {
      const last = layoutBox(d.card);
      const scale = getComputedStyle(d.board).getPropertyValue("--kanban-drag-scale").trim() || "1";
      d.card.setAttribute("data-kanban-settling", "");
      animate(d.card, [
        { translate: `${first.left - last.left}px ${first.top - last.top}px`, rotate: `${tilt}deg`, scale },
        { translate: "0px 0px", rotate: "0deg", scale: "1" },
      ], d.board);
    }
    if (!target) return;
    const result = commit(d.board, d.card, d.origin);
    if (result === "moved") announce(d.board, "dropped", d.card);
    else if (result === "refused") announce(d.board, "cancelled", d.card);
  }

  function onMove(event) {
    if (press && event.pointerId === press.id) {
      if (Math.hypot(event.clientX - press.x, event.clientY - press.y) < THRESHOLD) return;
      // A finger that travels before the hold is a scroll, not a drag.
      if (press.hold) return abortPress();
      start(press);
    }
    if (drag && event.pointerId === drag.id) {
      drag.px = event.clientX;
      drag.py = event.clientY;
      globalThis.uiSwipe?.track(drag.samples, event.clientX);
      follow();
    }
  }

  function onUp(event) {
    if (press && event.pointerId === press.id) abortPress();
    if (!drag || event.pointerId !== drag.id) return;
    // The click this release is about to produce (on a title link) belongs to the drag.
    const swallow = (click) => {
      click.preventDefault();
      click.stopPropagation();
    };
    document.addEventListener("click", swallow, true);
    setTimeout(() => document.removeEventListener("click", swallow, true), 0);
    finish(true);
  }

  function onCancel(event) {
    if (press && event.pointerId === press.id) abortPress();
    if (drag && event.pointerId === drag.id) finish(false);
  }

  document.addEventListener("pointerdown", (event) => {
    if (drag || !event.isPrimary || (event.pointerType === "mouse" && event.button !== 0)) return;
    abortPress(); // a press whose release never arrived
    if (lift && !lift.card.contains(event.target)) endLift(false);
    const card = event.target.closest?.(CARD);
    if (!movable(card)) return;
    const control = event.target.closest(CONTROLS);
    if (control && card.contains(control)) return;
    const hold = event.pointerType === "touch";
    press = { id: event.pointerId, card, board: boardOf(card), x: event.clientX, y: event.clientY, hold, timer: 0 };
    if (hold) {
      press.timer = setTimeout(() => press && start(press), HOLD);
      // Once the card lifts, its finger must not pan the page.
      document.addEventListener("touchmove", blockScroll, { passive: false });
    }
    listen(true);
  });

  // Taking the capture moves it off the element the press began on, which
  // loses it too: only the card losing it means the pointer is gone.
  document.addEventListener("lostpointercapture", (event) => {
    if (drag && event.pointerId === drag.id && event.target === drag.card) finish(false);
  });
  addEventListener("blur", () => {
    abortPress();
    finish(false);
  });
  for (const type of ["dragstart", "selectstart"]) {
    document.addEventListener(type, (event) => {
      if (drag || (press && type === "dragstart")) event.preventDefault();
    });
  }
  document.addEventListener("contextmenu", (event) => {
    if (drag || press?.hold) event.preventDefault();
  });

  /* ---------------------------------------------------------- keyboard */
  function startLift(card, board) {
    const list = card.parentElement;
    lift = { card, board, origin: { list, column: columnOf(card), index: cardsIn(list).indexOf(card) } };
    card.setAttribute("data-kanban-lifted", "");
    announce(board, "lifted", card);
  }

  function endLift(keep) {
    const l = lift;
    if (!l) return;
    lift = null;
    l.card.removeAttribute("data-kanban-lifted");
    if (!l.card.isConnected) return;
    if (keep) {
      const result = commit(l.board, l.card, l.origin);
      announce(l.board, result === "refused" ? "cancelled" : "dropped", l.card);
      return;
    }
    const list = l.card.parentElement;
    if (list !== l.origin.list || cardsIn(list).indexOf(l.card) !== l.origin.index) {
      const focused = document.activeElement === l.card;
      placeAt(l.origin.list, l.card, l.origin.index);
      syncEmpty(list);
      syncEmpty(l.origin.list);
      if (focused) l.card.focus({ preventScroll: true });
    }
    announce(l.board, "cancelled", l.card);
  }

  /** Moves the lifted card one step; false when the key is not one of ours. */
  function step(l, key) {
    const { card, board } = l;
    const list = card.parentElement;
    const index = cardsIn(list).indexOf(card);
    let to = null;
    let at = index;
    if (key === "ArrowUp" || key === "ArrowDown") {
      at = clamp(index + (key === "ArrowUp" ? -1 : 1), 0, cardsIn(list).length - 1);
      to = list;
    } else if (key === "Home" || key === "End") {
      at = key === "Home" ? 0 : cardsIn(list).length - 1;
      to = list;
    } else if (key === "ArrowLeft" || key === "ArrowRight") {
      const columns = columnsOf(board);
      const rtl = getComputedStyle(board).direction === "rtl";
      const forward = (key === "ArrowRight") !== rtl;
      const next = columns[columns.indexOf(columnOf(card)) + (forward ? 1 : -1)];
      const nextList = next && listOf(next);
      if (!nextList) return true; // the last column: claimed, nothing to do
      to = nextList;
      at = Math.min(index, cardsIn(nextList).length);
    } else return false;
    if (to === list && at === index) return true;
    placeAt(to, card, at);
    syncEmpty(list);
    syncEmpty(to);
    card.focus({ preventScroll: true });
    try {
      card.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
    } catch {
      card.scrollIntoView(false);
    }
    announce(board, "moved", card);
    return true;
  }

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      // Claimed only when there is something to put back.
      if (!drag && !lift) return;
      event.preventDefault();
      event.stopPropagation();
      if (drag) finish(false);
      else endLift(false);
      return;
    }
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const card = event.target?.matches?.(CARD) ? event.target : null;
    if (!movable(card) || drag) return;
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      if (event.repeat) return;
      if (lift?.card === card) endLift(true);
      else {
        endLift(false);
        startLift(card, boardOf(card));
      }
      return;
    }
    if (lift?.card !== card) return;
    if (step(lift, event.key)) event.preventDefault();
  }, true);

  // Focus leaving a lifted card puts it back, like Escape. A move re-inserts
  // the focused card (some engines blur it) and focuses it again in the same
  // task, so the check waits for the task to end.
  document.addEventListener("focusout", (event) => {
    if (!lift || event.target !== lift.card) return;
    setTimeout(() => {
      if (lift && document.activeElement !== lift.card) endLift(false);
    }, 0);
  });

  document.addEventListener("rapid:swapped", () => {
    if (drag && !drag.card.isConnected) finish(false);
    if (lift && !lift.card.isConnected) lift = null;
    // The card a post moved: rAPId refocuses by id only when focus was in the target.
    if (refocus) {
      const card = document.getElementById(refocus);
      refocus = null;
      if (card && (!document.activeElement || document.activeElement === document.body)) {
        card.focus({ preventScroll: true });
      }
    }
  });

  /* Live updates: a push on the board's channel re-fetches it (outer swap
     of the board itself). A push while a card is in hand waits until it is
     put down, so nobody's move is pulled out from under them. */
  const stale = new Set();
  function refreshBoard(board) {
    const action = board.getAttribute("data-kanban-live-action");
    if (!action || !board.id || !globalThis.rapid?.swap) return;
    if ((drag && board.contains(drag.card)) || (lift && board.contains(lift.card))) {
      stale.add(board);
      return;
    }
    stale.delete(board);
    globalThis.rapid.swap(action, `#${CSS.escape(board.id)}`, { swap: "outer" });
  }
  function flushStale() {
    for (const board of [...stale]) {
      if (!board.isConnected) stale.delete(board);
      else refreshBoard(board);
    }
  }
  document.addEventListener("rapid:push", (event) => {
    const channel = event.detail?.channel;
    if (!channel) return;
    for (const board of document.querySelectorAll("[data-kanban-live]")) {
      if (board.getAttribute("data-kanban-live") === channel) refreshBoard(board);
    }
  });
  // A card put down (dropped, cancelled, or the move posted) lets a held refresh go.
  document.addEventListener("pointerup", () => setTimeout(flushStale, 0), true);
  document.addEventListener("keyup", () => setTimeout(flushStale, 0), true);
  document.addEventListener("focusout", () => setTimeout(flushStale, 0));

  globalThis.uiInit(
    "[data-kanban-live]",
    (board) => globalThis.uiLive?.connect(board.getAttribute("data-kanban-live")),
  );
  globalThis.uiInit(CARD, setupCard);
})();
