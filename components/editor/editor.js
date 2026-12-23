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
 * Events: `editor:upload` (`detail: { file, url }`) on the root after a
 * stored image was inserted.
 *
 * The Split view, the bubble toolbar, upload progress, autosave and other
 * people's cursors have their own section further down (see its header).
 *
 * Wording: everything this script says or inserts is read from the label
 * attributes on the root (Editor({ labels }) renders them); the English
 * beside each read is only for hand-written markup that left one out.
 * `{…}` in a label is a value filled in here.
 */
(() => {
  const SEL = "[data-editor]";
  /** A label the template rendered on the root, else the English fallback. */
  const say = (root, name, fallback) => root?.getAttribute?.(name) || fallback;
  /** `{key}` placeholders of a label replaced by their values. */
  const fill = (text, values) =>
    text.replace(/\{(\w+)\}/g, (all, key) => Object.hasOwn(values, key) ? String(values[key]) : all);
  const isHtml = (root) => root.getAttribute("data-editor-mode") === "html";
  const sourceOf = (root) => root.querySelector("textarea.editor__source");
  const surfaceOf = (root) => root.querySelector("[data-editor-surface]");
  const rootOf = (el) => el?.closest?.(SEL);
  const motion = () => globalThis.uiMotion;
  const editable = (root) => {
    const ta = sourceOf(root);
    return !!ta && !ta.disabled;
  };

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
    const pre = s > 0 && v[s - 1] !== "\n" ? "\n\n" : s > 0 && v.slice(0, s).endsWith("\n\n") ? "" : s > 0 ? "\n" : "";
    const post = e < v.length && v[e] !== "\n" ? "\n\n" : "";
    replace(ta, s, e, pre + text + post, pre.length + selStart, pre.length + selEnd);
  }

  /** Run a change as one undo step; the typing after it starts a new one. */
  function step(root, ta, fn) {
    record(root, ta, true);
    fn();
    history(root).at = 0;
  }

  function markdown(root, ta, cmd) {
    step(root, ta, () => command(root, ta, cmd));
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
    if (top && top.v === ta.value) {
      h.at = now;
      return;
    }
    if (!force && h.undo.length && now - h.at < 700) {
      h.at = now;
      return;
    }
    h.undo.push(snap(ta));
    if (h.undo.length > 200) h.undo.shift();
    h.redo.length = 0;
    h.at = now;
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
  /** Enter continues a list item, Tab indents one (or hops table cells). */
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
    if (ev.key !== "Tab") return;
    const [ls, le] = lineRange(ta);
    const line = v.slice(ls, le);
    if (line.includes("|") && s === ta.selectionEnd) {
      // Hop between table cells (a pipe that ends a line is not a cell).
      const pipes = [];
      for (let i = 0; i < v.length; i++) if (v[i] === "|" && v[i + 1] !== "\n" && i + 1 < v.length) pipes.push(i);
      const next = ev.shiftKey ? pipes.filter((p) => p < s - 1).slice(-2)[0] : pipes.find((p) => p >= s);
      if (next === undefined) return;
      ev.preventDefault();
      const at = next + (v[next + 1] === " " ? 2 : 1);
      ta.setSelectionRange(at, at);
      return;
    }
    const lines = line.split("\n");
    if (!lines.some((l) => LIST_LINE.test(l))) return;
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
    root.querySelectorAll("[data-editor-view]").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.getAttribute("data-editor-view") === (on ? "preview" : "write")));
    });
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
    surface.innerHTML = markup;
    surface.querySelectorAll('input[type="checkbox"]').forEach((box) => markBox(box, root));
    markMentions(surface);
    sync(root);
    count(root);
  }

  const inSource = (root) => root.getAttribute("data-editor-view") === "source";

  /** The Visual / HTML buttons, and the tools that only make sense on the surface. */
  function showSource(root, on) {
    if (on) root.setAttribute("data-editor-view", "source");
    else root.removeAttribute("data-editor-view");
    root.querySelectorAll("[data-editor-view]").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.getAttribute("data-editor-view") === (on ? "source" : "visual")));
    });
    root.querySelectorAll(".editor__toolbar :is([data-editor-cmd], [data-editor-level])").forEach((tool) => {
      // Remember what was already disabled, so leaving the view only frees the rest.
      if (on) {
        if (tool.disabled) tool.setAttribute("data-editor-was-disabled", "");
        tool.disabled = true;
      } else {
        tool.disabled = tool.hasAttribute("data-editor-was-disabled");
        tool.removeAttribute("data-editor-was-disabled");
      }
      if (tool.matches(".select__native")) tool.dispatchEvent(new CustomEvent("select:refresh", { bubbles: true }));
    });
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
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(ev.key) || ev.altKey || ev.ctrlKey || ev.metaKey) return;
    if (el.getAttribute("aria-expanded") === "true") return; // an open Select keeps its keys
    const items = barItems(bar);
    const i = items.indexOf(el);
    if (i < 0) return;
    const rtl = getComputedStyle(bar).direction === "rtl";
    const step = (ev.key === "ArrowRight") !== rtl ? 1 : -1;
    const next = ev.key === "Home" ? 0 : ev.key === "End" ? items.length - 1 : (i + step + items.length) % items.length;
    ev.preventDefault();
    items[next].focus();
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
      const cfg = document.body?.dataset ?? {};
      const headers = {
        "content-type": "application/x-www-form-urlencoded",
        [cfg.swapHeader || "rapid-swap"]: "1",
      };
      const token = cookie(cfg.csrfCookie || "csrf");
      if (token) headers[cfg.csrfHeader || "x-csrf-token"] = decodeURIComponent(token);
      root.setAttribute("aria-busy", "true");
      message(root, say(root, "data-label-sanitizing", "Checking the HTML…"));
      try {
        const res = await fetch(action, {
          method: "POST",
          headers,
          body: new URLSearchParams({ html: raw }).toString(),
          credentials: "same-origin",
          // A redirect (an expired session's sign-in page) is not an answer.
          redirect: "error",
        });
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
    sourceOf(root)?.focus();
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

  function sync(root) {
    const ta = sourceOf(root);
    const surface = surfaceOf(root);
    // In the HTML view the textarea is what the person is editing: nothing overwrites it.
    if (ta && surface && root.getAttribute("data-editor-view") !== "source") {
      clean(surface);
      // Task-list checkboxes carry contenteditable="false" while editing; the submitted HTML does not need it.
      const copy = surface.cloneNode(true);
      // An upload's placeholder is never part of the text; an image that just arrived loses its fade.
      copy.querySelectorAll(".editor__upload").forEach((el) => el.remove());
      copy.querySelectorAll(".is-arriving").forEach((el) => {
        el.classList.remove("is-arriving");
        if (!el.classList.length) el.removeAttribute("class");
      });
      copy.querySelectorAll("[contenteditable]").forEach((el) => el.removeAttribute("contenteditable"));
      // Empty paragraphs and line breaks are no text: a required editor
      // that holds only them is empty, as its textarea must say.
      const blank = !copy.textContent.trim() && !copy.querySelector("img, table, hr, input, video, iframe");
      ta.value = blank ? "" : copy.innerHTML;
      ta.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }

  const blockOf = () => String(document.queryCommandValue("formatBlock") || "").toLowerCase().replace(/[<>]/g, "");
  const INLINE = { bold: "bold", italic: "italic", underline: "underline", strike: "strikeThrough" };
  const LIST = { ul: "insertUnorderedList", ol: "insertOrderedList" };
  const BLOCK = { heading: "h2", quote: "blockquote", code: "pre" };
  const LAYOUT = {
    alignLeft: "justifyLeft",
    alignCenter: "justifyCenter",
    alignRight: "justifyRight",
    indent: "indent",
    outdent: "outdent",
  };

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
          const keep = ALLOWED[tag].includes(a.name) &&
            (!/^(href|src)$/.test(a.name) || safeUrl(a.value)) &&
            (a.name !== "type" || a.value === "checkbox") &&
            (a.name !== "align" || /^(left|center|right|justify)$/i.test(a.value)) &&
            (a.name !== "class" || /^(task-list|language-[\w-]+|mention)$/.test(a.value)) &&
            (a.name !== "data-mention-id" || MENTION_ID.test(a.value));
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
      for (let i = 0; i < row.children.length; i++) {
        const td = document.createElement("td");
        td.innerHTML = "<br>";
        copy.append(td);
      }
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

  function execute(root, cmd, arg) {
    const surface = surfaceOf(root);
    if (!surface || surface.getAttribute("contenteditable") !== "true") return;
    surface.focus();
    if (INLINE[cmd]) document.execCommand(INLINE[cmd]);
    else if (LIST[cmd]) document.execCommand(LIST[cmd]);
    else if (LAYOUT[cmd]) document.execCommand(LAYOUT[cmd]);
    else if (BLOCK[cmd]) {
      // Toggle: the same block format again returns to a paragraph.
      document.execCommand("formatBlock", false, blockOf() === BLOCK[cmd] ? "<p>" : `<${BLOCK[cmd]}>`);
    } else if (cmd === "level") {
      document.execCommand("formatBlock", false, `<${arg}>`);
    } else if (cmd === "undo" || cmd === "redo") {
      document.execCommand(cmd);
    } else if (cmd === "task") {
      taskList(root);
    } else if (cmd === "table") {
      insertHtml(tableHtml(3, 2));
    } else if (cmd === "hr") {
      document.execCommand("insertHorizontalRule");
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
      press("bold", state("bold"));
      press("italic", state("italic"));
      press("underline", state("underline"));
      press("strike", state("strikeThrough"));
      press("ul", state("insertUnorderedList") && !within(root, "ul.task-list"));
      press("ol", state("insertOrderedList"));
      press("task", !!within(root, "ul.task-list"));
      press("alignLeft", state("justifyLeft"));
      press("alignCenter", state("justifyCenter"));
      press("alignRight", state("justifyRight"));
      press("heading", block === "h2");
      press("quote", block === "blockquote");
      press("code", block === "pre");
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

  function openDialog(root, cmd, trigger) {
    const pop = root.querySelector("[data-editor-popover]");
    if (!pop) return;
    motion()?.cancelExit?.(pop);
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

    const state = { cmd, trigger, range: null, anchor: null };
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
    pop.style.setProperty("--editor-popover-x", `${Math.round(x)}px`);
    pop.style.setProperty("--editor-popover-top", `${(toolbar?.offsetHeight ?? 36) + 4}px`);
    focusTarget(cmd === "codeblock" ? fields.lang : fields.url)?.focus();
  }

  function closeDialog(root, refocus) {
    const pop = root.querySelector("[data-editor-popover]");
    const state = root._edDialog;
    root._edDialog = null;
    if (!pop || pop.hidden) return;
    const done = () => {
      pop.hidden = true;
    };
    const m = motion();
    if (m?.exit) m.exit(pop, done);
    else done();
    if (refocus) (state?.trigger ?? sourceOf(root))?.focus();
  }

  function submitDialog(root) {
    const state = root._edDialog;
    const pop = root.querySelector("[data-editor-popover]");
    if (!state || !pop) return;
    const val = (k) => pop.querySelector(`[data-editor-field="${k}"]`)?.value.trim() ?? "";
    const url = val("url");
    const text = val("text");
    const lang = val("lang");
    const { cmd } = state;
    if (cmd !== "codeblock" && !url) {
      pop.querySelector('[data-editor-field="url"]')?.focus();
      return;
    }
    root._edDialog = null;
    const m = motion();
    const done = () => {
      pop.hidden = true;
    };
    if (m?.exit) m.exit(pop, done);
    else done();

    if (isHtml(root)) {
      const surface = surfaceOf(root);
      surface?.focus();
      const sel = document.getSelection();
      if (state.range && sel) {
        sel.removeAllRanges();
        sel.addRange(state.range);
      }
      if (cmd === "link") {
        if (state.anchor) {
          state.anchor.setAttribute("href", url);
          if (text) state.anchor.textContent = text;
        } else if (sel && !sel.isCollapsed && !text) {
          document.execCommand("createLink", false, url);
        } else {
          const a = document.createElement("a");
          a.href = url;
          a.textContent = text || url;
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
      const label = text || (cmd === "image" ? "" : url);
      const md = `${cmd === "image" ? "!" : ""}[${label}](${url})`;
      replace(ta, s, e, md, md.length, md.length);
    });
  }

  /* ---------------------------------------------------------- upload */
  // The value is everything after the first "=" (a token may hold more).
  const cookie = (name) => {
    const found = document.cookie.split("; ").find((c) => c.startsWith(`${name}=`));
    return found ? found.slice(name.length + 1) : "";
  };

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
        img.addEventListener("animationend", () => {
          img.classList.remove("is-arriving");
          if (!img.classList.length) img.removeAttribute("class");
        }, { once: true });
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
    for (const [key, value] of Object.entries(requestHeaders())) xhr.setRequestHeader(key, value);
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
      if (!url || !safeUrl(url)) fail(say(root, "data-label-upload-no-url", "Upload failed: no URL returned"));
      else settle(url);
    });
    const broken = () => fail(say(root, "data-label-upload-failed", "Upload failed"));
    xhr.addEventListener("error", broken);
    xhr.addEventListener("abort", broken);
    xhr.addEventListener("timeout", broken);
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

  /* ------------------------------------------------------- status bar */
  function count(root) {
    const slot = root.querySelector("[data-editor-count]");
    if (!slot) return;
    const text = isHtml(root) ? surfaceOf(root)?.textContent ?? "" : sourceOf(root)?.value ?? "";
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    const chars = text.length;
    const max = Number(root.getAttribute("data-editor-max") || 0);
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
    else (isHtml(root) ? surfaceOf(root) : sourceOf(root))?.focus();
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
  const DIALOG_CMDS = new Set(["codeblock", "image", "link"]);
  const SLASH_PREFIX = { h1: "# ", h2: "## ", h3: "### ", quote: "> ", ul: "- ", ol: "1. ", task: "- [ ] " };

  /** A mention chip is one unit in the editing surface, not text to edit. */
  function markMentions(scope) {
    scope?.querySelectorAll("a.mention[data-mention-id]").forEach((a) => a.setAttribute("contenteditable", "false"));
  }

  /** The current line's block prefix replaced by `prefix`; the caret at the line's end. */
  function linePrefix(ta, prefix) {
    const v = ta.value;
    const s = ta.selectionStart;
    const ls = v.lastIndexOf("\n", s - 1) + 1;
    let le = v.indexOf("\n", s);
    if (le === -1) le = v.length;
    const out = prefix + v.slice(ls, le).replace(STRIP_LINE, "$1");
    replace(ta, ls, le, out, out.length, out.length);
  }

  function suggestMarkdown(root, ta, d) {
    if (d.trigger === "/") {
      const cmd = d.value;
      step(root, ta, () => {
        replace(ta, d.start, d.end, "", 0, 0);
        if (SLASH_PREFIX[cmd]) linePrefix(ta, SLASH_PREFIX[cmd]);
        else if (!DIALOG_CMDS.has(cmd)) command(root, ta, cmd);
      });
      if (DIALOG_CMDS.has(cmd)) openDialog(root, cmd, null);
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
    const range = globalThis.uiSuggest?.range(d);
    if (!surface || !range) return;
    surface.focus();
    const sel = document.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    if (d.trigger === "/") {
      const cmd = d.value;
      document.execCommand("delete");
      if (DIALOG_CMDS.has(cmd)) openDialog(root, cmd, null);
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
   * bar (`[data-editor-save-text]`, `[data-editor-save-live]`,
   * `[data-editor-save-retry]`), `[data-editor-cursors]` (a live channel)
   * with `[data-editor-cursors-layer]` and
   * `template[data-editor-cursor-template]`.
   *
   * Events: `editor:saved` (`detail: { value }`) and `editor:save-error`
   * (`detail: { status }`) on the root; `editor:caret` (`detail: { start,
   * end }`, text offsets) whenever the person's own caret moves in an
   * editor that shows other people's.
   * ================================================================== */

  /** The swap and CSRF headers every request of the editor's own carries (read from `<body data-*>`). */
  function requestHeaders(extra) {
    const cfg = document.body?.dataset ?? {};
    const headers = { [cfg.swapHeader || "rapid-swap"]: "1", ...extra };
    const token = cookie(cfg.csrfCookie || "csrf");
    if (token) {
      try {
        headers[cfg.csrfHeader || "x-csrf-token"] = decodeURIComponent(token);
      } catch {
        headers[cfg.csrfHeader || "x-csrf-token"] = token;
      }
    }
    return headers;
  }

  /** A urlencoded POST of `fields` to `action`; resolves to the Response, throws on a network error or a redirect. */
  function post(action, fields) {
    return fetch(action, {
      method: "POST",
      headers: requestHeaders({ "content-type": "application/x-www-form-urlencoded" }),
      body: new URLSearchParams(fields).toString(),
      credentials: "same-origin",
      // A redirect (an expired session's sign-in page) is not an answer.
      redirect: "error",
    });
  }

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
    root.querySelectorAll("[data-editor-view]").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.getAttribute("data-editor-view") === "split"));
    });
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
    box.style.setProperty("--editor-split-extra", `${Math.round(Math.max(srcMax, outMax))}px`);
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
    globalThis.uiFloat?.place({ getBoundingClientRect: () => rect }, bar, { side: "top", align: "center", offset: 8 });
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
      motion()?.cancelExit?.(bar);
      bar.hidden = false;
      globalThis.uiLayer?.open(bar, {
        close: () => hideBubble(root, true),
        inside: [isHtml(root) ? surfaceOf(root) : sourceOf(root)],
      });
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
    if (!fromLayer) globalThis.uiLayer?.closed(bar);
    bubbles.get(root)?.();
    bubbles.delete(root);
    const done = () => {
      bar.hidden = true;
    };
    const m = motion();
    if (m?.exit) m.exit(bar, done);
    else done();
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
    const tool = ev.target instanceof Element ? ev.target.closest("[data-editor-bubble] [data-editor-cmd]") : null;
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
    const text = isHtml(root) ? surfaceOf(root) : sourceOf(root);
    if (ev.key === "Escape") {
      ev.preventDefault();
      ev.stopPropagation();
      hideBubble(root);
      text?.focus({ preventScroll: true });
      return;
    }
    if (ev.key === "ArrowRight" || ev.key === "ArrowLeft" || ev.key === "Home" || ev.key === "End") {
      const buttons = [...bar.querySelectorAll("button:not(:disabled)")];
      const i = buttons.indexOf(target.closest("button"));
      const rtl = getComputedStyle(bar).direction === "rtl";
      const step = (ev.key === "ArrowRight") !== rtl ? 1 : -1;
      const next = ev.key === "Home"
        ? 0
        : ev.key === "End"
        ? buttons.length - 1
        : (i + step + buttons.length) % buttons.length;
      ev.preventDefault();
      buttons[next]?.focus();
    }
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
    el.setAttribute("data-state", state);
    const words = SAVE_WORDS[state] ? say(root, ...SAVE_WORDS[state]) : "";
    const text = el.querySelector("[data-editor-save-text]");
    if (text) text.textContent = words;
    const retry = el.querySelector("[data-editor-save-retry]");
    if (retry) retry.hidden = state !== "error";
    const live = el.querySelector("[data-editor-save-live]");
    if (live) live.textContent = state === "saved" || state === "error" ? words : "";
  }

  function scheduleSave(root) {
    if (!root.getAttribute("data-editor-autosave") || !editable(root)) return;
    const st = saveOf(root);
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
      saveState(root, "saved");
      return;
    }
    st.inflight = true;
    saveState(root, "saving");
    let status = 0;
    try {
      const res = await post(action, { [ta.name || "text"]: value });
      status = res.status;
      if (!res.ok) throw new Error(String(res.status));
    } catch {
      st.inflight = false;
      if (saves.get(root) !== st) return;
      saveState(root, "error");
      root.dispatchEvent(new CustomEvent("editor:save-error", { bubbles: true, detail: { status } }));
      return;
    }
    st.inflight = false;
    if (saves.get(root) !== st) return;
    st.saved = value;
    root.dispatchEvent(new CustomEvent("editor:saved", { bubbles: true, detail: { value } }));
    if (st.again || ta.value !== value) {
      st.again = false;
      scheduleSave(root);
    } else saveState(root, "saved");
  }

  document.addEventListener("click", (ev) => {
    const retry = ev.target instanceof Element ? ev.target.closest("[data-editor-save-retry]") : null;
    if (!retry) return;
    ev.preventDefault();
    const root = rootOf(retry);
    if (root) save(root);
  });

  /* --- an upload that failed: its placeholder goes on request */
  document.addEventListener("click", (ev) => {
    const remove = ev.target instanceof Element ? ev.target.closest("[data-editor-upload-remove]") : null;
    if (!remove) return;
    ev.preventDefault();
    const holder = remove.closest(".editor__upload");
    const root = rootOf(remove);
    const done = () => {
      holder?.remove();
      if (root && isHtml(root)) sync(root);
    };
    const m = motion();
    if (m?.exit) m.exit(holder, done);
    else done();
    (root && (isHtml(root) ? surfaceOf(root) : sourceOf(root)))?.focus({ preventScroll: true });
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
    const text = isHtml(root) ? surfaceOf(root) : sourceOf(root);
    if (!text) return;
    // The layer covers the text's padding box, so a marker scrolled out of it is clipped.
    layer.style.setProperty("--editor-cursors-top", `${text.offsetTop + text.clientTop}px`);
    layer.style.setProperty("--editor-cursors-left", `${text.offsetLeft + text.clientLeft}px`);
    layer.style.setProperty("--editor-cursors-width", `${text.clientWidth}px`);
    layer.style.setProperty("--editor-cursors-height", `${text.clientHeight}px`);
    const length = isHtml(root) ? textNodes(text).reduce((n, t) => n + t.length, 0) : text.value.length;
    for (const peer of map.values()) {
      const start = Math.min(length, peer.start);
      const boxes = peerBoxes(root, layer, start, Math.min(length, peer.end));
      if (!boxes) continue;
      const caret = peer.el.querySelector("[data-editor-cursor-caret]");
      caret?.style.setProperty("--cursor-x", `${Math.round(boxes.caret.x)}px`);
      caret?.style.setProperty("--cursor-y", `${Math.round(boxes.caret.y)}px`);
      caret?.style.setProperty("--cursor-h", `${Math.round(boxes.caret.h)}px`);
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
        el.style.setProperty("--sel-x", `${Math.round(r.x)}px`);
        el.style.setProperty("--sel-y", `${Math.round(r.y)}px`);
        el.style.setProperty("--sel-w", `${Math.max(1, Math.round(r.w))}px`);
        el.style.setProperty("--sel-h", `${Math.round(r.h)}px`);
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
    const live = globalThis.uiLive;
    const tpl = root.querySelector("template[data-editor-cursor-template]");
    const layer = root.querySelector("[data-editor-cursors-layer]");
    if (!tpl || !layer || !live) return;
    let map = peers.get(root);
    if (!map) peers.set(root, map = new Map());
    const list = Array.isArray(data) ? data : Array.isArray(data?.cursors) ? data.cursors : [data];
    for (const c of list) {
      const id = live.value(c, "id");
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
      live.fill(el, c);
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
  document.addEventListener("selectionchange", () => {
    const root = rootOf(document.activeElement);
    if (root?.hasAttribute("data-editor-cursors")) reportCaret(root);
  });

  /* --- what typing sets off */
  document.addEventListener("input", (ev) => {
    const el = ev.target;
    if (!(el instanceof Element) || !el.matches(".editor__source")) return;
    const root = rootOf(el);
    if (!root) return;
    if (root.hasAttribute("data-editor-autosave")) scheduleSave(root);
    const state = splits.get(root);
    if (state && splitOn(root)) {
      remeasure(root);
      clearTimeout(state.timer);
      state.timer = setTimeout(() => renderPreview(root), PREVIEW_DELAY);
    }
    if (root.hasAttribute("data-editor-cursors")) placeAllPeers();
  });

  // A form reset puts the text back as rendered: that is the saved state now,
  // and the preview follows it.
  document.addEventListener("reset", (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    setTimeout(() => {
      if (event.defaultPrevented) return;
      form.querySelectorAll(SEL).forEach((root) => {
        const st = saves.get(root);
        if (st) {
          clearTimeout(st.timer);
          saves.delete(root);
          saveState(root, "idle");
        }
        if (splitOn(root)) renderPreview(root);
        if (bubbleOf(root)) hideBubble(root);
        placePeers(root);
      });
    }, 0);
  });

  /** Set up what this section needs on an editor: its live channel. */
  function initExtras(root) {
    const channel = root.getAttribute("data-editor-cursors");
    if (channel) globalThis.uiLive?.connect(channel);
    if (root.hasAttribute("data-editor-autosave")) saveOf(root);
  }

  /* ------------------------------------------------------------- init */
  function init(root) {
    if (root.hasAttribute("data-editor-ready")) return;
    root.setAttribute("data-editor-ready", "");
    const ta = sourceOf(root);
    const surface = surfaceOf(root);
    if (isHtml(root) && surface && ta) {
      surface.innerHTML = ta.value;
      surface.querySelectorAll('input[type="checkbox"]').forEach((box) => markBox(box, root));
      markMentions(surface);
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
    if (bar) rove(bar);
  }

  // A form reset puts the textarea back to what the server rendered: the
  // html surface shows that again (trusted as the initial value is), in
  // the Visual view.
  document.addEventListener("reset", (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    setTimeout(() => {
      if (event.defaultPrevented) return;
      form.querySelectorAll(SEL).forEach((root) => {
        const ta = sourceOf(root);
        if (!ta) return;
        if (isHtml(root)) {
          if (inSource(root)) showSource(root, false);
          load(root, ta.value);
        } else count(root);
      });
    }, 0);
  });

  /* ----------------------------------------------------------- events */
  document.addEventListener("click", (ev) => {
    const target = ev.target;
    if (!(target instanceof Element)) return;

    const tableBtn = target.closest("[data-editor-table]");
    if (tableBtn) {
      ev.preventDefault();
      const root = rootOf(tableBtn);
      if (root) tableOp(root, tableBtn.getAttribute("data-editor-table"));
      return;
    }

    const cancel = target.closest("[data-editor-dialog-cancel]");
    if (cancel) {
      ev.preventDefault();
      const root = rootOf(cancel);
      if (root) closeDialog(root, true);
      return;
    }

    const fs = target.closest("[data-editor-fullscreen]");
    if (fs) {
      ev.preventDefault();
      const root = rootOf(fs);
      if (root) fullscreen(root);
      return;
    }

    const tool = target.closest("[data-editor-cmd]");
    if (tool) {
      ev.preventDefault();
      const root = rootOf(tool);
      if (!root || !editable(root) || tool.disabled) return;
      const cmd = tool.getAttribute("data-editor-cmd");
      if (root._edDialog) closeDialog(root, false);
      if (cmd === "link" || cmd === "image" || cmd === "codeblock") {
        openDialog(root, cmd, tool);
        return;
      }
      if (isHtml(root)) execute(root, cmd);
      else {
        const ta = sourceOf(root);
        if (!ta) return;
        if (cmd === "undo" || cmd === "redo") travel(root, ta, cmd === "undo");
        else markdown(root, ta, cmd);
        reflect(root);
      }
      return;
    }

    const view = target.closest("[data-editor-view]");
    if (view) {
      ev.preventDefault();
      const root = rootOf(view);
      if (root) {
        if (root._edDialog) closeDialog(root, false);
        if (isHtml(root)) sourceView(root, view.getAttribute("data-editor-view") === "source");
        else if (view.getAttribute("data-editor-view") === "split") split(root);
        else preview(root, view.getAttribute("data-editor-view") === "preview");
      }
      return;
    }

    // A task-list checkbox toggles its `checked` attribute so the mirrored HTML carries it.
    const box = target.closest('[data-editor-surface] input[type="checkbox"]');
    if (box) {
      const root = rootOf(box);
      if (!root || !editable(root)) return;
      if (box.hasAttribute("checked")) box.removeAttribute("checked");
      else box.setAttribute("checked", "");
      box.checked = box.hasAttribute("checked");
      sync(root);
      return;
    }

    // Outside click closes an open popover form.
    document.querySelectorAll(SEL).forEach((root) => {
      if (root._edDialog && !root.querySelector("[data-editor-popover]")?.contains(target)) closeDialog(root, false);
    });
  });

  document.addEventListener("click", (ev) => {
    const ok = ev.target instanceof Element ? ev.target.closest("[data-editor-dialog-ok]") : null;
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
    if (el.matches("[data-editor-surface]")) sync(root);
    if (el.matches("[data-editor-surface], .editor__source")) count(root);
  });

  document.addEventListener("selectionchange", () => {
    const active = document.activeElement;
    const root = rootOf(active);
    if (root && (active?.matches("[data-editor-surface], .editor__source"))) reflect(root);
  });

  document.addEventListener("keydown", (ev) => {
    const target = ev.target;
    if (!(target instanceof Element)) return;
    const root = rootOf(target);
    if (!root) return;

    // An open Select list in the toolbar or the dialog took the key first (it closed, or it picked).
    if ((ev.key === "Escape" || ev.key === "Enter") && ev.defaultPrevented) return;
    if (ev.key === "Escape") {
      if (root._edDialog) {
        ev.preventDefault();
        ev.stopPropagation();
        closeDialog(root, true);
      } else if (root.classList.contains("editor--fullscreen")) {
        ev.preventDefault();
        ev.stopPropagation();
        fullscreen(root, false);
      }
      return;
    }
    if (ev.key === "Enter" && root._edDialog && target.closest("[data-editor-dialog]")) {
      // The dialog is not a <form> (it sits inside the page's), so Enter is handled here.
      ev.preventDefault();
      ev.stopPropagation();
      submitDialog(root);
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
      let cmd = k === "b" ? "bold" : k === "i" ? "italic" : k === "k" ? "link" : "";
      if (k === "u" && inSurface) cmd = "underline";
      if (!isHtml(root)) {
        if (k === "z") cmd = ev.shiftKey ? "redo" : "undo";
        if (k === "y") cmd = "redo";
      }
      if (cmd) {
        ev.preventDefault();
        if (cmd === "link") {
          openDialog(root, "link", root.querySelector('[data-editor-cmd="link"]'));
        } else if (inSurface) execute(root, cmd);
        else {
          const ta = sourceOf(root);
          if (!ta) return;
          if (cmd === "undo" || cmd === "redo") travel(root, ta, cmd === "undo");
          else markdown(root, ta, cmd);
          reflect(root);
        }
        return;
      }
    }
    if (inSource && !mod) markdownKey(root, target, ev);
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

  document.addEventListener("focusin", (ev) => {
    const root = rootOf(ev.target);
    if (root && root._edDialog && !root.querySelector("[data-editor-popover]")?.contains(ev.target)) {
      closeDialog(root, false);
    }
  });

  globalThis.uiInit(SEL, init);
  globalThis.uiInit(SEL, initExtras);
})();
