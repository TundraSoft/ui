/*
 * Repeater: add, remove and reorder rows of fields without a round trip.
 *
 * [data-repeater="<name>"] is the root; its rows are the
 * [data-repeater-row] children of [data-repeater-rows], each with a
 * [data-repeater-index]. The buttons ([data-repeater-add],
 * [data-repeater-remove], [data-repeater-up], [data-repeater-down]) are
 * real submit buttons, so without this script the server adds and removes
 * rows; here their click is taken over and nothing is posted.
 *
 * Add clones the root's own <template data-repeater-template> row and
 * replaces data-repeater-placeholder with the new index in every
 * attribute except `value`. Remove hides the row through uiMotion.exit,
 * then renumbers the rows after it: `<name>-<old index>` becomes
 * `<name>-<new index>` in every attribute (ids, names, `for`, aria-*,
 * data-*), again except `value`, in two passes so no two rows ever share
 * an index (that would merge their radio groups and drop a choice). [data-repeater-number] elements show a
 * row's position; [data-repeater-count] holds the number of rows.
 *
 * At data-repeater-min / data-repeater-max the buttons turn aria-disabled
 * (still focusable) and are described by the [data-repeater-note] that
 * gives the reason. Focus goes to the first control of a new row; after a
 * removal to the next row's first control, else to Add. Removals and moves
 * are announced in [data-repeater-status] (data-label-removed,
 * data-label-moved; a row and its buttons are named by data-label-row,
 * -remove, -up and -down, `{n}` being the position — the English below is
 * only for hand-written markup that left them out). `repeater:change` ({ type: "add" | "remove" | "move",
 * index, count, row }) bubbles from the root, and a form[data-guard]
 * around it is marked data-dirty.
 */
(() => {
  const ROW = "[data-repeater-row]";
  const BUTTONS = "[data-repeater-add], [data-repeater-remove], [data-repeater-up], [data-repeater-down]";
  const FIELDS =
    "input:not([type=hidden]):not(:disabled), select:not(:disabled), textarea:not(:disabled), button:not(:disabled), [tabindex]:not([tabindex='-1'])";

  const fill = (pattern, values) => (pattern || "").replace(/\{(\w+)\}/g, (all, key) => values[key] ?? all);
  // The wording the template rendered on the root, and what stands in for it.
  const LABELS = {
    row: ["data-label-row", "Row {n}"],
    remove: ["data-label-remove", "Remove row {n}"],
    up: ["data-label-up", "Move row {n} up"],
    down: ["data-label-down", "Move row {n} down"],
    removed: ["data-label-removed", "Row {n} removed"],
    moved: ["data-label-moved", "Row {n} moved to position {to}"],
  };
  const label = (root, key, values) => fill(root.getAttribute(LABELS[key][0]) || LABELS[key][1], values);
  const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const own = (root, selector) => root.querySelector(`:scope > ${selector}`);
  const rowsBox = (root) => own(root, "[data-repeater-rows]");
  /** The rows that count: a row on its way out no longer does. */
  const rowsOf = (root) =>
    Array.from(rowsBox(root)?.children ?? []).filter((el) =>
      el.matches(ROW) && !el.hasAttribute("data-repeater-leaving")
    );
  const button = (row, kind) => row.querySelector(`:scope > [data-repeater-actions] > [data-repeater-${kind}]`);
  const limit = (root, name) => {
    const value = root.getAttribute(`data-repeater-${name}`);
    return value === null || value === "" || Number.isNaN(Number(value)) ? null : Number(value);
  };

  /** Every element of a row, the row first; not what sits inside a nested <template>. */
  const within = (row) => [row, ...row.querySelectorAll("*")];

  /** `<prefix><from>` → `<prefix><to>` wherever it stands as a whole token in an attribute. */
  function rename(row, prefix, from, to) {
    const old = prefix + from;
    const token = new RegExp(`(^|[^A-Za-z0-9_-])${escape(old)}(?![0-9])`, "g");
    for (const el of within(row)) {
      for (const attr of Array.from(el.attributes)) {
        if (attr.name === "value" || !attr.value.includes(old)) continue;
        const next = attr.value.replace(token, (_all, lead) => `${lead}${prefix}${to}`);
        if (next !== attr.value) el.setAttribute(attr.name, next);
      }
    }
  }

  function setOff(el, off, note) {
    if (!el) return;
    if (off) el.setAttribute("aria-disabled", "true");
    else el.removeAttribute("aria-disabled");
    if (off && note?.id) el.setAttribute("aria-describedby", note.id);
    else el.removeAttribute("aria-describedby");
  }

  /** A row's own frame: its index, its name, its buttons' values and names. */
  function frame(root, row, index) {
    const n = String(index + 1);
    row.setAttribute("data-repeater-index", String(index));
    row.setAttribute("aria-label", label(root, "row", { n }));
    for (const kind of ["remove", "up", "down"]) {
      const el = button(row, kind);
      if (!el) continue;
      el.value = `${kind}:${index}`;
      el.setAttribute("aria-label", label(root, kind, { n }));
    }
    row.querySelectorAll("[data-repeater-number]").forEach((el) => {
      if (el.closest(ROW) === row) el.textContent = n;
    });
  }

  /** Which buttons are available, and why not. */
  function bounds(root) {
    const rows = rowsOf(root);
    const min = limit(root, "min") ?? 0;
    const max = limit(root, "max");
    const atMin = rows.length <= min;
    const atMax = max !== null && rows.length >= max;
    const minNote = own(root, '[data-repeater-note="min"]');
    const maxNote = root.querySelector(':scope > * > [data-repeater-note="max"]');
    if (maxNote) maxNote.hidden = !atMax;
    setOff(root.querySelector(":scope > * > [data-repeater-add]"), atMax, maxNote);
    rows.forEach((row, index) => {
      setOff(button(row, "remove"), atMin, minNote);
      setOff(button(row, "up"), index === 0);
      setOff(button(row, "down"), index === rows.length - 1);
    });
  }

  /** Dense indices again, in document order. */
  function renumber(root) {
    const rows = rowsOf(root);
    const prefix = `${root.getAttribute("data-repeater")}-`;
    const moved = rows.map((row, index) => ({ row, index, from: row.getAttribute("data-repeater-index") }))
      .filter((m) => m.from !== String(m.index));
    // Park, then land: see the note on radio groups above.
    moved.forEach((m) => rename(m.row, prefix, m.from, `~${m.index}~`));
    moved.forEach((m) => rename(m.row, prefix, `~${m.index}~`, String(m.index)));
    rows.forEach((row, index) => frame(root, row, index));
    const count = own(root, "[data-repeater-count]");
    if (count) count.value = String(rows.length);
    bounds(root);
  }

  const firstField = (row) => {
    const box = row?.querySelector(":scope > [data-repeater-fields]");
    return Array.from(box?.querySelectorAll(FIELDS) ?? []).find((el) => el.getClientRects().length > 0) ?? null;
  };

  function announce(root, text) {
    const status = own(root, "[data-repeater-status]");
    if (!status || !text) return;
    // Emptied first, so the same words twice in a row are read twice.
    status.textContent = "";
    setTimeout(() => {
      status.textContent = text;
    }, 50);
  }

  function changed(root, detail) {
    const form = root.closest("form[data-guard]");
    if (form) form.dataset.dirty = "";
    root.dispatchEvent(
      new CustomEvent("repeater:change", { bubbles: true, detail: { ...detail, count: rowsOf(root).length } }),
    );
  }

  function add(root) {
    const template = own(root, "template[data-repeater-template]");
    const box = rowsBox(root);
    const row = template?.content.querySelector(ROW)?.cloneNode(true);
    if (!row || !box) return;
    const index = rowsOf(root).length;
    const placeholder = root.getAttribute("data-repeater-placeholder") || "__i__";
    for (const el of within(row)) {
      for (const attr of Array.from(el.attributes)) {
        if (attr.name === "value" || !attr.value.includes(placeholder)) continue;
        el.setAttribute(attr.name, attr.value.split(placeholder).join(String(index)));
      }
    }
    row.setAttribute("data-repeater-new", "");
    row.addEventListener("animationend", () => row.removeAttribute("data-repeater-new"), { once: true });
    box.append(row);
    renumber(root);
    // Pickers, sliders and the rest set themselves up now, not when the task
    // ends: a date field's native input turns hidden in setup, and focus
    // must not land on it first.
    globalThis.uiInit?.scan(row);
    (firstField(row) ?? button(row, "remove"))?.focus();
    changed(root, { type: "add", index, row });
  }

  function remove(root, row) {
    const position = Number(row.getAttribute("data-repeater-index")) + 1;
    row.setAttribute("data-repeater-leaving", "");
    bounds(root); // a second Remove pressed meanwhile sees the new count
    const done = () => {
      const active = document.activeElement;
      const lost = !active || active === document.body || row.contains(active);
      let next = row.nextElementSibling;
      while (next && !(next.matches(ROW) && !next.hasAttribute("data-repeater-leaving"))) {
        next = next.nextElementSibling;
      }
      row.remove();
      renumber(root);
      if (lost) (firstField(next) ?? root.querySelector(":scope > * > [data-repeater-add]"))?.focus();
      announce(root, label(root, "removed", { n: String(position) }));
      changed(root, { type: "remove", index: position - 1, row });
    };
    if (globalThis.uiMotion?.exit) globalThis.uiMotion.exit(row, done);
    else done();
  }

  function move(root, row, by) {
    const rows = rowsOf(root);
    const from = rows.indexOf(row);
    const other = rows[from + by];
    if (from < 0 || !other) return;
    // The other row is the one moved in the DOM: the pressed button keeps focus.
    if (by < 0) row.after(other);
    else row.before(other);
    renumber(root);
    announce(root, label(root, "moved", { n: String(from + 1), to: String(from + by + 1) }));
    changed(root, { type: "move", index: from + by, from, row });
  }

  document.addEventListener("click", (event) => {
    const pressed = event.target.closest?.(BUTTONS);
    const root = pressed?.closest("[data-repeater]");
    if (!root) return;
    // A real submit button: with this script the list changes here instead.
    event.preventDefault();
    if (pressed.disabled || pressed.getAttribute("aria-disabled") === "true") return;
    if (pressed.hasAttribute("data-repeater-add")) {
      add(root);
      return;
    }
    const row = pressed.closest(ROW);
    if (!row || row.hasAttribute("data-repeater-leaving")) return;
    if (pressed.hasAttribute("data-repeater-remove")) remove(root, row);
    else move(root, row, pressed.hasAttribute("data-repeater-up") ? -1 : 1);
  });

  globalThis.uiInit("[data-repeater]", bounds);
})();
