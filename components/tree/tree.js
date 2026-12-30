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
 * Search (`[data-tree-search]` around the tree, its box
 * `[data-tree-search-input]`): typing keeps the items whose own text holds
 * the words, in any case, and the items above them, and what is under an
 * item that matches. A branch opens while it holds a match and is closed
 * otherwise (a person may still open it); emptying the box puts every branch
 * back as it was. Nothing left shows `[data-tree-search-empty]`, and the
 * count of matches is announced politely after a pause (`uiFilter.say`, the
 * wrapper's `data-label-results-one|other`). ↓ in the box goes to the first
 * match; Escape empties it, and is left alone when there is nothing to
 * empty. Items a lazy branch brings meanwhile are filtered too, and so is
 * the tree a swap puts in place: the box's value lasts through one, also
 * when the swap brought a new, empty box with the same id. Branches opened
 * and closed by a search fire no `tree:toggle`.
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
    if (before.has(item)) chosen.set(item, isOpen(item));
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
      if (!group.querySelector(ITEM)) return fail();
      fold(group);
      const tree = treeOf(item);
      if (tree && termOf(tree)) search(tree);
    }, fail);
  }

  /** Hides the groups of the parents that were rendered closed. */
  const fold = (root) =>
    root.querySelectorAll(ITEM).forEach((item) => {
      if (groupOf(item)) setOpen(item, isOpen(item));
    });

  /* ------------------------------------------------------------ search */
  const before = new WeakMap(); // parent → was it open before the search
  const chosen = new WeakMap(); // parent → what a person did with it during the search
  const stops = new WeakMap(); // tree → its tab stop before the search
  const typed = new Map(); // a box's id → its value, for the box a swap brings

  const scopeOf = (tree) => tree.closest("[data-tree-search]");
  const boxOf = (tree) => scopeOf(tree)?.querySelector("[data-tree-search-input]");
  const treeIn = (box) => box.closest("[data-tree-search]")?.querySelector("[data-tree]");
  const termOf = (tree) => (boxOf(tree)?.value ?? "").trim().toLowerCase();
  const stopOf = (tree) => tree.querySelector(`${ITEM}[tabindex="0"]`);
  const matches = (item, term) => label(item).toLowerCase().includes(term);

  /** Shows what the box asks for; the number of items whose own text matches. */
  function search(tree) {
    const term = termOf(tree);
    const items = Array.from(tree.querySelectorAll(ITEM));
    if (term && !stops.has(tree)) stops.set(tree, stopOf(tree));
    const under = new Set(); // the matches, and everything under one
    const holds = new Set(); // the parents with a match inside
    let found = 0;
    for (const item of term ? items : []) {
      const hit = matches(item, term);
      const up = item.parentElement.closest(ITEM);
      if (hit || under.has(up)) under.add(item);
      if (!hit) continue;
      found++;
      for (let el = up; el && !holds.has(el); el = el.parentElement.closest(ITEM)) holds.add(el);
    }
    for (const item of items) {
      item.hidden = Boolean(term) && !holds.has(item) && !under.has(item);
      if (!groupOf(item)) continue;
      if (term && !before.has(item)) before.set(item, isOpen(item));
      if (!before.has(item)) continue;
      // A disabled branch without a match stays as it was: nobody could open it again.
      const open = term && (usable(item) || holds.has(item)) ? chosen.get(item) ?? holds.has(item) : before.get(item);
      if (open !== isOpen(item)) setOpen(item, open);
      if (term) continue;
      before.delete(item);
      chosen.delete(item);
    }
    const empty = scopeOf(tree)?.querySelector("[data-tree-search-empty]");
    if (empty) empty.hidden = !term || found > 0;
    // The tree keeps one tab stop that shows, and gets its own back.
    const shown = visible(tree);
    const own = stops.get(tree);
    if (!term) stops.delete(tree);
    if (own?.isConnected && shown.includes(own) && !tree.contains(document.activeElement)) stopAt(tree, own);
    else if (!shown.includes(stopOf(tree))) stopAt(tree, shown[0]);
    return found;
  }

  let restoring = false;
  document.addEventListener("input", (event) => {
    const box = event.target;
    if (!box.matches?.("[data-tree-search-input]")) return;
    typed.set(box.id, box.value);
    const tree = treeIn(box);
    if (!tree) return;
    tree.querySelectorAll(ITEM).forEach((item) => chosen.delete(item));
    const found = search(tree);
    if (restoring) return;
    const scope = scopeOf(tree);
    if (termOf(tree)) globalThis.uiFilter.say(scope, found, scope.querySelector("[data-tree-search-empty]"));
    else globalThis.uiFilter.hush(scope);
  });

  document.addEventListener("keydown", (event) => {
    const box = event.target;
    if (!box.matches?.("[data-tree-search-input]") || event.isComposing) return;
    const tree = treeIn(box);
    if (event.key === "Escape" && box.value) {
      // Not for the dialog or the panel around the tree.
      event.stopPropagation();
      box.value = "";
      box.dispatchEvent(new Event("input", { bubbles: true }));
    } else if (event.key === "ArrowDown" && tree && !globalThis.uiKeys.modified(event)) {
      const items = visible(tree);
      const term = termOf(tree);
      focusItem((term ? items.find((item) => matches(item, term)) : stopOf(tree)) ?? items[0]);
    } else if (event.key !== "Enter") return;
    event.preventDefault();
  });

  /* ------------------------------------------------------ moving about */
  /** Every item that is on screen (no collapsed ancestor, not filtered out) and can be used, in order. */
  const visible = (tree) =>
    Array.from(tree.querySelectorAll(ITEM)).filter((item) => {
      for (let g = item; g && g !== tree; g = g.parentElement) {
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

  /** Makes `item` the tree's one tab stop. */
  const stopAt = (tree, item) =>
    tree?.querySelectorAll(ITEM).forEach((i) => i.setAttribute("tabindex", i === item ? "0" : "-1"));

  function focusItem(item) {
    if (!item) return;
    const tree = treeOf(item);
    stopAt(tree, item);
    if (stops.has(tree)) stops.set(tree, item);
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
    fold(tree);
    if (!stopOf(tree)) visible(tree)[0]?.setAttribute("tabindex", "0");
    const box = boxOf(tree);
    if (!box) return;
    if (!box.value && typed.get(box.id)) {
      box.value = typed.get(box.id);
      restoring = true; // the field's own script follows the value too; nobody typed, so nothing is announced
      box.dispatchEvent(new Event("input", { bubbles: true }));
      restoring = false;
    } else if (termOf(tree)) search(tree);
  });
})();
