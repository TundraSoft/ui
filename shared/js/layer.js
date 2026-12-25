/*
 * Open layers: one stack for the floating panels a component opens (a
 * popover, a date or time picker, a colour picker, a dropdown, a context
 * menu), so outside clicks and Escape close them the same way everywhere.
 *
 *   uiLayer.open(panel, { close, trigger?, inside?, dismiss? })
 *     A panel that just opened goes on top of the stack. `close(reason)`
 *     is the component's own close; it is called with "outside" or
 *     "escape". `trigger` counts as inside the layer and gets focus back
 *     after an Escape, and after a press outside that focused nothing; `inside` lists more elements that count as inside
 *     (the component's root). `dismiss: "pointerdown"` closes on the press
 *     rather than the click (a context menu).
 *   uiLayer.transient(el, close, { trigger? })
 *     Something small that is open without being a panel (a swipe row's
 *     actions, an avatar fan-out, an action strip, a tip): Escape closes
 *     it, before the panel or the dialog around it, and nothing else about
 *     it changes — an outside click stays the component's own. `el` is the
 *     element that holds it (it must not be a panel of its own).
 *   uiLayer.closed(panel)
 *     The component closed it itself (a pick, its trigger): off the stack.
 *   uiLayer.triggerOf(node)
 *     The trigger of the nearest panel around `node` that was ever opened
 *     here, open still or not: where focus goes back to when `node`, an
 *     item of a menu that has since closed, cannot take it.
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
  const triggers = new WeakMap(); // panel → its trigger, kept after it closes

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
    const focused = document.activeElement?.closest?.("dialog:modal");
    if (focused) return focused;
    const all = document.querySelectorAll("dialog:modal");
    return all[all.length - 1] ?? null;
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
    closed(panel);
    stack.push({ panel, close, trigger, inside, dismiss });
    if (trigger) triggers.set(panel, trigger);
  }

  // `dismiss: "none"`: no press closes it here, nor does it keep a panel under it open.
  const transient = (el, close, { trigger = null } = {}) => open(el, { close, trigger, dismiss: "none" });

  function triggerOf(node) {
    for (let up = node?.parentElement; up; up = up.parentElement) if (triggers.has(up)) return triggers.get(up);
    return null;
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
    let trigger = null;
    for (const layer of layers.reverse()) {
      if (layer.dismiss === "none") continue;
      if (kept || holds(layer, node)) {
        kept = true;
        continue;
      }
      if (layer.dismiss !== kind) continue;
      closed(layer.panel);
      layer.close("outside");
      trigger = layer.trigger;
    }
    // A press on something that takes no focus left it nowhere: back to the
    // trigger, as Escape does. (Before the click, on a press, it is not known yet.)
    if (kind === "click" && document.activeElement === document.body && trigger?.isConnected) {
      trigger.focus({ preventScroll: true });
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

  globalThis.uiLayer = { open, transient, closed, triggerOf, isOpen: (panel) => indexOf(panel) >= 0 };
})();
