/*
 * Sortable: drag to reorder. A container `[data-sortable]`, its items
 * `[data-sortable-item]` (siblings under one parent: the <li>s of a list,
 * the rows of one <tbody>) and, optionally, a `[data-sortable-handle]`
 * button in each item — without one the whole item drags.
 *
 * Pointer: pointer events (the HTML5 drag-and-drop API has no touch). A
 * press becomes a drag after a few pixels, so a click still clicks; on a
 * handle-less item a finger has to rest for a moment first, so a swipe
 * still scrolls. The dragged item follows the pointer through
 * `--sortable-x` / `--sortable-y` (CSSOM; sortable.css turns them into
 * `translate`), the others slide (FLIP, Web Animations, off under reduced
 * motion), the nearest scroll box and the page scroll when the pointer
 * nears an edge, and the DOM order is real at every step: the siblings are
 * moved around the dragged item, which never leaves the document — so it
 * keeps the pointer capture and the focus. Escape, pointercancel, a lost
 * capture or the window losing focus put the item back.
 *
 * Keyboard: Space or Enter on the handle (or on a handle-less item) lifts,
 * the arrow keys move (Home / End jump), Space or Enter drops, Escape or
 * focus leaving puts it back. A click on a handle lifts and drops too. Each step is written to a polite live region
 * from the container's `data-label-lifted|moved|dropped|cancelled`
 * ({item}, {position}, {total}); `data-label-instructions` describes the
 * handle. The English in this file is only for a hand-written container
 * that left one out.
 *
 * After a drop that changed the order: `sortable:change` on the container
 * (`detail: { ids, id, from, to }`); with `data-sortable-autosubmit` the
 * form of the items' `[data-sortable-value]` inputs is submitted
 * (`requestSubmit()`). The script builds no request of its own: the hidden
 * inputs travel with their items, so DOM order is the submitted order.
 * `data-sortable-orientation`: vertical (default) | horizontal | grid.
 * `data-sortable-disabled` turns it all off. `data-sortable-lift`: the
 * dragged item hangs from where it is held — it pivots on the pointer
 * (`--sortable-origin`), so the held end leads a move and the far end
 * trails at a slight angle (`--sortable-tilt`, at most 3°, from the
 * pointer's velocity and how far from the middle it holds the item,
 * eased every frame and decaying to level), and the held end tips up
 * towards the viewer (`--sortable-pitch-x` / `-y`, at most 2°);
 * sortable.css grows it and eases the shadow. Marks a theme can style:
 * `data-sortable-dragging` / `data-sortable-lifted` on the item,
 * `data-sortable-active` on the container while a pointer drags,
 * `data-sortable-grab` on a handle-less item; `[data-sortable-ignore]`
 * inside such an item is never a place to start a drag from.
 */
(() => {
  const ROOT = "[data-sortable]";
  const ITEM = "[data-sortable-item]";
  const HANDLE = "[data-sortable-handle]";
  // A press on one of these inside a handle-less item is theirs, not a drag.
  const CONTROLS =
    "a[href], button, input, select, textarea, label, summary, [contenteditable], [data-sortable-ignore]";
  const THRESHOLD = 5; // px a press travels before it is a drag
  const HOLD = 300; // ms a finger rests on a handle-less item before it lifts
  const EDGE = 48; // px from a scroll box's edge where it starts to scroll
  const SPEED = 16; // px per frame at the edge itself

  /** A pointer is down on something draggable; not a drag yet. */
  let press = null;
  /** An item is following a pointer. */
  let drag = null;
  /** An item is lifted by the keyboard. */
  let lift = null;
  /** The click a handled Space is about to produce on keyup. */
  let keyed = false;
  let helps = 0;
  const running = new WeakMap();

  const rootOf = (el) => el?.closest?.(ROOT) ?? null;
  const itemOf = (el) => el?.closest?.(ITEM) ?? null;
  const enabled = (root) => !!root && !root.hasAttribute("data-sortable-disabled");
  const itemsOf = (item) => Array.from(item.parentElement?.children ?? []).filter((el) => el.matches(ITEM));
  /** The item's own handle (not that of a list nested inside it). */
  const handleOf = (item) => Array.from(item.querySelectorAll(HANDLE)).find((h) => itemOf(h) === item) ?? null;
  const orientationOf = (root) => root.getAttribute("data-sortable-orientation") || "vertical";
  const idOf = (item) => item.getAttribute("data-sortable-item") || item.id || "";
  const labelOf = (item) =>
    item.getAttribute("data-sortable-label") || item.textContent.trim().replace(/\s+/g, " ").slice(0, 80);
  const reduced = () =>
    globalThis.uiMotion?.reduced?.() ??
      (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches);
  const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value));
  /** Where the items' own coordinates start: the parent's corner, scrolled content included. */
  const originOf = (parent) => {
    const r = parent.getBoundingClientRect();
    return { x: r.left - parent.scrollLeft, y: r.top - parent.scrollTop, rect: r };
  };

  /* ------------------------------------------------ live region, help */
  // In the dialog when the list is in one: everything outside a modal is inert.
  function holderOf(root) {
    const host = root.closest("dialog") ?? document.body;
    let holder = Array.from(host.children).find((el) => el.hasAttribute("data-sortable-live"));
    if (!holder) {
      holder = document.createElement("div");
      holder.className = "sr-only";
      holder.setAttribute("data-sortable-live", "");
      const status = document.createElement("div");
      status.setAttribute("role", "status");
      status.setAttribute("aria-live", "polite");
      status.setAttribute("data-sortable-status", "");
      holder.append(status);
      host.append(holder);
    }
    return holder;
  }

  // The wording the template rendered on the container, and what stands in for it.
  const LABELS = {
    instructions: [
      "data-label-instructions",
      "Press Space or Enter to lift, the arrow keys to move, Space or Enter to drop, Escape to cancel.",
    ],
    lifted: ["data-label-lifted", "{item} lifted. Position {position} of {total}."],
    moved: ["data-label-moved", "{item} moved to position {position} of {total}."],
    dropped: ["data-label-dropped", "{item} dropped at position {position} of {total}."],
    cancelled: ["data-label-cancelled", "Reorder cancelled. {item} is back at position {position} of {total}."],
  };
  const labelFor = (root, key) => root.getAttribute(LABELS[key][0]) || LABELS[key][1];

  function announce(root, key, item) {
    const template = labelFor(root, key);
    const all = itemsOf(item);
    const values = { item: labelOf(item), position: String(all.indexOf(item) + 1), total: String(all.length) };
    holderOf(root).querySelector("[data-sortable-status]").textContent = template.replace(
      /\{(\w+)\}/g,
      (whole, name) => values[name] ?? whole,
    );
  }

  /** The id of the element that holds the container's instructions (created once). */
  function helpOf(root) {
    const text = labelFor(root, "instructions");
    let id = root.getAttribute("data-sortable-help");
    if (!id) {
      id = root.id ? `${root.id}-sortable-help` : `sortable-help-${++helps}`;
      root.setAttribute("data-sortable-help", id);
    }
    let help = document.getElementById(id);
    if (!help) {
      help = document.createElement("span");
      help.id = id;
      help.hidden = true;
      holderOf(root).append(help);
    }
    help.textContent = text;
    return id;
  }

  function describe(el, id) {
    const ids = (el.getAttribute("aria-describedby") || "").split(/\s+/).filter(Boolean);
    if (!ids.includes(id)) el.setAttribute("aria-describedby", [...ids, id].join(" "));
  }

  function init(root) {
    const help = helpOf(root);
    const on = enabled(root);
    root.querySelectorAll(ITEM).forEach((item) => {
      if (rootOf(item) !== root) return; // a nested list's item
      const handle = handleOf(item);
      if (handle) {
        if (!handle.hasAttribute("aria-pressed")) handle.setAttribute("aria-pressed", "false");
        if (help) describe(handle, help);
      } else {
        // No handle: the item itself is what the pointer grabs and the keyboard focuses.
        item.toggleAttribute("data-sortable-grab", on);
        if (on && !item.hasAttribute("tabindex")) item.setAttribute("tabindex", "0");
        if (on && help) describe(item, help);
      }
    });
    root.setAttribute("data-sortable-ready", "");
  }

  /* ------------------------------------------------------- moving */
  /**
   * Puts `item` at index `to` among `items` by moving the OTHERS around
   * it: the item never leaves the document, so it keeps focus and capture.
   */
  function place(item, items, to) {
    const from = items.indexOf(item);
    const parent = item.parentElement;
    if (!parent || from < 0 || to === from) return;
    // Forwards: the ones it passes go in front of it. Backwards: behind it.
    const passed = to > from ? items.slice(from + 1, to + 1) : items.slice(to, from);
    const before = to > from ? item : item.nextSibling;
    for (const el of passed) parent.insertBefore(el, before);
  }

  function timing(root) {
    const style = getComputedStyle(root);
    const raw = style.getPropertyValue("--sortable-duration").trim();
    const ms = raw.endsWith("ms") ? parseFloat(raw) : parseFloat(raw) * 1000;
    return {
      duration: Number.isFinite(ms) ? ms : 200,
      easing: style.getPropertyValue("--sortable-ease").trim() || "ease-out",
    };
  }

  function stop(el) {
    running.get(el)?.cancel();
    running.delete(el);
  }

  /**
   * FLIP: where each element is drawn now, the change, where layout puts it
   * after — then each one slides from the old place to the new. `mutate`
   * runs with nothing animating, so it may measure layout. A scroll inside
   * `mutate` is taken out of the distance.
   */
  function flip(els, root, parent, mutate, settling) {
    const play = !reduced() && typeof Element.prototype.animate === "function";
    const first = play ? els.map((el) => el.getBoundingClientRect()) : [];
    const before = originOf(parent);
    els.forEach(stop);
    mutate();
    if (!play) return;
    const after = originOf(parent);
    const { duration, easing } = timing(root);
    els.forEach((el, i) => {
      const last = el.getBoundingClientRect();
      const dx = first[i].left - last.left + (after.x - before.x);
      const dy = first[i].top - last.top + (after.y - before.y);
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
      const frames = [{ translate: `${dx}px ${dy}px` }, { translate: "0px 0px" }];
      let animation;
      try {
        animation = el.animate(frames, { duration, easing });
      } catch {
        animation = el.animate(frames, { duration }); // a theme's easing the engine cannot parse
      }
      running.set(el, animation);
      if (el === settling) el.setAttribute("data-sortable-settling", "");
      const done = () => {
        if (running.get(el) === animation) running.delete(el);
        if (el === settling) el.removeAttribute("data-sortable-settling");
      };
      animation.addEventListener("finish", done);
      animation.addEventListener("cancel", done);
    });
  }

  /** A drop that changed the order: tell the page, and submit when asked to. */
  function changed(root, item, from) {
    const items = itemsOf(item);
    const to = items.indexOf(item);
    if (to === from) return;
    root.dispatchEvent(
      new CustomEvent("sortable:change", {
        bubbles: true,
        detail: { ids: items.map(idOf), id: idOf(item), from, to },
      }),
    );
    if (!root.hasAttribute("data-sortable-autosubmit")) return;
    const form = item.querySelector("[data-sortable-value]")?.form ?? root.closest("form");
    if (!form) return;
    if (typeof form.requestSubmit === "function") form.requestSubmit();
    else form.submit();
  }

  /* ------------------------------------------------------ pointer */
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

  /** Layout boxes of the items, in the parent's own coordinates. */
  function measure(d) {
    const o = originOf(d.parent);
    d.items = itemsOf(d.item);
    d.slots = d.items.map((el) => {
      const r = el.getBoundingClientRect();
      // The dragged item is drawn away from its box by its translate.
      const own = el === d.item;
      return { x: r.left - (own ? d.tx : 0) - o.x, y: r.top - (own ? d.ty : 0) - o.y, w: r.width, h: r.height };
    });
  }

  /** The boxes that scroll while the pointer is near their edge: the nearest one, and the page. */
  function scrollBoxes(parent) {
    const boxes = [];
    for (let el = parent; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
      const style = getComputedStyle(el);
      const y = /auto|scroll/.test(style.overflowY) && el.scrollHeight > el.clientHeight;
      const x = /auto|scroll/.test(style.overflowX) && el.scrollWidth > el.clientWidth;
      if (x || y) {
        boxes.push(el);
        break;
      }
    }
    if (document.scrollingElement) boxes.push(document.scrollingElement);
    return boxes;
  }

  function start(p) {
    clearTimeout(p.timer);
    press = null;
    endLift(false); // dragging takes over from a keyboard lift
    const { item, root, grip } = p;
    const parent = item.parentElement;
    const rect = item.getBoundingClientRect();
    itemsOf(item).forEach(stop);
    const boxes = scrollBoxes(parent);
    drag = {
      id: p.id,
      item,
      root,
      grip,
      parent,
      orientation: orientationOf(root),
      from: itemsOf(item).indexOf(item),
      gx: p.x - rect.left,
      gy: p.y - rect.top,
      px: p.x,
      py: p.y,
      tx: 0,
      ty: 0,
      items: [],
      slots: [],
      boxes,
      clip: boxes.find((box) => box !== document.scrollingElement) ?? null,
      frame: 0,
      lift: root.hasAttribute("data-sortable-lift") && !reduced(),
      seen: { x: p.x, y: p.y, t: performance.now() },
      aim: 0,
      tilt: 0,
      // Where it is held, from -1 (start / top edge) to 1 (end / bottom).
      nx: clamp(((p.x - rect.left) / (rect.width || 1)) * 2 - 1, -1, 1),
      ny: clamp(((p.y - rect.top) / (rect.height || 1)) * 2 - 1, -1, 1),
    };
    if (drag.lift) {
      item.style.setProperty("--sortable-origin", `${(p.x - rect.left).toFixed(1)}px ${(p.y - rect.top).toFixed(1)}px`);
      item.style.setProperty("--sortable-pitch-x", `${(drag.ny * 2).toFixed(2)}deg`);
      item.style.setProperty("--sortable-pitch-y", `${(-drag.nx * 2).toFixed(2)}deg`);
    }
    try {
      grip.setPointerCapture(p.id);
    } catch {
      // The pointer is already gone: the next event ends the drag.
    }
    document.documentElement.classList.add("is-sorting");
    getSelection()?.removeAllRanges();
    item.removeAttribute("data-sortable-settling");
    item.setAttribute("data-sortable-dragging", "");
    root.setAttribute("data-sortable-active", "");
    measure(drag);
    follow();
    drag.frame = requestAnimationFrame(tick);
  }

  /** The index the dragged item should take, from where it is drawn. */
  function target(d, vx, vy, o) {
    const i = d.items.indexOf(d.item);
    const me = d.slots[i];
    if (d.orientation === "grid") {
      // Tiles: the place whose centre is nearest the dragged tile's.
      const cx = vx - o.x + me.w / 2;
      const cy = vy - o.y + me.h / 2;
      let best = i;
      let nearest = Infinity;
      d.slots.forEach((s, k) => {
        const distance = Math.hypot(s.x + s.w / 2 - cx, s.y + s.h / 2 - cy);
        if (distance < nearest) {
          nearest = distance;
          best = k;
        }
      });
      return best;
    }
    // A line: the leading edge passing a neighbour's middle swaps them —
    // edges, not centres, so a tall item can still pass a short one at
    // the end of the list. Geometric order, so a right-to-left row works.
    const across = d.orientation === "horizontal";
    const lead = across ? vx - o.x : vy - o.y;
    const trail = lead + (across ? me.w : me.h);
    const at = (s) => (across ? s.x : s.y);
    const mid = (s) => at(s) + (across ? s.w : s.h) / 2;
    const line = d.slots.map((s, k) => ({ s, k })).sort((a, b) => at(a.s) - at(b.s));
    const g0 = line.findIndex((entry) => entry.k === i);
    let g = g0;
    while (g + 1 < line.length && trail > mid(line[g + 1].s)) g++;
    while (g <= g0 && g > 0 && lead < mid(line[g - 1].s)) g--;
    return line[g].k;
  }

  /** Draws the dragged item under the pointer (inside its list) and reorders when it has passed a neighbour. */
  function follow() {
    const d = drag;
    if (!d) return;
    // Taken out of the page by something else mid-drag: nothing to follow.
    if (!d.item.isConnected || !d.parent.isConnected) return finish(false);
    const draw = () => {
      const o = originOf(d.parent);
      const me = d.slots[d.items.indexOf(d.item)];
      // Inside the list, and inside the part of it its scroll box shows.
      const clip = d.clip?.getBoundingClientRect();
      const lo = { x: Math.max(o.rect.left, clip?.left ?? -Infinity), y: Math.max(o.rect.top, clip?.top ?? -Infinity) };
      const hi = {
        x: Math.min(o.rect.right, clip?.right ?? Infinity),
        y: Math.min(o.rect.bottom, clip?.bottom ?? Infinity),
      };
      let vx = clamp(d.px - d.gx, lo.x, hi.x - me.w);
      let vy = clamp(d.py - d.gy, lo.y, hi.y - me.h);
      if (d.orientation === "vertical") vx = me.x + o.x;
      if (d.orientation === "horizontal") vy = me.y + o.y;
      d.tx = vx - (me.x + o.x);
      d.ty = vy - (me.y + o.y);
      d.item.style.setProperty("--sortable-x", `${d.tx}px`);
      d.item.style.setProperty("--sortable-y", `${d.ty}px`);
      return { vx, vy, o };
    };
    const { vx, vy, o } = draw();
    const to = target(d, vx, vy, o);
    if (to === d.items.indexOf(d.item)) return;
    const others = d.items.filter((el) => el !== d.item);
    flip(others, d.root, d.parent, () => {
      place(d.item, d.items, to);
      measure(d);
    });
    draw(); // its own box moved: stay under the pointer
  }

  function nudge(box, d) {
    const page = box === document.scrollingElement;
    const r = page ? { left: 0, top: 0, right: innerWidth, bottom: innerHeight } : box.getBoundingClientRect();
    const lo = { x: Math.max(r.left, 0), y: Math.max(r.top, 0) };
    const hi = { x: Math.min(r.right, innerWidth), y: Math.min(r.bottom, innerHeight) };
    const pace = (at, from, to) => {
      if (at < from + EDGE) return -Math.ceil(SPEED * Math.min(1, (from + EDGE - at) / EDGE));
      if (at > to - EDGE) return Math.ceil(SPEED * Math.min(1, (at - (to - EDGE)) / EDGE));
      return 0;
    };
    const left = d.orientation === "vertical" ? 0 : pace(d.px, lo.x, hi.x);
    const top = d.orientation === "horizontal" ? 0 : pace(d.py, lo.y, hi.y);
    if (!left && !top) return false;
    const was = [box.scrollLeft, box.scrollTop];
    // "instant": the page's own smooth scrolling would lag a frame-by-frame scroll.
    try {
      box.scrollBy({ left, top, behavior: "instant" });
    } catch {
      box.scrollLeft += left; // an engine without "instant"
      box.scrollTop += top;
    }
    return box.scrollLeft !== was[0] || box.scrollTop !== was[1];
  }

  /** Drag lift: the lean eases towards the pointer's pull and decays to level. */
  function lean(d) {
    if (!d.lift) return;
    d.tilt += (d.aim - d.tilt) * 0.3;
    d.aim *= 0.85;
    if (Math.abs(d.tilt) < 0.01 && Math.abs(d.aim) < 0.01) d.tilt = 0;
    d.item.style.setProperty("--sortable-tilt", `${d.tilt.toFixed(2)}deg`);
  }

  function tick() {
    const d = drag;
    if (!d) return;
    lean(d);
    let scrolled = false;
    for (const box of d.boxes) scrolled = nudge(box, d) || scrolled;
    if (scrolled) follow();
    d.frame = requestAnimationFrame(tick);
  }

  /** Ends a drag: `commit` keeps the new order, otherwise the item goes back. */
  function finish(commit) {
    const d = drag;
    if (!d) return;
    drag = null;
    cancelAnimationFrame(d.frame);
    listen(false);
    document.documentElement.classList.remove("is-sorting");
    d.root.removeAttribute("data-sortable-active");
    try {
      d.grip.releasePointerCapture(d.id);
    } catch {
      // Already released.
    }
    const rest = () => {
      d.item.removeAttribute("data-sortable-dragging");
      d.item.style.removeProperty("--sortable-x");
      d.item.style.removeProperty("--sortable-y");
      d.item.style.removeProperty("--sortable-tilt");
      d.item.style.removeProperty("--sortable-pitch-x");
      d.item.style.removeProperty("--sortable-pitch-y");
      // The origin stays until the settle is over, so the item scales back
      // down towards the place it was held; the next lift writes its own.
    };
    if (!d.item.isConnected) return rest(); // the list was swapped out mid-drag
    const items = itemsOf(d.item);
    flip(items, d.root, d.parent, () => {
      rest();
      if (!commit) place(d.item, items, d.from);
    }, d.item);
    if (commit) changed(d.root, d.item, d.from);
  }

  function onMove(event) {
    if (press && event.pointerId === press.id) {
      if (Math.hypot(event.clientX - press.x, event.clientY - press.y) < THRESHOLD) return;
      // A finger that travels before the hold is a scroll, not a drag.
      if (press.hold) return abortPress();
      start(press);
    }
    if (drag && event.pointerId === drag.id) {
      if (drag.lift) {
        // The item hangs from the pointer: the far end trails the move, so
        // a pull down held near the start tips the end up, and a pull
        // sideways held near the top swings the bottom back.
        const now = performance.now();
        const dt = Math.max(1, now - drag.seen.t);
        const vx = (event.clientX - drag.seen.x) / dt;
        const vy = (event.clientY - drag.seen.y) / dt;
        drag.aim = clamp((vy * drag.nx - vx * drag.ny) * 5, -3, 3);
        drag.seen = { x: event.clientX, y: event.clientY, t: now };
      }
      drag.px = event.clientX;
      drag.py = event.clientY;
      follow();
    }
  }

  function onUp(event) {
    if (press && event.pointerId === press.id) abortPress();
    if (!drag || event.pointerId !== drag.id) return;
    // The click this release is about to produce belongs to the drag.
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
    // A press anywhere but on the lifted item puts it back (a tap moves no focus on some phones).
    if (lift && !lift.item.contains(event.target)) endLift(false);
    const item = itemOf(event.target);
    const root = rootOf(item);
    if (!item || !enabled(root)) return;
    const handle = handleOf(item);
    let grip = item;
    if (handle) {
      if (!handle.contains(event.target) || handle.disabled) return;
      grip = handle;
    } else {
      const control = event.target.closest(CONTROLS);
      if (control && control !== item && item.contains(control)) return;
    }
    const hold = !handle && event.pointerType === "touch";
    press = { id: event.pointerId, item, root, grip, x: event.clientX, y: event.clientY, hold, timer: 0 };
    if (hold) {
      press.timer = setTimeout(() => press && start(press), HOLD);
      // Only a handle sets touch-action: once this item lifts, its finger must not pan the page.
      document.addEventListener("touchmove", blockScroll, { passive: false });
    }
    listen(true);
  });

  // Taking the capture moves it off the element the press began on, which
  // loses it too: only the grip losing it means the pointer is gone.
  document.addEventListener("lostpointercapture", (event) => {
    if (drag && event.pointerId === drag.id && event.target === drag.grip) finish(false);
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

  /* ----------------------------------------------------- keyboard */
  function startLift(item, root, grip) {
    lift = { item, root, grip, from: itemsOf(item).indexOf(item) };
    item.setAttribute("data-sortable-lifted", "");
    if (grip.matches(HANDLE)) grip.setAttribute("aria-pressed", "true");
    announce(root, "lifted", item);
  }

  function endLift(commit) {
    const l = lift;
    if (!l) return;
    lift = null;
    l.item.removeAttribute("data-sortable-lifted");
    if (l.grip.matches(HANDLE)) l.grip.setAttribute("aria-pressed", "false");
    if (!l.item.isConnected) return;
    if (commit) {
      announce(l.root, "dropped", l.item);
      changed(l.root, l.item, l.from);
      return;
    }
    const items = itemsOf(l.item);
    if (items.indexOf(l.item) !== l.from) {
      flip(items, l.root, l.item.parentElement, () => place(l.item, items, l.from));
    }
    announce(l.root, "cancelled", l.item);
  }

  /** In a grid, the item a row up or down, nearest in column. */
  function rowMate(items, i, dir) {
    items.forEach((el) => running.get(el)?.finish());
    const rects = items.map((el) => el.getBoundingClientRect());
    const me = rects[i];
    let best = i;
    let nearest = Infinity;
    rects.forEach((r, k) => {
      const gap = dir < 0 ? me.top - r.bottom : r.top - me.bottom;
      if (k === i || gap < -1) return;
      const score = gap * 10000 + Math.abs(r.left + r.width / 2 - (me.left + me.width / 2));
      if (score < nearest) {
        nearest = score;
        best = k;
      }
    });
    return best;
  }

  /** The index a key sends the lifted item to; null when the key is not one of ours. */
  function keyTarget(l, key) {
    const items = itemsOf(l.item);
    const i = items.indexOf(l.item);
    const last = items.length - 1;
    if (key === "Home") return 0;
    if (key === "End") return last;
    const orientation = orientationOf(l.root);
    if (orientation === "vertical") {
      if (key === "ArrowUp") return Math.max(0, i - 1);
      if (key === "ArrowDown") return Math.min(last, i + 1);
      return null;
    }
    const rtl = getComputedStyle(l.root).direction === "rtl";
    if (key === (rtl ? "ArrowRight" : "ArrowLeft")) return Math.max(0, i - 1);
    if (key === (rtl ? "ArrowLeft" : "ArrowRight")) return Math.min(last, i + 1);
    if (orientation === "grid" && (key === "ArrowUp" || key === "ArrowDown")) {
      return rowMate(items, i, key === "ArrowUp" ? -1 : 1);
    }
    return null;
  }

  /** The element a key or a click acts through: a handle, or a handle-less item itself. */
  const gripOf = (el) => el?.closest?.(HANDLE) ?? (el?.matches?.("[data-sortable-grab]") ? el : null);

  function toggleLift(grip) {
    const item = itemOf(grip);
    const root = rootOf(item);
    if (!item || !enabled(root) || drag) return false;
    if (lift?.item === item) endLift(true);
    else {
      endLift(false);
      startLift(item, root, grip);
    }
    return true;
  }

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      // Claimed only when there is something to put back.
      if (!drag && !lift) return abortPress();
      event.preventDefault();
      event.stopPropagation();
      if (drag) finish(false);
      else endLift(false);
      return;
    }
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const grip = gripOf(event.target);
    if (!grip) return;
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      if (event.repeat) return;
      // Space still clicks a button on keyup: that click is this press.
      if (toggleLift(grip)) keyed = true;
      return;
    }
    if (!lift || lift.grip !== grip) return;
    const to = keyTarget(lift, event.key);
    if (to === null) return;
    event.preventDefault();
    const items = itemsOf(lift.item);
    if (to === items.indexOf(lift.item)) return;
    const { item, root } = lift;
    flip(items, root, item.parentElement, () => {
      place(item, items, to);
      try {
        item.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
      } catch {
        item.scrollIntoView(false); // an engine without "instant"
      }
    });
    announce(root, "moved", item);
  }, true);
  document.addEventListener("keyup", () => setTimeout(() => (keyed = false), 0));

  // A click on a handle lifts and drops like Space: a handle is a button,
  // and assistive technology (a screen reader's virtual cursor, voice
  // control) presses one with a click and no key event. The click that
  // ends a drag never gets here (onUp swallows it).
  document.addEventListener("click", (event) => {
    const handle = event.target.closest?.(HANDLE);
    if (!handle) return;
    if (keyed) {
      keyed = false;
      return;
    }
    // Focus: the arrow keys come next, and not every browser focuses a clicked button.
    if (toggleLift(handle) && lift) handle.focus();
  });

  // Focus leaving a lifted item puts it back, like Escape.
  document.addEventListener("focusout", (event) => {
    if (lift && event.target === lift.grip) endLift(false);
  });

  document.addEventListener("rapid:swapped", () => {
    // The list a drag or a lift belonged to may be gone with the swap.
    if (drag && !drag.item.isConnected) finish(false);
    if (lift && !lift.item.isConnected) endLift(false);
    // Items a swap put into a list that was already here.
    document.querySelectorAll(ROOT).forEach(init);
  });
  globalThis.uiInit(ROOT, init);
})();
