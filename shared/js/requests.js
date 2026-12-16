/*
 * uiRequests.watch(trigger, form?) — follow the rAPId request a click or a
 * submit is about to start, for decorations that answer it (a button that
 * fills with upload progress, confetti on success). Returns an object whose
 * `start()`, `progress(fraction | null)`, `done(ok)` callbacks you set;
 * they are called from the runtime's own events:
 *
 *   rapid:request  { url, method }         → start() — the request really
 *                                            left (not cancelled, a runtime
 *                                            is there)
 *   rapid:progress { url, loaded, total }  → progress(loaded / total), or
 *                                            null when the total is unknown
 *   rapid:swapped  { status, url }         → done(status < 400)
 *   rapid:error    { status, body }        → done(false)
 *
 * The request is recognised by its url (rapid:progress / rapid:swapped name
 * it) or, for rapid:error, which names none, by the swap target the event
 * fires on. An `outer` swap fires rapid:swapped on the element that
 * replaced the target, so a target that left the document is matched by
 * its id too. A watch nobody answers (no runtime, a click the app
 * cancelled) is dropped after 60 s. No `rapid.*` call is made.
 */
(() => {
  const LIMIT = 60000;
  const watches = new Set();

  const resolve = (url) => {
    try {
      const u = new URL(url, location.href);
      return u.origin + u.pathname;
    } catch {
      return null;
    }
  };

  function watch(trigger, form) {
    const source = form ?? trigger;
    const action = source.getAttribute("data-action") ??
      (trigger !== source ? trigger.getAttribute("formaction") : null);
    const selector = source.getAttribute("data-target");
    const target = (selector && globalThis.uiFind(selector)) || source;
    const entry = {
      trigger,
      url: action ? resolve(action) : null,
      target,
      targetId: target.id,
      start: () => {},
      progress: () => {},
      done: () => {},
    };
    entry.timer = setTimeout(() => watches.delete(entry), LIMIT);
    watches.add(entry);
    return entry;
  }

  const finish = (entry, ok) => {
    clearTimeout(entry.timer);
    watches.delete(entry);
    entry.done(ok);
  };

  /** Entries the event belongs to: by url, else by where it fired. */
  function match(event) {
    const url = event.detail?.url ? resolve(event.detail.url) : null;
    const at = event.target;
    const out = [];
    for (const entry of watches) {
      if (url && entry.url && url === entry.url) out.push(entry);
      else if (!url || !entry.url) {
        const gone = !entry.target.isConnected;
        if (
          at === entry.target || (at instanceof Element && entry.target.contains?.(at)) ||
          (gone && entry.targetId && at instanceof Element && at.id === entry.targetId)
        ) out.push(entry);
      }
    }
    return out;
  }

  document.addEventListener("rapid:request", (event) => {
    for (const entry of match(event)) entry.start();
  });
  document.addEventListener("rapid:progress", (event) => {
    const { loaded, total } = event.detail ?? {};
    for (const entry of match(event)) entry.progress(total > 0 ? Math.min(1, loaded / total) : null);
  });
  document.addEventListener("rapid:swapped", (event) => {
    const ok = !(event.detail?.status >= 400);
    for (const entry of match(event)) finish(entry, ok);
  });
  document.addEventListener("rapid:error", (event) => {
    for (const entry of match(event)) finish(entry, false);
  });

  globalThis.uiRequests = { watch };
})();
