/*
 * Number input: the two steppers, and ArrowUp / ArrowDown (PageUp /
 * PageDown for ten steps) in the field, add or take away the step from the
 * value that is there, clamped to min/max — with `min: 1, step: 1000`, 600
 * and + gives 1600, where the browser's stepUp() counts its grid from min
 * and gives 1001. The step moves to `data-number-step-by` and the native
 * field takes `step="any"`, so a typed value off that grid is not refused.
 * `data-number-snap` (NumberInput({ snap })) keeps the browser's grid and
 * its stepUp()/stepDown(). Every change is announced (input + change
 * events, so filters, validators and autosubmit see a normal edit);
 * holding a stepper repeats (after 400 ms, every 60 ms) until the pointer
 * lifts or leaves; a stepper at its bound is aria-disabled. With `data-number-group` the field shows
 * thousands separators while it is not focused: the native number field
 * cannot hold a formatted string, so it is switched to text for display
 * and back to number on focus — what submits is always the raw value. A
 * form reset puts back the value the field was rendered with, formatted.
 * With `data-number-decimals` every step, and a typed value once the field
 * is left, shows exactly that many places (19.5 → 19.50).
 * With `data-number-scrub` a horizontal drag on the field's label or unit
 * changes the value (one step per N pixels, Shift for ten).
 *
 * A run of stepper presses (a held one, or several in a row) ends in one
 * `number:step`: 400 ms after its last change, never while a stepper is
 * pressed. A scrub ends in one as it is let go. The arrow keys and typing
 * fire none, and typing in the field calls off the one a press left waiting.
 * It is what autosubmit.js submits on.
 *
 * @event number:step { value }: on the field, once a run of stepper presses
 *   that changed it has settled, or a scrub has ended
 */
(() => {
  const fieldOf = (root) => root.querySelector(".number-input__field");
  const stepOf = (root, dir) => root.querySelector(`[data-number-step="${dir}"]`);

  const snaps = (root) => root.hasAttribute("data-number-snap");
  const limits = (field) => ({
    min: field.min === "" ? -Infinity : Number(field.min),
    max: field.max === "" ? Infinity : Number(field.max),
  });
  /** The increment: the step the markup gave (moved to data-number-step-by), 1 for "any" or none. */
  const stepBy = (field) => {
    const n = Number(field.dataset.numberStepBy ?? field.getAttribute("step"));
    return Number.isFinite(n) && n > 0 ? n : 1;
  };
  const decimals = (n) => (String(n).split(".")[1] ?? "").length;
  /** The field's number, NaN while it is empty. */
  const valueOf = (field) => (field.value === "" ? NaN : Number(field.value));
  /** The root whose own field `event` happened on, else null. */
  function rootOf(event) {
    const root = event.target.closest?.("[data-number-input]");
    return root && event.target === fieldOf(root) ? root : null;
  }
  /** data-number-decimals (NumberInput({ decimals })): the fixed places, else null. */
  const fixedOf = (field) => {
    const v = field.closest("[data-number-input]")?.getAttribute("data-number-decimals");
    const n = v == null ? NaN : Number(v);
    return Number.isInteger(n) && n >= 0 && n <= 20 ? n : null;
  };
  /** Pad a typed value to the fixed places (19.5 → 19.50); quietly, no events. */
  function pad(field) {
    const fixed = fixedOf(field);
    if (fixed === null || field.type !== "number" || field.value === "") return;
    const n = Number(field.value);
    if (Number.isFinite(n)) field.value = n.toFixed(fixed);
  }

  function bounds(root) {
    const field = fieldOf(root);
    if (!field) return;
    const v = valueOf(field);
    const { min, max } = limits(field);
    const off = field.disabled || field.readOnly;
    // (NaN is neither at nor past a bound.)
    stepOf(root, "down")?.setAttribute("aria-disabled", String(off || v <= min));
    stepOf(root, "up")?.setAttribute("aria-disabled", String(off || v >= max));
  }

  /** The value `times` steps up (1) or down (-1) from the current one, clamped. */
  function next(field, dir, times) {
    const s = stepBy(field);
    const { min, max } = limits(field);
    const v = valueOf(field);
    let n;
    if (Number.isNaN(v)) n = dir > 0 ? (Number.isFinite(min) ? min : s) : (Number.isFinite(max) ? max : -s);
    else n = v + dir * s * times;
    n = Math.min(max, Math.max(min, n));
    const fixed = fixedOf(field);
    if (fixed !== null) return n.toFixed(fixed);
    return n.toFixed(Math.max(decimals(s), Number.isNaN(v) ? 0 : decimals(v)));
  }

  /* A run of presses: the fields it changed, told once it has settled. */
  const SETTLE = 400;
  const run = { fields: new Set(), timer: 0, pressed: false };
  function settleRun() {
    clearTimeout(run.timer);
    if (!run.pressed && run.fields.size) run.timer = setTimeout(settled, SETTLE);
  }
  function settled() {
    const fields = [...run.fields];
    run.fields.clear();
    for (const field of fields) {
      if (!field.isConnected) continue;
      field.dispatchEvent(new CustomEvent("number:step", { bubbles: true, detail: { value: field.value } }));
    }
  }

  function step(root, dir, times = 1) {
    const field = fieldOf(root);
    if (!field || field.disabled || field.readOnly) return;
    const button = stepOf(root, dir);
    if (button?.getAttribute("aria-disabled") === "true") return;
    unformat(field);
    const before = field.value;
    if (snaps(root)) {
      try {
        if (dir === "up") field.stepUp(times);
        else field.stepDown(times);
      } catch {
        // A value the browser cannot step: move by the step from it.
        field.value = next(field, dir === "up" ? 1 : -1, times);
      }
    } else field.value = next(field, dir === "up" ? 1 : -1, times);
    pad(field);
    if (field.value === before) return false;
    field.dispatchEvent(new Event("input", { bubbles: true }));
    field.dispatchEvent(new Event("change", { bubbles: true }));
    bounds(root);
    return true;
  }

  /** A step taken with a stepper. */
  function press(root, dir) {
    if (step(root, dir)) run.fields.add(fieldOf(root));
    settleRun();
  }

  // The keyboard steps the same way the buttons do (the browser's own
  // ArrowUp would count from min).
  const KEYS = { ArrowUp: ["up", 1], ArrowDown: ["down", 1], PageUp: ["up", 10], PageDown: ["down", 10] };
  document.addEventListener("keydown", (event) => {
    const root = rootOf(event);
    if (!root || event.altKey || event.ctrlKey || event.metaKey) return;
    const key = KEYS[event.key];
    if (!key || snaps(root) && key[1] === 1) return;
    event.preventDefault();
    run.fields.delete(event.target);
    step(root, key[0], key[1]);
  });

  /* -------------------------------------------------- thousands grouping */
  const grouped = (root) => root.hasAttribute("data-number-group");

  function format(field) {
    // A value the field's own rules reject (min, max, step, a custom
    // validity) stays a number field: as text those rules would not apply,
    // so the browser and form.js would let it through at submit and say
    // nothing on blur.
    if (field.type === "number" && !field.validity.valid) return;
    const raw = field.dataset.numberRaw ?? field.value;
    if (raw === "" || Number.isNaN(Number(raw))) return;
    field.dataset.numberRaw = raw;
    const digits = (raw.split(".")[1] ?? "").length;
    const text = new Intl.NumberFormat(document.documentElement.lang || undefined, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(Number(raw));
    field.type = "text";
    field.value = text;
  }

  function unformat(field) {
    if (field.type === "number") return;
    const raw = field.dataset.numberRaw;
    field.type = "number";
    if (raw !== undefined) field.value = raw;
    delete field.dataset.numberRaw;
  }

  /* ------------------------------------------------------------ events */
  let repeat = null;
  const stopRepeat = () => {
    if (!repeat) return;
    clearTimeout(repeat.delay);
    clearInterval(repeat.tick);
    repeat = null;
  };

  document.addEventListener("pointerdown", (event) => {
    const button = event.target.closest?.("[data-number-step]");
    if (!button || event.button !== 0) return;
    const root = button.closest("[data-number-input]");
    if (!root) return;
    const dir = button.getAttribute("data-number-step");
    stopRepeat();
    run.pressed = true;
    clearTimeout(run.timer);
    repeat = {
      delay: setTimeout(() => {
        repeat.tick = setInterval(() => press(root, dir), 60);
      }, 400),
      tick: null,
    };
  });
  ["pointerup", "pointercancel", "pointerleave"].forEach((name) =>
    document.addEventListener(name, (event) => {
      if (event.target.closest?.("[data-number-step]") || name !== "pointerleave") stopRepeat();
    }, true)
  );

  // Let go, wherever that is: a stepper left with the button down still is.
  for (const name of ["pointerup", "pointercancel"]) {
    document.addEventListener(name, () => {
      if (!run.pressed) return;
      run.pressed = false;
      settleRun();
    }, true);
  }

  document.addEventListener("click", (event) => {
    const button = event.target.closest?.("[data-number-step]");
    if (!button) return;
    const root = button.closest("[data-number-input]");
    if (!root) return;
    event.preventDefault();
    press(root, button.getAttribute("data-number-step"));
    // Focus in the field would open a phone's keyboard over the page on every tap.
    if (!globalThis.uiPointer.touch(event)) fieldOf(root)?.focus({ preventScroll: true });
  });

  document.addEventListener("input", (event) => {
    const root = rootOf(event);
    if (!root) return;
    if (event.isTrusted) run.fields.delete(event.target); // typed: Enter submits that
    bounds(root);
  });

  document.addEventListener("focusin", (event) => {
    const root = rootOf(event);
    if (root && grouped(root)) unformat(event.target);
  });

  document.addEventListener("focusout", (event) => {
    const root = rootOf(event);
    if (!root) return;
    pad(event.target);
    if (grouped(root)) {
      bounds(root);
      format(event.target);
    }
  });

  // A grouped field must submit its raw value.
  document.addEventListener("submit", (event) => {
    event.target.querySelectorAll?.("[data-number-group] .number-input__field").forEach(unformat);
  }, true);

  /* ------------------------------------------------------------- scrub */
  // With data-number-scrub, a horizontal drag on the field's label or unit
  // changes the value: one step per N pixels, Shift for ten. A press that
  // does not move is still a click (the label focuses its field).
  const scrubbable = (root) => root.hasAttribute("data-number-scrub");
  function handles(root) {
    const field = fieldOf(root);
    return [...(field?.labels ?? []), root.querySelector(".number-input__unit")].filter(Boolean);
  }
  let scrub = null;
  document.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || event.pointerType === "touch") return;
    const handle = event.target.closest?.("[data-number-scrub-handle]");
    if (!handle) return;
    const root = document.getElementById(handle.dataset.numberScrubHandle)?.closest("[data-number-input]");
    const field = root && fieldOf(root);
    if (!field || field.disabled || field.readOnly) return;
    unformat(field);
    scrub = {
      root,
      field,
      handle,
      x: event.clientX,
      start: Number(field.value) || 0,
      moved: false,
      id: event.pointerId,
    };
    try {
      handle.setPointerCapture(event.pointerId);
    } catch { /* a synthetic pointer */ }
  });
  document.addEventListener("pointermove", (event) => {
    if (!scrub || event.pointerId !== scrub.id) return;
    const dx = event.clientX - scrub.x;
    if (!scrub.moved && Math.abs(dx) < 3) return;
    if (!scrub.moved) {
      scrub.moved = true;
      scrub.root.classList.add("number-input--scrubbing");
      document.documentElement.classList.add("ui-scrubbing");
    }
    const { field, root } = scrub;
    const per = Number(root.dataset.numberScrub) || 4;
    const s = stepBy(field);
    const { min, max } = limits(field);
    const steps = Math.trunc(dx / per) * (event.shiftKey ? 10 : 1);
    const next = Math.min(max, Math.max(min, scrub.start + steps * s));
    const text = next.toFixed(fixedOf(field) ?? decimals(s));
    if (text === field.value) return;
    field.value = text;
    field.dispatchEvent(new Event("input", { bubbles: true }));
    bounds(root);
  });
  const endScrub = (event) => {
    if (!scrub || event.pointerId !== scrub.id) return;
    const { root, field, moved, start } = scrub;
    root.classList.remove("number-input--scrubbing");
    document.documentElement.classList.remove("ui-scrubbing");
    if (moved && Number(field.value) !== start) {
      field.dispatchEvent(new Event("change", { bubbles: true }));
      run.fields.add(field);
      settled();
    }
    const done = scrub;
    scrub = null;
    // The click that follows a drag must not move focus into the field.
    if (moved) {
      const swallow = (e) => {
        if (e.target.closest?.("[data-number-scrub-handle]") === done.handle) e.preventDefault();
      };
      document.addEventListener("click", swallow, { capture: true, once: true });
      setTimeout(() => document.removeEventListener("click", swallow, true), 0);
    }
  };
  document.addEventListener("pointerup", endScrub);
  document.addEventListener("pointercancel", endScrub);

  /** Show the thousands separators, unless the person is in the field. */
  const settle = (root, field) => {
    bounds(root);
    if (field && grouped(root) && document.activeElement !== field) format(field);
  };

  // The browser put the rendered value back into whatever type the field
  // had: a number again, without the raw value it held for its display.
  globalThis.uiReset("[data-number-input]", (root) => {
    const field = fieldOf(root);
    if (!field) return;
    run.fields.delete(field);
    delete field.dataset.numberRaw;
    field.type = "number";
    field.value = field.defaultValue;
    settle(root, field);
  });

  globalThis.uiInit("[data-number-input]", (root) => {
    const field = fieldOf(root);
    // The step is the increment, not a grid: any value may be typed.
    if (field && !snaps(root) && field.dataset.numberStepBy === undefined) {
      field.dataset.numberStepBy = field.getAttribute("step") ?? "";
      field.setAttribute("step", "any");
    }
    if (scrubbable(root) && field?.id) {
      for (const h of handles(root)) h.dataset.numberScrubHandle = field.id;
    }
    settle(root, field);
  });
})();
