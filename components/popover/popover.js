/*
 * Popover: toggle on [data-popover-trigger]. An outside click or Escape
 * closes it through uiLayer (shared/js/layer.js): Escape the top open
 * panel only, focus back on its trigger.
 *
 * A trigger anywhere else on the page names its popover:
 * `[data-popover-trigger="#<panel id>"]` (the panel's id, Popover({ id })).
 * That panel is then placed `position: fixed` under that trigger and
 * follows it (`.popover__panel--detached`, uiFloat), so a trigger in a
 * table cell, a toolbar or a card opens one shared panel. It stands
 * elsewhere in the page, so opened from the keyboard it takes focus, Tab on
 * its trigger goes into it, and Tab past either end comes back out at the
 * trigger.
 *
 * Focus moving out of an open popover closes it (as Dropdown does): it
 * would cover what now has focus. A panel with no name of its own is named
 * by the trigger that opened it (`aria-labelledby`).
 *
 * @event popover:open { trigger }: on the root when its panel opens. One the
 *   server rendered open fires nothing until it closes
 * @event popover:close { trigger }: on the root when its panel closes, as its
 *   exit animation starts
 */
(() => {
  // uiFloat keeps the panel the same --space-4 off the viewport's edge as
  // the panel's own CSS clamp.
  const following = new WeakMap();
  const detachedTrigger = new WeakMap();
  /** The trigger that opened a popover: a detached one, else the popover's own. */
  const triggerOf = (pop) => detachedTrigger.get(pop) ?? pop.querySelector("[data-popover-trigger]");

  /** A dialog needs a name: its own, else its trigger's. */
  const named = new WeakSet();
  let ids = 0;
  function name(panel, trigger) {
    if (!trigger || (panel.hasAttribute("aria-label") || panel.hasAttribute("aria-labelledby")) && !named.has(panel)) {
      return;
    }
    if (!trigger.id) trigger.id = panel.id ? `${panel.id}-trigger${++ids}` : `ui-popover-trigger${++ids}`;
    panel.setAttribute("aria-labelledby", trigger.id);
    named.add(panel);
  }

  const openPops = new WeakSet();
  function setOpen(pop, on, opener) {
    const was = openPops.has(pop);
    turn(pop, on, opener);
    if (was === on || !pop.querySelector(".popover__panel")) return;
    if (on) openPops.add(pop);
    else openPops.delete(pop);
    pop.dispatchEvent(
      new CustomEvent(on ? "popover:open" : "popover:close", {
        bubbles: true,
        detail: { trigger: triggerOf(pop) ?? null },
      }),
    );
  }

  function turn(pop, on, opener) {
    const panel = pop.querySelector(".popover__panel");
    if (on && opener) {
      if (pop.contains(opener)) detachedTrigger.delete(pop);
      else detachedTrigger.set(pop, opener);
    }
    const trigger = triggerOf(pop);
    trigger?.setAttribute("aria-expanded", on);
    if (!panel) return;
    if (on) {
      globalThis.uiMotion.cancelExit(panel);
      pop.classList.remove("popover--above");
      panel.hidden = false;
      name(panel, trigger);
      const detached = trigger && !pop.contains(trigger);
      const inside = detached ? [pop, trigger] : [pop];
      globalThis.uiLayer.open(panel, { trigger, inside, close: () => setOpen(pop, false) });
      if (detached) {
        panel.classList.add("popover__panel--detached");
        following.get(panel)?.();
        following.set(panel, globalThis.uiFloat.follow(trigger, panel, { align: "center", offset: 8 }));
        return;
      }
      const escaped = globalThis.uiFloat.escape(trigger ?? pop, panel, {
        align: "center",
        offset: 8,
        onLeave: () => setOpen(pop, false),
      });
      if (escaped) return;
      // Keep it on screen: shifted sideways into the viewport, flipped
      // above the trigger when the room below runs out (shared/js/float.js).
      if (!globalThis.uiFloat.fit(panel, { anchor: trigger ?? pop, flip: true }).below) {
        pop.classList.add("popover--above");
      }
      return;
    }
    globalThis.uiLayer.closed(panel);
    following.get(panel)?.();
    following.delete(panel);
    globalThis.uiMotion.exit(panel, () => {
      panel.hidden = true;
      panel.classList.remove("popover__panel--detached");
      globalThis.uiFloat.restore(panel);
      globalThis.uiFloat.clear(panel);
      pop.classList.remove("popover--above");
    });
  }

  // Every open panel is fitted on load and after a swap (one rendered
  // `open` by the server never went through setOpen) and again across a
  // resize; a scroll is left alone (it is absolutely positioned, so it
  // moves with its trigger).
  function fitOpen() {
    document.querySelectorAll("[data-popover] .popover__panel:not([hidden], .float-escaped)").forEach((panel) => {
      const pop = panel.closest("[data-popover]");
      const fit = globalThis.uiFloat.fit(panel, {
        anchor: pop.querySelector("[data-popover-trigger]") ?? pop,
        flip: true,
      });
      pop.classList.toggle("popover--above", !fit.below);
    });
  }
  globalThis.uiInit.ready(fitOpen);
  addEventListener("load", fitOpen);
  document.addEventListener("rapid:swapped", fitOpen);
  addEventListener("resize", fitOpen, { passive: true });

  // A panel rendered `open` by the server joins the layers as it arrives.
  globalThis.uiInit("[data-popover] .popover__panel:not([hidden])", (panel) => {
    const pop = panel.closest("[data-popover]");
    const trigger = pop.querySelector("[data-popover-trigger]");
    name(panel, trigger);
    openPops.add(pop);
    globalThis.uiLayer.open(panel, { trigger, inside: [pop], close: () => setOpen(pop, false) });
  });

  document.addEventListener("click", (event) => {
    const trigger = event.target.closest?.("[data-popover-trigger]");
    if (!trigger) return;
    const ref = trigger.getAttribute("data-popover-trigger");
    const named = ref ? globalThis.uiFind(ref) : null;
    const pop = named?.closest("[data-popover]") ?? trigger.closest("[data-popover]");
    const panel = pop?.querySelector(".popover__panel");
    if (!panel) return;
    // Another trigger while it is open: move it there, not shut it.
    const moving = !panel.hidden && detachedTrigger.get(pop) !== trigger && !pop.contains(trigger);
    if (moving) {
      setOpen(pop, false);
      setOpen(pop, true, trigger);
    } else setOpen(pop, panel.hidden, trigger);
    // A click with no pointer behind it: the keyboard opened a panel that is
    // not next to its trigger, so focus goes there.
    if (event.detail === 0 && !panel.hidden && !pop.contains(trigger)) enter(panel);
  });

  /** Focus the first control in the panel, or the panel itself when it holds none. */
  function enter(panel) {
    if (!panel.hasAttribute("tabindex")) panel.setAttribute("tabindex", "-1");
    (globalThis.uiFocus.first(panel) ?? panel).focus({ preventScroll: true });
  }

  // Tab between a detached panel and its trigger, as if they were neighbours.
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Tab" || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const panel = event.target.closest?.(".popover__panel--detached");
    if (panel) {
      const list = globalThis.uiFocus.list(panel);
      const at = list.indexOf(event.target);
      const trigger = detachedTrigger.get(panel.closest("[data-popover]"));
      if (!trigger?.isConnected || (event.shiftKey ? at > 0 : at < list.length - 1)) return;
      trigger.focus({ preventScroll: true });
      // Forward, the browser goes on from the trigger; backward, it stops there.
      if (event.shiftKey) event.preventDefault();
      return;
    }
    const trigger = event.shiftKey ? null : event.target.closest?.("[data-popover-trigger]");
    if (!trigger) return;
    for (const open of document.querySelectorAll(".popover__panel--detached:not([hidden])")) {
      const pop = open.closest("[data-popover]");
      if (detachedTrigger.get(pop) !== trigger || pop.contains(trigger) || open.classList.contains("is-closing")) {
        continue;
      }
      event.preventDefault();
      enter(open);
      return;
    }
  });

  // Focus moved out of an open popover: close it. Focus going nowhere is
  // uiLayer's outside press to judge, and a dialog opened from inside the
  // panel (a confirmation) hands focus back to it.
  document.addEventListener("focusout", (event) => {
    const to = event.relatedTarget;
    const pop = event.target.closest?.("[data-popover]") ??
      [...document.querySelectorAll("[data-popover]")].find((p) => detachedTrigger.get(p) === event.target);
    if (!pop || !(to instanceof Element) || pop.contains(to)) return;
    const panel = pop.querySelector(".popover__panel");
    if (!panel || panel.hidden || !globalThis.uiLayer.isOpen(panel) || triggerOf(pop)?.contains(to)) return;
    const dialog = to.closest("dialog:modal");
    if (dialog && !dialog.contains(pop)) return;
    setOpen(pop, false);
  });
})();
