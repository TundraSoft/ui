/*
 * Button behaviours.
 *
 * Hold to confirm ([data-hold-confirm="<ms>"], Button({ hold })): holding
 * the button — a pointer, Space or Enter — adds `is-holding` (the fill
 * sweeps for --btn-hold-duration); when the time is up it becomes
 * `is-held` and the click is replayed, so a form submits, a data-action
 * swaps, a data-confirm asks — whatever the button does. A click that was
 * not earned by a hold is stopped in the capture phase, before the rAPId
 * runtime and every other script. A click with no key or pointer down
 * before it (assistive technology activating it) goes through.
 *
 * Progress ([data-button-progress], Button({ progress })): the submit of
 * its form[data-action] (or its own data-action click), once the runtime
 * says the request left (rapid:request), marks it
 * `is-progressing` + aria-busy; rapid:progress fills --btn-progress (or
 * `is-indeterminate` while the total is unknown). The reply settles it:
 * success pops it and shows its Done face (`data-button-state="done"`,
 * the tick draws itself) for 1.6 s, a failure shows its Failed face and
 * shakes for 2.4 s; then its label comes back. The outcome is announced
 * through the toast region in the words of `data-label-done|failed`.
 * Scripts doing their own work call uiButton.progress(button, fraction),
 * with null for indeterminate and false to finish, and
 * uiButton.state(button, "done" | "failed" | null).
 *
 * Loading (`.btn--loading`, Button({ loading }), or the class a script adds
 * while it saves): a click on it — a pointer, Enter or Space, or a form's
 * implicit submission — is stopped in the capture phase, so a busy submit
 * cannot post twice. The hold hint (`[data-hold-hint]`) gets an id and
 * describes its button (`aria-describedby`) when the template could not
 * wire it (a button without an id).
 */
(() => {
  const HOLD = "[data-hold-confirm]";
  const passing = new WeakSet();
  let holding = null;
  let recent = null; // { el, at } — the last key or pointer press on a hold button

  function start(el) {
    if (holding || el.matches(":disabled, [aria-disabled='true']") || el.classList.contains("is-held")) return;
    const ms = Number(el.getAttribute("data-hold-confirm")) || 1200;
    el.style.setProperty("--btn-hold-duration", `${ms}ms`);
    el.classList.add("is-holding");
    holding = { el, timer: setTimeout(() => complete(el), ms) };
  }

  function cancel() {
    if (!holding) return;
    clearTimeout(holding.timer);
    holding.el.classList.remove("is-holding");
    holding = null;
  }

  function complete(el) {
    holding = null;
    el.classList.remove("is-holding");
    el.classList.add("is-held");
    navigator.vibrate?.(15);
    passing.add(el);
    try {
      el.click();
    } finally {
      passing.delete(el);
    }
    setTimeout(() => el.classList.remove("is-held"), 1500);
  }

  document.addEventListener("pointerdown", (event) => {
    const el = event.target.closest?.(HOLD);
    if (!el || event.button !== 0) return;
    recent = { el, at: performance.now() };
    start(el);
  });
  for (const name of ["pointerup", "pointercancel"]) document.addEventListener(name, cancel);
  document.addEventListener("pointerout", (event) => {
    if (holding && event.target === holding.el && !holding.el.contains(event.relatedTarget)) cancel();
  });
  document.addEventListener("contextmenu", (event) => {
    if (event.target.closest?.(HOLD)) event.preventDefault(); // a long press on touch
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== " " && event.key !== "Enter") return;
    const el = event.target.closest?.(HOLD);
    if (!el || el !== event.target) return;
    recent = { el, at: performance.now() };
    if (!event.repeat) start(el);
  });
  document.addEventListener("keyup", (event) => {
    if (event.key === " " || event.key === "Enter") cancel();
  });
  document.addEventListener("focusout", (event) => {
    if (holding && event.target === holding.el) cancel();
  });

  document.addEventListener("click", (event) => {
    const el = event.target.closest?.(HOLD);
    if (!el || passing.has(el)) return;
    // Assistive technology clicks with nothing pressed first: let it through.
    const pressed = recent && recent.el === el && performance.now() - recent.at < 3000;
    if (!pressed && event.detail === 0) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);

  /* ------------------------------------------------------------- loading */
  document.addEventListener("click", (event) => {
    const el = event.target.closest?.(".btn--loading");
    if (!el) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);

  let hints = 0;
  globalThis.uiInit?.("[data-hold-confirm] > [data-hold-hint]", (hint) => {
    const button = hint.parentElement;
    if (!hint.id) hint.id = `${button.id || `ui-hold-${++hints}`}-hold-hint`;
    const ids = (button.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean);
    if (!ids.includes(hint.id)) button.setAttribute("aria-describedby", [...ids, hint.id].join(" "));
  });

  /* ------------------------------------------------------------ progress */
  function progress(button, fraction) {
    if (!button) return;
    if (fraction === false) {
      button.classList.remove("is-progressing", "is-indeterminate");
      button.removeAttribute("aria-busy");
      button.style.removeProperty("--btn-progress");
      return;
    }
    button.classList.add("is-progressing");
    button.setAttribute("aria-busy", "true");
    button.classList.toggle("is-indeterminate", fraction === null);
    if (fraction !== null) button.style.setProperty("--btn-progress", String(Math.max(0, Math.min(1, fraction))));
  }

  const STATE_MS = { done: 1600, failed: 2400 };
  const stateTimers = new WeakMap();

  /** Say it where the toast region (aria-live) reads it out. */
  function announce(text) {
    const region = text && document.querySelector("#toast-region, .toast-region");
    if (!region) return;
    const live = document.createElement("span");
    live.className = "sr-only";
    live.textContent = text;
    region.append(live);
    setTimeout(() => live.remove(), 2000);
  }

  /** Show an outcome face for a moment ("done" | "failed"), or none (null). */
  function state(button, outcome) {
    if (!button) return;
    clearTimeout(stateTimers.get(button));
    if (!outcome) {
      button.removeAttribute("data-button-state");
      return;
    }
    button.setAttribute("data-button-state", outcome);
    announce(
      outcome === "done"
        ? button.getAttribute("data-label-done") ?? "Done"
        : button.getAttribute("data-label-failed") ?? "Failed",
    );
    if (outcome === "done") globalThis.uiMotion?.beat(button, "is-popping");
    else globalThis.uiMotion?.shake(button);
    stateTimers.set(button, setTimeout(() => button.removeAttribute("data-button-state"), STATE_MS[outcome] ?? 1600));
  }

  function follow(button, form) {
    const watch = globalThis.uiRequests.watch(button, form);
    // Nothing shows until the runtime says the request left: a click the
    // app cancelled, or a page without the runtime, never fills.
    watch.start = () => {
      state(button, null);
      progress(button, null);
    };
    watch.progress = (fraction) => progress(button, fraction);
    watch.done = (ok) => {
      if (!button.isConnected) return;
      if (ok) progress(button, 1);
      setTimeout(() => {
        progress(button, false);
        state(button, ok ? "done" : "failed");
      }, ok ? 200 : 0);
    };
  }

  document.addEventListener("submit", (event) => {
    const form = event.target;
    const button = event.submitter;
    if (!form?.matches?.("form[data-action]") || !button?.matches?.("[data-button-progress]")) return;
    follow(button, form);
  });
  document.addEventListener("click", (event) => {
    const button = event.target.closest?.("[data-button-progress][data-action]");
    if (button && !button.matches("form")) follow(button);
  });

  globalThis.uiButton = { progress, state };
})();
