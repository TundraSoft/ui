/*
 * PullRefresh ([data-pull-refresh]).
 *
 * The gesture: only at the very top of the scroller (the region's own
 * scroll box, or the page with data-pull-refresh-scroll="page"), a drag
 * that moves down by 5px — and more down than sideways — becomes a pull;
 * anything else is left to the browser. The content travels on a curve
 * that keeps slowing (2 × threshold × (1 − e^(−d / 2.5 × threshold))), so
 * it never meets a hard stop; past the threshold the root is `armed` and
 * the cue says "Release to refresh". A second finger or pointer is
 * ignored; a pull that finds the scroller no longer at its top is dropped.
 *
 * Touch uses touch events (a pointer would be cancelled the moment the
 * browser started scrolling). The touchmove listener that may cancel the
 * scroll is attached, non-passive, only while the scroller rests at its
 * top — the browser has to know about a blocking listener before the
 * touch starts, so "only while pulling" is as close as the platform
 * allows — and it calls preventDefault only once the pull has started.
 * Everywhere below the top, scrolling stays passive. A mouse or pen
 * drags the same way (pointer events, captured once the pull starts;
 * selection is cleared and turned off only for the pull, and the click
 * that ends it is swallowed). Fields, buttons and links never start a
 * mouse pull, so selecting text in them works as always.
 *
 * Letting go past the line, or the Refresh button (`[data-pull-refresh-
 * button]` inside, or `[data-pull-refresh-for="#id"]` anywhere), refreshes:
 *   1. With rAPId's runtime: `rapid.swap(action, target, { swap })` when the
 *      root has data-pull-refresh-action, else `rapid.refresh(target)`. The
 *      cue holds its spinner until the request settles (its promise,
 *      `rapid:swapped` / `rapid:error` on the target, or 15 s). The target
 *      is the root's `data-target` selector, else the content region.
 *      `rapid.refresh` re-fetches only a region the runtime swapped in
 *      itself; when it resolves false without a request ever starting,
 *      the refresh continues as if there were no runtime.
 *   2. Otherwise a cancelable `pullrefresh:refresh` event on the root,
 *      `detail: { target, done(ok?) }`: a page that calls preventDefault()
 *      refreshes the content itself and calls done() (done(false) on a
 *      failure); the cue waits for it (15 s at most).
 *   3. Nobody handled it: with an action the page goes to it — exactly what
 *      the Refresh link does without JS, so the author asked for it; with
 *      neither an action nor a handler nothing can refresh, so the cue
 *      settles back and a console warning names the region. It never
 *      reloads the page on its own: a reload would throw away scroll,
 *      form state and everything else the author did not ask to lose.
 * "Refreshing…" and then "Updated" (or "Couldn't refresh") are announced
 * through the root's polite status line.
 *
 * Reduced motion: the content does not travel; the cue fades in over the
 * top edge with the pull and fades out when it is done.
 */
(() => {
  const TIMEOUT = 15000;
  const LOCK = 5;
  const FIELDS = "input, select, textarea, [contenteditable]";
  const MOUSE_SKIP = "a, button, label, summary, input, select, textarea, [contenteditable], [role=button]";
  const warned = new WeakSet();
  const states = new WeakMap();

  const reduced = () => globalThis.uiMotion?.reduced?.() ?? false;
  const word = (root, attr, fallback) => root.getAttribute(attr) ?? fallback;
  const isPage = (root) => root.getAttribute("data-pull-refresh-scroll") === "page";
  const threshold = (root) => Number(root.getAttribute("data-pull-refresh-threshold")) || 64;
  const viewportOf = (root) => root.querySelector(".pull-refresh__viewport");
  const contentOf = (root) => root.querySelector(".pull-refresh__content");
  const scrollTop = (root) =>
    isPage(root) ? (document.scrollingElement || document.documentElement).scrollTop : viewportOf(root)?.scrollTop ?? 0;
  const atTop = (root) => scrollTop(root) <= 0;

  /** The region a refresh replaces. */
  const targetOf = (root) => {
    const selector = root.getAttribute("data-target");
    return (selector && globalThis.uiFind?.(selector)) || contentOf(root);
  };

  function stateOf(root) {
    let s = states.get(root);
    if (!s) {
      s = { state: "idle", y: 0, finish: null, blocking: false, settleTimer: 0 };
      states.set(root, s);
    }
    return s;
  }

  function setText(root, attr, fallback) {
    const text = root.querySelector("[data-pull-refresh-text]");
    if (text) text.textContent = word(root, attr, fallback);
  }

  function announce(root, attr, fallback) {
    const status = root.querySelector("[data-pull-refresh-status]");
    if (!status) return;
    status.textContent = "";
    // A fresh text node on the next frame is announced even when the words repeat.
    requestAnimationFrame(() => (status.textContent = word(root, attr, fallback)));
  }

  function setState(root, state) {
    stateOf(root).state = state;
    root.setAttribute("data-pull-refresh-state", state);
  }

  /** The content's travel and the cue's progress. */
  function place(root, y, progress) {
    stateOf(root).y = y;
    root.style.setProperty("--pull-refresh-y", `${reduced() ? 0 : y}px`);
    root.style.setProperty("--pull-refresh-progress", String(progress));
  }

  function holdHeight(root) {
    const cue = root.querySelector(".pull-refresh__cue");
    return cue ? cue.offsetHeight : 52;
  }

  /** Back to rest, on the drawer curve; the cue fades. */
  function settle(root) {
    const s = stateOf(root);
    clearTimeout(s.settleTimer);
    setState(root, "settling");
    root.style.setProperty("--pull-refresh-y", "0px");
    s.y = 0;
    const done = () => {
      if (s.state !== "settling") return;
      setState(root, "idle");
      place(root, 0, 0);
      setText(root, "data-label-pull", "Pull to refresh");
    };
    // The travel (--duration-base) and the cue's fade (--duration-exit)
    // are both over by then; a timer, because a transition that never
    // starts (reduced motion, nothing moved) sends no transitionend.
    s.settleTimer = setTimeout(done, 260);
  }

  function refresh(root) {
    const s = stateOf(root);
    if (s.state === "refreshing") return;
    clearTimeout(s.settleTimer);
    setState(root, "refreshing");
    place(root, holdHeight(root), 1);
    setText(root, "data-label-refreshing", "Refreshing…");
    announce(root, "data-label-refreshing", "Refreshing…");

    const target = targetOf(root);
    const action = root.getAttribute("data-pull-refresh-action");
    const swap = root.getAttribute("data-pull-refresh-swap") || undefined;
    let over = false;
    let timer = 0;
    const cleanups = [];

    const finish = (ok) => {
      if (over) return;
      over = true;
      clearTimeout(timer);
      cleanups.forEach((fn) => fn());
      s.finish = null;
      if (ok === null) {
        settle(root);
        return;
      }
      setText(root, ok ? "data-label-updated" : "data-label-failed", ok ? "Updated" : "Couldn't refresh");
      announce(root, ok ? "data-label-updated" : "data-label-failed", ok ? "Updated" : "Couldn't refresh");
      settle(root);
    };
    s.finish = finish;
    timer = setTimeout(() => finish(false), TIMEOUT);

    const onSwapped = (event) => {
      if (target && (event.target === target || target.contains(event.target))) finish(true);
    };
    const onError = (event) => {
      if (target && (event.target === target || target.contains(event.target))) finish(false);
    };
    document.addEventListener("rapid:swapped", onSwapped);
    document.addEventListener("rapid:error", onError);
    cleanups.push(() => {
      document.removeEventListener("rapid:swapped", onSwapped);
      document.removeEventListener("rapid:error", onError);
    });

    const withoutRuntime = () => {
      const event = new CustomEvent("pullrefresh:refresh", {
        bubbles: true,
        cancelable: true,
        detail: { target, done: (ok) => finish(ok !== false) },
      });
      root.dispatchEvent(event);
      if (event.defaultPrevented) return;
      if (action) {
        // What the Refresh link does without JS: the spinner stays until the page goes.
        location.assign(action);
        return;
      }
      if (!warned.has(root)) {
        warned.add(root);
        console.info(
          `@tundralibs/ui: pull-refresh${
            root.id ? ` #${root.id}` : ""
          } has nothing to refresh with (no rAPId runtime, no action, no pullrefresh:refresh handler)`,
        );
      }
      finish(null);
    };

    const rapid = globalThis.rapid;
    if (rapid && target && action && typeof rapid.swap === "function") {
      Promise.resolve(rapid.swap(action, target, swap ? { swap } : undefined)).then(
        (ok) => finish(ok !== false),
        () => finish(false),
      );
      return;
    }
    if (rapid && target && typeof rapid.refresh === "function") {
      let started = false;
      const onRequest = () => (started = true);
      target.addEventListener("rapid:request", onRequest);
      cleanups.push(() => target.removeEventListener("rapid:request", onRequest));
      Promise.resolve(rapid.refresh(target)).then(
        (ok) => {
          if (ok === false && !started) {
            target.removeEventListener("rapid:request", onRequest);
            if (!over) withoutRuntime();
            return;
          }
          finish(ok !== false);
        },
        () => finish(false),
      );
      return;
    }
    withoutRuntime();
  }

  /** While the scroller rests at its top, a touch there may become a pull. */
  function syncBlocking(root, onMove) {
    const s = stateOf(root);
    const want = atTop(root) || s.pull;
    if (want && !s.blocking) root.addEventListener("touchmove", onMove, { passive: false });
    else if (!want && s.blocking) root.removeEventListener("touchmove", onMove);
    s.blocking = Boolean(want);
  }

  function setup(root) {
    const s = stateOf(root);
    const viewport = viewportOf(root);

    const begin = (pull) => {
      if (s.state !== "idle" || !atTop(root)) return;
      s.pull = pull;
    };

    /** The pull's travel for `dy` px of finger movement. */
    const travel = (dy) => {
      const t = threshold(root);
      return 2 * t * (1 - Math.exp(-dy / (2.5 * t)));
    };

    /** Returns true while the movement belongs to the pull. */
    const follow = (x, y) => {
      const pull = s.pull;
      if (!pull) return false;
      const dx = x - pull.x0;
      const dy = y - pull.y0;
      if (!pull.live) {
        if (Math.abs(dx) < LOCK && Math.abs(dy) < LOCK) return false;
        if (dy <= 0 || Math.abs(dx) > Math.abs(dy) || !atTop(root)) {
          s.pull = null;
          return false;
        }
        pull.live = true;
        pull.y0 = y;
        setState(root, "pulling");
        pull.onLive?.();
      }
      const t = threshold(root);
      const px = travel(Math.max(0, y - pull.y0));
      place(root, px, Math.min(1, px / t));
      const armed = px >= t;
      if (armed !== (s.state === "armed")) {
        setState(root, armed ? "armed" : "pulling");
        setText(
          root,
          armed ? "data-label-release" : "data-label-pull",
          armed ? "Release to refresh" : "Pull to refresh",
        );
      }
      return true;
    };

    const release = (cancelled) => {
      const pull = s.pull;
      s.pull = null;
      root.classList.remove("is-pulling");
      if (!pull || !pull.live) return;
      if (!cancelled && s.state === "armed") refresh(root);
      else settle(root);
    };

    /* Touch. */
    const onMove = (event) => {
      const pull = s.pull;
      if (!pull || pull.kind !== "touch") return;
      if (event.touches.length > 1) return release(true);
      const touch = [...event.changedTouches].find((t) => t.identifier === pull.id);
      if (!touch) return;
      if (follow(touch.clientX, touch.clientY) && event.cancelable) event.preventDefault();
    };
    root.addEventListener("touchstart", (event) => {
      if (s.pull) {
        // A second finger: not a pull any more.
        if (event.touches.length > 1) release(true);
        return;
      }
      if (event.touches.length !== 1 || event.target.closest?.(FIELDS)) return;
      const touch = event.touches[0];
      begin({ kind: "touch", id: touch.identifier, x0: touch.clientX, y0: touch.clientY, live: false });
      syncBlocking(root, onMove);
    }, { passive: true });
    const touchEnd = (event) => {
      const pull = s.pull;
      if (!pull || pull.kind !== "touch") return;
      if (![...event.changedTouches].some((t) => t.identifier === pull.id)) return;
      release(event.type === "touchcancel");
      syncBlocking(root, onMove);
    };
    root.addEventListener("touchend", touchEnd);
    root.addEventListener("touchcancel", touchEnd);

    /* Mouse and pen. */
    let swallow = false;
    root.addEventListener("pointerdown", (event) => {
      if (event.pointerType === "touch" || event.button !== 0 || s.pull) return;
      if (event.target.closest?.(MOUSE_SKIP)) return;
      begin({
        kind: "pointer",
        id: event.pointerId,
        x0: event.clientX,
        y0: event.clientY,
        live: false,
        onLive: () => {
          root.classList.add("is-pulling");
          getSelection()?.removeAllRanges();
          try {
            root.setPointerCapture(event.pointerId);
          } catch { /* the pointer is gone */ }
        },
      });
    });
    root.addEventListener("pointermove", (event) => {
      const pull = s.pull;
      if (!pull || pull.kind !== "pointer" || event.pointerId !== pull.id) return;
      if (follow(event.clientX, event.clientY)) event.preventDefault();
    });
    const pointerEnd = (event) => {
      const pull = s.pull;
      if (!pull || pull.kind !== "pointer" || event.pointerId !== pull.id) return;
      if (pull.live) {
        swallow = true;
        setTimeout(() => (swallow = false), 0);
      }
      release(event.type === "pointercancel");
    };
    root.addEventListener("pointerup", pointerEnd);
    root.addEventListener("pointercancel", pointerEnd);
    root.addEventListener("click", (event) => {
      if (!swallow) return;
      swallow = false;
      event.preventDefault();
      event.stopPropagation();
    }, true);
    root.addEventListener("dragstart", (event) => {
      if (s.pull?.live) event.preventDefault();
    });

    /* Keep the blocking listener only where a pull can start. */
    const onScroll = () => {
      if (s.pull?.live && !atTop(root)) release(true);
      syncBlocking(root, onMove);
    };
    if (isPage(root)) addEventListener("scroll", onScroll, { passive: true });
    else viewport?.addEventListener("scroll", onScroll, { passive: true });
    syncBlocking(root, onMove);
  }

  // The Refresh button: inside the region, or anywhere naming it.
  document.addEventListener("click", (event) => {
    const button = event.target.closest?.("[data-pull-refresh-button], [data-pull-refresh-for]");
    if (!button) return;
    const forSel = button.getAttribute("data-pull-refresh-for");
    const root = forSel ? globalThis.uiFind?.(forSel) : button.closest("[data-pull-refresh]");
    if (!root || !root.matches("[data-pull-refresh]")) return;
    event.preventDefault();
    refresh(root);
  });

  globalThis.uiInit("[data-pull-refresh]", setup);
})();
