/*
 * Open layers: one stack for the floating panels a component opens (a
 * popover, a date or time picker, a colour picker, a dropdown, a context
 * menu). Each used to carry its own outside-click and Escape handling, and
 * they disagreed: some closed every open panel on Escape, some only their
 * own, some stopped the event and some did not.
 *
 *   uiLayer.open(panel, { close, trigger?, inside?, dismiss? })
 *     A panel that just opened goes on top of the stack. `close(reason)`
 *     is the component's own close; it is called with "outside" or
 *     "escape". `trigger` counts as inside the layer and gets focus back
 *     after an Escape; `inside` lists more elements that count as inside
 *     (the component's root). `dismiss: "pointerdown"` closes on the press
 *     rather than the click (a context menu).
 *   uiLayer.closed(panel)
 *     The component closed it itself (a pick, its trigger): off the stack.
 *
 * A click outside a layer closes it — unless the click landed in a layer
 * opened above it (a colour picker inside a popover keeps the popover).
 * Escape closes one layer — the topmost one holding focus (two popovers
 * rendered open are not nested; Escape inside the first closes the
 * first), or a layer opened from inside that one, else the top one — and
 * only when nothing handled the key first: the listener is on `window`, after every document listener, so a
 * combobox list open inside a popover closes before the popover does. The
 * key is then consumed, so a <dialog> around the panel stays open.
 *
 * While a modal <dialog> is open the page behind it is inert, so only the
 * layers inside that dialog count: Escape with none of them open is left to
 * the dialog (its native cancel closes it), a click in the dialog is not
 * "outside" a layer behind it, and those layers wait until it closes.
 */
(() => {
  const stack = [];

  // A panel swapped out, or hidden by something other than its component
  // (a trigger handled by toggle.js), is no longer open.
  const prune = () => {
    for (let i = stack.length - 1; i >= 0; i--) {
      const { panel } = stack[i];
      if (!panel.isConnected || panel.hidden) stack.splice(i, 1);
    }
  };
  const indexOf = (panel) => stack.findIndex((layer) => layer.panel === panel);
  // The modal dialog on top: the one holding focus, else the last open one.
  const modal = () => {
    try {
      const focused = document.activeElement?.closest?.("dialog:modal");
      if (focused) return focused;
      const all = document.querySelectorAll("dialog:modal");
      return all[all.length - 1] ?? null;
    } catch {
      return null; // no :modal support: every layer counts, as before
    }
  };
  // The layers a key or a click may reach: all of them, or those inside the open modal.
  const reachable = () => {
    const top = modal();
    return top ? stack.filter((layer) => top.contains(layer.panel)) : stack.slice();
  };
  const holds = (layer, node) =>
    layer.panel.contains(node) || !!layer.trigger?.contains(node) || layer.inside.some((el) => el?.contains(node));

  function open(panel, { close, trigger = null, inside = [], dismiss = "click" } = {}) {
    if (!panel || typeof close !== "function") return;
    const i = indexOf(panel);
    if (i >= 0) stack.splice(i, 1);
    stack.push({ panel, close, trigger, inside, dismiss });
  }

  function closed(panel) {
    const i = indexOf(panel);
    if (i >= 0) stack.splice(i, 1);
  }

  function dismiss(event, kind) {
    prune();
    const layers = reachable();
    if (!layers.length) return;
    const node = event.target;
    // From the top down: a press inside a layer keeps it and every layer
    // under it (they opened it); the layers above it it is outside of close.
    let kept = false;
    for (const layer of layers.reverse()) {
      if (kept || holds(layer, node)) {
        kept = true;
        continue;
      }
      if (layer.dismiss !== kind) continue;
      closed(layer.panel);
      layer.close("outside");
    }
  }
  // Capture: before a component's own click handler can open another
  // layer, or stop the event.
  addEventListener("pointerdown", (event) => dismiss(event, "pointerdown"), true);
  addEventListener("click", (event) => dismiss(event, "click"), true);

  addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || event.defaultPrevented) return;
    prune();
    const layers = reachable();
    if (!layers.length) return;
    const focus = document.activeElement;
    let i = layers.findLastIndex((l) => focus && holds(l, focus));
    if (i < 0) i = layers.length - 1;
    // A layer opened from inside that one (a picker in a popover) first.
    for (let j = layers.length - 1; j > i; j--) {
      if (holds(layers[i], layers[j].panel)) {
        i = j;
        break;
      }
    }
    const layer = layers[i];
    event.preventDefault();
    event.stopPropagation();
    closed(layer.panel);
    const lost = !focus || focus === document.body || holds(layer, focus);
    layer.close("escape");
    if (lost && layer.trigger?.isConnected) layer.trigger.focus({ preventScroll: true });
  });

  globalThis.uiLayer = { open, closed, isOpen: (panel) => indexOf(panel) >= 0 };
})();
