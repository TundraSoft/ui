/*
 * uiDrag — what a pointer drag that reorders things needs, shared by
 * sortable.js and kanban.js. Pointer events, not HTML5 drag and drop
 * (which has no touch).
 *
 *   uiDrag.watch({ down, start, move, end }) → { abort(), done() }
 *     One per script. A primary pointerdown (a mouse's main button only)
 *     while that script is not dragging calls `down(event)`; it returns
 *     `{ grip, hold, …anything }` to arm a press, or nothing. The press —
 *     what `down` returned plus `id`, `x`, `y` — becomes a drag once the
 *     pointer travels THRESHOLD px, or, with `hold` (a finger on something
 *     with no handle), once it has rested HOLD ms: a finger that travels
 *     before that is a scroll and drops the press, and once it has lifted
 *     the finger no longer pans the page. Then `start(press)` begins the
 *     drag and returns truthy (falsy: no drag after all); the `grip` takes
 *     the pointer capture and `<html>` gets the `rootClass` given to
 *     watch(). Each pointermove of that pointer calls `move(event)`.
 *     `end(commit)` is asked to end it: commit on the release (whose click
 *     is swallowed — it belongs to the drag), not on pointercancel, the
 *     grip losing the capture or the window losing focus. `end` must call
 *     `done()`, which takes the listeners, the capture and the class off
 *     again; `abort()` drops a press that has not become a drag. While a
 *     drag or a press runs, the browser's own drag and selection do not.
 *   uiDrag.nudge(box, x, y, within) → scrolled
 *     Scrolls `box` (document.scrollingElement: the page) a step when the
 *     pointer at `x` / `y` is within EDGE px of its edge; an axis given as
 *     null stays put; `within` ignores a pointer outside the box.
 *   uiDrag.flip(els, mutate, { root, vars, frame }) → Map(el → Animation)
 *     FLIP: where each element is drawn, `mutate()` (run with nothing
 *     animating, so it may measure layout), and each one slides from the
 *     old place to the new; a scroll of `frame` during `mutate` is taken
 *     out of the distance. Nothing slides under reduced motion.
 *   uiDrag.slide(el, frames, root, vars) → the Animation; its timing is
 *     `<vars>-duration` / `<vars>-ease` on `root` (200ms ease-out).
 *   uiDrag.stop(el) / uiDrag.settle(el) cancel / finish el's slide.
 *   uiDrag.origin(el) → { x, y, rect }: where el's content starts, scroll included.
 *   uiDrag.reveal(el) scrolls el into view at once; uiDrag.describe(el, id)
 *   adds id to el's aria-describedby.
 */
(() => {
  const THRESHOLD = 5; // px a press travels before it is a drag
  const HOLD = 300; // ms a finger rests before it lifts
  const EDGE = 48; // px from a scroll box's edge where it starts to scroll
  const SPEED = 16; // px per frame at the edge itself
  const running = new WeakMap();

  function watch({ down, start, move, end, rootClass }) {
    let press = null;
    let active = null;
    let held = null; // the pointer of a drag Escape ended before its release
    const blockScroll = (event) => {
      if (active) event.preventDefault();
    };

    function listen(on) {
      const act = on ? "addEventListener" : "removeEventListener";
      document[act]("pointermove", onMove, true);
      document[act]("pointerup", onUp, true);
      document[act]("pointercancel", onCancel, true);
      if (!on) document.removeEventListener("touchmove", blockScroll);
    }

    function abort() {
      if (!press) return;
      clearTimeout(press.timer);
      press = null;
      if (!active) listen(false);
    }

    function begin(p) {
      clearTimeout(p.timer);
      press = null;
      if (!start(p)) return;
      active = p;
      try {
        p.grip.setPointerCapture(p.id);
      } catch {
        // The pointer is already gone: the next event ends the drag.
      }
      document.documentElement.classList.add(rootClass);
      getSelection()?.removeAllRanges();
    }

    /** The click a release is about to produce belongs to the drag. */
    function swallowClick() {
      const swallow = (click) => {
        click.preventDefault();
        click.stopPropagation();
      };
      document.addEventListener("click", swallow, true);
      setTimeout(() => document.removeEventListener("click", swallow, true), 0);
    }

    function done() {
      const a = active;
      active = null;
      held = a?.id ?? null;
      listen(false);
      document.documentElement.classList.remove(rootClass);
      try {
        a?.grip.releasePointerCapture(a.id);
      } catch {
        // Already released.
      }
    }

    const mine = (p, event) => p?.id === event.pointerId;

    function onMove(event) {
      if (mine(press, event)) {
        if (Math.hypot(event.clientX - press.x, event.clientY - press.y) < THRESHOLD) return;
        // A finger that travels before the hold is a scroll, not a drag.
        if (press.hold) return abort();
        begin(press);
      }
      if (mine(active, event)) move(event);
    }

    function onUp(event) {
      if (mine(press, event)) abort();
      if (!mine(active, event)) return;
      swallowClick();
      end(true);
      held = null;
    }

    function onCancel(event) {
      if (mine(press, event)) abort();
      if (mine(active, event)) end(false);
    }

    document.addEventListener("pointerup", (event) => {
      if (held === event.pointerId) swallowClick();
      held = null;
    }, true);
    document.addEventListener("pointerdown", (event) => {
      held = null;
      if (active || !event.isPrimary || (event.pointerType === "mouse" && event.button !== 0)) return;
      abort(); // a press whose release never arrived
      const p = down(event);
      if (!p) return;
      press = Object.assign(p, { id: event.pointerId, x: event.clientX, y: event.clientY, timer: 0 });
      if (p.hold) {
        p.timer = setTimeout(() => press && begin(press), HOLD);
        // Once it lifts, its finger must not pan the page.
        document.addEventListener("touchmove", blockScroll, { passive: false });
      }
      listen(true);
    });

    // Taking the capture moves it off the element the press began on, which
    // loses it too: only the grip losing it means the pointer is gone.
    document.addEventListener("lostpointercapture", (event) => {
      if (mine(active, event) && event.target === active.grip) end(false);
    });
    addEventListener("blur", () => {
      abort();
      end(false);
    });
    for (const type of ["dragstart", "selectstart"]) {
      document.addEventListener(type, (event) => {
        if (active || (press && type === "dragstart")) event.preventDefault();
      });
    }
    document.addEventListener("contextmenu", (event) => {
      if (active || press?.hold) event.preventDefault();
    });

    return { abort, done };
  }

  function nudge(box, x, y, within) {
    const r = box === document.scrollingElement
      ? { left: 0, top: 0, right: innerWidth, bottom: innerHeight }
      : box.getBoundingClientRect();
    const pace = (at, from, to) => {
      if (at === null || (within && (at < from || at > to))) return 0;
      if (at < from + EDGE) return -Math.ceil(SPEED * Math.min(1, (from + EDGE - at) / EDGE));
      if (at > to - EDGE) return Math.ceil(SPEED * Math.min(1, (at - (to - EDGE)) / EDGE));
      return 0;
    };
    const left = pace(x, Math.max(r.left, 0), Math.min(r.right, innerWidth));
    const top = pace(y, Math.max(r.top, 0), Math.min(r.bottom, innerHeight));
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

  function slide(el, frames, root, vars) {
    const style = getComputedStyle(root);
    const raw = style.getPropertyValue(`${vars}-duration`).trim();
    const ms = raw.endsWith("ms") ? parseFloat(raw) : parseFloat(raw) * 1000;
    const duration = Number.isFinite(ms) ? ms : 200;
    let animation;
    try {
      animation = el.animate(frames, { duration, easing: style.getPropertyValue(`${vars}-ease`).trim() || "ease-out" });
    } catch {
      animation = el.animate(frames, { duration }); // a theme's easing the engine cannot parse
    }
    running.set(el, animation);
    const over = () => {
      if (running.get(el) === animation) running.delete(el);
    };
    animation.addEventListener("finish", over);
    animation.addEventListener("cancel", over);
    return animation;
  }

  function stop(el) {
    running.get(el)?.cancel();
    running.delete(el);
  }

  function origin(el) {
    const rect = el.getBoundingClientRect();
    return { x: rect.left - el.scrollLeft, y: rect.top - el.scrollTop, rect };
  }

  function flip(els, mutate, { root, vars, frame }) {
    const slides = new Map();
    const play = !globalThis.uiMotion.reduced();
    const first = play ? els.map((el) => el.getBoundingClientRect()) : [];
    const before = frame ? origin(frame) : { x: 0, y: 0 };
    els.forEach(stop);
    mutate();
    if (!play) return slides;
    const after = frame ? origin(frame) : { x: 0, y: 0 };
    els.forEach((el, i) => {
      const last = el.getBoundingClientRect();
      const dx = first[i].left - last.left + (after.x - before.x);
      const dy = first[i].top - last.top + (after.y - before.y);
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
      slides.set(el, slide(el, [{ translate: `${dx}px ${dy}px` }, { translate: "0px 0px" }], root, vars));
    });
    return slides;
  }

  function reveal(el) {
    try {
      el.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
    } catch {
      el.scrollIntoView(false); // an engine without "instant"
    }
  }

  function describe(el, id) {
    const ids = (el.getAttribute("aria-describedby") || "").split(/\s+/).filter(Boolean);
    if (!ids.includes(id)) el.setAttribute("aria-describedby", [...ids, id].join(" "));
  }

  globalThis.uiDrag = {
    watch,
    nudge,
    flip,
    slide,
    stop,
    settle: (el) => running.get(el)?.finish(),
    origin,
    reveal,
    describe,
  };
})();
