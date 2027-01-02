/*
 * Exit animations, one way for the whole kit. Showing a panel needs no
 * script support: clearing `hidden` starts its `*-in` keyframes (see
 * styles/motion.css). Hiding one goes through `uiMotion.exit(el, done)`:
 * the element gets `.is-closing`, its stylesheet's `.is-closing` rule
 * plays the `*-out` animation, and `done` (which sets `hidden`, removes
 * the node, calls `dialog.close()`…) runs once that animation ends. When
 * nothing animates — no `.is-closing` rule, reduced motion (reset.css
 * zeroes every duration but the short fade of a few surfaces), a detached
 * node — `done` runs at once, so a script never waits on an animation
 * that is not coming.
 *
 * A second `exit()` on an element already leaving is ignored (the first
 * `done` still runs); `uiMotion.cancelExit(el)` takes an element out of
 * a pending exit (it was reopened mid-animation).
 *
 * `uiMotion.beat(el, className)` replays a one-off beat (a pop, a shake);
 * `uiMotion.shake(control)` shakes a refused field's visible frame;
 * `uiMotion.fold(row, done)` / `uiMotion.unfold(row)` close a row of a
 * list to nothing and open it again (a dismissed or deleted row).
 *
 * Shared scripts load before every component script (scripts/build-js.ts
 * sorts shared/js first), so `uiMotion` is there for all of them.
 */
(() => {
  const pending = new WeakMap();

  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  function exit(el, done, { className = "is-closing" } = {}) {
    if (pending.has(el)) return;
    // Reduced motion is not a shortcut here: the surfaces reset.css keeps
    // a fade for still play it, and everything else is zeroed there, so it
    // finishes at once below.
    if (!el?.isConnected) {
      done?.();
      return;
    }
    // What the closing class starts, and nothing else: an animation or a
    // transition already running on the element (a hover colour) neither
    // stands in for an exit nor ends one early. Its descendants and
    // pseudo-elements count — a Sheet's exit is on its panel and backdrop,
    // a Lightbox's on its figure — but not an endless one (a spinner).
    const all = () => el.getAnimations({ subtree: true });
    const before = new Set(all());
    el.classList.add(className);
    getComputedStyle(el).opacity; // start what the class changes
    const end = (a) => a.effect?.getComputedTiming().endTime;
    const started = all().filter((a) => !before.has(a) && Number.isFinite(end(a)));
    const total = Math.max(0, ...started.map(end));
    if (total < 20) {
      el.classList.remove(className);
      done?.();
      return;
    }
    let settled = false;
    const stop = () => {
      if (settled) return false;
      settled = true;
      pending.delete(el);
      clearTimeout(timer);
      el.classList.remove(className);
      return true;
    };
    const finish = () => {
      if (stop()) done?.();
    };
    // `finished` settles when the animation ends or is cancelled (display:
    // none from elsewhere).
    Promise.allSettled(started.map((a) => a.finished)).then(finish);
    // Never stranded: a tab in the background may hold an animation back.
    const timer = setTimeout(finish, total + 50);
    pending.set(el, {
      finish,
      cancel: () => {
        stop();
      },
    });
  }

  const cancelExit = (el) => pending.get(el)?.cancel();
  const isExiting = (el) => pending.has(el);

  /**
   * Play a one-off beat on an element (`ui-shake`, `ui-pop`…): adds the
   * class, removes it when its animation ends, so the next call replays it.
   * Nothing under reduced motion. `played` is the part that moves, when the
   * class sits on its parent.
   */
  function beat(el, className, played = el) {
    if (!el || reduced()) return;
    el.classList.remove(className);
    void el.offsetWidth; // restart an animation already playing
    el.classList.add(className);
    const end = (event) => {
      if (event.target !== played) return;
      el.classList.remove(className);
      el.removeEventListener("animationend", end);
      el.removeEventListener("animationcancel", end);
    };
    el.addEventListener("animationend", end);
    el.addEventListener("animationcancel", end);
  }

  /** The visible frame of a control: its group, its field, else itself. */
  const frameOf = (control) =>
    control?.closest?.(
      ".input-group, .input-icon, .input-float, .combobox__field, .number-input, .datepicker__trigger, .datepicker__field, .timepicker__field, .otp, .editor, .choice, .switch",
    ) ?? control;

  /** A field the form refused shakes once (form.js, and any app's own check). */
  const shake = (control) => beat(frameOf(control), "is-shaking");

  /**
   * Fold a row out of its list (motion.css `.is-folding`: its height closes
   * while it fades), then run `done` — which usually sets `hidden`, so an
   * Undo can bring the same row back with `unfold()`. A row of a table
   * does not take a height below its content: it only fades.
   */
  function fold(el, done) {
    if (!el?.isConnected) {
      done?.();
      return;
    }
    el.style.setProperty("--fold-height", `${el.offsetHeight}px`);
    exit(el, () => {
      el.style.removeProperty("--fold-height");
      done?.();
    }, { className: "is-folding" });
  }

  /** Show a folded row again (clears `hidden`) and open it back to its height. */
  function unfold(el) {
    if (!el) return;
    cancelExit(el);
    el.hidden = false;
    el.style.setProperty("--fold-height", `${el.offsetHeight}px`);
    el.classList.remove("is-unfolding");
    void el.offsetWidth;
    el.classList.add("is-unfolding");
    let settled = false;
    const end = (event) => {
      if (event && event.target !== el) return;
      if (settled) return;
      settled = true;
      el.classList.remove("is-unfolding");
      el.style.removeProperty("--fold-height");
      el.removeEventListener("animationend", end);
    };
    el.addEventListener("animationend", end);
    // Reduced motion zeroes the animation; a background tab may hold it.
    setTimeout(end, 600);
  }

  globalThis.uiMotion = { exit, cancelExit, isExiting, reduced, beat, shake, fold, unfold };
})();
