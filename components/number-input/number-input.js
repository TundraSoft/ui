/*
 * Number input: the two steppers call stepDown()/stepUp() on the native
 * field and announce the change (input + change events, so filters,
 * validators and autosubmit see a normal edit); holding one repeats (after
 * 400 ms, every 60 ms) until the pointer lifts or leaves; a stepper at
 * its bound is aria-disabled. With `data-number-group` the field shows
 * thousands separators while it is not focused: the native number field
 * cannot hold a formatted string, so it is switched to text for display
 * and back to number on focus — what submits is always the raw value.
 * With `data-number-scrub` a horizontal drag on the field's label or unit
 * changes the value (one step per N pixels, Shift for ten).
 */
(() => {
  const fieldOf = (root) => root.querySelector(".number-input__field");
  const stepOf = (root, dir) => root.querySelector(`[data-number-step="${dir}"]`);

  function bounds(root) {
    const field = fieldOf(root);
    if (!field) return;
    const v = field.value === "" ? NaN : Number(field.value);
    const min = field.min === "" ? -Infinity : Number(field.min);
    const max = field.max === "" ? Infinity : Number(field.max);
    const down = stepOf(root, "down");
    const up = stepOf(root, "up");
    if (down) down.setAttribute("aria-disabled", String(!Number.isNaN(v) && v <= min));
    if (up) up.setAttribute("aria-disabled", String(!Number.isNaN(v) && v >= max));
  }

  function step(root, dir) {
    const field = fieldOf(root);
    if (!field || field.disabled || field.readOnly) return;
    const button = stepOf(root, dir);
    if (button?.getAttribute("aria-disabled") === "true") return;
    unformat(field);
    try {
      if (dir === "up") field.stepUp();
      else field.stepDown();
    } catch {
      // A value that is not on the step grid: snap to the nearest bound.
      const n = Number(field.value) || Number(field.min) || 0;
      const s = Number(field.step) || 1;
      field.value = String(dir === "up" ? n + s : n - s);
    }
    field.dispatchEvent(new Event("input", { bubbles: true }));
    field.dispatchEvent(new Event("change", { bubbles: true }));
    bounds(root);
  }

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
    repeat = {
      delay: setTimeout(() => {
        repeat.tick = setInterval(() => step(root, dir), 60);
      }, 400),
      tick: null,
    };
  });
  ["pointerup", "pointercancel", "pointerleave"].forEach((name) =>
    document.addEventListener(name, (event) => {
      if (event.target.closest?.("[data-number-step]") || name !== "pointerleave") stopRepeat();
    }, true)
  );

  document.addEventListener("click", (event) => {
    const button = event.target.closest?.("[data-number-step]");
    if (!button) return;
    const root = button.closest("[data-number-input]");
    if (!root) return;
    event.preventDefault();
    step(root, button.getAttribute("data-number-step"));
    fieldOf(root)?.focus({ preventScroll: true });
  });

  document.addEventListener("input", (event) => {
    const root = event.target.closest?.("[data-number-input]");
    if (root && event.target === fieldOf(root)) bounds(root);
  });

  document.addEventListener("focusin", (event) => {
    const root = event.target.closest?.("[data-number-input]");
    if (root && grouped(root) && event.target === fieldOf(root)) unformat(event.target);
  });

  document.addEventListener("focusout", (event) => {
    const root = event.target.closest?.("[data-number-input]");
    if (root && grouped(root) && event.target === fieldOf(root)) {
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
    const s = Number(field.step) || 1;
    const min = field.min === "" ? -Infinity : Number(field.min);
    const max = field.max === "" ? Infinity : Number(field.max);
    const steps = Math.trunc(dx / per) * (event.shiftKey ? 10 : 1);
    const decimals = (String(s).split(".")[1] ?? "").length;
    const next = Math.min(max, Math.max(min, scrub.start + steps * s));
    const text = next.toFixed(decimals);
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
    if (moved && Number(field.value) !== start) field.dispatchEvent(new Event("change", { bubbles: true }));
    scrub.done = moved;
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

  globalThis.uiInit("[data-number-input]", (root) => {
    if (scrubbable(root)) {
      const field = fieldOf(root);
      for (const h of handles(root)) if (field?.id) h.dataset.numberScrubHandle = field.id;
    }
    bounds(root);
    const field = fieldOf(root);
    if (field && grouped(root) && document.activeElement !== field) format(field);
  });
})();
