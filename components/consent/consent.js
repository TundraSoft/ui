/* Consent banner (consent.ts). Asks once whether analytics may run and
 * runs them only after a yes:
 *
 * - On load (and after a rAPId swap) each `[data-consent]` looks up its
 *   choice in localStorage (`data-consent-key`, default `ui-consent`):
 *   none → the banner is shown and announced politely (its title and the
 *   first sentence of its body; focus stays where it is); `granted` → its loaders run; `denied` →
 *   nothing happens. The choice lives in the browser, so every visitor is
 *   served the same cached page.
 * - Accept stores `granted`, hides the banner, tells a tracker that is
 *   already present (gtag consent update, clarity consent), and appends
 *   the loaders (`data-consent-loaders`: `{ src, async?, attrs? }[]`) as
 *   script elements in order — CSP-clean, no inline code. The page's nonce
 *   is NOT copied onto them: their `src` comes from markup, so a nonce
 *   would let any injected markup load a trusted script. Under a nonce
 *   policy with 'strict-dynamic' a script the bundle inserts is trusted
 *   without one; otherwise list the trackers' origins in `script-src`.
 * - Reject stores `denied`, hides the banner and withdraws: gtag
 *   `analytics_storage: "denied"`, `clarity("consent", false)`, and the
 *   cookies in `data-consent-cookies` (default GA + Clarity's) expired on
 *   the host and every parent domain.
 * - `[data-consent-open]` (value: a selector, default the first banner)
 *   shows it again with focus on its first button; after a choice focus
 *   goes back to that opener. Escape closes a reopened banner, the choice
 *   standing. The first choice made from the keyboard has no opener:
 *   focus goes to the nearest control instead of the top of the page.
 * - Every choice dispatches `consent:change` (`detail: { state, key }`),
 *   bubbling from the banner.
 *
 * Without localStorage (private mode, blocked storage) the choice holds
 * for the page only and the banner asks again on the next one.
 *
 * @event consent:change { state, key }: on the banner after a choice; `state`
 *   is "granted" or "denied"
 */
(() => {
  const DEFAULT_KEY = "ui-consent";
  const DEFAULT_COOKIES = ["_ga*", "_gid", "_gat*", "_clck", "_clsk"];
  const memory = new Map();
  const loaded = new Set();
  const openers = new WeakMap();

  const parse = (text, fallback) => {
    try {
      return text ? JSON.parse(text) : fallback;
    } catch {
      return fallback;
    }
  };
  const keyOf = (root) => root.dataset.consentKey || DEFAULT_KEY;
  function read(key) {
    let value = memory.get(key) ?? null;
    try {
      value = localStorage.getItem(key) ?? value;
    } catch {
      // Storage unavailable — the in-page memory is all there is.
    }
    return value === "granted" || value === "denied" ? value : null;
  }
  function write(key, value) {
    memory.set(key, value);
    try {
      localStorage.setItem(key, value);
    } catch {
      // As above: the choice holds for this page.
    }
  }

  function load(root) {
    for (const loader of parse(root.dataset.consentLoaders, [])) {
      if (!loader?.src || loaded.has(loader.src)) continue;
      loaded.add(loader.src);
      const script = document.createElement("script");
      for (const [name, value] of Object.entries(loader.attrs ?? {})) {
        if (/^on/i.test(name) || !/^[a-z][a-z0-9-]*$/i.test(name)) continue;
        script.setAttribute(name, String(value));
      }
      script.async = loader.async === true;
      script.src = loader.src;
      document.head.append(script);
    }
  }

  function signal(granted) {
    const value = granted ? "granted" : "denied";
    try {
      globalThis.gtag?.("consent", "update", { analytics_storage: value });
    } catch {
      // A tracker's own error is not ours to surface.
    }
    try {
      globalThis.clarity?.("consent", granted);
    } catch {
      // As above.
    }
  }

  function expireCookies(root) {
    const patterns = parse(root.dataset.consentCookies, DEFAULT_COOKIES);
    const matches = (name) => patterns.some((p) => p.endsWith("*") ? name.startsWith(p.slice(0, -1)) : name === p);
    const parts = location.hostname.split(".");
    // Host-only first, then the host and each parent as a domain cookie
    // (a.b.example.com → .a.b.example.com, .b.example.com, .example.com);
    // the browser ignores the ones it would never have set.
    const domains = [""];
    for (let i = 0; i < parts.length - 1; i++) domains.push(`; domain=.${parts.slice(i).join(".")}`);
    const names = document.cookie.split(";").map((c) => c.split("=")[0].trim()).filter(Boolean);
    for (const name of names.filter(matches)) {
      for (const domain of domains) {
        document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domain}`;
      }
    }
  }

  /*
   * Toasts keep clear of the banner's buttons: while a banner shows, the
   * height from the viewport's foot to the top of its card goes on <html>
   * as --consent-block-size (toast.css reads it), kept current as the card
   * changes size; it is removed when no banner shows.
   */
  const sizing = new ResizeObserver(() => publish());
  function publish() {
    let size = 0;
    document.querySelectorAll("[data-consent]:not([hidden]) .consent__card").forEach((card) => {
      const r = card.getBoundingClientRect();
      if (r.height) size = Math.max(size, innerHeight - r.top);
    });
    const html = document.documentElement;
    if (size > 0) html.style.setProperty("--consent-block-size", `${Math.ceil(size)}px`);
    else html.style.removeProperty("--consent-block-size");
  }
  addEventListener("resize", publish, { passive: true });

  function show(root, opener) {
    root.hidden = false;
    const card = root.querySelector(".consent__card");
    if (card) sizing?.observe(card);
    publish();
    if (opener) {
      openers.set(root, opener);
      root.querySelector("button")?.focus();
    }
  }

  /** The first sentence of `text`, by the page's language; all of it where the browser cannot tell. */
  function firstSentence(text, lang) {
    try {
      return new Intl.Segmenter(lang || undefined, { granularity: "sentence" }).segment(text)[Symbol.iterator]().next()
        .value?.segment ?? text;
    } catch {
      return text;
    }
  }

  /** Nobody asked for the banner and it takes no focus: say that it is there. */
  function say(root) {
    const words = (selector) => (root.querySelector(selector)?.textContent ?? "").replace(/\s+/g, " ").trim();
    const lang = root.closest("[lang]")?.getAttribute("lang");
    globalThis.uiLive.announce([words(".consent__title"), firstSentence(words(".consent__body"), lang)]);
  }

  function close(root, keyboard) {
    const opener = openers.get(root);
    openers.delete(root);
    if (opener || keyboard) globalThis.uiFocus.leave(root, { to: opener });
    root.hidden = true;
    const card = root.querySelector(".consent__card");
    if (card) sizing?.unobserve(card);
    publish();
  }

  function choose(root, state, keyboard) {
    const key = keyOf(root);
    write(key, state);
    close(root, keyboard);
    if (state === "granted") {
      signal(true);
      load(root);
    } else {
      signal(false);
      expireCookies(root);
    }
    root.dispatchEvent(new CustomEvent("consent:change", { bubbles: true, detail: { state, key } }));
  }

  function init(root) {
    if (root.hasAttribute("data-consent-ready")) return;
    root.setAttribute("data-consent-ready", "");
    const state = read(keyOf(root));
    if (state === "granted") load(root);
    else if (state === null) {
      show(root);
      say(root);
    }
  }

  globalThis.uiInit("[data-consent]", init);

  document.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const pick = target.closest("[data-consent-accept], [data-consent-reject]");
    if (pick) {
      const root = pick.closest("[data-consent]");
      if (root) choose(root, pick.hasAttribute("data-consent-accept") ? "granted" : "denied", event.detail === 0);
      return;
    }
    const opener = target.closest("[data-consent-open]");
    if (!opener) return;
    const selector = opener.getAttribute("data-consent-open");
    // Not a selector, or not a banner: the first banner.
    let root = globalThis.uiFind(selector);
    root = root?.matches("[data-consent]") ? root : document.querySelector("[data-consent]");
    if (!root) return;
    event.preventDefault();
    show(root, opener);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    const root = event.target instanceof Element ? event.target.closest("[data-consent]") : null;
    // Only a reopened banner closes: a first-time visitor has to answer.
    if (!root || root.hidden || read(keyOf(root)) === null) return;
    event.preventDefault();
    event.stopPropagation();
    close(root);
  });
})();
