/*
 * LoadMore: `[data-load-more]` is replaced by the next page of its list.
 *
 * The swap itself is the runtime's: the link inside carries `data-action`,
 * `data-target="#<id>"` and `data-swap="outer"`, and rAPId's outer swap
 * sets the target's `outerHTML` to the whole reply — several top-level
 * elements are fine. This script adds what the runtime cannot know:
 *
 *  - Auto: `[data-load-more-auto]` loads as it nears the viewport
 *    (IntersectionObserver) through `window.rapid.swap(url, root,
 *    { swap: "outer" })`. After `data-load-more-limit` automatic loads in
 *    one list it stops and waits for a click, which starts the count
 *    again. Without the runtime nothing loads on its own: it stays a link.
 *  - Focus: `rapid:request` bubbles from the element as its load starts;
 *    what stood around it is remembered then. After the swap
 *    (`rapid:swapped`, which fires on the first new element, or on the
 *    list when the reply was empty) focus that was on the link, and has
 *    fallen to <body> with it, moves to the first new item — or, at the
 *    end of the list, to the item before.
 *  - Words: `data-label-loaded` ("{n} more loaded") or `data-label-end` is
 *    announced politely through uiLive.announce; the element itself is
 *    gone by then. `load-more:loaded` (`detail: { count, end }`) bubbles
 *    from the list.
 *  - Failure: on `rapid:error` the `[data-load-more-error]` line shows and
 *    is announced, and automatic loading stops until a click.
 */
(() => {
  const ROOT = "[data-load-more]";
  const LINK = "[data-load-more-link]";
  // A list → automatic loads since the last click.
  const counts = new WeakMap();
  // An element whose load is in flight → what stood around it.
  const flights = new Map();
  const watched = new WeakSet();

  const hasRuntime = () => !!globalThis.rapid && typeof globalThis.rapid.swap === "function";

  function limitOf(root) {
    const raw = root.getAttribute("data-load-more-limit");
    const n = raw === null || raw === "" ? NaN : Number(raw);
    return n >= 0 ? Math.floor(n) : 3;
  }

  function focusOn(el) {
    if (!el) return;
    if (!el.matches("a[href], button, input, select, textarea, [tabindex]")) el.setAttribute("tabindex", "-1");
    el.focus({ preventScroll: true });
  }

  function trigger(root) {
    if (!hasRuntime() || !root.isConnected || flights.has(root)) return;
    const list = root.parentNode;
    const link = root.querySelector(LINK);
    const url = link ? link.getAttribute("data-action") : null;
    if (!list || !url) return;
    const used = counts.get(list) || 0;
    if (used >= limitOf(root)) return;
    counts.set(list, used + 1);
    globalThis.rapid.swap(url, root, { swap: "outer" });
  }

  const observer = typeof IntersectionObserver === "function"
    ? new IntersectionObserver((entries) => {
      for (const entry of entries) if (entry.isIntersecting) trigger(entry.target);
    }, { rootMargin: "0px 0px 240px 0px" })
    : null;

  function init() {
    const roots = document.querySelectorAll(ROOT);
    if (roots.length) globalThis.uiLive?.announcer();
    if (!observer) return;
    roots.forEach((root) => {
      if (!root.hasAttribute("data-load-more-auto") || watched.has(root)) return;
      watched.add(root);
      observer.observe(root);
    });
  }

  /** The swap landed: find what it put where the element was. */
  function settle(flight) {
    const list = flight.list;
    if (!list || !list.isConnected) return;
    const start = flight.before && flight.before.parentNode === list
      ? flight.before.nextElementSibling
      : list.firstElementChild;
    const fresh = [];
    for (let el = start; el && el !== flight.after; el = el.nextElementSibling) fresh.push(el);
    const items = fresh.filter((el) => !el.matches(ROOT));
    const next = fresh.find((el) => el.matches(ROOT));
    const active = document.activeElement;
    if (flight.focused && (!active || active === document.body || !active.isConnected)) {
      focusOn(items[0] || (flight.before && flight.before.parentNode === list ? flight.before : null) || list);
    }
    const text = items.length ? (flight.loaded || "").replace("{n}", () => String(items.length)) : flight.end;
    if (text) globalThis.uiLive?.announce(text);
    list.dispatchEvent(
      new CustomEvent("load-more:loaded", { bubbles: true, detail: { count: items.length, end: !next } }),
    );
  }

  document.addEventListener("rapid:request", (event) => {
    const root = event.target;
    if (!(root instanceof Element) || !root.matches(ROOT)) return;
    flights.set(root, {
      url: event.detail ? event.detail.url : undefined,
      list: root.parentNode,
      before: root.previousElementSibling,
      after: root.nextElementSibling,
      focused: root.contains(document.activeElement),
      // The English is only for hand-written markup that left a label out.
      loaded: root.getAttribute("data-label-loaded") || "{n} more loaded",
      end: root.getAttribute("data-label-end") || "No more to load",
    });
    const error = root.querySelector("[data-load-more-error]");
    if (error) error.hidden = true;
  });

  document.addEventListener("rapid:swapped", (event) => {
    // An outer swap detaches its target: a flight whose element has left the
    // document has landed — when this swap is the one it asked for. (An
    // element that went because something else re-rendered its list has
    // nothing to report.)
    const url = event.detail ? event.detail.url : undefined;
    for (const [root, flight] of [...flights]) {
      if (root.isConnected) continue;
      flights.delete(root);
      if (flight.url === url) settle(flight);
    }
    init();
  });

  document.addEventListener("rapid:error", (event) => {
    const root = event.target;
    if (!(root instanceof Element) || !root.matches(ROOT)) return;
    flights.delete(root);
    // No more tries on its own: it is a button until someone presses it.
    if (root.parentNode) counts.set(root.parentNode, Infinity);
    const error = root.querySelector("[data-load-more-error]");
    if (!error) return;
    error.hidden = false;
    globalThis.uiLive?.announce(error.textContent.trim());
  });

  // A click is the reader asking for more: automatic loading may resume.
  document.addEventListener("click", (event) => {
    const link = event.target.closest?.(LINK);
    const root = link && link.closest(ROOT);
    if (root && root.parentNode) counts.set(root.parentNode, 0);
  });

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
