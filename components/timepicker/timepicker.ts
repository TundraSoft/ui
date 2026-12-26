import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon } from "../../shared/icons.ts";
import { fillLabel, labelAttrs, resolveLabels } from "../../shared/labels.ts";
import { pad } from "../../shared/pad.ts";
import { nameAttrs } from "../form-field/form-field.ts";
import type { InputSize } from "../input/input.ts";
import { ClearButton } from "../../shared/clear.ts";

/**
 * What this one picker reports (through the validator, or the browser's
 * bubble) instead of the defaults: the per-field wording, like
 * `Input({ messages })` ("Enter the meeting's start."). The defaults
 * themselves — the place to translate them once — are the same keys of
 * `TimePickerLabels`; a message given here wins. An empty required time
 * is worded by `requiredMessage`.
 */
export type TimePickerMessages = {
  /** Hours without minutes, or the other way round. Default `labels.incomplete`. */
  incomplete?: string;
  /** Digits that are no time ("25:75"). Default `labels.impossible`. */
  impossible?: string;
  /** Before `min`; `{min}` is filled. Default `labels.min`. */
  min?: string;
  /** After `max`; `{max}` is filled. Default `labels.max`. */
  max?: string;
};

/** The text `TimePicker` prints of its own. */
export type TimePickerLabels = {
  /** Accessible name of the hours part. Default "Hours". */
  hours: string;
  /** Accessible name of the minutes part. Default "Minutes". */
  minutes: string;
  /** Placeholder of an empty part. Default "--". */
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
  /** Reported for digits that are no time ("25:75"); they stay as typed and nothing is posted. Default "That time does not exist." */
  impossible: string;
  /** Reported for a time before `min`; `{min}` is filled. Default "Pick {min} or later." */
  min: string;
  /** Reported for a time after `max`; `{max}` is filled. Default "Pick {max} or earlier." */
  max: string;
  /** `hour12`: accessible name of the AM/PM part. Default "AM or PM". */
  meridiem: string;
  /** `hour12`: the morning half. Default "AM". */
  am: string;
  /** `hour12`: the afternoon half. Default "PM". */
  pm: string;
  /** Accessible name of the × that empties the field (`clearable`). Default "Clear time". */
  clear: string;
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
  impossible: "That time does not exist.",
  min: "Pick {min} or later.",
  max: "Pick {max} or earlier.",
  meridiem: "AM or PM",
  am: "AM",
  pm: "PM",
  clear: "Clear time",
};

export type TimePickerProps = {
  /**
   * Required: goes on the hours part (so a label's `for` reaches it);
   * the minutes part, the slot list and the value input derive theirs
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
  /** A time must be entered; `requiredMessage` words the report. */
  required?: boolean;
  /** This field's wording for an empty required time. @default `labels.required` */
  requiredMessage?: string;
  /** Disables the parts, the slot button and the value input; nothing is posted. */
  disabled?: boolean;
  /**
   * The time shows and posts but cannot be changed: the parts are
   * read-only and there is no slot list and no clear button.
   */
  readonly?: boolean;
  /** Paint the error state (a server-side `RapidFormError` for this field). */
  invalid?: boolean;
  /** Id of the text that describes the control (a `FormField`'s help or error) → `aria-describedby` on the hours part (and the no-script time field). */
  describedBy?: string;
  /**
   * Id of the visible label that names the field (a FormField passes it):
   * the group's `aria-labelledby`, each part's before its own name
   * ("Start time Minutes"), and that of the native field a page without
   * the script shows.
   */
  labelledBy?: string;
  /** A chip after the value naming the zone the time is in (`"UTC"`). Text only — it converts nothing. */
  zone?: string;
  /** Accessible name for the whole control when nothing visible names it; wins over `labelledBy`. */
  ariaLabel?: string;
  /** Which edge of the field the slot list aligns to. */
  align?: "start" | "end";
  /**
   * A 12-hour clock: the hours part runs 1–12 and an AM/PM part
   * follows the minutes (A or P, ↑/↓ or a click switch it); the slots
   * read "9:30 AM". The value still posts as 24-hour ISO `HH:MM`, so the
   * server reads the same field either way. @default false
   */
  hour12?: boolean;
  /** The field's height and type, as `Input({ size })`. @default "md" */
  size?: InputSize;
  /**
   * A × in the field while it holds a time: it empties both parts,
   * fires `change` and returns focus to the hours. @default false
   */
  clearable?: boolean;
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

/** `"14:05"` → `"2:05 PM"` (with the caller's words for the halves). */
export function formatTime12(value: string, am = "AM", pm = "PM"): string {
  const t = timeToMinutes(value);
  if (t === undefined) return "";
  const h = Math.floor(t / 60);
  return `${h % 12 || 12}:${pad(t % 60)} ${h >= 12 ? pm : am}`;
}

/** The finest spacing the slot list renders, in minutes. */
const MIN_SLOT_STEP = 5;

/**
 * A time: two typeable parts (hours, minutes; `hour12` adds AM/PM) and a popover of
 * slots every `step` minutes. Keyboard first — digits fill a part and
 * jump to the next, ↑/↓ step it, PageUp/PageDown move by `step`, `:`
 * jumps to minutes, Alt+↓ opens the slots (where ↑/↓, Home/End and typed
 * digits move, Enter picks). The value posts as ISO `HH:MM` under `name`.
 *
 * Progressive: the markup's value input is a native `<input type="time">`
 * carrying `name`, `min`, `max` and `required`, which is what a no-JS page
 * shows and submits; timepicker.js turns it into a hidden input and keeps
 * it in step with the parts, and reports `required` / `min` / `max`
 * as a custom validity on the hours part so `Form({ validate: true })`
 * shows it in the field's error slot. The server must check them too.
 * `timepicker:change` (`detail.value`) fires on the root for every change a
 * person makes.
 */
export function TimePicker(props: TimePickerProps): Html {
  const id = props.id;
  const listId = `${id}-list`;
  const minutes = timeToMinutes(props.value);
  const value = minutes === undefined ? "" : minutesToTime(minutes);
  const [h24, mm] = value ? value.split(":") : ["", ""];
  const twelve = Boolean(props.hour12);
  // On a 12-hour clock the hours part shows 1–12 and the half is its own part.
  const hh = twelve && h24 ? pad(Number(h24) % 12 || 12) : h24;
  const half = twelve && h24 ? (Number(h24) >= 12 ? "pm" : "am") : "";
  const step = props.step ?? 15;
  const lo = timeToMinutes(props.min) ?? 0;
  const hi = timeToMinutes(props.max) ?? 1439;
  const msg = props.messages ?? {};
  const l = resolveLabels(TIME_PICKER_LABELS, props.labels);
  const name = props.ariaLabel;
  const readonly = props.readonly ? "true" : undefined;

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
        <span>${twelve
          ? formatTime12(slot, l.am, l.pm)
          : slot}</span><span class="timepicker__check" aria-hidden="true"></span>
      </div>
    `;
  });

  /** A part is named by the field's label, then by which one it is (its own `aria-label`). */
  const partName = (part: string) => !name && props.labelledBy ? `${props.labelledBy} ${part}` : undefined;
  const numberPart = (part: "hour" | "minute", segValue: string) =>
    html`
      <input ${renderAttrs({
        id: part === "hour" ? id : `${id}-minute`,
        class: "timepicker__part",
        type: "text",
        inputmode: "numeric",
        autocomplete: "off",
        maxlength: "2",
        placeholder: l.placeholder,
        value: segValue,
        role: "spinbutton",
        "aria-label": part === "hour" ? l.hours : l.minutes,
        "aria-labelledby": partName(part === "hour" ? id : `${id}-minute`),
        "aria-required": part === "hour" && props.required ? "true" : undefined,
        "aria-readonly": readonly,
        readonly: readonly && "",
        "aria-valuemin": part === "hour" && twelve ? "1" : "0",
        "aria-valuemax": part === "hour" ? (twelve ? "12" : "23") : "59",
        "aria-valuenow": segValue ? String(Number(segValue)) : undefined,
        "aria-invalid": part === "hour" && props.invalid ? "true" : undefined,
        "aria-describedby": part === "hour" ? props.describedBy : undefined,
        disabled: props.disabled ? "" : undefined,
        "data-timepicker-part": part,
        // The minutes part never reports: the hours part carries the
        // whole control's validity, and one error slot has one owner.
        "data-validate-skip": part === "minute" ? "" : undefined,
        "data-msg-required": part === "hour" ? props.requiredMessage : undefined,
        "data-msg-incomplete": part === "hour" ? msg.incomplete : undefined,
        "data-msg-impossible": part === "hour" ? msg.impossible : undefined,
        "data-msg-min": part === "hour" ? msg.min : undefined,
        "data-msg-max": part === "hour" ? msg.max : undefined,
        // The defaults timepicker.js reports when `messages` has no word.
        ...(part === "hour"
          ? labelAttrs({
            required: l.required,
            incomplete: l.incomplete,
            impossible: l.impossible,
            min: l.min,
            max: l.max,
          })
          : {}),
      })}>
    `;

  const rootAttrs: Attrs = mergeAttrs(props.attrs, {
    "data-timepicker": "",
    "data-validate-group": "",
    "data-timepicker-min": props.min,
    "data-timepicker-max": props.max,
    "data-timepicker-required": props.required ? "" : undefined,
    "data-timepicker-hour12": twelve ? "" : undefined,
    "data-timepicker-readonly": props.readonly ? "" : undefined,
  });

  // `hour12`: the AM/PM part — a spinbutton of two values that never reports (the hours do).
  const meridiem = twelve
    ? html`<input ${
      renderAttrs({
        id: `${id}-meridiem`,
        class: "timepicker__part timepicker__meridiem",
        type: "text",
        autocomplete: "off",
        maxlength: "2",
        placeholder: l.placeholder,
        value: half ? (half === "pm" ? l.pm : l.am) : "",
        role: "spinbutton",
        "aria-label": l.meridiem,
        "aria-labelledby": partName(`${id}-meridiem`),
        "aria-readonly": readonly,
        readonly: readonly && "",
        "aria-valuemin": "0",
        "aria-valuemax": "1",
        "aria-valuenow": half ? (half === "pm" ? "1" : "0") : undefined,
        "aria-valuetext": half ? (half === "pm" ? l.pm : l.am) : undefined,
        disabled: props.disabled ? "" : undefined,
        "data-timepicker-part": "meridiem",
        "data-validate-skip": "",
        ...labelAttrs({ am: l.am, pm: l.pm }),
      })
    }>`
    : "";
  const clearButton = props.clearable && !props.readonly
    ? ClearButton({
      label: l.clear,
      class: "timepicker__clear",
      hook: "data-timepicker-clear",
      filled: Boolean(value),
      disabled: props.disabled,
    })
    : "";

  const glyph = Icon("clock", { size: 15 });
  const toggle = props.readonly ? html`<span class="timepicker__icon" aria-hidden="true">${glyph}</span>` : html`
    <button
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
          ${glyph}
        </button>
  `;

  return html`
    <div
      ${classAttrs(
        cx(
          "timepicker",
          props.align === "end" && "timepicker--end",
          props.invalid && "timepicker--invalid",
          props.disabled && "timepicker--disabled",
          props.size === "sm" && "timepicker--sm",
          props.size === "lg" && "timepicker--lg",
          twelve && "timepicker--hour12",
          props.readonly && "timepicker--readonly",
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
        readonly: readonly && "",
        ...nameAttrs(props),
        "aria-describedby": props.describedBy,
        "data-timepicker-value": "",
      })}><div class="timepicker__field" role="group" ${renderAttrs(nameAttrs(props))}>
        <span class="timepicker__parts">${numberPart("hour", hh)}<span
          class="timepicker__sep"
          aria-hidden="true"
        >:</span>${numberPart(
          "minute",
          mm,
        )}${meridiem}</span>${props.zone
          ? html`
            <span class="timepicker__zone">${props.zone}</span>
          `
          : ""}${clearButton}${toggle}
      </div>
      <div
        class="timepicker__list"
        id="${listId}"
        role="listbox"
        tabindex="0"
        aria-label="${name ? fillLabel(l.listOf, { name }) : l.list}"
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
