/*
 * Menu.
 *
 * Current page. The server marks the current link; the browser knows two
 * things it cannot: which hash was followed (a `settings.html#tab-billing`
 * child of one page), and where a rAPId push (`data-push`, back/forward)
 * has moved the page since. On load, and on every hash change, the link
 * whose href is the *full* URL becomes current; after a push or a
 * `popstate`, the best match in each navigation (the full URL, else path
 * and query, else the path) does, the old one losing its mark. Every
 * parent above the current link carries `menu__link--current-parent` (in
 * the collapsed rail it is the only mark left), and a parent button reads
 * its hidden "current section" note.
 *
 * Choices. A `[data-menu-check]` item flips on a click — a checkbox on its
 * own, a radio unticking the others of its `data-menu-name` in the same
 * menu — (`aria-checked` in a menu, `aria-pressed` elsewhere) and
 * dispatches `menu:check` (`detail: { checked, name, value }`).
 *
 * Disabled items (`aria-disabled`) ignore clicks.
 *
 * `uiMenu` is the keyboard model every kit menu panel shares (Dropdown,
 * ContextMenu, Menubar): `uiMenu.items(container)` lists the usable items
 * in order, `uiMenu.key(event, container, { wrap })` handles ↑ ↓ Home End,
 * type-ahead, → on a parent (opens its submenu, focus on its first item)
 * and ← inside a submenu (closes it, focus back on its parent), the two
 * swapped on a right-to-left page (uiKeys), returning whether it took the
 * key.
 *
 * @event menu:check { checked, name, value }: on a checkbox or radio item when
 *   it is ticked or cleared
 */
(() => {
  const NAV_LINK = '.menu__link[href]:not([role="menuitem"])';
  let lastUrl = location.href;

  const scopeOf = (link) => link.closest("nav, .menu-scope") ?? link.closest(".menu__list:not(.menu__sublist)");

  function score(link, url) {
    const target = new URL(link.getAttribute("href"), location.href);
    if (target.origin !== url.origin) return 0;
    if (target.href === url.href) return 3;
    if (target.hash) return 0;
    if (target.pathname === url.pathname && target.search === url.search) return 2;
    if (target.pathname === url.pathname && !target.search) return 1;
    return 0;
  }

  function clear(scope) {
    scope.querySelectorAll(".menu__link").forEach((link) => {
      link.classList.remove("menu__link--active", "menu__link--current-parent");
      if (link.matches("a")) link.removeAttribute("aria-current");
    });
    scope.querySelectorAll(".menu__current-note").forEach((note) => (note.hidden = true));
  }

  function mark(link) {
    clear(scopeOf(link) ?? link.parentElement);
    link.classList.add("menu__link--active");
    link.setAttribute("aria-current", "page");
    // Every section above it opens (a rail's flyout is a view, not the section's state).
    let sublist = link.closest(".menu__sublist");
    for (; sublist; sublist = sublist.parentElement.closest(".menu__sublist")) {
      if (globalThis.uiCollapseSidebar?.flyout.isOpen(sublist)) break;
      sublist.hidden = false;
      sublist.classList.add("is-open");
      // In the collapsed rail an open section still shows nothing.
      const shown = getComputedStyle(sublist).display !== "none";
      document.querySelectorAll(`[data-toggle="#${CSS.escape(sublist.id)}"]`).forEach((t) =>
        t.setAttribute("aria-expanded", String(shown))
      );
    }
    markParents(link);
  }

  function markParents(link) {
    let sublist = link?.parentElement?.closest(".menu__sublist");
    while (sublist) {
      const parent = sublist.parentElement?.querySelector(":scope > .menu__link");
      if (parent) {
        parent.classList.add("menu__link--current-parent");
        if (parent.matches("a") && parent.getAttribute("aria-current") !== "page") {
          parent.setAttribute("aria-current", "true");
        }
        const note = parent.querySelector(".menu__current-note");
        if (note) note.hidden = false;
      }
      sublist = sublist.parentElement?.closest(".menu__sublist");
    }
  }

  /** `full`: after a push, the best match wins; otherwise only an exact (hash) one. */
  function sync(full) {
    const url = new URL(location.href);
    const best = new Map();
    document.querySelectorAll(NAV_LINK).forEach((link) => {
      const s = score(link, url);
      if (s < (full ? 1 : 3) || (!full && !link.getAttribute("href").includes("#"))) return;
      const scope = scopeOf(link);
      if (!scope) return;
      const seen = best.get(scope);
      if (!seen || s > seen.s) best.set(scope, { s, link });
    });
    best.forEach(({ link }) => mark(link));
    // Scopes with no match keep the server's marks; their parents too.
    document.querySelectorAll('.menu__link[aria-current="page"]').forEach(markParents);
  }

  globalThis.uiInit.ready(() => sync(false));
  addEventListener("hashchange", () => sync(false));
  addEventListener("popstate", () => {
    lastUrl = location.href;
    sync(true);
  });
  // A pushed swap changes the URL without a page load: follow it. (A swap
  // that pushed nothing leaves the marks as they are.)
  document.addEventListener("rapid:swapped", () => {
    const moved = location.href !== lastUrl;
    lastUrl = location.href;
    sync(moved);
  });

  /* ---------------------------------------------------------- disabled */
  document.addEventListener("click", (event) => {
    const off = event.target.closest?.('.menu__link[aria-disabled="true"]');
    if (!off) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);

  /* ----------------------------------------------------------- choices */
  document.addEventListener("click", (event) => {
    const item = event.target.closest?.("[data-menu-check]");
    if (!item || item.getAttribute("aria-disabled") === "true") return;
    const attr = item.hasAttribute("aria-checked") ? "aria-checked" : "aria-pressed";
    const radio = item.getAttribute("data-menu-check") === "radio";
    const name = item.getAttribute("data-menu-name");
    const on = radio ? true : item.getAttribute(attr) !== "true";
    if (radio) {
      const scope = item.closest('.menu__list:not(.menu__sublist), [role="menu"]') ?? item.parentElement;
      scope.querySelectorAll('[data-menu-check="radio"]').forEach((other) => {
        if (other !== item && other.getAttribute("data-menu-name") === name) other.setAttribute(attr, "false");
      });
    }
    item.setAttribute(attr, String(on));
    item.dispatchEvent(
      new CustomEvent("menu:check", {
        bubbles: true,
        detail: { checked: on, name, value: item.getAttribute("data-menu-value") },
      }),
    );
  });

  /* ---------------------------------------------------------- keyboard */
  const ITEM = 'a[href], a[role="menuitem"], button, [role^="menuitem"]';
  const usable = (el) => !el.matches(':disabled, [aria-disabled="true"]') && el.getClientRects().length > 0;
  const items = (container) => Array.from(container.querySelectorAll(ITEM)).filter(usable);
  const labelOf = (el) => (el.querySelector(".menu__link-label") ?? el).textContent;

  function key(event, container, { wrap = true } = {}) {
    const { uiKeys } = globalThis;
    const list = items(container);
    const at = event.target.closest?.(ITEM);
    if (!list.includes(at)) return false;
    let next = uiKeys.move(event, list, { axis: "y", within: container, wrap, current: at });
    const into = next ? 0 : uiKeys.step(event, { within: container });
    if (into > 0) {
      const id = at.getAttribute("aria-controls");
      const sub = at.hasAttribute("data-toggle") && id ? document.getElementById(id) : null;
      if (!sub || !container.contains(sub) || !sub.classList.contains("menu__sublist")) return false;
      if (sub.hidden) at.click();
      next = items(sub)[0];
    } else if (into < 0) {
      const sub = at.closest(".menu__sublist");
      if (!sub || !container.contains(sub) || sub === container) return false;
      next = container.querySelector(`[aria-controls="${CSS.escape(sub.id)}"]`);
      if (next && !sub.hidden) next.click();
    } else if (!next) {
      next = uiKeys.typeahead(event, list, { label: labelOf, within: container, current: at });
      if (next === null) return true; // a letter in a menu is never typing
    }
    if (!next) return false;
    event.preventDefault();
    next.focus({ preventScroll: true });
    return true;
  }

  globalThis.uiMenu = { items, key };
})();
