/*
 * FAB: with data-fab-hide-on-scroll the button slides away while the
 * page scrolls down and returns on the way up (rAF-throttled; under
 * reduced motion the class still flips, the CSS just does not animate).
 * An open speed dial is never hidden; keyboard focus shows a hidden FAB
 * (CSS).
 *
 * Speed dial ([data-fab-dial], Fab({ actions })): the FAB
 * ([data-fab-dial-trigger]) is a menu button for the `role="menu"` list
 * beside it. A click, Enter, Space, ↑ or ↓ opens it and focuses the first
 * action (the nearest); in the menu ↑/↓ walk the actions (wrapping; the
 * list runs bottom to top), Home/End jump; Escape or a press outside
 * closes it through uiLayer, focus back on the FAB; Tab or focus leaving
 * closes it. A pick closes it (a button action returns focus to the FAB);
 * an `aria-disabled` action does nothing. The actions are roving
 * (`tabindex="-1"`, set here so a page without the script can Tab to them).
 */
(() => {
  let last = scrollY;
  let ticking = false;

  function update() {
    ticking = false;
    const y = scrollY;
    const down = y > last + 4;
    const up = y < last - 4;
    if (down || up || y < 8) {
      document.querySelectorAll("[data-fab-hide-on-scroll]").forEach((fab) => {
        if (fab.classList.contains("is-open")) return;
        fab.classList.toggle("fab--hidden", down && y > 80);
      });
    }
    last = y;
  }

  addEventListener("scroll", () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(update);
  }, { passive: true });

  /* ---------------------------------------------------------- speed dial */
  const DIAL = "[data-fab-dial]";
  const menuOf = (dial) => dial.querySelector(":scope > .fab-dial__menu");
  const triggerOf = (dial) => dial.querySelector(":scope > [data-fab-dial-trigger]");
  const itemsOf = (dial) => [...(menuOf(dial)?.querySelectorAll('[role="menuitem"]') ?? [])];
  const isOpen = (dial) => dial.classList.contains("is-open");

  globalThis.uiInit?.(DIAL, (dial) => {
    itemsOf(dial).forEach((item) => (item.tabIndex = -1));
  });

  function open(dial) {
    const menu = menuOf(dial);
    const trigger = triggerOf(dial);
    if (!menu || !trigger || isOpen(dial)) return;
    globalThis.uiMotion?.cancelExit(menu);
    menu.hidden = false;
    dial.classList.add("is-open");
    dial.classList.remove("fab--hidden");
    trigger.setAttribute("aria-expanded", "true");
    globalThis.uiLayer?.open(menu, { trigger, inside: [dial], close: () => close(dial) });
    itemsOf(dial)[0]?.focus({ preventScroll: true });
  }

  function close(dial, refocus = false) {
    const menu = menuOf(dial);
    const trigger = triggerOf(dial);
    if (!menu || !isOpen(dial)) return;
    globalThis.uiLayer?.closed(menu);
    dial.classList.remove("is-open");
    trigger?.setAttribute("aria-expanded", "false");
    const hide = () => (menu.hidden = true);
    if (globalThis.uiMotion) globalThis.uiMotion.exit(menu, hide);
    else hide();
    if (refocus) trigger?.focus({ preventScroll: true });
  }

  document.addEventListener("click", (event) => {
    const trigger = event.target.closest?.("[data-fab-dial-trigger]");
    const dial = trigger?.closest(DIAL);
    if (dial) {
      if (isOpen(dial)) close(dial, true);
      else open(dial);
      return;
    }
    const item = event.target.closest?.('.fab-dial__menu [role="menuitem"]');
    const owner = item?.closest(DIAL);
    if (!owner) return;
    if (item.getAttribute("aria-disabled") === "true") {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    // A link navigates; a button's action ran: focus back on the FAB.
    close(owner, !item.matches("a"));
  });

  document.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const trigger = event.target.closest?.("[data-fab-dial-trigger]");
    if (trigger && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
      const dial = trigger.closest(DIAL);
      if (!dial) return;
      event.preventDefault();
      open(dial);
      itemsOf(dial)[0]?.focus({ preventScroll: true });
      return;
    }
    const item = event.target.closest?.('.fab-dial__menu [role="menuitem"]');
    const dial = item?.closest(DIAL);
    if (!dial) return;
    if (event.key === "Tab") {
      close(dial);
      return;
    }
    const items = itemsOf(dial);
    const i = items.indexOf(item);
    let next = null;
    // The list runs bottom to top: ↑ is the next action, ↓ the one before.
    if (event.key === "ArrowUp") next = items[(i + 1) % items.length];
    else if (event.key === "ArrowDown") next = items[(i - 1 + items.length) % items.length];
    else if (event.key === "Home") next = items[0];
    else if (event.key === "End") next = items[items.length - 1];
    else if (event.key === " " && item.matches("a")) {
      event.preventDefault();
      item.click();
      return;
    }
    if (!next) return;
    event.preventDefault();
    next.focus({ preventScroll: true });
  });

  document.addEventListener("focusout", (event) => {
    const dial = event.target.closest?.(DIAL);
    if (!dial || !isOpen(dial)) return;
    const next = event.relatedTarget;
    // Focus going nowhere (a press on the page) is the outside click's to judge.
    if (next && !dial.contains(next)) close(dial);
  });
})();
