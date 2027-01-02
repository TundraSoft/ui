/*
 * Tabs: click or arrow-key selection with a roving tabindex, and a
 * `#tab-<id>` deep link honoured on load, on hashchange and after a rAPId
 * swap. The arrow keys follow the list as it is laid out: Left / Right
 * along a horizontal strip (swapped right to left: uiKeys), Up / Down along a vertical list (from 768px
 * with `orientation: "vertical"`; `aria-orientation` is kept in step),
 * Home / End either way. A tab with `aria-disabled="true"` is skipped by
 * the keys and ignored by clicks and deep links. Choosing a tab dispatches
 * `tabs:change` on it (`detail: { tab, panel }`). `tabs:refresh` on (or
 * inside) a strip re-measures its indicator after a script moved the
 * current tab itself.
 *
 * `.tabs--clip` (`indicator: "clip"`): instead of the bar or the thumb, a
 * copy of the strip painted in the selected style (shared/js/clip.js) is
 * clipped to the selected tab. The clip slides on a click and jumps on the
 * arrow keys, Home / End and a resize.
 *
 * A horizontal strip longer than its box scrolls sideways with no
 * scrollbar; the end that hides more tabs fades (`data-more-start` /
 * `data-more-end`, shared/js/scroll.js), so a mouse user sees there is more.
 *
 * `uiTabs.show(panel)` selects the tab of a panel, at once: a script about
 * to take the person to something inside it (shared/js/details.js: a field
 * the form refused). `uiTabs.tabOf(panel)` is that tab, null when it is
 * disabled. A plain form the browser refuses over a field in a panel that
 * is not shown has that tab selected first: the browser cannot point at a
 * hidden field, and would block the submit without a word.
 *
 * @event tabs:change { tab, panel }: on the tab when another panel is shown
 * @listens tabs:refresh: measures the indicator again after a tab's text
 *   changed
 */
(() => {
  const disabled = (tab) => tab.getAttribute("aria-disabled") === "true";
  // The stylesheet decides (a vertical list is a row again on a phone).
  const vertical = (list) => getComputedStyle(list).flexDirection.startsWith("column");
  const selectedOf = (list) =>
    list.querySelector(':scope > .tabs__tab[aria-selected="true"], :scope > .tabs__tab[aria-current="page"]');

  document.addEventListener("click", (event) => {
    const tab = event.target.closest?.(".tabs__tab");
    // TabLinks are plain links to other pages: nothing to activate here.
    if (tab && tab.tagName !== "A" && !disabled(tab)) activate(tab);
  });

  document.addEventListener("keydown", (event) => {
    const tab = event.target.closest?.(".tabs__tab");
    if (!tab || tab.tagName === "A") return;
    const all = [...tab.parentElement.querySelectorAll(":scope > .tabs__tab")];
    // From where focus is (possibly a disabled tab a click focused) to the
    // nearest tab that can be chosen, wrapping at the ends.
    const end = globalThis.uiKeys.edge(event);
    const next = globalThis.uiKeys.move(event, all.filter((t) => !disabled(t) || (t === tab && !end)), {
      axis: vertical(tab.parentElement) ? "y" : "x",
      within: tab.parentElement,
      current: tab,
    });
    if (!next || disabled(next)) return;
    event.preventDefault();
    // A keyboard action never animates: the clip copy jumps.
    if (next.getAttribute("aria-selected") !== "true") globalThis.uiClip.instant(next.parentElement);
    // preventScroll: activate() scrolls the strip itself; the page stays put.
    next.focus({ preventScroll: true });
    // Arrow keys walk the tabs fast and often: the panel swaps at once.
    activate(next, { still: true });
  });

  // `within`: after a swap only a tab that arrived with the swapped markup
  // follows the hash. Re-applying it to tabs that were already on the page
  // would undo the choice the person made since.
  function deepLink(within) {
    if (location.hash.length < 2) return;
    const target = document.querySelector(`.tabs__tab#${CSS.escape(location.hash.slice(1))}`);
    if (!target || disabled(target)) return;
    if (within && !(within instanceof Element && within.contains(target))) return;
    activate(target);
    // Fragment navigation focuses the target element, and since that is
    // not a pointer interaction the tab paints its :focus-visible ring —
    // which reads as a stray border to someone who just clicked a
    // sidebar link. Drop that programmatic focus; keyboard users who
    // Tab into the list still get the ring.
    const unfocus = () => {
      if (document.activeElement === target) target.blur();
    };
    unfocus();
    setTimeout(unfocus, 50);
  }

  deepLink();
  addEventListener("load", () => deepLink());
  addEventListener("hashchange", () => deepLink());
  document.addEventListener("rapid:swapped", (event) => deepLink(event.target));

  function activate(tab, { still = false } = {}) {
    const tabs = tab.closest(".tabs");
    if (!tabs) return;
    const changed = tab.getAttribute("aria-selected") !== "true";
    // Direction-aware: the new panel slides in from the side of the tab
    // that was picked — forward from the end, back from the start.
    const all = [...tabs.querySelectorAll(":scope > .tabs__list > .tabs__tab")];
    const from = all.findIndex((t) => t.getAttribute("aria-selected") === "true");
    const dir = from < 0 ? 0 : Math.sign(all.indexOf(tab) - from);
    all.forEach((candidate) => {
      const selected = candidate === tab;
      candidate.setAttribute("aria-selected", String(selected));
      candidate.setAttribute("tabindex", selected ? "0" : "-1");
    });
    let shown = null;
    tabs.querySelectorAll(":scope > .tabs__panel").forEach((panel) => {
      const mine = panel.id === tab.getAttribute("aria-controls");
      panel.toggleAttribute("hidden", !mine);
      if (mine) shown = panel;
    });
    if (changed && dir && shown && !still && !globalThis.uiMotion.reduced()) {
      shown.style.setProperty("--tabs-dir", String(dir));
      globalThis.uiMotion.beat(shown, "is-entering");
    }
    reveal(tab.parentElement);
    place(tab.parentElement);
    if (changed) tab.dispatchEvent(new CustomEvent("tabs:change", { bubbles: true, detail: { tab, panel: shown } }));
  }

  function tabOf(panel) {
    const tab = [...(panel.closest(".tabs")?.querySelectorAll(":scope > .tabs__list > .tabs__tab") ?? [])]
      .find((t) => t.getAttribute("aria-controls") === panel.id);
    return tab && !disabled(tab) ? tab : null;
  }
  function show(panel) {
    const tab = tabOf(panel);
    if (!tab || !panel.hidden) return;
    globalThis.uiClip.instant(tab.parentElement);
    activate(tab, { still: true });
  }
  globalThis.uiTabs = { tabOf, show };

  // `invalid` also comes of a script's own checkValidity(): only the first
  // one of a submit being pressed moves the tabs.
  let sending = null;
  document.addEventListener("click", (event) => {
    const button = event.target.closest?.("button, input");
    if (!button?.form || !["submit", "image"].includes(button.type)) return;
    sending = button.form;
    setTimeout(() => (sending = null));
  }, true);
  document.addEventListener("invalid", (event) => {
    if (!sending || event.target.form !== sending) return;
    sending = null;
    if (event.target.closest(".tabs__panel[hidden]")) globalThis.uiDetails.reveal(event.target);
  }, true);

  /* ------------------------------------------------ sliding indicator */
  // The selected tab's box goes onto the list as custom properties (CSSOM,
  // CSP-clean): --tabs-x / --tabs-w along the strip, --tabs-y / --tabs-h
  // down a vertical list (the pills thumb uses all four). tabs.css paints
  // the bar or the thumb from them. Measured in the list's content, so a
  // scrolled strip still lines up.
  function place(list) {
    if (!list?.classList.contains("tabs__list")) return;
    edges(list);
    // A list rendered vertical says so in aria-orientation; where the
    // stylesheet lays it out as a row (below 768px) the attribute, and with
    // it the keys a screen reader announces, follows the layout.
    if (list.hasAttribute("aria-orientation")) {
      list.setAttribute("aria-orientation", vertical(list) ? "vertical" : "horizontal");
    }
    const tab = selectedOf(list);
    if (!tab) {
      list.style.setProperty("--tabs-w", "0px");
      list.style.setProperty("--tabs-h", "0px");
      clip(list, null);
      return;
    }
    const l = list.getBoundingClientRect();
    const t = tab.getBoundingClientRect();
    const rtl = getComputedStyle(list).direction === "rtl";
    const x = rtl ? l.right - t.right - list.scrollLeft : t.left - l.left + list.scrollLeft;
    list.style.setProperty("--tabs-x", `${rtl ? -x : x}px`);
    list.style.setProperty("--tabs-w", `${t.width}px`);
    list.style.setProperty("--tabs-y", `${t.top - l.top + list.scrollTop}px`);
    list.style.setProperty("--tabs-h", `${t.height}px`);
    list.setAttribute("data-tabs-ready", "");
    clip(list, tab);
  }

  /**
   * A strip longer than its box fades the end that holds more tabs
   * (`data-more-start` / `data-more-end`, uiScroll.edges; tabs.css). A list
   * standing vertical (from 768px) never scrolls sideways: no fade.
   */
  function edges(list) {
    if (!vertical(list)) return globalThis.uiScroll.edges(list);
    list.removeAttribute("data-more-start");
    list.removeAttribute("data-more-end");
  }

  /** The clip copy (`.tabs--clip`): built from the real tabs, clipped to the selected one. */
  function clip(list, tab) {
    if (!list.parentElement?.classList.contains("tabs--clip")) return;
    const tabs = [...list.querySelectorAll(":scope > .tabs__tab")];
    const copy = globalThis.uiClip.sync(list, tabs, {
      copyClass: "tabs__clip",
      itemClass: "tabs__clip-tab",
    });
    list.toggleAttribute("data-tabs-clip", globalThis.uiClip.place(copy, tabs.indexOf(tab)));
  }

  /** Scroll a strip longer than its box — the strip only, never the page — so the selected tab shows. */
  function reveal(list) {
    if (!list?.classList.contains("tabs__list") || list.scrollWidth <= list.clientWidth) return;
    const tab = selectedOf(list);
    if (!tab) return;
    const l = list.getBoundingClientRect();
    const t = tab.getBoundingClientRect();
    const pad = 8;
    if (t.left < l.left + pad) list.scrollLeft -= l.left + pad - t.left;
    else if (t.right > l.right - pad) list.scrollLeft += t.right - (l.right - pad);
  }

  // Scrolling the strip moves the fade with it.
  globalThis.uiScroll.track(".tabs__list", { min: 64 });

  const observer = new ResizeObserver((entries) =>
    // A frame later, never inside the observer's own delivery (WebKit
    // reports a write there as a loop); and still — a resize is no gesture.
    requestAnimationFrame(() =>
      entries.forEach((e) => {
        globalThis.uiClip.instant(e.target);
        place(e.target);
      })
    )
  );
  // A strip that arrives is scrolled to its selected tab; after a swap
  // every strip is measured again (the layout may have moved), but one the
  // person has scrolled since stays put.
  globalThis.uiInit(".tabs__list", (list) => {
    reveal(list);
    place(list);
    observer.observe(list); // uiInit sets a strip up once
  });
  // `within`: true scrolls every strip, an element only the strips inside
  // it (what a swap brought — new strips are already set up above, this
  // covers one the swap kept), nothing else is scrolled.
  const placeAll = (within) =>
    document.querySelectorAll(".tabs__list").forEach((list) => {
      if (within === true || (within instanceof Element && within.contains(list))) reveal(list);
      globalThis.uiClip.instant(list);
      place(list);
    });
  addEventListener("load", () => placeAll(true));
  addEventListener("resize", () => placeAll(true), { passive: true });
  document.addEventListener("rapid:swapped", (event) => placeAll(event.target));
  // A script that moved the current tab itself (TabLinks filtering in
  // place, the Inbox's Unread / All) asks for the indicator to follow.
  document.addEventListener("tabs:refresh", (event) => {
    const list = event.target.closest?.(".tabs")?.querySelector(".tabs__list");
    if (list) place(list);
  });
})();
