/*
 * Generic client-side search/filter: an element carrying
 * `data-filter-scope` defines a filterable region. Inside it, a
 * `[data-table-search]` input free-text filters, and any
 * `[data-table-filter]` control narrows further (both AND together) — a
 * <select>, or radio inputs (e.g. a Segmented group; only the checked
 * one counts, and an empty value means "all"). Filterable items are a
 * table's own `tbody tr` rows when the scope contains a `<table>`,
 * otherwise any `[data-filter-item]` — so the same mechanism works for
 * both a data table and a card grid. An optional `[data-filter-empty]`
 * element in the scope is shown only when nothing matches.
 *
 * The search box matches anywhere in the item's text. A filter value
 * matches whole words only — "Active" must not keep an "Inactive" row —
 * and never across two elements (the end of one cell and the start of the
 * next).
 *
 * One column: a control that also carries `data-filter-col="<key>"` looks
 * only at the item's `[data-col="<key>"]` cell — a `[data-table-search]`
 * anywhere in that cell's text, a `[data-table-filter]` as whole words in
 * it (or in the cell's `data-filter-value`, when it has one). An item with
 * no such cell does not match; when no item in the scope has one, the
 * control filters nothing and the console names the column once. Column controls combine with the scope's
 * search box, its other filters and each other with AND, and one that
 * holds a value when the page loads (a server-rendered filter, a field the
 * browser restored) is applied then.
 *
 * A row marked `data-filter-follow` belongs to the item before it (a
 * DataTable's detail row): it is never matched or counted, nothing inside
 * it is an item, and it is hidden whenever that item is. A row marked
 * `data-filter-skip` (a DataTable section's heading or subtotal) is no
 * item at all: never matched, counted or hidden.
 *
 * A `[data-filter-group]` wrapper inside the scope (an FAQ section with
 * its heading, a card grid's category) is hidden while none of the items
 * inside it is visible, and shown again as soon as one is. A group holding
 * no item at all is left alone. Groups change nothing in the count.
 *
 * After every pass the scope fires `filter:applied` (bubbling,
 * `detail: { visible, total }`) — a DataTable unticks the rows it hid.
 * When a person typed or picked, the count is announced politely once
 * they pause (`uiLive.announce`, about half a second): "3 results", or the
 * scope's `[data-filter-empty]` text when nothing is left. The words are
 * the scope's `data-label-results-one` / `data-label-results-other`
 * (`{n}` is the count); English is only the fallback for hand-written
 * markup.
 *
 * @event filter:applied { visible, total }: on the scope after its items were
 *   filtered
 */
(() => {
  // The item's text with element boundaries kept as line breaks, so
  // neighbouring cells ("Acme Co" + "Active") never read as one word.
  function wordsOf(item) {
    const walker = document.createTreeWalker(item, NodeFilter.SHOW_TEXT);
    const parts = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.nodeValue.trim();
      if (text) parts.push(text);
    }
    return parts.join("\n").toLowerCase();
  }

  const WORD_CHAR = /[\p{L}\p{N}]/u;
  /** `value` occurs in `text` with no letter or digit directly before or after it. */
  function hasWhole(text, value) {
    for (let at = text.indexOf(value); at >= 0; at = text.indexOf(value, at + 1)) {
      const before = text[at - 1];
      const after = text[at + value.length];
      if (!(before && WORD_CHAR.test(before)) && !(after && WORD_CHAR.test(after))) return true;
    }
    return false;
  }

  function getItems(scope) {
    const table = scope.querySelector("table");
    if (table) {
      return [...table.querySelectorAll("tbody tr")].filter((row) =>
        !row.closest("[data-filter-follow]") && !row.hasAttribute("data-filter-skip")
      );
    }
    // An item inside another (a marked card in a CardGrid's marked cell) is part of that one.
    return [...scope.querySelectorAll("[data-filter-item]")].filter((el) =>
      !el.parentElement.closest("[data-filter-item]")
    );
  }

  /** Radios and checkboxes count only while checked; an empty value filters nothing. */
  const active = (el) => !(el.type === "radio" || el.type === "checkbox") || el.checked;

  /** The column controls of a scope that hold a value: which cell, what to find, and how. */
  function columnFilters(scope) {
    return [...scope.querySelectorAll("[data-filter-col]")]
      .filter((el) => el.matches("[data-table-search], [data-table-filter]") && active(el))
      .map((el) => ({
        col: el.getAttribute("data-filter-col"),
        value: (el.value || "").trim().toLowerCase(),
        whole: !el.matches("[data-table-search]"),
      }))
      .filter((f) => f.col && f.value);
  }

  /** The item's cell for a column: its own child first, so a cell's content never stands in for it. */
  function cellOf(item, col) {
    const sel = `[data-col="${CSS.escape(col)}"]`;
    return item.querySelector(`:scope > ${sel}`) ?? item.querySelector(sel);
  }

  function matchesColumn(item, filter) {
    const cell = cellOf(item, filter.col);
    if (!cell) return false;
    if (!filter.whole) return cell.textContent.toLowerCase().includes(filter.value);
    const given = cell.getAttribute("data-filter-value");
    return hasWhole(given === null ? wordsOf(cell) : given.toLowerCase(), filter.value);
  }

  /** A column no item carries would hide every item: that control is left out, and said so once. */
  const unnamed = new Set();
  function named(items, { col }) {
    if (!items.length || items.some((item) => cellOf(item, col))) return true;
    if (!unnamed.has(col)) {
      unnamed.add(col);
      console.warn(
        `@tundralibs/ui: nothing carries data-col="${col}", so its filter is ignored ` +
          "(a DataTable column needs `filterable: true`).",
      );
    }
    return false;
  }

  const sayTimers = new WeakMap();
  function say(scope, visible) {
    clearTimeout(sayTimers.get(scope));
    sayTimers.set(
      scope,
      setTimeout(() => {
        const empty = scope.querySelector("[data-filter-empty]");
        const words = visible === 0 && empty?.textContent.trim()
          ? empty.textContent.trim()
          : visible === 1
          ? scope.getAttribute("data-label-results-one") || "1 result"
          : globalThis.uiFormat.fill(scope.getAttribute("data-label-results-other") || "{n} results", {
            n: visible.toLocaleString("en-US"),
          });
        globalThis.uiLive.announce(words);
      }, 500),
    );
  }

  function applyFilters(scope, announce = false) {
    const searchInput = scope.querySelector("[data-table-search]:not([data-filter-col])");
    const term = (searchInput?.value || "").trim().toLowerCase();
    const filters = [...scope.querySelectorAll("[data-table-filter]:not([data-filter-col])")]
      .filter(active)
      .map((el) => el.value)
      .filter(Boolean)
      .map((v) => v.toLowerCase());
    const items = getItems(scope);
    const columns = columnFilters(scope).filter((f) => named(items, f));
    let visible = 0;
    items.forEach((item) => {
      let matches = !term || item.textContent.toLowerCase().includes(term);
      if (matches && filters.length) {
        const words = wordsOf(item);
        matches = filters.every((f) => hasWhole(words, f));
      }
      if (matches && columns.length) matches = columns.every((f) => matchesColumn(item, f));
      item.hidden = !matches;
      // What follows the item (its detail row) goes with it.
      for (
        let next = item.nextElementSibling;
        next?.hasAttribute("data-filter-follow");
        next = next.nextElementSibling
      ) {
        next.hidden = !matches;
      }
      if (matches) visible++;
    });

    // A group (an FAQ section and its heading) goes with its last visible item.
    scope.querySelectorAll("[data-filter-group]").forEach((group) => {
      const inside = getItems(group);
      if (inside.length) group.hidden = !inside.some((item) => !item.hidden);
    });

    const empty = scope.querySelector("[data-filter-empty]");
    if (empty) empty.hidden = visible > 0;
    scope.dispatchEvent(
      new CustomEvent("filter:applied", { bubbles: true, detail: { visible, total: items.length } }),
    );
    if (announce) say(scope, visible);
  }

  document.addEventListener("input", (event) => {
    if (!event.target.matches("[data-table-search]")) return;
    const scope = event.target.closest("[data-filter-scope]");
    if (scope) applyFilters(scope, true);
  });

  document.addEventListener("change", (event) => {
    if (!event.target.matches("[data-table-filter]")) return;
    const scope = event.target.closest("[data-filter-scope]");
    if (scope) applyFilters(scope, true);
  });

  // Column filters that already hold a value: on load, and in what a swap
  // brought in. Scopes without one are left exactly as they were rendered.
  function applyPreset(root) {
    const scopes = new Set();
    const from = root.nodeType === 1 || root.nodeType === 9 ? root : document;
    if (from.matches?.("[data-filter-col]")) scopes.add(from.closest("[data-filter-scope]"));
    from.querySelectorAll("[data-filter-col]").forEach((el) => scopes.add(el.closest("[data-filter-scope]")));
    scopes.forEach((scope) => {
      if (scope && columnFilters(scope).length) applyFilters(scope);
    });
  }

  globalThis.uiInit.ready(() => applyPreset(document));
  document.addEventListener("rapid:swapped", (event) => applyPreset(event.target));
})();
