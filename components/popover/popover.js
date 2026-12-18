/*
 * Popover: toggle on [data-popover-trigger]. An outside click or Escape
 * closes it through uiLayer (shared/js/layer.js): Escape the top open
 * panel only, focus back on its trigger.
 *
 * A trigger anywhere else on the page names its popover:
 * `[data-popover-trigger="#<panel id>"]` (the panel's id, Popover({ id })).
 * That panel is then placed `position: fixed` under that trigger and
 * follows it (`.popover__panel--detached`, uiFloat), so a trigger in a
 * table cell, a toolbar or a card opens one shared panel.
 */
(() => {
  /** The viewport gutter the panel's CSS clamp uses (--space-4), in px: float.js's own is 8. */
  const gutter = () => {
    const root = document.documentElement;
    const v = getComputedStyle(root).getPropertyValue("--space-4").trim();
    const n = parseFloat(v);
    if (!Number.isFinite(n)) return 16;
    return v.endsWith("rem") ? n * parseFloat(getComputedStyle(root).fontSize) : n;
  };
  const following = new WeakMap();
  const detachedTrigger = new WeakMap();
  /** The trigger that opened a popover: a detached one, else the popover's own. */
  const triggerOf = (pop) => detachedTrigger.get(pop) ?? pop.querySelector("[data-popover-trigger]");

  function setOpen(pop, on, opener) {
    const panel = pop.querySelector(".popover__panel");
    if (on && opener) {
      if (pop.contains(opener)) detachedTrigger.delete(pop);
      else detachedTrigger.set(pop, opener);
    }
    const trigger = triggerOf(pop);
    if (trigger) trigger.setAttribute("aria-expanded", on ? "true" : "false");
    if (!panel) return;
    if (on) {
      globalThis.uiMotion?.cancelExit(panel);
      pop.classList.remove("popover--above");
      panel.hidden = false;
      const inside = trigger && !pop.contains(trigger) ? [pop, trigger] : [pop];
      globalThis.uiLayer?.open(panel, { trigger, inside, close: () => setOpen(pop, false) });
      if (trigger && !pop.contains(trigger) && globalThis.uiFloat) {
        panel.classList.add("popover__panel--detached");
        following.get(panel)?.();
        following.set(
          panel,
          globalThis.uiFloat.follow(trigger, panel, { align: "center", offset: 8, gutter: gutter() }),
        );
        return;
      }
      const escaped = globalThis.uiFloat?.escape(trigger ?? pop, panel, {
        align: "center",
        offset: 8,
        onLeave: () => setOpen(pop, false),
      });
      if (escaped) return;
      // Keep it on screen: shifted sideways into the viewport, flipped
      // above the trigger when the room below runs out (shared/js/float.js).
      const fit = globalThis.uiFloat?.fit(panel, { anchor: trigger ?? pop, flip: true, gutter: gutter() });
      if (fit && !fit.below) pop.classList.add("popover--above");
      return;
    }
    globalThis.uiLayer?.closed(panel);
    following.get(panel)?.();
    following.delete(panel);
    const hide = () => {
      panel.hidden = true;
      panel.classList.remove("popover__panel--detached");
      globalThis.uiFloat?.restore(panel);
      globalThis.uiFloat?.clear(panel);
      pop.classList.remove("popover--above");
    };
    if (globalThis.uiMotion) globalThis.uiMotion.exit(panel, hide);
    else hide();
  }

  // Every open panel is fitted on load and after a swap (one rendered
  // `open` by the server never went through setOpen) and again across a
  // resize; a scroll is left alone (it is absolutely positioned, so it
  // moves with its trigger).
  function fitOpen() {
    document.querySelectorAll("[data-popover] .popover__panel:not([hidden], .float-escaped)").forEach((panel) => {
      const pop = panel.closest("[data-popover]");
      const fit = globalThis.uiFloat?.fit(panel, {
        anchor: pop.querySelector("[data-popover-trigger]") ?? pop,
        flip: true,
        gutter: gutter(),
      });
      pop.classList.toggle("popover--above", !!fit && !fit.below);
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
    globalThis.uiLayer?.open(panel, { trigger, inside: [pop], close: () => setOpen(pop, false) });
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
  });
})();
