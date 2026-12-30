/*
 * Split pane: the stylesheet gives `[data-split-pane]` the share in
 * `data-split-initial` (a percent, kept between `data-split-min` and
 * `data-split-max`); this writes `--split-start` (CSSOM) for the value
 * stored under `data-split-storage` in localStorage, and
 * `[data-split-separator]` changes it by pointer drag (pointer capture),
 * ← → / ↑ ↓ (2% a step, Shift 10%), Home / End (min / max), and Enter or a
 * double-click (back to the initial share).
 *
 * `aria-valuenow` is the share the first pane really has: where
 * `--split-min-start` (its least width) holds it wider than the share
 * asked for, that one, and `aria-valuemin` says the same. Both follow the
 * box when it is resized. The share asked for is what is stored, so the
 * pane is back to it once there is room.
 *
 * @event split-pane:change { value }: on the root when a person has moved the
 *   divider; the first pane's size in percent
 */
(() => {
  const ROOT = "[data-split-pane]";
  const num = (el, name, fallback) => {
    const v = Number(el.getAttribute(name));
    return Number.isFinite(v) && el.hasAttribute(name) ? v : fallback;
  };
  const min = (root) => num(root, "data-split-min", 20);
  const max = (root) => num(root, "data-split-max", 80);
  const initial = (root) => num(root, "data-split-initial", 50);
  const clamp = (root, value) => Math.min(max(root), Math.max(min(root), value));

  function stored(root) {
    const key = root.getAttribute("data-split-storage");
    if (!key) return null;
    try {
      const v = Number(localStorage.getItem(key));
      return v > 0 ? v : null;
    } catch {
      return null;
    }
  }

  function store(root, value) {
    const key = root.getAttribute("data-split-storage");
    if (!key) return;
    try {
      localStorage.setItem(key, String(Math.round(value * 10) / 10));
    } catch {
      // Storage unavailable: the position lasts for the page.
    }
  }

  const isVertical = (root) => root.classList.contains("split-pane--vertical");

  /** The first pane's least size (`--split-min-start`), as a share of the box. */
  function least(root) {
    const pane = root.querySelector(":scope > .split-pane__pane--start");
    const size = isVertical(root) ? root.clientHeight : root.clientWidth;
    if (!pane || !size) return 0;
    const css = getComputedStyle(pane)[isVertical(root) ? "minHeight" : "minWidth"];
    const n = parseFloat(css) || 0;
    return Math.min(100, css.endsWith("%") ? n : (n / size) * 100);
  }

  /** The share asked for: what was last written, else the initial one. */
  const asked = (root) => {
    const written = parseFloat(root.style.getPropertyValue("--split-start"));
    return clamp(root, Number.isFinite(written) ? written : initial(root));
  };
  /** The share the first pane has. */
  const current = (root) => Math.max(least(root), asked(root));

  /** Tells the divider's value and limits as they are now. */
  function say(root) {
    const sep = root.querySelector(":scope > [data-split-separator]");
    if (!sep) return;
    const floor = least(root);
    const values = {
      "aria-valuenow": Math.max(floor, asked(root)),
      "aria-valuemin": Math.max(floor, min(root)),
      "aria-valuemax": Math.max(floor, max(root)),
    };
    for (const [name, value] of Object.entries(values)) sep.setAttribute(name, String(Math.round(value)));
  }

  function set(root, value, persist) {
    value = clamp(root, value);
    root.style.setProperty("--split-start", `${value}%`);
    say(root);
    if (persist) {
      store(root, value);
      root.dispatchEvent(new CustomEvent("split-pane:change", { bubbles: true, detail: { value: current(root) } }));
    }
  }

  // Attributes only, so a resize it reports never causes another.
  const resized = new ResizeObserver((entries) => entries.forEach(({ target }) => say(target)));

  function init(root) {
    if (root.hasAttribute("data-split-ready")) return;
    root.setAttribute("data-split-ready", "");
    set(root, stored(root) ?? initial(root), false);
    resized.observe(root);
  }

  document.addEventListener("pointerdown", (event) => {
    const sep = event.target.closest?.("[data-split-separator]");
    if (!sep || event.button !== 0) return;
    const root = sep.closest(ROOT);
    if (!root) return;
    event.preventDefault();
    sep.setPointerCapture(event.pointerId);
    sep.classList.add("is-dragging");
    root.classList.add("is-dragging");
    const vertical = isVertical(root);
    const rtl = getComputedStyle(root).direction === "rtl";
    const box = root.getBoundingClientRect();
    let moved = false;
    const move = (e) => {
      if (e.pointerId !== event.pointerId) return;
      moved = true;
      let pct;
      if (vertical) pct = ((e.clientY - box.top) / box.height) * 100;
      else {
        pct = ((e.clientX - box.left) / box.width) * 100;
        if (rtl) pct = 100 - pct;
      }
      set(root, pct, false);
    };
    const up = (e) => {
      if (e.pointerId !== event.pointerId) return;
      sep.removeEventListener("pointermove", move);
      sep.removeEventListener("pointerup", up);
      sep.removeEventListener("pointercancel", up);
      sep.classList.remove("is-dragging");
      root.classList.remove("is-dragging");
      if (moved) set(root, asked(root), true);
    };
    sep.addEventListener("pointermove", move);
    sep.addEventListener("pointerup", up);
    sep.addEventListener("pointercancel", up);
  });

  document.addEventListener("dblclick", (event) => {
    const sep = event.target.closest?.("[data-split-separator]");
    const root = sep?.closest(ROOT);
    if (!root) return;
    set(root, initial(root), true);
  });

  document.addEventListener("keydown", (event) => {
    const sep = event.target.closest?.("[data-split-separator]");
    const root = sep?.closest(ROOT);
    if (!root) return;
    const { uiKeys } = globalThis;
    const by = uiKeys.step(event, { axis: isVertical(root) ? "y" : "x", within: root });
    const end = uiKeys.edge(event);
    let next;
    if (by) next = current(root) + by * (event.shiftKey ? 10 : 2);
    else if (end) next = end === "first" ? min(root) : max(root);
    else if (event.key === "Enter") next = initial(root);
    else return;
    event.preventDefault();
    set(root, next, true);
  });

  globalThis.uiInit(ROOT, init);
})();
