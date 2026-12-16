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
    } else {
      // No server preview: say so, and show the source as written.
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
  }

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
      copy.querySelectorAll("[contenteditable]").forEach((el) => el.removeAttribute("contenteditable"));
      ta.value = copy.innerHTML;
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
        if (!(tag in ALLOWED) || (tag === "input" && child.getAttribute("type") !== "checkbox")) {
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

  function upload(root, file) {
    const action = root.getAttribute("data-editor-upload");
    if (!action || !file || !file.type.startsWith("image/")) return false;
    const html = isHtml(root);
    const ta = sourceOf(root);
    const name = file.name || say(root, "data-label-upload-name", "image");
    const uploading = fill(say(root, "data-label-uploading", "Uploading {name}…"), { name });
    message(root, "");
    let marker;
    if (html) {
      const surface = surfaceOf(root);
      surface?.focus();
      // Each placeholder carries its own token: with two images dropped at
      // once, the second lookup found the first placeholder, both uploads
      // settled on it and the other stayed "Uploading…" for good.
      const token = String(++uploads);
      marker = document.createElement("img");
      marker.alt = uploading;
      marker.setAttribute("data-editor-uploading", token);
      insertHtml(marker.outerHTML);
      marker = surface?.querySelector(`img[data-editor-uploading="${token}"]`);
      sync(root);
    } else if (ta) {
      marker = `![${uploading}]()`;
      step(root, ta, () => replace(ta, ta.selectionStart, ta.selectionEnd, marker, marker.length, marker.length));
    }
    const cfg = document.body?.dataset ?? {};
    // The swap header asks a rAPId route for the bare reply, not a whole document.
    const headers = { [cfg.swapHeader || "rapid-swap"]: "1" };
    const token = cookie(cfg.csrfCookie || "csrf");
    if (token) headers[cfg.csrfHeader || "x-csrf-token"] = decodeURIComponent(token);
    const body = new FormData();
    body.append("file", file, name);
    const settle = (url) => {
      if (html) {
        if (!marker?.isConnected) return;
        if (url) {
          marker.src = url;
          marker.alt = name;
          marker.removeAttribute("data-editor-uploading");
        } else marker.remove();
        sync(root);
      } else if (ta) {
        const at = ta.value.indexOf(marker);
        if (at === -1) return;
        const s = ta.selectionStart;
        const e = ta.selectionEnd;
        const out = url ? `![${name}](${url})` : "";
        ta.value = ta.value.slice(0, at) + out + ta.value.slice(at + marker.length);
        const shift = out.length - marker.length;
        ta.setSelectionRange(s > at ? Math.max(at, s + shift) : s, e > at ? Math.max(at, e + shift) : e);
        ta.dispatchEvent(new Event("input", { bubbles: true }));
      }
      if (url) root.dispatchEvent(new CustomEvent("editor:upload", { bubbles: true, detail: { file, url } }));
    };
    fetch(action, { method: "POST", body, headers, credentials: "same-origin" })
      .then((r) => {
        if (r.ok) return r.text();
        const refused = say(root, "data-label-upload-failed-status", "Upload failed ({status})");
        throw new Error(fill(refused, { status: r.status }));
      })
      .then((text) => {
        const url = text.trim().split("\n")[0];
        if (!url || !safeUrl(url)) {
          throw new Error(say(root, "data-label-upload-no-url", "Upload failed: no URL returned"));
        }
        settle(url);
      })
      .catch((err) => {
        settle("");
        message(root, err?.message || say(root, "data-label-upload-failed", "Upload failed"));
      });
    return true;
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
})();
