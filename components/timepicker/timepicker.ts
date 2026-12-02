import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon } from "../../shared/icons.ts";
import { labelAttrs, resolveLabels } from "../../shared/labels.ts";

/**
 * What this one picker reports (through the validator, or the browser's
 * bubble) instead of the defaults: the per-field wording, like
 * `Input({ messages })` ("Enter the meeting's start."). The defaults
 * themselves — the place to translate them once — are the same four keys
 * of `TimePickerLabels`; a message given here wins.
 */
export type TimePickerMessages = {
  /** `required` and nothing entered. Default `labels.required`. */
  required?: string;
  /** Hours without minutes, or the other way round. Default `labels.incomplete`. */
  incomplete?: string;
  /** Before `min`; `{min}` is filled. Default `labels.min`. */
  min?: string;
  /** After `max`; `{max}` is filled. Default `labels.max`. */
  max?: string;
};

/** The text `TimePicker` prints of its own. */
export type TimePickerLabels = {
  /** Accessible name of the hours segment. Default "Hours". */
  hours: string;
  /** Accessible name of the minutes segment. Default "Minutes". */
  minutes: string;
  /** Placeholder of an empty segment. Default "--". */
  placeholder: string;
  /** Accessible name of the button that opens the slot list. Default "Choose a time". */
  toggle: string;
  /** Accessible name of the slot list of a picker with no name of its own. Default "Times". */
  list: string;
  /** Accessible name of the slot list of a named picker; `{name}` is its `ariaLabel`. Default "{name}: times". */
  listOf: string;
  /** Reported (by timepicker.js) when `required` and nothing is entered. Default "Enter a time." */
  required: string;
  /** Reported for hours without minutes, or the other way round. Default "Enter hours and minutes." */
  incomplete: string;
  /** Reported for a time before `min`; `{min}` is filled. Default "Pick {min} or later." */
  min: string;
  /** Reported for a time after `max`; `{max}` is filled. Default "Pick {max} or earlier." */
  max: string;
};

/** English defaults of `TimePickerLabels`. */
export const TIME_PICKER_LABELS: TimePickerLabels = {
  hours: "Hours",
  minutes: "Minutes",
  placeholder: "--",
  toggle: "Choose a time",
  list: "Times",
  listOf: "{name}: times",
  required: "Enter a time.",
  incomplete: "Enter hours and minutes.",
  min: "Pick {min} or later.",
  max: "Pick {max} or earlier.",
};

export type TimePickerProps = {
  /**
   * Required: goes on the hours segment (so a label's `for` reaches it);
   * the minutes segment, the slot list and the value input derive theirs
   * from it (`<id>-minute`, `<id>-list`, `<id>-value`).
   */
  id: string;
  /** The hidden input that posts the value as ISO `HH:MM` (24-hour). */
  name: string;
  /** ISO `HH:MM`, 24-hour. Anything else renders empty. */
  value?: string;
  /**
   * Minutes between the slots in the popover (default 15). Typing and the
   * arrow keys still reach any minute, and PageUp/PageDown move by this
   * step; the list itself is never finer than five minutes (a slot per
   * minute would be 1,440 options).
   */
  step?: number;
  /** Earliest time accepted, ISO `HH:MM`; earlier slots are not offered. */
  min?: string;
  /** Latest time accepted, ISO `HH:MM`. */
  max?: string;
  required?: boolean;
  disabled?: boolean;
  /** Paint the error state (a server-side `RapidFormError` for this field). */
  invalid?: boolean;
  /** Id of the text that describes the control (a `FormField`'s help or error) → `aria-describedby` on the hours segment. */
  describedBy?: string;
  /** A chip after the value naming the zone the time is in (`"UTC"`). Text only — it converts nothing. */
  zone?: string;
  /** Accessible name for the whole control when no `<label for>` points at it. */
  ariaLabel?: string;
  /**
   * Older name of `ariaLabel`: still honoured, and `ariaLabel` wins when both are set.
   * @deprecated Use `ariaLabel`.
   */
  label?: string;
  /** Which edge of the field the slot list aligns to. */
  align?: "start" | "end";
  /** This field's own validation wording, over the defaults in `labels`; see `TimePickerMessages`. */
  messages?: TimePickerMessages;
  /** Built-in text, validation defaults included; see `TimePickerLabels`. */
  labels?: Partial<TimePickerLabels>;
  /** Extra attributes for the root (a caller's `class` is merged). */
  attrs?: Attrs;
};

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** `"09:30"` → 570, anything that is not ISO `HH:MM` → undefined. */
export function timeToMinutes(value?: string): number | undefined {
  const m = value ? TIME_RE.exec(value) : null;
  return m ? Number(m[1]) * 60 + Number(m[2]) : undefined;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** 570 → `"09:30"` (wraps into one day). */
export function minutesToTime(total: number): string {
  const t = ((Math.round(total) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(t / 60))}:${pad(t % 60)}`;
}

/** The slots the popover offers: every `step` minutes from midnight, inside `min`–`max`. */
export function timeSlots(step = 15, min?: string, max?: string): string[] {
  const size = Math.max(1, Math.min(720, Math.floor(step)));
  const lo = timeToMinutes(min) ?? 0;
  const hi = timeToMinutes(max) ?? 1439;
  const out: string[] = [];
  for (let t = 0; t < 1440; t += size) if (t >= lo && t <= hi) out.push(minutesToTime(t));
  return out;
}

/** The finest spacing the slot list renders, in minutes. */
const MIN_SLOT_STEP = 5;

/**
 * A 24-hour time: two typeable segments (hours, minutes) and a popover of
 * slots every `step` minutes. Keyboard first — digits fill a segment and
 * jump to the next, ↑/↓ step it, PageUp/PageDown move by `step`, `:`
 * jumps to minutes, Alt+↓ opens the slots (where ↑/↓, Home/End and typed
 * digits move, Enter picks). The value posts as ISO `HH:MM` under `name`.
 *
 * Progressive: the markup's value input is a native `<input type="time">`
 * carrying `name`, `min`, `max` and `required`, which is what a no-JS page
 * shows and submits; timepicker.js turns it into a hidden input and keeps
 * it in step with the segments, and reports `required` / `min` / `max`
 * as a custom validity on the hours segment so `Form({ validate: true })`
 * shows it in the field's error slot. The server must check them too.
 */
export function TimePicker(props: TimePickerProps): Html {
  const id = props.id;
  const listId = `${id}-list`;
  const minutes = timeToMinutes(props.value);
  const value = minutes === undefined ? "" : minutesToTime(minutes);
  const [hh, mm] = value ? value.split(":") : ["", ""];
  const step = props.step ?? 15;
  const lo = timeToMinutes(props.min) ?? 0;
  const hi = timeToMinutes(props.max) ?? 1439;
  const msg = props.messages ?? {};
  const l = resolveLabels(TIME_PICKER_LABELS, props.labels);
  const name = props.ariaLabel ?? props.label;

  const slots = timeSlots(Math.max(MIN_SLOT_STEP, step)).map((slot) => {
    const t = timeToMinutes(slot)!;
    const selected = slot === value;
    return html`
      <div
        class="timepicker__slot"
        role="option"
        id="${id}-slot-${slot.replace(":", "")}"
        data-value="${slot}"
        aria-selected="${selected ? "true" : "false"}"
        ${t < lo || t > hi
          ? html`
            hidden
          `
          : ""}
      >
        <span>${slot}</span><span class="timepicker__check" aria-hidden="true">${Icon("check", {
          size: 14,
        })}</span>
      </div>
    `;
  });

  const segment = (part: "hour" | "minute", segValue: string) =>
    html`
      <input ${renderAttrs({
        id: part === "hour" ? id : `${id}-minute`,
        class: "timepicker__segment",
        type: "text",
        inputmode: "numeric",
        autocomplete: "off",
        maxlength: "2",
        placeholder: l.placeholder,
        value: segValue,
        role: "spinbutton",
        "aria-label": part === "hour" ? l.hours : l.minutes,
        "aria-valuemin": part === "hour" ? "0" : "0",
        "aria-valuemax": part === "hour" ? "23" : "59",
        "aria-valuenow": segValue ? String(Number(segValue)) : undefined,
        "aria-invalid": props.invalid ? "true" : undefined,
        "aria-describedby": part === "hour" ? props.describedBy : undefined,
        disabled: props.disabled ? "" : undefined,
        "data-segment": part,
        // The minutes segment never reports: the hours segment carries the
        // whole control's validity, and one error slot has one owner.
        "data-validate-skip": part === "minute" ? "" : undefined,
        "data-msg-required": part === "hour" ? msg.required : undefined,
        "data-msg-incomplete": part === "hour" ? msg.incomplete : undefined,
        "data-msg-min": part === "hour" ? msg.min : undefined,
        "data-msg-max": part === "hour" ? msg.max : undefined,
        // The defaults timepicker.js reports when `messages` has no word.
        ...(part === "hour"
          ? labelAttrs({ required: l.required, incomplete: l.incomplete, min: l.min, max: l.max })
          : {}),
      })}>
    `;

  const rootAttrs: Attrs = mergeAttrs(props.attrs, {
    "data-timepicker": "",
    "data-validate-group": "",
    "data-timepicker-min": props.min,
    "data-timepicker-max": props.max,
    "data-timepicker-required": props.required ? "" : undefined,
  });

  return html`
    <div
      ${classAttrs(
        cx(
          "timepicker",
          props.align === "end" && "timepicker--end",
          props.invalid && "timepicker--invalid",
          props.disabled && "timepicker--disabled",
        ),
        rootAttrs,
      )}
    >
      <input ${renderAttrs({
        id: `${id}-value`,
        class: cx("input", "timepicker__native", props.invalid && "input--invalid"),
        type: "time",
        name: props.name,
        value,
        step: "60",
        min: props.min,
        max: props.max,
        required: props.required ? "" : undefined,
        disabled: props.disabled ? "" : undefined,
        "aria-invalid": props.invalid ? "true" : undefined,
        "aria-label": name,
        "data-timepicker-value": "",
      })}><div class="timepicker__field" role="group" ${renderAttrs({
        "aria-label": name,
      })}>
        <span class="timepicker__icon" aria-hidden="true">${Icon("clock", {
          size: 15,
        })}</span>${segment("hour", hh)}<span
          class="timepicker__sep"
          aria-hidden="true"
        >:</span>${segment(
          "minute",
          mm,
        )}${props.zone
          ? html`
            <span class="timepicker__zone">${props.zone}</span>
          `
          : ""}<button
          type="button"
          class="timepicker__toggle"
          aria-label="${l.toggle}"
          aria-haspopup="listbox"
          aria-expanded="false"
          aria-controls="${listId}"
          data-timepicker-toggle${props.disabled
            ? html`
              disabled
            `
            : ""}
        >
          ${Icon("chevronDown", {
            size: 15,
          })}
        </button>
      </div>
      <div
        class="timepicker__list"
        id="${listId}"
        role="listbox"
        tabindex="-1"
        aria-label="${name ? l.listOf.replace("{name}", () => name) : l.list}"
        data-step="${String(
          step,
        )}"
        hidden
      >
        ${slots}
      </div>
    </div>
  `;
}
