/*
 * Exit animations, one way for the whole kit. Showing a panel needs no
 * script support: clearing `hidden` starts its `*-in` keyframes (see
 * styles/motion.css). Hiding one goes through `uiMotion.exit(el, done)`:
 * the element gets `.is-closing`, its stylesheet's `.is-closing` rule
 * plays the `*-out` animation, and `done` (which sets `hidden`, removes
 * the node, calls `dialog.close()`…) runs once that animation ends. When
 * nothing animates — no `.is-closing` rule, reduced motion with every
 * duration zeroed by reset.css, a detached node — `done` runs at once, so
 * a script never waits on an animation that is not coming.
 *
 * A second `exit()` on an element already leaving is ignored (the first
 * `done` still runs); `uiMotion.cancelExit(el)` takes an element out of
 * a pending exit (it was reopened mid-animation).
 *
 * Shared scripts load before every component script (scripts/build-js.ts
 * sorts shared/js first), so `uiMotion` is there for all of them.
 */
(() => {
  const pending = new WeakMap();

  const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

  /** Longest animation or transition the element will play, in ms. */
  function longest(el) {
    const cs = getComputedStyle(el);
    const ms = (list) =>
      list.split(",").map((s) => {
        const t = s.trim();
        return t.endsWith("ms") ? parseFloat(t) : parseFloat(t) * 1000;
      });
    const a = cs.animationName !== "none"
      ? Math.max(...ms(cs.animationDuration).map((d, i) => d + (ms(cs.animationDelay)[i] ?? 0)))
      : 0;
    const t = cs.transitionProperty !== "none" && cs.transitionProperty !== "all"
      ? Math.max(...ms(cs.transitionDuration).map((d, i) => d + (ms(cs.transitionDelay)[i] ?? 0)))
      : 0;
    return Math.max(a, t) || 0;
  }

  function exit(el, done, { className = "is-closing" } = {}) {
    if (!el) {
      done?.();
      return;
    }
    if (pending.has(el)) return;
    if (!el.isConnected || reduced()) {
      done?.();
      return;
    }
    // What the closing class starts, and nothing else: an animation or a
    // transition already running on the element (a hover colour) neither
    // stands in for an exit nor ends one early. Its descendants and
    // pseudo-elements count — a Sheet's exit is on its panel and backdrop,
    // a Lightbox's on its figure — but not an endless one (a spinner).
    const own = typeof el.getAnimations === "function";
    const all = () => el.getAnimations({ subtree: true });
    const before = own ? new Set(all()) : null;
    el.classList.add(className);
    let started = null;
    let total;
    if (own) {
      getComputedStyle(el).opacity; // start what the class changes
      started = all().filter((a) => !before.has(a) && Number.isFinite(a.effect?.getComputedTiming?.().endTime));
      total = Math.max(0, ...started.map((a) => a.effect?.getComputedTiming?.().endTime ?? 0));
    } else total = longest(el);
    if (total < 20) {
      el.classList.remove(className);
      done?.();
      return;
    }
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      pending.delete(el);
      el.removeEventListener("animationend", onEnd);
      el.removeEventListener("transitionend", onEnd);
      clearTimeout(timer);
      el.classList.remove(className);
      done?.();
    };
    const onEnd = (event) => {
      if (event.target === el) finish();
    };
    // `finished` settles when the animation ends or is cancelled (display:
    // none from elsewhere); without getAnimations, the first end event.
    if (started) Promise.allSettled(started.map((a) => a.finished)).then(finish);
    else {
      el.addEventListener("animationend", onEnd);
      el.addEventListener("transitionend", onEnd);
    }
    // Never stranded: a tab in the background may hold an animation back.
    const timer = setTimeout(finish, total + 50);
    pending.set(el, {
      finish,
      cancel: () => {
        if (settled) return;
        settled = true;
        pending.delete(el);
        el.removeEventListener("animationend", onEnd);
        el.removeEventListener("transitionend", onEnd);
        clearTimeout(timer);
        el.classList.remove(className);
      },
    });
  }

  const cancelExit = (el) => pending.get(el)?.cancel();
  const isExiting = (el) => pending.has(el);

  globalThis.uiMotion = { exit, cancelExit, isExiting, reduced };
})();
