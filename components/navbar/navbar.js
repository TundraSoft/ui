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
 *
 * The phone menu itself is a class-only toggle.js target (`.is-open`, never
 * `hidden`, so a window widened after closing it still shows the links):
 * toggle.js opens it, uiLayer closes it on Escape; here a press outside the bar
 * or a pick of a link (or a `[data-action]`) inside it closes it too — the
 * page may stay (a fragment link, a rAPId swap) — and so do focus leaving it
 * (not for its toggle, nor for a panel or a dialog opened from it) and the
 * window growing past the phone width.
 *
 * Opt-ins, each set up per bar through uiInit: `data-navbar-scroll`
 * (`shadow`: data-navbar-scrolled where the browser has no scroll-driven
 * animations; `hide`: data-navbar-hidden while the page scrolls down, never
 * while focus or an open panel is inside), `data-navbar-indicator` (the
 * bar under the current link, --navbar-indicator-x / -w, gliding after the
 * pointer and jumping for keyboard focus), `data-navbar-overflow` (links
 * that do not fit fold into the More panel, `data-navbar-folded`; a
 * ResizeObserver re-measures). The scroll and indicator state go on the
 * layout header instead when the bar sits in one.
 *
 * @event navbar:open { trigger, panel }: on the link's button when its panel
 *   opens
 * @event navbar:close { trigger, panel }: on the link's button when its panel
 *   closes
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

  /** How far under its containing block the bar ends: every panel opens on that line. */
  function drop(panel) {
    const bar = panel.closest(".navbar");
    const from = panel.offsetParent;
    if (!bar || !from) return;
    const foot = (el) => el.getBoundingClientRect().bottom - parseFloat(getComputedStyle(el).borderBottomWidth);
    panel.style.setProperty("--navbar-panel-drop", `${foot(bar) - foot(from)}px`);
  }

  /** Keep a floating panel on screen: sideways through uiFloat.fit, and capped to the room below. */
  function fit(panel) {
    drop(panel);
    globalThis.uiFloat.fit(panel);
    cap(panel);
  }

  /**
   * The same for a panel that is already open (the window was resized):
   * only when the panel sticks out, or sits on a shift that may no longer
   * be needed.
   */
  function refit(panel) {
    drop(panel);
    const box = panel.getBoundingClientRect();
    const shifted = panel.style.getPropertyValue("--float-shift-x");
    if (shifted || box.left < 0 || box.right > document.documentElement.clientWidth) globalThis.uiFloat.fit(panel);
    cap(panel);
  }

  function unfit(panel) {
    globalThis.uiFloat.clear(panel);
    panel.style.removeProperty("--navbar-panel-max-height");
    panel.style.removeProperty("--navbar-panel-drop");
  }

  function open(trigger, { hover = false } = {}) {
    const panel = panelOf(trigger);
    if (!panel) return;
    const floating = !inFlow(panel);
    if (floating) closeFloating((other) => other === trigger);
    globalThis.uiMotion.cancelExit(panel);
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
    if (instant) done();
    else globalThis.uiMotion.exit(panel, done);
    if (wasOpen) emit(trigger, "navbar:close", panel);
  }

  function closeMenu(menu) {
    globalThis.uiLayer.closed(menu);
    globalThis.uiToggle.close(menu);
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
    // A link (or a rAPId action) picked in the open phone menu closes it.
    const menu = target?.closest(".navbar__nav.is-open");
    if (menu && target.closest("a[href], [data-action]")) closeMenu(menu);
    // Its toggle (toggle.js has just flipped it): Escape closes the menu, one
    // thing at a time with whatever is open in it or around it.
    const toggle = target?.closest(".navbar__toggle[data-toggle]");
    const own = toggle && globalThis.uiFind(toggle.getAttribute("data-toggle"));
    if (own?.classList.contains("navbar__nav")) {
      if (own.classList.contains("is-open")) {
        globalThis.uiLayer.transient(own, () => globalThis.uiToggle.close(own), { trigger: toggle });
      } else globalThis.uiLayer.closed(own);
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
    // A press outside the bar closes its open phone menu.
    document.querySelectorAll(".navbar__nav.is-open").forEach((menu) => {
      const bar = menu.closest(".navbar");
      if (bar && target && !bar.contains(target)) closeMenu(menu);
    });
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
    if (!(target instanceof Element)) return;
    document.querySelectorAll(".navbar__nav.is-open").forEach((menu) => {
      if (!staysOpen(menu, target)) closeMenu(menu);
    });
  });

  /**
   * Whether the open phone menu keeps while `target` has focus: it is in the
   * menu or around it, is the menu's toggle, sits in a panel opened from the
   * menu, or in a dialog over the page (focus comes back from there).
   */
  function staysOpen(menu, target) {
    if (menu.contains(target) || target.contains(menu)) return true;
    const toggle = target.closest("[data-toggle]");
    if (toggle && globalThis.uiFind(toggle.getAttribute("data-toggle")) === menu) return true;
    const dialog = target.closest("dialog:modal");
    if (dialog && !dialog.contains(menu)) return true;
    const from = globalThis.uiLayer.triggerOf(target);
    return Boolean(from && menu.contains(from));
  }

  // Escape in an open panel closes that panel before anything else hears
  // it: the capture phase runs ahead of toggle.js, which would otherwise
  // close the whole phone menu around it.
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || event.defaultPrevented) return;
    const target = event.target instanceof Element ? event.target : null;
    const own = triggerOf(itemOf(target));
    if (!own || !isOpen(own)) return;
    // Claimed only because something closed: a dialog around the bar
    // still gets an Escape that found nothing open here.
    event.preventDefault();
    event.stopPropagation();
    close(own, { focus: true });
  }, true);

  document.addEventListener("keydown", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    if (event.key === "Escape") {
      if (event.defaultPrevented) return;
      // A panel a hover opened, focus elsewhere: dismissible too (WCAG
      // 1.4.13), without taking the key from whatever has focus.
      closeFloating();
      return;
    }
    if (globalThis.uiKeys.modified(event)) return;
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
    const to = globalThis.uiKeys.move(event, linksOf(panel), { axis: "y", wrap: false, current: target });
    if (!to) return;
    event.preventDefault();
    to.focus({ preventScroll: true });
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
    // Past the phone width the menu is the bar again: its toggle is gone,
    // so nothing could close it (and Escape would be claimed for nothing).
    document.querySelectorAll(".navbar__nav.is-open").forEach((menu) => {
      const toggle = document.querySelector(`[data-toggle="#${CSS.escape(menu.id)}"]`);
      if (toggle && getComputedStyle(toggle).display === "none") closeMenu(menu);
    });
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

  /* ------------------------------------------------- scroll: shadow / hide */
  const timelines = CSS.supports("animation-timeline: scroll()");
  const scrolling = new Set();
  const hostOf = (bar) => (bar.parentElement?.classList.contains("layout__header") ? bar.parentElement : bar);
  let lastY = scrollY;
  let travel = 0; // px scrolled down since the last move up
  const HIDE_AFTER = 12;

  /** Something in the bar is open or holds focus: it stays where it is. */
  const busy = (host) =>
    host.contains(document.activeElement) || host.querySelector('[aria-expanded="true"], .is-open') !== null;

  function onScroll() {
    const y = scrollY;
    const dy = y - lastY;
    lastY = y;
    travel = dy > 0 ? travel + dy : 0;
    scrolling.forEach((bar) => {
      if (!bar.isConnected) {
        scrolling.delete(bar);
        return;
      }
      const host = hostOf(bar);
      const mode = bar.getAttribute("data-navbar-scroll");
      if (mode === "shadow") {
        if (!timelines) host.toggleAttribute("data-navbar-scrolled", y > 0);
        return;
      }
      if (mode !== "hide") return;
      if (y <= host.offsetHeight || dy < 0) host.removeAttribute("data-navbar-hidden");
      else if (travel >= HIDE_AFTER && !busy(host)) host.setAttribute("data-navbar-hidden", "");
    });
  }

  let scrollQueued = false;
  addEventListener("scroll", () => {
    if (!scrolling.size || scrollQueued) return;
    scrollQueued = true;
    requestAnimationFrame(() => {
      scrollQueued = false;
      onScroll();
    });
  }, { passive: true });

  // Focus arriving in a hidden bar (Tab from the page's top) brings it back.
  document.addEventListener("focusin", (event) => {
    if (!(event.target instanceof Element)) return;
    const host = event.target.closest("[data-navbar-hidden]");
    host?.removeAttribute("data-navbar-hidden");
  });

  globalThis.uiInit("[data-navbar-scroll]", (bar) => {
    const host = hostOf(bar);
    host.setAttribute("data-navbar-scroll-host", bar.getAttribute("data-navbar-scroll") ?? "");
    scrolling.add(bar);
    lastY = scrollY;
    onScroll();
  });

  /* ------------------------------------------------------------ indicator */
  const TOP = ":scope > .navbar__link, :scope > .navbar__item > .navbar__link";
  const READY = "data-navbar-indicator-ready";
  const IDLE = "data-navbar-indicator-idle";
  const INSTANT = "data-navbar-indicator-instant";
  const aimed = new WeakMap(); // nav → the link the bar is under now

  const navOf = (node) => node?.closest?.(".navbar--indicator > .navbar__nav") ?? null;
  const shown = (el) => el.getClientRects().length > 0 && !el.closest("[data-navbar-folded]");
  const topLinks = (nav) => Array.from(nav.querySelectorAll(TOP));
  const currentOf = (nav) => {
    const links = topLinks(nav).filter(shown);
    return links.find((link) => link.classList.contains("navbar__link--active")) ?? null;
  };

  /** Put the bar under `link` (nothing: fade it out), gliding unless `instant`. */
  function aim(nav, link, instant) {
    // The phone menu has no indicator (navbar.css draws it from 768px).
    if (getComputedStyle(nav).position !== "relative") return;
    aimed.set(nav, link);
    if (!link || !shown(link)) {
      nav.setAttribute(IDLE, "");
      return;
    }
    const jump = instant || nav.hasAttribute(IDLE) || !nav.hasAttribute(READY);
    if (jump) nav.setAttribute(INSTANT, "");
    const n = nav.getBoundingClientRect();
    const r = link.getBoundingClientRect();
    nav.style.setProperty("--navbar-indicator-x", `${r.left - n.left}px`);
    nav.style.setProperty("--navbar-indicator-w", `${r.width}px`);
    nav.setAttribute(READY, "");
    nav.removeAttribute(IDLE);
    if (!jump) return;
    void nav.offsetWidth; // the jump lands before the transition comes back
    requestAnimationFrame(() => requestAnimationFrame(() => nav.removeAttribute(INSTANT)));
  }
  const reaim = (nav) => {
    const was = aimed.get(nav);
    aim(nav, was && shown(was) ? was : currentOf(nav), true);
  };

  const navObserver = new ResizeObserver((entries) =>
    entries.forEach((entry) => requestAnimationFrame(() => reaim(entry.target)))
  );

  globalThis.uiInit("[data-navbar-indicator]", (bar) => {
    const nav = bar.querySelector(":scope > .navbar__nav");
    if (!nav) return;
    aim(nav, currentOf(nav), true);
    navObserver.observe(nav);
  });

  document.addEventListener("pointerover", (event) => {
    if (event.pointerType !== "mouse") return;
    const nav = navOf(event.target);
    const link = event.target.closest?.(".navbar__link");
    if (nav && link && topLinks(nav).includes(link) && aimed.get(nav) !== link) aim(nav, link, false);
  });
  document.addEventListener("pointerout", (event) => {
    const nav = navOf(event.target);
    if (!nav || (event.relatedTarget instanceof Node && nav.contains(event.relatedTarget))) return;
    if (nav.contains(document.activeElement) && document.activeElement.matches(":focus-visible")) return;
    aim(nav, currentOf(nav), false);
  });
  // Keyboard focus moves it at once: a glide trailing behind Tab is lag.
  document.addEventListener("focusin", (event) => {
    const nav = navOf(event.target);
    if (!nav || !(event.target instanceof Element) || !event.target.matches(":focus-visible")) return;
    if (topLinks(nav).includes(event.target)) aim(nav, event.target, true);
  });
  document.addEventListener("focusout", (event) => {
    const nav = navOf(event.target);
    if (!nav || (event.relatedTarget instanceof Node && nav.contains(event.relatedTarget))) return;
    if (nav.matches(":hover")) return;
    aim(nav, currentOf(nav), true);
  });

  /* ------------------------------------------------------- overflow: more */
  const FOLDED = "data-navbar-folded";

  function fold(bar) {
    const nav = bar.querySelector(":scope > .navbar__nav");
    const more = nav?.querySelector(":scope > [data-navbar-more]");
    if (!nav || !more) return;
    const panel = more.querySelector("[data-navbar-panel]");
    const items = Array.from(nav.querySelectorAll(":scope > [data-navbar-index]"));
    const copyOf = (item) => panel?.querySelector(`[data-navbar-more-for="${item.getAttribute("data-navbar-index")}"]`);
    const wasFolded = items.filter((item) => item.hasAttribute(FOLDED)).length;
    items.forEach((item) => {
      item.removeAttribute(FOLDED);
      const copy = copyOf(item);
      if (copy) copy.hidden = true;
    });
    more.hidden = true;
    const brand = bar.querySelector(":scope > .navbar__brand");
    const tight = () => bar.scrollWidth > bar.clientWidth + 1 || (brand && brand.scrollWidth > brand.clientWidth + 1);
    // The phone menu lists every link; there is nothing to fold.
    const phone = getComputedStyle(nav).position !== "static" && getComputedStyle(nav).position !== "relative";
    let folded = 0;
    if (!phone && tight()) {
      more.hidden = false;
      for (let i = items.length - 1; i >= 0 && tight(); i--) {
        items[i].setAttribute(FOLDED, "");
        const copy = copyOf(items[i]);
        if (copy) copy.hidden = false;
        folded++;
      }
    }
    // A panel whose link just left the bar, or a More with nothing in it, closes.
    items.forEach((item) => {
      const trigger = item.hasAttribute(FOLDED) ? triggerOf(item) : null;
      if (trigger && isOpen(trigger)) close(trigger, { instant: true });
    });
    const moreTrigger = triggerOf(more);
    if (moreTrigger) {
      if (!folded && isOpen(moreTrigger)) close(moreTrigger, { instant: true });
      // The current page folded away: More is the current section now.
      const current = items.some((item) =>
        item.hasAttribute(FOLDED) &&
        (item.matches(".navbar__link--active") || item.querySelector(".navbar__link--active"))
      );
      moreTrigger.classList.toggle("navbar__link--active", current);
    }
    if (folded !== wasFolded && bar.hasAttribute("data-navbar-indicator")) reaim(nav);
  }

  const foldObserver = new ResizeObserver((entries) =>
    entries.forEach((entry) => requestAnimationFrame(() => fold(entry.target)))
  );

  globalThis.uiInit("[data-navbar-overflow]", (bar) => {
    fold(bar);
    foldObserver.observe(bar);
    // Web fonts arriving change every link's width, not the bar's.
    document.fonts.ready.then(() => fold(bar));
  });
})();
