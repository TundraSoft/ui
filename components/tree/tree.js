/*
 * Tree view (APG "tree view" pattern). The markup renders every branch
 * open; on init the parents not marked expanded (`aria-expanded="false"`)
 * get their group hidden. A click on the chevron toggles a branch; a
 * click on a row selects it (and a link row navigates). Keyboard, with a
 * roving tabindex on the <li>s: ↓/↑ move through the visible items,
 * → opens a closed parent or moves into its first child, ← closes an
 * open parent or moves to the parent (swapped right to left), Home/End,
 * Enter/Space activates (follows the link, else toggles), and typing the
 * first letters of a label jumps to it. Selecting a link row moves
 * `aria-current="page"` to it. A disabled item (`aria-disabled="true"`)
 * answers no click and is passed by every key; the children of one that is
 * rendered open stay reachable. Two events bubble from the item:
 * `tree:select` (`detail: { id, href }`) when a row is picked, and
 * `tree:toggle` (`detail: { id, expanded }`) when a branch opens or
 * closes. A lazy parent (`data-tree-action`) fetches
 * its children through `rapid.swap()` the first time it opens; a failure
 * shows the root's `data-label-failed` in its place.
 *
 * @event tree:toggle { id, expanded }: on an item when its branch opens or
 *   closes
 * @event tree:select { id, href }: on an item when it is selected
 */
(() => {
  const ITEM = '[role="treeitem"]';
  const groupOf = (item) => item.querySelector(":scope > .tree__group");
  const isOpen = (item) => item.getAttribute("aria-expanded") === "true";
  const treeOf = (item) => item.closest("[data-tree]");
  const usable = (item) => item.getAttribute("aria-disabled") !== "true";

  const tell = (item, name, detail) =>
    item.dispatchEvent(new CustomEvent(name, { bubbles: true, detail: { id: item.id, ...detail } }));

  function toggle(item) {
    if (!groupOf(item)) return;
    setOpen(item, !isOpen(item));
    tell(item, "tree:toggle", { expanded: isOpen(item) });
  }

  function setOpen(item, on) {
    const group = groupOf(item);
    if (!group) return;
    item.setAttribute("aria-expanded", on ? "true" : "false");
    group.hidden = !on;
    item.toggleAttribute("data-tree-expanded", on);
    if (on) load(item, group);
  }

  // A lazy branch (data-tree-action): its children come from the server on
  // the first expand, swapped into the group (TreeBranch on the route).
  function load(item, group) {
    const url = item.getAttribute("data-tree-action");
    if (!url || item.hasAttribute("data-tree-loading")) return;
    item.setAttribute("data-tree-loading", "");
    const fail = () => {
      item.removeAttribute("data-tree-loading");
      group.removeAttribute("aria-busy");
      const status = group.querySelector(".tree__status");
      if (status) {
        status.textContent = treeOf(item)?.getAttribute("data-label-failed") ||
          "Could not load this folder. Close it and open it again to retry.";
      }
    };
    if (!globalThis.rapid?.swap || !group.id) return fail();
    Promise.resolve(globalThis.rapid.swap(url, `#${CSS.escape(group.id)}`)).then((ok) => {
      if (ok === false) return fail();
      item.removeAttribute("data-tree-loading");
      item.removeAttribute("data-tree-action");
      group.removeAttribute("aria-busy");
      group.classList.remove("tree__group--lazy");
      if (!group.querySelector(ITEM)) fail();
    }, fail);
  }

  /** Every item that is on screen (no collapsed ancestor) and can be used, in order. */
  const visible = (tree) =>
    Array.from(tree.querySelectorAll(ITEM)).filter((item) => {
      for (let g = item.parentElement; g && g !== tree; g = g.parentElement) {
        if (g.hidden) return false;
      }
      return usable(item);
    });

  /** The nearest item above that can be used. */
  function parentOf(item) {
    let up = item.parentElement.closest(ITEM);
    while (up && !usable(up)) up = up.parentElement.closest(ITEM);
    return up;
  }

  function focusItem(item) {
    if (!item) return;
    const tree = treeOf(item);
    tree?.querySelectorAll(ITEM).forEach((i) => i.setAttribute("tabindex", i === item ? "0" : "-1"));
    item.focus({ preventScroll: false });
  }

  function select(item) {
    const tree = treeOf(item);
    tree?.querySelectorAll(ITEM).forEach((i) => {
      i.setAttribute("aria-selected", i === item ? "true" : "false");
    });
    // A row without a link is no page of its own: the current one stays.
    const link = linkOf(item);
    if (link) {
      tree?.querySelectorAll("a.tree__link[aria-current]").forEach((a) => a.removeAttribute("aria-current"));
      link.setAttribute("aria-current", "page");
    }
    tell(item, "tree:select", { href: link?.getAttribute("href") ?? null });
  }

  const linkOf = (item) => item.querySelector(":scope > .tree__row a.tree__link");
  const label = (item) => item.querySelector(":scope > .tree__row .tree__text")?.textContent ?? "";

  document.addEventListener("click", (event) => {
    const chevron = event.target.closest?.("[data-tree-toggle]");
    if (chevron) {
      const item = chevron.closest(ITEM);
      event.preventDefault();
      if (!usable(item)) return;
      toggle(item);
      focusItem(item);
      return;
    }
    const row = event.target.closest?.(".tree__row");
    const item = row?.closest(ITEM);
    if (!item || !treeOf(item) || !usable(item)) return;
    select(item);
    focusItem(item);
    // A parent without a link opens on a row click too.
    if (!linkOf(item)) toggle(item);
  });

  // A press on a disabled row moves focus nowhere: not to it, nor to the
  // item around it.
  document.addEventListener("mousedown", (event) => {
    const item = event.target.closest?.(".tree__row")?.closest(ITEM);
    if (item && !usable(item)) event.preventDefault();
  });

  document.addEventListener("keydown", (event) => {
    const item = event.target.closest?.(ITEM);
    if (!item || event.target !== item) return;
    const tree = treeOf(item);
    if (!tree) return;
    const items = visible(tree);
    const { uiKeys } = globalThis;
    const by = uiKeys.step(event, { within: tree });
    let next;
    if (by) {
      const opens = groupOf(item) && isOpen(item) !== by > 0;
      if (opens) toggle(item);
      else next = by > 0 ? items.find((i) => i !== item && item.contains(i)) : parentOf(item);
    } else if (uiKeys.edge(event) || uiKeys.step(event, { axis: "y" })) {
      next = uiKeys.move(event, items, { axis: "y", within: tree, wrap: false, current: item });
    } else if ((event.key === "Enter" || event.key === " ") && !uiKeys.modified(event)) {
      event.preventDefault();
      if (event.repeat) return;
      const link = linkOf(item);
      if (link) link.click(); // the click selects the row
      else {
        select(item);
        toggle(item);
      }
      return;
    } else {
      next = uiKeys.typeahead(event, items, { label, within: tree, current: item });
      if (!next) return;
    }
    event.preventDefault();
    focusItem(next);
  });

  globalThis.uiInit("[data-tree]", (tree) => {
    if (tree.hasAttribute("data-tree-ready")) return;
    tree.setAttribute("data-tree-ready", "");
    tree.querySelectorAll(ITEM).forEach((item) => {
      if (groupOf(item)) setOpen(item, isOpen(item));
    });
    if (!tree.querySelector(`${ITEM}[tabindex="0"]`)) visible(tree)[0]?.setAttribute("tabindex", "0");
  });
})();
