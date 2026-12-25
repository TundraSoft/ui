/*
 * BeforeAfter ([data-before-after]):
 * - The range is the control. Its value (the divider's distance from the
 *   start edge, 0–100) goes to `--before-after-pos` on the root through the
 *   CSSOM, and its `aria-valuetext` follows from `data-label-value`
 *   ("{after}% after").
 * - Pointer: pressing anywhere on the pictures moves the divider there and
 *   a drag follows (pointer capture, the root gets `.is-pressed`). A mouse
 *   or pen starts at once; a finger only once it has moved 4px along the
 *   divider's axis, so a scroll across the picture still scrolls the page
 *   (touch-action leaves the other axis to the browser), and a tap moves
 *   the divider to where it landed. A second finger is ignored.
 * - Keyboard: the range's own keys. A vertical one is remapped so ↓ and →
 *   move the divider down (a native range would move it up).
 * - Right to left: the range starts at the right, and so does the divider.
 */
(() => {
  const THRESHOLD = 4;
  const paints = new WeakMap(); // root → draws the divider where the range stands
  globalThis.uiReset("[data-before-after]", (root) => paints.get(root)?.());

  function setup(root) {
    const range = root.querySelector(".before-after__range");
    if (!range) return;
    const vertical = root.classList.contains("before-after--vertical");
    const template = range.getAttribute("data-label-value") || "{after}% after";
    const rtl = () => getComputedStyle(root).direction === "rtl";

    const paint = () => {
      const at = Number(range.value);
      root.style.setProperty("--before-after-pos", `${at}%`);
      range.setAttribute(
        "aria-valuetext",
        globalThis.uiFormat.fill(template, { after: 100 - at, before: at }),
      );
    };
    const set = (value, type) => {
      const next = String(globalThis.uiFormat.clamp(Math.round(value), 0, 100));
      if (next === range.value && type === "input") return;
      range.value = next;
      paint();
      range.dispatchEvent(new Event(type, { bubbles: true }));
    };

    range.addEventListener("input", paint);
    paints.set(root, paint);
    paint();

    if (vertical) {
      range.addEventListener("keydown", (event) => {
        const by = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1, PageDown: 10, PageUp: -10 }[event.key];
        if (by === undefined) return;
        event.preventDefault();
        set(Number(range.value) + by, "input");
        range.dispatchEvent(new Event("change", { bubbles: true }));
      });
    }

    const at = (event) => {
      const box = root.getBoundingClientRect();
      if (vertical) return ((event.clientY - box.top) / box.height) * 100;
      const x = rtl() ? box.right - event.clientX : event.clientX - box.left;
      return (x / box.width) * 100;
    };

    let drag = null;
    const begin = (event) => {
      drag.active = true;
      root.classList.add("is-pressed");
      try {
        root.setPointerCapture(event.pointerId);
      } catch { /* the pointer is gone */ }
      set(at(event), "input");
    };
    const finish = (event, released) => {
      if (!drag || event.pointerId !== drag.id) return;
      const was = drag;
      drag = null;
      root.classList.remove("is-pressed");
      if (released && !was.active) set(at(event), "input");
      if (released || was.active) range.dispatchEvent(new Event("change", { bubbles: true }));
    };

    root.addEventListener("pointerdown", (event) => {
      if (drag || !event.isPrimary || (event.pointerType === "mouse" && event.button !== 0)) return;
      if (event.target.closest?.("a[href], button, input:not(.before-after__range), select, textarea")) return;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, active: false };
      range.focus({ preventScroll: true });
      if (event.pointerType !== "touch") {
        event.preventDefault();
        begin(event);
      }
    });
    root.addEventListener("pointermove", (event) => {
      if (!drag || event.pointerId !== drag.id) return;
      if (drag.active) {
        set(at(event), "input");
        return;
      }
      const along = vertical ? event.clientY - drag.y : event.clientX - drag.x;
      const across = vertical ? event.clientX - drag.x : event.clientY - drag.y;
      if (Math.abs(along) >= THRESHOLD && Math.abs(along) > Math.abs(across)) begin(event);
    });
    root.addEventListener("pointerup", (event) => finish(event, true));
    root.addEventListener("pointercancel", (event) => finish(event, false));
    // Only the root's own capture: a finger starts captured by the range it
    // landed on, and that one's loss (as the drag takes the capture over)
    // bubbles up here.
    root.addEventListener("lostpointercapture", (event) => {
      if (event.target === root && drag?.active && event.pointerId === drag.id) finish(event, false);
    });
  }

  globalThis.uiInit("[data-before-after]", setup);
})();
