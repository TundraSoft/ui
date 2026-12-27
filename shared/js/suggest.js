/*
 * Suggestions at the caret: a trigger character typed in a text field
 * (`/` for blocks, `@` for people, `:` for emoji in the Editor) opens a
 * list beside the character, filtered by what follows it. One mechanism
 * for every trigger, and for a textarea as for a contenteditable surface.
 *
 * Markup:
 *   [data-suggest]                    the root
 *     [data-suggest-field]            a <textarea> / text <input>, or a
 *                                     contenteditable element, that types
 *     [data-suggest-list="<char>"]    one list per trigger, hidden; holds a
 *                                     [role=listbox] with ComboboxList
 *                                     options ([role=option][data-value],
 *                                     .combobox__option-label / -meta)
 *       data-suggest-min="2"          characters after the trigger before
 *                                     it opens (default 0)
 *       data-suggest-spaces           the query may hold single spaces (a
 *                                     full name), not just one word
 *       data-suggest-action="/route"  the server filters: `?q=<query>` is
 *                                     swapped into the listbox through
 *                                     rapid.swap (uiListbox.search); without
 *                                     the runtime the rendered options are
 *                                     filtered here
 *
 * A trigger counts at the start of a line or after whitespace, so "10:30",
 * "a@b.c" and "https://" open nothing. The list opens on typing only (a
 * trusted `input`, never mid IME composition); moving the caret out of
 * the token, leaving the field or Escape closes it, and after Escape that
 * token stays closed. ↑/↓ move the active option (aria-activedescendant
 * on the field), Enter or Tab picks it, a click picks too. The panel is
 * fixed and placed under the trigger character with uiFloat.place; an
 * outside press closes it through uiLayer.
 *
 * A pick fires `suggest:pick` on the field — cancelable, `detail:
 * { trigger, value, label, option, query, field, start, end, node }`:
 * `start`/`end` delimit the token (trigger + query) as offsets into the
 * textarea's value, or into the text node `node` of a contenteditable
 * field. Not cancelled, the token is replaced by the option's
 * `data-suggest-insert` (else its value) and a space. A consumer that
 * writes its own result reads the token through:
 *
 *   uiSuggest.range(detail)   the token as a Range (contenteditable)
 *   uiSuggest.replace(detail, text)
 *   uiSuggest.close()
 *
 * @event suggest:pick (can be cancelled) { trigger, value, label, option,
 *   query, field, start, end, node }: on the field, before the picked suggestion
 *   replaces what was typed
 */
(() => {
  const MAX = 40; // a "query" this long is prose, not a search
  const OPTION = '[role="option"]';

  /** The open list, or null. */
  let state = null;
  /** The token Escape closed: it stays closed until another one is typed. */
  let dismissed = null;
  let composing = false;

  const listboxOf = (panel) => panel?.querySelector('[role="listbox"]');
  const labelOf = (option) =>
    (option.querySelector(".combobox__option-label")?.textContent ?? option.textContent ?? "").trim();
  const pickable = (listbox) =>
    [...(listbox?.querySelectorAll(OPTION) ?? [])].filter((o) =>
      !o.hidden && o.getAttribute("aria-disabled") !== "true" && !o.matches(".combobox__empty")
    );
  const isText = (field) => field instanceof HTMLTextAreaElement || field instanceof HTMLInputElement;
  const editableField = (field) => isText(field) ? !field.disabled && !field.readOnly : field.isContentEditable;
  const server = (panel) => !!(panel.getAttribute("data-suggest-action") && globalThis.rapid?.swap);
  // The other shared helpers are in the bundle whenever this one is; they
  // are read when used, since a custom build may concatenate them after it.
  /** Make option `i` the active one, scrolled clear of the hints bar. */
  const activate = (listbox, options, i, field) =>
    globalThis.uiListbox.set(listbox, options, i, {
      owners: [field],
      scroller: listbox,
      inset: listbox.querySelector(".combobox__hints")?.offsetHeight ?? 0,
    });

  /* ---------------------------------------------------------- tokens */
  /** The text before the caret on its line, and where it starts. */
  function before(field) {
    if (isText(field)) {
      if (field.selectionStart !== field.selectionEnd) return null;
      const caret = field.selectionStart ?? 0;
      const line = field.value.lastIndexOf("\n", caret - 1) + 1;
      return { text: field.value.slice(line, caret), base: line, caret, node: null };
    }
    const sel = document.getSelection();
    if (!sel || !sel.rangeCount || !sel.isCollapsed) return null;
    const node = sel.anchorNode;
    if (!node || node.nodeType !== 3 || !field.contains(node)) return null;
    return { text: node.data.slice(0, sel.anchorOffset), base: 0, caret: sel.anchorOffset, node };
  }

  /** The trigger token the caret is in, for the root's lists — the nearest one wins. */
  function find(root, field) {
    const b = before(field);
    if (!b) return null;
    let best = null;
    for (const panel of root.querySelectorAll("[data-suggest-list]")) {
      if (panel.closest("[data-suggest]") !== root) continue;
      const trigger = panel.getAttribute("data-suggest-list");
      if (!trigger) continue;
      const at = b.text.lastIndexOf(trigger);
      if (at < 0 || (best && b.base + at <= best.start)) continue;
      if (at > 0 && !/\s/.test(b.text[at - 1])) continue;
      const query = b.text.slice(at + trigger.length);
      const spaces = panel.hasAttribute("data-suggest-spaces");
      if (query.length > MAX || (spaces ? /^\s|\s\s/.test(query) : /\s/.test(query))) continue;
      best = { panel, trigger, query, start: b.base + at, end: b.caret, node: b.node };
    }
    return best;
  }

  const same = (a, b) => !!a && !!b && a.field === b.field && a.node === b.node && a.start === b.start;

  /* ------------------------------------------------------- placement */
  // What a mirror of the textarea copies to lay its text out the same way.
  const COPY = [
    "direction",
    "font-style",
    "font-variant",
    "font-weight",
    "font-stretch",
    "font-size",
    "line-height",
    "font-family",
    "letter-spacing",
    "word-spacing",
    "text-indent",
    "text-transform",
    "text-align",
    "tab-size",
    "word-break",
    "padding-top",
    "padding-right",
    "padding-bottom",
    "padding-left",
  ];

  /**
   * The box of the character at `index` in a textarea: a hidden mirror
   * lays out the text before it the same way (CSSOM only), and a span
   * marks where it falls.
   */
  function textRect(field, index) {
    const cs = getComputedStyle(field);
    const mirror = document.createElement("div");
    mirror.setAttribute("aria-hidden", "true");
    for (const p of COPY) mirror.style.setProperty(p, cs.getPropertyValue(p));
    const pad = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
    for (
      const [k, v] of [
        ["position", "absolute"],
        ["visibility", "hidden"],
        ["top", "0"],
        ["left", "0"],
        ["box-sizing", "content-box"],
        ["border", "0"],
        ["width", `${Math.max(0, field.clientWidth - pad)}px`],
        ["white-space", field instanceof HTMLInputElement ? "pre" : "pre-wrap"],
        ["overflow-wrap", "break-word"],
      ]
    ) mirror.style.setProperty(k, v);
    mirror.textContent = field.value.slice(0, index);
    const mark = document.createElement("span");
    mark.textContent = field.value.slice(index, index + 1) || ".";
    mirror.append(mark);
    document.body.append(mirror);
    const r = field.getBoundingClientRect();
    const rect = new DOMRect(
      r.left + field.clientLeft + mark.offsetLeft - field.scrollLeft,
      r.top + field.clientTop + mark.offsetTop - field.scrollTop,
      mark.offsetWidth || 1,
      mark.offsetHeight,
    );
    mirror.remove();
    return rect;
  }

  /** The box of the trigger character: in a text node, or of the field when that node is gone. */
  function triggerRect(s) {
    if (isText(s.field)) return textRect(s.field, s.start);
    if (s.node?.isConnected) {
      const r = document.createRange();
      r.setStart(s.node, s.start);
      r.setEnd(s.node, Math.min(s.start + 1, s.node.length));
      const box = r.getClientRects()[0] ?? r.getBoundingClientRect();
      if (box && (box.width || box.height)) return box;
      return s.node.parentElement?.getBoundingClientRect() ?? s.field.getBoundingClientRect();
    }
    return s.field.getBoundingClientRect();
  }

  function place() {
    const s = state;
    if (!s) return;
    const anchor = { getBoundingClientRect: () => triggerRect(s) };
    globalThis.uiFloat.place(anchor, s.panel, { side: "bottom", align: "start", offset: 4 });
  }

  /* ------------------------------------------------------- filtering */
  /** The rendered options narrowed to the query, the hint bar's count kept true. */
  function filterLocal(listbox, query) {
    const q = query.trim().toLowerCase();
    let n = 0;
    for (const o of listbox.querySelectorAll(OPTION)) {
      if (o.matches(".combobox__empty")) {
        o.hidden = true;
        continue;
      }
      const meta = o.querySelector(".combobox__option-meta")?.textContent ?? "";
      const hay = `${labelOf(o)} ${meta} ${o.getAttribute("data-value") ?? ""}`.toLowerCase();
      o.hidden = !!q && !hay.includes(q);
      if (!o.hidden) n++;
    }
    const count = listbox.querySelector(".combobox__count");
    if (count) {
      const text = n === 1
        ? count.getAttribute("data-label-match-one") || "{n} match"
        : count.getAttribute("data-label-match-other") || "{n} matches";
      count.textContent = globalThis.uiFormat.fill(text, { n });
    }
  }

  /* ------------------------------------------------------ open/close */
  function show(s) {
    const listbox = listboxOf(s.panel);
    const options = pickable(listbox);
    if (!options.length) {
      close();
      return;
    }
    const opening = s.panel.hidden || s.panel.classList.contains("is-closing");
    if (opening) {
      globalThis.uiMotion.cancelExit(s.panel);
      s.panel.hidden = false;
      globalThis.uiLayer.open(s.panel, { close: () => close(), trigger: s.field });
    }
    place();
    const current = options.findIndex((o) => o.hasAttribute("data-active"));
    activate(listbox, options, Math.max(0, current), s.field);
    s.field.setAttribute("aria-controls", listbox.id);
  }

  function close() {
    const s = state;
    if (!s) return;
    state = null;
    const listbox = listboxOf(s.panel);
    globalThis.uiListbox.cancel(s.panel);
    if (listbox) globalThis.uiListbox.clear(listbox, [s.field]);
    s.field.removeAttribute("aria-controls");
    globalThis.uiLayer.closed(s.panel);
    removeEventListener("scroll", place, { capture: true });
    removeEventListener("resize", place);
    if (s.panel.hidden) return;
    globalThis.uiMotion.exit(s.panel, () => {
      s.panel.hidden = true;
      globalThis.uiFloat.clear(s.panel);
    });
  }

  /**
   * Re-read the token at the caret. `open: false` (the caret moved) only
   * follows or closes a list that is open; typing may open one.
   */
  function update(root, field, open) {
    const found = find(root, field);
    const s = found ? { ...found, root, field } : null;
    if (state && (!s || s.panel !== state.panel || !same(s, state))) close();
    // The token Escape closed is gone (deleted, or the caret left it): the next one may open.
    if (dismissed && !(s && same(s, dismissed) && s.trigger === dismissed.trigger)) dismissed = null;
    if (!s || (!state && !open) || dismissed) return;
    const min = Number(s.panel.getAttribute("data-suggest-min") || 0);
    if (s.query.length < min) {
      close();
      return;
    }
    if (state) Object.assign(state, s);
    else {
      state = s;
      addEventListener("scroll", place, { capture: true, passive: true });
      addEventListener("resize", place, { passive: true });
    }
    const listbox = listboxOf(s.panel);
    if (!listbox) return;
    if (server(s.panel)) {
      const asked = state;
      globalThis.uiListbox.search(s.panel, {
        action: s.panel.getAttribute("data-suggest-action"),
        target: `#${CSS.escape(listbox.id)}`,
        text: s.query,
      }, (ok) => {
        // Superseded, failed, or the list closed meanwhile: nothing to show.
        if (ok === false || state !== asked) return;
        for (const o of listbox.querySelectorAll(".combobox__empty")) o.hidden = true;
        show(state);
      });
      return;
    }
    filterLocal(listbox, s.query);
    show(s);
  }

  /* ------------------------------------------------------------ pick */
  function range(d) {
    if (!d?.node?.isConnected) return null;
    const r = document.createRange();
    r.setStart(d.node, Math.min(d.start, d.node.length));
    r.setEnd(d.node, Math.min(d.end, d.node.length));
    return r;
  }

  function replace(d, text) {
    const field = d.field;
    if (isText(field)) {
      field.focus();
      field.setRangeText(text, d.start, d.end, "end");
      field.dispatchEvent(new Event("input", { bubbles: true }));
      return;
    }
    const r = range(d);
    if (!r) return;
    field.focus();
    const sel = document.getSelection();
    sel.removeAllRanges();
    sel.addRange(r);
    document.execCommand("insertText", false, text);
  }

  function pick(option) {
    const s = state;
    if (!s || !option || option.getAttribute("aria-disabled") === "true") return;
    close();
    const detail = {
      trigger: s.trigger,
      value: option.getAttribute("data-value") ?? "",
      label: labelOf(option),
      option,
      query: s.query,
      field: s.field,
      start: s.start,
      end: s.end,
      node: s.node,
    };
    const go = s.field.dispatchEvent(new CustomEvent("suggest:pick", { bubbles: true, cancelable: true, detail }));
    if (go) replace(detail, `${option.getAttribute("data-suggest-insert") ?? detail.value} `);
  }

  /* ---------------------------------------------------------- events */
  const fieldOf = (target) => target?.closest?.("[data-suggest] [data-suggest-field]");

  document.addEventListener("compositionstart", () => {
    composing = true;
  });
  document.addEventListener("compositionend", (event) => {
    composing = false;
    const field = fieldOf(event.target);
    if (field && editableField(field)) update(field.closest("[data-suggest]"), field, true);
  });

  document.addEventListener("input", (event) => {
    const field = fieldOf(event.target);
    if (!field || !editableField(field)) return;
    // Mid-composition the text is not settled: an IME's own candidates are showing.
    if (event.isComposing || composing) return;
    // Only typing opens a list; a script's own edit (a toolbar command) may only close one.
    update(field.closest("[data-suggest]"), field, event.isTrusted);
  });

  document.addEventListener("selectionchange", () => {
    if (!state) return;
    const active = document.activeElement;
    if (active !== state.field && !state.field.contains(active)) return;
    update(state.root, state.field, false);
  });

  // Capture: before the field's own keys (an editor's Enter continues a
  // list, its Escape leaves full screen) and before uiLayer's Escape.
  document.addEventListener("keydown", (event) => {
    const s = state;
    if (!s || s.panel.hidden || (event.target !== s.field && !s.field.contains(event.target))) return;
    if (event.isComposing || event.keyCode === 229) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const listbox = listboxOf(s.panel);
    const options = pickable(listbox);
    const current = options.findIndex((o) => o.hasAttribute("data-active"));
    const key = event.key;
    if (key === "ArrowDown" || key === "ArrowUp") {
      event.preventDefault();
      event.stopPropagation();
      const next = globalThis.uiListbox.next(options, key === "ArrowDown" ? 1 : -1, current);
      if (next >= 0) activate(listbox, options, next, s.field);
    } else if ((key === "Enter" || (key === "Tab" && !event.shiftKey)) && current >= 0) {
      event.preventDefault();
      event.stopPropagation();
      pick(options[current]);
    } else if (key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      dismissed = { field: s.field, node: s.node, start: s.start, trigger: s.trigger };
      close();
    }
  }, true);

  document.addEventListener("focusout", (event) => {
    const s = state;
    if (!s || event.target !== s.field) return;
    if (event.relatedTarget && s.panel.contains(event.relatedTarget)) return;
    close();
  });

  // A press in the list keeps the caret where it is; the click then picks.
  document.addEventListener("mousedown", (event) => {
    if (event.target.closest?.("[data-suggest-list]")) event.preventDefault();
  });
  document.addEventListener("click", (event) => {
    const option = event.target.closest?.(`[data-suggest-list] ${OPTION}`);
    if (!option || !state || !state.panel.contains(option)) return;
    event.preventDefault();
    pick(option);
  });

  globalThis.uiSuggest = { range, replace, close };
})();
