/*
 * Time picker: two typeable segments (hours, minutes) and a popover of
 * slots. Everything here is an enhancement over the native
 * <input type="time"> the markup submits:
 *
 *  - on init the native input becomes a hidden input (it keeps `name`
 *    and the ISO HH:MM value; its constraints move to the hours segment
 *    as a custom validity, so a hidden control never blocks a submit)
 *  - digits fill a segment and jump on (hours "2" waits for a second
 *    digit, "3"–"9" is complete); `:` / `.` / space jump to minutes;
 *    ↑/↓ step a segment (wrapping), PageUp/PageDown move the time by the
 *    slot step (never past min or max, nor around midnight), Home/End go to the segment's ends, Backspace on an empty
 *    minutes segment walks back; a pasted "9:30" / "0930" fills both
 *  - Alt+↓ or F4 (or the toggle) opens the slots with focus in the list,
 *    through the picker shell (uiPicker: flips above the field when
 *    there is no room below, fits the viewport, escapes a clipping box):
 *    ↑/↓/Home/End/PageUp/PageDown move, typed digits jump ("9" → 09:00,
 *    "14" → 14:00), Enter/Space pick, Escape closes and returns focus,
 *    Tab closes; after a tap on a slot focus goes to the toggle, not to a
 *    segment (which would raise the phone's keyboard)
 *  - `hour12` (data-timepicker-hour12): the hours segment runs 1–12 and
 *    the AM/PM segment (data-segment="meridiem") is switched by A / P,
 *    ↑/↓ or a click; the value input stays 24-hour. Its words are the
 *    segment's data-label-am|pm.
 *  - `clearable` ([data-timepicker-clear]) empties both segments
 *  - every change rewrites the value input and fires `change` on it
 *    (what a wrapper such as the DateTimePicker listens to); one a person
 *    made then fires `timepicker:change` (`detail: { value }`, "" while
 *    the time is empty or half typed) on the root, never a reset or a
 *    `timepicker:refresh`
 *  - validity: required / incomplete / min / max, messages from
 *    data-msg-<rule> on the hours segment (TimePicker `messages`), else
 *    its data-label-<rule> (`labels`); the minutes segment carries
 *    data-validate-skip so the one error slot has one owner, and leaving
 *    the whole control (not moving between its parts) is the "blur" the
 *    validator sees
 *
 * Min/max are read from data-timepicker-min|max on every use, so a
 * wrapper can move them (a date that is the minimum date), set its own
 * message in data-timepicker-error, and dispatch `timepicker:refresh` on
 * the root (optionally with `detail: { value }`) to apply them. Delegated from
 * document; re-initialised after every rAPId swap.
 *
 * @event timepicker:change { value }: on the root when a person changes the
 *   time; "" while it is incomplete
 * @listens timepicker:refresh { value }: takes `detail.value` in when given,
 *   and reads the bounds again
 */
(() => {
  const { pad, clamp } = globalThis.uiFormat;
  const toMin = (v) => {
    const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(v || "");
    return m ? Number(m[1]) * 60 + Number(m[2]) : undefined;
  };
  const toTime = (t) => {
    const x = ((t % 1440) + 1440) % 1440;
    return `${pad(Math.floor(x / 60))}:${pad(x % 60)}`;
  };

  function parts(root) {
    return {
      hour: root.querySelector("[data-segment='hour']"),
      minute: root.querySelector("[data-segment='minute']"),
      meridiem: root.querySelector("[data-segment='meridiem']"),
      carrier: root.querySelector("[data-timepicker-value]"),
      list: root.querySelector(".timepicker__list"),
      toggle: root.querySelector("[data-timepicker-toggle]"),
    };
  }

  const bounds = (root) => ({
    lo: toMin(root.getAttribute("data-timepicker-min")),
    hi: toMin(root.getAttribute("data-timepicker-max")),
  });

  /** Each rule's label attribute (TimePicker `labels`) and its English fallback. */
  const LABELS = {
    required: ["data-label-required", "Enter a time."],
    incomplete: ["data-label-incomplete", "Enter hours and minutes."],
    min: ["data-label-min", "Pick {min} or later."],
    max: ["data-label-max", "Pick {max} or earlier."],
  };

  const readonly = (root) => root.hasAttribute("data-timepicker-readonly");
  const twelve = (root) => root.hasAttribute("data-timepicker-hour12");
  /** `hour12`: the AM/PM segment's words. */
  const halves = (seg) => [seg?.getAttribute("data-label-am") || "AM", seg?.getAttribute("data-label-pm") || "PM"];
  /** `hour12`: is the AM/PM segment on PM? (null while it is empty) */
  function isPm(seg) {
    if (!seg?.value) return null;
    const [, pm] = halves(seg);
    return seg.value === pm || /^p/i.test(seg.value);
  }
  function setHalf(seg, pm) {
    if (!seg) return;
    const [am, pmText] = halves(seg);
    seg.value = pm === null ? "" : pm ? pmText : am;
    if (pm === null) {
      seg.removeAttribute("aria-valuenow");
      seg.removeAttribute("aria-valuetext");
    } else {
      seg.setAttribute("aria-valuenow", pm ? "1" : "0");
      seg.setAttribute("aria-valuetext", seg.value);
    }
  }
  /** A time as the person reads it: "14:05", or "2:05 PM" on a 12-hour clock. */
  function shown(root, t) {
    if (!twelve(root)) return toTime(t);
    const [am, pm] = halves(parts(root).meridiem);
    const h = Math.floor((((t % 1440) + 1440) % 1440) / 60);
    return `${h % 12 || 12}:${pad(t % 60)} ${h >= 12 ? pm : am}`;
  }

  /** The complete value in minutes, or undefined. */
  function current(root) {
    const { hour, minute, meridiem } = parts(root);
    if (!hour?.value || !minute?.value) return undefined;
    let h = Number(hour.value);
    const m = Number(minute.value);
    if (twelve(root)) {
      if (h < 1 || h > 12) return undefined;
      h = (h % 12) + (isPm(meridiem) ? 12 : 0);
    }
    return h <= 23 && m <= 59 ? h * 60 + m : undefined;
  }

  function validity(root) {
    const { hour, minute } = parts(root);
    if (!hour) return;
    // Read-only: nothing to correct, as the browser has it for a native field.
    if (readonly(root)) return hour.setCustomValidity("");
    const t = current(root);
    const { lo, hi } = bounds(root);
    // This field's own wording, else the picker's label, else English
    // (hand-written markup that carries neither).
    const say = (rule, t) =>
      globalThis.uiFormat.fill(
        hour.getAttribute(`data-msg-${rule}`) || hour.getAttribute(LABELS[rule][0]) || LABELS[rule][1],
        t === undefined ? {} : { [rule]: shown(root, t) },
      );
    let text = "";
    if (!hour.value && !minute.value) {
      if (root.hasAttribute("data-timepicker-required")) text = say("required");
    } else if (t === undefined) text = say("incomplete");
    else if (lo !== undefined && t < lo) text = say("min", lo);
    else if (hi !== undefined && t > hi) text = say("max", hi);
    // A wrapper's own complaint comes first.
    hour.setCustomValidity(root.getAttribute("data-timepicker-error") || text);
  }

  /** Segments → value input, ARIA, list selection, validity. */
  function commit(root, { notify = true, byPerson = true } = {}) {
    const { hour, minute, meridiem, carrier, list } = parts(root);
    if (!hour || !minute || !carrier) return;
    // A 12-hour time with both numbers and no half yet is a morning one.
    if (meridiem && hour.value && minute.value && isPm(meridiem) === null) setHalf(meridiem, false);
    for (const seg of [hour, minute]) {
      if (seg.value === "") seg.removeAttribute("aria-valuenow");
      else seg.setAttribute("aria-valuenow", String(Number(seg.value)));
    }
    const t = current(root);
    const value = t === undefined ? "" : toTime(t);
    list?.querySelectorAll("[role='option']").forEach((o) =>
      o.setAttribute("aria-selected", String(o.getAttribute("data-value") === value))
    );
    validity(root);
    const clearButton = root.querySelector("[data-timepicker-clear]");
    if (clearButton) clearButton.hidden = !(hour.value || minute.value) || hour.disabled;
    if (carrier.value !== value) {
      carrier.value = value;
      if (notify) carrier.dispatchEvent(new Event("change", { bubbles: true }));
      if (byPerson) root.dispatchEvent(new CustomEvent("timepicker:change", { bubbles: true, detail: { value } }));
    }
    // A message about the time goes as soon as the time is there, not on
    // the next blur (the validator hears the hours segment alone).
    if (byPerson && value && hour.dataset.touched !== undefined && hour.closest("form[data-validate]")) {
      hour.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }

  /** Write a time (minutes since midnight) into the segments, or empty them (`null`). */
  function fill(root, t) {
    const { hour, minute, meridiem } = parts(root);
    if (t === null || t === undefined) {
      hour.value = "";
      minute.value = "";
      setHalf(meridiem, null);
      return;
    }
    const value = toTime(t);
    const h = Number(value.slice(0, 2));
    hour.value = twelve(root) ? pad(h % 12 || 12) : value.slice(0, 2);
    minute.value = value.slice(3);
    if (twelve(root)) setHalf(meridiem, h >= 12);
  }

  function setTime(root, t) {
    fill(root, t);
    commit(root);
  }

  /** Fill single digits out to two ("9" → "09"). */
  function padSegments(root) {
    const { hour, minute } = parts(root);
    let changed = false;
    for (const [seg, max, min] of [[hour, twelve(root) ? 12 : 23, twelve(root) ? 1 : 0], [minute, 59, 0]]) {
      if (seg && seg.value.length === 1) {
        seg.value = pad(Math.max(min, Math.min(Number(seg.value), max)));
        changed = true;
      }
    }
    if (changed) commit(root);
  }

  function focusSegment(seg) {
    if (!seg || seg.disabled) return;
    seg.focus({ preventScroll: true });
    seg.select();
  }

  /* ----------------------------------------------------------- list */
  const slots = (root) => Array.from(root.querySelectorAll(".timepicker__slot")).filter((s) => !s.hidden);
  const isOpen = (root) => root.classList.contains("timepicker--open");

  function setActive(root, slot) {
    const { list } = parts(root);
    if (!slot || !list) {
      if (list) globalThis.uiListbox.clear(root, [list]);
      return;
    }
    globalThis.uiListbox.set(root, [slot], 0, { owners: [list], scroller: list });
  }

  /** The picker shell's view of this picker (shared/js/picker.js). */
  const shell = (root) => {
    const { list, toggle } = parts(root);
    return {
      panel: list,
      trigger: toggle,
      anchor: root.querySelector(".timepicker__field") ?? root,
      openClass: "timepicker--open",
      aboveClass: "timepicker--above",
      align: root.classList.contains("timepicker--end") ? "end" : "start",
      inside: [root],
      close: (why) => close(root, why === "escape"),
    };
  };

  function open(root) {
    const { list, toggle } = parts(root);
    if (!list || toggle?.disabled || readonly(root)) return;
    const { lo, hi } = bounds(root);
    root.querySelectorAll(".timepicker__slot").forEach((s) => {
      const t = toMin(s.getAttribute("data-value"));
      s.hidden = (lo !== undefined && t < lo) || (hi !== undefined && t > hi);
    });
    // Flip above, fit the viewport, escape a clipping box, join the open
    // layers, focus the list without scrolling the page.
    globalThis.uiPicker.open(root, { ...shell(root), focus: list });
    // The selected slot, else the first one at or after the typed time.
    const all = slots(root);
    const t = current(root);
    const at = all.find((s) => s.getAttribute("aria-selected") === "true") ??
      (t === undefined ? undefined : all.find((s) => toMin(s.getAttribute("data-value")) >= t)) ?? all[0];
    setActive(root, at);
    // Centre the starting slot, so the times either side of it show too.
    if (at) list.scrollTop = at.offsetTop - (list.clientHeight - at.offsetHeight) / 2;
  }

  function close(root, restoreFocus) {
    const { list, hour } = parts(root);
    if (!list) return;
    if (isOpen(root) || !list.hidden) globalThis.uiPicker.close(root, shell(root));
    setActive(root, null);
    if (restoreFocus) focusSegment(hour);
  }

  function pick(root, slot, tapped = false) {
    const t = toMin(slot?.getAttribute("data-value"));
    if (t === undefined) return;
    setTime(root, t);
    close(root, !tapped);
    if (tapped) parts(root).toggle?.focus({ preventScroll: true });
  }

  let typed = "";
  let typedAt = 0;
  function typeAhead(root, digit) {
    const now = Date.now();
    typed = now - typedAt > 800 ? digit : typed + digit;
    typedAt = now;
    const all = slots(root);
    const key = (s) => s.getAttribute("data-value").replace(":", "");
    const hit = all.find((s) => key(s).startsWith(typed)) ??
      all.find((s) => key(s).replace(/^0/, "").startsWith(typed));
    if (hit) setActive(root, hit);
  }

  /* --------------------------------------------------------- events */
  // Capture: the validity must be fresh before the validator's own
  // (bubbling) input listener reads it on the same keystroke.
  document.addEventListener("input", (event) => {
    const seg = event.target;
    if (!seg?.matches?.(".timepicker__segment")) return;
    const root = seg.closest("[data-timepicker]");
    const { minute, meridiem } = parts(root);
    if (seg === meridiem) {
      // A or P picks the half; anything else puts the old one back.
      const typed = seg.value.trim().slice(-1);
      const was = seg.getAttribute("aria-valuenow");
      setHalf(seg, /^[ap]$/i.test(typed) ? /p/i.test(typed) : was === null ? null : was === "1");
      commit(root);
      seg.select();
      return;
    }
    const digits = seg.value.replace(/\D/g, "").slice(0, 2);
    if (seg.value !== digits) seg.value = digits;
    const isHour = seg.getAttribute("data-segment") === "hour";
    const h12 = isHour && twelve(root);
    if (digits) {
      const n = Number(digits);
      const done = digits.length === 2 || n > (isHour ? (h12 ? 1 : 2) : 5);
      if (done) {
        seg.value = pad(h12 ? Math.max(1, Math.min(n, 12)) : Math.min(n, isHour ? 23 : 59));
        if (isHour) {
          commit(root);
          focusSegment(minute);
          return;
        }
      }
    }
    commit(root);
  }, true);

  document.addEventListener("paste", (event) => {
    const seg = event.target;
    if (!seg?.matches?.(".timepicker__segment") || seg.readOnly) return;
    const text = event.clipboardData?.getData("text") ?? "";
    const m = /^\s*(\d{1,2})\s*[:.h]\s*(\d{2})\s*([ap])?\.?\s*m?\.?\s*$/i.exec(text) ??
      /^\s*(\d{1,2})(\d{2})\s*([ap])?\.?\s*m?\.?\s*$/i.exec(text);
    if (!m) return;
    event.preventDefault();
    const root = seg.closest("[data-timepicker]");
    let h = Math.min(Number(m[1]), 23);
    // "2:30 pm" — a half given with the time moves a 1–12 hour into the afternoon.
    if (m[3] && h <= 12) h = (h % 12) + (/p/i.test(m[3]) ? 12 : 0);
    setTime(root, h * 60 + Math.min(Number(m[2]), 59));
    focusSegment(parts(root).minute);
  });

  document.addEventListener("keydown", (event) => {
    const target = event.target;
    const root = target?.closest?.("[data-timepicker]");
    if (!root) return;
    const { hour, minute, list } = parts(root);

    if (target === list) {
      const all = slots(root);
      const active = root.querySelector(".timepicker__slot[data-active]");
      const i = all.indexOf(active);
      const page = Math.max(1, Math.floor(list.clientHeight / (all[0]?.offsetHeight || 1)) - 1);
      // An empty list (every slot outside min–max) still takes the arrows.
      const to = all.length
        ? globalThis.uiPicker.step(Math.max(i, 0), all.length, event.key, page)
        : /^Arrow(Up|Down)$/.test(event.key)
        ? 0
        : undefined;
      // (Alt+↑ closes the list: shared/js/picker.js.)
      if (globalThis.uiKeys.modified(event)) return;
      if (to !== undefined) {
        event.preventDefault();
        setActive(root, all[i < 0 && /Arrow/.test(event.key) ? 0 : to]);
      } else if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        // Held down since the press that opened the list: not a pick.
        if (active && !event.repeat) pick(root, active);
      } else if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        close(root, true);
      } else if (event.key === "Tab") {
        close(root, false);
      } else if (/^\d$/.test(event.key)) {
        event.preventDefault();
        typeAhead(root, event.key);
      }
      return;
    }

    if (!target.matches(".timepicker__segment")) return;
    if (readonly(root) && event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    const { meridiem } = parts(root);
    if (target === meridiem) {
      if (event.key === "ArrowUp" || event.key === "ArrowDown") {
        event.preventDefault();
        setHalf(meridiem, !isPm(meridiem));
        commit(root);
        target.select();
        return;
      }
      if (event.key === "ArrowLeft" || (event.key === "Backspace" && !target.value)) {
        event.preventDefault();
        focusSegment(minute);
        return;
      }
      if (event.key === "Backspace" || event.key === "Delete") {
        event.preventDefault();
        setHalf(meridiem, null);
        commit(root);
        return;
      }
    }
    const isHour = target === hour;
    const h12 = isHour && twelve(root);
    const max = isHour ? (h12 ? 12 : 23) : 59;
    const min = h12 ? 1 : 0;
    if ((event.altKey && event.key === "ArrowDown") || event.key === "F4") {
      event.preventDefault();
      open(root);
    } else if (target !== meridiem && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
      event.preventDefault();
      const d = event.key === "ArrowUp" ? 1 : -1;
      const { lo } = bounds(root);
      const first = Math.floor((lo ?? 0) / 60);
      const start = isHour ? (h12 ? first % 12 || 12 : first) : 0;
      const span = max - min + 1;
      const n = target.value === "" ? start : ((Number(target.value) - min + d + span) % span) + min;
      target.value = pad(n);
      commit(root);
      target.select();
    } else if (event.key === "PageUp" || event.key === "PageDown") {
      event.preventDefault();
      const step = Number(list?.getAttribute("data-step")) || 15;
      const t = current(root) ?? (Number(hour.value) || 0) * 60 + (Number(minute.value) || 0);
      const { lo, hi } = bounds(root);
      setTime(root, clamp(t + (event.key === "PageUp" ? step : -step), lo ?? 0, hi ?? 1439));
      target.select();
    } else if (target !== meridiem && (event.key === "Home" || event.key === "End")) {
      event.preventDefault();
      target.value = pad(event.key === "Home" ? min : max);
      commit(root);
      target.select();
    } else if (isHour && (event.key === ":" || event.key === "." || event.key === " " || event.key === "ArrowRight")) {
      event.preventDefault();
      padSegments(root);
      focusSegment(minute);
    } else if (target === minute && meridiem && (event.key === "ArrowRight" || event.key === " ")) {
      event.preventDefault();
      padSegments(root);
      focusSegment(meridiem);
    } else if (target === minute && event.key === "ArrowLeft") {
      event.preventDefault();
      focusSegment(hour);
    } else if (target === minute && event.key === "Backspace" && target.value === "") {
      event.preventDefault();
      focusSegment(hour);
    } else if (event.key === "Escape" && isOpen(root)) {
      event.preventDefault();
      event.stopPropagation();
      close(root, true);
    }
  });

  // Typing replaces the segment, whichever way focus arrived.
  document.addEventListener("focusin", (event) => {
    if (event.target?.matches?.(".timepicker__segment")) event.target.select();
  });

  // Leaving the control — not moving between its parts — pads the
  // segments, closes the list and is the blur the validator reacts to.
  document.addEventListener("focusout", (event) => {
    const root = event.target?.closest?.("[data-timepicker]");
    if (!root || root.contains(event.relatedTarget)) return;
    // Safari: a press on the picker's own toggle or list leaves focus
    // nowhere; that is not leaving the control.
    if (!event.relatedTarget && globalThis.uiPointer.pressedIn(root)) return;
    padSegments(root);
    if (isOpen(root)) close(root, false);
    const { hour } = parts(root);
    hour?.dispatchEvent(new Event("validate:check", { bubbles: true }));
  });

  document.addEventListener("click", (event) => {
    const target = event.target;
    const root = target?.closest?.("[data-timepicker]");

    if (root) {
      const toggle = target.closest("[data-timepicker-toggle]");
      if (toggle) {
        // Safari focuses no clicked button: the keys belong to the picker.
        if (document.activeElement !== toggle && !root.contains(document.activeElement)) {
          toggle.focus({ preventScroll: true });
        }
        if (isOpen(root)) close(root, true);
        else open(root);
        return;
      }
      if (target.closest("[data-timepicker-clear]")) {
        setTime(root, null);
        if (isOpen(root)) close(root, false);
        focusSegment(parts(root).hour);
        return;
      }
      const slot = target.closest(".timepicker__slot");
      if (slot) {
        pick(root, slot, globalThis.uiPointer.touch(event));
        return;
      }
      if (target.matches("[data-segment='meridiem']") && !target.disabled && !target.readOnly && event.detail > 0) {
        // A click on AM/PM switches it, like a native 12-hour field's.
        setHalf(target, !isPm(target));
        commit(root);
        target.select();
      } else if (target.matches(".timepicker__segment")) target.select();
      else if (target.closest(".timepicker__field")) focusSegment(parts(root).hour);
    }
    // A click outside an open list closes it through uiLayer.
  });

  // A wrapper moved min/max or the error, or sets the value
  // (`detail: { value: "HH:MM" | "" }`): re-validate, and fire `change`
  // if the value moved.
  document.addEventListener("timepicker:refresh", (event) => {
    const root = event.target?.closest?.("[data-timepicker]");
    if (!root) return;
    const value = event.detail?.value;
    if (typeof value === "string") fill(root, toMin(value) ?? null);
    commit(root, { byPerson: false });
  });

  // A form reset. The browser does not put a hidden input back (its value
  // is its attribute), so the picker restores what it rendered with.
  globalThis.uiReset("[data-timepicker]", (picker) => {
    const { carrier } = parts(picker);
    // Inside a DateTimePicker the wrapper restores both halves.
    if (!carrier?.hasAttribute("data-initial") || picker.closest("[data-datetimepicker]")) return;
    picker.dispatchEvent(
      new CustomEvent("timepicker:refresh", { bubbles: true, detail: { value: carrier.getAttribute("data-initial") } }),
    );
  });

  function init(root) {
    const { carrier } = parts(root);
    if (!carrier || carrier.type === "hidden") return;
    const value = carrier.value;
    carrier.setAttribute("data-initial", value); // what a form reset goes back to
    carrier.type = "hidden";
    carrier.value = value;
    carrier.removeAttribute("aria-invalid");
    commit(root, { notify: false, byPerson: false });
  }
  globalThis.uiInit("[data-timepicker]", init);
})();
