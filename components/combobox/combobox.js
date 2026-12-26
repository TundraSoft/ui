/*
 * Combobox: keyboard navigation over a server-rendered listbox, open when
 * Tab or a press brings the focus — not when a script does: a dialog that
 * opens, a form pointing at its first error — (a read-only Select: on click, toggling), pick on click/Enter,
 * dismiss on Escape, outside click or focus leaving the control. Without
 * this script it is a text input plus a visible listbox — still usable.
 *
 * Filtering: with `data-combobox-action` on the input AND rAPId's runtime
 * present, each (debounced) keystroke does
 * `window.rapid.swap(action?q=<text>, #<id>-list)` and the server's
 * ComboboxList fragment replaces the list. Otherwise the rendered options
 * are filtered client-side — non-matches and empty groups hidden, count
 * updated. (rAPId's own runtime only reacts to click/submit, so this is
 * the one place a component script triggers a swap programmatically.)
 * `data-combobox-load-on-focus` (Combobox({ loadOnFocus })) makes the
 * first focus fetch once with an empty query. After a swap the picks are
 * re-applied to the new rows (the server only saw `q`). A search that
 * fails says so in the list (`data-label-error`, "Could not search. Try
 * again.") and aloud; the next keystroke tries again.
 *
 * Opening on typing (Combobox({ openOn: "type" })): `data-combobox-open-on`
 * + `data-combobox-min-chars` (default 1) on the input. Focus, a click and
 * the arrows leave the list shut until that much is typed; with an action
 * the list opens once the fragment for the text has landed. Dropping below
 * the minimum (or a pick, which clears the text) closes it again.
 *
 * Hiding picks (`data-combobox-hide-selected`, a multi Combobox's default):
 * each time the list opens, and on every search, options already picked
 * are tucked away (`data-combobox-tucked`). A pick made while the list is
 * open keeps its row, ticked, until the next open or search — the rows
 * under the pointer never move. A search that only finds picked options
 * says so (`data-label-already-selected` on the list, "Already selected.").
 * Removing a token brings its option back.
 *
 * Select-only controls (the Select's `<button role="combobox">`, or a
 * read-only input) open on click or Arrow, never on focus, and toggle
 * like a native select; Space picks the highlighted option while open.
 *
 * Value: single-select writes the picked option's `data-value` into the
 * hidden `[data-combobox-value]` input and its label into the visible
 * one; typing clears the hidden value until a new pick. Multi-select adds
 * a token (label + hidden input named after `data-combobox-name`) — a
 * clone of the empty token in the root's `<template data-combobox-token>`,
 * so a token is drawn in one place, the template; a field written by hand
 * without it gets the same structure built here.
 * [data-combobox-remove] drops it again, as do Backspace and Delete on a
 * token's button. The arrows walk from the text box to the tokens and
 * back, changes are announced (uiLive) and summed up in
 * `[data-combobox-selected]` (what the input is described by).
 *
 * `combobox:change` fires on the root once per change a person made:
 * `detail.values` for a multi field, `detail.value` for a single one (a
 * pick, or the field emptied and left). `combobox:pick` says which option
 * a single field took, also when it is the one it had. A form reset puts
 * back what the page was rendered with, and fires neither.
 *
 * Search (Select({ searchable }), on by default): a `[data-combobox-search]`
 * box at the top of the popup filters the options client-side. Opening
 * the list clears it, highlights and scrolls to the picked option and
 * moves focus into it (not on a touch tap — a phone keyboard would cover
 * the list); typing highlights the first match, so Enter picks it; arrows,
 * Enter and Escape act on the list from there, and focus goes back to the
 * field when the list closes.
 *
 * Required (Combobox({ required })): `data-combobox-required` on the input
 * holds the message; while nothing is picked (no hidden value, no token —
 * typed text alone never counts) the input carries it as a custom
 * validity, so the browser or form.js reports it. Every pick, removal and
 * un-picking keystroke updates it and fires `change` on the input, which
 * is what form.js re-checks a shown error on.
 *
 * Creating (`data-combobox-creatable`, Combobox({ creatable })): text that
 * is no option's label and no token (trimmed, case ignored) is offered as
 * a `[data-combobox-create]` row at the end of the list — an option like
 * the others: the arrows reach it, Enter or a click takes it, and it is
 * highlighted by itself when it is the only row left. Filtering on the
 * page, the row is cloned from the root's
 * `<template data-combobox-create-template>` and re-worded per keystroke;
 * with an action the route renders it (it knows what exists) and it is
 * only hidden here when its text is a token already, or while a newer
 * search is on its way. Single: the text becomes the value
 * (`[data-combobox-value]`) and is repeated in `[data-combobox-new]`.
 * Multi: a token whose hidden input has a `<name>-new` twin. Either way
 * `combobox:create` (`detail.value`) fires on the root. The markup posts
 * the text box itself (named `<name>-new`) while there is no script; init
 * takes that name off and switches the hidden inputs on.
 *
 * Create forms (`data-combobox-create-panel="#<id>-create"`, Combobox({
 * createForm })): the create row or a `[data-combobox-create-open]` button
 * opens the panel instead, its fields enabled and given a `form` attribute
 * that names no form, the typed text in `[data-combobox-create-text]`.
 * Save (`[data-combobox-create-save]`, or Enter in a field) checks native
 * rules, fires cancelable `combobox:creating` (`detail: { text, data,
 * done(option), fail(message) }`), else POSTs to
 * `data-combobox-create-action` and reads `[data-combobox-created]` from
 * the reply (anything else replaces the fields), else adds the text. The
 * result joins the list as an option and is picked; `combobox:create`
 * follows. Escape, Cancel or a click outside closes the panel (uiLayer).
 * `data-combobox-token-lead`: a token carries its option's lead.
 * `[data-combobox-clear]` (Combobox({ clearable }), a single field) empties
 * the field, and shows only while it holds a pick.
 *
 * Tags (`data-tag-input`, Combobox({ multi, creatable, tags })): a creatable multi field whose text
 * box IS the value until this script runs — init splits the separated
 * list it holds into tokens (hidden inputs of the field's name) and
 * empties it. A token is made from the text on Enter, on a separator
 * (`data-tag-separators`, a JSON array) as it is typed, on a paste that
 * holds one (line breaks and tabs split too), when focus leaves the field
 * and when its form is submitted — never during an IME composition.
 * Backspace in the empty box moves to the last token's button; a second
 * one removes it. A token past `data-tag-max`, longer than
 * `data-tag-max-length` or not matching `data-tag-pattern` is refused: it
 * stays in the box and its message (`data-msg-max` / `-max-length` /
 * `-pattern` on the input) becomes the input's custom validity, reported
 * by form.js in a validated form and by the browser otherwise. A
 * duplicate is dropped, its token outlined for a moment and named in the
 * live region.
 *
 * Wording (Combobox({ labels }), Select({ labels })):
 * the templates write only what differs from the English here.
 * On the root, for tokens: data-label-remove ({label}), data-label-added,
 * data-label-added-many ({count}), data-label-removed,
 * data-label-duplicate and data-label-selected ({count}, {list}). On the
 * count in the hint bar: data-label-match-one and data-label-match-other
 * ({n}). On the create row: data-label-create ({value}). On the listbox:
 * data-label-empty, data-label-already-selected and data-label-error, the
 * three notes.
 *
 * @event combobox:change { value, values }: on the root once per change a
 *   person made; `values` on a multi field, `value` on a single one.
 * @event combobox:pick { value, label, created }: on the root when a single
 *   field takes an option, also the one it had.
 * @event combobox:create { value, label }: on the root when typed text, or
 *   a create form's answer, becomes an option.
 * @event combobox:creating { text, data, done, fail }: on the root when the
 *   create form is saved; can be cancelled — then call
 *   `done({ value, label, lead })` or `fail(message)` yourself.
 */
(() => {
  // The "no matches" note is a disabled option (a listbox must own one), never a pick.
  const OPTION = '[role="option"]:not(.combobox__empty)';
  const CREATE = "[data-combobox-create]";
  // The options the list was given: every pickable row but the "Create …" one.
  const REAL = `${OPTION}:not(${CREATE})`;
  const ENTRY = "input[role='combobox'], input[data-combobox-entry]";
  const TUCKED = "data-combobox-tucked";
  // A row added to the list goes before these.
  const BEFORE = `${CREATE}, .combobox__more, .combobox__hints`;
  // The remove button's icon, for a token built here (hand-written markup
  // with no <template data-combobox-token> to clone).
  const X_ICON =
    '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
  // The token wording: the root's attribute, and what the templates render
  // unless told otherwise (they only write the `data-label-*` that differ).
  const LABELS = {
    remove: ["data-label-remove", "Remove {label}"],
    added: ["data-label-added", "{label} added."],
    addedMany: ["data-label-added-many", "{count} added."],
    removed: ["data-label-removed", "{label} removed."],
    duplicate: ["data-label-duplicate", "{label} is already added."],
    selected: ["data-label-selected", "{count} selected: {list}."],
  };

  const ROOT = "[data-combobox]";
  // Shared scripts load before every component script (scripts/build-js.ts),
  // so these helpers are always there.
  const { uiListbox: listbox, uiPicker, uiFloat, uiLayer, uiMotion, uiInit, uiNet, uiKeys, uiPointer } = globalThis;
  const { announce } = globalThis.uiLive;

  const { fill } = globalThis.uiFormat;
  /** How text is compared with options and tokens: trimmed, case ignored. */
  const fold = (text) => String(text ?? "").normalize("NFC").trim().toLowerCase();
  const labelOf = (root, key) => root.getAttribute(LABELS[key][0]) ?? LABELS[key][1];
  const emit = (root, type, detail, cancelable = false) =>
    root.dispatchEvent(new CustomEvent(type, { bubbles: true, cancelable, detail }));
  /** Tell form.js (and the page) the field's state moved. */
  const notify = (input) => input.dispatchEvent(new Event("change", { bubbles: true }));
  /** A decorative span (a tone dot, a lead chip, the tick). */
  function mark(className) {
    const span = document.createElement("span");
    span.className = className;
    span.setAttribute("aria-hidden", "true");
    return span;
  }

  const inputOf = (root) => root.querySelector("[role='combobox'], [data-combobox-entry]");
  const valueOf = (root) => root.querySelector("[data-combobox-value]");
  const searchOf = (root) => root.querySelector("[data-combobox-search]");
  /** The element that scrolls: a Select's listbox under its search box, else the list. */
  const scrollerOf = (root) => root.querySelector(".combobox__options") ?? root.querySelector(".combobox__list");
  /** A control that picks but is not typed into (Select's button, a read-only input). */
  const selectOnly = (el) => el.tagName !== "INPUT" || el.readOnly;
  /** Show a label in the control: an input's value, or a button's text slot. */
  function showLabel(el, label) {
    if (el.tagName === "INPUT") {
      el.value = label;
      return;
    }
    const slot = el.querySelector("[data-select-text]") ?? el;
    slot.textContent = label;
    slot.classList.remove("select__text--placeholder");
  }
  const shown = (o) => !o.hidden && !o.hasAttribute(TUCKED);
  const usable = (o) => o.getAttribute("aria-disabled") !== "true";
  const options = (root) => Array.from(root.querySelectorAll(OPTION)).filter(shown);
  /** An option's text: its label, or — the create row — the text it would add. */
  const optionLabel = (opt) =>
    opt.matches(CREATE)
      ? (opt.getAttribute("data-value") ?? "").trim()
      : (opt.querySelector(".combobox__option-label")?.textContent ?? opt.textContent).trim();

  const isMulti = (root) => root.classList.contains("combobox--multi");
  const isTags = (root) => root.hasAttribute("data-tag-input");
  const creatable = (root) => root.hasAttribute("data-combobox-creatable");
  const hidesPicks = (root) => root.hasAttribute("data-combobox-hide-selected");
  const typeOnly = (input) => input?.getAttribute("data-combobox-open-on") === "type";
  /** Is the server filtering this list (an action, and the runtime to call it)? */
  const serverFiltered = (root) => {
    const input = inputOf(root);
    return !!(input?.getAttribute("data-combobox-action") && input.getAttribute("data-combobox-target") &&
      globalThis.rapid?.swap);
  };
  /** May the list open now? Always — unless it opens on typing and too little is typed. */
  function mayOpen(root) {
    const input = inputOf(root);
    if (!typeOnly(input)) return true;
    const min = Number(input.getAttribute("data-combobox-min-chars") ?? 1);
    return input.value.trim().length >= min;
  }

  const tokensOf = (root) => Array.from(root.querySelectorAll(".combobox__field .combobox__token"));
  const tokenValue = (token) => token.querySelector("input[type='hidden']")?.value ?? "";
  // The token's own text — not a lead chip's (tokenLead) or a button's.
  const tokenLabel = (token) =>
    Array.from(token.childNodes, (n) => (n.nodeType === 3 ? n.textContent : "")).join("").trim();
  const chipsOf = (root) => tokensOf(root).map((t) => t.querySelector("[data-combobox-remove]")).filter(Boolean);
  /** The single field's twin of its value: the text, when the value was created. */
  const twinOf = (root) => root.querySelector(".combobox__field > [data-combobox-new]");

  /** The picked values: a multi's tokens, or a single's hidden value. */
  function pickedValues(root) {
    if (isMulti(root)) {
      return new Set(Array.from(root.querySelectorAll(".combobox__field .combobox__token input"), (h) => h.value));
    }
    const value = valueOf(root)?.value;
    return new Set(value ? [value] : []);
  }

  /** The option the list holds for this text, shown or not. */
  function optionFor(root, text) {
    const key = fold(text);
    return Array.from(root.querySelectorAll(REAL)).find((o) => fold(optionLabel(o)) === key) ?? null;
  }
  /** The token that already says this. */
  function tokenFor(root, text) {
    const key = fold(text);
    return tokensOf(root).find((t) => fold(tokenLabel(t)) === key) ?? null;
  }

  const activeIndex = (root) => listbox.activeIndex(options(root));
  const activeOption = (root) => options(root)[activeIndex(root)];
  const clearActive = (root) => listbox.clear(root, [inputOf(root), searchOf(root)]);
  function setActive(root, index) {
    const list = scrollerOf(root);
    // The hints bar is sticky at the bottom of a scrolling list; keep the
    // active option clear of it. (offsetParent is null while it is hidden.)
    const hints = list?.querySelector(".combobox__hints");
    listbox.set(root, options(root), index, {
      owners: [inputOf(root), searchOf(root)],
      scroller: list,
      inset: hints?.offsetParent ? hints.offsetHeight : 0,
    });
  }

  const isOpen = (root) => root.classList.contains("is-open");

  /* ------------------------------------------------------------ validity */
  // A token the field would not take: the message, until the text is edited.
  const refusals = new WeakMap();

  function syncValidity(root, announceChange) {
    const input = inputOf(root);
    if (!input) return;
    const required = input.getAttribute("data-combobox-required");
    const refused = refusals.get(root);
    if (required == null && refused === undefined && !input.validity.customError) return;
    // Text waiting in a tag field counts: it becomes a token on the way out.
    const picked = isMulti(root)
      ? tokensOf(root).length > 0 || (isTags(root) && input.value.trim() !== "")
      : !!valueOf(root)?.value;
    input.setCustomValidity(refused ?? (required != null && !picked ? required : ""));
    if (announceChange) notify(input);
  }

  /**
   * Say why a token was refused. A validated form reports it inline (form.js
   * shows a field's error from the moment it is "touched", and this is that
   * moment); elsewhere the browser does, when the person just asked for it.
   */
  function report(root, interactive) {
    const input = inputOf(root);
    syncValidity(root, false);
    if (!input || !refusals.has(root)) return;
    if (input.closest("form[data-validate]")) {
      input.dataset.touched = "";
      notify(input);
    } else if (interactive) input.reportValidity();
  }

  /* ------------------------------------------------------------- changes */
  /** The summary the input is described by: what the field holds. */
  function describe(root) {
    const el = root.querySelector("[data-combobox-selected]");
    if (!el) return;
    const names = tokensOf(root).map(tokenLabel);
    el.textContent = names.length
      ? fill(labelOf(root, "selected"), { count: names.length, list: names.join(", ") })
      : "";
  }

  /** The tokens changed: validity, the summary, and whoever is listening. */
  function changed(root) {
    describe(root);
    syncValidity(root, true);
    emitChange(root);
  }

  const emitChange = (root) => emit(root, "combobox:change", { values: tokensOf(root).map(tokenValue) });

  /** A single field settled on a value (or on none): say so when it is another one. */
  function commitSingle(root) {
    const was = picks.get(root)?.value;
    remember(root);
    const now = picks.get(root);
    if (now && now.value !== (was ?? "")) emit(root, "combobox:change", { value: now.value });
  }

  /* ---------------------------------------------------------------- list */
  function open(root, on, { focusSearch = true } = {}) {
    const list = root.querySelector(".combobox__list");
    if (!list) return; // a tag field without suggestions has nothing to open
    // A list hidden while the root still says open (markup that drifted)
    // is shut: opening it must show it, not only re-place it.
    const was = isOpen(root) && !list.hidden;
    const input = inputOf(root);
    if (on && uiPicker.blocked(root, input)) return;
    const search = searchOf(root);
    // The picker shell (shared/js/picker.js) places the list: under the
    // field, or above it when there is no room below, nudged inside the
    // viewport, out of a box that would clip it. Outside clicks and Escape
    // stay this script's own (`layer: false`): a press on an option blurs
    // the field before the click lands, and nested lists close one by one.
    const shell = {
      panel: list,
      trigger: input,
      anchor: root.querySelector(".combobox__anchor") ?? root,
      openClass: "is-open",
      aboveClass: "combobox--above",
      offset: 0,
      layer: false,
      close: () => open(root, false),
    };
    if (on && !was) uiPicker.open(root, shell);
    else if (on) uiPicker.place(root, shell);
    else uiPicker.close(root, shell);
    if (!on) {
      clearActive(root);
      // Focus was in the popup's search box: hand it back to the field.
      if (was && search && search === document.activeElement) input?.focus();
      return;
    }
    if (!was && hidesPicks(root)) {
      tuckPicks(root);
      refresh(root);
    }
    if (was || !(search || (input && selectOnly(input)))) return;
    // A select opens fresh: the whole list, the picked option highlighted
    // and in view (a 400-option list must not open at the top).
    if (search && search.value) {
      search.value = "";
      filterLocal(root);
    }
    const opts = options(root);
    const picked = opts.findIndex((o) => o.getAttribute("aria-selected") === "true");
    if (picked >= 0) setActive(root, picked);
    else scrollerOf(root).scrollTop = 0;
    if (search && focusSearch) search.focus({ preventScroll: true });
  }

  /* Client-side filter — only when the server is not doing it. */
  function filterLocal(root) {
    const input = searchOf(root) ?? inputOf(root);
    const list = scrollerOf(root);
    if (!input || !list) return;
    const q = input.value.trim().toLowerCase();

    root.querySelectorAll(REAL).forEach((o) => {
      const label = o.querySelector(".combobox__option-label")?.textContent ?? o.textContent;
      o.hidden = !!q && !label.toLowerCase().includes(q);
    });
    clearActive(root);
    // A search is a new list: picked options leave it (hideSelected).
    if (hidesPicks(root)) tuckPicks(root);
    offerCreate(root);
    refresh(root);
    leadWithMatch(root);
  }

  /** Tuck every picked option away — or bring it back once un-picked. */
  function tuckPicks(root) {
    root.querySelectorAll(REAL).forEach((o) => o.toggleAttribute(TUCKED, o.getAttribute("aria-selected") === "true"));
  }

  /** A swapped-in list knows only `q`: tick what is picked on the new rows. */
  function markPicks(root) {
    const picked = pickedValues(root);
    root.querySelectorAll(REAL).forEach((o) =>
      o.setAttribute("aria-selected", String(picked.has(o.getAttribute("data-value") ?? "")))
    );
  }

  /**
   * The "Create …" row of a list filtered on the page: there while the
   * text is new — no option's label, no token — and worded for it.
   */
  function offerCreate(root) {
    if (!creatable(root) || searchOf(root)) return;
    const list = scrollerOf(root);
    const input = inputOf(root);
    if (!list || !input) return;
    let row = list.querySelector(CREATE);
    const text = input.value.trim();
    const offer = !!text && !input.disabled && !optionFor(root, text) && !(isMulti(root) && tokenFor(root, text));
    if (!offer) {
      if (row) row.hidden = true;
      return;
    }
    if (!row) {
      const made = root.querySelector("template[data-combobox-create-template]")?.content?.querySelector(CREATE);
      if (!made) return;
      row = made.cloneNode(true);
      list.insertBefore(row, list.querySelector(".combobox__more, .combobox__hints"));
    }
    row.hidden = false;
    row.setAttribute("data-value", text);
    const label = row.querySelector(".combobox__option-label");
    if (label) label.textContent = fill(row.getAttribute("data-label-create") ?? 'Create "{value}"', { value: text });
  }

  /**
   * A row the route rendered says the text is no option. Whether it is a
   * token already is only known here.
   */
  function vetCreate(root) {
    const row = scrollerOf(root)?.querySelector(CREATE);
    if (!row) return;
    const text = (row.getAttribute("data-value") ?? "").trim();
    row.hidden = !text || !creatable(root) || !!optionFor(root, text) || (isMulti(root) && !!tokenFor(root, text));
  }

  /**
   * What Enter takes once typing has filtered the list — the APG's list
   * autocomplete with automatic selection: the option whose label is the
   * text, else the first pickable one, highlighted (the arrows still move
   * it). Without this Enter picked nothing while one match sat in the list
   * with its "select" hint, and a form around the field submitted (#143).
   * A "Create …" row beside matches makes two choices, so nothing is
   * highlighted there and Enter creates, as before; the create row alone
   * is highlighted, so Enter takes it. An empty text highlights nothing.
   */
  function leadWithMatch(root) {
    const opts = options(root);
    if (opts.some((o) => o.matches(CREATE))) {
      if (opts.length === 1) setActive(root, 0);
      return;
    }
    const entry = searchOf(root) ?? inputOf(root);
    const text = entry && !selectOnly(entry) ? fold(entry.value) : "";
    if (!text) return;
    const exact = opts.findIndex((o) => usable(o) && fold(optionLabel(o)) === text);
    const index = exact >= 0 ? exact : opts.findIndex(usable);
    if (index >= 0) setActive(root, index);
  }

  /** Groups, count and the empty / "already selected" notes, from what is shown. */
  function refresh(root) {
    const list = scrollerOf(root);
    if (!list) return;
    // A failed search had put the rows away.
    const failed = list.querySelector("[data-combobox-error]");
    if (failed) {
      failed.remove();
      unhide(root);
    }
    let visible = 0;
    let tucked = 0;
    root.querySelectorAll(REAL).forEach((o) => {
      if (o.hidden) return;
      if (o.hasAttribute(TUCKED)) tucked++;
      else visible++;
    });
    const creating = !!list.querySelector(`${CREATE}:not([hidden])`);

    // A group heading shows while a row under it (up to the next heading) does.
    root.querySelectorAll(".combobox__group").forEach((group) => {
      let any = false;
      for (let el = group.nextElementSibling; el && !el.matches(".combobox__group, .combobox__hints") && !any;) {
        any = el.matches(REAL) && shown(el);
        el = el.nextElementSibling;
      }
      group.hidden = !any;
    });

    // A server count of the whole result set (ComboboxList({ total })) stays.
    const count = root.querySelector(".combobox__count");
    if (count && !count.hasAttribute("data-combobox-total")) {
      count.textContent = fill(
        visible === 1
          ? count.getAttribute("data-label-match-one") ?? "{n} match"
          : count.getAttribute("data-label-match-other") ?? "{n} matches",
        { n: visible },
      );
    }

    const note = (selector, attr, fallback) => {
      let el = list.querySelector(selector);
      if (!el) {
        el = document.createElement("div");
        el.className = "combobox__empty";
        el.setAttribute("role", "option");
        el.setAttribute("aria-disabled", "true");
        if (attr === "data-label-already-selected") el.setAttribute("data-combobox-note", "");
        el.textContent = list.getAttribute(attr) ?? fallback;
        list.insertBefore(el, list.querySelector(BEFORE));
      }
      return el;
    };
    // The create row stands in for "No matches.": there is something to do.
    note(".combobox__empty:not([data-combobox-note])", "data-label-empty", "No matches.").hidden = visible > 0 ||
      tucked > 0 || creating;
    if (tucked > 0 || list.querySelector("[data-combobox-note]")) {
      note("[data-combobox-note]", "data-label-already-selected", "Already selected.").hidden = visible > 0 ||
        tucked === 0;
    }
  }

  /** Filter the list for the input's text; `reveal` opens it once the result is in. */
  function filter(root, reveal = false) {
    const input = inputOf(root);
    if (serverFiltered(root)) {
      // The row on show answers an older text: creating from it would add
      // the wrong thing. The reply brings its own.
      const stale = scrollerOf(root)?.querySelector(CREATE);
      if (stale && !stale.hidden) {
        stale.hidden = true;
        clearActive(root);
      }
      const turn = {};
      turns.set(root, turn);
      pending(root, true);
      listbox.search(root, {
        action: input.getAttribute("data-combobox-action"),
        target: input.getAttribute("data-combobox-target"),
        text: input.value,
      }, (ok) => {
        // Superseded by a newer keystroke (which is still searching), or
        // called off: nothing to say. Else it failed.
        if (ok === false && turns.get(root) !== turn) return;
        pending(root, false);
        clearActive(root);
        if (ok === false) {
          searchFailed(root);
          if (reveal && document.activeElement === input && mayOpen(root)) open(root, true);
          return;
        }
        markPicks(root);
        if (hidesPicks(root)) tuckPicks(root);
        vetCreate(root);
        refresh(root);
        leadWithMatch(root);
        if (reveal && document.activeElement === input && mayOpen(root)) open(root, true);
      });
      return;
    }
    filterLocal(root);
    if (reveal) open(root, true);
  }

  /** Each field's latest server search. */
  const turns = new WeakMap();
  /** Drop a search that must not land. */
  function cancelSearch(root) {
    listbox.cancel(root);
    if (turns.delete(root)) pending(root, false);
  }

  /** The server could not search: the note takes the place of rows that answer an older text. */
  function searchFailed(root) {
    const list = scrollerOf(root);
    if (!list) return;
    const text = list.getAttribute("data-label-error") ?? "Could not search. Try again.";
    list.querySelectorAll(".combobox__option, .combobox__group, .combobox__empty").forEach((el) => (el.hidden = true));
    list.querySelector("[data-combobox-error]")?.remove();
    const note = document.createElement("div");
    note.className = "combobox__empty";
    note.setAttribute("role", "option");
    note.setAttribute("aria-disabled", "true");
    note.setAttribute("data-combobox-error", "");
    note.textContent = text;
    list.insertBefore(note, list.querySelector(BEFORE));
    const count = list.querySelector(".combobox__count");
    if (count) count.textContent = "";
    announce(text);
  }

  /**
   * A server search is on its way: the list is `aria-busy`, the root
   * `data-combobox-pending` (CSS dims the rows that answer the older text)
   * and the hint bar's count reads "Searching…" until the reply lands,
   * which writes the count again.
   */
  function pending(root, on) {
    const list = root.querySelector(".combobox__list");
    root.toggleAttribute("data-combobox-pending", on);
    if (on) list?.setAttribute("aria-busy", "true");
    else list?.removeAttribute("aria-busy");
    const count = list?.querySelector(".combobox__count");
    if (on && count) count.textContent = list.getAttribute("data-label-searching") ?? "Searching…";
  }

  /**
   * Text typed into a field that picked nothing goes when focus leaves the
   * field (or the create form is dismissed), so the field shows only real
   * picks. A multi field empties its text box. A single field takes the
   * option whose label is exactly the text, else puts back the pick it
   * held before the typing (or empties, when it held none): it never
   * shows text while the value it submits is empty. A tag field turns its
   * text into a token instead, unless `addOnBlur` is off.
   */
  function dropQuery(root) {
    const input = inputOf(root);
    if (!input || isTags(root) || selectOnly(input)) return;
    if (!input.value) {
      // Emptied on purpose: the field holds nothing now, and that sticks.
      if (!isMulti(root) && !valueOf(root)?.value) commitSingle(root);
      return;
    }
    if (isMulti(root)) {
      input.value = "";
      filter(root);
      syncValidity(root, false);
      return;
    }
    if (valueOf(root)?.value || twinOf(root)?.value) return; // the text is the pick
    if (!input.value.trim()) {
      input.value = "";
      commitSingle(root);
      return;
    }
    const match = optionFor(root, input.value);
    if (match && usable(match)) {
      pickSingle(root, match);
      return;
    }
    const was = picks.get(root);
    putSingle(root, was?.value ?? "", was?.twin ?? "");
    input.value = was?.value || was?.twin ? was.label : "";
    if (serverFiltered(root)) cancelSearch(root);
    else showAll(root);
    markPicks(root);
    refresh(root);
    syncValidity(root, true);
  }

  /** A single field's last committed pick: what blurred, uncommitted text goes back to. */
  const picks = new WeakMap();
  function remember(root) {
    const input = inputOf(root);
    if (!input || isMulti(root) || input.tagName !== "INPUT") return;
    const value = valueOf(root)?.value ?? "";
    const twin = twinOf(root)?.value ?? "";
    picks.set(root, { value, twin, label: value || twin ? input.value : "" });
  }

  /** A single field's value and its created-text twin. */
  function putSingle(root, value, twin) {
    const hidden = valueOf(root);
    if (hidden) hidden.value = value;
    const el = twinOf(root);
    if (el) el.value = twin;
    showClear(root, value);
  }

  /** `clearable`: nothing picked, no text, the whole list again, shut. */
  function clearSingle(root) {
    const input = inputOf(root);
    putSingle(root, "", "");
    input.value = "";
    if (serverFiltered(root)) cancelSearch(root);
    else showAll(root);
    markPicks(root);
    refresh(root);
    open(root, false);
    focusEntry(root);
    syncValidity(root, true);
    commitSingle(root);
  }

  const unhide = (root) => root.querySelectorAll(REAL).forEach((o) => (o.hidden = false));
  /** Every row back and no "Create …" row: the list is whole again. */
  function showAll(root) {
    unhide(root);
    const row = scrollerOf(root)?.querySelector(CREATE);
    if (row) row.hidden = true;
  }

  /* --------------------------------------------------------------- picks */
  function pickSingle(root, opt) {
    const created = opt.matches(CREATE);
    const label = optionLabel(opt);
    if (created) {
      if (openCreate(root, label)) return;
      // The create row's value is its text — unless the list holds that
      // text after all (a row from an older reply): then that option is it.
      const existing = optionFor(root, label);
      if (existing) {
        if (usable(existing)) pickSingle(root, existing);
        return;
      }
      if (!label) return;
    }
    const input = inputOf(root);
    const value = created ? label : opt.getAttribute("data-value") ?? label;
    if (input) showLabel(input, label);
    putSingle(root, value, created ? value : "");
    root.querySelectorAll(REAL).forEach((o) => o.setAttribute("aria-selected", String(o === opt)));
    if (created) {
      // It is the value now, not an offer; the list is whole again.
      opt.hidden = true;
      if (!serverFiltered(root)) unhide(root);
      refresh(root);
    }
    // A pointer pick from a searchable popup leaves focus nowhere (an
    // option takes none): the field gets it back, as a keyboard pick does.
    const searching = searchOf(root) &&
      (document.activeElement === document.body || root.contains(document.activeElement));
    open(root, false);
    if (searching) input?.focus();
    syncValidity(root, true);
    if (created) emitCreate(root, value);
    // Wrappers (the Select) mirror the pick into their own control.
    emit(root, "combobox:pick", { value, label, created });
    commitSingle(root);
  }

  /* -------------------------------------------------------------- tokens */
  /** An empty token's structure, for a field written by hand without the template. */
  function bareToken() {
    const token = document.createElement("span");
    token.className = "chip chip--removable combobox__token";
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "chip__remove combobox__token-remove";
    remove.setAttribute("data-combobox-remove", "");
    remove.innerHTML = X_ICON; // constant markup, no data
    const hidden = document.createElement("input");
    hidden.type = "hidden";
    const twin = hidden.cloneNode();
    twin.setAttribute("data-combobox-new", "");
    token.append(remove, hidden, twin);
    return token;
  }

  /**
   * A token: its text, its remove button, its hidden value — and, created
   * in a Combobox, the `-new` twin. It is a clone of the empty token the
   * template rendered into the root's <template data-combobox-token> (so
   * a token is drawn in one place), filled in here.
   */
  function makeToken(root, value, label, created, lead = null, tone = null) {
    const name = root.getAttribute("data-combobox-name") ?? "";
    const off = !!inputOf(root)?.disabled;
    const made = root.querySelector("template[data-combobox-token]")?.content?.querySelector(".combobox__token");
    const token = made ? made.cloneNode(true) : bareToken();
    const remove = token.querySelector("[data-combobox-remove]");
    const hidden = token.querySelector("input[type='hidden']:not([data-combobox-new])");
    const twin = token.querySelector("input[data-combobox-new]");
    // The text comes first: tokenLabel() reads it, and the button follows it.
    token.prepend(label);
    // tokenLead: the option's lead (a kind chip) goes before the text.
    if (lead && root.hasAttribute("data-combobox-token-lead")) {
      const chip = mark("combobox__token-lead");
      chip.append(...Array.from(lead.childNodes, (n) => n.cloneNode(true)));
      token.prepend(chip);
    }
    // The option's tone: its dot, and `data-tone` for the page's own styling.
    if (tone) {
      token.setAttribute("data-tone", tone);
      token.prepend(mark("combobox__tone"));
    }
    if (remove) {
      remove.setAttribute("aria-label", fill(labelOf(root, "remove"), { label }));
      remove.setAttribute("data-combobox-remove", value);
      remove.disabled = off;
    }
    if (hidden) {
      hidden.name = name;
      hidden.value = value;
      hidden.disabled = off;
    }
    if (twin && created && !isTags(root)) {
      twin.name = `${name}-new`;
      twin.value = value;
      twin.disabled = off;
    } else twin?.remove();
    // A field tied to a form elsewhere on the page posts its picks there too.
    const form = inputOf(root)?.getAttribute("form");
    if (form) [hidden, twin].forEach((h) => h?.setAttribute("form", form));
    return token;
  }

  /** Outline a token for a moment: "this one, already". */
  function flash(token) {
    token.setAttribute("data-flash", "");
    setTimeout(() => token.removeAttribute("data-flash"), 1200);
  }

  const patterns = new Map();
  /** Does the whole text match, as the `pattern` attribute would test it? */
  function matchesPattern(pattern, text) {
    let re = patterns.get(pattern);
    if (re === undefined) {
      re = null;
      for (const flags of ["v", "u", ""]) {
        try {
          re = new RegExp(`^(?:${pattern})$`, flags);
          break;
        } catch {
          // an older engine, or not a pattern under this flag
        }
      }
      patterns.set(pattern, re);
    }
    // One that compiles nowhere constrains nothing, as the attribute would not.
    return re ? re.test(text) : true;
  }

  /** Why a tag field will not take this text — or "" when it will. */
  function tagRefusal(root, text) {
    const input = inputOf(root);
    const maxLength = Number(root.getAttribute("data-tag-max-length")) || 0;
    if (maxLength && text.length > maxLength) {
      return fill(input.getAttribute("data-msg-max-length") ?? "A tag can be at most {max} characters long.", {
        max: maxLength,
        value: text,
      });
    }
    const pattern = root.getAttribute("data-tag-pattern");
    if (pattern && !matchesPattern(pattern, text)) {
      return fill(input.getAttribute("data-msg-pattern") ?? "“{value}” is not a valid tag.", { value: text });
    }
    const max = Number(root.getAttribute("data-tag-max")) || 0;
    if (max && tokensOf(root).length >= max) {
      return fill(input.getAttribute("data-msg-max") ?? "No more than {max} tags.", { max, value: text });
    }
    return "";
  }

  /**
   * Add a token — from an option (`opt`) or from text (`created`). Answers
   * "created", "picked" (an option, also when the text turned out to name
   * one), "duplicate" or "refused" (the reason is in `refusals`).
   */
  function addToken(root, { value, label, opt = null, created = false, quiet = false }) {
    const field = root.querySelector(".combobox__field");
    const input = inputOf(root);
    if (!field || !input || input.disabled) return "refused";
    if (created) {
      // Never a second spelling of something the list already holds.
      const existing = optionFor(root, label);
      if (existing) {
        if (!usable(existing)) return "refused";
        opt = existing;
        created = false;
        value = existing.getAttribute("data-value") ?? label;
        label = optionLabel(existing);
      }
    }
    const twin = tokensOf(root).find((t) => tokenValue(t) === value) ?? (created ? tokenFor(root, label) : null);
    if (twin) {
      if (created && !quiet) {
        flash(twin);
        announce(fill(labelOf(root, "duplicate"), { label: tokenLabel(twin) }));
      }
      return "duplicate";
    }
    if (isTags(root)) {
      const why = tagRefusal(root, label);
      if (why) {
        if (!refusals.has(root)) refusals.set(root, why); // the first one is the one to fix first
        return "refused";
      }
    }
    field.insertBefore(
      makeToken(
        root,
        value,
        label,
        created,
        opt?.querySelector(".combobox__option-lead"),
        opt?.getAttribute("data-tone"),
      ),
      input,
    );
    if (opt) opt.setAttribute("aria-selected", "true");
    return created ? "created" : "picked";
  }

  /** Text became a value: tell the page, which may want to persist it. */
  const emitCreate = (root, text) => emit(root, "combobox:create", { value: text, label: text });

  /** A click (or Enter) on a row of a multi list. */
  function pickToken(root, opt) {
    const input = inputOf(root);
    if (!input) return;
    const fromText = opt.matches(CREATE);
    const label = optionLabel(opt);
    if (!label) return;
    if (fromText && openCreate(root, label)) return;
    const typed = input.value.trim();
    refusals.delete(root);
    const status = addToken(root, {
      value: fromText ? label : opt.getAttribute("data-value") ?? "",
      label,
      opt: fromText ? null : opt,
      created: fromText,
    });
    if (status === "refused") {
      report(root, true);
      return;
    }
    // A ticked row again: nothing to do (its token's × removes it).
    if (status === "duplicate" && !fromText) return;
    // The text did its job. A list that opens on typing closes with it;
    // otherwise a search widens back to the whole list (with nothing
    // typed there is no search to undo, and the rows stay put).
    input.value = "";
    if (typeOnly(input)) {
      cancelSearch(root);
      open(root, false);
    } else if (typed) filter(root);
    input.focus();
    if (status === "duplicate") {
      syncValidity(root, true);
      return;
    }
    if (status === "created") emitCreate(root, label);
    changed(root);
    announceAdded(root);
  }

  /** "<the last token> added." */
  const announceAdded = (root) => announce(fill(labelOf(root, "added"), { label: tokenLabel(tokensOf(root).pop()) }));

  function removeToken(root, value) {
    let label = "";
    tokensOf(root).forEach((t) => {
      if (tokenValue(t) !== value) return;
      label = tokenLabel(t);
      t.remove();
    });
    root.querySelectorAll(`${REAL}[data-value="${CSS.escape(value)}"]`).forEach((o) => {
      o.setAttribute("aria-selected", "false");
      o.removeAttribute(TUCKED);
    });
    // Its text may be on offer again.
    if (creatable(root) && !serverFiltered(root)) offerCreate(root);
    if (hidesPicks(root) || creatable(root)) refresh(root);
    refusals.delete(root);
    changed(root);
    if (label) announce(fill(labelOf(root, "removed"), { label }));
  }

  /* ---------------------------------------------------------------- tags */
  function separatorsOf(root) {
    try {
      const list = JSON.parse(root.getAttribute("data-tag-separators") ?? "");
      const seps = Array.isArray(list) ? list.filter((s) => typeof s === "string" && s !== "") : [];
      if (seps.length) return seps;
    } catch {
      // not JSON: the default
    }
    return [","];
  }
  const hasSeparator = (text, seps) => seps.some((s) => text.includes(s));
  /** Cut on every separator — and, for a pasted list, on line breaks and tabs. */
  function split(text, seps, lines) {
    let parts = [text];
    for (const sep of lines ? [...seps, "\r\n", "\n", "\r", "\t"] : seps) parts = parts.flatMap((p) => p.split(sep));
    return parts;
  }

  /**
   * Turn the text in the box into tokens. `keepLast` leaves what follows
   * the last separator to be typed on; a refused piece stays in the box,
   * with its reason as the field's validity.
   */
  function commit(root, { text, keepLast = false, lines = false, interactive = true, upkeep = true } = {}) {
    const input = inputOf(root);
    if (!input || input.disabled) return;
    const seps = separatorsOf(root);
    const parts = split(text ?? input.value, seps, lines);
    const rest = keepLast ? (parts.pop() ?? "").replace(/^\s+/, "") : "";
    const many = parts.filter((p) => p.trim()).length > 1;
    const added = [];
    const left = [];
    const seen = new Set();
    refusals.delete(root);
    for (const part of parts) {
      const tag = part.trim();
      if (!tag || seen.has(fold(tag))) continue;
      seen.add(fold(tag));
      const status = addToken(root, { value: tag, label: tag, created: true, quiet: many });
      if (status === "refused") left.push(tag);
      else if (status !== "duplicate") added.push({ tag, status });
    }
    const joiner = seps[0].trim() === "" ? seps[0] : `${seps[0]} `;
    input.value = [...left, rest].filter((s) => s !== "").join(joiner);
    if (added.length) {
      added.forEach((a) => a.status === "created" && emitCreate(root, a.tag));
      changed(root);
      if (added.length === 1) announceAdded(root);
      else announce(fill(labelOf(root, "addedMany"), { count: added.length }));
    }
    report(root, interactive);
    if (!upkeep || !root.querySelector(".combobox__list")) return;
    // The list follows what is left in the box.
    if (typeOnly(input) && !mayOpen(root)) {
      cancelSearch(root);
      open(root, false);
    } else filter(root);
  }

  /** Did this edit put a separator in? A deletion never does; an edit that carries no text of its own (a drop, an autofill) is read off the box. */
  function typedSeparator(event, value, seps) {
    const type = event.inputType ?? "";
    if (type.startsWith("delete") || type.startsWith("history")) return false;
    return hasSeparator(typeof event.data === "string" ? event.data : value, seps);
  }

  /* --------------------------------------------------------------- focus */
  // Focus put back on the text box by this script is not a visit: the list stays as it is.
  let quiet = null;
  function focusEntry(root) {
    const input = inputOf(root);
    if (!input || input.disabled) return;
    quiet = root;
    input.focus();
    quiet = null;
  }
  // Tab is moving the focus: a visit, which opens a typeable list. The
  // focus moves before the next task.
  let tabbing = false;
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Tab") return;
    tabbing = true;
    setTimeout(() => (tabbing = false), 0);
  }, true);

  document.addEventListener("keydown", (event) => {
    const root = event.target.closest?.(ROOT);
    if (!root) return;
    // An IME is composing: Enter and the arrows are its own.
    if (event.isComposing || event.keyCode === 229) return;

    // On a token's button: the arrows walk the tokens, Backspace and
    // Delete remove this one (Enter and Space are the button's own click).
    const chip = event.target.closest?.("[data-combobox-remove]");
    if (chip && root.contains(chip)) {
      const chips = chipsOf(root);
      const i = chips.indexOf(chip);
      const by = uiKeys.step(event, { within: root });
      if (by < 0) {
        event.preventDefault();
        chips[i - 1]?.focus();
      } else if (by > 0) {
        event.preventDefault();
        if (chips[i + 1]) chips[i + 1].focus();
        else focusEntry(root);
      } else if (event.key === "Backspace" || event.key === "Delete") {
        event.preventDefault();
        removeToken(root, chip.getAttribute("data-combobox-remove") ?? "");
        focusEntry(root);
      }
      if (event.key !== "Escape") return;
    }

    const entry = event.target.matches?.(ENTRY) ? event.target : null;
    // From the start of the text box, back onto the last token.
    if (
      entry && isMulti(root) && entry.selectionStart === 0 && entry.selectionEnd === 0 &&
      uiKeys.step(event, { within: root }) < 0
    ) {
      const last = chipsOf(root).pop();
      if (last) {
        event.preventDefault();
        last.focus();
        return;
      }
    }

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!root.querySelector(".combobox__list") || (!isOpen(root) && !mayOpen(root))) return;
      event.preventDefault();
      open(root, true);
      const to = listbox.next(options(root), event.key === "ArrowDown" ? 1 : -1);
      if (to >= 0) setActive(root, to);
    } else if (
      isOpen(root) && (event.key === "PageDown" || event.key === "PageUp" ||
        ((event.key === "Home" || event.key === "End") &&
          (selectOnly(event.target) || event.target === searchOf(root))))
    ) {
      // An open list: PageUp/PageDown move ten rows, Home/End to its ends —
      // in a text box Home/End stay the caret's (the APG's editable
      // combobox), except in a Select's search box, where the caret has
      // nothing to travel.
      const rows = options(root);
      let to = uiPicker.step(activeIndex(root), rows.length, event.key);
      if (to === undefined) return;
      event.preventDefault();
      // Landed on a disabled option: the nearest one inwards.
      if (rows[to] && !usable(rows[to])) to = listbox.next(rows, /End|PageUp/.test(event.key) ? -1 : 1, to);
      if (to >= 0) setActive(root, to);
    } else if (event.key === " " && selectOnly(event.target)) {
      // Space on a select-only control: pick the highlighted option while
      // open; otherwise the button's own click toggles the list.
      const active = activeOption(root);
      if (isOpen(root) && active) {
        event.preventDefault();
        active.click();
        inputOf(root)?.focus();
        // Firefox clicks a button on Space's keyup even when its keydown was
        // prevented, which would open the list this pick just closed.
        uiKeys.swallowSpaceUp();
      }
    } else if (event.key === "Enter" && event.repeat) {
      // Held down after the pick that shut the list: not a submit too.
      event.preventDefault();
    } else if (event.key === "Enter") {
      const active = activeOption(root);
      if (active) {
        // Only swallow Enter when it picks something; otherwise a form
        // around the combobox still submits normally.
        event.preventDefault();
        active.click();
        if (selectOnly(event.target)) inputOf(root)?.focus();
      } else if (entry && isTags(root) && entry.value.trim()) {
        // Text in a tag field: Enter makes the token, it never submits it.
        event.preventDefault();
        commit(root);
      }
    } else if (event.key === "Escape") {
      // Only claim Escape while the list is open — otherwise it must
      // reach the <dialog>/popover this combobox may be sitting in.
      if (!isOpen(root)) return;
      event.preventDefault();
      event.stopPropagation();
      open(root, false);
    } else if (event.key === "Backspace" && entry && isMulti(root) && !entry.value) {
      const chips = chipsOf(root);
      const last = chips[chips.length - 1];
      if (!last) return;
      // A tag field selects first (focus on the token's button) and
      // removes on the second press; a pick list drops the last pick.
      if (isTags(root)) {
        event.preventDefault();
        last.focus();
      } else removeToken(root, last.getAttribute("data-combobox-remove") ?? "");
    }
  });

  document.addEventListener("input", (event) => {
    const root = event.target.closest?.(ROOT);
    if (!root) return;
    if (event.target.matches("[data-combobox-search]")) {
      // Filters only — the picked value stays until a new pick. The match
      // is highlighted by filterLocal (leadWithMatch), so Enter picks it.
      filterLocal(root);
      if (!event.target.value.trim()) scrollerOf(root).scrollTop = 0;
      return;
    }
    if (!event.target.matches(ENTRY)) return;
    putSingle(root, "", ""); // typing un-picks; a pick sets it again
    refusals.delete(root); // the text is being put right
    // A separator just typed ends a token — not while an IME is composing
    // (compositionend below takes it from there).
    if (isTags(root) && !event.isComposing) {
      if (typedSeparator(event, event.target.value, separatorsOf(root))) {
        commit(root, { keepLast: true, upkeep: false });
      }
      // The space typed after a comma is not the start of the next tag.
      if (event.target.value !== "" && event.target.value.trim() === "") event.target.value = "";
    }
    syncValidity(root, false); // form.js hears this same input event
    if (!root.querySelector(".combobox__list")) return;
    if (!mayOpen(root)) {
      cancelSearch(root);
      open(root, false);
    } else if (typeOnly(event.target)) filter(root, true);
    else {
      filter(root);
      open(root, true);
    }
  });

  // The composed text is final here. Chrome sends no `input` after it, so
  // a separator the IME produced is acted on now.
  document.addEventListener("compositionend", (event) => {
    const entry = event.target;
    const root = entry?.closest?.("[data-tag-input]");
    if (!root || !entry.matches(ENTRY)) return;
    setTimeout(() => {
      if (hasSeparator(entry.value, separatorsOf(root))) commit(root, { keepLast: true });
    }, 0);
  });

  // A pasted list becomes tokens at once; a single word is the browser's.
  document.addEventListener("paste", (event) => {
    const entry = event.target;
    const root = entry?.closest?.("[data-tag-input]");
    if (!root || !entry.matches(ENTRY) || entry.disabled) return;
    const text = event.clipboardData?.getData("text") ?? "";
    if (!hasSeparator(text, separatorsOf(root)) && !/[\r\n\t]/.test(text)) return;
    event.preventDefault();
    const from = entry.selectionStart ?? entry.value.length;
    const to = entry.selectionEnd ?? from;
    commit(root, { text: entry.value.slice(0, from) + text + entry.value.slice(to), lines: true });
  });

  // Focus a person brought — Tab, or a press on the field — opens a
  // typeable list; focus from a script (a dialog opening, form.js at the
  // first error, a wizard's next step) does not cover what is below it. A read-only one (Select) stays shut until
  // clicked or arrowed, like a native select — so a dialog that focuses it
  // on open does not unfold it, and the first click is not a close.
  document.addEventListener("focusin", (event) => {
    const root = event.target.closest?.(ROOT);
    if (!root) return;
    // A field that arrived after load without a swap (cloned from a
    // template, say) is set up when it is first used.
    if (!initial.has(root)) init(root);
    if (!event.target.matches("[role='combobox']") || selectOnly(event.target)) return;
    if (quiet === root) return;
    const input = event.target;
    if (typeOnly(input)) return;
    if (input.hasAttribute("data-combobox-load-on-focus") && !input.hasAttribute("data-combobox-loaded")) {
      input.setAttribute("data-combobox-loaded", "");
      filter(root);
    }
    if (tabbing || uiPointer.pressedIn(root)) open(root, true);
  });

  // Focus leaving the control for another focusable element (Tab, a click
  // on another field) closes the list.
  uiPicker.movedOn(ROOT, (root, event) => {
    // Text left in a tag field is a tag (form.js, listening after this,
    // then checks the field as it now stands).
    if (isTags(root) && root.getAttribute("data-tag-blur") !== "false" && inputOf(root)?.value.trim()) {
      commit(root, { interactive: false, upkeep: false });
    }
    if (isOpen(root)) open(root, false);
    // Into its own create form the text travels with it (the form takes
    // it); anywhere else it was never committed.
    if (!panelOf(root)?.contains(event.relatedTarget)) dropQuery(root);
  });

  // Focus moving to nothing (a press outside on something that takes no
  // focus) leaves uncommitted text behind too: drop it once the press has
  // landed outside the field and its create form.
  document.addEventListener("pointerdown", (event) => {
    for (const root of document.querySelectorAll("[data-combobox]:not([data-select-ui], [data-tag-input])")) {
      if (root.contains(event.target) || panelOf(root)?.contains(event.target)) continue;
      dropQuery(root);
    }
  }, true);

  // Capture: before form.js validates (its listener is registered after
  // this one) and before the runtime collects the fields.
  document.addEventListener("submit", (event) => {
    const form = event.target;
    if (!form?.querySelectorAll) return;
    for (const root of form.querySelectorAll("[data-tag-input]")) {
      const input = inputOf(root);
      if (!input || input.disabled || !input.value.trim()) continue;
      commit(root, { interactive: false, upkeep: false });
      if (!refusals.has(root) || event.submitter?.formNoValidate || form.matches("form[data-validate]")) continue;
      // A plain form: the browser checked before this event, when the text
      // was still only text. Stop here and say why.
      event.preventDefault();
      event.stopImmediatePropagation();
      input.reportValidity();
      return;
    }
  }, true);

  document.addEventListener("click", (event) => {
    // A click on a combobox's <label> is followed by the browser's own click
    // on the input — let that one act, or the sweep below would close the
    // list and the input click reopen it.
    const label = event.target.closest?.("label");
    if (label && !event.target.closest(ROOT) && label.control?.closest(ROOT)) return;

    // Any click closes every other open list.
    document.querySelectorAll("[data-combobox].is-open").forEach((root) => {
      if (event.target.closest?.(ROOT) !== root) open(root, false);
    });

    // A click on the input: a read-only one (Select) toggles like a native
    // select; a typeable one opens (focusin does not fire again when the
    // input already had focus, e.g. after Escape closed the list).
    // A finger tap does not move focus into a search box: the phone's
    // keyboard would cover the list it just opened.
    // (Asked of uiPointer: a click carries no pointerType in Safari.)
    const touch = uiPointer.touch(event);
    const focusSearch = !touch;
    const input = event.target.closest?.("[data-combobox] [role='combobox']");
    if (input) {
      const root = input.closest(ROOT);
      // Safari focuses no clicked button: a Select's arrows, Enter and
      // Escape would go to the page.
      if (selectOnly(input) && !root.contains(document.activeElement)) input.focus({ preventScroll: true });
      open(root, selectOnly(input) ? !isOpen(root) : isOpen(root) || mayOpen(root), { focusSearch });
      return;
    }

    // A click on the field itself (the caret, the padding) — not on the
    // input or a token button — focuses the input and toggles the list.
    const field = event.target.closest?.("[data-combobox] .combobox__field");
    if (field && !event.target.closest("input, button, [role='combobox']")) {
      const root = field.closest(ROOT);
      const input = inputOf(root);
      if (input) {
        if (isOpen(root)) open(root, false);
        else {
          input.focus();
          if (mayOpen(root)) open(root, true, { focusSearch });
        }
      }
      return;
    }

    const opt = event.target.closest?.("[data-combobox] [role='option']");
    if (opt) {
      if (opt.getAttribute("aria-disabled") === "true") return;
      const root = opt.closest(ROOT);
      if (inputOf(root)?.disabled) return;
      if (isMulti(root)) pickToken(root, opt);
      else pickSingle(root, opt);
      return;
    }

    const remove = event.target.closest?.("[data-combobox-remove]");
    if (remove) {
      const root = remove.closest(ROOT);
      if (!root || remove.disabled) return;
      const chips = chipsOf(root);
      const at = chips.indexOf(remove);
      removeToken(root, remove.getAttribute("data-combobox-remove") ?? "");
      // The button that had focus is gone: focus goes to the text box — or,
      // after a finger tap, to a neighbouring token while there is one
      // (the text box would raise the keyboard over the field).
      const lost = !document.activeElement || document.activeElement === document.body;
      if (!lost) return;
      const next = chipsOf(root);
      if (touch && next.length) next[Math.min(at, next.length - 1)].focus();
      else focusEntry(root);
    }
  });

  // (Focus is back on the box before the events, so there is no `focus` here:
  // what they set off, a submit that stops at a field in error, keeps it.)
  const showClear = uiPicker.clearable(ROOT, { button: "[data-combobox-clear]", clear: clearSingle });

  /* --------------------------------------------------------- create form */
  // Combobox({ createForm }): the fields live in a panel beside the root
  // (`data-combobox-create-panel` names it), opened by the create row or
  // the + button and placed under the field.
  const panelOf = (root) => {
    const ref = root?.getAttribute("data-combobox-create-panel");
    return ref ? document.getElementById(ref.slice(1)) : null;
  };
  const rootOfPanel = (panel) =>
    document.getElementById(panel.getAttribute("data-combobox-create-for") ?? "")?.closest(ROOT) ?? null;
  const fieldsOf = (panel) => panel.querySelector("[data-combobox-create-fields]");
  const textFieldOf = (panel) =>
    fieldsOf(panel)?.querySelector("[data-combobox-create-text]") ??
      fieldsOf(panel)?.querySelector("input:not([type='hidden']):not([type='checkbox']):not([type='radio']), textarea");
  const following = new WeakMap();
  let created = 0;

  function createError(panel, text) {
    const slot = panel.querySelector("[data-combobox-create-error]");
    if (!slot) return;
    slot.textContent = text;
    slot.hidden = !text;
  }

  /** The fields join no form: a form around the Combobox must never post them. */
  function detach(panel, root) {
    const scope = `${inputOf(root)?.id || "combobox"}-create-scope`;
    fieldsOf(panel)?.querySelectorAll("input, select, textarea, button").forEach((c) => c.setAttribute("form", scope));
  }

  function openCreate(root, text = "") {
    const panel = panelOf(root);
    const input = inputOf(root);
    if (!panel || !input || input.disabled) return false;
    open(root, false);
    const fields = fieldsOf(panel);
    detach(panel, root);
    if (fields) fields.disabled = false;
    uiInit.scan(panel);
    const target = textFieldOf(panel);
    if (target && text) target.value = text;
    createError(panel, "");
    uiMotion.cancelExit(panel);
    panel.hidden = false;
    root.classList.add("combobox--creating");
    const anchor = root.querySelector(".combobox__anchor") ?? input;
    panel.style.setProperty("--combobox-create-width", `${anchor.getBoundingClientRect().width}px`);
    following.get(panel)?.();
    following.set(panel, uiFloat.follow(anchor, panel, { align: "start", offset: 4 }));
    uiLayer.open(panel, {
      close: () => closeCreate(root, { focus: false }),
      trigger: input,
      inside: [root],
    });
    if (fields) globalThis.uiFocus.to(target, globalThis.uiFocus.first(fields));
    if (target && text && typeof target.select === "function") target.select();
    return true;
  }

  function closeCreate(root, { focus = true, drop = true } = {}) {
    const panel = panelOf(root);
    if (!panel || panel.hidden) return;
    following.get(panel)?.();
    following.delete(panel);
    uiLayer.closed(panel);
    root.classList.remove("combobox--creating");
    panel.removeAttribute("aria-busy");
    uiMotion.exit(panel, () => {
      panel.hidden = true;
      const fields = fieldsOf(panel);
      if (fields) fields.disabled = true;
    });
    // Cancelled or dismissed: what was typed for it never became a token.
    if (drop) dropQuery(root);
    if (focus) inputOf(root)?.focus();
  }

  /** Back to the values the fields were rendered with, for the next create. */
  function resetFields(panel) {
    for (const c of fieldsOf(panel)?.elements ?? []) {
      if (c.type === "checkbox" || c.type === "radio") c.checked = c.defaultChecked;
      else if (c.tagName === "SELECT") {
        for (const o of c.options) o.selected = o.defaultSelected;
        c.dispatchEvent(new Event("select:refresh", { bubbles: true })); // a kit Select repaints its button
      } else if ("defaultValue" in c && c.type !== "hidden") c.value = c.defaultValue;
    }
  }

  /** The fields as a FormData, as a form would post them. */
  function fieldData(panel) {
    const data = new FormData();
    for (const c of fieldsOf(panel)?.elements ?? []) {
      if (!c.name || c.disabled || c.type === "file" || c.type === "submit" || c.type === "button") continue;
      if ((c.type === "checkbox" || c.type === "radio") && !c.checked) continue;
      if (c.tagName === "SELECT" && c.multiple) {
        for (const o of c.selectedOptions) data.append(c.name, o.value);
        continue;
      }
      data.append(c.name, c.value);
    }
    return data;
  }

  /** The first field a native rule refuses, reported in the panel. */
  function vetFields(panel) {
    for (const c of fieldsOf(panel)?.elements ?? []) {
      if (!c.willValidate || c.checkValidity()) continue;
      createError(panel, c.validationMessage);
      (globalThis.uiFind(c.getAttribute("data-validate-proxy")) ?? c).focus?.();
      return false;
    }
    return true;
  }

  /** A new option row, drawn like the template's, at the end of the list. */
  function appendOption(root, value, label, lead) {
    const list = scrollerOf(root);
    if (!list) return null;
    const opt = document.createElement("div");
    opt.className = "combobox__option";
    opt.setAttribute("role", "option");
    opt.id = `${inputOf(root)?.id || "combobox"}-opt-new-${++created}`;
    opt.setAttribute("aria-selected", "false");
    opt.setAttribute("data-value", value);
    if (lead) {
      const span = document.createElement("span");
      span.className = "combobox__option-lead";
      if (typeof lead === "string") span.textContent = lead;
      else span.append(...Array.from(lead.childNodes ?? [lead], (n) => n.cloneNode(true)));
      opt.append(span);
    }
    const text = document.createElement("span");
    text.className = "combobox__option-label";
    text.textContent = label;
    opt.append(text, mark("combobox__check"));
    list.querySelector(".combobox__empty")?.remove();
    list.insertBefore(opt, list.querySelector(BEFORE));
    return opt;
  }

  /**
   * Something was created: it joins the list (so removing its token offers
   * it again) and is picked. `local`: nothing stored it, so it posts as a
   * created value (`<name>-new`), as plain `creatable` does.
   */
  function addCreated(root, { value, label, lead, local = false }) {
    label = String(label ?? value ?? "").trim();
    value = String(value ?? label);
    if (!label) return;
    const input = inputOf(root);
    let opt = optionFor(root, label) ?? root.querySelector(`${REAL}[data-value="${CSS.escape(value)}"]`);
    if (isMulti(root)) {
      if (local && !opt) {
        // Token first: with the option already there it would be a pick, not a created value.
        addToken(root, { value, label, created: true });
        appendOption(root, value, label, lead)?.setAttribute("aria-selected", "true");
      } else {
        if (!opt) opt = appendOption(root, value, label, lead);
        addToken(root, { value, label, opt });
      }
      if (input) input.value = "";
      filterLocalOrRefetch(root);
      changed(root);
      announce(fill(labelOf(root, "added"), { label }));
    } else {
      if (!opt) opt = appendOption(root, value, label, lead);
      if (opt) pickSingle(root, opt);
      const twin = twinOf(root);
      if (twin && local) twin.value = value;
      filterLocalOrRefetch(root);
    }
    emit(root, "combobox:create", { value, label });
  }

  /** After a create: a server-searched list is fetched again; a local one shows every row. */
  function filterLocalOrRefetch(root) {
    if (serverFiltered(root)) filter(root);
    else {
      showAll(root);
      refresh(root);
    }
  }

  // The create each field waits for: a form reset calls it off.
  const saves = new WeakMap();
  // The fields as the page came with them, once a reply has replaced them.
  const rendered = new WeakMap();

  async function saveCreate(root) {
    const panel = panelOf(root);
    if (!panel || panel.hidden || panel.getAttribute("aria-busy") === "true") return;
    createError(panel, "");
    if (!vetFields(panel)) return;
    const text = (textFieldOf(panel)?.value ?? "").trim();
    const data = fieldData(panel);
    const failMessage = panel.getAttribute("data-label-create-failed") ?? "Could not create it. Try again.";
    const save = {};
    saves.set(root, save);
    /** The first answer ends the wait; any later one is ignored (false). */
    const settle = () => {
      if (saves.get(root) !== save) return false;
      saves.delete(root);
      panel.removeAttribute("aria-busy");
      return true;
    };
    const fail = (message) => {
      if (settle()) createError(panel, message || failMessage);
    };
    const finish = (option) => {
      if (!settle()) return;
      if (!option || !(option.label ?? option.value)) {
        createError(panel, failMessage);
        return;
      }
      addCreated(root, option);
      closeCreate(root);
      resetFields(panel);
    };
    panel.setAttribute("aria-busy", "true");
    // The page handles it: done() or fail().
    if (!emit(root, "combobox:creating", { text, data, done: finish, fail }, true)) return;
    const action = panel.getAttribute("data-combobox-create-action");
    if (!action) {
      finish({ value: text, label: text, local: true });
      return;
    }
    try {
      const res = await uiNet.post(action, new URLSearchParams(data).toString(), { redirect: "error" });
      const doc = new DOMParser().parseFromString(await res.text(), "text/html");
      const made = doc.querySelector("[data-combobox-created]");
      if (res.ok && made) {
        finish({
          value: made.getAttribute("data-value") ?? "",
          label: made.getAttribute("data-label") ?? "",
          lead: made.querySelector(".combobox__option-lead") ?? undefined,
        });
        return;
      }
      // Anything else is the fields again, with their errors: same trust
      // as a swap (the server rendered it).
      if (doc.body.childElementCount) {
        if (!settle()) return;
        const fields = fieldsOf(panel);
        if (fields && !rendered.has(panel)) rendered.set(panel, Array.from(fields.childNodes));
        fields?.replaceChildren(...Array.from(doc.body.childNodes, (n) => document.importNode(n, true)));
        detach(panel, root);
        uiInit.scan(panel);
        (fields?.querySelector("[aria-invalid='true']") ?? textFieldOf(panel))?.focus();
        return;
      }
      fail();
    } catch {
      fail();
    }
  }

  document.addEventListener("click", (event) => {
    const openBtn = event.target.closest?.("[data-combobox-create-open]");
    if (openBtn) {
      const root = openBtn.closest(ROOT);
      if (root && !openBtn.disabled) openCreate(root, inputOf(root)?.value.trim() ?? "");
      return;
    }
    const panel = event.target.closest?.(".combobox__create");
    if (!panel) return;
    const root = rootOfPanel(panel);
    if (!root) return;
    if (event.target.closest("[data-combobox-create-save]")) saveCreate(root);
    else if (event.target.closest("[data-combobox-create-cancel]")) closeCreate(root);
  });

  // Enter in a field saves — not in a textarea, and not where a control
  // inside (a Select, a combobox) already took the key.
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || event.defaultPrevented || event.isComposing) return;
    const panel = event.target.closest?.(".combobox__create");
    if (!panel || !event.target.matches("input:not([type='checkbox']):not([type='radio']):not([type='hidden'])")) {
      return;
    }
    if (event.target.closest(ROOT)) return;
    event.preventDefault();
    const root = rootOfPanel(panel);
    if (root && !event.repeat) saveCreate(root);
  });

  /* ---------------------------------------------------- init and reset */
  // What each field was rendered with — what a form reset goes back to.
  const initial = new WeakMap();

  /** A tag field's list, as rendered in its text box, into tokens. */
  function seed(root) {
    const input = inputOf(root);
    const field = root.querySelector(".combobox__field");
    if (!input || !field) return;
    const seen = new Set(tokensOf(root).map((t) => fold(tokenLabel(t))));
    for (const part of split(input.value, separatorsOf(root), false)) {
      const tag = part.trim();
      if (!tag || seen.has(fold(tag))) continue;
      seen.add(fold(tag));
      field.insertBefore(makeToken(root, tag, tag, true), input);
    }
    input.value = "";
    markPicks(root);
  }

  function init(root) {
    const input = inputOf(root);
    if (!input || root.hasAttribute("data-select-ui") || initial.has(root)) {
      syncValidity(root, false);
      return;
    }
    if (creatable(root)) {
      // Without the script the text box posted for itself; from here the
      // hidden inputs carry the value.
      input.removeAttribute("name");
      input.removeAttribute("required");
      if (!input.disabled) {
        root.querySelectorAll(".combobox__field > [data-combobox-value], .combobox__field > [data-combobox-new]")
          .forEach((h) => (h.disabled = false));
      }
    }
    if (isTags(root)) seed(root);
    const value = valueOf(root)?.value ?? "";
    initial.set(root, {
      value,
      // What the box showed for that pick; text it held without one was a search.
      label: value ? input.value : "",
      twin: twinOf(root)?.value ?? "",
      tokens: tokensOf(root).map((t) => ({
        value: tokenValue(t),
        label: tokenLabel(t),
        created: isTags(root) || !!t.querySelector("[data-combobox-new]"),
        lead: t.querySelector(".combobox__token-lead")?.cloneNode(true) ?? null,
        tone: t.getAttribute("data-tone"),
      })),
    });
    remember(root);
    describe(root);
    syncValidity(root, false);
  }

  /**
   * After a form reset: the picks the page came with, and nothing else. The
   * browser resets the text box (to a search the page was rendered with, at
   * times), not a hidden input, and not the create form's fields.
   */
  function restore(root) {
    const was = initial.get(root);
    const input = inputOf(root);
    if (!was || !input) return;
    refusals.delete(root);
    cancelSearch(root);
    open(root, false);
    const panel = panelOf(root);
    if (panel) {
      saves.delete(root);
      closeCreate(root, { focus: false, drop: false });
      if (rendered.has(panel)) fieldsOf(panel)?.replaceChildren(...rendered.get(panel));
      resetFields(panel);
      createError(panel, "");
    }
    input.value = was.label;
    if (isMulti(root)) {
      const field = root.querySelector(".combobox__field");
      tokensOf(root).forEach((t) => t.remove());
      was.tokens.forEach((t) =>
        field?.insertBefore(makeToken(root, t.value, t.label, t.created, t.lead, t.tone), input)
      );
    } else putSingle(root, was.value, was.twin);
    root.querySelectorAll(REAL).forEach((o) => o.removeAttribute(TUCKED));
    showAll(root);
    markPicks(root);
    refresh(root);
    remember(root);
    describe(root);
    syncValidity(root, false);
    // An error on show that no longer holds goes (form.js re-checks on `change`).
    if (input.getAttribute("aria-invalid") === "true" && input.validity.valid) notify(input);
  }

  globalThis.uiReset("[data-combobox]:not([data-select-ui])", restore);

  uiInit(ROOT, init);
})();
