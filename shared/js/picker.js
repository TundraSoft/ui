/*
 * The picker shell: what every field with a floating panel shares — the
 * Select and Combobox lists, the date, month, time and colour pickers, and
 * through them the DateTimePicker — so each one flips, fits the viewport,
 * escapes a clipping box, stacks and takes focus the same way.
 *
 *   uiPicker.open(root, {
 *     panel, trigger?, anchor?, focus?, close?, openClass?, aboveClass?,
 *     align?, offset?, inside?, layer?
 *   })
 *     Shows `panel` (cancelling an exit still running), marks the root
 *     open — `data-picker-open`, the one hook a container keys off (the
 *     Modal's and the Sheet's "let an open panel spill out" rules), plus
 *     the component's own `openClass` — and sets `aria-expanded` on the
 *     trigger. Then it places the panel:
 *       1. in a table's scroll box or `[data-dropdown-clip]` it escapes
 *          (uiFloat.escape: fixed, following the `anchor`, flipping on its
 *          own, closing when the anchor scrolls out of the box);
 *       2. anywhere else it stays where the stylesheet puts it, is nudged
 *          back inside the viewport sideways (`--float-shift-x`, applied
 *          by the panel's CSS through `translate`) and, when there is more
 *          room above the anchor than the panel needs below, the root gets
 *          `aboveClass` (the component's CSS opens the panel upwards);
 *       3. if a box around it would still clip it — a modal dialog, an
 *          accordion's panel, any scroll box — it escapes that box too.
 *     With `close`, the panel joins the open layers (uiLayer: an outside
 *     click and Escape call `close(reason)`; `layer: false` for a list
 *     that handles both itself). `focus` gets focus without scrolling the
 *     page.
 *
 *   uiPicker.close(root, { panel, trigger?, openClass?, aboveClass?,
 *     refocus?, animate? })
 *     Off the layers, the root no longer open, the panel leaves through
 *     its exit animation (uiMotion.exit) and is put back where it came
 *     from; `refocus` returns focus to the trigger, without scrolling.
 *
 *   uiPicker.place(root, options)  places an open panel again (its content
 *     changed size: a month with six weeks, a filtered list).
 *   uiPicker.isOpen(root)
 *   uiPicker.step(index, count, key, page = 10)
 *     The list keys every picker shares: ↑/↓ one, Home/End the ends,
 *     PageUp/PageDown `page` rows — clamped. undefined for any other key.
 *
 *   uiPicker.clearable(selector, { button, clear, off?, focus? })
 *     The × that empties a field (ClearButton, shared/clear.ts), found by
 *     its own hook (`button`). A click on one that is not disabled, in a
 *     field that is not `off(root)`, calls `clear(root)`: the picker empties
 *     itself, fires what a pick fires and closes; then the element
 *     `focus(root)` gives has focus, without scrolling. A picker whose focus
 *     must move before its events (Combobox) leaves `focus` out.
 *     Returns show(root, filled): the × shows while the field is filled and
 *     neither it nor the field is off. Call it whenever the value changed.
 *     Each call adds its own click listener, so two scripts that share a
 *     button (a DateTimePicker around a DatePicker) act in the order they
 *     registered.
 *
 *   uiPicker.left(root, event)
 *     Where a `focusout` took the focus: "" while it stays in the picker —
 *     also when it went nowhere because a button of the picker was pressed
 *     (Safari focuses no pressed button) — "on" to another control, "away"
 *     to nothing or to a box around the picker, such as a <dialog>.
 *   uiPicker.movedOn(selector, run)
 *     run(root, event) once focus moved on to another control: what closes
 *     a floating panel. "away" is the outside click's to answer: a press on
 *     an option or a day does just that before its click lands.
 *
 *   uiPicker.blocked(root, trigger)
 *     May the picker not open? Its trigger is disabled, or the root is
 *     read-only. Every way of opening asks it before doing anything, and
 *     `open` itself refuses to show a hidden panel then.
 *
 *   uiPicker.keep(input)
 *     The native field of a picker, once the script holds its value: what
 *     it was rendered with is kept in `data-initial` (a form reset goes back
 *     to it: a hidden input's value is its attribute), and the field becomes
 *     a hidden input, because one hidden with constraints on could block a
 *     submit with nothing to show. A required picker's reporting field
 *     (`data-validate-proxy`) stays as it is, for the browser to check. True
 *     when it was turned.
 *
 * The keys every picker shares are here too: Alt+↑ closes an open one with
 * focus back on its field, and Alt+↓ opens a date, month or colour picker
 * from its trigger button (↓ alone as well, for the colour picker). The
 * lists and the time picker, whose fields take typing, open on Alt+↓
 * themselves.
 *
 * The z-index every open panel and its root take is `--z-popover`, above
 * a sticky header, a save bar or a phone tab bar (`--z-sticky`); each
 * component's stylesheet says so on its own rules.
 */
(() => {
  const OPEN = "data-picker-open";

  /** The boxes around `el` that clip what overflows them, nearest first (not the page itself). */
  function* clippers(el) {
    for (let node = el?.parentElement; node; node = node.parentElement) {
      if (node === document.body || node === document.documentElement) return;
      const style = getComputedStyle(node);
      if (style.overflowX !== "visible" || style.overflowY !== "visible") yield node;
      // Nothing above a fixed box clips what is inside it.
      if (style.position === "fixed") return;
    }
  }

  /**
   * Does `box` cut off part of the panel? Only on an axis it clips (a page
   * region that clips sideways, `overflow-x: clip`, leaves a panel free to
   * hang below it); its padding box, a pixel of slack.
   */
  function cutBy(panel, box) {
    const r = globalThis.uiFloat.rect(panel);
    const b = box.getBoundingClientRect();
    const style = getComputedStyle(box);
    const left = b.left + box.clientLeft;
    const top = b.top + box.clientTop;
    const x = style.overflowX !== "visible" && (r.left < left - 1 || r.right > left + box.clientWidth + 1);
    const y = style.overflowY !== "visible" && (r.top < top - 1 || r.bottom > top + box.clientHeight + 1);
    return x || y;
  }

  const placed = new WeakMap();

  function place(root, o) {
    const float = globalThis.uiFloat;
    const { panel, aboveClass } = o;
    const anchor = o.anchor ?? o.trigger ?? root;
    if (!panel) return;
    float.restore(panel);
    float.clear(panel);
    if (aboveClass) root.classList.remove(aboveClass);
    const leave = () => o.close?.("leave");
    const escape = (within) =>
      float.escape(anchor, panel, { align: o.align ?? "start", offset: o.offset ?? 4, onLeave: leave, within });
    // In a table's scroll box or [data-dropdown-clip], uiFloat escapes on its own.
    if (escape(null)) return;
    const fit = float.fit(panel, { anchor, flip: true });
    if (!fit.below && aboveClass) {
      root.classList.add(aboveClass);
      float.fit(panel); // the shift, measured where the panel now is
    }
    for (const box of clippers(root)) {
      if (!cutBy(panel, box)) continue;
      if (aboveClass) root.classList.remove(aboveClass);
      float.clear(panel);
      escape(box);
      return;
    }
  }

  function open(root, o) {
    const { panel, trigger } = o;
    if (!root || !panel || (panel.hidden && blocked(root, trigger))) return;
    globalThis.uiMotion.cancelExit(panel);
    panel.hidden = false;
    root.setAttribute(OPEN, "");
    if (o.openClass) root.classList.add(o.openClass);
    trigger?.setAttribute("aria-expanded", "true");
    placed.set(root, o);
    place(root, o);
    if (o.close && o.layer !== false) {
      globalThis.uiLayer.open(panel, { trigger, inside: [root, ...(o.inside ?? [])], close: o.close });
    }
    o.focus?.focus({ preventScroll: true });
  }

  function close(root, o) {
    const { panel, trigger } = o;
    if (!root || !panel) return;
    const was = root.hasAttribute(OPEN) && !panel.hidden;
    globalThis.uiLayer.closed(panel);
    root.removeAttribute(OPEN);
    if (o.openClass) root.classList.remove(o.openClass);
    trigger?.setAttribute("aria-expanded", "false");
    placed.delete(root);
    const done = () => {
      panel.hidden = true;
      globalThis.uiFloat.restore(panel);
      globalThis.uiFloat.clear(panel);
      if (o.aboveClass && !root.hasAttribute(OPEN)) root.classList.remove(o.aboveClass);
    };
    if (was && o.animate !== false) globalThis.uiMotion.exit(panel, done);
    else done();
    if (o.refocus && trigger?.isConnected) trigger.focus({ preventScroll: true });
  }

  function step(index, count, key, page = 10) {
    if (!count) return undefined;
    const last = count - 1;
    const from = index < 0 ? -1 : index;
    switch (key) {
      case "ArrowDown":
        return Math.min(last, from + 1);
      case "ArrowUp":
        return from < 0 ? last : Math.max(0, from - 1);
      case "Home":
        return 0;
      case "End":
        return last;
      case "PageDown":
        return Math.min(last, Math.max(0, from) + page);
      case "PageUp":
        return Math.max(0, (from < 0 ? last : from) - page);
      default:
        return undefined;
    }
  }

  function keep(input) {
    const { value } = input;
    if (!input.hasAttribute("data-initial")) input.setAttribute("data-initial", value);
    if (input.type === "hidden" || input.hasAttribute("data-validate-proxy")) return false;
    input.type = "hidden";
    input.value = value;
    return true;
  }

  const READONLY = "[data-datepicker-readonly], [data-monthpicker-readonly], [data-timepicker-readonly]";
  const blocked = (root, trigger) => !!trigger?.disabled || root.matches(READONLY);

  function left(root, event) {
    const to = event.relatedTarget;
    if (to ? root.contains(to) : globalThis.uiPointer.pressedIn(root)) return "";
    return to && !to.contains(root) ? "on" : "away";
  }

  function movedOn(selector, run) {
    document.addEventListener("focusout", (event) => {
      const root = event.target.closest?.(selector);
      if (root && left(root, event) === "on") run(root, event);
    });
  }

  function clearable(selector, { button, clear, off, focus }) {
    const stopped = (x, root) => x.disabled || !!off?.(root);
    document.addEventListener("click", (event) => {
      const x = event.target.closest?.(button);
      const root = x?.closest(selector);
      if (!root || stopped(x, root)) return;
      clear(root);
      focus?.(root)?.focus({ preventScroll: true });
    });
    return (root, filled) => {
      const x = root.querySelector(button);
      if (x) x.hidden = !filled || stopped(x, root);
    };
  }

  const TRIGGER = "[data-datepicker-trigger], [data-monthpicker-trigger], [data-color-picker-trigger]";
  // Registered before any picker's own listener, which then finds the key handled.
  document.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const from = event.target instanceof Element ? event.target : null;
    if (event.altKey && event.key === "ArrowUp") {
      const root = from?.closest(`[${OPEN}]`);
      const o = placed.get(root);
      if (!o?.close) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      o.close("escape");
      const now = document.activeElement;
      if (!now || now === document.body || o.panel.contains(now)) globalThis.uiFocus.to(o.trigger);
      return;
    }
    if (event.key !== "ArrowDown") return;
    const trigger = from?.closest(TRIGGER);
    if (!trigger || trigger.disabled || trigger.getAttribute("aria-expanded") === "true") return;
    if (!event.altKey && !trigger.matches("[data-color-picker-trigger]")) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    trigger.click();
  });

  globalThis.uiPicker = {
    open,
    close,
    place: (root, o) => place(root, o ?? placed.get(root) ?? {}),
    isOpen: (root) => !!root?.hasAttribute(OPEN),
    step,
    clearable,
    left,
    movedOn,
    blocked,
    keep,
  };
})();
