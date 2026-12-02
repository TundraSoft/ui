/*
 * Navbar dropdowns and mega panels — the APG "disclosure navigation"
 * pattern, not a menu: a `[data-navbar-trigger]` button carries
 * `aria-expanded` and `aria-controls`, its panel is a plain list of
 * links, and Tab walks them in page order.
 *
 * A click (or Enter / Space, which a button turns into a click) opens and
 * closes. Escape closes and returns focus to the button. From 768px the
 * panels float: opening one closes the others, and a press or focus
 * landing outside the item closes it. With `data-navbar-hover` on the bar
 * a resting mouse opens a panel after a short intent delay and leaving
 * closes it after a grace period; a click pins it, so hover is never the
 * only way in. ↓ on an open button moves into the panel, ↑ ↓ Home End
 * walk its links (optional keys in the pattern).
 *
 * In the phone menu (below 768px, where navbar.css lays a panel out in
 * flow) panels are independent collapsible sections: nothing closes them
 * but their own button and Escape.
 *
 * Floating panels are fitted to the viewport with uiFloat.fit (sideways)
 * and a max-height from the room under the bar, and leave through
 * uiMotion.exit. State lives in the markup (`aria-expanded`, `hidden`),
 * so nothing needs initialising after a rAPId swap.
 */
(() => {
  const TRIGGER = "[data-navbar-trigger]";
  const HOVER_OPEN = 120; // ms a mouse rests on a link before its panel opens
  const HOVER_CLOSE = 260; // ms of grace after it leaves (the gap to the panel is crossed in less)
  const HOVER_PIN = 500; // a click this soon after a hover-open keeps the panel instead of closing it
  const GUTTER = 16;
  const MIN_HEIGHT = 160;

  let anyOpen = false; // a hint for the scroll listener; the markup stays the truth
  const hovered = new WeakMap(); // trigger → when hover opened it
  const floated = new WeakMap(); // trigger → whether its panel was floating when it opened
  const timers = new WeakMap(); // item → { open, close }

  const panelOf = (trigger) => document.getElementById(trigger?.getAttribute("aria-controls") || "");
  const itemOf = (node) => (node instanceof Element ? node.closest("[data-navbar-item]") : null);
  const triggerOf = (item) => item?.querySelector(":scope > [data-navbar-trigger]") ?? null;
  const isOpen = (trigger) => trigger.getAttribute("aria-expanded") === "true";
  // navbar.css decides: static in the phone menu, absolute under the bar.
  const inFlow = (panel) => getComputedStyle(panel).position === "static";
  const openTriggers = () => Array.from(document.querySelectorAll(`${TRIGGER}[aria-expanded="true"]`));
  const linksOf = (panel) => Array.from(panel.querySelectorAll("a[href]")).filter((a) => a.getClientRects().length);
  const emit = (trigger, name, panel) =>
    trigger.dispatchEvent(new CustomEvent(name, { bubbles: true, detail: { trigger, panel } }));

  /** No taller than the room between the panel's top and the bottom of the viewport. */
  function cap(panel) {
    const room = document.documentElement.clientHeight - panel.getBoundingClientRect().top - GUTTER;
    panel.style.setProperty("--navbar-panel-max-height", `${Math.max(room, MIN_HEIGHT)}px`);
  }

  /** Keep a floating panel on screen: sideways through uiFloat.fit, and capped to the room below. */
  function fit(panel) {
    globalThis.uiFloat?.fit(panel);
    cap(panel);
  }

  /**
   * The same for a panel that is already open (the window was resized).
   * uiFloat.fit switches the enter animation off to measure, which replays
   * it: only when the panel sticks out, or sits on a shift that may no
   * longer be needed.
   */
  function refit(panel) {
    const box = panel.getBoundingClientRect();
    const shifted = panel.style.getPropertyValue("--float-shift-x");
    if (shifted || box.left < 0 || box.right > document.documentElement.clientWidth) globalThis.uiFloat?.fit(panel);
    cap(panel);
  }

  function unfit(panel) {
    globalThis.uiFloat?.clear(panel);
    panel.style.removeProperty("--navbar-panel-max-height");
  }

  function open(trigger, { hover = false } = {}) {
    const panel = panelOf(trigger);
    if (!panel) return;
    const floating = !inFlow(panel);
    if (floating) {
      openTriggers().forEach((other) => {
        const otherPanel = panelOf(other);
        if (other !== trigger && otherPanel && !inFlow(otherPanel)) close(other);
      });
    }
    globalThis.uiMotion?.cancelExit(panel);
    panel.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
    floated.set(trigger, floating);
    anyOpen = true;
    if (hover) hovered.set(trigger, performance.now());
    else hovered.delete(trigger);
    if (floating) fit(panel);
    emit(trigger, "navbar:open", panel);
  }

  function close(trigger, { focus = false, instant = false } = {}) {
    const panel = panelOf(trigger);
    const wasOpen = isOpen(trigger);
    trigger.setAttribute("aria-expanded", "false");
    hovered.delete(trigger);
    floated.delete(trigger);
    // Focus never falls to <body> with the panel: it goes back to the button.
    if (focus || panel?.contains(document.activeElement)) trigger.focus({ preventScroll: true });
    if (!panel || panel.hidden) return;
    const done = () => {
      panel.hidden = true;
      unfit(panel);
    };
    if (!instant && globalThis.uiMotion) globalThis.uiMotion.exit(panel, done);
    else done();
    if (wasOpen) emit(trigger, "navbar:close", panel);
  }

  /** Close the floating panels `keep` says nothing about. */
  function closeFloating(keep) {
    openTriggers().forEach((trigger) => {
      const panel = panelOf(trigger);
      if (!panel || inFlow(panel)) return;
      if (!keep || !keep(trigger, panel)) close(trigger);
    });
  }

  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const trigger = target?.closest(TRIGGER);
    if (trigger) {
      if (!isOpen(trigger)) {
        open(trigger);
        return;
      }
      // A hover has just opened it and the click means the same thing:
      // keep it, and from here on it is the click's (leaving will not close it).
      const at = hovered.get(trigger);
      hovered.delete(trigger);
      if (at === undefined || performance.now() - at > HOVER_PIN) close(trigger);
      return;
    }
    // A press outside an item closes its panel; so does picking a link in it
    // (the page may stay: a fragment link, a rAPId swap).
    closeFloating((owner, panel) => {
      const inside = itemOf(owner)?.contains(target);
      const picked = panel.contains(target) && target?.closest("a[href]");
      return inside && !picked;
    });
  });

  // The press itself closes too, not only the click that may follow it: a
  // tap on plain content sends the document no click in iOS Safari.
  document.addEventListener("pointerdown", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    closeFloating((owner) => itemOf(owner)?.contains(target));
  });

  // Focus landing anywhere outside an item closes its panel (Tab past the
  // last link, Shift+Tab off the button). Focus moving to an ancestor of the
  // bar (a focusable wrapper taking a press on empty space) does not count.
  document.addEventListener("focusin", (event) => {
    const target = event.target;
    if (!(target instanceof Node)) return;
    closeFloating((owner) => {
      const item = itemOf(owner);
      return !item || item.contains(target) || target.contains(item);
    });
  });

  document.addEventListener("keydown", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    if (event.key === "Escape") {
      if (event.defaultPrevented) return;
      const own = triggerOf(itemOf(target));
      if (own && isOpen(own)) {
        // Claimed only because something closed: a dialog around the bar
        // still gets an Escape that found nothing open here.
        event.preventDefault();
        event.stopPropagation();
        close(own, { focus: true });
        return;
      }
      // A panel a hover opened, focus elsewhere: dismissible too (WCAG
      // 1.4.13), without taking the key from whatever has focus.
      closeFloating();
      return;
    }
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const trigger = target.closest(TRIGGER);
    if (trigger) {
      if (event.key !== "ArrowDown" || !isOpen(trigger)) return;
      const first = linksOf(panelOf(trigger) ?? trigger)[0];
      if (!first) return;
      event.preventDefault();
      first.focus({ preventScroll: true });
      return;
    }
    if (!target.matches("a[href]")) return;
    const panel = target.closest("[data-navbar-panel]");
    if (!panel) return;
    const links = linksOf(panel);
    const index = links.indexOf(target);
    let next;
    if (event.key === "ArrowDown") next = links[index + 1];
    else if (event.key === "ArrowUp") next = links[index - 1];
    else if (event.key === "Home") next = links[0];
    else if (event.key === "End") next = links[links.length - 1];
    else return;
    event.preventDefault();
    next?.focus({ preventScroll: true });
  });

  /* ------------------------------------------------------------ hover */
  const timersOf = (item) => {
    if (!timers.has(item)) timers.set(item, { open: 0, close: 0 });
    return timers.get(item);
  };
  const hoverItem = (node) => {
    const item = itemOf(node);
    return item && item.closest("[data-navbar-hover]") ? item : null;
  };

  document.addEventListener("pointerover", (event) => {
    if (event.pointerType !== "mouse") return;
    const item = hoverItem(event.target);
    if (!item) return;
    const trigger = triggerOf(item);
    const panel = trigger && panelOf(trigger);
    if (!panel || inFlow(panel)) return;
    const timer = timersOf(item);
    clearTimeout(timer.close); // back inside before the grace ran out
    timer.close = 0;
    if (isOpen(trigger) || timer.open) return;
    timer.open = setTimeout(() => {
      timer.open = 0;
      if (item.isConnected && !isOpen(trigger) && !inFlow(panel)) open(trigger, { hover: true });
    }, HOVER_OPEN);
  });

  document.addEventListener("pointerout", (event) => {
    if (event.pointerType !== "mouse") return;
    const item = hoverItem(event.target);
    if (!item) return;
    if (event.relatedTarget instanceof Node && item.contains(event.relatedTarget)) return; // still inside
    const timer = timersOf(item);
    clearTimeout(timer.open); // passed over without resting
    timer.open = 0;
    const trigger = triggerOf(item);
    if (!trigger || !isOpen(trigger) || !hovered.has(trigger)) return; // only what a hover opened
    clearTimeout(timer.close);
    timer.close = setTimeout(() => {
      timer.close = 0;
      if (!isOpen(trigger) || !hovered.has(trigger)) return;
      // Someone is reading the panel from the keyboard: leave it.
      const focused = document.activeElement;
      if (focused && focused !== trigger && item.contains(focused)) return;
      close(trigger);
    }, HOVER_CLOSE);
  });

  /* ---------------------------------------------------- resize, scroll */
  // A panel that changed kind under the window (phone section ↔ floating)
  // closes; one still floating is fitted to the new viewport.
  addEventListener("resize", () => {
    openTriggers().forEach((trigger) => {
      const panel = panelOf(trigger);
      if (!panel) return;
      const floating = !inFlow(panel);
      if (floated.has(trigger) && floated.get(trigger) !== floating) close(trigger, { instant: true });
      else if (floating) refit(panel);
    });
  }, { passive: true });

  // A bar that is not stuck to the top moves with the page, and the room
  // under it with it: an open floating panel is capped again, once a frame.
  let queued = false;
  addEventListener("scroll", (event) => {
    if (!anyOpen || queued) return;
    // The panel scrolling inside itself changes nothing about its place.
    if (event.target instanceof Element && event.target.closest("[data-navbar-panel]")) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      const open = openTriggers();
      anyOpen = open.length > 0;
      open.forEach((trigger) => {
        const panel = panelOf(trigger);
        if (panel && !inFlow(panel)) cap(panel);
      });
    });
  }, { capture: true, passive: true });
})();
