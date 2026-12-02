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
 * `uiLive.announce(text)` says something to a screen reader, politely,
 * from one visually hidden status region at the end of <body> — for news
 * about an element that is already gone (a LoadMore the swap replaced).
 * `uiLive.announcer()` creates the region ahead of the first message, so
 * the screen reader already knows it when the message lands.
 */
(() => {
  const wanted = new Set();

  function flush() {
    const live = globalThis.rapid && globalThis.rapid.live;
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
    return Object.prototype.hasOwnProperty.call(data, key) ? scalar(data[key]) : null;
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

  let region = null;
  let timer = 0;

  function announcer() {
    if (region && region.isConnected) return region;
    region = document.querySelector("[data-ui-announcer]");
    if (!region && document.body) {
      region = document.createElement("div");
      region.className = "sr-only";
      region.setAttribute("role", "status");
      region.setAttribute("aria-live", "polite");
      region.setAttribute("aria-atomic", "true");
      region.setAttribute("data-ui-announcer", "");
      document.body.append(region);
    }
    return region;
  }

  function announce(text) {
    const el = announcer();
    if (!el || typeof text !== "string" || !text) return;
    clearTimeout(timer);
    el.textContent = "";
    // A beat later: the same words twice in a row are still a change, and
    // a region created just now is known to the screen reader by then.
    timer = setTimeout(() => {
      el.textContent = text;
      timer = setTimeout(() => {
        el.textContent = "";
      }, 5000);
    }, 60);
  }

  document.addEventListener("DOMContentLoaded", flush);
  addEventListener("load", flush);

  globalThis.uiLive = { connect, fill, safeUrl, value, announce, announcer };
})();
