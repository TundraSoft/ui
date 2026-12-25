/*
 * Tour ([data-tour]): [data-tour-start="#id"] starts it (or
 * data-tour-start-on="load", once per browser when data-tour-key names a
 * localStorage key). One step shows at a time: its target is scrolled
 * into view, the spotlight is sized to it (CSSOM), the card is placed
 * beside it with shared/js/float.js (flipped when there is no room) and
 * follows scroll and resize. The page behind does not scroll while it runs,
 * Tab is trapped in the card, and a press on the scrim changes nothing; → /
 * Next and ← / Back move (mirrored right to left) wherever focus is; Done,
 * Skip and Escape end it and focus goes back to the starter. A step whose
 * target is not on the page is passed over and not counted. Fires `tour:step` ({ index, total, target }) and
 * `tour:done` ({ completed }) on the root.
 *
 * @event tour:step { index, total, target }: on the tour for each step shown
 * @event tour:done { completed }: on the tour when it ends; `completed` is
 *   false when it was left early
 */
(() => {
  const SPOT_PAD = 6;
  const running = new Map(); // root → { index, starter, stop }

  const reduced = () => globalThis.uiMotion.reduced(); // shared/js/motion.js
  const steps = (root) => [...root.querySelectorAll("[data-tour-step]")];
  const card = (root) => root.querySelector(".tour__card");
  const spot = (root) => root.querySelector(".tour__spot");
  const targetOf = (step) => globalThis.uiFind(step.getAttribute("data-tour-target"));
  /** The steps this page can show: a centred one, or one whose target is here. */
  const live = (root) => steps(root).filter((step) => !step.getAttribute("data-tour-target") || targetOf(step));

  /** Reads (or, with `save`, writes) whether the tour was done; no storage → never done. */
  function stored(root, save) {
    const key = root.getAttribute("data-tour-key");
    if (!key) return false;
    try {
      if (save) localStorage.setItem(key, "done");
      return localStorage.getItem(key) === "done";
    } catch {
      return false; // no storage: the tour simply runs again next time
    }
  }

  function sideFor(placement, panel) {
    const rtl = getComputedStyle(panel).direction === "rtl";
    if (placement === "start") return rtl ? "right" : "left";
    if (placement === "end") return rtl ? "left" : "right";
    return placement === "top" ? "top" : "bottom";
  }

  function place(root) {
    const run = running.get(root);
    if (!run) return;
    const target = run.step ? targetOf(run.step) : null;
    const c = card(root);
    const s = spot(root);
    if (!c || !s) return;
    const float = globalThis.uiFloat;
    if (!target) {
      float.clear(c);
      Object.assign(s.style, { width: "0px", height: "0px", left: "50%", top: "50%" });
      return;
    }
    const r = target.getBoundingClientRect();
    const px = (n) => `${Math.round(n)}px`;
    Object.assign(s.style, {
      left: px(r.left - SPOT_PAD),
      top: px(r.top - SPOT_PAD),
      width: px(r.width + 2 * SPOT_PAD),
      height: px(r.height + 2 * SPOT_PAD),
    });
    const offset = SPOT_PAD + 10;
    const side = sideFor(run.step.getAttribute("data-placement"), c);
    float.place(target, c, { side, offset });
    // Beside a wide target (a full-width field) there is room on neither
    // side: float.js flips but cannot shift sideways, so fall through
    // to below / above.
    if (side === "left" || side === "right") {
      const b = c.getBoundingClientRect();
      if (b.left < 0 || b.right > document.documentElement.clientWidth) {
        float.place(target, c, { side: "bottom", offset });
      }
    }
  }

  /** Shows the step `by` places from the current one (0: the first); past the last, the tour is done. */
  function show(root, by) {
    const run = running.get(root);
    if (!run) return;
    const all = live(root);
    const i = run.step ? all.indexOf(run.step) + by : 0;
    if (i < 0) return;
    if (i >= all.length) {
      end(root, true);
      return;
    }
    const step = run.step = all[i];
    steps(root).forEach((s) => (s.hidden = s !== step));
    const progress = root.querySelector("[data-tour-progress]");
    if (progress) {
      progress.textContent = globalThis.uiFormat.fill(
        progress.getAttribute("data-label-progress") || "{n} of {total}",
        { n: i + 1, total: all.length },
      );
    }
    const back = root.querySelector("[data-tour-back]");
    if (back) back.disabled = i === 0;
    const next = root.querySelector("[data-tour-next]");
    if (next) {
      next.textContent = i === all.length - 1
        ? next.getAttribute("data-label-done") || "Done"
        : next.getAttribute("data-label-next") || "Next";
    }
    const c = card(root);
    // The card's own aria-label ("Tour") is part of the name: it names itself first.
    c?.setAttribute("aria-labelledby", `${c.id} ${step.id}-title`);
    // The step's text is read with its title when focus lands on the card.
    if (step.querySelector(".tour__body[id]")) c?.setAttribute("aria-describedby", `${step.id}-body`);
    else c?.removeAttribute("aria-describedby");
    const target = targetOf(step);
    if (target) {
      target.scrollIntoView({ block: "center", inline: "nearest", behavior: reduced() ? "instant" : "smooth" });
    }
    place(root);
    c?.focus({ preventScroll: true });
    root.dispatchEvent(
      new CustomEvent("tour:step", { bubbles: true, detail: { index: i, total: all.length, target } }),
    );
  }

  function start(root, starter) {
    if (running.has(root) || !live(root).length) return;
    globalThis.uiMotion.cancelExit(root);
    const run = { step: null, starter: starter ?? document.activeElement };
    running.set(root, run);
    root.hidden = false;
    globalThis.uiScrollLock.hold(root);
    globalThis.uiLayer.transient(root, () => end(root, false)); // Escape
    // A tour swapped out mid-run lets go of its listeners.
    const update = () => {
      if (root.isConnected) place(root);
      else drop(root);
    };
    addEventListener("scroll", update, { capture: true, passive: true });
    addEventListener("resize", update, { passive: true });
    run.stop = () => {
      removeEventListener("scroll", update, { capture: true });
      removeEventListener("resize", update);
    };
    show(root, 0);
  }

  function drop(root) {
    running.get(root)?.stop?.();
    running.delete(root);
    globalThis.uiScrollLock.release(root);
    globalThis.uiLayer.closed(root);
  }
  document.addEventListener("rapid:swapped", () => {
    for (const root of running.keys()) if (!root.isConnected) drop(root);
  });

  function end(root, completed) {
    const run = running.get(root);
    if (!run) return;
    drop(root);
    stored(root, true);
    globalThis.uiMotion.exit(root, () => {
      // Back to the starter; started by the page itself, to the next control.
      if (!globalThis.uiFocus.to(run.starter)) globalThis.uiFocus.leave(root);
      root.hidden = true;
      steps(root).forEach((step) => (step.hidden = true));
      const c = card(root);
      if (c) globalThis.uiFloat.clear(c);
    });
    root.dispatchEvent(new CustomEvent("tour:done", { bubbles: true, detail: { completed } }));
  }

  document.addEventListener("click", (event) => {
    const starter = event.target.closest?.("[data-tour-start]");
    if (starter) {
      const root = globalThis.uiFind(starter.getAttribute("data-tour-start"));
      if (root?.hasAttribute("data-tour")) {
        event.preventDefault();
        start(root, starter);
      }
      return;
    }
    const root = event.target.closest?.("[data-tour]");
    if (!root || !running.has(root)) return;
    if (event.target.closest("[data-tour-next]")) show(root, 1);
    else if (event.target.closest("[data-tour-back]")) show(root, -1);
    else if (event.target.closest("[data-tour-skip]")) {
      end(root, false);
    }
  });

  // A press on the scrim leaves focus where it is, in the card.
  document.addEventListener("pointerdown", (event) => {
    if (event.target.closest?.("[data-tour-scrim]")) event.preventDefault();
  });
  document.addEventListener("mousedown", (event) => {
    if (event.target.closest?.("[data-tour-scrim]")) event.preventDefault();
  });

  // The keys work wherever focus is while a tour runs (but in a dialog opened over it).
  document.addEventListener("keydown", (event) => {
    const root = [...running.keys()].at(-1);
    const c = root && card(root);
    if (!c || (!root.contains(event.target) && event.target.closest?.("dialog"))) return;
    const { uiFocus, uiKeys } = globalThis;
    if (event.key === "Tab") {
      const list = uiFocus.list(c);
      const at = list.indexOf(document.activeElement);
      const last = list.length - 1;
      if (event.shiftKey ? at > 0 : at >= 0 && at < last) return;
      if (!event.shiftKey && document.activeElement === c) return;
      event.preventDefault();
      uiFocus.to(list[event.shiftKey ? last : 0]);
      return;
    }
    if (event.target.matches?.("input, textarea, select, [contenteditable]")) return;
    // Next is the arrow that points along the line: → left to right, ← in RTL.
    const by = uiKeys.step(event, { within: c });
    if (!by) return;
    event.preventDefault();
    // A held key walks the steps but does not end the tour.
    if (event.repeat && by > 0 && running.get(root).step === live(root).at(-1)) return;
    show(root, by);
  });

  // Focus that escapes the card (a click on the scrim) comes back to it.
  document.addEventListener("focusin", (event) => {
    running.forEach((_, root) => {
      const c = card(root);
      if (c && !c.contains(event.target)) c.focus({ preventScroll: true });
    });
  });

  globalThis.uiInit('[data-tour][data-tour-start-on="load"]', (root) => {
    if (root.hasAttribute("data-tour-started") || stored(root)) return;
    root.setAttribute("data-tour-started", "");
    start(root, null);
  });
})();
