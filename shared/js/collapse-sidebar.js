/*
 * The Sidebar's script.
 *
 * Desktop "mini sidebar" collapse — distinct from shared/js/toggle.js's
 * [data-toggle], which also hides the target via the `hidden` attribute
 * (wrong here: a collapsed sidebar must stay visible, just narrower). A
 * `[data-collapse="#id"]` toggle flips `sidebar--collapsed`, keeps its own
 * `aria-expanded` and name in step (`data-label-collapse` /
 * `data-label-expand`), stores the choice in localStorage per sidebar id
 * (`ui-sidebar-collapsed:<id>`; the older page-wide `ui-sidebar-collapsed`
 * is still read when there is none) and fires `sidebar:collapse`
 * (`detail.collapsed`) on the sidebar. A sidebar the server rendered with
 * `data-sidebar-collapsed` ("true" | "false", `Sidebar({ collapsed })`)
 * wins over the stored choice and is stored — the same pattern as a
 * server-set `data-theme` in theme-toggle.js: an app keeps the choice in a
 * cookie from the event and renders it, so nothing snaps after the first
 * paint. A keyboard shortcut for it is the toggle's `shortcutAttrs`
 * (shortcuts.js presses it).
 *
 * Rail labels: in the collapsed rail the labels are visually hidden (they
 * still name their links), and each link — and each head control whose
 * text is a `.sidebar__label` — shows its label as the kit tooltip
 * (`data-tip`, on hover and keyboard focus) instead of a slow `title`.
 * Parents get none: hovering or focusing one opens its flyout.
 *
 * Flyouts: in the collapsed rail a parent item's sublist has nowhere to
 * open (labels are hidden, the rail is 4.5rem wide), so it is shown as a
 * panel floating beside the rail — fixed at the trigger's row, titled with the parent's label, on the rail's end
 * side (the left of it in a right-to-left page), closed by an outside
 * click, Escape (through uiLayer), a scroll, a resize, or expanding the
 * sidebar again. A parent inside the flyout opens in place there, like
 * one in the full sidebar. While the sidebar is a rail, `aria-expanded`
 * says whether a parent's flyout is showing — on the parent's button, or,
 * for a parent that is a link (its disclosure button is hidden there), on
 * the link; expanded again, the buttons tell their sublists' own state.
 * Positioned through the CSSOM (CSP-clean), like dropdown.js. Hovering or
 * focusing a parent in the rail opens its flyout too (a parent that is a
 * link navigates on click, so a click alone could never show its
 * children).
 *
 * This file alone decides which sub-menu is a flyout; a script that needs
 * to know, or to open or close one, asks here:
 *
 *   uiCollapseSidebar.flyout.open(sublist)
 *     Shows a rail parent's sub-menu beside the rail, closing the flyout
 *     that was open. `false`, and nothing done, unless the sub-menu is a
 *     top-level one of a sidebar shown as the rail.
 *   uiCollapseSidebar.flyout.close()
 *     Closes the open flyout, if there is one.
 *   uiCollapseSidebar.flyout.isOpen(sublist)
 *     Whether this sub-menu is the open flyout.
 *
 * A flyout is a view of the sub-menu, not its state: closing it puts back
 * whether the sub-menu was open in the full sidebar
 * (`data-flyout-restore`, on it while it floats). One is open at a time,
 * and none outlives the rail (expanded, or a drawer below 992px) or a swap
 * that replaced its menu. A press on a rail parent is answered here, and
 * toggle.js is told to leave it (`uiToggle.leave`).
 *
 * Resizing (`[data-sidebar-resize]`, `Sidebar({ resizable })`): a pointer
 * drag, ← → (Shift: further), Home / End, and Enter or a double-click
 * (back to the theme's width) set `--layout-sidebar-width` on the sidebar within
 * `--sidebar-min-width` / `--sidebar-max-width`, stored per id
 * (`ui-sidebar-width:<id>`), with `sidebar:resize` (`detail.width`, px).
 *
 * The drawer (below 992px, opened by a SidebarToggle through toggle.js)
 * follows a finger or a mouse dragged towards its edge and closes past a
 * third of its width or on a flick (uiSwipe), else springs back; a link
 * picked in it (or a `[data-action]`) closes it, since the page may stay.
 *
 * A Dropdown open in the head or the foot puts `sidebar--panel-open` on
 * the sidebar while it shows, which lifts it above the content beside it.
 *
 * @event sidebar:collapse { collapsed }: on the sidebar when it folds to the
 *   rail or back
 * @event sidebar:resize { width }: on the sidebar when a person has set its
 *   width
 */
(() => {
  const KEY = "ui-sidebar-collapsed";
  const WIDTH_KEY = "ui-sidebar-width";
  const FLYOUT = "menu__sublist--flyout";
  const DESKTOP = "(min-width: 992px)";

  const read = (key) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null; // No persistence available: the default applies.
    }
  };
  const write = (key, value) => {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch {
      // Storage unavailable: the choice lasts for the page.
    }
  };
  const togglesOf = (sidebar) =>
    sidebar.id ? Array.from(document.querySelectorAll(`[data-collapse="#${CSS.escape(sidebar.id)}"]`)) : [];
  const isCollapsed = (sidebar) => sidebar.classList.contains("sidebar--collapsed");

  /** Shown as the icon rail: a collapsed sidebar is a full-width drawer below 992px. */
  const isRail = (sidebar) => isCollapsed(sidebar) && matchMedia(DESKTOP).matches;

  let shown = null; // the open flyout: { sublist, trigger, sidebar }
  const isFlyout = (sublist) => !!sublist && shown?.sublist === sublist;
  const inFlyout = (node) => node instanceof Node && !!shown?.sublist.contains(node);

  function closeFlyout() {
    if (!shown) return;
    const { sublist, sidebar } = shown;
    shown = null;
    // A sublist the server rendered open (the current section) goes back
    // to open, so expanding the sidebar again shows it where it was.
    const wasOpen = sublist.getAttribute("data-flyout-restore") === "open";
    sublist.removeAttribute("data-flyout-restore");
    sublist.classList.remove(FLYOUT);
    sublist.classList.toggle("is-open", wasOpen);
    sublist.hidden = !wasOpen;
    sublist.style.removeProperty("left");
    sublist.style.removeProperty("top");
    sublist.querySelector(".menu__flyout-title")?.remove();
    globalThis.uiLayer.closed(sublist);
    // The sidebar only outranks the content while a flyout is open
    // (sidebar.css), otherwise it would cover a dropdown near its edge.
    sidebar.classList.remove("sidebar--flyout-open");
    tellState(sublist, isRail(sidebar));
  }

  /** `aria-expanded` of the parent above a top-level sublist, on the control that shows. */
  function tellState(sublist, rail) {
    const { link, toggle } = parentAbove(sublist);
    const open = rail ? isFlyout(sublist) : sublist.classList.contains("is-open") && !sublist.hidden;
    toggle?.setAttribute("aria-expanded", String(open));
    if (link && link !== toggle) {
      if (rail) link.setAttribute("aria-expanded", String(open));
      else link.removeAttribute("aria-expanded");
    }
  }
  const parentAbove = (sublist) => ({
    link: sublist.parentElement?.querySelector(":scope > .menu__link"),
    toggle: sublist.parentElement?.querySelector(":scope > [data-toggle]"),
  });
  const topSublists = (sidebar) =>
    [...sidebar.querySelectorAll(".sidebar__nav .menu__sublist")].filter((el) =>
      !el.parentElement.closest(".menu__sublist")
    );
  const tellStates = (sidebar) => topSublists(sidebar).forEach((sublist) => tellState(sublist, isRail(sidebar)));

  function openFlyout(sublist, trigger = sublist && parentAbove(sublist).link) {
    const sidebar = sublist?.closest(".sidebar");
    if (!sidebar || !trigger || !isRail(sidebar) || sublist.parentElement.closest(".menu__sublist")) return false;
    if (!isFlyout(sublist)) {
      closeFlyout();
      globalThis.uiMotion.cancelExit(sublist); // its `hidden` would land on the flyout
      // The state closing goes back to.
      const wasOpen = sublist.classList.contains("is-open") && !sublist.hidden;
      sublist.setAttribute("data-flyout-restore", wasOpen ? "open" : "closed");
      shown = { sublist, trigger, sidebar };
      sublist.hidden = false;
      sidebar.classList.add("sidebar--flyout-open");
      const title = sidebar.querySelector("template[data-sidebar-flyout-title]")?.content.firstElementChild
        ?.cloneNode(true);
      if (title) {
        title.textContent = trigger.querySelector(".menu__link-label")?.textContent?.trim() ?? "";
        sublist.prepend(title);
      }
      sublist.classList.add(FLYOUT);
      tellState(sublist, true);
      globalThis.uiLayer.transient(sublist, () => {
        // Escape: focus goes back to the parent, which must not open it again.
        quiet = true;
        setTimeout(() => (quiet = false), 0);
        closeFlyout();
      }, { trigger });
    }
    placeFlyout();
    return true;
  }

  function placeFlyout() {
    const { sublist, trigger, sidebar } = shown;
    const r = trigger.getBoundingClientRect();
    const s = sidebar.getBoundingClientRect();
    // Beside the rail's end edge: its right in a left-to-right page, its
    // left in a right-to-left one.
    const rtl = getComputedStyle(sidebar).direction === "rtl";
    sublist.style.left = rtl ? `${Math.max(8, s.left - 4 - sublist.offsetWidth)}px` : `${s.right + 4}px`;
    sublist.style.top = `${r.top}px`;
    const height = sublist.offsetHeight;
    if (r.top + height > innerHeight - 8) sublist.style.top = `${Math.max(8, innerHeight - 8 - height)}px`;
  }

  globalThis.uiCollapseSidebar = {
    flyout: { open: (sublist) => openFlyout(sublist), close: closeFlyout, isOpen: isFlyout },
  };

  /* ------------------------------------------------------------ rail tips */
  const TIP = "data-sidebar-tip";
  const setTip = (el, label) => {
    el.setAttribute("data-tip", label);
    el.setAttribute("data-tip-side", "end");
    el.setAttribute(TIP, "");
  };
  const clearTip = (el) => {
    if (!el.hasAttribute(TIP)) return;
    el.removeAttribute("data-tip");
    el.removeAttribute("data-tip-side");
    el.removeAttribute(TIP);
  };

  // Labels are hidden in the rail: the tooltip says what the icon is.
  function applyTips(sidebar) {
    const rail = isRail(sidebar);
    sidebar.querySelectorAll(".menu__link").forEach((link) => {
      const label = link.querySelector(".menu__link-label")?.textContent?.trim();
      if (!label || (link.hasAttribute("data-tip") && !link.hasAttribute(TIP))) return;
      // A parent opens its flyout instead; a child lives in one.
      const parent = link.nextElementSibling?.matches(".menu__sublist, .menu__disclosure");
      if (rail && !parent && !link.closest(".menu__sublist")) setTip(link, label);
      else clearTip(link);
    });
    // A head control whose text is a `.sidebar__label` folds to its icon the
    // same way. A tip the control carried itself is left alone.
    sidebar.querySelectorAll(".sidebar__label").forEach((span) => {
      const control = span.closest("a, button, summary");
      const label = span.textContent?.trim();
      if (!control || !label || (control.hasAttribute("data-tip") && !control.hasAttribute(TIP))) return;
      if (rail) setTip(control, label);
      else clearTip(control);
    });
  }

  /* ------------------------------------------------------------- collapse */
  const DEFAULT_NAMES = { collapse: "Collapse sidebar", expand: "Expand sidebar" };

  /** The toggles' state and name follow the sidebar. */
  function sync(sidebar) {
    const collapsed = isCollapsed(sidebar);
    togglesOf(sidebar).forEach((toggle) => {
      toggle.setAttribute("aria-expanded", String(!collapsed));
      const name = toggle.getAttribute(collapsed ? "data-label-expand" : "data-label-collapse");
      const current = toggle.getAttribute("aria-label");
      if (name) toggle.setAttribute("aria-label", name);
      // Hand-written markup without the labels: swap the English defaults only.
      else if (current === DEFAULT_NAMES.collapse || current === DEFAULT_NAMES.expand) {
        toggle.setAttribute("aria-label", collapsed ? DEFAULT_NAMES.expand : DEFAULT_NAMES.collapse);
      }
    });
  }

  function setCollapsed(sidebar, collapsed, { store = false, emit = false, instant = false } = {}) {
    closeFlyout();
    if (instant && isCollapsed(sidebar) !== collapsed) {
      // A restored choice lands at once: no width animation on page load.
      sidebar.style.setProperty("transition", "none");
      sidebar.classList.toggle("sidebar--collapsed", collapsed);
      void sidebar.offsetWidth;
      sidebar.style.removeProperty("transition");
    } else sidebar.classList.toggle("sidebar--collapsed", collapsed);
    sync(sidebar);
    applyTips(sidebar);
    tellStates(sidebar);
    if (store && sidebar.id) write(`${KEY}:${sidebar.id}`, collapsed ? "1" : "0");
    if (emit) sidebar.dispatchEvent(new CustomEvent("sidebar:collapse", { bubbles: true, detail: { collapsed } }));
  }

  // Read once, before any sidebar stores anything: a sidebar the server
  // rendered collapsed must not decide for the others on this page.
  const legacy = read(KEY);

  function setup(sidebar) {
    if (togglesOf(sidebar).length) {
      const server = sidebar.getAttribute("data-sidebar-collapsed");
      if (server === "true" || server === "false") {
        setCollapsed(sidebar, server === "true", { store: true, instant: true });
      } else {
        const stored = (sidebar.id && read(`${KEY}:${sidebar.id}`)) ?? legacy;
        setCollapsed(sidebar, stored === "1" ? true : isCollapsed(sidebar), { instant: true });
      }
    } else applyTips(sidebar);
    setupResize(sidebar);
  }

  document.addEventListener("click", (event) => {
    const trigger = event.target.closest?.("[data-collapse]");
    if (!trigger) return;
    const selector = trigger.getAttribute("data-collapse");
    if (!selector || selector === "#") return;
    const target = globalThis.uiFind(selector);
    if (!target) return;
    setCollapsed(target, !isCollapsed(target), { store: true, emit: true });
  });

  /* ------------------------------------------------------------- flyouts */
  // Hover or focus on a parent in the rail shows its children; leaving
  // both the parent and the flyout closes it after a short grace period.
  let hoverTimer = 0;
  let quiet = false; // focus going back to a parent after Escape
  const parentOf = (target) => {
    const link = target.closest?.(".sidebar--collapsed .menu__link");
    if (!link || inFlyout(link) || !isRail(link.closest(".sidebar"))) return null;
    // A parent that is also a link has its disclosure between the two.
    let sublist = link.nextElementSibling;
    if (sublist?.classList.contains("menu__disclosure")) sublist = sublist.nextElementSibling;
    return sublist?.classList.contains("menu__sublist") ? { link, sublist } : null;
  };
  function hoverOpen(target) {
    const hit = parentOf(target);
    if (hit) {
      clearTimeout(hoverTimer);
      if (!isFlyout(hit.sublist)) openFlyout(hit.sublist, hit.link);
      return;
    }
    clearTimeout(hoverTimer);
    if (!inFlyout(target)) hoverTimer = setTimeout(closeFlyout, 220);
  }
  document.addEventListener("mouseover", (event) => hoverOpen(event.target));
  document.addEventListener("focusin", (event) => quiet || hoverOpen(event.target));

  // A click on a rail parent always ends with its children showing (Escape,
  // an outside click or leaving closes), so toggle.js must not flip the
  // sublist too: it listens on `document`, and <html> hears the click first.
  document.documentElement.addEventListener("click", (event) => {
    const hit = event.target.closest?.("[data-toggle]") && parentOf(event.target);
    if (hit && openFlyout(hit.sublist, hit.link)) globalThis.uiToggle.leave(event);
    else if (!inFlyout(event.target)) closeFlyout();
  });
  // A parent inside it opened or closed in place (toggle.js, on `document`,
  // has run by now): keep the panel on screen.
  addEventListener("click", (event) => {
    if (inFlyout(event.target) && event.target.closest?.("[data-toggle]")) placeFlyout();
  });
  // A flyout taller than the viewport scrolls itself: that scroll keeps it.
  addEventListener("scroll", (event) => {
    if (!inFlyout(event.target)) closeFlyout();
  }, { capture: true, passive: true });
  addEventListener("resize", closeFlyout, { passive: true });
  // A swap took the menu, flyout and all: the sidebar steps down again.
  document.addEventListener("rapid:swapped", () => {
    if (shown && !shown.sublist.isConnected) closeFlyout();
  });
  // Rail or drawer: the tips and the flyouts' state belong to the rail alone.
  const follow = (sidebar) => {
    applyTips(sidebar);
    tellStates(sidebar);
  };
  matchMedia(DESKTOP).addEventListener("change", () => {
    closeFlyout();
    document.querySelectorAll(".sidebar").forEach(follow);
  });

  /* -------------------------------------------------------------- resize */
  const handleOf = (sidebar) => sidebar.querySelector(":scope > [data-sidebar-resize]");

  /** A length custom property, resolved to px in the sidebar's own context. */
  function measure(sidebar, property, fallback) {
    const probe = document.createElement("div");
    probe.style.setProperty("position", "absolute");
    probe.style.setProperty("visibility", "hidden");
    probe.style.setProperty("width", `var(${property})`);
    sidebar.append(probe);
    const px = probe.offsetWidth;
    probe.remove();
    return px > 0 ? px : fallback;
  }

  function bounds(sidebar) {
    const min = measure(sidebar, "--sidebar-min-width", 192);
    return { min, max: Math.max(min, measure(sidebar, "--sidebar-max-width", 400)) };
  }

  function setWidth(sidebar, px, { persist = false, limits = bounds(sidebar) } = {}) {
    const width = Math.round(Math.min(limits.max, Math.max(limits.min, px)));
    sidebar.style.setProperty("--layout-sidebar-width", `${width}px`);
    describe(sidebar, width, limits);
    if (!persist) return;
    write(`${WIDTH_KEY}:${sidebar.id}`, String(width));
    sidebar.dispatchEvent(new CustomEvent("sidebar:resize", { bubbles: true, detail: { width } }));
  }

  function describe(sidebar, width, limits) {
    const handle = handleOf(sidebar);
    if (!handle) return;
    handle.setAttribute("aria-valuemin", String(Math.round(limits.min)));
    handle.setAttribute("aria-valuemax", String(Math.round(limits.max)));
    handle.setAttribute("aria-valuenow", String(width));
  }

  const widthOf = (sidebar) => measure(sidebar, "--layout-sidebar-width", sidebar.offsetWidth);

  function setupResize(sidebar) {
    if (!handleOf(sidebar) || !sidebar.id) return;
    const stored = Number(read(`${WIDTH_KEY}:${sidebar.id}`));
    if (stored > 0) setWidth(sidebar, stored);
    else describe(sidebar, Math.round(widthOf(sidebar)), bounds(sidebar));
  }

  document.addEventListener("pointerdown", (event) => {
    const handle = event.target.closest?.("[data-sidebar-resize]");
    if (!handle || event.button !== 0) return;
    const sidebar = handle.closest(".sidebar");
    if (!sidebar || isCollapsed(sidebar)) return;
    event.preventDefault();
    try {
      handle.setPointerCapture(event.pointerId);
    } catch { /* a synthetic pointer */ }
    const rtl = getComputedStyle(sidebar).direction === "rtl";
    const box = sidebar.getBoundingClientRect();
    const limits = bounds(sidebar);
    sidebar.classList.add("is-resizing");
    const move = (e) => {
      if (e.pointerId !== event.pointerId) return;
      setWidth(sidebar, rtl ? box.right - e.clientX : e.clientX - box.left, { limits });
    };
    const up = (e) => {
      if (e.pointerId !== event.pointerId) return;
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", up);
      handle.removeEventListener("pointercancel", up);
      sidebar.classList.remove("is-resizing");
      setWidth(sidebar, widthOf(sidebar), { persist: true, limits });
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", up);
    handle.addEventListener("pointercancel", up);
  });

  document.addEventListener("keydown", (event) => {
    const handle = event.target.closest?.("[data-sidebar-resize]");
    const sidebar = handle?.closest(".sidebar");
    if (!sidebar || event.altKey || event.ctrlKey || event.metaKey) return;
    const by = globalThis.uiKeys.step(event, { within: sidebar }) * (event.shiftKey ? 64 : 16);
    const limits = bounds(sidebar);
    const now = widthOf(sidebar);
    let next;
    if (by) next = now + by;
    else if (event.key === "Home") next = limits.min;
    else if (event.key === "End") next = limits.max;
    else if (event.key === "Enter") next = null;
    else return;
    event.preventDefault();
    // A key press lands at once: no width transition trailing behind it.
    sidebar.classList.add("is-resizing");
    if (next === null) resetWidth(sidebar);
    else setWidth(sidebar, next, { persist: true, limits });
    requestAnimationFrame(() => requestAnimationFrame(() => sidebar.classList.remove("is-resizing")));
  });

  document.addEventListener("dblclick", (event) => {
    const sidebar = event.target.closest?.("[data-sidebar-resize]")?.closest(".sidebar");
    if (sidebar) resetWidth(sidebar);
  });

  /** Back to the theme's width. */
  function resetWidth(sidebar) {
    sidebar.style.removeProperty("--layout-sidebar-width");
    write(`${WIDTH_KEY}:${sidebar.id}`, null);
    const width = Math.round(widthOf(sidebar));
    describe(sidebar, width, bounds(sidebar));
    sidebar.dispatchEvent(new CustomEvent("sidebar:resize", { bubbles: true, detail: { width } }));
  }

  /* -------------------------------------------------------------- drawer */
  // The open drawer is a fixed panel (sidebar.css, below 992px).
  const drawerOf = (node) => {
    const sidebar = node?.closest?.(".sidebar.is-open");
    return sidebar && getComputedStyle(sidebar).position === "fixed" ? sidebar : null;
  };

  // A link or a rAPId action picked inside the open drawer closes it.
  document.addEventListener("click", (event) => {
    const sidebar = event.target.closest?.(".sidebar.is-open");
    const pick = sidebar && event.target.closest("a[href], [data-action]");
    if (!pick || pick.matches("[data-toggle], [data-collapse]")) return;
    globalThis.uiToggle.close(sidebar);
  });

  let drag = null;
  document.addEventListener("pointerdown", (event) => {
    if (drag || event.button !== 0) return; // one pointer at a time
    const sidebar = drawerOf(event.target);
    if (!sidebar || event.target.closest("input, textarea, select, [contenteditable], [data-sidebar-resize]")) return;
    const box = sidebar.getBoundingClientRect();
    const beyond = document.documentElement.clientWidth - box.right;
    drag = {
      sidebar,
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      moved: false,
      samples: [],
      // The edge it hangs from; as wide as the screen, the start edge.
      right: Math.abs(box.left - beyond) < 1 ? getComputedStyle(sidebar).direction === "rtl" : box.left > beyond,
      shut: 0,
    };
  });

  document.addEventListener("pointermove", (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.moved) {
      if (Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) {
        drag = null; // a scroll of the nav, not a swipe
        return;
      }
      if (Math.abs(dx) < 5) return;
      drag.moved = true;
      drag.width = drag.sidebar.offsetWidth || 1;
      drag.sidebar.classList.add("is-dragging");
      try {
        drag.sidebar.setPointerCapture(event.pointerId);
      } catch { /* a synthetic pointer */ }
    }
    // How far towards its own edge (positive); the other way resists.
    const toward = drag.right ? dx : -dx;
    drag.shut = toward >= 0 ? toward : -Math.min(24, -toward / 4);
    drag.sidebar.style.setProperty("--sidebar-drag-x", `${drag.right ? drag.shut : -drag.shut}px`);
    globalThis.uiSwipe.track(drag.samples, toward);
  });

  function endDrag(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const { sidebar, moved, samples, shut, width } = drag;
    drag = null;
    if (!moved) return;
    const { uiSwipe } = globalThis; // swipe.js loads after this file
    uiSwipe.swallow(sidebar); // the click that ends a drag is not a pick of the link under it
    const flick = uiSwipe.speed(samples) > uiSwipe.FLICK;
    // Both land in one style change, so the offset and the close (or the
    // spring back) transition together from where the finger let go.
    sidebar.classList.remove("is-dragging");
    sidebar.style.removeProperty("--sidebar-drag-x");
    if (event.type !== "pointercancel" && (shut > width / 3 || (flick && shut > 0))) {
      globalThis.uiToggle.close(sidebar);
    }
  }
  document.addEventListener("pointerup", endDrag);
  document.addEventListener("pointercancel", endDrag);

  globalThis.uiInit(".sidebar", setup);

  // A Dropdown open in the head or the foot raises the sidebar the way a
  // flyout does (`sidebar--panel-open`, sidebar.css): its fixed panel stays
  // inside the sticky sidebar's stacking context, and the part past the
  // sidebar's edge painted under positioned content beside it. The panel
  // is shown until its exit animation ends (`hidden` comes last), so the
  // class follows `hidden`, whichever script opened or closed it.
  const PANEL = ".sidebar__head .dropdown__panel, .sidebar__foot .dropdown__panel";
  const raise = (sidebar) =>
    sidebar.classList.toggle(
      "sidebar--panel-open",
      [...sidebar.querySelectorAll(PANEL)].some((panel) => !panel.hidden),
    );
  const panels = new MutationObserver((records) => {
    const seen = new Set();
    for (const { target } of records) {
      const sidebar = target.closest?.(".sidebar");
      if (!sidebar || seen.has(sidebar)) continue;
      seen.add(sidebar);
      raise(sidebar);
    }
  });
  globalThis.uiInit(".sidebar", (sidebar) => {
    panels.observe(sidebar, { subtree: true, attributes: true, attributeFilter: ["hidden"] });
    raise(sidebar);
  });
})();
