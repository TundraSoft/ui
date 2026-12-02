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
    if (table) return [...table.querySelectorAll("tbody tr")];
    return [...scope.querySelectorAll("[data-filter-item]")];
  }

  function applyFilters(scope) {
    const searchInput = scope.querySelector("[data-table-search]");
    const term = (searchInput?.value || "").trim().toLowerCase();
    const filters = [...scope.querySelectorAll("[data-table-filter]")]
      .filter((el) => !(el.type === "radio" || el.type === "checkbox") || el.checked)
      .map((el) => el.value)
      .filter(Boolean)
      .map((v) => v.toLowerCase());

    let visible = 0;
    getItems(scope).forEach((item) => {
      let matches = !term || item.textContent.toLowerCase().includes(term);
      if (matches && filters.length) {
        const words = wordsOf(item);
        matches = filters.every((f) => hasWhole(words, f));
      }
      item.hidden = !matches;
      if (matches) visible++;
    });

    const empty = scope.querySelector("[data-filter-empty]");
    if (empty) empty.hidden = visible > 0;
  }

  document.addEventListener("input", (event) => {
    if (!event.target.matches("[data-table-search]")) return;
    const scope = event.target.closest("[data-filter-scope]");
    if (scope) applyFilters(scope);
  });

  document.addEventListener("change", (event) => {
    if (!event.target.matches("[data-table-filter]")) return;
    const scope = event.target.closest("[data-filter-scope]");
    if (scope) applyFilters(scope);
  });
})();
