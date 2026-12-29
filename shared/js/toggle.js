/*
 * Generic show/hide: a trigger carrying `data-toggle="<selector>"` flips
 * `hidden`, `.is-open` and `aria-expanded` on the element(s) `<selector>`
 * matches. Not `data-target` — that name is rAPId's own swap-target
 * attribute (see CLAUDE.md §2); this is a different, unrelated attribute
 * so the two mechanisms never collide on the same element.
 *
 * `data-toggle-class` on the trigger switches to class-only mode (no
 * `hidden`): for things that must stay in the layout when "closed", like
 * an off-canvas sidebar that is a normal column on desktop. A class-only
 * target that closes carries `.is-closing` until its transition ends, so
 * its stylesheet can animate the close alone and never a breakpoint
 * crossing (the sidebar drawer: sidebar.css).
 *
 * A trigger with `data-label-open` and `data-label-close` is renamed as it
 * goes (`aria-label`): "Open navigation" while closed, "Close navigation"
 * while open.
 *
 * `data-toggle-close` inside its own target (the drawer's × button)
 * returns focus to the trigger that opened it.
 *
 * A class-only close waits for a transition (the drawer's slide) or a
 * `.is-closing` animation (the navbar's phone menu), whichever its
 * stylesheet declares. `uiToggle.close(target, { focus })` closes a
 * target from another script the way its trigger would (the navbar and
 * the sidebar close theirs on an outside press or a link pick);
 * `uiToggle.isOpen(target)` says whether a trigger has it open.
 * `uiToggle.leave(event)`, from a click listener below `document`, says
 * that script has answered the click itself: nothing is toggled for it.
 *
 * A drawer — a class-only target that is a `.sidebar` (or carries
 * `data-toggle-modal`, on it or its trigger) shown as an overlay (fixed
 * positioning: the SidebarLayout / DocsLayout drawer below 992px) — is
 * modal while open, like a dialog: it becomes `role="dialog"` +
 * `aria-modal`, named by its own `data-label-drawer`, else by its trigger;
 * focus moves in (its
 * `[data-toggle-close]` × button, else its first link or control); every
 * other region of the page is `inert` (the backdrop excepted, so a press
 * there still closes it); the page stops scrolling (uiScrollLock;
 * `html.has-drawer` says one is open);
 * and on close all of that is undone, focus going back to the trigger
 * when it was inside the drawer. Widening the window past the drawer's
 * breakpoint while it is open releases it (it is a column again).
 */
(() => {
  const opened = new WeakMap(); // class-only target → { at, trigger }: which was opened last, and by what
  let count = 0;
  let left = null; // the click another script answered
  const classOnly = (trigger) => trigger.hasAttribute("data-toggle-class");

  /** The trigger's state, and its name where that follows the state. */
  function mark(trigger, on) {
    trigger.setAttribute("aria-expanded", String(on));
    const name = trigger.getAttribute(on ? "data-label-close" : "data-label-open");
    if (name) trigger.setAttribute("aria-label", name);
  }

  document.addEventListener("click", (event) => {
    const trigger = event !== left && event.target.closest?.("[data-toggle]");
    if (!trigger) return;
    const selector = trigger.getAttribute("data-toggle");
    const target = selector !== "#" && globalThis.uiFind(selector);
    if (!target) return;

    const wasExpanded = trigger.getAttribute("aria-expanded") === "true";
    mark(trigger, !wasExpanded);
    if (classOnly(trigger)) {
      if (wasExpanded) shut(target);
      else {
        target.classList.remove("is-closing");
        target.classList.add("is-open");
        opened.set(target, { at: ++count, trigger });
        if (isDrawer(target, trigger)) trap(target, trigger, true);
      }
      return;
    }
    if (wasExpanded) hide(target);
    else {
      globalThis.uiMotion.cancelExit(target);
      target.removeAttribute("hidden");
      target.classList.add("is-open");
    }
  });

  /** Hidden after the panel's exit animation, when its CSS has one. */
  function hide(target) {
    target.classList.remove("is-open");
    globalThis.uiMotion.exit(target, () => target.setAttribute("hidden", ""));
  }

  /* ------------------------------------------------------------ drawers */
  const trapped = new Map(); // drawer → { trigger, free, had, named }

  const isDrawer = (target, trigger) =>
    (target.matches(".sidebar, [data-toggle-modal]") || !!trigger?.hasAttribute("data-toggle-modal")) &&
    getComputedStyle(target).position === "fixed";

  const KEEP = ".layout__backdrop, [data-toggle-close], script, style, template, [aria-live], [data-toast-region], " +
    "#toast-region";

  function trap(target, trigger, moveFocus) {
    if (trapped.has(target)) return;
    const free = globalThis.uiFocus.isolate(target, KEEP);
    const had = { role: target.getAttribute("role"), modal: target.getAttribute("aria-modal") };
    trapped.set(target, { trigger, free, had });
    target.setAttribute("role", "dialog");
    target.setAttribute("aria-modal", "true");
    if (!target.hasAttribute("aria-label") && !target.hasAttribute("aria-labelledby")) {
      const name = target.getAttribute("data-label-drawer") || trigger?.getAttribute("aria-label") ||
        trigger?.textContent.trim();
      if (name) {
        target.setAttribute("aria-label", name);
        trapped.get(target).named = true;
      }
    }
    globalThis.uiScrollLock.hold(target);
    document.documentElement.classList.add("has-drawer");
    if (moveFocus) {
      const first = target.querySelector("[data-toggle-close]") ?? globalThis.uiFocus.first(target);
      (first ?? target).focus({ preventScroll: true });
    }
  }

  function release(target) {
    const state = trapped.get(target);
    if (!state) return;
    trapped.delete(target);
    state.free();
    if (state.had.role === null) target.removeAttribute("role");
    else target.setAttribute("role", state.had.role);
    if (state.had.modal === null) target.removeAttribute("aria-modal");
    if (state.named) target.removeAttribute("aria-label");
    globalThis.uiScrollLock.release(target);
    if (!trapped.size) document.documentElement.classList.remove("has-drawer");
    const focus = document.activeElement;
    if ((!focus || focus === document.body || target.contains(focus)) && state.trigger?.isConnected) {
      state.trigger.focus({ preventScroll: true });
    }
  }

  // A drawer that became a column again (the window widened) is no longer
  // modal; one that became a drawer again while open is modal again.
  addEventListener("resize", () => {
    trapped.forEach((_, target) => {
      if (getComputedStyle(target).position !== "fixed") release(target);
    });
    document.querySelectorAll("[data-toggle-class][aria-expanded='true']").forEach((trigger) => {
      const target = globalThis.uiFind(trigger.getAttribute("data-toggle"));
      if (target?.classList.contains("is-open") && !trapped.has(target) && isDrawer(target, trigger)) {
        trap(target, trigger, false);
      }
    });
  }, { passive: true });

  /** A class-only close: `.is-closing` while the close transition runs. */
  function shut(target) {
    if (!target.classList.contains("is-open")) return;
    release(target);
    target.classList.remove("is-open");
    target.classList.add("is-closing");
    const done = () => {
      clearTimeout(timer);
      target.removeEventListener("transitionend", onEnd);
      target.removeEventListener("animationend", onEnd);
      if (!target.classList.contains("is-open")) target.classList.remove("is-closing");
    };
    const onEnd = (event) => {
      if (event.target === target) done();
    };

    // transitionend never comes when nothing transitions (reduced motion,
    // a desktop width): fall back to the longest declared duration — of a
    // transition, or of an animation the closing class plays.
    const style = getComputedStyle(target);
    const secs = (list) => list.split(",").map((t) => parseFloat(t) || 0);
    const longest = (durations, delays) =>
      1000 * Math.max(0, ...secs(durations).map((d, i) => d + (secs(delays)[i] ?? 0)));
    const animated = style.animationName !== "none";
    const ms = Math.max(
      longest(style.transitionDuration, style.transitionDelay),
      animated ? longest(style.animationDuration, style.animationDelay) : 0,
    );
    const timer = setTimeout(done, ms + 50);
    target.addEventListener("transitionend", onEnd);
    if (animated) target.addEventListener("animationend", onEnd);
  }

  document.addEventListener("click", (event) => {
    const dismisser = event.target.closest?.("[data-toggle-close]");
    if (!dismisser) return;
    const selector = dismisser.getAttribute("data-toggle-close");
    const target = selector ? globalThis.uiFind(selector) : dismisser.closest("[data-toggle-panel]");
    if (!target) return;
    const opener = target.contains(dismisser) ? openerOf(target) : null;
    close(target);
    opener?.focus();
  });

  // Escape closes the open class-only panel opened last (the mobile
  // drawer; behind an open drawer nothing else counts, it is inert) and
  // returns focus to whatever opened it — last of all: on `window`, after
  // every document listener and after uiLayer's (layer.js registers
  // earlier), so a Dropdown, Popover, picker or Select list open inside
  // the drawer takes the first Escape (and consumes it) and the drawer
  // closes on the second.
  addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || event.defaultPrevented) return;
    // A modal opened from the drawer is above it: the key is the modal's.
    const modal = globalThis.uiDialog.top();
    let last = null;
    document.querySelectorAll("[data-toggle-class][aria-expanded='true']").forEach((trigger) => {
      const target = globalThis.uiFind(trigger.getAttribute("data-toggle"));
      if (!target || target.closest("[inert]") || (modal && !modal.contains(target))) return;
      const { at, trigger: by } = opened.get(target) ?? { at: 0 };
      if (!last || at > last.at) last = { target, at, trigger: by?.isConnected ? by : trigger };
    });
    if (!last) return;
    close(last.target);
    last.trigger.focus();
    event.preventDefault();
  });

  globalThis.uiToggle = {
    close(target, { focus = false } = {}) {
      const opener = openerOf(target);
      if (!opener) return false;
      close(target);
      if (focus) opener.focus();
      return true;
    },
    isOpen: (target) => Boolean(openerOf(target)),
    leave: (event) => (left = event),
  };

  /** The open triggers of `target`. */
  const openersOf = (target) =>
    [...document.querySelectorAll('[data-toggle][aria-expanded="true"]')].filter((t) =>
      globalThis.uiFind(t.getAttribute("data-toggle")) === target
    );
  const openerOf = (target) => openersOf(target)[0] ?? null;

  function close(target) {
    const openers = openersOf(target);
    openers.forEach((trigger) => mark(trigger, false));
    if (openers.some((trigger) => !classOnly(trigger))) hide(target);
    else shut(target);
  }
})();
