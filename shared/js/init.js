/*
 * One "markup arrived" hook for every behaviour script.
 *
 *   uiInit(selector, setup)  calls setup(el) once for each element that
 *                            matches `selector`: those in the document when
 *                            it is parsed, and every one that arrives later —
 *                            a rAPId swap, a Repeater row, a cloned
 *                            <template>, anything a script inserts.
 *   uiInit.ready(fn)         calls fn() once the document is parsed (at once
 *                            when it already is).
 *   uiInit.scan(root)        sets up what is in `root` now, for a script
 *                            that inserted markup and is about to use it in
 *                            the same task (the Repeater focuses a new row's
 *                            first field); the observer would only get to it
 *                            once the task ends.
 *
 * Before this, each script ran its own "readyState, then DOMContentLoaded,
 * then rapid:swapped" sequence, and markup a script inserted (a Repeater's
 * new row) was never set up: its date picker, time picker and slider stayed
 * inert. A MutationObserver now sees every insertion; `rapid:swapped` is
 * also handled, in the capture phase, so a swap's new markup is set up
 * before any script's own swap listener runs (the observer's callback
 * would come later, at the end of the task).
 *
 * The bundle loads this file first (scripts/build-js.ts). Setup runs in the
 * order scripts registered, which is the bundle's order. A setup that
 * throws is logged and does not stop the others.
 */
(() => {
  const registrations = [];
  let parsed = document.readyState !== "loading";

  const setUp = (reg, el) => {
    if (reg.seen.has(el)) return;
    reg.seen.add(el);
    try {
      reg.setup(el);
    } catch (error) {
      console.error(`@tundralibs/ui: setting up ${reg.selector} failed`, error);
    }
  };

  const scanFor = (reg, root) => {
    if (root.nodeType === 1 && root.matches(reg.selector)) setUp(reg, root);
    if (root.firstElementChild || root === document) {
      root.querySelectorAll(reg.selector).forEach((el) => setUp(reg, el));
    }
  };

  // Every registered selector in one, to rule a node out with a single
  // match: most insertions (a chart drawing its SVG, a list filling) hold
  // nothing any script sets up. `null` when one selector does not parse in
  // this browser; then each is tried on its own.
  let all;
  const allSelector = () => {
    if (all !== undefined) return all;
    all = registrations.map((reg) => reg.selector).join(", ") || null;
    try {
      if (all) document.createDocumentFragment().querySelector(all);
    } catch {
      all = null;
    }
    return all;
  };
  const holdsAny = (root) => {
    const sel = allSelector();
    if (!sel) return true;
    return (root.nodeType === 1 && root.matches(sel)) || (!!root.firstElementChild && !!root.querySelector(sel));
  };

  const scan = (root) => {
    if (!parsed || !holdsAny(root)) return;
    for (const reg of registrations) scanFor(reg, root);
  };

  const uiInit = (selector, setup) => {
    const reg = { selector, setup, seen: new WeakSet() };
    registrations.push(reg);
    all = undefined;
    if (parsed) scanFor(reg, document);
  };

  uiInit.scan = (root) => {
    if (root && (root.nodeType === 1 || root.nodeType === 9)) scan(root);
  };

  const waiting = [];
  uiInit.ready = (fn) => {
    if (parsed) fn();
    else waiting.push(fn);
  };

  const observe = () => {
    new MutationObserver((records) => {
      const added = new Set();
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node.nodeType === 1 && node.isConnected) added.add(node);
        }
      }
      // A node inside another one added in the same batch is scanned with
      // it (building a subtree node by node reports every level).
      for (const node of added) {
        let inside = false;
        for (let up = node.parentElement; up && !inside; up = up.parentElement) inside = added.has(up);
        if (!inside) scan(node);
      }
    }).observe(document.documentElement, { childList: true, subtree: true });
  };

  // A swap's markup, before the scripts' own `rapid:swapped` listeners.
  // The event fires on the swapped region (inner, append, prepend) or on
  // the first new node (an outer swap, which may bring several): its
  // parent holds all of them. Each element is set up once regardless.
  document.addEventListener("rapid:swapped", (event) => {
    const parent = event.target?.parentNode;
    scan(parent?.isConnected ? parent : document);
  }, true);

  if (parsed) observe();
  else {
    // A bundle in <head> without `defer`: everything waits for the parse.
    document.addEventListener("DOMContentLoaded", () => {
      parsed = true;
      scan(document);
      for (const fn of waiting.splice(0)) {
        try {
          fn();
        } catch (error) {
          console.error("@tundralibs/ui: a ready callback failed", error);
        }
      }
      observe();
    });
  }

  globalThis.uiInit = uiInit;
  // A selector read from markup (`data-toggle`, `data-modal-open`…): an
  // empty or malformed one finds nothing instead of throwing out of the
  // listener that read it.
  globalThis.uiFind = (selector, root = document) => {
    if (!selector) return null;
    try {
      return root.querySelector(selector);
    } catch {
      return null;
    }
  };
})();
