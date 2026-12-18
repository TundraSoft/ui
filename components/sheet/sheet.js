/*
 * Sheet: [data-sheet-open="#id"] opens a native <dialog class="sheet">
 * with showModal() (focus trap + ::backdrop for free) and
 * [data-sheet-close] closes it. The backdrop, Escape, the slide out
 * (sheet.css `.is-closing`) and focus going back to the opener are
 * shared/js/dialog.js (uiDialog).
 *
 * dialog[data-sheet-autoopen] (Sheet({ open })) opens on load and when a
 * swap brings it in, once per element.
 *
 * A bottom sheet (`.sheet--bottom`, or any sheet below 768px) can be
 * dragged down by its handle or header and let go: past a quarter of its
 * height, or flicked (uiSwipe's speed rule), it closes, sliding on from
 * where the finger left it; otherwise it settles back. Dragged up it gives
 * a little and resists. The panel moves by its `translate` (CSSOM), so the
 * slide keyframes, which move `transform`, compose with it.
 */
(() => {
  const { open, close, manage } = globalThis.uiDialog;
  manage("dialog[data-sheet]", { name: "sheet" });

  document.addEventListener("click", (event) => {
    const opener = event.target.closest?.("[data-sheet-open]");
    if (opener) {
      const dialog = globalThis.uiFind(opener.getAttribute("data-sheet-open"));
      if (dialog?.matches("dialog[data-sheet]")) {
        const panel = dialog.querySelector(".sheet__panel");
        if (panel && !dialog.open) reset(panel);
        open(dialog, opener);
      }
      return;
    }
    const closer = event.target.closest?.("[data-sheet-close]");
    if (closer) close(closer.closest("dialog[data-sheet]"));
  });

  const GRIP = ".sheet__handle, .sheet__header";
  const SKIP = "a, button, input, select, textarea, label, [contenteditable], [role=button]";
  const bottom = (dialog) => dialog.classList.contains("sheet--bottom") || matchMedia("(max-width: 767.98px)").matches;
  const reset = (panel) => {
    panel.style.removeProperty("translate");
    panel.style.removeProperty("transition");
    panel.classList.remove("is-dragging");
  };
  let drag = null;

  document.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || !event.isPrimary || drag) return;
    const grip = event.target.closest?.(GRIP);
    const dialog = grip?.closest("dialog[data-sheet]");
    if (!dialog?.open || event.target.closest(SKIP) || !bottom(dialog)) return;
    const panel = dialog.querySelector(".sheet__panel");
    if (!panel || globalThis.uiMotion?.isExiting(dialog)) return;
    drag = { dialog, panel, id: event.pointerId, x: event.clientX, y: event.clientY, moved: false, dy: 0, samples: [] };
  });

  document.addEventListener("pointermove", (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.moved) {
      if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
        drag = null; // sideways: not this gesture
        return;
      }
      if (Math.abs(dy) < 4) return;
      drag.moved = true;
      drag.height = drag.panel.offsetHeight || 1;
      reset(drag.panel);
      drag.panel.classList.add("is-dragging");
      try {
        drag.panel.setPointerCapture(event.pointerId);
      } catch { /* a synthetic pointer */ }
    }
    // Down follows the finger; up resists, more the further it goes.
    const offset = dy >= 0 ? dy : -Math.sqrt(-dy) * 2;
    drag.dy = dy;
    drag.panel.style.translate = `0 ${offset}px`;
    globalThis.uiSwipe?.track(drag.samples, dy);
  });

  function release(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const { dialog, panel, moved, dy, height, samples } = drag;
    drag = null;
    if (!moved) return;
    // The click that ends a drag is not a click on what is under it.
    const swallow = (e) => {
      if (panel.contains(e.target)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    document.addEventListener("click", swallow, { capture: true, once: true });
    setTimeout(() => document.removeEventListener("click", swallow, true), 0);
    panel.classList.remove("is-dragging");
    const v = globalThis.uiSwipe?.speed(samples) ?? 0;
    if (event.type !== "pointercancel" && (dy > height / 4 || (v > (globalThis.uiSwipe?.FLICK ?? 0.11) && dy > 16))) {
      close(dialog);
      return;
    }
    // Back where it rests, quickly.
    panel.style.transition = "translate var(--duration-base) var(--ease-out)";
    panel.style.translate = "0 0";
    const settle = () => reset(panel);
    panel.addEventListener("transitionend", settle, { once: true });
    setTimeout(settle, 300);
  }
  document.addEventListener("pointerup", release);
  document.addEventListener("pointercancel", release);

  // A closed sheet opens at rest next time, however it was closed.
  globalThis.uiInit("dialog[data-sheet]", (dialog) => {
    dialog.addEventListener("close", () => {
      const panel = dialog.querySelector(".sheet__panel");
      if (panel) reset(panel);
    });
  });

  globalThis.uiInit("dialog[data-sheet][data-sheet-autoopen]", (dialog) => {
    if (dialog.open || dialog.hasAttribute("data-sheet-autoopened")) return;
    dialog.setAttribute("data-sheet-autoopened", "");
    open(dialog);
  });
})();
