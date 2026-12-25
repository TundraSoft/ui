/*
 * LoadingBar: `[data-loading-bar]` shows while rAPId swaps are in flight.
 *
 * What the runtime emits (read from its source, not assumed):
 * `rapid:request` (`detail: { url, method }`) bubbles from the swap's
 * TARGET when a request starts; `rapid:swapped` bubbles from what the
 * swap produced — for `data-swap="outer"` that is the replacement, the
 * target itself being detached by then — and `rapid:error` from the
 * target. A request a newer one supersedes on the same target ends with
 * no event at all, so starts and ends cannot simply be counted. Requests
 * are kept by target instead: a second `rapid:request` on a target
 * replaces the first, a swap or an error settles its target, and a
 * target that left the document is settled with it. A request that never
 * answers is dropped after TIMEOUT.
 *
 * The bar shows once a request has been in flight for
 * `data-loading-bar-delay` ms, creeps towards 90% by writing
 * `--loading-bar-progress` (CSSOM) on a timer, and when the last request
 * settles runs to the end and leaves through uiMotion.exit. Under reduced
 * motion it is a full bar that shows and hides. `loading-bar:start` and
 * `loading-bar:done` bubble from each bar. A request whose target is
 * inside `[data-loading-bar-ignore]` is not counted.
 *
 * @event loading-bar:start: on the bar when it appears
 * @event loading-bar:done: on the bar when it has finished
 */
(() => {
  const BAR = "[data-loading-bar]";
  const TIMEOUT = 20000;
  const pending = new Map();
  let showTimer = 0;
  let creepTimer = 0;
  let shown = false;
  let progress = 0;

  const bars = () => document.querySelectorAll(BAR);
  const emit = (bar, name) => bar.dispatchEvent(new CustomEvent(name, { bubbles: true }));

  function setProgress(value) {
    progress = value;
    bars().forEach((bar) => bar.style.setProperty("--loading-bar-progress", String(value)));
  }

  function delay() {
    const bar = document.querySelector(BAR);
    const raw = bar ? bar.getAttribute("data-loading-bar-delay") : null;
    const n = raw === null || raw === "" ? NaN : Number(raw);
    return n >= 0 ? n : 120;
  }

  function show() {
    if (shown) return;
    shown = true;
    clearInterval(creepTimer);
    const still = globalThis.uiMotion.reduced();
    // Hidden first, even when it was on its way out at 100%: an element
    // that was not rendered starts at its new value, so the fill never
    // runs backwards to the start.
    bars().forEach((bar) => {
      globalThis.uiMotion.cancelExit(bar);
      bar.hidden = true;
    });
    setProgress(still ? 1 : 0);
    bars().forEach((bar) => {
      void bar.offsetWidth;
      bar.hidden = false;
      emit(bar, "loading-bar:start");
    });
    if (still) return;
    // The first step is set a frame later, so the fill travels there
    // instead of starting there.
    requestAnimationFrame(() => {
      if (shown && progress === 0) setProgress(0.12);
    });
    creepTimer = setInterval(() => setProgress(progress + (0.9 - progress) * 0.14), 320);
  }

  function done() {
    clearTimeout(showTimer);
    showTimer = 0;
    if (!shown) return;
    shown = false;
    clearInterval(creepTimer);
    creepTimer = 0;
    setProgress(1);
    bars().forEach((bar) => {
      globalThis.uiMotion.exit(bar, () => {
        bar.hidden = true;
        bar.style.removeProperty("--loading-bar-progress");
        emit(bar, "loading-bar:done");
      });
    });
  }

  function drop(target) {
    const entry = pending.get(target);
    if (!entry) return false;
    clearTimeout(entry.timer);
    pending.delete(target);
    return true;
  }

  /** Settle every request whose target is no longer in the document. */
  function prune() {
    let dropped = false;
    for (const target of [...pending.keys()]) {
      if (!target.isConnected && drop(target)) dropped = true;
    }
    return dropped;
  }

  const settle = () => {
    if (!pending.size) done();
  };

  function track(target, detail) {
    drop(target);
    pending.set(target, {
      url: detail.url,
      method: detail.method,
      timer: setTimeout(() => {
        drop(target);
        settle();
      }, TIMEOUT),
    });
    if (shown || showTimer) return;
    showTimer = setTimeout(() => {
      showTimer = 0;
      prune();
      if (pending.size) show();
    }, delay());
  }

  document.addEventListener("rapid:request", (event) => {
    if (!(event.target instanceof Element) || !document.querySelector(BAR)) return;
    // Background fetches opt out: a LiveFeed pulling in a pushed item is
    // not something the reader asked for and is waiting on.
    if (event.target.closest("[data-loading-bar-ignore]")) return;
    track(event.target, event.detail || {});
  });

  document.addEventListener("rapid:swapped", (event) => {
    const hit = drop(event.target);
    const gone = prune();
    if (!hit && !gone) {
      // The target is still in the page and is not what the event fired
      // on (a composed fetch whose own placeholder was not in the reply):
      // match the request by what it asked for.
      const detail = event.detail || {};
      for (const [target, entry] of pending) {
        if (entry.url === detail.url && entry.method === detail.method) {
          drop(target);
          break;
        }
      }
    }
    settle();
  });

  document.addEventListener("rapid:error", (event) => {
    drop(event.target);
    prune();
    settle();
  });

  // An upload reports progress: it is alive, however long it takes.
  document.addEventListener("rapid:progress", (event) => {
    const entry = pending.get(event.target);
    if (entry) track(event.target, entry);
  });

  // Back from the page cache: whatever was in flight when the page left is gone.
  addEventListener("pageshow", (event) => {
    if (!event.persisted) return;
    for (const target of [...pending.keys()]) drop(target);
    clearTimeout(showTimer);
    showTimer = 0;
    shown = false;
    clearInterval(creepTimer);
    bars().forEach((bar) => {
      globalThis.uiMotion.cancelExit(bar);
      bar.hidden = true;
      bar.style.removeProperty("--loading-bar-progress");
    });
  });
})();
