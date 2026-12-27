/*
 * What the realtime components share (LiveFeed, Presence, LoadMore):
 *
 * `uiLive.connect(channel)` asks rAPId's live bridge for a channel. The
 * bridge (`/__rapid/live.js`, `ui.live: true`) owns the one websocket and
 * only emits `rapid:push` for channels it was asked for, through
 * `window.rapid.live.connect()`. Nothing here opens a socket: without the
 * bridge the call is remembered and tried again on DOMContentLoaded and
 * on load (the bridge's script may evaluate after this bundle), and if it
 * never loads, pushes simply never arrive.
 *
 * `uiLive.fill(root, data)` writes a push's data into a clone of a
 * template the server rendered. Text only: `[data-field="key"]` gets
 * `data.key` as `textContent`. Four attributes can be filled too, each
 * only on the element it belongs to: `data-field-datetime` on `<time>`,
 * `data-field-alt` on `<img>`, and `data-field-href` on `<a>` /
 * `data-field-src` on `<img>`, which take http(s) URLs only (a
 * `javascript:` or `data:` value is dropped). A value that is not a
 * string or a number leaves what the template rendered.
 *
 * `uiLive.announce(text, { assertive })` says something to a screen
 * reader, from a visually hidden region: politely by default, at once with
 * `assertive` (errors). While a modal dialog is open it speaks through
 * that dialog's own regions (shared/js/dialog.js makes them), because a
 * modal dialog makes everything outside it inert, live regions included;
 * otherwise through the page's two regions at the end of <body>. Toasts,
 * the status island, LiveStatus, the notification bell, LiveFeed,
 * Presence and LoadMore all speak this way. `uiLive.announcer()` creates
 * the page's regions ahead of the first message, so the screen reader
 * already knows them when the message lands. It is the one way to speak:
 * a script makes no live region of its own and writes nothing into the
 * toast region (which is `aria-live="off"`). `text` may be a list of parts
 * (a toast's text and its meta line): each is read as its own sentence.
 */
(() => {
  const wanted = new Set();

  function flush() {
    const live = globalThis.rapid?.live;
    if (!wanted.size || !live || typeof live.connect !== "function") return;
    try {
      live.connect([...wanted]);
    } catch { /* the bridge refused: pushes never arrive, the page stands */ }
  }

  function connect(channel) {
    if (typeof channel !== "string" || !channel) return;
    wanted.add(channel);
    flush();
  }

  const scalar = (v) => (typeof v === "string" || typeof v === "number" ? String(v) : null);

  /** `data[key]` as text, or null when it is absent or not a string/number. */
  function value(data, key) {
    if (!key || data === null || typeof data !== "object") return null;
    return Object.hasOwn(data, key) ? scalar(data[key]) : null;
  }

  /** An absolute http(s) URL, or null — never `javascript:`, `data:`, `file:`. */
  function safeUrl(input) {
    if (typeof input !== "string" || !input) return null;
    try {
      const url = new URL(input, document.baseURI);
      return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
    } catch {
      return null;
    }
  }

  // attribute → [the one tag it may be set on, whether the value is a URL]
  const ATTRS = { datetime: ["TIME", false], alt: ["IMG", false], href: ["A", true], src: ["IMG", true] };
  const HOOKS = "[data-field], [data-field-datetime], [data-field-alt], [data-field-href], [data-field-src]";

  function fill(root, data) {
    if (!root) return root;
    const nodes = [...root.querySelectorAll(HOOKS)];
    if (root.matches?.(HOOKS)) nodes.unshift(root);
    for (const el of nodes) {
      const text = value(data, el.getAttribute("data-field"));
      if (text !== null) el.textContent = text;
      for (const name in ATTRS) {
        const [tag, isUrl] = ATTRS[name];
        if (el.tagName !== tag) continue;
        const raw = value(data, el.getAttribute("data-field-" + name));
        const next = raw !== null && isUrl ? safeUrl(raw) : raw;
        if (next !== null) el.setAttribute(name, next);
      }
    }
    return root;
  }

  /** A visually hidden live region: polite (`role="status"`) or assertive. */
  function region(kind, hook) {
    const el = document.createElement("div");
    el.className = "sr-only";
    if (kind === "polite") el.setAttribute("role", "status");
    el.setAttribute("aria-live", kind);
    el.setAttribute("aria-atomic", "true");
    el.setAttribute(hook, kind);
    return el;
  }

  /** `host`'s two regions, made once; polite comes first, so `[data-ui-announcer]` finds it. */
  function regionsIn(host, hook) {
    const out = {};
    for (const kind of ["polite", "assertive"]) {
      let el = host.querySelector(`:scope > [${hook}="${kind}"]`);
      if (!el) host.append(el = region(kind, hook));
      out[kind] = el;
    }
    return out;
  }

  /** A dialog's own two regions (uiDialog.open makes them before showing it). */
  const prepare = (dialog) => regionsIn(dialog, "data-ui-dialog-announcer");

  /** The page's own two regions, at the end of <body> (none before there is a body). */
  const page = () => (document.body ? regionsIn(document.body, "data-ui-announcer") : null);

  /**
   * Where a message is heard: the topmost open modal dialog's own region
   * (everything outside a modal dialog is inert, live regions included),
   * else the page's.
   */
  function target(kind) {
    const dialog = globalThis.uiDialog.top();
    const host = dialog ? prepare(dialog) : page();
    return host ? host[kind] : null;
  }

  /** The page's polite region, made ahead of the first message (both are made). */
  function announcer() {
    return page()?.polite ?? null;
  }

  const pending = new WeakMap(); // region → { timer, said: string[] }

  /** Parts as sentences: a full stop where one ends without punctuation and another follows. */
  const sentences = (parts) =>
    parts.map((p, i) => i < parts.length - 1 && !/[.!?:;,…。！？]$/.test(p) ? `${p}.` : p).join(" ");

  /**
   * Say `text` to a screen reader. `{ assertive: true }` interrupts (an
   * error, a lost connection); the default waits its turn. Two messages
   * within the same beat are read one after the other, as sentences; the
   * same words twice in one beat, once. `text`: a string or a list of parts.
   */
  function announce(text, options = {}) {
    const parts = [text].flat().filter((p) => typeof p === "string").map((p) => p.replace(/\s+/g, " ").trim())
      .filter(Boolean);
    if (!parts.length) return;
    const el = target(options.assertive ? "assertive" : "polite");
    if (!el) return;
    const st = pending.get(el) ?? { timer: 0, said: [] };
    // The same words twice in one beat (two LiveStatus on a page) are said once.
    const message = sentences(parts);
    if (st.said.includes(message)) return;
    clearTimeout(st.timer);
    st.said.push(message);
    el.textContent = "";
    // A beat later: the same words twice in a row are still a change, and
    // a region created just now is known to the screen reader by then.
    st.timer = setTimeout(() => {
      el.textContent = sentences(st.said);
      st.said = [];
      st.timer = setTimeout(() => {
        el.textContent = "";
      }, 5000);
    }, 60);
    pending.set(el, st);
  }

  document.addEventListener("DOMContentLoaded", flush);
  addEventListener("load", flush);

  globalThis.uiLive = { connect, fill, safeUrl, value, announce, announcer, prepare };
})();
