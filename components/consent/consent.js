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
 * With purposes (`data-consent-purposes`: `{ key, loaders?, cookies?,
 * signals? }[]`) each is stored under `<key>:<purpose key>` and runs on its
 * own; the banner shows while any has no answer. `[data-consent-choose]`
 * swaps the buttons that answer for all for one switch each
 * (`data-consent-purpose`) and `[data-consent-save]`; Escape goes back.
 * Reopened, it shows the switches at once. `signals` are Google consent
 * types: the state of all of them is told before any loader runs (through
 * gtag, or queued on `dataLayer` for the gtag that a loader brings), a type
 * two purposes name standing as granted while either is allowed. The same
 * goes for a cookie two purposes name.
 *
 * `data-consent-mode="until-refused"`: no answer counts as granted, so the
 * loaders run at once; the banner still shows until it is answered. "Got it"
 * leaves an answer already given alone. `navigator.globalPrivacyControl`
 * counts as a refusal there and shows no banner; an answer the visitor gave
 * here outranks it. Reopened after a refusal, a banner with one question
 * reads "Accept" (`data-label-accept`) in place of "Got it"
 * (`data-label-got-it`).
 *
 *   uiConsent.get(purpose?)      the visitor's own answer: "granted",
 *                                "denied", or undefined while there is none
 *   uiConsent.allowed(purpose?)  true when it may run now: the answer, else
 *                                what the banner's mode takes no answer for
 *
 * Without a purpose both read the banner that asks one question.
 *
 * Without localStorage (private mode, blocked storage) the choice holds
 * for the page only and the banner asks again on the next one.
 *
 * @event consent:change { state, key, purpose }: on the banner after a choice;
 *   `state` is "granted" or "denied". With purposes once for each answer
 *   given, `purpose` naming it; without, there is no `purpose`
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
    // An answer storage would not take outranks the older one it still holds.
    let value = memory.get(key) ?? null;
    try {
      value ??= localStorage.getItem(key);
    } catch {
      // Storage unavailable — the in-page memory is all there is.
    }
    return value === "granted" || value === "denied" ? value : null;
  }
  function write(key, value) {
    try {
      localStorage.setItem(key, value);
      memory.delete(key);
    } catch {
      memory.set(key, value); // the choice holds for this page
    }
  }

  const many = (root) => root.hasAttribute("data-consent-purposes");
  /** What a banner asks: its purposes, or its one question as a purpose without a key. */
  function purposesOf(root) {
    const base = keyOf(root);
    if (many(root)) {
      return parse(root.dataset.consentPurposes, []).map((p) => ({ ...p, store: `${base}:${p.key}` }));
    }
    return [{
      store: base,
      loaders: parse(root.dataset.consentLoaders, []),
      cookies: parse(root.dataset.consentCookies, DEFAULT_COOKIES),
      signals: ["analytics_storage"],
    }];
  }
  const untilRefused = (root) => root.dataset.consentMode === "until-refused";
  /** The browser has refused for the visitor (Global Privacy Control). */
  const refusedAhead = (root) => untilRefused(root) && navigator.globalPrivacyControl === true;
  const allows = (root, purpose) => {
    const answer = read(purpose.store);
    return answer ? answer === "granted" : untilRefused(root) && !refusedAhead(root);
  };
  const answered = (root) => purposesOf(root).every((p) => read(p.store) !== null);

  function load(purpose) {
    for (const loader of purpose.loaders ?? []) {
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

  let queued = false;
  /** Tell the trackers where every consent type the banner names stands. */
  function tell(root) {
    const types = {};
    for (const purpose of purposesOf(root)) {
      for (const type of purpose.signals ?? []) {
        types[type] = types[type] === "granted" || allows(root, purpose) ? "granted" : "denied";
      }
    }
    if (!Object.keys(types).length) return;
    try {
      if (globalThis.gtag) globalThis.gtag("consent", "update", types);
      else if (many(root)) {
        // The gtag a loader brings reads this queue first. It takes an `arguments` object, not an array.
        globalThis.dataLayer ??= [];
        (function () {
          globalThis.dataLayer.push(arguments);
        })("consent", queued ? "update" : "default", types);
        queued = true;
      }
    } catch {
      // A tracker's own error is not ours to surface.
    }
    try {
      if (types.analytics_storage) globalThis.clarity?.("consent", types.analytics_storage === "granted");
    } catch {
      // As above.
    }
  }

  const matching = (patterns) => (name) =>
    (patterns ?? []).some((p) => p.endsWith("*") ? name.startsWith(p.slice(0, -1)) : name === p);
  function expireCookies(root, purpose) {
    const kept = purposesOf(root).filter((p) => allows(root, p)).map((p) => matching(p.cookies));
    const refused = matching(purpose.cookies);
    const matches = (name) => refused(name) && !kept.some((keeps) => keeps(name));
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

  const switches = (root) => [...root.querySelectorAll("[data-consent-purpose]")];
  /** The switches and Save in place of the buttons that answer for all, or back. */
  function choosing(root, on) {
    root.classList.toggle("is-choosing", on);
    const swap = (selector, hidden) => root.querySelectorAll(selector).forEach((el) => (el.hidden = hidden));
    swap(".consent__choices, [data-consent-save]", !on);
    swap("[data-consent-accept], [data-consent-reject], [data-consent-choose]", on);
    if (!on) return;
    const purposes = purposesOf(root);
    for (const input of switches(root)) {
      const purpose = purposes.find((p) => p.key === input.dataset.consentPurpose);
      input.checked = !!purpose && allows(root, purpose);
    }
  }

  function show(root, opener) {
    root.hidden = false;
    if (many(root)) choosing(root, !!opener);
    else if (untilRefused(root)) {
      // Reopened after a refusal the first button is a change of mind, and says so.
      const word = allows(root, purposesOf(root)[0])
        ? root.getAttribute("data-label-got-it")
        : root.getAttribute("data-label-accept") ?? "Accept";
      const accept = root.querySelector("[data-consent-accept]");
      if (accept && word) accept.textContent = word;
    }
    const card = root.querySelector(".consent__card");
    if (card) sizing?.observe(card);
    publish();
    if (opener) {
      openers.set(root, opener);
      (switches(root)[0] ?? root.querySelector("button"))?.focus();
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

  /** Store the answers (`[purpose, state]`), all of them before any takes effect, then act on each. */
  function choose(root, answers, keyboard) {
    for (const [purpose, state] of answers) write(purpose.store, state);
    close(root, keyboard);
    tell(root);
    for (const [purpose, state] of answers) {
      if (state === "granted") load(purpose);
      else expireCookies(root, purpose);
    }
    for (const [purpose, state] of answers) {
      const detail = { state, key: keyOf(root), ...(purpose.key && { purpose: purpose.key }) };
      root.dispatchEvent(new CustomEvent("consent:change", { bubbles: true, detail }));
    }
  }

  function answerAll(root, state, keyboard) {
    let purposes = purposesOf(root);
    // "Got it" changes nothing the visitor set before.
    if (many(root) && untilRefused(root) && state === "granted") {
      purposes = purposes.filter((p) => read(p.store) === null);
    }
    choose(root, purposes.map((p) => [p, state]), keyboard);
  }

  function save(root, keyboard) {
    const on = new Set(switches(root).filter((s) => s.checked).map((s) => s.dataset.consentPurpose));
    choose(root, purposesOf(root).map((p) => [p, on.has(p.key) ? "granted" : "denied"]), keyboard);
  }

  function init(root) {
    if (root.hasAttribute("data-consent-ready")) return;
    root.setAttribute("data-consent-ready", "");
    if (many(root)) tell(root);
    purposesOf(root).filter((p) => allows(root, p)).forEach(load);
    if (!answered(root) && !refusedAhead(root)) {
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
      if (root) answerAll(root, pick.hasAttribute("data-consent-accept") ? "granted" : "denied", event.detail === 0);
      return;
    }
    const step = target.closest("[data-consent-choose], [data-consent-save]");
    if (step) {
      const root = step.closest("[data-consent]");
      if (root && step.hasAttribute("data-consent-save")) save(root, event.detail === 0);
      else if (root) {
        choosing(root, true);
        switches(root)[0]?.focus();
      }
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
    if (!root || root.hidden) return;
    const settled = answered(root) || refusedAhead(root);
    if (!settled && !root.classList.contains("is-choosing")) return;
    event.preventDefault();
    event.stopPropagation();
    if (settled) close(root);
    else {
      choosing(root, false);
      root.querySelector("[data-consent-choose]")?.focus();
    }
  });

  /** The purpose of that key on the page's first banner that asks it, with its banner. */
  function find(key) {
    for (const root of document.querySelectorAll("[data-consent]")) {
      const purpose = purposesOf(root).find((p) => p.key === key);
      if (purpose) return { root, purpose };
    }
    return null;
  }
  globalThis.uiConsent = {
    get(key) {
      const at = find(key);
      return (at && read(at.purpose.store)) ?? undefined;
    },
    allowed(key) {
      const at = find(key);
      return !!at && allows(at.root, at.purpose);
    },
  };
})();
