/* Loading state for rAPId swaps, automatically. When a [data-action]
 * click or a form[data-action] submit really starts a request (the
 * runtime's `rapid:request` fires on the region it is about to replace),
 * that region gets `data-busy`; skeleton.css paints a shimmer veil over it
 * and turns pointer events off. A region that is its own scroll box also
 * gets `data-busy-scroll` and dims instead (a veil would clip it back to
 * its top). The veil goes with `rapid:swapped` /
 * `rapid:error`, and whenever the runtime drops its own `aria-busy` from
 * the region (a request superseded by a newer one ends with no event).
 * A click the app cancelled, or one without the runtime, starts no
 * request and gets no veil. Swaps a script starts (a combobox filtering
 * as you type) get none either: only the region a click or submit names.
 * A `data-load` region is left alone — it carries its own server-rendered
 * skeleton until its fragment lands. Content-shaped skeletons stay the
 * server's job (only it knows the shape); this is the generic "something
 * is happening here". No `rapid.*` call, no coupling beyond the events. */
(() => {
  const TIMEOUT = 15000;
  const timers = new WeakMap();

  function targetOf(el) {
    const sel = el.getAttribute("data-target");
    if (!sel) return el;
    return globalThis.uiFind(sel);
  }

  const watching = new WeakMap();

  /** A region that scrolls itself: a clip would throw it back to its top. */
  function scrolls(el) {
    const style = getComputedStyle(el);
    const can = (v) => v === "auto" || v === "scroll";
    return (can(style.overflowY) && el.scrollHeight > el.clientHeight) ||
      (can(style.overflowX) && el.scrollWidth > el.clientWidth);
  }

  function clear(el) {
    if (!el || el.nodeType !== 1) return;
    delete el.dataset.busy;
    delete el.dataset.busyScroll;
    const t = timers.get(el);
    if (t) clearTimeout(t);
    watching.get(el)?.disconnect();
    watching.delete(el);
  }

  function mark(region) {
    if (!region || region.hasAttribute("data-load")) return;
    clear(region); // a request already veiling it: one timer, one observer
    if (scrolls(region)) region.dataset.busyScroll = "";
    region.dataset.busy = "";
    // The runtime clears its aria-busy however the request ends.
    if (typeof MutationObserver === "function") {
      const observer = new MutationObserver(() => {
        if (region.getAttribute("aria-busy") !== "true") clear(region);
      });
      observer.observe(region, { attributes: true, attributeFilter: ["aria-busy"] });
      watching.set(region, observer);
    }
    // Never leave a veil behind if no reply ever comes.
    timers.set(region, setTimeout(() => clear(region), TIMEOUT));
  }

  // The region the click or submit in this task will replace; marked only
  // if the runtime starts a request for it before the task ends.
  let expected = null;
  const expect = (el) => {
    expected = targetOf(el);
    setTimeout(() => (expected = null), 0);
  };

  // The runtime's own listener runs first and calls preventDefault on the
  // clicks it handles — so `defaultPrevented` is the normal case here, not
  // a reason to stand down.
  document.addEventListener("click", (event) => {
    if (event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const el = event.target.closest?.("[data-action]");
    if (!el || el.tagName === "FORM") return;
    // A real link inside a data-action container keeps its native
    // navigation (runtime rule) — no swap, so nothing to mark.
    const link = event.target.closest("a[href]");
    if (link && link !== el && el.contains(link)) return;
    expect(el);
  }, true);

  document.addEventListener("submit", (event) => {
    const form = event.target;
    if (form?.matches?.("form[data-action]")) expect(form);
  }, true);

  document.addEventListener("rapid:request", (event) => {
    if (expected && event.target === expected) mark(expected);
  });

  document.addEventListener("rapid:swapped", (event) => clear(event.target));
  document.addEventListener("rapid:error", (event) => {
    clear(event.target);
    document.querySelectorAll("[data-busy]").forEach(clear);
  });
})();
