/*
 * Date-time picker: a DatePicker and a TimePicker posting one ISO UTC
 * instant. The parts still post as <name>-date / <name>-time (all a
 * no-JS page can send); this script enables the whole-value input and
 * keeps it current:
 *
 *  - any `change` of the date or the time rewrites [data-datetime-value]
 *    (`2026-10-01T09:00:00Z`, or empty while a half is missing) and fires
 *    `change` on it; one a person made (a pick, a preset, Clear) then
 *    fires `datetimepicker:change` (`detail: { value }`) on the root, once,
 *    and a form reset does not
 *  - on the first / last allowed day the time picker's min / max become
 *    the bound's time (data-timepicker-min|max + `timepicker:refresh`)
 *  - each half reports what it lacks: a time without a date, or `required`
 *    and no date, is the date half's to say (data-datepicker-error, shown
 *    on its first part); a date without a time is the time
 *    picker's own `required`. While the date is missing the time is not
 *    asked for, so one thing is said at a time
 *  - [data-datetime-preset] buttons set both halves at once
 *  - the date half's × (`clearable`) empties both, and shows only
 *    while either half holds something
 *  - with data-datetimepicker-local the halves are the viewer's wall
 *    time: the server-rendered UTC value and bounds are converted on
 *    init, the zone chip names the browser's zone, and the posted value
 *    is converted back to UTC
 *
 * The missing date is worded by the root's `data-msg-required`
 * (`requiredMessage`), else its `data-label-date-required`
 * (DateTimePicker({ labels })); the English here is for hand-written markup.
 *
 * @event datetimepicker:change { value }: on the root when the whole value
 *   changes; "" while a half is missing
 */
(() => {
  const { pad } = globalThis.uiFormat;

  function parts(root) {
    const time = root.querySelector("[data-timepicker]");
    return {
      date: root.querySelector("[data-datepicker]"),
      dateInput: root.querySelector("[data-datepicker-start]"),
      datePart: root.querySelector("[data-datepicker-part]"), // the first one reports for the date
      time,
      timeValue: time?.querySelector("[data-timepicker-value]"),
      hour: time?.querySelector("[data-timepicker-part='hour']"),
      whole: root.querySelector("[data-datetime-value]"),
    };
  }

  const isLocal = (root) => root.hasAttribute("data-datetimepicker-local");

  /** An ISO instant as { date, time } in the picker's zone. */
  function split(root, iso) {
    const d = new Date(iso || "");
    if (!iso || Number.isNaN(d.getTime())) return undefined;
    return isLocal(root)
      ? {
        date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
        time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
      }
      : {
        date: `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`,
        time: `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`,
      };
  }

  /** Date + time in the picker's zone → the UTC instant, or "". */
  function join(root, date, time) {
    if (!date || !time) return "";
    const d = new Date(`${date}T${time}:00${isLocal(root) ? "" : "Z"}`);
    return Number.isNaN(d.getTime()) ? "" : `${d.toISOString().slice(0, 16)}:00Z`;
  }

  const setAttr = (el, name, value) => value ? el.setAttribute(name, value) : el.removeAttribute(name);

  function sync(root) {
    const p = parts(root);
    if (!p.time || !p.whole) return;
    const date = p.dateInput?.value || "";
    const time = p.timeValue?.value || "";

    const lo = split(root, root.getAttribute("data-datetimepicker-min"));
    const hi = split(root, root.getAttribute("data-datetimepicker-max"));
    setAttr(p.time, "data-timepicker-min", lo && date === lo.date ? lo.time : "");
    setAttr(p.time, "data-timepicker-max", hi && date === hi.date ? hi.time : "");

    const required = root.hasAttribute("data-datetimepicker-required");
    // (A time half typed counts: it is waiting for its date too.)
    const dateless = !date && (time || p.hour?.value || required);
    const lacking = dateless
      ? root.getAttribute("data-msg-required") || root.getAttribute("data-label-date-required") || "Enter a date."
      : "";
    if (p.date && (p.date.getAttribute("data-datepicker-error") ?? "") !== lacking) {
      setAttr(p.date, "data-datepicker-error", lacking);
      refresh(p.date, "datepicker:refresh");
    }
    p.time.toggleAttribute("data-timepicker-required", !!date);
    refresh(p.time, "timepicker:refresh");

    showClear(
      root,
      Array.from(root.querySelectorAll("[data-datepicker-part], [data-timepicker-part]")).some((el) => el.value),
    );

    const whole = join(root, date, time);
    if (p.whole.value !== whole) {
      p.whole.value = whole;
      p.whole.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }

  /** Tell a half to repaint, with a new value (or none: `detail` undefined). */
  const refresh = (half, type, detail) => half?.dispatchEvent(new CustomEvent(type, { bubbles: true, detail }));

  /** Put both halves' values in (an instant split, or "" for empty), then sync. */
  function fill(root, s) {
    const p = parts(root);
    filling = true; // the halves' own `change` waits for both
    refresh(p.date, "datepicker:refresh", { value: s.date });
    refresh(p.time, "timepicker:refresh", { value: s.time });
    filling = false;
    sync(root);
  }
  let filling = false;

  /** The value a listener last heard of (or was rendered with). */
  const told = new WeakMap();
  const settle = (root) => told.set(root, parts(root).whole?.value ?? "");
  /** A person changed a half: say so when the whole value moved. */
  function tell(root) {
    const { whole, datePart, hour } = parts(root);
    const value = whole?.value ?? "";
    if (told.get(root) === value) return;
    told.set(root, value);
    // An error the server rendered is about the whole and drawn on both
    // halves: a new whole value takes it off the half that was not touched too.
    for (const half of value ? [datePart, hour] : []) {
      if (half?.getAttribute("aria-invalid") === "true" && half.validity.valid) {
        half.dispatchEvent(new Event("validate:check", { bubbles: true }));
      }
    }
    root.dispatchEvent(new CustomEvent("datetimepicker:change", { bubbles: true, detail: { value } }));
  }

  /** Have the validator look again at a half it already spoke about. */
  function recheck(control) {
    if (!control?.closest("form[data-validate]")) return;
    if (control.dataset.touched !== undefined) control.dispatchEvent(new Event("change", { bubbles: true }));
  }

  /** Both halves set at once by a person. */
  function choose(root, s) {
    fill(root, s);
    const p = parts(root);
    recheck(p.datePart);
    recheck(p.hour);
    tell(root);
  }

  /** Put an instant into both halves. */
  function set(root, iso) {
    const s = split(root, iso);
    if (s) fill(root, s);
  }

  const EMPTY = { date: "", time: "" };

  document.addEventListener("change", (event) => {
    if (filling || !event.target?.matches?.("[data-datepicker-start], [data-timepicker-value]")) return;
    const root = event.target.closest("[data-datetimepicker]");
    if (root) sync(root);
  });

  for (const type of ["datepicker:change", "timepicker:change"]) {
    document.addEventListener(type, (event) => {
      const root = event.target.closest?.("[data-datetimepicker]");
      if (root) tell(root);
    });
  }

  // The time half reports itself when focus leaves it; a date still
  // missing then is the date half's to say, once the whole control is left.
  document.addEventListener("focusout", (event) => {
    const root = event.target?.closest?.("[data-datetimepicker]");
    if (!root || !event.target.closest("[data-timepicker]") || !globalThis.uiPicker.left(root, event)) return;
    parts(root).datePart?.dispatchEvent(new Event("validate:check", { bubbles: true }));
  });

  // The date half's own × (datepicker.js has emptied that half by now).
  const showClear = globalThis.uiPicker.clearable("[data-datetimepicker]", {
    button: "[data-datepicker-clear]",
    clear: (root) => choose(root, EMPTY),
    focus: (root) => parts(root).datePart,
  });

  document.addEventListener("click", (event) => {
    const preset = event.target?.closest?.("[data-datetime-preset]");
    const root = preset?.closest("[data-datetimepicker]");
    if (!root || preset.disabled) return;
    const at = split(root, preset.getAttribute("data-datetime-preset"));
    if (at) choose(root, at);
  });

  function init(root) {
    if (root.hasAttribute("data-datetimepicker-ready")) return;
    root.setAttribute("data-datetimepicker-ready", "");
    const p = parts(root);
    if (!p.whole) return;
    p.whole.disabled = Boolean(p.timeValue?.disabled);
    p.whole.setAttribute("data-initial", p.whole.value); // what a form reset goes back to
    // Going from the date to the time is not leaving the field.
    p.date?.removeAttribute("data-validate-group");

    if (isLocal(root)) {
      // Bounds and value were rendered in UTC; move them to this browser.
      const lo = split(root, root.getAttribute("data-datetimepicker-min"));
      const hi = split(root, root.getAttribute("data-datetimepicker-max"));
      if (p.date) {
        setAttr(p.date, "data-datepicker-min", lo?.date ?? "");
        setAttr(p.date, "data-datepicker-max", hi?.date ?? "");
      }
      const zone = root.querySelector(".timepicker__zone");
      if (zone && root.getAttribute("data-datetimepicker-zone") === "auto") {
        const at = p.whole.value ? new Date(p.whole.value) : new Date();
        const name = new Intl.DateTimeFormat(undefined, { timeZoneName: "short" }).formatToParts(at)
          .find((x) => x.type === "timeZoneName")?.value;
        if (name) zone.textContent = name;
      }
      if (p.whole.value) set(root, p.whole.value);
      else refresh(p.date, "datepicker:refresh");
    }
    sync(root);
    settle(root);
  }

  // A form reset. The browser does not put a hidden input back (its value
  // is its attribute), so the picker restores what it rendered with.
  globalThis.uiReset("[data-datetimepicker]", (picker) => {
    const initial = parts(picker).whole?.getAttribute("data-initial");
    if (initial) set(picker, initial);
    else if (initial === "") fill(picker, EMPTY);
    settle(picker);
  });

  // After the date and time pickers inside have set themselves up: they
  // register later in the bundle, so their setup for the same markup runs
  // after this one's.
  globalThis.uiInit("[data-datetimepicker]", (root) => queueMicrotask(() => init(root)));
})();
