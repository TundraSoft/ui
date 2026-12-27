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
 * Move menu (`[data-kanban-move]`, a Dropdown in the card's corner): a
 * click on `[data-kanban-to="<column>"]` or `[data-kanban-edge="first|last"]`
 * moves the card there by the same path and focus returns to its ⋮. The
 * items that would move nothing are hidden each time it opens. Without the
 * script the same buttons post by themselves.
 *
 * A move that changed something: column counts follow (`data-kanban-count`,
 * `data-over` past `data-kanban-limit`, words from `data-label-count` /
 * `data-label-count-limit`), then a cancelable `kanban:move` on the card
 * (`detail: { id, from, to, fromIndex, toIndex }`) — refused, the card goes
 * back. Otherwise, when the board has a `[data-kanban-form]` (an action),
 * its `card` / `from` / `column` / `index` fields are filled and the form
 * is submitted with `requestSubmit()`: with rAPId's runtime a swap, without
 * it a plain post. What had focus (the card, or its ⋮) is remembered and focused again after the
 * swap. The English here is only for hand-written markup that left the
 * labels out.
 *
 * @event kanban:move (can be cancelled) { id, from, to, fromIndex, toIndex }:
 *   on the card once it is dropped, before the move posts; cancelled, it goes
 *   back
 */
(() => {
  const BOARD = "[data-kanban]";
  const COLUMN = "[data-kanban-column]";
  const LIST = "[data-kanban-list]";
  const CARD = "[data-kanban-card]";
  const EMPTY = "[data-kanban-empty]";
  // A press on one of these inside a card is theirs, not a drag (a title link still drags).
  const CONTROLS = "button, input, select, textarea, label, summary, details, [contenteditable], [data-kanban-ignore]";
  const MAX_TILT = 5; // degrees
  const TILT_GAIN = 6; // degrees per px/ms of horizontal speed

  const { uiDrag, uiKeys, uiLive, uiSwipe } = globalThis;
  const SETTLE = "--kanban-settle";
  let drag = null;
  let lift = null;
  /** The id of what had focus in the card a post is about to swap: focused again once the swap lands. */
  let refocus = null;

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

  /* ------------------------------------------------------------- words */
  const LABELS = {
    lifted: ["data-label-lifted", "{card} lifted. {column}, position {position} of {total}."],
    moved: ["data-label-moved", "Moved {card} to {column}, position {position} of {total}."],
    dropped: ["data-label-dropped", "{card} dropped in {column}, position {position} of {total}."],
    cancelled: ["data-label-cancelled", "Move cancelled. {card} is back in {column}, position {position} of {total}."],
    count: ["data-label-count", "Cards: {count}"],
    countLimit: ["data-label-count-limit", "Cards: {count} of {limit}"],
  };
  const wording = (board, key) => board.getAttribute(LABELS[key][0]) || LABELS[key][1];
  const { clamp, fill } = globalThis.uiFormat;

  // A held arrow key moves the card many times: only where it rests is said.
  let saying = 0;
  function announce(board, key, card) {
    const list = card.parentElement;
    const column = columnOf(card);
    if (!list || !column) return;
    const cards = cardsIn(list);
    const text = fill(wording(board, key), {
      card: titleOf(card),
      column: columnTitle(column),
      position: String(cards.indexOf(card) + 1),
      total: String(cards.length),
    });
    clearTimeout(saying);
    if (key === "moved") saying = setTimeout(() => uiLive.announce(text), 120);
    else uiLive.announce(text);
  }

  /* ------------------------------------------------------------- setup */
  function setupCard(card) {
    const board = boardOf(card);
    if (!board) return;
    if (card.hasAttribute("data-kanban-locked")) return;
    if (!card.hasAttribute("tabindex")) card.setAttribute("tabindex", "0");
    const help = Array.from(board.querySelectorAll("[data-kanban-help]")).find((h) => boardOf(h) === board);
    if (help?.id) uiDrag.describe(card, help.id);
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
      (el) => (el.matches(CARD) && !el.classList.contains("is-dragging")) || el.hasAttribute("data-kanban-placeholder"),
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
      id: card.getAttribute("data-kanban-card"),
      from: origin.column.getAttribute("data-kanban-column"),
      to: column.getAttribute("data-kanban-column"),
      fromIndex: origin.index,
      toIndex: index,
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
    set("card", detail.id);
    set("from", detail.from);
    set("column", detail.to);
    set("index", String(detail.toIndex));
    refocus = card.contains(document.activeElement) ? document.activeElement.id || null : null;
    form.requestSubmit();
  }

  /* -------------------------------------------------------------- FLIP */
  /** The cards of `lists` (but `skip`) slide from where they are drawn to where `mutate` puts them. */
  const flip = (lists, board, skip, mutate) =>
    uiDrag.flip(lists.flatMap((list) => cardsIn(list, skip)), mutate, { root: board, vars: SETTLE });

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
  function start(p) {
    endLift(false);
    const { card, board } = p;
    const list = card.parentElement;
    const column = columnOf(card);
    if (!list || !column) return;
    const rect = card.getBoundingClientRect();
    uiDrag.stop(card);
    const ph = document.createElement("li");
    ph.className = "kanban__placeholder";
    ph.setAttribute("aria-hidden", "true");
    ph.setAttribute("data-kanban-placeholder", "");
    ph.style.setProperty("--kanban-placeholder-height", `${rect.height}px`);
    card.after(ph);
    const track = board.querySelector("[data-kanban-columns]");
    drag = {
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
    card.style.setProperty("--kanban-w", `${rect.width}px`);
    const origin = frameOrigin(card);
    drag.ox = origin.x;
    drag.oy = origin.y;
    card.classList.add("is-dragging");
    board.setAttribute("data-kanban-active", "");
    uiSwipe.track(drag.samples, p.x);
    follow();
    drag.frame = requestAnimationFrame(tick);
    return true;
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

  function tick() {
    const d = drag;
    if (!d) return;
    // The tilt: towards the horizontal speed of the last 100ms, eased, back to level when it slows.
    if (!globalThis.uiMotion.reduced()) {
      const v = uiSwipe.speed(d.samples);
      const aim = clamp(v * TILT_GAIN, -MAX_TILT, MAX_TILT);
      d.tilt += (aim - d.tilt) * 0.2;
      if (Math.abs(d.tilt) < 0.01) d.tilt = 0;
      d.card.style.setProperty("--kanban-tilt", `${d.tilt.toFixed(2)}deg`);
    }
    let scrolled = false;
    const list = d.target && listOf(d.target);
    if (list) scrolled = uiDrag.nudge(list, null, d.py, true) || scrolled;
    if (d.track) scrolled = uiDrag.nudge(d.track, d.px, null, true) || scrolled;
    if (document.scrollingElement) scrolled = uiDrag.nudge(document.scrollingElement, null, d.py, true) || scrolled;
    if (scrolled) follow();
    d.frame = requestAnimationFrame(tick);
  }

  /** Ends a drag: `keep` lands the card in the placeholder's place, otherwise it goes home. */
  function finish(keep) {
    const d = drag;
    if (!d) return;
    drag = null;
    cancelAnimationFrame(d.frame);
    pointer.done();
    d.board.removeAttribute("data-kanban-active");
    d.target?.removeAttribute("data-kanban-target");
    const first = { left: d.ox + d.x, top: d.oy + d.y };
    const tilt = d.tilt;
    const rest = () => {
      d.card.classList.remove("is-dragging");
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
    if (!globalThis.uiMotion.reduced()) {
      const last = layoutBox(d.card);
      const scale = getComputedStyle(d.board).getPropertyValue("--kanban-drag-scale").trim() || "1";
      d.card.setAttribute("data-kanban-settling", "");
      const settle = uiDrag.slide(
        d.card,
        [
          { translate: `${first.left - last.left}px ${first.top - last.top}px`, rotate: `${tilt}deg`, scale },
          { translate: "0px 0px", rotate: "0deg", scale: "1" },
        ],
        d.board,
        SETTLE,
      );
      const done = () => d.card.removeAttribute("data-kanban-settling");
      settle.addEventListener("finish", done);
      settle.addEventListener("cancel", done);
    }
    if (!target) return announce(d.board, "cancelled", d.card);
    const result = commit(d.board, d.card, d.origin);
    if (result === "moved") announce(d.board, "dropped", d.card);
    else if (result === "refused") announce(d.board, "cancelled", d.card);
  }

  const pointer = uiDrag.watch({
    rootClass: "is-dragging",
    down(event) {
      if (lift && !lift.card.contains(event.target)) endLift(false);
      const card = event.target.closest?.(CARD);
      if (!movable(card)) return;
      const control = event.target.closest(CONTROLS);
      if (control && card.contains(control)) return;
      // A finger rests on the card first, so a swipe still scrolls.
      return { card, grip: card, board: boardOf(card), hold: event.pointerType === "touch" };
    },
    start,
    move(event) {
      drag.px = event.clientX;
      drag.py = event.clientY;
      uiSwipe.track(drag.samples, event.clientX);
      follow();
    },
    end: finish,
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
  function step(l, event) {
    const { card, board } = l;
    const edge = uiKeys.edge(event);
    const down = uiKeys.step(event, { axis: "y" });
    const across = uiKeys.step(event, { within: board });
    const list = card.parentElement;
    const index = cardsIn(list).indexOf(card);
    let to = null;
    let at = index;
    if (down) {
      at = clamp(index + down, 0, cardsIn(list).length - 1);
      to = list;
    } else if (edge) {
      at = edge === "first" ? 0 : cardsIn(list).length - 1;
      to = list;
    } else if (across) {
      const columns = columnsOf(board);
      const next = columns[columns.indexOf(columnOf(card)) + across];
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
    uiDrag.reveal(card);
    announce(board, "moved", card);
    return true;
  }

  /* --------------------------------------------------------- Move menu */
  const MOVE = "[data-kanban-move]";

  /** Hides the items of a card's menu that would move nothing where it now sits. */
  function syncMenu(card) {
    const column = columnOf(card)?.getAttribute("data-kanban-column");
    const cards = cardsIn(card.parentElement);
    const hide = (button, off) => (button.closest("li") ?? button).toggleAttribute("hidden", off);
    for (const button of card.querySelectorAll("[data-kanban-to]")) {
      hide(button, button.getAttribute("data-kanban-to") === column);
    }
    for (const button of card.querySelectorAll("[data-kanban-edge]")) {
      const last = button.getAttribute("data-kanban-edge") === "last";
      hide(button, cards.indexOf(card) === (last ? cards.length - 1 : 0));
    }
  }

  // Before the Dropdown opens it (toggle.js, dropdown.js): both listen on the way up.
  for (const type of ["click", "keydown"]) {
    document.addEventListener(type, (event) => {
      const card = event.target.closest?.(MOVE)?.closest(CARD);
      if (card && boardOf(card)) syncMenu(card);
    }, true);
  }

  document.addEventListener("click", (event) => {
    const button = event.target.closest?.("[data-kanban-to], [data-kanban-edge]");
    const card = button?.closest(CARD);
    if (!movable(card)) return;
    event.preventDefault(); // a submit button: the board's own form posts the move
    if (drag) return;
    endLift(false);
    const board = boardOf(card);
    const origin = {
      list: card.parentElement,
      column: columnOf(card),
      index: cardsIn(card.parentElement).indexOf(card),
    };
    const to = button.getAttribute("data-kanban-to");
    const column = to === null
      ? origin.column
      : columnsOf(board).find((c) => c.getAttribute("data-kanban-column") === to);
    const list = column && listOf(column);
    if (!list) return;
    const at = button.getAttribute("data-kanban-edge") === "first" ? 0 : cardsIn(list, card).length;
    const place = () => {
      placeAt(list, card, at);
      syncEmpty(origin.list);
      syncEmpty(list);
    };
    // Nothing slides for a key, as with a lifted card.
    if (event.detail === 0) place();
    else flip(list === origin.list ? [list] : [origin.list, list], board, card, place);
    uiDrag.reveal(card);
    const opener = card.querySelector(MOVE);
    opener?.focus({ preventScroll: true });
    const result = commit(board, card, origin);
    if (result === "refused") {
      opener?.focus({ preventScroll: true });
      announce(board, "cancelled", card);
    } else if (result === "moved") announce(board, "moved", card);
  });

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
    if (step(lift, event)) event.preventDefault();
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
    const action = board.getAttribute("data-live-action");
    if (!action || !board.id || !globalThis.rapid?.swap) return;
    // An open Move menu is a card in hand too.
    const choosing = board.querySelector(`${MOVE}[aria-expanded="true"]`);
    if (choosing || (drag && board.contains(drag.card)) || (lift && board.contains(lift.card))) {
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
    for (const board of document.querySelectorAll("[data-kanban][data-live-channel]")) {
      if (board.getAttribute("data-live-channel") === channel) refreshBoard(board);
    }
  });
  // A card put down (dropped, cancelled, or the move posted) lets a held refresh go.
  document.addEventListener("pointerup", () => setTimeout(flushStale, 0), true);
  document.addEventListener("keyup", () => setTimeout(flushStale, 0), true);
  document.addEventListener("focusout", () => setTimeout(flushStale, 0));
  document.addEventListener("click", () => setTimeout(flushStale, 0));

  globalThis.uiInit(
    "[data-kanban][data-live-channel]",
    (board) => globalThis.uiLive.connect(board.getAttribute("data-live-channel")),
  );
  globalThis.uiInit(CARD, setupCard);
  // Folded for a page without the script; in the menu the buttons just show.
  globalThis.uiInit("[data-kanban-move-fold]", (fold) => {
    fold.open = true;
  });
})();
