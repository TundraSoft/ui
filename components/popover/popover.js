/*
 * Popover: toggle on [data-popover-trigger]. An outside click or Escape
 * closes it through uiLayer (shared/js/layer.js): Escape the top open
 * panel only, focus back on its trigger.
 */
(() => {
  function setOpen(pop, on) {
    const panel = pop.querySelector(".popover__panel");
    const trigger = pop.querySelector("[data-popover-trigger]");
    if (trigger) trigger.setAttribute("aria-expanded", on ? "true" : "false");
    if (!panel) return;
    if (on) {
      globalThis.uiMotion?.cancelExit(panel);
      pop.classList.remove("popover--above");
      panel.hidden = false;
      globalThis.uiLayer?.open(panel, { trigger, inside: [pop], close: () => setOpen(pop, false) });
      const escaped = globalThis.uiFloat?.escape(trigger ?? pop, panel, {
        align: "center",
        offset: 8,
        onLeave: () => setOpen(pop, false),
      });
      if (escaped) return;
      // Keep it on screen: shifted sideways into the viewport, flipped
      // above the trigger when the room below runs out (shared/js/float.js).
      const fit = globalThis.uiFloat?.fit(panel, { anchor: trigger ?? pop, flip: true });
      if (fit && !fit.below) pop.classList.add("popover--above");
      return;
    }
    globalThis.uiLayer?.closed(panel);
    const hide = () => {
      panel.hidden = true;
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
    const pop = trigger.closest("[data-popover]");
    const panel = pop?.querySelector(".popover__panel");
    if (panel) setOpen(pop, panel.hidden);
  });
})();
