/*
 * One-time code cells. Everything here is an enhancement over the single
 * .otp__value input that the markup submits:
 *
 *  - typing a character fills the cell and advances; Backspace on an
 *    empty cell walks back and clears; Arrow keys, Home and End move; Delete clears
 *  - a paste, an SMS autofill or a password-manager fill that lands more
 *    than one character in a cell is spread across the cells from there
 *  - the carrier input is kept in sync (it is what the form submits) and
 *    taken out of the tab order; on load the cells mirror a prefilled
 *    carrier value (a re-render after a failed attempt)
 *  - when every cell is filled: `otp:complete` bubbles from the root
 *    (detail: { value }), and with [data-otp-submit] the surrounding
 *    form is submitted via requestSubmit() so rAPId's submit handler
 *    sees it like any other submit. A code already in the markup when it
 *    renders is never reported or submitted: only typing, a paste or an
 *    autofill is.
 *
 * Result states (checking / ok / bad) are at the end of the file.
 *
 * Delegated from document; re-syncs after every rAPId swap.
 *
 * @event otp:complete { value }: on the root when every cell is filled, before
 *   `autoSubmit` submits
 * @listens otp:checking, otp:ok, otp:bad: shows that result state on the root
 *   it is sent to
 */
(() => {
  const cellsOf = (root) => Array.from(root.querySelectorAll(".otp__cell"));
  const carrierOf = (root) => root.querySelector(".otp__value");

  function allowed(root, text) {
    const numeric = root.getAttribute("data-otp-mode") !== "alphanumeric";
    return (text || "").replace(numeric ? /[^0-9]/g : /[^0-9a-zA-Z]/g, "");
  }

  function sync(root, { fromCarrier = false, quiet = false } = {}) {
    const cells = cellsOf(root);
    const carrier = carrierOf(root);
    if (!cells.length || !carrier) return;

    if (fromCarrier) {
      const chars = allowed(root, carrier.value).slice(0, cells.length);
      cells.forEach((c, i) => c.value = chars[i] ?? "");
    }
    const value = cells.map((c) => c.value).join("");
    carrier.value = value;
    carrier.setAttribute("tabindex", "-1");
    carrier.setAttribute("aria-hidden", "true");
    // The Otp's own label names the field a page without the script shows; a click on it belongs to the cells now.
    const label = root.querySelector(`:scope > label[for="${CSS.escape(carrier.id)}"]`);
    if (label) label.htmlFor = cells[0].id;
    cells.forEach((c) => c.toggleAttribute("data-filled", c.value !== ""));
    // The first empty cell is the one Tab lands on.
    const firstEmpty = cells.findIndex((c) => !c.value);
    cells.forEach((c, i) => c.setAttribute("tabindex", i === (firstEmpty < 0 ? 0 : firstEmpty) ? "0" : "-1"));

    // Complete means every cell is filled with a code not reported yet:
    // the attribute remembers the last one, so overtyping one digit of a
    // full code reports again. A code that was already there when the page
    // (or a swapped fragment) rendered is remembered without a report —
    // the server re-renders the wrong code after a failed attempt, and
    // submitting that again would loop until the account locks.
    if (value.length === cells.length && root.getAttribute("data-otp-completed") !== value) {
      root.setAttribute("data-otp-completed", value);
      if (quiet) return;
      root.dispatchEvent(new CustomEvent("otp:complete", { bubbles: true, detail: { value } }));
      // Submit the way a click on the submit button would (validation, the
      // submit event rAPId listens to).
      if (root.hasAttribute("data-otp-submit")) root.closest("form")?.requestSubmit();
    } else if (value.length < cells.length) {
      root.removeAttribute("data-otp-completed");
    }
  }

  /* Write `text` starting at cell `from`, advance focus past the last written cell. */
  function fill(root, from, text) {
    const cells = cellsOf(root);
    const chars = allowed(root, text);
    if (!chars) {
      cells[from].value = "";
      sync(root);
      return;
    }
    let i = from;
    for (const ch of chars) {
      if (i >= cells.length) break;
      cells[i].value = ch;
      i++;
    }
    sync(root);
    cells[Math.min(i, cells.length - 1)].focus();
  }

  // An IME (a CJK keyboard, Android's predictive keyboard on an
  // alphanumeric code) composes in the cell first: rewriting the cell or
  // moving focus mid-composition breaks it, so the cell is read once the
  // composition ends.
  const take = (event) => {
    const cell = event.target.closest?.(".otp__cell");
    if (!cell) return;
    const root = cell.closest("[data-otp]");
    const cells = cellsOf(root);
    fill(root, cells.indexOf(cell), cell.value);
  };
  document.addEventListener("input", (event) => {
    if (!event.isComposing) take(event);
  });
  document.addEventListener("compositionend", take);

  document.addEventListener("paste", (event) => {
    const cell = event.target.closest?.(".otp__cell");
    if (!cell) return;
    event.preventDefault();
    const root = cell.closest("[data-otp]");
    fill(root, cellsOf(root).indexOf(cell), event.clipboardData?.getData("text") ?? "");
  });

  document.addEventListener("keydown", (event) => {
    const cell = event.target.closest?.(".otp__cell");
    if (!cell) return;
    const root = cell.closest("[data-otp]");
    const cells = cellsOf(root);
    const i = cells.indexOf(cell);

    if (event.key === "Backspace") {
      event.preventDefault();
      if (cell.value) {
        cell.value = "";
      } else if (i > 0) {
        cells[i - 1].value = "";
        cells[i - 1].focus();
      }
      sync(root);
    } else if (event.key === "Delete") {
      event.preventDefault();
      cell.value = "";
      sync(root);
    } else {
      // The cells run left to right on every page, as a code is read.
      const next = globalThis.uiKeys.move(event, cells, { within: root.querySelector(".otp__cells"), wrap: false });
      if (!next) return;
      event.preventDefault();
      next.focus();
    }
  });

  document.addEventListener("focusin", (event) => {
    const cell = event.target.closest?.(".otp__cell");
    if (cell) cell.select();
  });

  // A form reset puts the carrier back; the cells follow, quietly.
  globalThis.uiReset("[data-otp]", (root) => sync(root, { fromCarrier: true, quiet: true }));

  /* ---------------------------------------------------------- results
   * `data-otp-state` = checking | ok | bad, however it gets there: the
   * server renders it, an app sets the attribute or dispatches
   * `otp:checking|ok|bad` on the root, or the surrounding form[data-action]
   * request does (checking once it leaves, ok on a 2xx that leaves the Otp
   * in place, bad on an error). Each state is announced in the root's
   * polite live region; `bad` holds the danger colour for one shake, then
   * clears the cells and the carrier and puts focus back on the first cell
   * (for a state the Otp was rendered with, only if focus has not moved
   * elsewhere on the page meanwhile).
   */
  const LABEL = { checking: "data-label-checking", ok: "data-label-ok", bad: "data-label-bad" };
  const ENGLISH = { checking: "Checking the code", ok: "Code accepted", bad: "That code did not work. Try again." };
  const timers = new WeakMap();

  function announce(root, state) {
    const live = root.querySelector("[data-otp-live]");
    if (!live) return;
    const text = state ? root.getAttribute(LABEL[state]) ?? ENGLISH[state] : "";
    live.textContent = "";
    if (text) setTimeout(() => (live.textContent = text), 30); // a repeat is read again
  }

  /** Each cell's (and separator's) distance to the group's centre, for the close-in. */
  function measure(root) {
    const group = root.querySelector(".otp__cells");
    if (!group) return;
    const box = group.getBoundingClientRect();
    const centre = box.left + box.width / 2;
    for (const el of group.querySelectorAll(".otp__cell, .otp__sep")) {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--otp-shift", `${centre - (r.left + r.width / 2)}px`);
    }
  }

  function clearBad(root, rendered) {
    const cells = cellsOf(root);
    cells.forEach((c) => (c.value = ""));
    const carrier = carrierOf(root);
    // The rendered value too: a form reset must not bring a refused code back.
    if (carrier) carrier.value = carrier.defaultValue = "";
    root.removeAttribute("data-otp-completed");
    root.removeAttribute("data-otp-state");
    sync(root, { quiet: true });
    // Back to the first cell. A state the Otp was rendered with (a page or
    // a reply that arrived refused) does not take focus the person has
    // already put somewhere else on the page while the shake played.
    const active = document.activeElement;
    const elsewhere = active && active !== document.body && !root.contains(active) &&
      !root.closest("form")?.contains(active);
    if (!(rendered && elsewhere)) {
      cells[0]?.focus({ preventScroll: true });
    }
  }

  function apply(root, rendered = false) {
    const state = root.getAttribute("data-otp-state");
    clearTimeout(timers.get(root));
    const cells = cellsOf(root);
    const busy = Object.hasOwn(ENGLISH, state ?? "");
    cells.forEach((c) => (c.readOnly = busy));
    const group = root.querySelector(".otp__cells");
    if (state === "checking") group?.setAttribute("aria-busy", "true");
    else group?.removeAttribute("aria-busy");
    if (state === "ok") measure(root);
    announce(root, busy ? state : null);
    if (state === "bad") {
      // One shake (motion.css's ui-shake on the cells), then a fresh start.
      const ms = globalThis.uiMotion.reduced() || !group ? 0 : Math.max(
        ...getComputedStyle(group).animationDuration.split(",").map((d) =>
          parseFloat(d) * (d.includes("ms") ? 1 : 1000)
        ),
        0,
      );
      timers.set(root, setTimeout(() => root.getAttribute("data-otp-state") === "bad" && clearBad(root, rendered), ms));
    }
  }

  const set = (
    root,
    state,
  ) => (state ? root.setAttribute("data-otp-state", state) : root.removeAttribute("data-otp-state"));

  for (const name of ["checking", "ok", "bad"]) {
    document.addEventListener(`otp:${name}`, (event) => {
      const root = event.target.closest?.("[data-otp]");
      if (root) set(root, name);
    });
  }

  // The form's own request: form.js's validation veto runs first (capture,
  // registered earlier), so a refused submit never reaches here.
  document.addEventListener("submit", (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement) || event.defaultPrevented || !form.hasAttribute("data-action")) return;
    for (const root of form.querySelectorAll("[data-otp]")) {
      const watch = globalThis.uiRequests.watch(event.submitter ?? form, form);
      watch.start = () => set(root, "checking");
      watch.done = (ok) => {
        if (root.isConnected && root.getAttribute("data-otp-state") === "checking") set(root, ok ? "ok" : "bad");
      };
    }
  }, true);

  globalThis.uiInit("[data-otp]", (root) => {
    // Once per element: a later swap elsewhere must not re-read a root the
    // person is typing in.
    if (root.hasAttribute("data-otp-ready")) return;
    root.setAttribute("data-otp-ready", "");
    sync(root, { fromCarrier: true, quiet: true });
    cellsOf(root).forEach((cell, i) => cell.style.setProperty("--i", String(i)));
    new MutationObserver(() => apply(root)).observe(root, { attributes: true, attributeFilter: ["data-otp-state"] });
    if (root.hasAttribute("data-otp-state")) apply(root, true);
  });
})();
