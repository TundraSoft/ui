import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { fillLabel, labelAttrs, resolveLabels } from "../../shared/labels.ts";
import { pad } from "../../shared/pad.ts";
import {
  DatePicker,
  type DatePickerFormat,
  type DatePickerLabels,
  type DatePickerWeekStart,
} from "../datepicker/datepicker.ts";
import type { InputSize } from "../input/input.ts";
import { TimePicker, type TimePickerLabels, type TimePickerMessages } from "../timepicker/timepicker.ts";

/** A one-click value: `value` is an ISO instant (`2026-10-01T09:00:00Z`). See `dateTimePresets()`. */
export type DateTimePreset = {
  /** The text of the preset's button. */
  label: string;
  /** The instant the button sets (ISO, read as UTC without a zone designator); one that does not parse leaves the preset out. */
  value: string;
};

export type DateTimePickerMessages = TimePickerMessages;

/** The words a `DateTimePicker` prints of its own (its date and time halves have theirs). */
export type DateTimePickerLabels = {
  /** Accessible name of the × that empties both halves (`clearable`). @default "Clear date and time" */
  clear: string;
  /** Accessible name of the group of preset buttons. @default "Presets" */
  presets: string;
  /** The zone chip while the parts are UTC and `zone` names nothing else. @default "UTC" */
  utc: string;
  /** Reported for a time without a date, or `required` and no date, unless `requiredMessage` words it. @default "Enter a date." */
  dateRequired: string;
  /** Reported for a date without a time, unless `timeLabels.required` words it. @default "Enter a time." */
  timeRequired: string;
};

/** English defaults of {@link DateTimePickerLabels}. */
export const DATE_TIME_PICKER_LABELS: DateTimePickerLabels = {
  clear: "Clear date and time",
  presets: "Presets",
  utc: "UTC",
  dateRequired: "Enter a date.",
  timeRequired: "Enter a time.",
};

export type DateTimePickerProps = {
  /** Required: the date part is `<id>-date`, the time part `<id>-time` (its hours part — point a label there). */
  id: string;
  /**
   * The hidden input that posts the value as one ISO UTC instant
   * (`2026-10-01T09:00:00Z`). The parts post too, as `<name>-date` and
   * `<name>-time` — all a no-JS page can send; `dateTimeFrom()`
   * (`@tundralibs/ui/shared/compose`) reads either.
   */
  name: string;
  /** An ISO instant. Without a zone designator it is read as UTC. */
  value?: string;
  /** Earliest instant accepted (ISO); earlier days are disabled, and on that day earlier times. */
  min?: string;
  /** Latest instant accepted (ISO). */
  max?: string;
  /** Minutes between the time slots (default 15). */
  step?: number;
  /**
   * The parts are the viewer's own wall time: the script converts the
   * value and bounds into the browser's zone, names it in the zone chip,
   * and posts the UTC instant. Default: the parts are UTC.
   */
  local?: boolean;
  /** The zone chip's text. Default `labels.utc`, "UTC" (in `local` mode the script replaces it with the browser's zone). */
  zone?: string;
  /** One-click values under the fields (`dateTimePresets(now)` builds the usual three). Shown only with JS. */
  presets?: DateTimePreset[];
  /** Today's date for the calendar (ISO `yyyy-mm-dd`); defaults to the clock. */
  today?: string;
  /** Both the date and the time must be entered. */
  required?: boolean;
  /**
   * This field's wording while it is empty, shown for a missing date. A
   * date without a time keeps its own words, `labels.timeRequired`.
   * @default `labels.dateRequired`
   */
  requiredMessage?: string;
  /** Disables both halves and the preset buttons; nothing is posted. */
  disabled?: boolean;
  /** The value shows and posts but cannot be changed; no presets, no clear button. */
  readonly?: boolean;
  /** Paint the error state (a server-side `RapidFormError` for this field). */
  invalid?: boolean;
  /** Id(s) of the text that describes the field (a `FormField`'s help or error): both halves take it as `aria-describedby`. */
  describedBy?: string;
  /** Id of the visible label that names the field (a FormField passes it): both halves are named by it. */
  labelledBy?: string;
  /** Accessible name for both halves when nothing visible names the field; wins over `labelledBy`. */
  ariaLabel?: string;
  /** Which edge the floating panels align to. */
  align?: "start" | "end";
  /** Both halves' height and type, as `Input({ size })`. @default "md" */
  size?: InputSize;
  /** A 12-hour clock in the time half (see `TimePicker({ hour12 })`); the value stays ISO. @default false */
  hour12?: boolean;
  /** How the typed date is written (see `DatePicker({ format })`). @default `dateLabels.format`, "dd/mm/yyyy" */
  format?: DatePickerFormat;
  /** The first day of the calendar's week (see `DatePicker({ weekStart })`). @default "monday" */
  weekStart?: DatePickerWeekStart;
  /**
   * A × in the date half that empties both halves (an optional moment: an
   * expiry, a schedule). Shown only with JS, and only while there is
   * something to clear. @default false
   */
  clearable?: boolean;
  /** Built-in text, any subset replaced (see {@link DateTimePickerLabels}). */
  labels?: Partial<DateTimePickerLabels>;
  /** The date part's own text (its parts, what it reports, the calendar's buttons, month and weekday names): see `DatePickerLabels`. */
  dateLabels?: Partial<DatePickerLabels>;
  /** The time part's own text (the names of its parts, the slot list, its validation wording): see `TimePickerLabels`. */
  timeLabels?: Partial<TimePickerLabels>;
  /** Messages for the other rules (`incomplete`, `min`, `max`). */
  messages?: DateTimePickerMessages;
  /** Extra attributes for the root (a caller's `class` is merged). */
  attrs?: Attrs;
};

/** An ISO string as a Date; a value with no zone designator is UTC. */
function instant(value?: string): Date | undefined {
  if (!value) return undefined;
  const zoned = /(?:Z|[+-]\d\d:?\d\d)$/i.test(value) ? value : `${value}Z`;
  const d = new Date(zoned);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

/** A Date as `2026-10-01T09:00:00Z` (whole minutes). */
export function toUtcIso(date: Date): string {
  return `${date.toISOString().slice(0, 16)}:00Z`;
}

/** An ISO string normalised to `toUtcIso`, or undefined when it does not parse. */
const normal = (value?: string) => {
  const d = instant(value);
  return d ? toUtcIso(d) : undefined;
};

/** UTC `yyyy-mm-dd` and `HH:MM` of an ISO instant. */
export function utcParts(value?: string): { date: string; time: string } | undefined {
  const d = instant(value);
  if (!d) return undefined;
  return {
    date: `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`,
    time: `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`,
  };
}

/** The names `dateTimePresets()` gives its three presets. */
export type DateTimePresetLabels = {
  /** Tomorrow at `time`; `{time}` is that time. @default "Tomorrow {time}" */
  tomorrow: string;
  /** One week from now. @default "In 1 week" */
  week: string;
  /** The last minute of this month. @default "End of month" */
  monthEnd: string;
};

/** English defaults of {@link DateTimePresetLabels}. */
export const DATE_TIME_PRESET_LABELS: DateTimePresetLabels = {
  tomorrow: "Tomorrow {time}",
  week: "In 1 week",
  monthEnd: "End of month",
};

export type DateTimePresetOptions = {
  /** The time "Tomorrow" lands on, UTC `HH:MM` (default `"09:00"`). */
  time?: string;
  /** The presets' names, any subset replaced (see {@link DateTimePresetLabels}). */
  labels?: Partial<DateTimePresetLabels>;
};

/**
 * The usual three presets, computed from `now` on the server (pass the
 * request's clock; a fixed date in tests): tomorrow at `time` UTC, one
 * week from now (to the minute), and the last minute of this month
 * (23:59 UTC on its last day).
 */
export function dateTimePresets(now: Date, options: DateTimePresetOptions = {}): DateTimePreset[] {
  const time = options.time ?? "09:00";
  const [h, m] = time.split(":").map(Number);
  const tomorrow = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, h, m));
  const week = new Date(Math.floor(now.getTime() / 60000) * 60000 + 7 * 86400000);
  const monthEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0, 23, 59));
  const l = resolveLabels(DATE_TIME_PRESET_LABELS, options.labels);
  return [
    { label: fillLabel(l.tomorrow, { time }), value: toUtcIso(tomorrow) },
    { label: l.week, value: toUtcIso(week) },
    { label: l.monthEnd, value: toUtcIso(monthEnd) },
  ];
}

/**
 * A date and a time as one control that posts one ISO UTC instant: a
 * `DatePicker` (client mode) beside a `TimePicker`, a zone chip, and
 * optional one-click presets. datetimepicker.js joins the parts into the
 * `name` input on every change, moves the time bounds when the date is
 * the first or last allowed day, reports a missing date on the date and a
 * missing time on the time, fires `datetimepicker:change`
 * (`detail.value`) for a change a person made, and — with `local` — shows and edits the value in
 * the viewer's zone. The server must check the bounds too.
 */
export function DateTimePicker(props: DateTimePickerProps): Html {
  const parts = utcParts(props.value);
  const lo = utcParts(props.min);
  const hi = utcParts(props.max);
  const date = parts?.date;
  const l = resolveLabels(DATE_TIME_PICKER_LABELS, props.labels);
  const presets = (props.readonly ? [] : props.presets ?? []).flatMap((p) => {
    const value = normal(p.value);
    return value ? [{ label: p.label, value }] : [];
  });

  const rootAttrs: Attrs = mergeAttrs(props.attrs, {
    id: props.id,
    "data-datetimepicker": "",
    "data-datetimepicker-local": props.local ? "" : undefined,
    // The chip says UTC until the script can name the viewer's zone.
    "data-datetimepicker-zone": props.local && !props.zone ? "auto" : undefined,
    "data-datetimepicker-min": normal(props.min),
    "data-datetimepicker-max": normal(props.max),
    "data-datetimepicker-required": props.required ? "" : undefined,
    "data-msg-required": props.requiredMessage,
    ...labelAttrs({ dateRequired: l.dateRequired }),
    // Leaving the control, not one of its halves, is its blur.
    "data-validate-group": "",
  });

  return html`
    <div
      ${classAttrs(
        cx(
          "datetimepicker",
          props.invalid && "datetimepicker--invalid",
          props.size === "sm" && "datetimepicker--sm",
          props.size === "lg" && "datetimepicker--lg",
        ),
        rootAttrs,
      )}><div class="datetimepicker__fields">${DatePicker({
        id: `${props.id}-date`,
        name: `${props.name}-date`,
        value: date,
        min: lo?.date,
        max: hi?.date,
        today: props.today,
        align: props.align,
        disabled: props.disabled,
        invalid: props.invalid,
        size: props.size,
        format: props.format,
        weekStart: props.weekStart,
        required: props.required,
        describedBy: props.describedBy,
        labelledBy: props.labelledBy,
        ariaLabel: props.ariaLabel,
        readonly: props.readonly,
        clearable: props.clearable,
        labels: { clear: l.clear, ...props.dateLabels },
      })}${TimePicker({
        id: `${props.id}-time`,
        name: `${props.name}-time`,
        value: parts?.time,
        step: props.step,
        min: lo && date === lo.date ? lo.time : undefined,
        max: hi && date === hi.date ? hi.time : undefined,
        required: props.required,
        disabled: props.disabled,
        invalid: props.invalid,
        describedBy: props.describedBy,
        labelledBy: props.labelledBy,
        ariaLabel: props.ariaLabel,
        readonly: props.readonly,
        zone: props.zone ?? l.utc,
        align: props.align,
        size: props.size,
        hour12: props.hour12,
        messages: props.messages,
        // One wording for "no time": this picker's, unless the time part is given its own.
        labels: { required: l.timeRequired, ...props.timeLabels },
      })}</div><input type="hidden" name="${props.name}" value="${normal(
        props.value,
      ) ?? ""}" data-datetime-value disabled>${presets.length
        ? html`<div class="datetimepicker__presets js-only" role="group" aria-label="${l.presets}">${
          presets.map((p) =>
            html`
              <button type="button" class="datepicker__preset datetimepicker__preset" ${renderAttrs({
                "data-datetime-preset": p.value,
                disabled: props.disabled ? "" : undefined,
              })}>${p.label}</button>
            `
          )
        }</div>`
        : ""}</div>
  `;
}
