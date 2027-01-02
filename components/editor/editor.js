/*
 * Editor — markdown (textarea + syntax toolbar + server-rendered Preview)
 * and html (contenteditable surface mirrored into the textarea).
 *
 * Markup hooks: `[data-editor]` root (`data-editor-mode`, `data-editor-preview`
 * = preview route, `data-editor-upload` = image upload route,
 * `data-editor-max`), `[data-editor-cmd]` tools, `[data-editor-level]`
 * block-style select, `[data-editor-view]` Write/Preview, `[data-editor-fullscreen]`,
 * `[data-editor-popover]` (the link / image / code-block form with
 * `[data-editor-field=url|text|lang]`), `[data-editor-table-tools]`
 * (`[data-editor-table=row-add|col-add|row-del|col-del]`),
 * `[data-editor-count]` and `[data-editor-message]` in the status bar.
 *
 * Markdown keeps its own undo history (setting `value` kills the native
 * one); html uses the browser's. Pasting into the html surface keeps the
 * formatting through a whitelist; Ctrl/Cmd+Shift+V pastes plain text. A
 * dropped or pasted image file is POSTed as multipart `file` to the upload
 * route (CSRF header from `<body data-*>`), which answers with the URL.
 *
 * In a table Tab moves to the next cell and Shift+Tab to the previous one,
 * in both modes; Tab in the last cell adds a row, Shift+Tab in the first
 * leaves the text, and so does Tab after Escape anywhere.
 *
 * The HTML view (`sourceView`) keeps the field's rules: `required` and the
 * limit are checked there, on the text its markup makes, as the count is.
 *
 * Events: `editor:upload` (`detail: { file, url }`) on the root after a
 * stored image was inserted.
 *
 * Tools of the page's own: `[data-editor-tool="<id>"]`, a button in the
 * toolbar or a <template> beside the `/` list, with the snippet it writes
 * in `data-editor-insert` (`{selection}` is the selected text) and, in
 * markdown, `data-editor-block="true|false"` for lines of its own. A press
 * fires `editor:tool` first. A picker writes its choice back with
 * `editor:insert`, sent to the root or anything in it: it goes where the
 * caret was last, also from a dialog that is still open.
 *
 * The Split view, the bubble toolbar, upload progress, autosave and other
 * people's cursors have their own section further down (see its header).
 *
 * Wording: everything this script says or inserts is read from the label
 * attributes on the root (Editor({ labels }) renders them); the English
 * beside each read is only for hand-written markup that left one out.
 * `{…}` in a label is a value filled in here.
 *
 * @event editor:upload { file, url }: on the root when an image is stored and
 *   in the text
 * @event editor:saved { value }: on the root when an autosave is stored, and
 *   when an edit was taken back to the text already stored
 * @event editor:save-error { status }: on the root when an autosave fails;
 *   `status` is 0 for no answer
 * @event editor:caret { start, end }: on the root as the caret or selection
 *   moves, for an app that sends it to others (`cursors`)
 * @event editor:tool (can be cancelled) { id, textarea, start, end }: on the
 *   root when a tool of the page's own is used, before its snippet is written;
 *   `start` and `end` are the selection, as in `editor:caret`
 * @listens editor:insert { text, block }: sent to the editor to
 *   write `text` at its last caret, as a tool's `insert` is
 */
(() => {
  const SEL = "[data-editor]";
  /** A label the template rendered on the root, else the English fallback. */
  const say = (root, name, fallback) => root?.getAttribute?.(name) || fallback;
  /** `{key}` placeholders of a label replaced by their values. */
  const { fill } = globalThis.uiFormat;
  const isHtml = (root) => root.getAttribute("data-editor-mode") === "html";
  const sourceOf = (root) => root.querySelector("textarea.editor__source");
  const surfaceOf = (root) => root.querySelector("[data-editor-surface]");
  const rootOf = (el) => el?.closest?.(SEL);
  /** The element an event happened on, if it lies in `selector`. */
  const hit = (ev, selector) => ev.target instanceof Element ? ev.target.closest(selector) : null;
  // Shared scripts load before every component script (scripts/build-js.ts),
  // so these helpers are always there.
  const { uiDialog, uiMotion, uiLayer, uiFloat, uiLive, uiSuggest, uiNet, uiKeys, uiReset, uiScroll } = globalThis;
  /** Hide with the exit animation. */
  const hide = (el) =>
    uiMotion.exit(el, () => {
      el.hidden = true;
    });
  /** Custom properties in px, rounded (CSSOM: no inline style attribute). */
  const setPx = (el, values) => {
    for (const [name, v] of Object.entries(values)) el?.style.setProperty(name, `${Math.round(v)}px`);
  };
  const editable = (root) => {
    const ta = sourceOf(root);
    return !!ta && !ta.disabled;
  };
  /** The text the person edits: the surface in html mode, the textarea in markdown. */
  const textOf = (root) => isHtml(root) ? surfaceOf(root) : sourceOf(root);
  /** Which view button reads as pressed. */
  const pressView = (root, view) => {
    root.querySelectorAll("[data-editor-view]").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.getAttribute("data-editor-view") === view));
    });
  };
  const DIALOG_CMDS = new Set(["codeblock", "image", "link"]);

  /* -------------------------------------------------------- markdown */
  const WRAP = { bold: "**", italic: "_", strike: "~~", code: "`" };
  const PREFIX = { heading: "## ", quote: "> ", ul: "- ", ol: "1. ", task: "- [ ] " };
  const STRIP_LINE = /^(\s*)(#{1,6} |> |[-*+] \[[ xX]\] |[-*+] |\d+\. )+/;
  const LIST_LINE = /^(\s*)([-*+]|\d+\.)( \[[ xX]\])? (.*)$/;

  function replace(ta, start, end, text, selStart, selEnd) {
    const before = ta.value.slice(0, start);
    const after = ta.value.slice(end);
    ta.value = before + text + after;
    ta.setSelectionRange(start + selStart, start + selEnd);
    ta.focus();
    ta.dispatchEvent(new Event("input", { bubbles: true }));
  }

  function lineRange(ta) {
    const v = ta.value;
    const ls = v.lastIndexOf("\n", ta.selectionStart - 1) + 1;
    let le = v.indexOf("\n", ta.selectionEnd);
    if (le === -1) le = v.length;
    return [ls, le];
  }

  function wrapWith(ta, m) {
    const s = ta.selectionStart;
    const e = ta.selectionEnd;
    const v = ta.value;
    const inner = v.slice(s, e);
    if (v.slice(s - m.length, s) === m && v.slice(e, e + m.length) === m) {
      replace(ta, s - m.length, e + m.length, inner, 0, inner.length);
    } else if (inner.startsWith(m) && inner.endsWith(m) && inner.length >= 2 * m.length) {
      const bare = inner.slice(m.length, -m.length);
      replace(ta, s, e, bare, 0, bare.length);
    } else {
      replace(ta, s, e, m + inner + m, m.length, m.length + inner.length);
    }
  }

  function prefixLines(ta, cmd, prefix) {
    const [ls, le] = lineRange(ta);
    const lines = ta.value.slice(ls, le).split("\n");
    const has = lines.every((l) => l === "" || (cmd === "ol" ? /^\d+\. /.test(l) : l.startsWith(prefix)));
    const out = lines.map((l, n) => {
      if (l === "" && lines.length > 1) return l;
      const bare = l.replace(STRIP_LINE, "$1");
      if (has) return bare;
      return (cmd === "ol" ? `${n + 1}. ` : prefix) + bare;
    }).join("\n");
    replace(ta, ls, le, out, 0, out.length);
  }

  function setLevel(ta, level) {
    const [ls, le] = lineRange(ta);
    const lines = ta.value.slice(ls, le).split("\n");
    const prefix = level === "p" ? "" : "#".repeat(Number(level.slice(1))) + " ";
    const out = lines.map((l) => prefix + l.replace(/^#{1,6} /, "")).join("\n");
    replace(ta, ls, le, out, 0, out.length);
  }

  function insertBlock(ta, text, selStart, selEnd) {
    const v = ta.value;
    const s = ta.selectionStart;
    const e = ta.selectionEnd;
    let pre = "";
    if (s > 0) pre = v[s - 1] !== "\n" ? "\n\n" : v.slice(0, s).endsWith("\n\n") ? "" : "\n";
    const post = e < v.length && v[e] !== "\n" ? "\n\n" : "";
    replace(ta, s, e, pre + text + post, pre.length + selStart, pre.length + selEnd);
  }

  /** Run a change as one undo step; the typing after it starts a new one. A step inside a step is part of it. */
  let stepping = false;
  function step(root, ta, fn) {
    if (stepping) return fn();
    record(root, ta, true);
    stepping = true;
    try {
      fn();
    } finally {
      stepping = false;
    }
    history(root).at = 0;
  }

  /** A toolbar command or shortcut in markdown mode. */
  function runMarkdown(root, cmd) {
    const ta = sourceOf(root);
    if (!ta) return;
    if (cmd === "undo" || cmd === "redo") travel(root, ta, cmd === "undo");
    else step(root, ta, () => command(root, ta, cmd));
    reflect(root);
  }

  function command(root, ta, cmd) {
    if (WRAP[cmd]) {
      wrapWith(ta, WRAP[cmd]);
    } else if (PREFIX[cmd]) {
      prefixLines(ta, cmd, PREFIX[cmd]);
    } else if (cmd === "hr") {
      insertBlock(ta, "---", 3, 3);
    } else if (cmd === "table") {
      const column = say(root, "data-label-table-column", "Column");
      const cell = say(root, "data-label-table-cell", "Cell");
      const t = `| ${column} | ${column} |\n| --- | --- |\n| ${cell} | ${cell} |`;
      // The first heading is selected, ready to be typed over.
      insertBlock(ta, t, 2, 2 + column.length);
    } else if (cmd === "clear") {
      const [ls, le] = lineRange(ta);
      const out = ta.value.slice(ls, le).split("\n")
        .map((l) => l.replace(STRIP_LINE, "$1").replace(/(\*\*|__|~~|`|\*|_)(.+?)\1/g, "$2"))
        .join("\n");
      replace(ta, ls, le, out, 0, out.length);
    }
  }

  /* --------------------------------------------------------- history */
  const history = (root) => root._edHistory || (root._edHistory = { undo: [], redo: [], at: 0 });
  const snap = (ta) => ({ v: ta.value, s: ta.selectionStart, e: ta.selectionEnd });

  /** Remember the textarea's state before a change; typing bursts coalesce. */
  function record(root, ta, force) {
    const h = history(root);
    const now = Date.now();
    const top = h.undo[h.undo.length - 1];
    // Nothing changed, or still the same burst of typing: only the clock moves.
    const skip = (top && top.v === ta.value) || (!force && h.undo.length && now - h.at < 700);
    h.at = now;
    if (skip) return;
    h.undo.push(snap(ta));
    if (h.undo.length > 200) h.undo.shift();
    h.redo.length = 0;
  }

  function travel(root, ta, back) {
    const h = history(root);
    const from = back ? h.undo : h.redo;
    const to = back ? h.redo : h.undo;
    let s = from.pop();
    while (s && s.v === ta.value) s = from.pop();
    if (!s) return;
    to.push(snap(ta));
    replace(ta, 0, ta.value.length, s.v, s.s, s.e);
    h.at = 0;
  }

  /* -------------------------------------------------------- keyboard */
  /** The line under a Markdown table's headings: what makes lines with pipes a table. */
  const TABLE_RULE = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;

  /**
   * The Markdown table around the caret, or null: `cells` is where each
   * cell's text starts, `at` the one the caret is in (-1 before the first),
   * `end` the table's end and `columns` its width.
   */
  function tableAt(v, caret) {
    let start = 0;
    const lines = v.split("\n").map((text) => {
      const line = { text, start };
      start += text.length + 1;
      return line;
    });
    const row = (i) => !!lines[i]?.text.includes("|");
    const here = lines.findIndex((line) => caret <= line.start + line.text.length);
    if (!row(here)) return null;
    let first = here;
    let last = here;
    while (row(first - 1)) first--;
    while (row(last + 1)) last++;
    const block = lines.slice(first, last + 1);
    if (!block.some((line) => TABLE_RULE.test(line.text))) return null;
    const cells = [];
    let at = -1;
    let columns = 0;
    for (const line of block) {
      if (TABLE_RULE.test(line.text)) continue;
      // A cell opens after a pipe (or at the line's start without one); the pipe that ends the line opens none.
      const opens = line.text.trimStart().startsWith("|") ? [] : [-1];
      for (let i = 0; i < line.text.length; i++) if (line.text[i] === "|" && line.text[i - 1] !== "\\") opens.push(i);
      if (!line.text.slice(opens[opens.length - 1] + 1).trim()) opens.pop();
      columns ||= opens.length;
      for (const open of opens) {
        if (caret > line.start + open) at = cells.length;
        cells.push(line.start + open + (open >= 0 && line.text[open + 1] === " " ? 2 : 1));
      }
    }
    const end = lines[last].start + lines[last].text.length;
    return { cells, at, columns: columns || 1, end };
  }

  /** Tab in a Markdown table; false when there is no cell that way (the key leaves the text). */
  function tableTab(root, ta, table, back) {
    const next = table.at + (back ? -1 : 1);
    if (next < 0) return false;
    if (next < table.cells.length) ta.setSelectionRange(table.cells[next], table.cells[next]);
    else {
      const row = `\n|${"  |".repeat(table.columns)}`;
      step(root, ta, () => replace(ta, table.end, table.end, row, 3, 3));
    }
    return true;
  }

  /**
   * Enter continues a list item, Tab indents one (or moves between table
   * cells). Neither holds the keyboard: Shift+Tab with nothing left to
   * outdent, or no cell before, leaves the field, and so does Tab after
   * Escape.
   */
  function markdownKey(root, ta, ev) {
    const v = ta.value;
    const s = ta.selectionStart;
    if (ev.key === "Enter" && !ev.shiftKey && s === ta.selectionEnd) {
      const ls = v.lastIndexOf("\n", s - 1) + 1;
      const line = v.slice(ls, s);
      const m = LIST_LINE.exec(line);
      if (!m) return;
      ev.preventDefault();
      step(root, ta, () => {
        if (!m[4].trim()) {
          replace(ta, ls, s, m[1], m[1].length, m[1].length);
          return;
        }
        const marker = /^\d+\.$/.test(m[2]) ? `${Number(m[2]) + 1}.` : m[2];
        const next = `\n${m[1]}${marker}${m[3] ? " [ ]" : ""} `;
        replace(ta, s, s, next, next.length, next.length);
      });
      return;
    }
    if (ev.key !== "Tab" || root._edTabLeaves) return;
    const [ls, le] = lineRange(ta);
    const line = v.slice(ls, le);
    const table = s === ta.selectionEnd && tableAt(v, s);
    if (table) {
      if (tableTab(root, ta, table, ev.shiftKey)) ev.preventDefault();
      return;
    }
    const lines = line.split("\n");
    if (!lines.some((l) => LIST_LINE.test(l))) return;
    if (ev.shiftKey && !lines.some((l) => l.startsWith(" "))) return;
    ev.preventDefault();
    step(root, ta, () => {
      const out = lines.map((l) => ev.shiftKey ? l.replace(/^ {1,2}/, "") : "  " + l).join("\n");
      replace(ta, ls, le, out, 0, out.length);
    });
  }

  /* --------------------------------------------------------- preview */
  function preview(root, on) {
    const panel = root.querySelector("[data-editor-preview-panel]");
    const ta = sourceOf(root);
    if (splitOn(root)) leaveSplit(root);
    pressView(root, on ? "preview" : "write");
    if (!on) {
      root.removeAttribute("data-editor-view");
      if (panel) panel.hidden = true;
      ta?.focus();
      return;
    }
    root.setAttribute("data-editor-view", "preview");
    if (!panel) return;
    panel.hidden = false;
    const action = root.getAttribute("data-editor-preview");
    if (action && globalThis.rapid?.swap) {
      panel.setAttribute("aria-busy", "true");
      globalThis.rapid.swap(action, panel, {
        method: "post",
        body: new URLSearchParams({ text: ta?.value ?? "" }).toString(),
      }).finally(() => panel.removeAttribute("aria-busy"));
    } else rawPreview(root, panel, ta);
  }

  /** No server preview: say so, and show the source as written. */
  function rawPreview(root, panel, ta) {
    panel.replaceChildren();
    const note = document.createElement("p");
    note.className = "editor__preview-note";
    note.textContent = say(
      root,
      "data-label-preview-missing",
      "No preview route on this page — showing the Markdown source.",
    );
    const pre = document.createElement("pre");
    pre.className = "editor__preview-raw";
    pre.textContent = ta?.value ?? "";
    panel.append(note, pre);
  }

  /* ---------------------------------------------------- html source */
  /** Put markup into the editing surface and mirror it into the textarea. */
  function load(root, markup) {
    const surface = surfaceOf(root);
    if (!surface) return;
    fillSurface(root, surface, markup);
    sync(root);
    count(root);
  }

  /** Markup into the surface, its checkboxes and mention chips made editable units. */
  function fillSurface(root, surface, markup) {
    surface.innerHTML = markup;
    surface.querySelectorAll('input[type="checkbox"]').forEach((box) => markBox(box, root));
    markMentions(surface);
  }

  const inSource = (root) => root.getAttribute("data-editor-view") === "source";

  /** The Visual / HTML buttons, and the tools that only make sense on the surface. */
  function showSource(root, on) {
    if (on) root.setAttribute("data-editor-view", "source");
    else root.removeAttribute("data-editor-view");
    pressView(root, on ? "source" : "visual");
    root.querySelectorAll(".editor__toolbar :is([data-editor-cmd], [data-editor-tool], [data-editor-level])").forEach(
      (tool) => {
        // Remember what was already disabled, so leaving the view only frees the rest.
        if (on) {
          if (tool.disabled) tool.setAttribute("data-editor-was-disabled", "");
          tool.disabled = true;
        } else {
          tool.disabled = tool.hasAttribute("data-editor-was-disabled");
          tool.removeAttribute("data-editor-was-disabled");
        }
        if (tool.matches(".select__native")) tool.dispatchEvent(new CustomEvent("select:refresh", { bubbles: true }));
      },
    );
    const bar = root.querySelector(".editor__toolbar");
    if (bar) rove(bar);
  }

  /* --- the main toolbar is one tab stop (APG toolbar) */
  // Tab reaches the toolbar once, on the tool used last (else the first);
  // ArrowLeft / ArrowRight move between the tools (mirrored in RTL), Home
  // and End go to the ends, disabled tools are skipped. A Select's button
  // in the bar keeps its own ArrowUp / ArrowDown.
  const barItems = (bar) =>
    [...bar.querySelectorAll("button")].filter((el) =>
      !el.disabled && !el.closest("template, [hidden], .combobox__list") && el.getClientRects().length > 0
    );
  function rove(bar, current) {
    const items = barItems(bar);
    if (!items.length) return;
    const pick = current && items.includes(current)
      ? current
      : items.find((el) => el.getAttribute("tabindex") === "0") ?? items[0];
    for (const el of bar.querySelectorAll("button")) {
      if (!el.closest("template, .combobox__list")) el.setAttribute("tabindex", el === pick ? "0" : "-1");
    }
  }
  document.addEventListener("focusin", (ev) => {
    const el = ev.target instanceof Element ? ev.target : null;
    const bar = el?.closest(".editor__toolbar");
    if (bar && el.matches("button") && !el.closest(".combobox__list")) rove(bar, el);
  });
  document.addEventListener("keydown", (ev) => {
    const el = ev.target instanceof Element ? ev.target : null;
    const bar = el?.closest(".editor__toolbar");
    if (!bar || !el.matches("button") || el.closest(".combobox__list")) return;
    if (el.getAttribute("aria-expanded") === "true") return; // an open Select keeps its keys
    const next = uiKeys.move(ev, barItems(bar), { within: bar });
    if (!next) return;
    ev.preventDefault();
    next.focus();
  });

  /**
   * HTML → Visual. Hand-written source never becomes live markup as typed:
   * the server cleans it (data-editor-sanitize), or the editor's own
   * whitelist does. A failed request leaves the editor in the HTML view.
   */
  async function leaveSource(root) {
    const ta = sourceOf(root);
    if (!ta) return;
    const raw = ta.value;
    const action = root.getAttribute("data-editor-sanitize");
    let markup;
    if (action) {
      root.setAttribute("aria-busy", "true");
      message(root, say(root, "data-label-sanitizing", "Checking the HTML…"));
      try {
        const res = await post(action, { html: raw });
        if (!res.ok) throw new Error(String(res.status));
        markup = await res.text();
      } catch {
        root.removeAttribute("aria-busy");
        message(
          root,
          say(root, "data-label-sanitize-failed", "The HTML could not be checked. Still showing the source."),
        );
        ta.focus();
        return;
      }
      root.removeAttribute("aria-busy");
      message(root, "");
      // Edited again while the server was answering: that text has not been checked.
      if (ta.value !== raw || !inSource(root)) return;
    } else {
      markup = sanitise(raw, root);
    }
    showSource(root, false);
    load(root, markup);
    surfaceOf(root)?.focus();
  }

  function sourceView(root, on) {
    if (on === inSource(root) || root.getAttribute("aria-busy") === "true") return;
    if (!on) {
      leaveSource(root);
      return;
    }
    sync(root); // the textarea is current before it is shown
    showSource(root, true);
    count(root);
    const ta = sourceOf(root);
    ta?.focus();
    // An error the surface showed moves to the textarea (form.js).
    if (ta?.dataset.validated === "invalid") ta.dispatchEvent(new Event("validate:check", { bubbles: true }));
  }

  /* ------------------------------------------------------------ html */
  /**
   * Chrome's execCommand writes inline styles (text-align on justify, font
   * styles around pasted HTML) whatever `styleWithCSS` says. The mirrored
   * HTML must stay showable under a strict CSP, so alignment becomes the
   * `align` attribute and every other inline style goes.
   */
  function clean(surface) {
    surface.querySelectorAll("[style]").forEach((el) => {
      const a = el.style.textAlign;
      if (/^(left|center|right|justify)$/.test(a)) el.setAttribute("align", a);
      el.removeAttribute("style");
    });
    surface.querySelectorAll("span, font").forEach((s) => {
      if (!s.attributes.length || s.tagName === "FONT") s.replaceWith(...s.childNodes);
    });
  }

  const BLOCKS = "ul, ol, table, pre, blockquote, hr";

  /**
   * Chrome leaves a list, a table or a code block inside the paragraph it
   * was made from. A parser closes the paragraph there and leaves an empty
   * one on each side, so in the text that submits the paragraph gives way:
   * its blocks stand on their own, and text beside them keeps a paragraph.
   * On the copy only: moving nodes of the surface would lose the caret and
   * the browser's undo.
   */
  function lift(copy) {
    copy.querySelectorAll("p").forEach((p) => {
      if (![...p.children].some((el) => el.matches(BLOCKS))) return;
      let run = null;
      for (const node of [...p.childNodes]) {
        if (node.matches?.(BLOCKS)) {
          p.before(node);
          run = null;
        } else if (run || node.textContent.trim() || node.matches?.("img, input")) {
          if (!run) p.before(run = p.cloneNode(false));
          run.append(node);
        }
      }
      p.remove();
    });
  }

  /** An image that came in loses its fade (and an empty class attribute). */
  const arrived = (el) => {
    el.classList.remove("is-arriving");
    if (!el.classList.length) el.removeAttribute("class");
  };

  /** Empty paragraphs and line breaks are no text. */
  const blank = (el) => !el.textContent.trim() && !el.querySelector("img, table, hr, input, video, iframe");

  function sync(root) {
    const ta = sourceOf(root);
    const surface = surfaceOf(root);
    // In the HTML view the textarea is what the person is editing: nothing overwrites it.
    if (ta && surface && !inSource(root)) {
      clean(surface);
      // Task-list checkboxes carry contenteditable="false" while editing; the submitted HTML does not need it.
      const copy = surface.cloneNode(true);
      // An upload's placeholder is never part of the text; an image that just arrived loses its fade.
      copy.querySelectorAll(".editor__upload").forEach((el) => el.remove());
      copy.querySelectorAll(".is-arriving").forEach(arrived);
      copy.querySelectorAll("[contenteditable]").forEach((el) => el.removeAttribute("contenteditable"));
      lift(copy);
      // A required editor that holds no text is empty, as its textarea must say.
      ta.value = blank(copy) ? "" : copy.innerHTML;
      ta.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }

  const blockOf = () => String(document.queryCommandValue("formatBlock") || "").toLowerCase().replace(/[<>]/g, "");
  /** Tools that are one execCommand each; the first eight also show its state. */
  const EXEC = {
    bold: "bold",
    italic: "italic",
    underline: "underline",
    strike: "strikeThrough",
    ol: "insertOrderedList",
    alignLeft: "justifyLeft",
    alignCenter: "justifyCenter",
    alignRight: "justifyRight",
    ul: "insertUnorderedList",
    indent: "indent",
    outdent: "outdent",
    undo: "undo",
    redo: "redo",
    hr: "insertHorizontalRule",
  };
  const STATEFUL = Object.keys(EXEC).slice(0, 8);
  const BLOCK = { heading: "h2", quote: "blockquote", code: "pre" };

  function selectionNode() {
    const sel = document.getSelection();
    const n = sel && sel.rangeCount ? sel.getRangeAt(0).commonAncestorContainer : null;
    return n && n.nodeType === 3 ? n.parentElement : n;
  }

  function within(root, selector) {
    const n = selectionNode();
    const el = n?.closest?.(selector);
    return el && surfaceOf(root)?.contains(el) ? el : null;
  }

  function insertHtml(html) {
    document.execCommand("insertHTML", false, html);
  }

  const ALLOWED = {
    p: ["align"],
    div: ["align"],
    br: [],
    strong: [],
    b: [],
    em: [],
    i: [],
    u: [],
    s: [],
    strike: [],
    a: ["href", "class", "data-mention-id"],
    ul: ["class"],
    ol: [],
    li: ["align"],
    h1: ["align"],
    h2: ["align"],
    h3: ["align"],
    blockquote: [],
    pre: [],
    code: ["class"],
    table: [],
    thead: [],
    tbody: [],
    tr: [],
    th: ["colspan", "rowspan", "align"],
    td: ["colspan", "rowspan", "align"],
    img: ["src", "alt"],
    hr: [],
    input: ["type", "checked"],
  };
  /** What a mention chip's id may be: a short identifier, nothing a URL or a script could hide in. */
  const MENTION_ID = /^[\w.:@+-]{1,128}$/;
  const DROP = new Set(["script", "style", "iframe", "object", "embed", "template", "noscript", "svg", "math"]);
  const safeUrl = (u) => /^(https?:|mailto:|tel:|\/|\.\/|\.\.\/|#)/i.test(u.trim()) && !/^\s*javascript:/i.test(u);
  /** What an allowed attribute's value must be; one not listed here may hold anything. */
  const VALUES = {
    href: safeUrl,
    src: safeUrl,
    type: (v) => v === "checkbox",
    align: (v) => /^(left|center|right|justify)$/i.test(v),
    class: (v) => /^(task-list|language-[\w-]+|mention)$/.test(v),
    "data-mention-id": (v) => MENTION_ID.test(v),
  };

  /** Keep only the markup the toolbar itself could have produced. */
  function sanitise(html, root) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    const walk = (node) => {
      for (const child of [...node.childNodes]) {
        if (child.nodeType === 8) {
          child.remove();
          continue;
        }
        if (child.nodeType !== 1) continue;
        const tag = child.tagName.toLowerCase();
        if (DROP.has(tag)) {
          child.remove();
          continue;
        }
        // Own keys only: `in` would let `constructor`, `toString`… through as allowed tags.
        if (!Object.hasOwn(ALLOWED, tag) || (tag === "input" && child.getAttribute("type") !== "checkbox")) {
          walk(child);
          child.replaceWith(...child.childNodes);
          continue;
        }
        for (const a of [...child.attributes]) {
          const keep = ALLOWED[tag].includes(a.name) && (VALUES[a.name]?.(a.value) ?? true);
          if (!keep) child.removeAttribute(a.name);
        }
        if (tag === "input") markBox(child, root);
        walk(child);
        // A mention chip (no href of its own) stays a chip.
        if (tag === "a" && child.hasAttribute("data-mention-id")) child.setAttribute("contenteditable", "false");
        // A link whose target was refused, or an image without a source, is not worth keeping.
        if (
          (tag === "a" && !child.hasAttribute("href") && !child.hasAttribute("data-mention-id")) ||
          (tag === "img" && !child.hasAttribute("src"))
        ) {
          child.replaceWith(...child.childNodes);
        }
      }
    };
    walk(doc.body);
    return doc.body.innerHTML;
  }

  /* --- tables */
  function tableHtml(rows, cols) {
    const cell = (t) => `<${t}><br></${t}>`;
    const row = (t) => `<tr>${Array.from({ length: cols }, () => cell(t)).join("")}</tr>`;
    const body = Array.from({ length: rows - 1 }, () => row("td")).join("");
    return `<table><thead>${row("th")}</thead><tbody>${body}</tbody></table><p><br></p>`;
  }

  function tableOp(root, op) {
    const cell = within(root, "td, th");
    if (!cell) return;
    const row = cell.parentElement;
    const table = cell.closest("table");
    const index = [...row.children].indexOf(cell);
    if (op === "row-add") {
      const copy = document.createElement("tr");
      copy.innerHTML = "<td><br></td>".repeat(row.children.length);
      if (row.parentElement.tagName === "THEAD") {
        const tbody = table.tBodies[0] ?? table.appendChild(document.createElement("tbody"));
        tbody.insertBefore(copy, tbody.firstChild);
      } else row.after(copy);
    } else if (op === "col-add") {
      for (const r of table.rows) {
        const c = document.createElement(r.parentElement.tagName === "THEAD" ? "th" : "td");
        c.innerHTML = "<br>";
        r.insertBefore(c, r.children[index + 1] ?? null);
      }
    } else if (op === "row-del") {
      if (table.rows.length <= 1) table.remove();
      else row.remove();
    } else if (op === "col-del") {
      if (row.children.length <= 1) table.remove();
      else for (const r of table.rows) r.children[index]?.remove();
    }
    sync(root);
    reflect(root);
  }

  /** The table cell the caret is in, on the surface. */
  function caretCell(root) {
    const node = document.getSelection()?.focusNode;
    const cell = (node?.nodeType === 3 ? node.parentElement : node)?.closest?.("td, th");
    return cell && surfaceOf(root)?.contains(cell) ? cell : null;
  }

  /** The caret at the end of a cell's text. */
  function caretIn(cell) {
    const range = document.createRange();
    range.selectNodeContents(cell);
    range.collapse(!cell.textContent.trim());
    const sel = document.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    cell.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  /** Tab in a table of the surface: the next cell, the previous, or a new row. */
  function cellTab(root, ev) {
    const cell = !root._edTabLeaves && caretCell(root);
    if (!cell) return;
    const cells = () => [...cell.closest("table").rows].flatMap((row) => [...row.cells]);
    const next = cells().indexOf(cell) + (ev.shiftKey ? -1 : 1);
    if (next < 0) return; // before the first cell: the key leaves the text
    ev.preventDefault();
    if (!cells()[next]) {
      caretIn(cell); // tableOp works from the selection
      tableOp(root, "row-add");
    }
    caretIn(cells()[next]);
  }

  /** Is Tab the table's where the caret is? */
  function inTable(root, target) {
    if (target.matches("[data-editor-surface]")) return !!caretCell(root);
    return target.matches(".editor__source") && !isHtml(root) && !!tableAt(target.value, target.selectionStart);
  }

  /* --- task lists */
  /** A task-list checkbox: clickable inside the editable surface, and named for assistive tech. */
  function markBox(box, root) {
    box.setAttribute("contenteditable", "false");
    if (!box.hasAttribute("aria-label")) box.setAttribute("aria-label", say(root, "data-label-task-done", "Done"));
  }

  function taskList(root) {
    const list = within(root, "ul");
    if (list && list.classList.contains("task-list")) {
      list.classList.remove("task-list");
      list.querySelectorAll('input[type="checkbox"]').forEach((i) => i.remove());
      return;
    }
    if (!list) {
      document.execCommand("insertUnorderedList");
    }
    const ul = within(root, "ul");
    if (!ul) return;
    ul.classList.add("task-list");
    for (const li of ul.children) {
      if (li.querySelector(':scope > input[type="checkbox"]')) continue;
      const box = document.createElement("input");
      box.type = "checkbox";
      markBox(box, root);
      li.prepend(box);
    }
  }

  function codeBlock(root, lang) {
    const pre = within(root, "pre");
    if (pre) {
      document.execCommand("formatBlock", false, "<p>");
      return;
    }
    const sel = document.getSelection();
    const text = sel ? sel.toString() : "";
    const cls = lang && lang !== "plain" ? ` class="language-${lang}"` : "";
    const esc = text.replace(/&/g, "&amp;").replace(/</g, "&lt;");
    insertHtml(`<pre><code${cls}>${esc || "<br>"}</code></pre><p><br></p>`);
  }

  /* --- tools of the page's own */
  const SLOT = "{selection}";
  /** Holds the caret's place in markup on its way in; taken out again once it is there. */
  const MARK = "\u2060";
  /** Markup that flows in a paragraph, or is one; anything else is a block of its own. */
  const FLOWS = "a, b, br, code, em, i, img, input, kbd, mark, p, s, small, span, strong, sub, sup, u";

  /** The selection in the surface: the live one, else the last it had before focus left; at the end without either. */
  function rangeOf(root) {
    const surface = surfaceOf(root);
    if (within(root, "*")) return document.getSelection().getRangeAt(0).cloneRange();
    const last = root._edRange;
    if (last && surface.contains(last.startContainer) && surface.contains(last.endContainer)) return last.cloneRange();
    const range = document.createRange();
    range.selectNodeContents(surface.lastElementChild?.matches("p") ? surface.lastElementChild : surface);
    range.collapse(false);
    return range;
  }

  /** The selection as text offsets, in either mode. */
  function offsets(root) {
    const ta = sourceOf(root);
    if (!isHtml(root) || inSource(root)) return [ta.selectionStart, ta.selectionEnd];
    const surface = surfaceOf(root);
    const range = rangeOf(root);
    const start = textOffset(surface, range.startContainer, range.startOffset);
    return [start, range.collapsed ? start : textOffset(surface, range.endContainer, range.endOffset)];
  }

  function insertText(root, text, block) {
    const ta = sourceOf(root);
    const s = ta.selectionStart;
    const e = ta.selectionEnd;
    const picked = ta.value.slice(s, e);
    const out = text.split(SLOT).join(picked);
    const at = text.indexOf(SLOT);
    const sel = at < 0 ? [out.length, out.length] : [at, at + picked.length];
    step(root, ta, () => {
      if (block ?? text.includes("\n")) insertBlock(ta, out, ...sel);
      else replace(ta, s, e, out, ...sel);
    });
  }

  /** Take the placeholders out again. The caret goes to the first inside the snippet, else behind it. */
  function unmark(surface, block) {
    const marks = textNodes(surface).filter((node) => node.data.includes(MARK));
    const at = block && marks.length > 2 ? 1 : marks.length - 1;
    const sel = document.getSelection();
    marks.forEach((node, i) => {
      const offset = node.data.indexOf(MARK);
      const box = node.parentElement;
      node.deleteData(offset, 1);
      if (i === at) sel.collapse(node, offset);
      if (box.textContent || box.querySelector("img, input")) return;
      // Nothing beside the block: its own paragraph goes, unless the text ends here.
      if (block && box.matches("p") && (i === 0 || (i !== at && box.nextElementSibling))) box.remove();
      else {
        box.replaceChildren(document.createElement("br"));
        if (i === at) sel.collapse(box, 0);
      }
    });
  }

  function insertMarkup(root, markup) {
    const surface = surfaceOf(root);
    const range = rangeOf(root);
    const held = document.createElement("div");
    held.append(range.cloneContents());
    const [first, ...rest] = markup.split(SLOT);
    let out = first + (rest.length ? held.innerHTML + MARK + rest.join(held.innerHTML) : "");
    // The browser merges the first and the last block of what comes in with
    // the text around it, and a block of the page's own would lose its
    // element there: a paragraph on each side takes the merging.
    const parts = [...new DOMParser().parseFromString(out, "text/html").body.children];
    const block = parts.some((el) => !el.matches(FLOWS));
    if (block) out = `<p>${MARK}</p>${out}<p>${MARK}</p>`;

    surface.focus({ preventScroll: true });
    const sel = document.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    insertHtml(out);
    unmark(surface, block);
    sync(root);
  }

  /** Write a snippet where the caret is, or was last. */
  function insertSnippet(root, text, block) {
    if (!editable(root)) return;
    // Nothing behind an open dialog takes text or focus: a picker's choice waits until it has closed.
    const dialog = uiDialog.top();
    if (dialog && !dialog.contains(root)) {
      dialog.addEventListener("close", () => insertSnippet(root, text, block), { once: true });
      return;
    }
    if (isHtml(root) && !inSource(root)) insertMarkup(root, text);
    else insertText(root, text, block);
    reflect(root);
  }

  /** A tool of the page's own, pressed or picked: the page hears of it, then its snippet is written. */
  function useTool(root, tool) {
    if (isHtml(root)) root._edRange = rangeOf(root);
    const [start, end] = offsets(root);
    const detail = { id: tool.getAttribute("data-editor-tool"), textarea: sourceOf(root), start, end };
    const go = root.dispatchEvent(new CustomEvent("editor:tool", { bubbles: true, cancelable: true, detail }));
    const text = tool.getAttribute("data-editor-insert");
    const block = tool.getAttribute("data-editor-block");
    if (go && text !== null) insertSnippet(root, text, block === null ? undefined : block === "true");
  }

  /** The `/` list's entry for a tool of the page's own, if `id` is one. */
  const ownTool = (root, id) => root.querySelector(`template[data-editor-tool="${CSS.escape(id)}"]`);

  /** It writes its snippet, or presses the button that shares its name (which may open a picker). */
  function pickTool(root, entry) {
    const id = CSS.escape(entry.getAttribute("data-editor-tool"));
    const button = root.querySelector(`.editor__toolbar [data-editor-tool="${id}"]:enabled`);
    if (button && !entry.hasAttribute("data-editor-insert")) button.click();
    else useTool(root, entry);
  }

  // Capture: an event sent without `bubbles` arrives too.
  document.addEventListener("editor:insert", (ev) => {
    const root = rootOf(ev.target);
    const { text, block } = ev.detail ?? {};
    if (root && typeof text === "string") insertSnippet(root, text, block);
  }, true);

  function execute(root, cmd, arg) {
    const surface = surfaceOf(root);
    if (!surface || surface.getAttribute("contenteditable") !== "true") return;
    surface.focus();
    if (EXEC[cmd]) document.execCommand(EXEC[cmd]);
    else if (BLOCK[cmd]) {
      // Toggle: the same block format again returns to a paragraph.
      document.execCommand("formatBlock", false, blockOf() === BLOCK[cmd] ? "<p>" : `<${BLOCK[cmd]}>`);
    } else if (cmd === "level") {
      document.execCommand("formatBlock", false, `<${arg}>`);
    } else if (cmd === "task") {
      taskList(root);
    } else if (cmd === "table") {
      insertHtml(tableHtml(3, 2));
    } else if (cmd === "clear") {
      document.execCommand("removeFormat");
      document.execCommand("unlink");
      if (document.queryCommandState("insertUnorderedList")) document.execCommand("insertUnorderedList");
      if (document.queryCommandState("insertOrderedList")) document.execCommand("insertOrderedList");
      if (blockOf() !== "p" && blockOf() !== "div") document.execCommand("formatBlock", false, "<p>");
      const n = selectionNode();
      const scope = n && surface.contains(n) ? n : surface;
      for (const el of [scope, ...scope.querySelectorAll("[style], [align]")]) {
        el.removeAttribute?.("style");
        el.removeAttribute?.("align");
      }
    }
    sync(root);
    reflect(root);
  }

  /**
   * A kit Select's value set by the script (the caret moved, the dialog
   * opened): no `change`, since nothing was picked, but `select:refresh`
   * so its visible button follows (select.js).
   */
  function setChoice(native, value) {
    if (!native || native.value === value) return;
    native.value = value;
    native.dispatchEvent(new CustomEvent("select:refresh", { bubbles: true }));
  }

  /** What takes focus for a field: a kit Select's visible button, not its hidden native control. */
  const focusTarget = (field) => field?.closest("[data-select]")?.querySelector("[role='combobox']") ?? field;

  /** Toolbar state for the selection. */
  function reflect(root) {
    const press = (cmd, on) => {
      root.querySelectorAll(`[data-editor-cmd="${cmd}"]`).forEach((b) => b.setAttribute("aria-pressed", String(!!on)));
    };
    const level = root.querySelector("[data-editor-level]");
    if (isHtml(root)) {
      const inside = !!within(root, "*");
      const block = inside ? blockOf() : "";
      const state = (c) => inside && document.queryCommandState(c);
      const task = !!within(root, "ul.task-list");
      for (const cmd of STATEFUL) press(cmd, state(EXEC[cmd]));
      press("ul", state(EXEC.ul) && !task);
      press("task", task);
      for (const cmd in BLOCK) press(cmd, block === BLOCK[cmd]);
      setChoice(level, /^h[1-3]$/.test(block) ? block : "p");
      const tools = root.querySelector("[data-editor-table-tools]");
      if (tools) tools.hidden = !within(root, "td, th");
      return;
    }
    const ta = sourceOf(root);
    if (!ta) return;
    const line = ta.value.slice(ta.value.lastIndexOf("\n", ta.selectionStart - 1) + 1).split("\n")[0];
    const h = /^(#{1,6}) /.exec(line);
    press("heading", !!h);
    press("quote", line.startsWith("> "));
    press("task", /^[-*+] \[[ xX]\] /.test(line));
    press("ul", /^[-*+] (?!\[)/.test(line));
    press("ol", /^\d+\. /.test(line));
    setChoice(level, h && h[1].length <= 3 ? `h${h[1].length}` : "p");
  }

  /* --------------------------------------------------- popover form */
  /* The form's wording per command: the root attribute that carries it and
   * the English without one. `lang` has a fixed label in the markup. */
  const LABELS = {
    link: {
      url: ["data-label-url", "URL"],
      text: ["data-label-text", "Text"],
      ok: ["data-label-insert-link", "Insert link"],
    },
    image: {
      url: ["data-label-image-url", "Image URL"],
      text: ["data-label-image-alt", "Alt text"],
      ok: ["data-label-insert-image", "Insert image"],
    },
    codeblock: { lang: null, ok: ["data-label-insert-codeblock", "Insert code block"] },
  };

  /** The address field's message: shown, or cleared without `text`. */
  function urlError(pop, text) {
    const slot = pop.querySelector("[data-editor-url-error]");
    const field = pop.querySelector('[data-editor-field="url"]');
    if (slot) {
      slot.textContent = text ?? "";
      slot.hidden = !text;
    }
    if (text) {
      field?.setAttribute("aria-invalid", "true");
      field?.focus();
    } else field?.removeAttribute("aria-invalid");
  }

  /**
   * The address the form inserts, or null for one it refuses (a script
   * address, a word that is no address). `example.com` typed for a link
   * means https://example.com, not a page beside this one; an image needs
   * a path after the host, since `photo.png` looks the same. An address
   * the link already had is kept as it was.
   */
  function addressOf(state, url) {
    if (safeUrl(url)) return url;
    if (state.anchor?.getAttribute("href") === url && !/^\s*[a-z][a-z\d+.-]*:/i.test(url)) return url;
    const host = state.cmd === "image" ? /^[\w-]+(\.[\w-]+)+(:\d+)?\/\S/ : /^[\w-]+(\.[\w-]+)+(:\d+)?([/?#]\S*)?$/;
    return host.test(url) ? `https://${url}` : null;
  }

  /**
   * `trigger` is the tool the form opens beside; `fromText` that the person
   * was in the text (a shortcut, the `/` list, the bubble): closing it goes
   * back there, not to the toolbar.
   */
  function openDialog(root, cmd, trigger, fromText) {
    const pop = root.querySelector("[data-editor-popover]");
    if (!pop) return;
    uiMotion.cancelExit(pop);
    const html = isHtml(root);
    const ta = sourceOf(root);
    const labels = LABELS[cmd];
    const fields = {};
    pop.querySelectorAll("[data-editor-field]").forEach((f) => fields[f.getAttribute("data-editor-field")] = f);
    pop.querySelectorAll("[data-editor-field-wrap]").forEach((w) => {
      const k = w.getAttribute("data-editor-field-wrap");
      w.hidden = !(k in labels);
      const l = w.querySelector("[data-editor-dialog-label]");
      if (l && labels[k]) l.textContent = say(root, labels[k][0], labels[k][1]);
    });
    const ok = pop.querySelector("[data-editor-dialog-ok]");
    if (ok) ok.textContent = say(root, labels.ok[0], labels.ok[1]);

    const state = { cmd, trigger: fromText ? null : trigger, range: null, anchor: null };
    urlError(pop);
    if (html) {
      const sel = document.getSelection();
      state.range = sel && sel.rangeCount && within(root, "*") ? sel.getRangeAt(0).cloneRange() : null;
      state.anchor = cmd === "link" ? within(root, "a") : null;
      fields.url.value = state.anchor ? state.anchor.getAttribute("href") || "" : "";
      fields.text.value = state.anchor ? state.anchor.textContent : state.range ? state.range.toString() : "";
    } else if (ta) {
      state.sel = [ta.selectionStart, ta.selectionEnd];
      const picked = ta.value.slice(ta.selectionStart, ta.selectionEnd);
      fields.url.value = /^https?:\/\//.test(picked) ? picked : "";
      fields.text.value = fields.url.value ? "" : picked;
    }
    setChoice(fields.lang, "plain");
    root._edDialog = state;

    // Under the toolbar, starting at the tool that opened it (CSSOM, no inline style attribute).
    const toolbar = root.querySelector(".editor__toolbar");
    const rb = root.getBoundingClientRect();
    const tb = trigger?.getBoundingClientRect() ?? rb;
    pop.hidden = false;
    const x = Math.max(8, Math.min(tb.left - rb.left, root.clientWidth - pop.offsetWidth - 8));
    setPx(pop, { "--editor-popover-x": x, "--editor-popover-top": (toolbar?.offsetHeight ?? 36) + 4 });
    focusTarget(cmd === "codeblock" ? fields.lang : fields.url)?.focus();
  }

  function closeDialog(root, refocus) {
    const pop = root.querySelector("[data-editor-popover]");
    const state = root._edDialog;
    root._edDialog = null;
    if (!pop || pop.hidden) return;
    hide(pop);
    if (!refocus) return;
    if (state?.trigger) state.trigger.focus();
    else backToText(root, state);
  }

  /** Focus and the selection back where the form was opened from. */
  function backToText(root, state) {
    const text = textOf(root);
    text?.focus();
    if (state?.sel) text?.setSelectionRange(...state.sel);
    const sel = document.getSelection();
    if (state?.range && sel) {
      sel.removeAllRanges();
      sel.addRange(state.range);
    }
  }

  function submitDialog(root) {
    const state = root._edDialog;
    const pop = root.querySelector("[data-editor-popover]");
    if (!state || !pop) return;
    const val = (k) => pop.querySelector(`[data-editor-field="${k}"]`)?.value.trim() ?? "";
    const typed = val("url");
    const text = val("text");
    const lang = val("lang");
    const { cmd } = state;
    const url = cmd === "codeblock" ? "" : addressOf(state, typed);
    if (url === null) {
      urlError(
        pop,
        typed
          ? say(root, "data-label-url-invalid", "Enter an address that starts with https:// or /.")
          : say(root, "data-label-url-missing", "Enter an address."),
      );
      return;
    }
    root._edDialog = null;
    hide(pop);

    if (isHtml(root)) {
      backToText(root, state);
      const sel = document.getSelection();
      if (cmd === "link") {
        if (state.anchor) {
          state.anchor.setAttribute("href", url);
          if (text) state.anchor.textContent = text;
        } else if (sel && !sel.isCollapsed && !text) {
          document.execCommand("createLink", false, url);
        } else {
          const a = document.createElement("a");
          a.href = url;
          a.textContent = text || typed;
          insertHtml(a.outerHTML);
        }
      } else if (cmd === "image") {
        const img = document.createElement("img");
        img.src = url;
        img.alt = text;
        insertHtml(img.outerHTML);
      } else if (cmd === "codeblock") {
        codeBlock(root, lang);
      }
      sync(root);
      reflect(root);
      return;
    }

    const ta = sourceOf(root);
    if (!ta) return;
    const [s, e] = state.sel ?? [ta.selectionStart, ta.selectionEnd];
    step(root, ta, () => {
      if (cmd === "codeblock") {
        const body = ta.value.slice(s, e);
        ta.setSelectionRange(s, e);
        const fence = `\`\`\`${lang === "plain" ? "" : lang}\n${body}\n\`\`\``;
        const at = fence.indexOf("\n") + 1;
        insertBlock(ta, fence, at, at + body.length);
        return;
      }
      const label = text || (cmd === "image" ? "" : typed);
      const md = `${cmd === "image" ? "!" : ""}[${label}](${url})`;
      replace(ta, s, e, md, md.length, md.length);
    });
  }

  /* ---------------------------------------------------------- upload */
  function message(root, text) {
    const slot = root.querySelector("[data-editor-message]");
    if (slot) slot.textContent = text || "";
  }

  let uploads = 0;

  /**
   * One image to the upload route, over XMLHttpRequest so its progress can
   * be shown. A placeholder cloned from the template the Editor rendered
   * (thumbnail, name, `<progress>`) holds its place: at the caret in the
   * html surface, in the tray under the text in markdown (where the text
   * also keeps an `![Uploading…]()` marker). It becomes the image, or stays
   * in an error state with the reason and a Remove button.
   */
  function upload(root, file) {
    const action = root.getAttribute("data-editor-upload");
    if (!action || !file || !file.type.startsWith("image/")) return false;
    const html = isHtml(root);
    const ta = sourceOf(root);
    const name = file.name || say(root, "data-label-upload-name", "image");
    const uploading = fill(say(root, "data-label-uploading", "Uploading {name}…"), { name });
    message(root, "");
    // Each upload carries its own token: two images dropped at once must
    // each settle on their own placeholder.
    const token = String(++uploads);
    const holder = uploadHolder(root, token, file, uploading);
    root._edUploads = (root._edUploads || 0) + 1;
    let marker;
    if (html) {
      const surface = surfaceOf(root);
      surface?.focus();
      if (holder && surface) placeInSurface(surface, holder);
      sync(root);
    } else if (ta) {
      marker = `![${uploading}]()`;
      step(root, ta, () => replace(ta, ta.selectionStart, ta.selectionEnd, marker, marker.length, marker.length));
      if (holder) root.querySelector("[data-editor-uploads]")?.append(holder);
    }
    const thumb = holder?.querySelector("[data-editor-upload-thumb]");
    const done = () => {
      root._edUploads = Math.max(0, (root._edUploads || 1) - 1);
      if (thumb?.src.startsWith("blob:")) URL.revokeObjectURL(thumb.src);
    };
    /** Take the marker out of the markdown text, or put `out` in its place. */
    const unmark = (out) => {
      const at = ta ? ta.value.indexOf(marker) : -1;
      if (!ta || at === -1) return;
      const s = ta.selectionStart;
      const e = ta.selectionEnd;
      ta.value = ta.value.slice(0, at) + out + ta.value.slice(at + marker.length);
      const shift = out.length - marker.length;
      ta.setSelectionRange(s > at ? Math.max(at, s + shift) : s, e > at ? Math.max(at, e + shift) : e);
      ta.dispatchEvent(new Event("input", { bubbles: true }));
    };
    const settle = (url) => {
      done();
      if (html) {
        const img = document.createElement("img");
        img.src = url;
        img.alt = name;
        img.className = "is-arriving";
        img.addEventListener("animationend", () => arrived(img), { once: true });
        if (holder?.isConnected) holder.replaceWith(img);
        else if (!holder) insertHtml(img.outerHTML);
        else return; // its placeholder was deleted meanwhile: so is the image
        sync(root);
      } else {
        unmark(`![${name}](${url})`);
        holder?.remove();
      }
      root.dispatchEvent(new CustomEvent("editor:upload", { bubbles: true, detail: { file, url } }));
    };
    const fail = (reason) => {
      done();
      if (!html) unmark("");
      if (holder?.isConnected) {
        holder.classList.add("editor__upload--error");
        holder.removeAttribute("aria-busy");
        const label = holder.querySelector("[data-editor-upload-name]");
        if (label) label.textContent = reason;
        const remove = holder.querySelector("[data-editor-upload-remove]");
        if (remove) remove.hidden = false;
      }
      message(root, reason);
    };
    const body = new FormData();
    body.append("file", file, name);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", action);
    // The swap header asks a rAPId route for the bare reply, not a whole document.
    for (const [key, value] of Object.entries(uiNet.headers())) xhr.setRequestHeader(key, value);
    const bar = holder?.querySelector("[data-editor-upload-bar]");
    const line = holder?.querySelector("[data-editor-upload-name]");
    xhr.upload.addEventListener("progress", (event) => {
      if (!event.lengthComputable || !event.total) return;
      const percent = Math.min(100, Math.round((event.loaded / event.total) * 100));
      if (bar) bar.value = percent;
      if (line) {
        line.textContent = fill(say(root, "data-label-upload-progress", "{name} · {percent}%"), { name, percent });
      }
    });
    xhr.addEventListener("load", () => {
      if (xhr.status < 200 || xhr.status >= 300) {
        const refused = say(root, "data-label-upload-failed-status", "Upload failed ({status})");
        fail(fill(refused, { status: xhr.status }));
        return;
      }
      const url = String(xhr.responseText || "").trim().split("\n")[0];
      if (!url || !safeUrl(url)) {
        fail(say(root, "data-label-upload-no-url", "The image was sent, but no address came back."));
      } else settle(url);
    });
    const broken = () => fail(say(root, "data-label-upload-failed", "Upload failed"));
    for (const type of ["error", "abort", "timeout"]) xhr.addEventListener(type, broken);
    xhr.send(body);
    return true;
  }

  /** A placeholder from the Editor's template, named and with the picture's thumbnail; null without one. */
  function uploadHolder(root, token, file, uploading) {
    const tpl = root.querySelector("template[data-editor-upload-template]");
    const holder = tpl?.content.firstElementChild?.cloneNode(true);
    if (!holder) return null;
    holder.setAttribute("data-editor-uploading", token);
    holder.setAttribute("aria-busy", "true");
    const label = holder.querySelector("[data-editor-upload-name]");
    if (label) label.textContent = uploading;
    holder.querySelector("[data-editor-upload-bar]")?.setAttribute("aria-label", uploading);
    const thumb = holder.querySelector("[data-editor-upload-thumb]");
    if (thumb) {
      // A page whose img-src refuses blob: URLs gets no thumbnail, not a broken one.
      thumb.addEventListener("error", () => thumb.removeAttribute("src"), { once: true });
      try {
        thumb.src = URL.createObjectURL(file);
      } catch { /* no object URLs: no thumbnail */ }
    }
    return holder;
  }

  /** The placeholder goes where the caret is (replacing a selection), else at the end. */
  function placeInSurface(surface, holder) {
    const sel = document.getSelection();
    const range = sel && sel.rangeCount ? sel.getRangeAt(0) : null;
    if (range && surface.contains(range.commonAncestorContainer)) {
      range.deleteContents();
      range.insertNode(holder);
      range.setStartAfter(holder);
      range.collapse(true);
      sel.removeAllRanges();
      sel.addRange(range);
    } else {
      (surface.lastElementChild?.matches("p, div") ? surface.lastElementChild : surface).append(holder);
    }
  }

  function uploadFiles(root, files) {
    if (!root.getAttribute("data-editor-upload") || !editable(root)) return false;
    const images = [...(files || [])].filter((f) => f.type.startsWith("image/"));
    if (!images.length) return false;
    images.forEach((f) => upload(root, f));
    return true;
  }

  /** What a required field without a message of its own says, in the browser's words. */
  function requiredWords() {
    const probe = document.createElement("textarea");
    probe.required = true;
    return probe.validationMessage;
  }

  /**
   * `maxlength` stops typing, not a tool or a link that adds text, and the
   * html surface has none: over the limit the field that submits is
   * invalid, so the form says so. Crossing the limit is announced once.
   * `empty`: markup in the HTML view that makes no text, which a required
   * editor refuses as it does an empty surface.
   */
  function limit(root, max, chars, empty) {
    const ta = sourceOf(root);
    const over = !!max && chars > max;
    const text = over
      ? fill(say(root, "data-label-too-long", "Use {max} characters or fewer."), { max })
      : empty && ta?.required
      ? ta.getAttribute("data-msg-required") || ta.getAttribute("data-msg") || requiredWords()
      : "";
    if (text !== (root._edFault ?? "")) {
      root._edFault = text;
      ta?.setCustomValidity(text);
    }
    if (over && !root._edOver && root.contains(document.activeElement)) uiLive.announce(text);
    root._edOver = over;
  }

  /** What the HTML view's markup would show: parsed apart from the page, never live. */
  function sourceBody(root) {
    const { body } = new DOMParser().parseFromString(sourceOf(root)?.value ?? "", "text/html");
    body.querySelectorAll([...DROP].join(",")).forEach((el) => el.remove());
    return body;
  }

  /* ------------------------------------------------------- status bar */
  function count(root) {
    const body = isHtml(root) && inSource(root) ? sourceBody(root) : null;
    const text = body
      ? body.textContent
      : isHtml(root)
      ? surfaceOf(root)?.textContent ?? ""
      : sourceOf(root)?.value ?? "";
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    const chars = text.length;
    const max = Number(root.getAttribute("data-editor-max") || 0);
    limit(root, max, chars, !!body && blank(body));
    const slot = root.querySelector("[data-editor-count]");
    if (!slot) return;
    const wordsText = words === 1
      ? say(root, "data-label-words-one", "{n} word")
      : say(root, "data-label-words-other", "{n} words");
    const charsText = max
      ? say(root, "data-label-characters-max", "{n} / {max} characters")
      : chars === 1
      ? say(root, "data-label-characters-one", "{n} character")
      : say(root, "data-label-characters-other", "{n} characters");
    slot.textContent = fill(say(root, "data-label-count", "{words} · {characters}"), {
      words: fill(wordsText, { n: words }),
      characters: fill(charsText, { n: chars, max }),
    });
    slot.classList.toggle("editor__count--over", !!max && chars > max);
  }

  /* ------------------------------------------------------ fullscreen */
  function fullscreen(root, on) {
    const btn = root.querySelector("[data-editor-fullscreen]");
    const next = on ?? !root.classList.contains("editor--fullscreen");
    root.classList.toggle("editor--fullscreen", next);
    btn?.setAttribute("aria-pressed", String(next));
    btn?.setAttribute(
      "aria-label",
      next
        ? say(root, "data-label-fullscreen-leave", "Leave full screen")
        : say(root, "data-label-fullscreen", "Full screen"),
    );
    if (!next) btn?.focus();
    else textOf(root)?.focus();
  }

  /* ------------------------------------------------------ suggestions */
  /*
   * `/` blocks, `@` people and `:` emoji (Editor({ slash, mentions, emoji })).
   * shared/js/suggest.js finds the token at the caret, shows its list and
   * fires `suggest:pick`; what a pick writes is decided here, as one step
   * of the editor's own history (markdown) or through execCommand (html,
   * so the browser's undo takes it back).
   *
   *   /   the token goes, then the toolbar's command runs on the line
   *       (h1–h3, quote and lists set the line's prefix; table and rule
   *       insert; code block, image and link open the insert form)
   *   @   markdown `[@Name](mention:<id>)`; html a chip
   *       `<a class="mention" data-mention-id="<id>" contenteditable="false">`
   *       (the submitted HTML drops contenteditable; the paste whitelist keeps
   *       the chip)
   *   :   the emoji character
   */
  const SLASH_PREFIX = { h1: "# ", h2: "## ", h3: "### ", quote: "> ", ul: "- ", ol: "1. ", task: "- [ ] " };

  /** A mention chip is one unit in the editing surface, not text to edit. */
  function markMentions(scope) {
    scope?.querySelectorAll("a.mention[data-mention-id]").forEach((a) => a.setAttribute("contenteditable", "false"));
  }

  /** The current line's block prefix replaced by `prefix`; the caret at the line's end. */
  function linePrefix(ta, prefix) {
    // The token was just taken out, so the caret is collapsed.
    const [ls, le] = lineRange(ta);
    const out = prefix + ta.value.slice(ls, le).replace(STRIP_LINE, "$1");
    replace(ta, ls, le, out, out.length, out.length);
  }

  function suggestMarkdown(root, ta, d) {
    if (d.trigger === "/") {
      const cmd = d.value;
      const own = ownTool(root, cmd);
      step(root, ta, () => {
        replace(ta, d.start, d.end, "", 0, 0);
        if (own) pickTool(root, own);
        else if (SLASH_PREFIX[cmd]) linePrefix(ta, SLASH_PREFIX[cmd]);
        else if (!DIALOG_CMDS.has(cmd)) command(root, ta, cmd);
      });
      if (!own && DIALOG_CMDS.has(cmd)) openDialog(root, cmd, null);
      reflect(root);
      return;
    }
    const text = d.trigger === "@"
      ? `[@${d.label.replace(/[[\]\\]/g, "\\$&")}](mention:${encodeURIComponent(d.value)}) `
      : `${d.value} `;
    step(root, ta, () => replace(ta, d.start, d.end, text, text.length, text.length));
  }

  function suggestHtml(root, d) {
    const surface = surfaceOf(root);
    const range = uiSuggest.range(d);
    if (!surface || !range) return;
    surface.focus();
    const sel = document.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    if (d.trigger === "/") {
      const cmd = d.value;
      document.execCommand("delete");
      const own = ownTool(root, cmd);
      if (own) {
        sync(root);
        pickTool(root, own);
      } else if (DIALOG_CMDS.has(cmd)) openDialog(root, cmd, null);
      else if (/^h[1-3]$/.test(cmd)) execute(root, "level", cmd);
      else execute(root, cmd);
      return;
    }
    if (d.trigger === "@") {
      // Inserted as plain markup and marked after: a contenteditable="false"
      // island in insertHTML makes Chrome close the paragraph around it.
      const chip = document.createElement("a");
      chip.className = "mention";
      chip.setAttribute("data-mention-id", d.value);
      chip.textContent = `@${d.label}`;
      chip.setAttribute("data-editor-new-mention", "");
      insertHtml(`${chip.outerHTML}&nbsp;`);
      markMentions(surface);
      // The caret goes after the space that follows the chip (Chrome leaves it before).
      const placed = surface.querySelector("[data-editor-new-mention]");
      if (placed) {
        placed.removeAttribute("data-editor-new-mention");
        let space = placed.nextSibling;
        if (!(space?.nodeType === 3 && /^\s/.test(space.data))) {
          space = document.createTextNode("\u00a0");
          placed.after(space);
        }
        sel.collapse(space, 1);
      }
    } else {
      document.execCommand("insertText", false, `${d.value} `);
    }
    sync(root);
    count(root);
  }

  document.addEventListener("suggest:pick", (ev) => {
    const root = rootOf(ev.target);
    if (!root || !editable(root)) return;
    ev.preventDefault();
    if (root._edDialog) closeDialog(root, false);
    if (isHtml(root)) suggestHtml(root, ev.detail);
    else {
      const ta = sourceOf(root);
      if (ta) suggestMarkdown(root, ta, ev.detail);
    }
  });

  /* ==================================================================
   * Split preview, bubble toolbar, autosave and other people's cursors.
   *
   * Hooks: `[data-editor-split]` (the one scroll box of the Split view,
   * markdown with `preview: "split"`), `[data-editor-bubble]` (the toolbar
   * that floats over a selection), `[data-editor-autosave]` +
   * `-autosave-delay` on the root with `[data-editor-save]` in the status
   * bar (`[data-editor-save-text]`, `[data-editor-save-retry]`), `[data-editor-cursors]` (a live channel)
   * with `[data-editor-cursors-layer]` and
   * `template[data-editor-cursor-template]`.
   *
   * Events: `editor:saved` (`detail: { value }`) and `editor:save-error`
   * (`detail: { status }`) on the root; `editor:caret` (`detail: { start,
   * end }`, text offsets) whenever the person's own caret moves in an
   * editor that shows other people's.
   * ================================================================== */

  /**
   * A urlencoded POST of `fields` to `action`, with the swap and CSRF
   * headers (uiNet); resolves to the Response, throws on a network error or
   * a redirect — an expired session's sign-in page is not an answer.
   */
  const post = (action, fields, more) =>
    uiNet.post(action, new URLSearchParams(fields).toString(), { redirect: "error", ...more });

  /* --- textarea geometry: where a character of the value is drawn */
  const MIRRORED = [
    "box-sizing",
    "padding-top",
    "padding-right",
    "padding-bottom",
    "padding-left",
    "font-family",
    "font-size",
    "font-weight",
    "font-style",
    "font-variant",
    "font-stretch",
    "letter-spacing",
    "word-spacing",
    "line-height",
    "text-transform",
    "text-indent",
    "tab-size",
    "word-break",
    "direction",
  ];
  let mirror = null;

  /**
   * For each offset into `ta.value`, where that character is drawn: `x`
   * and `y` in the textarea's padding box as if it were not scrolled, `h`
   * the line's height. One hidden copy of the text laid out at the same
   * width, with a marker at every offset (a textarea has no ranges).
   */
  function textPoints(ta, offsets) {
    if (!mirror) {
      mirror = document.createElement("div");
      mirror.setAttribute("aria-hidden", "true");
      mirror.className = "editor__mirror";
    }
    if (!mirror.isConnected) document.body.append(mirror);
    const cs = getComputedStyle(ta);
    for (const p of MIRRORED) mirror.style.setProperty(p, cs.getPropertyValue(p));
    const pads = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
    for (
      const [k, v] of [
        ["position", "absolute"],
        ["top", "0"],
        ["left", "-99999px"],
        ["visibility", "hidden"],
        ["overflow", "hidden"],
        ["border", "0"],
        ["box-sizing", "content-box"],
        ["width", `${Math.max(0, ta.clientWidth - pads)}px`],
        ["height", "auto"],
        ["white-space", "pre-wrap"],
        ["overflow-wrap", "break-word"],
      ]
    ) mirror.style.setProperty(k, v);
    const value = ta.value;
    const sorted = [...new Set(offsets.map((o) => Math.max(0, Math.min(value.length, o))))].sort((a, b) => a - b);
    const marks = new Map();
    mirror.replaceChildren();
    let at = 0;
    for (const o of sorted) {
      mirror.append(value.slice(at, o));
      const mark = document.createElement("span");
      mark.textContent = "​";
      mirror.append(mark);
      marks.set(o, mark);
      at = o;
    }
    mirror.append(value.slice(at) + "​");
    const out = offsets.map((o) => {
      const mark = marks.get(Math.max(0, Math.min(value.length, o)));
      return { x: mark.offsetLeft, y: mark.offsetTop, h: mark.offsetHeight };
    });
    mirror.replaceChildren();
    return out;
  }

  /* --- split: source and preview under one scrollbar */
  const PREVIEW_DELAY = 400;
  const splitBoxOf = (root) => root.querySelector("[data-editor-split]");
  const panelOf = (root) => root.querySelector("[data-editor-preview-panel]");
  function splitOn(root) {
    return root.getAttribute("data-editor-view") === "split";
  }
  const splits = new WeakMap();

  /** Turn the Split view on: both panes, one scroll box, a fresh preview. */
  function split(root) {
    const box = splitBoxOf(root);
    const ta = sourceOf(root);
    const panel = panelOf(root);
    if (!box || !ta || !panel || splitOn(root)) return;
    const from = ta.scrollTop;
    root.setAttribute("data-editor-view", "split");
    pressView(root, "split");
    panel.hidden = false;
    const state = { anchors: [[0, 0]], lead: 0, seq: 0, timer: 0, frame: 0, observer: null };
    splits.set(root, state);
    // A width change rewraps both panes: measure again, a frame later (never
    // inside the observer's own delivery, which WebKit reports as a loop).
    state.observer = new ResizeObserver(() => remeasure(root));
    state.observer.observe(box);
    measure(root);
    box.scrollTop = interp(state.anchors, 0, state.lead, from);
    follow(root);
    renderPreview(root);
    ta.focus({ preventScroll: true });
  }

  /** Leaving Split (for Write or Preview): the panes go back to their own scrolling. */
  function leaveSplit(root) {
    const state = splits.get(root);
    const box = splitBoxOf(root);
    const panel = panelOf(root);
    if (state) {
      clearTimeout(state.timer);
      cancelAnimationFrame(state.frame);
      state.observer?.disconnect();
      splits.delete(root);
    }
    box?.style.removeProperty("--editor-split-extra");
    if (panel) panel.scrollTop = 0;
  }

  /** `v` on axis `from` of the anchor list, as a position on axis `to` (piecewise linear). */
  function interp(anchors, from, to, v) {
    if (from === to) return v;
    for (let i = 1; i < anchors.length; i++) {
      const [a0, a1] = [anchors[i - 1], anchors[i]];
      if (v <= a1[from]) {
        const span = a1[from] - a0[from];
        return span <= 0 ? a1[to] : a0[to] + ((v - a0[from]) / span) * (a1[to] - a0[to]);
      }
    }
    return anchors[anchors.length - 1][to];
  }

  /** Lines of the source that are headings (outside fenced code): their offsets in the value. */
  function headingOffsets(text) {
    const out = [];
    let fence = "";
    let at = 0;
    for (const line of text.split("\n")) {
      const f = /^\s{0,3}(`{3,}|~{3,})/.exec(line);
      if (f) fence = fence ? (f[1][0] === fence[0] ? "" : fence) : f[1];
      else if (!fence && /^\s{0,3}#{1,6}\s/.test(line)) out.push(at);
      at += line.length + 1;
    }
    return out;
  }

  /**
   * The scroll range and the anchors that tie the panes together: the top,
   * each heading of the source paired with the heading at the same place
   * in the preview, and both ends. The taller pane leads: the box scrolls
   * through its whole height and the other follows between anchors.
   */
  function measure(root) {
    const state = splits.get(root);
    const box = splitBoxOf(root);
    const ta = sourceOf(root);
    const panel = panelOf(root);
    if (!state || !box || !ta || !panel) return;
    const srcMax = Math.max(0, ta.scrollHeight - ta.clientHeight);
    const outMax = Math.max(0, panel.scrollHeight - panel.clientHeight);
    const anchors = [[0, 0]];
    const heads = [...panel.querySelectorAll("h1, h2, h3, h4, h5, h6")];
    const starts = headingOffsets(ta.value).slice(0, heads.length);
    if (starts.length && heads.length) {
      const points = textPoints(ta, starts);
      const srcPad = parseFloat(getComputedStyle(ta).paddingTop) || 0;
      const outPad = parseFloat(getComputedStyle(panel).paddingTop) || 0;
      points.forEach((p, i) => {
        const a = Math.min(srcMax, Math.max(0, p.y - srcPad));
        const b = Math.min(outMax, Math.max(0, heads[i].offsetTop - outPad));
        const last = anchors[anchors.length - 1];
        if (a > last[0] && b > last[1]) anchors.push([a, b]);
      });
    }
    const last = anchors[anchors.length - 1];
    if (srcMax > last[0] || outMax > last[1]) anchors.push([Math.max(srcMax, last[0]), Math.max(outMax, last[1])]);
    state.anchors = anchors;
    state.lead = srcMax >= outMax ? 0 : 1;
    setPx(box, { "--editor-split-extra": Math.max(srcMax, outMax) });
  }

  function remeasure(root) {
    const state = splits.get(root);
    if (!state || state.frame) return;
    state.frame = requestAnimationFrame(() => {
      state.frame = 0;
      measure(root);
      follow(root);
    });
  }

  /** Both panes to the box's one scroll position. */
  function follow(root) {
    const state = splits.get(root);
    const box = splitBoxOf(root);
    const ta = sourceOf(root);
    const panel = panelOf(root);
    if (!state || !box || !ta || !panel) return;
    const y = box.scrollTop;
    ta.scrollTop = interp(state.anchors, state.lead, 0, y);
    panel.scrollTop = interp(state.anchors, state.lead, 1, y);
  }

  /** The server's preview of the current text, into the Split pane; a newer request wins. */
  async function renderPreview(root) {
    const state = splits.get(root);
    const ta = sourceOf(root);
    const panel = panelOf(root);
    if (!state || !ta || !panel) return;
    clearTimeout(state.timer);
    const action = root.getAttribute("data-editor-preview");
    const seq = ++state.seq;
    const text = ta.value;
    if (!action) {
      rawPreview(root, panel, ta);
      remeasure(root);
      return;
    }
    // Its own request, not rapid.swap: a swap rides a View Transition,
    // which would freeze the page for a moment on every pause in typing.
    panel.setAttribute("aria-busy", "true");
    let markup = null;
    try {
      const res = await post(action, { text });
      if (res.ok) markup = await res.text();
    } catch { /* the source is shown instead */ }
    if (splits.get(root) !== state || seq !== state.seq) return;
    panel.removeAttribute("aria-busy");
    // The route's reply is trusted exactly as a swapped fragment is.
    if (markup === null) rawPreview(root, panel, ta);
    else panel.innerHTML = markup;
    remeasure(root);
  }

  document.addEventListener("scroll", (ev) => {
    const el = ev.target;
    if (!(el instanceof Element)) return;
    if (el.matches("[data-editor-split]")) {
      const root = rootOf(el);
      if (root && splitOn(root)) follow(root);
      return;
    }
    // The textarea scrolled itself to keep the caret in view: carry that out to the box.
    if (el.matches(".editor__source")) {
      const root = rootOf(el);
      const state = root && splits.get(root);
      const box = root && splitBoxOf(root);
      if (!state || !box || !splitOn(root)) return;
      if (Math.abs(interp(state.anchors, state.lead, 0, box.scrollTop) - el.scrollTop) < 1) return;
      box.scrollTop = interp(state.anchors, 0, state.lead, el.scrollTop);
    }
  }, true);

  /* --- the bubble toolbar */
  const bubbleOf = (root) => root.querySelector("[data-editor-bubble]");
  const bubbles = new WeakMap();
  let pressing = null;

  /** The selection's box in the viewport, or null when nothing is selected in this editor's text. */
  function selectionRect(root) {
    if (isHtml(root)) {
      if (inSource(root)) return null;
      const surface = surfaceOf(root);
      const sel = document.getSelection();
      if (!surface || !sel || !sel.rangeCount || sel.isCollapsed) return null;
      const range = sel.getRangeAt(0);
      if (!surface.contains(range.commonAncestorContainer)) return null;
      const r = range.getBoundingClientRect();
      return r.width || r.height ? r : null;
    }
    const ta = sourceOf(root);
    if (!ta || root.getAttribute("data-editor-view") === "preview") return null;
    if (document.activeElement !== ta && !bubbleOf(root)?.contains(document.activeElement)) return null;
    const s = ta.selectionStart;
    const e = ta.selectionEnd;
    if (s === e) return null;
    const [a, b] = textPoints(ta, [s, e]);
    const box = ta.getBoundingClientRect();
    const left = box.left + ta.clientLeft;
    const top = box.top + ta.clientTop - ta.scrollTop;
    const oneLine = Math.abs(a.y - b.y) < 1;
    const x0 = oneLine ? a.x : 0;
    const x1 = oneLine ? b.x : ta.clientWidth;
    const y0 = Math.max(box.top, top + a.y);
    const y1 = Math.min(box.bottom, top + b.y + b.h);
    if (y1 <= y0) return null;
    return new DOMRect(left + x0, y0, Math.max(1, x1 - x0), y1 - y0);
  }

  function placeBubble(root) {
    const bar = bubbleOf(root);
    const rect = selectionRect(root);
    if (!bar || bar.hidden) return;
    if (!rect) {
      if (!bar.contains(document.activeElement)) hideBubble(root);
      return;
    }
    uiFloat.place({ getBoundingClientRect: () => rect }, bar, { side: "top", align: "center", offset: 8 });
  }

  function showBubble(root) {
    const bar = bubbleOf(root);
    if (!bar || !editable(root)) return;
    const rect = selectionRect(root);
    if (!rect) {
      if (!bar.contains(document.activeElement)) hideBubble(root);
      return;
    }
    if (bar.hidden) {
      uiMotion.cancelExit(bar);
      bar.hidden = false;
      uiLayer.open(bar, { close: () => hideBubble(root, true), inside: [textOf(root)] });
      const update = () => placeBubble(root);
      addEventListener("scroll", update, { capture: true, passive: true });
      addEventListener("resize", update, { passive: true });
      bubbles.set(root, () => {
        removeEventListener("scroll", update, { capture: true });
        removeEventListener("resize", update);
      });
    }
    placeBubble(root);
  }

  function hideBubble(root, fromLayer) {
    const bar = bubbleOf(root);
    if (!bar || bar.hidden) return;
    if (!fromLayer) uiLayer.closed(bar);
    bubbles.get(root)?.();
    bubbles.delete(root);
    hide(bar);
  }

  let bubbleFrame = 0;
  function checkBubbles() {
    if (bubbleFrame) return;
    bubbleFrame = requestAnimationFrame(() => {
      bubbleFrame = 0;
      if (pressing) return; // a selection still being dragged out
      const root = rootOf(document.activeElement);
      document.querySelectorAll("[data-editor-bubble]:not([hidden])").forEach((bar) => {
        const other = rootOf(bar);
        if (other && other !== root) hideBubble(other);
      });
      if (root && bubbleOf(root)) showBubble(root);
    });
  }

  document.addEventListener("selectionchange", checkBubbles);
  document.addEventListener("pointerdown", (ev) => {
    const el = ev.target instanceof Element ? ev.target : null;
    // A press on the bubble keeps the focus (and the selection) in the text.
    if (el?.closest("[data-editor-bubble] button")) {
      ev.preventDefault();
      return;
    }
    pressing = el?.closest("[data-editor-surface], .editor__source") ? el : null;
  }, true);
  document.addEventListener("pointerup", () => {
    if (!pressing) return;
    pressing = null;
    checkBubbles();
  }, true);
  document.addEventListener("pointercancel", () => {
    pressing = null;
  }, true);

  document.addEventListener("click", (ev) => {
    const tool = hit(ev, "[data-editor-bubble] [data-editor-cmd]");
    if (!tool) return;
    const root = rootOf(tool);
    if (!root) return;
    // The link form takes over; anything else leaves the selection where it was.
    if (tool.getAttribute("data-editor-cmd") === "link") hideBubble(root);
    else requestAnimationFrame(() => placeBubble(root));
  });

  document.addEventListener("keydown", (ev) => {
    const target = ev.target instanceof Element ? ev.target : null;
    const root = rootOf(target);
    const bar = root && bubbleOf(root);
    if (!bar || bar.hidden) return;
    const inBar = bar.contains(target);
    // Alt+F10 reaches the bubble from the text (the main toolbar stays the full keyboard path).
    if (ev.altKey && ev.key === "F10" && !inBar) {
      ev.preventDefault();
      bar.querySelector("button:not(:disabled)")?.focus();
      return;
    }
    if (!inBar) return;
    if (ev.key === "Escape") {
      ev.preventDefault();
      ev.stopPropagation();
      hideBubble(root);
      textOf(root)?.focus({ preventScroll: true });
      return;
    }
    const next = uiKeys.move(ev, [...bar.querySelectorAll("button:not(:disabled)")], { within: bar });
    if (!next) return;
    ev.preventDefault();
    next.focus();
  }, true);

  document.addEventListener("focusout", (ev) => {
    const root = rootOf(ev.target);
    if (!root || !bubbleOf(root)) return;
    const next = ev.relatedTarget;
    if (next instanceof Element && root.contains(next)) return;
    hideBubble(root);
  });

  /* --- autosave */
  const saves = new WeakMap();
  const SAVE_DELAY = 1500;

  function saveOf(root) {
    let st = saves.get(root);
    if (!st) {
      st = { timer: 0, inflight: false, again: false, saved: sourceOf(root)?.value ?? "" };
      saves.set(root, st);
    }
    return st;
  }

  const SAVE_WORDS = {
    pending: ["data-label-autosave-unsaved", "Unsaved changes"],
    saving: ["data-label-autosave-saving", "Saving…"],
    saved: ["data-label-autosave-saved", "Saved"],
    error: ["data-label-autosave-failed", "Not saved"],
  };

  /** The status bar's save state; only the outcome (saved, not saved) is announced. */
  function saveState(root, state) {
    const el = root.querySelector("[data-editor-save]");
    if (!el) return;
    const was = el.getAttribute("data-state");
    el.setAttribute("data-state", state);
    const words = SAVE_WORDS[state] ? say(root, ...SAVE_WORDS[state]) : "";
    const text = el.querySelector("[data-editor-save-text]");
    if (text) text.textContent = words;
    const retry = el.querySelector("[data-editor-save-retry]");
    if (retry) retry.hidden = state !== "error";
    if (state === "error" || (state === "saved" && was !== "saved")) uiLive.announce(words);
  }

  function scheduleSave(root) {
    if (!root.getAttribute("data-editor-autosave") || !editable(root)) return;
    const st = saveOf(root);
    st.sent = false;
    clearTimeout(st.timer);
    if (!st.inflight) saveState(root, sourceOf(root)?.value === st.saved ? "saved" : "pending");
    const delay = Number(root.getAttribute("data-editor-autosave-delay"));
    st.timer = setTimeout(() => save(root), Number.isFinite(delay) && delay >= 0 ? delay : SAVE_DELAY);
  }

  async function save(root) {
    const action = root.getAttribute("data-editor-autosave");
    const ta = sourceOf(root);
    if (!action || !ta) return;
    const st = saveOf(root);
    clearTimeout(st.timer);
    if (st.inflight) {
      st.again = true;
      return;
    }
    // An image still uploading is a marker in the text, not content: wait for it.
    if (root._edUploads > 0) {
      st.timer = setTimeout(() => save(root), SAVE_DELAY);
      return;
    }
    const value = ta.value;
    if (value === st.saved) {
      // The edit was taken back: what is stored is what is here.
      unsaved(root, false);
      saveState(root, "saved");
      root.dispatchEvent(new CustomEvent("editor:saved", { bubbles: true, detail: { value } }));
      return;
    }
    st.inflight = true;
    saveState(root, "saving");
    let status = 0;
    let ok = false;
    try {
      const res = await post(action, { [ta.name || "text"]: value });
      status = res.status;
      ok = res.ok;
    } catch { /* a network error: status stays 0 */ }
    st.inflight = false;
    if (saves.get(root) !== st) return;
    unsaved(root, !ok);
    if (!ok) {
      saveState(root, "error");
      root.dispatchEvent(new CustomEvent("editor:save-error", { bubbles: true, detail: { status } }));
      return;
    }
    st.saved = value;
    root.dispatchEvent(new CustomEvent("editor:saved", { bubbles: true, detail: { value } }));
    if (st.again || ta.value !== value) {
      st.again = false;
      scheduleSave(root);
    } else saveState(root, "saved");
  }

  /*
   * Leaving the page. A draft still waiting for its pause goes out as the
   * page does (`keepalive` lets the request outlive it, up to 64 KB); the
   * browser asks first only while the last save failed, and the listener
   * that makes it ask is there only then (it keeps a page out of the
   * back/forward cache). A form that was just submitted took the text
   * with it: nothing to send, nothing to ask.
   */
  const failed = new Set();
  const ask = (ev) => {
    if (![...failed].some((root) => root.isConnected && !saves.get(root)?.sent)) return;
    ev.preventDefault();
    ev.returnValue = "";
  };
  function unsaved(root, yes) {
    if (yes) failed.add(root);
    else failed.delete(root);
    if (failed.size) addEventListener("beforeunload", ask);
    else removeEventListener("beforeunload", ask);
  }
  addEventListener("submit", (ev) => {
    if (ev.defaultPrevented) return;
    for (const el of ev.target.elements ?? []) {
      const st = saves.get(rootOf(el));
      if (st) st.sent = true;
    }
  });
  addEventListener("pagehide", () => {
    document.querySelectorAll("[data-editor-autosave]").forEach((root) => {
      const st = saves.get(root);
      const ta = sourceOf(root);
      if (!st || st.sent || !ta || ta.disabled || ta.value === st.saved) return;
      const { value } = ta;
      clearTimeout(st.timer);
      post(root.getAttribute("data-editor-autosave"), { [ta.name || "text"]: value }, { keepalive: true }).then(
        (res) => {
          // Only a page kept for the back button gets here.
          if (!res.ok) return save(root);
          st.saved = value;
          unsaved(root, false);
          saveState(root, ta.value === value ? "saved" : "pending");
        },
      ).catch(() => scheduleSave(root));
    });
  });

  document.addEventListener("click", (ev) => {
    const retry = hit(ev, "[data-editor-save-retry]");
    if (!retry) return;
    ev.preventDefault();
    const root = rootOf(retry);
    if (!root) return;
    // The button goes while the draft is on its way: focus returns to the text first.
    textOf(root)?.focus({ preventScroll: true });
    save(root);
  });

  /* --- an upload that failed: its placeholder goes on request */
  document.addEventListener("click", (ev) => {
    const remove = hit(ev, "[data-editor-upload-remove]");
    if (!remove) return;
    ev.preventDefault();
    const holder = remove.closest(".editor__upload");
    const root = rootOf(remove);
    uiMotion.exit(holder, () => {
      holder?.remove();
      if (root && isHtml(root)) sync(root);
    });
    (root && textOf(root))?.focus({ preventScroll: true });
  });

  /* --- other people's cursors */
  const peers = new WeakMap();
  const tone = (id) => {
    let h = 0;
    for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
    return (h % 6) + 1;
  };

  /** The surface's text nodes in order (an upload's placeholder is not text). */
  function textNodes(surface) {
    const walker = document.createTreeWalker(surface, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) =>
        n.parentElement?.closest(".editor__upload") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
    });
    const out = [];
    while (walker.nextNode()) out.push(walker.currentNode);
    return out;
  }

  /** A text offset of the surface as a DOM position. */
  function domPoint(nodes, offset) {
    let left = Math.max(0, offset);
    for (const n of nodes) {
      if (left <= n.length) return [n, left];
      left -= n.length;
    }
    const last = nodes[nodes.length - 1];
    return last ? [last, last.length] : null;
  }

  /** A DOM position in the surface as a text offset. */
  function textOffset(surface, node, offset) {
    const range = document.createRange();
    range.selectNodeContents(surface);
    try {
      range.setEnd(node, offset);
    } catch {
      return 0;
    }
    let n = 0;
    for (const t of textNodes(surface)) {
      if (!range.intersectsNode(t)) break;
      n += t === range.endContainer ? range.endOffset : t.length;
      if (t === range.endContainer) break;
    }
    return n;
  }

  /** Where each peer is drawn: the caret (x, y, h) and the selection's line boxes, in the layer's coordinates. */
  function peerBoxes(root, layer, start, end) {
    if (isHtml(root)) {
      const surface = surfaceOf(root);
      const nodes = surface ? textNodes(surface) : [];
      const a = domPoint(nodes, start);
      if (!a) return null;
      const base = layer.getBoundingClientRect();
      const range = document.createRange();
      range.setStart(a[0], a[1]);
      range.collapse(true);
      let r = range.getClientRects()[0] ?? a[0].parentElement?.getBoundingClientRect();
      if (!r) return null;
      const caret = { x: r.left - base.left, y: r.top - base.top, h: r.height };
      const sel = [];
      const b = end > start ? domPoint(nodes, end) : null;
      if (b) {
        range.setEnd(b[0], b[1]);
        for (r of range.getClientRects()) {
          if (r.width > 0) sel.push({ x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height });
        }
      }
      return { caret, sel };
    }
    const ta = sourceOf(root);
    if (!ta) return null;
    const [a, b] = textPoints(ta, [start, Math.max(start, end)]);
    const dy = -ta.scrollTop;
    const dx = -ta.scrollLeft;
    const caret = { x: a.x + dx, y: a.y + dy, h: a.h };
    const sel = [];
    if (end > start) {
      const cs = getComputedStyle(ta);
      const x0 = parseFloat(cs.paddingLeft) || 0;
      const x1 = ta.clientWidth - (parseFloat(cs.paddingRight) || 0);
      if (Math.abs(a.y - b.y) < 1) sel.push({ x: a.x + dx, y: a.y + dy, w: b.x - a.x, h: a.h });
      else {
        sel.push({ x: a.x + dx, y: a.y + dy, w: x1 - a.x, h: a.h });
        if (b.y - (a.y + a.h) > 0) sel.push({ x: x0 + dx, y: a.y + a.h + dy, w: x1 - x0, h: b.y - (a.y + a.h) });
        sel.push({ x: x0 + dx, y: b.y + dy, w: b.x - x0, h: b.h });
      }
    }
    return { caret, sel };
  }

  /** Every peer of this editor to where its offsets are now. */
  function placePeers(root) {
    const map = peers.get(root);
    const layer = root.querySelector("[data-editor-cursors-layer]");
    if (!map || !layer) return;
    const text = textOf(root);
    if (!text) return;
    // The layer covers the text's padding box, so a marker scrolled out of it is clipped.
    setPx(layer, {
      "--editor-cursors-top": text.offsetTop + text.clientTop,
      "--editor-cursors-left": text.offsetLeft + text.clientLeft,
      "--editor-cursors-width": text.clientWidth,
      "--editor-cursors-height": text.clientHeight,
    });
    const length = isHtml(root) ? textNodes(text).reduce((n, t) => n + t.length, 0) : text.value.length;
    for (const peer of map.values()) {
      const start = Math.min(length, peer.start);
      const boxes = peerBoxes(root, layer, start, Math.min(length, peer.end));
      if (!boxes) continue;
      const caret = peer.el.querySelector("[data-editor-cursor-caret]");
      setPx(caret, { "--cursor-x": boxes.caret.x, "--cursor-y": boxes.caret.y, "--cursor-h": boxes.caret.h });
      // Too near the top for the name above: it hangs below.
      peer.el.classList.toggle("editor__cursor--low", boxes.caret.y < boxes.caret.h);
      const proto = peer.el.querySelector("[data-editor-cursor-sel]");
      peer.el.querySelectorAll("[data-editor-cursor-sel-copy]").forEach((el) => el.remove());
      if (!proto) continue;
      proto.hidden = !boxes.sel.length;
      boxes.sel.forEach((r, i) => {
        const el = i === 0 ? proto : proto.cloneNode(true);
        if (i > 0) {
          el.setAttribute("data-editor-cursor-sel-copy", "");
          proto.parentNode.insertBefore(el, caret);
        }
        setPx(el, { "--sel-x": r.x, "--sel-y": r.y, "--sel-w": Math.max(1, Math.round(r.w)), "--sel-h": r.h });
      });
    }
  }

  let peerFrame = 0;
  function placeAllPeers() {
    if (peerFrame) return;
    peerFrame = requestAnimationFrame(() => {
      peerFrame = 0;
      document.querySelectorAll("[data-editor-cursors]").forEach((root) => placePeers(root));
    });
  }

  /** One push: a cursor (or a list of them) to add, move or drop. */
  function applyPeers(root, data) {
    const tpl = root.querySelector("template[data-editor-cursor-template]");
    const layer = root.querySelector("[data-editor-cursors-layer]");
    if (!tpl || !layer) return;
    let map = peers.get(root);
    if (!map) peers.set(root, map = new Map());
    const list = Array.isArray(data) ? data : Array.isArray(data?.cursors) ? data.cursors : [data];
    for (const c of list) {
      const id = uiLive.value(c, "id");
      if (!id) continue;
      const known = map.get(id);
      if (c.gone === true) {
        known?.el.remove();
        map.delete(id);
        continue;
      }
      const start = Number(c.offset);
      if (!Number.isFinite(start)) continue;
      const end = Number.isFinite(Number(c.end)) ? Math.max(start, Number(c.end)) : start;
      const el = known?.el ?? tpl.content.firstElementChild?.cloneNode(true);
      if (!el) continue;
      uiLive.fill(el, c);
      const t = Number(c.tone);
      for (let i = 2; i <= 6; i++) el.classList.remove(`editor__cursor--${i}`);
      const n = Number.isInteger(t) && t >= 1 && t <= 6 ? t : tone(id);
      if (n > 1) el.classList.add(`editor__cursor--${n}`);
      el.setAttribute("data-editor-peer", id);
      if (!known) layer.append(el);
      map.set(id, { el, start: Math.max(0, start), end: Math.max(0, end) });
    }
    placePeers(root);
  }

  document.addEventListener("rapid:push", (ev) => {
    const detail = ev.detail;
    if (!detail || typeof detail.channel !== "string") return;
    document.querySelectorAll("[data-editor-cursors]").forEach((root) => {
      if (root.getAttribute("data-editor-cursors") === detail.channel) applyPeers(root, detail.data);
    });
  });
  document.addEventListener("scroll", (ev) => {
    if (ev.target instanceof Element && ev.target.matches("[data-editor-surface], .editor__source")) placeAllPeers();
  }, true);
  addEventListener("resize", placeAllPeers, { passive: true });

  /** The person's own caret, as the same text offsets, for the app to publish. */
  const carets = new WeakMap();
  function reportCaret(root) {
    let start;
    let end;
    if (isHtml(root)) {
      const surface = surfaceOf(root);
      const sel = document.getSelection();
      if (!surface || !sel || !sel.rangeCount) return;
      const range = sel.getRangeAt(0);
      if (!surface.contains(range.startContainer)) return;
      start = textOffset(surface, range.startContainer, range.startOffset);
      end = range.collapsed ? start : textOffset(surface, range.endContainer, range.endOffset);
    } else {
      const ta = sourceOf(root);
      if (!ta || document.activeElement !== ta) return;
      start = ta.selectionStart;
      end = ta.selectionEnd;
    }
    const last = carets.get(root);
    if (last && last[0] === start && last[1] === end) return;
    carets.set(root, [start, end]);
    root.dispatchEvent(new CustomEvent("editor:caret", { bubbles: true, detail: { start, end } }));
  }
  /* --- what typing in the textarea sets off */
  function typed(root) {
    if (root.hasAttribute("data-editor-autosave")) scheduleSave(root);
    const state = splits.get(root);
    if (state && splitOn(root)) {
      remeasure(root);
      clearTimeout(state.timer);
      state.timer = setTimeout(() => renderPreview(root), PREVIEW_DELAY);
    }
    if (root.hasAttribute("data-editor-cursors")) placeAllPeers();
  }

  /* ------------------------------------------------------------- init */
  function init(root) {
    // What the section above needs: its live channel, the saved state.
    const channel = root.getAttribute("data-editor-cursors");
    if (channel) uiLive.connect(channel);
    if (root.hasAttribute("data-editor-autosave")) saveOf(root);
    if (root.hasAttribute("data-editor-ready")) return;
    root.setAttribute("data-editor-ready", "");
    const ta = sourceOf(root);
    const surface = surfaceOf(root);
    // A text field nothing names takes the fallback name the surface is rendered with.
    const name = root.getAttribute("data-label-name");
    if (name && ta && !ta.labels.length && !ta.matches("[aria-label], [aria-labelledby]")) {
      ta.setAttribute("aria-label", name);
    }
    if (isHtml(root) && surface && ta) {
      fillSurface(root, surface, ta.value);
      surface.setAttribute("contenteditable", ta.disabled ? "false" : "true");
      if (ta.disabled) surface.setAttribute("aria-disabled", "true");
      try {
        document.execCommand("defaultParagraphSeparator", false, "p");
        // Tags and `align` attributes, not inline styles — a strict CSP page can show the result.
        document.execCommand("styleWithCSS", false, false);
      } catch { /* not every engine takes these */ }
    }
    count(root);
    reflect(root);
    const bar = root.querySelector(".editor__toolbar");
    if (bar) {
      rove(bar);
      bars.observe(bar);
    }
  }

  // On a phone the toolbar is one row that scrolls: its edges say so
  // (editor.css fades them). A squeezed box is a passing state, not a size.
  const BAR_MIN = 64;
  uiScroll.track(".editor__toolbar", { min: BAR_MIN });
  const bars = new ResizeObserver((entries) => {
    for (const { target } of entries) if (target.clientWidth >= BAR_MIN) uiScroll.edges(target);
  });

  // A form reset puts the text back as rendered. That is the saved state
  // now, and the preview follows it; the html surface shows it again
  // (trusted as the initial value is), in the Visual view.
  uiReset(SEL, (root) => {
    const ta = sourceOf(root);
    const st = saves.get(root);
    if (st) {
      clearTimeout(st.timer);
      saves.delete(root);
      saveOf(root); // from the text as it is now, not as the next keystroke leaves it
      unsaved(root, false);
      saveState(root, "idle");
    }
    if (bubbleOf(root)) hideBubble(root);
    if (ta && isHtml(root)) {
      if (inSource(root)) showSource(root, false);
      // Shown, not synced: the field already posts what was rendered.
      fillSurface(root, surfaceOf(root), ta.value);
    }
    count(root);
    reflect(root);
    if (splitOn(root)) renderPreview(root);
    placePeers(root);
  });

  /* ----------------------------------------------------------- events */
  /** Buttons that do one thing to their editor. */
  const BUTTONS = [
    ["[data-editor-table]", (root, el) => tableOp(root, el.getAttribute("data-editor-table"))],
    ["[data-editor-dialog-cancel]", (root) => closeDialog(root, true)],
    ["[data-editor-fullscreen]", (root) => fullscreen(root)],
  ];

  document.addEventListener("click", (ev) => {
    const target = ev.target;
    if (!(target instanceof Element)) return;

    for (const [selector, run] of BUTTONS) {
      const el = target.closest(selector);
      if (!el) continue;
      ev.preventDefault();
      const root = rootOf(el);
      if (root) run(root, el);
      return;
    }

    const tool = target.closest("[data-editor-cmd]");
    if (tool) {
      ev.preventDefault();
      const root = rootOf(tool);
      if (!root || !editable(root) || tool.disabled) return;
      const cmd = tool.getAttribute("data-editor-cmd");
      if (root._edDialog) closeDialog(root, false);
      if (DIALOG_CMDS.has(cmd)) openDialog(root, cmd, tool, !!tool.closest("[data-editor-bubble]"));
      else if (isHtml(root)) execute(root, cmd);
      else runMarkdown(root, cmd);
      return;
    }

    // Not prevented: the button may open a sheet or a modal as well.
    const own = target.closest("[data-editor-tool]");
    if (own) {
      const root = rootOf(own);
      if (!root || !editable(root) || own.disabled) return;
      if (root._edDialog) closeDialog(root, false);
      useTool(root, own);
      return;
    }

    const view = target.closest("[data-editor-view]");
    if (view) {
      ev.preventDefault();
      const root = rootOf(view);
      if (root) {
        const name = view.getAttribute("data-editor-view");
        if (root._edDialog) closeDialog(root, false);
        if (isHtml(root)) sourceView(root, name === "source");
        else if (name === "split") split(root);
        else preview(root, name === "preview");
      }
      return;
    }

    // A task-list checkbox toggles its `checked` attribute so the mirrored HTML carries it.
    const box = target.closest('[data-editor-surface] input[type="checkbox"]');
    if (box) {
      const root = rootOf(box);
      if (!root || !editable(root)) return;
      box.checked = box.toggleAttribute("checked");
      sync(root);
      return;
    }

    // Outside click closes an open popover form.
    document.querySelectorAll(SEL).forEach((root) => {
      if (root._edDialog && !root.querySelector("[data-editor-popover]")?.contains(target)) closeDialog(root, false);
    });
  });

  document.addEventListener("click", (ev) => {
    const ok = hit(ev, "[data-editor-dialog-ok]");
    if (!ok) return;
    ev.preventDefault();
    const root = rootOf(ok);
    if (root) submitDialog(root);
  });

  document.addEventListener("change", (ev) => {
    const sel = ev.target;
    if (!(sel instanceof Element) || !sel.matches("[data-editor-level]")) return;
    const root = rootOf(sel);
    if (!root || !editable(root)) return;
    if (isHtml(root)) execute(root, "level", sel.value);
    else {
      const ta = sourceOf(root);
      if (!ta) return;
      step(root, ta, () => setLevel(ta, sel.value));
      reflect(root);
    }
  });

  document.addEventListener("beforeinput", (ev) => {
    const ta = ev.target;
    if (!(ta instanceof HTMLTextAreaElement) || !ta.matches(".editor__source")) return;
    const root = rootOf(ta);
    if (root && !isHtml(root)) record(root, ta, false);
  });

  document.addEventListener("input", (ev) => {
    const el = ev.target;
    if (!(el instanceof Element)) return;
    const root = rootOf(el);
    if (!root) return;
    if (el.matches('[data-editor-field="url"]')) urlError(root.querySelector("[data-editor-popover]"));
    const source = el.matches(".editor__source");
    const surface = el.matches("[data-editor-surface]");
    if (source) typed(root);
    if (surface) sync(root);
    if (source || surface) count(root);
  });

  document.addEventListener("selectionchange", () => {
    const active = document.activeElement;
    const root = rootOf(active);
    if (!root) return;
    if (root.hasAttribute("data-editor-cursors")) reportCaret(root);
    if (active.matches("[data-editor-surface]") && within(root, "*")) {
      root._edRange = document.getSelection().getRangeAt(0).cloneRange(); // where a picker writes, once focus has left
    }
    if (active.matches("[data-editor-surface], .editor__source")) reflect(root);
  });

  const SHORTCUTS = { b: "bold", i: "italic", k: "link" };

  document.addEventListener("keydown", (ev) => {
    const target = ev.target;
    if (!(target instanceof Element)) return;
    const root = rootOf(target);
    if (!root) return;

    // An open Select list in the toolbar or the dialog took the key first (it closed, or it picked).
    if ((ev.key === "Escape" || ev.key === "Enter") && ev.defaultPrevented) return;
    // Escape in the text lets the next Tab leave it; any other key takes that back.
    const free = root._edTabLeaves;
    if (!["Tab", "Shift"].includes(ev.key)) root._edTabLeaves = false;
    if (ev.key === "Escape") {
      if (root._edDialog) {
        ev.preventDefault();
        ev.stopPropagation();
        closeDialog(root, true);
      } else if (root.classList.contains("editor--fullscreen")) {
        ev.preventDefault();
        ev.stopPropagation();
        fullscreen(root, false);
      } else {
        root._edTabLeaves = target.matches(".editor__source, [data-editor-surface]");
        // In a dialog the first Escape only frees Tab from the table; the next one closes the dialog.
        const bubble = bubbleOf(root);
        if (!free && (!bubble || bubble.hidden) && target.closest("dialog[open]") && inTable(root, target)) {
          ev.preventDefault();
        }
      }
      return;
    }
    if (ev.key === "Enter" && root._edDialog && target.closest("[data-editor-dialog]")) {
      // The dialog is not a <form> (it sits inside the page's), so Enter is handled here.
      ev.preventDefault();
      ev.stopPropagation();
      if (!ev.repeat) submitDialog(root); // not the held Enter that picked "Link" from the `/` list
      return;
    }
    if (!editable(root)) return;

    const inSurface = target.matches("[data-editor-surface]");
    const inSource = target.matches(".editor__source");
    if (!inSurface && !inSource) return;
    // The HTML view of html mode is a plain textarea: no Markdown shortcuts or list handling there.
    if (inSource && isHtml(root)) return;
    const mod = ev.ctrlKey || ev.metaKey;
    if (mod && ev.shiftKey && ev.key.toLowerCase() === "v") {
      // Paste as plain text, as everywhere else. The mark holds only for
      // the paste this keystroke makes: a keystroke with nothing on the
      // clipboard fires no paste, and must not change the next one.
      root._edPlainPasteAt = performance.now();
      return;
    }
    if (mod && !ev.altKey) {
      const k = ev.key.toLowerCase();
      let cmd = SHORTCUTS[k] ?? "";
      if (k === "u" && inSurface) cmd = "underline";
      if (!isHtml(root)) {
        if (k === "z") cmd = ev.shiftKey ? "redo" : "undo";
        if (k === "y") cmd = "redo";
      }
      if (cmd) {
        ev.preventDefault();
        if (cmd === "link") openDialog(root, "link", root.querySelector('[data-editor-cmd="link"]'), true);
        else if (inSurface) execute(root, cmd);
        else runMarkdown(root, cmd);
        return;
      }
    }
    if (mod || ev.defaultPrevented) return;
    if (inSource) markdownKey(root, target, ev);
    else if (ev.key === "Tab" && !ev.altKey) cellTab(root, ev);
  });

  document.addEventListener("paste", (ev) => {
    const target = ev.target;
    if (!(target instanceof Element)) return;
    const root = rootOf(target);
    if (!root) return;
    const data = ev.clipboardData;
    if (!data) return;
    // A copy from a spreadsheet or a word processor carries the text, its
    // formatting (html or rtf) and a picture of it: the text is what was
    // meant. A file copied in the Finder carries only its name as plain
    // text, and a copied image or a screenshot no text at all: those upload.
    const types = Array.from(data.types ?? []);
    const formatted = data.getData("text/plain").trim() !== "" &&
      (types.includes("text/html") || types.includes("text/rtf"));
    if (!formatted && data.files?.length && uploadFiles(root, data.files)) {
      ev.preventDefault();
      return;
    }
    if (!target.matches("[data-editor-surface]")) return;
    const plain = performance.now() - (root._edPlainPasteAt ?? -Infinity) < 1000;
    root._edPlainPasteAt = undefined;
    ev.preventDefault();
    const html = data.getData("text/html");
    if (!plain && html) {
      insertHtml(sanitise(html, root));
    } else {
      document.execCommand("insertText", false, data.getData("text/plain"));
    }
    sync(root);
    count(root);
  });

  document.addEventListener("dragover", (ev) => {
    const root = rootOf(ev.target);
    if (root && root.getAttribute("data-editor-upload") && ev.dataTransfer?.types?.includes("Files")) {
      ev.preventDefault();
    }
  });

  document.addEventListener("drop", (ev) => {
    const root = rootOf(ev.target);
    if (!root) return;
    const files = ev.dataTransfer?.files;
    if (files?.length && uploadFiles(root, files)) ev.preventDefault();
  });

  document.addEventListener("focusout", (ev) => {
    const root = rootOf(ev.target);
    if (root) root._edTabLeaves = false;
  });

  document.addEventListener("focusin", (ev) => {
    const root = rootOf(ev.target);
    if (root && root._edDialog && !root.querySelector("[data-editor-popover]")?.contains(ev.target)) {
      closeDialog(root, false);
    }
  });

  globalThis.uiInit(SEL, init);
})();
