/*
 * Transfer ([data-transfer]): two listboxes and the buttons between them.
 * The native <select multiple> inside is the form control: every move
 * sets the matching option's `selected` and fires `change` on it, so the
 * page sees an ordinary multi select. Click or Space marks an item,
 * double-click or Enter moves the marked items of that list (or the one
 * under the pointer), arrows walk, Home/End jump, a letter goes to the
 * next item starting with it, Ctrl+A marks every visible item; `[data-transfer-move]` buttons move the marked or all
 * visible items; `[data-transfer-search]` filters its own list. Items
 * keep the order they were rendered in (`data-index`). `transfer:change`
 * (detail: { values }) fires on the root after every move, never for a
 * form reset. A move is announced (the root's data-label-moved and
 * data-label-moved-one), and focus stays in the control when the button
 * it was on has nothing left to move. A disabled Transfer takes no focus.
 *
 * @event transfer:change { values }: on the root when options have moved
 */
(() => {
  const rootOf = (el) => el?.closest?.("[data-transfer]");
  const listOf = (el) => el?.closest?.("[data-transfer-list]");
  const items = (list) => [...list.querySelectorAll(".transfer__item")];
  const visible = (list) => items(list).filter((li) => !li.hidden);
  const movable = (li) => li.getAttribute("aria-disabled") !== "true";
  const isMarked = (li) => li.getAttribute("aria-selected") === "true";
  const listAt = (root, side) => root.querySelector(`[data-transfer-list="${side}"]`);
  const ul = (list) => list.querySelector(".transfer__items");
  const off = (root) => root.classList.contains("transfer--disabled");
  /** What a `[data-transfer-move]` button moves: the marked items, or every visible one. */
  const fromOf = (root, kind) => listAt(root, kind.endsWith("to-target") ? "source" : "target");
  const poolOf = (list, kind) => kind.startsWith("all") ? visible(list).filter(movable) : marked(list);
  const marked = (list) => visible(list).filter((li) => isMarked(li) && movable(li));
  const toggleMark = (li) => li.setAttribute("aria-selected", String(!isMarked(li)));

  function insertOrdered(target, li) {
    const idx = Number(li.getAttribute("data-index"));
    const after = items(target).find((o) => Number(o.getAttribute("data-index")) > idx);
    target.insertBefore(li, after ?? null);
  }

  function updateList(list) {
    const all = items(list);
    const shown = visible(list);
    const count = list.querySelector("[data-transfer-count]");
    if (count) count.textContent = shown.length === all.length ? String(all.length) : `${shown.length} / ${all.length}`;
    const empty = list.querySelector("[data-transfer-empty]");
    if (empty) {
      empty.hidden = shown.length > 0;
      empty.textContent = all.length === 0
        ? empty.getAttribute("data-label-empty") || "Nothing to show."
        : empty.getAttribute("data-label-no-match") || "No matches.";
    }
    const box = ul(list);
    if (off(rootOf(list))) {
      [box, ...all].forEach((el) => el?.removeAttribute("tabindex"));
      return;
    }
    // Roving tabindex: one item focusable, else the list itself.
    const current = shown.find((li) => li.tabIndex === 0) ?? shown[0];
    all.forEach((li) => (li.tabIndex = li === current ? 0 : -1));
    if (box) box.tabIndex = current ? -1 : 0;
  }

  function updateButtons(root) {
    root.querySelectorAll("[data-transfer-move]").forEach((btn) => {
      const kind = btn.getAttribute("data-transfer-move");
      btn.disabled = off(root) || poolOf(fromOf(root, kind), kind).length === 0;
    });
  }

  function sync(root) {
    const native = root.querySelector(".transfer__native");
    const target = listAt(root, "target");
    if (!native || !target) return;
    const chosen = new Set(items(target).map((li) => li.getAttribute("data-value")));
    for (const opt of native.options) opt.selected = chosen.has(opt.value);
    native.dispatchEvent(new Event("change", { bubbles: true }));
    root.dispatchEvent(new CustomEvent("transfer:change", { bubbles: true, detail: { values: [...chosen] } }));
  }

  /** Say what moved and where: with a button or Enter, nothing near the focus shows it. */
  function announce(root, to, lis) {
    const label = (name, fallback) => root.getAttribute(name) || fallback;
    const text = lis.length === 1
      ? label("data-label-moved-one", "{name} moved to {title}.")
      : label("data-label-moved", "{n} items moved to {title}.");
    globalThis.uiLive.announce(globalThis.uiFormat.fill(text, {
      n: lis.length,
      name: lis[0].querySelector(".transfer__label")?.textContent.trim() ?? "",
      title: to.querySelector(".transfer__title")?.textContent.trim() ?? "",
    }));
  }

  function move(root, from, lis) {
    if (!lis.length) return;
    const pressed = document.activeElement?.closest?.("[data-transfer-move]");
    const to = listAt(root, from.getAttribute("data-transfer-list") === "source" ? "target" : "source");
    const box = ul(to);
    lis.forEach((li) => {
      li.setAttribute("aria-selected", "false");
      li.hidden = false;
      insertOrdered(box, li);
    });
    applySearch(to);
    updateList(from);
    updateList(to);
    updateButtons(root);
    // A disabled button drops the focus to the page: it goes to what was moved.
    if (pressed?.disabled && root.contains(pressed)) {
      const arrived = lis.find((li) => !li.hidden);
      if (arrived) focusItem(arrived);
      else globalThis.uiFocus.to(ul(to), visible(to)[0]);
    }
    announce(root, to, lis);
    sync(root);
  }

  function applySearch(list) {
    const q = (list.querySelector("[data-transfer-search]")?.value ?? "").trim().toLowerCase();
    items(list).forEach((li) => {
      li.hidden = q !== "" && !li.textContent.toLowerCase().includes(q);
      if (li.hidden) li.setAttribute("aria-selected", "false");
    });
    updateList(list);
  }

  function focusItem(li) {
    const list = listOf(li);
    items(list).forEach((o) => (o.tabIndex = o === li ? 0 : -1));
    li.focus();
  }

  document.addEventListener("click", (event) => {
    const btn = event.target.closest?.("[data-transfer-move]");
    if (btn) {
      const root = rootOf(btn);
      if (!root || btn.disabled) return;
      const kind = btn.getAttribute("data-transfer-move");
      const from = fromOf(root, kind);
      move(root, from, poolOf(from, kind));
      return;
    }
    const li = event.target.closest?.(".transfer__item");
    const root = rootOf(li);
    if (!root || off(root) || !movable(li)) return;
    toggleMark(li);
    focusItem(li);
    updateButtons(root);
  });

  document.addEventListener("dblclick", (event) => {
    const li = event.target.closest?.(".transfer__item");
    const root = rootOf(li);
    if (!root || off(root) || !movable(li)) return;
    move(root, listOf(li), [li]);
  });

  document.addEventListener("keydown", (event) => {
    const li = event.target.closest?.(".transfer__item");
    const box = event.target.closest?.(".transfer__items");
    const root = rootOf(li ?? box);
    if (!root || off(root)) return;
    const list = listOf(li ?? box);
    const shown = visible(list);
    const at = li ? shown.indexOf(li) : -1;
    const keys = globalThis.uiKeys;
    const walks = { axis: "y", wrap: false };
    if (keys.edge(event) || keys.step(event, walks)) {
      event.preventDefault();
      const next = keys.move(event, shown, walks);
      if (next) focusItem(next);
      return;
    }
    const typed = keys.typeahead(event, shown, { within: list });
    if (typed !== undefined) {
      event.preventDefault();
      if (typed) focusItem(typed);
      return;
    }
    switch (event.key) {
      case " ":
        if (!li || !movable(li)) return;
        event.preventDefault();
        if (event.repeat) return; // held down, one press
        toggleMark(li);
        updateButtons(root);
        break;
      case "Enter": {
        if (!li) return;
        event.preventDefault();
        if (event.repeat) return; // held down, Enter would empty the list
        const pool = marked(list);
        const next = shown[at + 1] ?? shown[at - 1];
        move(root, list, pool.length ? pool : movable(li) ? [li] : []);
        const left = visible(list);
        const focusTo = left.includes(next) ? next : left[0];
        if (focusTo) focusItem(focusTo);
        else ul(list)?.focus();
        break;
      }
      case "a":
      case "A":
        if (!(event.ctrlKey || event.metaKey)) return;
        event.preventDefault();
        shown.filter(movable).forEach((o) => o.setAttribute("aria-selected", "true"));
        updateButtons(root);
        break;
    }
  });

  document.addEventListener("input", (event) => {
    const box = event.target;
    if (!box?.matches?.("[data-transfer-search]")) return;
    const list = listOf(box);
    applySearch(list);
    updateButtons(rootOf(list));
  });

  // A form reset puts the native options back: the lists follow them.
  globalThis.uiReset("[data-transfer]", fromNative);

  function fromNative(root) {
    const native = root.querySelector(".transfer__native");
    if (!native) return;
    const source = ul(listAt(root, "source"));
    const target = ul(listAt(root, "target"));
    for (const opt of native.options) {
      const li = root.querySelector(`.transfer__item[data-value="${CSS.escape(opt.value)}"]`);
      if (!li) continue;
      const want = opt.selected ? target : source;
      if (li.parentElement !== want) {
        li.setAttribute("aria-selected", "false");
        insertOrdered(want, li);
      }
    }
    root.querySelectorAll("[data-transfer-list]").forEach(applySearch);
    updateButtons(root);
  }

  globalThis.uiInit("[data-transfer]", (root) => {
    if (root.hasAttribute("data-transfer-ready")) return;
    root.setAttribute("data-transfer-ready", "");
    root.querySelectorAll("[data-transfer-list]").forEach(updateList);
    updateButtons(root);
  });
})();
