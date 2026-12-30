/*
 * Explorer (components/explorer): small enhancements; everything else is
 * links, forms, a native <details> and the DataTable's own script.
 *
 * - `[data-explorer-view]` buttons (the switch without `viewHref`) set
 *   `data-view` on their explorer and mark the pressed one. With `viewHref`
 *   the switch is links and rAPId swaps the explorer instead.
 * - In an explorer marked `data-explorer-context`, right-clicking a row, or
 *   Shift+F10 / the context-menu key inside it, opens that row's ⋮ menu
 *   (`[data-row-actions]`, the shown one: the in-row strip in a list with
 *   `actionsDisplay: "strip"`, the folded icon strip's ⋮ with "icons" and
 *   `actionsCollapse`) — the same items, so there is one set to keep
 *   right. Text fields keep the browser's own menu.
 * - With `actionsDisplay: "icons"` on a page with an ActionSheet, the ⋮ of a
 *   tile or a phone card opens that sheet with the menu's items, as the same
 *   strip does in a DataTable. A right-click still opens the menu itself.
 * - An explorer with a folder panel is a size container. In a browser that
 *   makes one a stacking context (older ones do) it is marked
 *   `data-explorer-contained`, and explorer.css lifts it while a menu is
 *   open inside it.
 */
(() => {
  // Measured once: does a size container hold a fixed box inside it?
  let contains;
  function containerHolds() {
    const box = document.createElement("div");
    const held = document.createElement("span");
    const at = (el, top) => {
      for (const [k, v] of [["position", "fixed"], ["top", top], ["left", "0"], ["visibility", "hidden"]]) {
        el.style.setProperty(k, v);
      }
    };
    at(box, "10px");
    at(held, "0");
    box.style.setProperty("container-type", "inline-size");
    box.append(held);
    document.body.append(box);
    const holds = held.getBoundingClientRect().top > 5;
    box.remove();
    return holds;
  }

  globalThis.uiInit("[data-explorer]:not(.explorer--flat)", (root) => {
    contains ??= containerHolds();
    root.toggleAttribute("data-explorer-contained", contains);
  });

  document.addEventListener("click", (event) => {
    const button = event.target.closest?.("[data-explorer-view]");
    const root = button?.closest("[data-explorer]");
    if (!root) return;
    root.setAttribute("data-view", button.getAttribute("data-explorer-view"));
    for (const other of root.querySelectorAll("[data-explorer-view]")) {
      if (other.closest("[data-explorer]") === root) other.setAttribute("aria-pressed", String(other === button));
    }
  });

  /** The explorer row `target` is in, when that explorer opens menus on a right-click. */
  function rowOf(target) {
    const row = target.closest?.("tr[data-row-key]");
    const root = row?.closest("[data-explorer]");
    return root?.hasAttribute("data-explorer-context") ? row : null;
  }

  let asMenu = false; // a right-click or a menu key asked for the menu itself
  function openMenu(row) {
    // With actionsDisplay "strip" a row holds a strip kebab and a menu
    // kebab, one of them hidden by the view or the width: take the shown one.
    // With "icons" + actionsCollapse the shown one is the icon strip's ⋮:
    // a click from script (detail 0) expands it with focus on the first
    // icon; one already expanded takes focus on that icon.
    const trigger = [...row.querySelectorAll("[data-row-actions], [data-action-strip-more]")]
      .find((el) => el.getClientRects().length > 0);
    if (!trigger) return false;
    if (trigger.getAttribute("aria-expanded") !== "true") {
      asMenu = true;
      trigger.click();
      asMenu = false;
    } else if (trigger.hasAttribute("data-action-strip-more")) {
      (trigger.closest(".action-strip")?.querySelector("[data-action-strip-item]") ?? trigger).focus();
    } else trigger.focus();
    return true;
  }

  // Captured, so the menu's own handler never sees a press the sheet took.
  document.addEventListener("click", (event) => {
    const more = event.target.closest?.(".explorer--icons .explorer__menu [data-row-actions]");
    if (!more || asMenu || more.getAttribute("aria-expanded") === "true") return;
    const menu = globalThis.uiFind(more.getAttribute("data-row-actions"));
    if (!menu) return;
    // The menu draws no icons: each is the one its action has elsewhere in the row.
    const drawn = [...more.closest("tr").querySelectorAll(".explorer__quick :is(a, button), [data-action-strip-item]")];
    const wordOf = (el) => (el.querySelector(".sr-only") ?? el).textContent.trim() || el.getAttribute("aria-label");
    const shown = globalThis.uiActionSheet.open("", {
      name: menu.getAttribute("aria-label"),
      items: [...menu.querySelectorAll(".data-table__row-menu-item")],
      more,
      iconOf: (item) => drawn.find((el) => wordOf(el) === item.textContent.trim())?.querySelector("svg"),
    });
    if (shown) event.stopPropagation();
  }, true);

  document.addEventListener("contextmenu", (event) => {
    if (event.target.closest?.("input, textarea, select, [contenteditable]")) return;
    const row = rowOf(event.target);
    if (row && openMenu(row)) event.preventDefault();
  });

  // The folder picker is a native <details>; the script only closes
  // it on a click outside or on Escape (uiLayer: focus back on its summary,
  // and a dialog around it stays open).
  document.addEventListener("click", (event) => {
    for (const picker of document.querySelectorAll(".explorer__picker[open]")) {
      if (!picker.contains(event.target)) picker.removeAttribute("open");
    }
  });

  document.addEventListener("toggle", (event) => {
    const picker = event.target;
    if (!picker.matches?.(".explorer__picker")) return;
    const { uiLayer } = globalThis;
    if (!picker.open) return uiLayer.closed(picker);
    uiLayer.transient(picker, () => picker.removeAttribute("open"), { trigger: picker.querySelector("summary") });
  }, true);

  document.addEventListener("keydown", (event) => {
    if (event.key !== "ContextMenu" && !(event.key === "F10" && event.shiftKey)) return;
    const row = rowOf(event.target);
    if (row && openMenu(row)) event.preventDefault();
  });
})();
