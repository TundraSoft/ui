/*
 * Dropdown: [data-toggle] (shared/js/toggle.js) opens the panel; this
 * closes it on choosing an item (a link, button or rAPId action inside the
 * panel), and uiLayer (shared/js/layer.js) on an outside click or Escape —
 * the top open panel only, focus back on the trigger.
 *
 * Inside a scroll container (a table body, a card with overflow) an
 * absolutely-positioned panel gets clipped, so the panel is switched to
 * fixed positioning at the trigger's viewport rect (set through the
 * CSSOM, which strict CSP allows — unlike a style *attribute*). A scroll
 * or resize re-places it while the trigger is still inside its container's
 * box, and closes it once the trigger scrolls out of view. (Closing on any
 * scroll made a keyboard user lose the menu: `html:focus-within` scrolls
 * smoothly, so the scroll from tabbing to the trigger is still running
 * when Enter opens it.)
 *
 * Search (on unless `searchable: false`): `[data-dropdown-search]` filters
 * the panel's items — `[data-dropdown-item]`s, else its `<li>`s — by their
 * own label; a parent stays while a child matches, and a sublist that
 * holds a match opens for the search (and shuts again after). A panel with
 * no items hides the box. Opening focuses the box (not on a touch tap: a
 * phone keyboard would cover the menu); ↓ moves into the items, ↑/↓ walk
 * the visible ones, ↑ from the first returns to the box, and Enter in the
 * box takes the first match. Closing clears the search.
 *
 * Keyboard (APG menu button): ↓ / ↑ on the trigger open with focus on the
 * first / last item; Home / End, type-ahead and → / ← for a submenu come
 * from uiMenu (menu.js); focus leaving the dropdown closes the panel.
 */
(() => {
  const openPanels = () => document.querySelectorAll(".dropdown__panel.is-open");
  const triggerFor = (panel) => document.querySelector(`[data-toggle="#${CSS.escape(panel.id)}"]`);
  const CLIPPERS = ".data-table__scroll, [data-dropdown-clip]";

  function place(panel, trigger) {
    if (!trigger?.closest(CLIPPERS)) return;
    const r = trigger.getBoundingClientRect();
    panel.classList.add("dropdown__panel--fixed");
    const width = panel.offsetWidth;
    const alignEnd = panel.classList.contains("dropdown__panel--end");
    let left = alignEnd ? r.right - width : r.left;
    left = Math.max(8, Math.min(left, innerWidth - width - 8));
    let top = r.bottom + 4;
    if (top + panel.offsetHeight > innerHeight - 8) top = Math.max(8, r.top - panel.offsetHeight - 4);
    panel.style.left = `${left}px`;
    panel.style.top = `${top}px`;
    panel.classList.toggle("dropdown__panel--above", top < r.top);
  }

  // Origin-aware: the panel grows out of its trigger — the middle of the
  // trigger along the panel's edge nearest it, whichever way the panel
  // was shifted, aligned or flipped.
  function originate(panel, trigger) {
    const t = trigger.getBoundingClientRect();
    const p = panel.getBoundingClientRect();
    const x = Math.max(0, Math.min(p.width, t.left + t.width / 2 - p.left));
    const y = panel.classList.contains("dropdown__panel--above") ? "100%" : "0";
    panel.style.setProperty("--dropdown-origin", `${Math.round(x)}px ${y}`);
  }

  const searchOf = (panel) => panel.querySelector("[data-dropdown-search]");
  function itemsOf(panel) {
    const body = panel.querySelector(".dropdown__body");
    if (!body) return [];
    const marked = body.querySelectorAll("[data-dropdown-item]");
    return Array.from(marked.length ? marked : body.querySelectorAll("li"));
  }
  /** An item's own label — a menu parent's button, not its whole sublist. */
  const labelOf = (item) =>
    (item.querySelector(":scope > a, :scope > button, :scope > .menu__link") ?? item).textContent.trim().toLowerCase();
  const visible = (el) => el.getClientRects().length > 0;
  /** The focusable controls of the visible items, in order. */
  const controlsOf = (panel) =>
    Array.from(panel.querySelectorAll(".dropdown__body a[href], .dropdown__body button:not([disabled])"))
      .filter((el) => visible(el) && el.getAttribute("aria-disabled") !== "true");

  function filter(panel, text) {
    const query = text.trim().toLowerCase();
    const items = itemsOf(panel);
    // Children before parents, so a parent knows whether a child matched.
    for (const item of items.slice().reverse()) {
      const childHit = items.some((other) => other !== item && item.contains(other) && !other.hidden);
      item.hidden = !(!query || labelOf(item).includes(query) || childHit);
    }
    // A parent that matched by its own label keeps its whole sublist.
    if (query) {
      items.filter((item) => !item.hidden && labelOf(item).includes(query)).forEach((item) => {
        items.forEach((other) => {
          if (item.contains(other)) other.hidden = false;
        });
      });
    }
    // Open the sublists that hold a match for the search; restore after.
    panel.querySelectorAll("[data-dropdown-opened]").forEach((list) => {
      if (query && list.closest("li:not([hidden])")) return;
      list.hidden = true;
      list.classList.remove("is-open");
      list.removeAttribute("data-dropdown-opened");
      panel.querySelector(`[data-toggle="#${CSS.escape(list.id)}"]`)?.setAttribute("aria-expanded", "false");
    });
    if (query) {
      panel.querySelectorAll(".dropdown__body li:not([hidden]) > ul[hidden]").forEach((list) => {
        if (!list.querySelector("li:not([hidden])")) return;
        list.hidden = false;
        list.classList.add("is-open");
        list.setAttribute("data-dropdown-opened", "");
        if (list.id) {
          panel.querySelector(`[data-toggle="#${CSS.escape(list.id)}"]`)?.setAttribute("aria-expanded", "true");
        }
      });
    }
    const empty = panel.querySelector("[data-dropdown-empty]");
    if (empty) empty.hidden = !query || items.some((item) => !item.hidden);
  }

  function reset(panel) {
    const box = searchOf(panel);
    if (!box) return;
    if (box.value) box.value = "";
    filter(panel, "");
    panel.querySelector(".dropdown__body")?.scrollTo?.(0, 0);
  }

  // Just opened: a fresh search, focused — or no box at all when there is
  // nothing in the panel to filter.
  function prepare(panel, event) {
    const box = searchOf(panel);
    // `focusFirst` (data-dropdown-focus-first): opened from the keyboard
    // (a click with no pointer behind it), focus goes to the first item.
    const first = () => {
      if (panel.hasAttribute("data-dropdown-focus-first") && event.detail === 0) {
        controlsOf(panel)[0]?.focus({ preventScroll: true });
      }
    };
    if (!box) return first();
    const wrap = box.closest(".dropdown__search") ?? box;
    wrap.hidden = itemsOf(panel).length === 0;
    if (wrap.hidden) return first();
    reset(panel);
    // A finger tap leaves the box unfocused: the phone's keyboard would
    // cover the menu. (uiPointer: a click carries no pointerType in Safari.)
    const touch = globalThis.uiPointer ? globalThis.uiPointer.touch(event) : event.pointerType === "touch";
    if (!touch) box.focus({ preventScroll: true });
  }

  function unplace(panel) {
    panel.classList.remove("dropdown__panel--fixed", "dropdown__panel--above");
    panel.style.removeProperty("--dropdown-origin");
    panel.style.removeProperty("left");
    panel.style.removeProperty("top");
    globalThis.uiFloat?.clear(panel);
  }

  function close(panel, trigger) {
    globalThis.uiLayer?.closed(panel);
    reset(panel);
    trigger?.setAttribute("aria-expanded", "false");
    panel.classList.remove("is-open");
    const hide = () => {
      panel.setAttribute("hidden", "");
      unplace(panel);
    };
    if (globalThis.uiMotion) globalThis.uiMotion.exit(panel, hide);
    else hide();
  }

  document.addEventListener("click", (event) => {
    // Its trigger closed it (toggle.js): off the layer stack.
    const toggler = event.target.closest?.("[data-toggle]");
    const toggled = toggler && globalThis.uiFind(toggler.getAttribute("data-toggle"));
    if (toggled?.classList.contains("dropdown__panel") && !toggled.classList.contains("is-open")) {
      globalThis.uiLayer?.closed(toggled);
    }
    openPanels().forEach((panel) => {
      const trigger = triggerFor(panel);
      if (trigger?.contains(event.target)) {
        // toggle.js just opened it (its listener runs first) — place it
        // afresh. A close by the trigger itself goes through toggle.js, not
        // close() here, so what the last opening left (fixed coordinates,
        // a typed search) is cleared now rather than trusted.
        unplace(panel);
        place(panel, trigger);
        if (!panel.classList.contains("dropdown__panel--fixed")) {
          const fit = globalThis.uiFloat?.fit(panel, { anchor: trigger, flip: true });
          panel.classList.toggle("dropdown__panel--above", fit?.below === false);
        }
        originate(panel, trigger);
        prepare(panel, event);
        // An outside click or Escape closes it (uiLayer).
        globalThis.uiLayer?.open(panel, {
          trigger,
          inside: [panel.closest(".dropdown")],
          close: () => close(panel, trigger),
        });
        return;
      }
      if (panel.contains(event.target)) {
        // A choice was made — close, unless the click was on something
        // that keeps the panel useful (a nested toggle, a form field).
        const item = event.target.closest("a[href], button, [data-action]");
        if (item && !item.hasAttribute("data-toggle")) close(panel, trigger);
      }
    });
  });

  document.addEventListener("input", (event) => {
    if (!event.target.matches?.("[data-dropdown-search]")) return;
    const panel = event.target.closest(".dropdown__panel");
    if (panel) filter(panel, event.target.value);
  });

  // Arrows between the search box and the visible items; Enter in the box
  // takes the first match (and never submits a form around the dropdown).
  // The items share the kit's menu keyboard (uiMenu, menu.js): Home / End,
  // type-ahead, → / ← for a submenu. A letter typed on an item goes to the
  // search box when there is one.
  document.addEventListener("keydown", (event) => {
    const panel = event.target.closest?.(".dropdown__panel.is-open");
    if (!panel) return;
    const box = searchOf(panel);
    const controls = controlsOf(panel);
    if (event.target === box) {
      if (event.key !== "ArrowDown" && event.key !== "Enter") return;
      event.preventDefault();
      if (event.key === "Enter") {
        // The first match that is an item, not a parent's sublist toggle.
        if (box.value.trim()) (controls.find((c) => !c.hasAttribute("data-toggle")) ?? controls[0])?.click();
      } else controls[0]?.focus();
      return;
    }
    if (event.key === "Enter" || event.key === "Tab") return; // a focused link or button does its own thing
    const i = controls.indexOf(event.target.closest?.("a, button"));
    if (i < 0) return;
    const boxShown = box && visible(box);
    const printable = event.key.length === 1 && /\S/.test(event.key) && !event.ctrlKey && !event.metaKey &&
      !event.altKey;
    if (boxShown && printable) {
      box.focus(); // the key's character lands in the box
      return;
    }
    if (event.key === "ArrowUp" && i === 0) {
      event.preventDefault();
      (boxShown ? box : controls[controls.length - 1]).focus();
      return;
    }
    const body = panel.querySelector(".dropdown__body") ?? panel;
    if (globalThis.uiMenu?.key(event, body, { wrap: true })) return;
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const next = i + (event.key === "ArrowDown" ? 1 : -1);
    controls[(next + controls.length) % controls.length].focus();
  });

  // The menu-button keys on a trigger: ↓ opens with focus on the first
  // item, ↑ on the last (already open: just moves into it).
  document.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return;
    const trigger = event.target.closest?.(".dropdown__trigger[data-toggle]");
    const panel = trigger && globalThis.uiFind(trigger.getAttribute("data-toggle"));
    if (!panel?.classList.contains("dropdown__panel")) return;
    event.preventDefault();
    if (!panel.classList.contains("is-open")) trigger.click();
    const controls = controlsOf(panel);
    (event.key === "ArrowDown" ? controls[0] : controls[controls.length - 1])?.focus({ preventScroll: true });
  });

  // Focus moving out of the dropdown (Tab past its last item, a click on
  // another control) closes the panel: it would cover what now has focus.
  // Focus going nowhere is left to uiLayer's outside press (a press on a
  // non-focusable item moves focus to nothing in Safari).
  document.addEventListener("focusout", (event) => {
    const root = event.target.closest?.(".dropdown");
    const to = event.relatedTarget;
    if (!root || !(to instanceof Node) || root.contains(to)) return;
    root.querySelectorAll(":scope > .dropdown__panel.is-open").forEach((panel) => {
      if (globalThis.uiLayer && !globalThis.uiLayer.isOpen(panel)) return;
      close(panel, triggerFor(panel));
    });
  });

  // Still inside its container's box (the viewport does not matter: a
  // panel that follows an off-screen trigger is off-screen too, and the
  // page may be mid-scroll towards a trigger that was just focused).
  const inView = (trigger) => {
    const clip = trigger.closest(CLIPPERS)?.getBoundingClientRect();
    const r = trigger.getBoundingClientRect();
    return !clip || (r.bottom > clip.top && r.top < clip.bottom && r.right > clip.left && r.left < clip.right);
  };
  const followFixed = () => {
    document.querySelectorAll(".dropdown__panel--fixed.is-open").forEach((panel) => {
      const trigger = triggerFor(panel);
      if (trigger && inView(trigger)) place(panel, trigger);
      else close(panel, trigger);
    });
  };
  addEventListener("scroll", followFixed, { capture: true, passive: true });
  addEventListener("resize", followFixed, { passive: true });
})();
