/*
 * Floating panels that stay on screen. Two tools, both CSSOM-only (no
 * style attribute, so a strict CSP is fine):
 *
 * `uiFloat.fit(panel)` — for a panel the stylesheet already positions
 * (absolute, under or beside its trigger): measures it and, when it runs
 * off the viewport sideways, writes `--float-shift-x` (px) on it. The
 * panel's CSS applies that through `translate` (never `transform`, which
 * the enter/exit keyframes own). Returns the shift. `{ flip: true }` also
 * reports `below: false` when the panel would run off the bottom and the
 * space above the trigger is larger, so the caller can add its "above"
 * class; pass the trigger as `anchor` for that.
 *
 * `uiFloat.place(anchor, panel, opts)` — for a `position: fixed` panel:
 * puts it on `side` (bottom|top|left|right) of the anchor, aligned
 * start|center|end, `offset` px away; flips to the opposite side when
 * there is no room, shifts along the other axis to stay `gutter` px
 * inside the viewport, and sets `data-side` on the panel for an arrow.
 * `uiFloat.follow(anchor, panel, opts)` keeps placing it — on scroll and
 * resize, when the panel or the anchor changes size (results landing in
 * a list), and when a transition or animation ends (a sliding bar coming
 * to rest) — until the returned stop function is called.
 *
 * A fixed panel is placed against its containing block, which is the
 * viewport unless an ancestor makes itself one (a transform, a filter, a
 * perspective, layout or paint containment, `will-change` of those):
 * `place()` measures that block's origin and writes `left`/`top` from it,
 * so the panel lands by its anchor under a transformed bar too. A panel
 * in the top layer (an open popover, a modal) is always on the viewport.
 *
 * Both also lift what the panel opens inside. An ancestor that makes a
 * stacking context without a z-index of its own (a transform, a filter or
 * backdrop-filter, a `view-transition-name`…) keeps the panel's z-index to
 * itself, and whatever comes after it paints over the panel: it wears
 * `data-float-lift` (styles/shared.css raises it) until the panel is
 * hidden or gone. A plain card makes none and is left alone.
 */
(() => {
  /**
   * How close a panel may come to the viewport's edge: the same `--space-4`
   * the panels' own CSS caps their width with (`100vw - 2 * --space-4`), so
   * a panel at its widest and one nudged inside agree. 8px where it cannot
   * be read.
   */
  let gutterPx = 0;
  const viewportGutter = () => {
    if (!gutterPx) {
      const probe = document.createElement("span");
      probe.style.setProperty("position", "absolute");
      probe.style.setProperty("visibility", "hidden");
      probe.style.setProperty("width", "var(--space-4)");
      (document.body ?? document.documentElement).append(probe);
      gutterPx = probe.getBoundingClientRect().width || 8;
      probe.remove();
    }
    return gutterPx;
  };

  /**
   * The panel's box as laid out, not as its enter animation is drawing it
   * this frame (a scale from 98% would measure 2% small). A running
   * animation is seeked to its end for the measurement and straight back,
   * in the same task, so it neither restarts nor ends early. Switching it
   * off and on again (animation-name) would restart it, and a panel
   * re-measured on every scroll event never finished fading in.
   */
  function layoutRect(panel) {
    const running = (panel.getAnimations()).filter((a) =>
      a.playState === "running" && Number.isFinite(a.effect?.getComputedTiming().endTime)
    );
    const times = running.map((a) => a.currentTime);
    running.forEach((a) => {
      a.currentTime = a.effect.getComputedTiming().endTime;
    });
    const r = panel.getBoundingClientRect();
    running.forEach((a, i) => {
      a.currentTime = times[i];
    });
    return r;
  }

  const LIFT = "data-float-lift";
  const lifted = new Map(); // open panel → the boxes lifted for it

  function trapsPanels(style) {
    const set = (value, none = "none") => !!value && value !== none;
    return set(style.transform) || set(style.translate) || set(style.rotate) || set(style.scale) ||
      set(style.perspective) || set(style.filter) || set(style.backdropFilter || style.webkitBackdropFilter) ||
      set(style.viewTransitionName) || set(style.mixBlendMode, "normal") || set(style.isolation, "auto") ||
      Number(style.opacity) < 1 || /transform|filter|opacity|perspective/.test(style.willChange) ||
      /paint|layout|strict|content/.test(style.contain);
  }

  // Panels that closed, or that a swap took away, hold nothing up any more.
  const settle = () => {
    for (const [panel, boxes] of lifted) {
      if (panel.isConnected && !panel.hidden) continue;
      lifted.delete(panel);
      const held = new Set([...lifted.values()].flat());
      boxes.forEach((box) => !held.has(box) && box.removeAttribute(LIFT));
    }
    if (!lifted.size) watch.disconnect();
  };
  const watch = new MutationObserver(settle);
  addEventListener("rapid:swapped", settle, true);

  function lift(panel) {
    if (lifted.has(panel) || topLayer(panel)) return;
    const boxes = [];
    for (let box = panel.parentElement; box && box !== document.body; box = box.parentElement) {
      if (topLayer(box)) break;
      const style = getComputedStyle(box);
      if (box.hasAttribute(LIFT)) boxes.push(box);
      else if (style.zIndex === "auto" && trapsPanels(style)) {
        box.setAttribute(LIFT, style.position === "static" ? "static" : "");
        boxes.push(box);
      }
      if (style.position === "fixed") break;
    }
    if (!boxes.length) return;
    lifted.set(panel, boxes);
    watch.observe(panel, { attributes: true, attributeFilter: ["hidden"] });
  }

  function fit(panel, { gutter = viewportGutter(), anchor, flip = false } = {}) {
    if (!panel) return { shift: 0, below: true };
    lift(panel);
    panel.style.setProperty("--float-shift-x", "0px");
    const r = layoutRect(panel);
    const vw = document.documentElement.clientWidth;
    let shift = 0;
    if (r.right > vw - gutter) shift = vw - gutter - r.right;
    if (r.left + shift < gutter) shift = gutter - r.left;
    if (shift) panel.style.setProperty("--float-shift-x", `${Math.round(shift)}px`);
    else panel.style.removeProperty("--float-shift-x");
    let below = true;
    if (flip && anchor) {
      const a = anchor.getBoundingClientRect();
      const vh = document.documentElement.clientHeight;
      const roomBelow = vh - a.bottom;
      const roomAbove = a.top;
      // An anchor outside the viewport (a panel rendered open far down a
      // page, fitted on load) has no meaningful room either way: stay below.
      const onScreen = a.bottom > 0 && a.top < vh;
      if (onScreen && r.height + gutter > roomBelow && roomAbove > roomBelow) below = false;
    }
    return { shift, below };
  }

  /** In the top layer, a fixed element's containing block is the viewport whatever its ancestors do. */
  function topLayer(el) {
    try {
      return el.matches(":popover-open, :modal");
    } catch {
      return false; // a browser without either selector has no top layer to be in
    }
  }

  /**
   * Where `left: 0; top: 0` puts a fixed panel, in viewport coordinates:
   * (0, 0) on the viewport, the block's corner under a transformed (or
   * filtered, contained…) ancestor. Measured with an empty probe beside
   * the panel, so the panel's own transform (its enter animation, a
   * `translate` shift) never enters the sum.
   */
  function frameOrigin(panel) {
    const parent = panel.parentElement;
    if (!parent || topLayer(panel)) return { x: 0, y: 0 };
    const probe = document.createElement("span");
    probe.setAttribute("aria-hidden", "true");
    for (
      const [k, v] of [["position", "fixed"], ["left", "0"], ["top", "0"], ["width", "0"], ["height", "0"], [
        "visibility",
        "hidden",
      ]]
    ) probe.style.setProperty(k, v);
    parent.insertBefore(probe, panel);
    const r = probe.getBoundingClientRect();
    probe.remove();
    return { x: r.left, y: r.top };
  }

  function place(anchor, panel, { side = "bottom", align = "center", offset = 8, gutter = viewportGutter() } = {}) {
    if (!anchor || !panel) return;
    lift(panel);
    const a = anchor.getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    const vh = document.documentElement.clientHeight;
    // Layout sizes: a transform (the enter animation's scale) never changes them.
    const w = panel.offsetWidth;
    const h = panel.offsetHeight;
    const style = getComputedStyle(panel);
    const rtl = style.direction === "rtl";
    const vertical = side === "top" || side === "bottom";
    // The room sideways: the viewport, or the open drawer the panel hangs in,
    // whose transform makes it the panel's frame and whose overflow clips it.
    const drawer = style.position === "fixed" ? panel.closest(".sidebar.is-open") : null;
    const box = drawer && getComputedStyle(drawer).transform !== "none" ? drawer.getBoundingClientRect() : null;
    const from = Math.max(0, box?.left ?? 0) + gutter;
    const to = Math.min(vw, box?.right ?? vw) - gutter;

    let s = side;
    if (s === "bottom" && a.bottom + offset + h > vh - gutter && a.top - offset - h >= gutter) s = "top";
    else if (s === "top" && a.top - offset - h < gutter && a.bottom + offset + h <= vh - gutter) s = "bottom";
    else if (s === "right" && a.right + offset + w > vw - gutter && a.left - offset - w >= gutter) s = "left";
    else if (s === "left" && a.left - offset - w < gutter && a.right + offset + w <= vw - gutter) s = "right";

    let left;
    let top;
    if (vertical) {
      top = s === "bottom" ? a.bottom + offset : a.top - offset - h;
      const startEdge = rtl ? a.right - w : a.left;
      const endEdge = rtl ? a.left : a.right - w;
      left = align === "start" ? startEdge : align === "end" ? endEdge : a.left + a.width / 2 - w / 2;
      left = Math.max(from, Math.min(left, to - w));
    } else {
      left = s === "right" ? a.right + offset : a.left - offset - w;
      top = align === "start" ? a.top : align === "end" ? a.bottom - h : a.top + a.height / 2 - h / 2;
      top = Math.max(gutter, Math.min(top, vh - gutter - h));
    }
    // left/top count from the panel's containing block, not the viewport.
    const origin = style.position === "fixed" ? frameOrigin(panel) : { x: 0, y: 0 };
    panel.style.left = `${Math.round(left - origin.x)}px`;
    panel.style.top = `${Math.round(top - origin.y)}px`;
    panel.setAttribute("data-side", s);
    // Where the anchor's centre falls along the panel, for an arrow.
    const centre = vertical ? a.left + a.width / 2 - left : a.top + a.height / 2 - top;
    panel.style.setProperty("--float-anchor", `${Math.round(centre)}px`);
    return s;
  }

  function follow(anchor, panel, opts) {
    const update = () => place(anchor, panel, opts);
    // A size change is placed on the next frame, never inside the
    // observer's own delivery: moving a shrink-to-fit fixed panel can
    // change its width, which WebKit reports as a ResizeObserver loop.
    let frame = 0;
    const later = () => {
      if (!frame) {
        frame = requestAnimationFrame(() => {
          frame = 0;
          update();
        });
      }
    };
    update();
    addEventListener("scroll", update, { capture: true, passive: true });
    addEventListener("resize", update, { passive: true });
    // A bar that slid in with a transform has come to rest (or dropped the
    // transform, and with it the containing block the panel was placed in).
    addEventListener("transitionend", later, { capture: true, passive: true });
    addEventListener("animationend", later, { capture: true, passive: true });
    const observer = new ResizeObserver(later);
    observer.observe(panel);
    if (anchor) observer.observe(anchor);
    return () => {
      removeEventListener("scroll", update, { capture: true });
      removeEventListener("resize", update);
      removeEventListener("transitionend", later, { capture: true });
      removeEventListener("animationend", later, { capture: true });
      observer.disconnect();
      cancelAnimationFrame(frame);
      frame = 0;
    };
  }

  function clear(panel) {
    if (!panel) return;
    panel.style.removeProperty("left");
    panel.style.removeProperty("top");
    panel.style.removeProperty("--float-shift-x");
    panel.style.removeProperty("--float-anchor");
    panel.removeAttribute("data-side");
  }

  /*
   * `uiFloat.escape(anchor, panel, opts)` — for an absolutely positioned
   * panel whose anchor sits in a scroll box (a table, or [data-dropdown-clip]),
   * which would clip it: while open the panel is fixed and follows its anchor,
   * and `onLeave` runs once the anchor scrolls out of the box. Does nothing
   * anywhere else — unless `within` names the box that clips it (the picker
   * shell, shared/js/picker.js, finds one: a modal dialog, an accordion
   * panel, any scroll box) — and returns whether it escaped.
   * `restore(panel)` undoes it. `uiFloat.rect(panel)` is the panel's laid-out
   * box, its enter animation seeked to the end.
   */
  const CLIPPERS = ".data-table__scroll, [data-dropdown-clip]";
  const escaped = new WeakMap();
  function restore(panel) {
    if (!panel || !escaped.has(panel)) return;
    escaped.get(panel)();
    escaped.delete(panel);
    panel.classList.remove("float-escaped");
    panel.style.removeProperty("min-width");
    clear(panel);
  }
  function escape(anchor, panel, { side = "bottom", align = "start", offset = 4, onLeave, within = null } = {}) {
    restore(panel);
    const clip = anchor?.closest(CLIPPERS) ?? within;
    if (!clip) return false;
    panel.classList.add("float-escaped");
    panel.style.minWidth = `${anchor.offsetWidth}px`;
    const stop = follow(anchor, panel, { side, align, offset });
    const check = () => {
      const c = clip.getBoundingClientRect();
      const a = anchor.getBoundingClientRect();
      if (!anchor.isConnected) restore(panel);
      else if (a.bottom < c.top || a.top > c.bottom || a.right < c.left || a.left > c.right) onLeave?.();
    };
    addEventListener("scroll", check, { capture: true, passive: true });
    escaped.set(panel, () => {
      stop();
      removeEventListener("scroll", check, { capture: true });
    });
    return true;
  }

  globalThis.uiFloat = { fit, place, follow, clear, escape, restore, rect: layoutRect };
})();
