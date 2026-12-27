import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon } from "../../shared/icons.ts";
import { fillLabel, labelAttrs, MONTH_NAMES, MONTH_NAMES_SHORT, resolveLabels } from "../../shared/labels.ts";
import { pad } from "../../shared/pad.ts";
import type { InputSize } from "../input/input.ts";
import { ClearButton } from "../../shared/clear.ts";

/**
 * How a typed date is written: day, month and four-digit year in one of
 * the three usual orders, with one separator (slash, dash, dot or space).
 * It words the field alone; what posts is always ISO `yyyy-mm-dd`.
 */
export type DatePickerFormat =
  | "dd/mm/yyyy"
  | "dd-mm-yyyy"
  | "dd.mm.yyyy"
  | "dd mm yyyy"
  | "mm/dd/yyyy"
  | "mm-dd-yyyy"
  | "mm.dd.yyyy"
  | "mm dd yyyy"
  | "yyyy/mm/dd"
  | "yyyy-mm-dd"
  | "yyyy.mm.dd"
  | "yyyy mm dd";

/**
 * Every piece of text a `DatePicker` renders. `{placeholders}` are filled
 * in; a list is one name per entry.
 *
 * Names and the page's language: `months`, `monthsShort` and `weekdays`
 * are English unless set. Set any of them (or the word order: `date`,
 * `day`, `heading`) and they are what the picker shows, whatever the
 * language. Left alone, datepicker.js writes dates the way `Intl` does
 * when the page declares a language other than English
 * (`<html lang="fr">`), so a client-mode picker follows the page; a
 * server-mode picker (its links re-render it) shows what the template
 * rendered.
 */
export type DatePickerLabels = {
  /**
   * A setting, not text to translate: the order and separator of a typed
   * date (one of {@link DatePickerFormat}, spelled as there), for every field these labels
   * reach (`withLabels(DatePicker, { format: "mm/dd/yyyy" })`); a field's
   * own `format` wins. @default "dd/mm/yyyy"
   */
  format: DatePickerFormat;
  /** Accessible name of the part that takes the day. @default "Day" */
  dayPart: string;
  /** The same for the month. @default "Month" */
  monthPart: string;
  /** The same for the year. @default "Year" */
  yearPart: string;
  /** What the day's part shows while it is empty. @default "DD" */
  dayPlaceholder: string;
  /** The same for the month. @default "MM" */
  monthPlaceholder: string;
  /** The same for the year. @default "YYYY" */
  yearPlaceholder: string;
  /** Accessible name of the typed field's calendar button. @default "Choose a date" */
  toggle: string;
  /** Server mode: the trigger's text while no date is picked. @default "Pick a date" */
  placeholder: string;
  /** A range: the name of its first date (server mode: also the trigger's text while it is not picked). @default "Start date" */
  start: string;
  /** A range: the same for the end. @default "End date" */
  end: string;
  /** Accessible name of the field when nothing else names it. @default "Date" */
  field: string;
  /** Accessible name of the panel. @default "Calendar" */
  panel: string;
  /** The button that goes a year back. @default "Previous year" */
  previousYear: string;
  /** The button that goes a month back. @default "Previous month" */
  previousMonth: string;
  /** The button that goes a month on. @default "Next month" */
  nextMonth: string;
  /** The button that goes a year on. @default "Next year" */
  nextYear: string;
  /** The submit button beside the presets; it needs a surrounding form. @default "Apply" */
  apply: string;
  /** Accessible name of the × that empties the field (`clearable`). @default "Clear date" */
  clear: string;
  /** Reported (by datepicker.js) for a date only part way typed. @default "Enter a full date." */
  incomplete: string;
  /** Reported for a day that is on no calendar (31 February, a 25th month). It stays as typed. @default "That date does not exist." */
  impossible: string;
  /** Reported for a date before `min`; `{min}` is filled, written as `date`. @default "Pick {min} or later." */
  min: string;
  /** Reported for a date after `max`; `{max}` is filled. @default "Pick {max} or earlier." */
  max: string;
  /** Reported for a day `disabledDates` or `disabledWeekdays` closes. @default "That day is not available." */
  unavailable: string;
  /** Reported for a range with an end and no start. @default "Enter the start date." */
  startMissing: string;
  /** Reported for a required range with a start and no end. @default "Enter the end date." */
  endMissing: string;
  /** Reported for a range that ends before it starts. @default "The end date is before the start date." */
  endBeforeStart: string;
  /** Twelve month names, January first: the panel's heading and each day's accessible name. @default `MONTH_NAMES` */
  months: string[];
  /** Twelve short names, January first: a date in a message or on a server-mode trigger. @default `MONTH_NAMES_SHORT` */
  monthsShort: string[];
  /** Seven column headings, Monday first (`weekStart: "sunday"` moves Sunday to the front). @default "M", "T", "W", "T", "F", "S", "S" */
  weekdays: string[];
  /** A date in a message or on a server-mode trigger; `{month}` is the short name. @default "{day} {month} {year}" */
  date: string;
  /** A day's accessible name; `{month}` is the full name. @default "{day} {month} {year}" */
  day: string;
  /** The panel's heading. @default "{month} {year}" */
  heading: string;
  /** A picked week, on the trigger and in each day's accessible name: `{week}` and `{year}` are replaced. @default "Week {week}, {year}" */
  week: string;
  /** A day's accessible name in week mode: `{day}` is the day's own name, `{week}` its week's. @default "{day}, {week}" */
  weekDay: string;
  /** Reported while a `required` picker is empty, unless `requiredMessage` words it. @default "Enter a date." */
  required: string;
  /** The same in week mode. @default "Pick a week." */
  weekRequired: string;
  /** The trigger's text while no week is picked. @default "Pick a week" */
  weekPlaceholder: string;
  /** The heading of the week-number column. @default "Wk" */
  weekColumn: string;
  /** Accessible name of the field a page without the script shows in week mode. @default "Week" */
  weekField: string;
  /** The hint inside that field — a text box where the browser has no week input. @default "YYYY-Www" */
  weekFormat: string;
};

/** English defaults of {@link DatePickerLabels}. Weeks start on Monday, like the rest of the library. */
export const DATE_PICKER_LABELS: DatePickerLabels = {
  format: "dd/mm/yyyy",
  dayPart: "Day",
  monthPart: "Month",
  yearPart: "Year",
  dayPlaceholder: "DD",
  monthPlaceholder: "MM",
  yearPlaceholder: "YYYY",
  toggle: "Choose a date",
  placeholder: "Pick a date",
  start: "Start date",
  end: "End date",
  field: "Date",
  panel: "Calendar",
  previousYear: "Previous year",
  previousMonth: "Previous month",
  nextMonth: "Next month",
  nextYear: "Next year",
  apply: "Apply",
  clear: "Clear date",
  incomplete: "Enter a full date.",
  impossible: "That date does not exist.",
  min: "Pick {min} or later.",
  max: "Pick {max} or earlier.",
  unavailable: "That day is not available.",
  startMissing: "Enter the start date.",
  endMissing: "Enter the end date.",
  endBeforeStart: "The end date is before the start date.",
  required: "Enter a date.",
  weekRequired: "Pick a week.",
  months: MONTH_NAMES,
  monthsShort: MONTH_NAMES_SHORT,
  weekdays: ["M", "T", "W", "T", "F", "S", "S"],
  date: "{day} {month} {year}",
  day: "{day} {month} {year}",
  heading: "{month} {year}",
  week: "Week {week}, {year}",
  weekDay: "{day}, {week}",
  weekPlaceholder: "Pick a week",
  weekColumn: "Wk",
  weekField: "Week",
  weekFormat: "YYYY-Www",
};

/** Were the names set (so the script must keep them), or are they the untouched defaults? */
const namesSet = (l: DatePickerLabels): boolean =>
  l.months !== DATE_PICKER_LABELS.months || l.monthsShort !== DATE_PICKER_LABELS.monthsShort ||
  l.weekdays !== DATE_PICKER_LABELS.weekdays;

/** The day a calendar week starts on. */
export type DatePickerWeekStart = "monday" | "sunday";

/**
 * This one field's wording for its rules besides `required`
 * (`requiredMessage`). The defaults are the same keys of
 * {@link DatePickerLabels}. Not for a server-mode picker; a week picker
 * reads `min` and `max`.
 */
export type DatePickerMessages = {
  /** A date only part way typed. @default `labels.incomplete` */
  incomplete?: string;
  /** A day that is on no calendar. @default `labels.impossible` */
  impossible?: string;
  /** A date before `min`; `{min}` is filled. @default `labels.min` */
  min?: string;
  /** A date after `max`; `{max}` is filled. @default `labels.max` */
  max?: string;
  /** A day `disabledDates` or `disabledWeekdays` closes. @default `labels.unavailable` */
  unavailable?: string;
  /** A range with an end and no start. @default `labels.startMissing` */
  startMissing?: string;
  /** A required range with a start and no end. @default `labels.endMissing` */
  endMissing?: string;
  /** A range that ends before it starts. @default `labels.endBeforeStart` */
  endBeforeStart?: string;
};

export type DatePickerProps = {
  /** Required: the panel is a swap target for month navigation. */
  id: string;
  /** Posts under this name (a range also `<name>_end`). */
  name: string;
  /** The picked date, ISO yyyy-mm-dd (with `range`, where it starts; with `week`, the week). */
  value?: string;
  /** With `range`: the end date, ISO yyyy-mm-dd. Posted as `<name>_end`. */
  valueEnd?: string;
  /** Month shown; defaults to the month of `value`. */
  year?: number;
  /** The month shown, 0 to 11. */
  month?: number;
  /** The day marked as today, ISO yyyy-mm-dd. Pass it where the markup must not change with the clock. */
  today?: string;
  /** A start and an end date. */
  range?: boolean;
  /**
   * How the typed date is written in this field: the order of day, month
   * and year and what stands between them. The value stays ISO, both ways.
   * Client mode only, and not with `week`. @default `labels.format`, "dd/mm/yyyy"
   */
  format?: DatePickerFormat;
  /**
   * `false`: no calendar and no button for it, the date is typed (a birth
   * date, where a calendar only slows the person). Where `format` applies.
   * @default true
   */
  calendar?: boolean;
  /**
   * `"bday"`: a birth date the browser may fill in: the parts carry
   * `bday-day`, `bday-month` and `bday-year`, the no-script field `bday`.
   * A single typed date only (not a `range`, a `week` or server mode).
   * @default "off"
   */
  autocomplete?: "off" | "bday";
  /** The first day that can be picked, ISO yyyy-mm-dd (with `week`, a week). */
  min?: string;
  /** The last day that can be picked, ISO yyyy-mm-dd (with `week`, a week). */
  max?: string;
  /**
   * Server mode: month nav and day picks are GET links that rAPId swaps
   * (`outer`) into `#<id>` — the route answers with the re-rendered
   * `DatePicker`. Omit both and datepicker.js runs the calendar
   * client-side (month nav, picking, range selection) with no server, and
   * the date can be typed as well.
   */
  buildMonthHref?: (year: number, month: number) => string;
  /** Server mode: the link a day follows (see `buildMonthHref`). */
  buildDayHref?: (iso: string) => string;
  /**
   * Shortcut links under the calendar, each a GET that rAPId swaps like a
   * day's. With any, an Apply button (`labels.apply`) follows them: it is a
   * submit button, so it needs a surrounding form, and does nothing without one.
   */
  presets?: { label: string; href: string }[];
  /** Render the panel open. */
  open?: boolean;
  /** Which edge of the field the floating panel aligns to. */
  align?: "start" | "end";
  /** Render the panel in normal flow instead of floating below the trigger. */
  inline?: boolean;
  /** Disable the field (and the inputs that post). */
  disabled?: boolean;
  /**
   * Client mode: a date must be given (a range: both ends). The native
   * field carries `required`, so a page without the script enforces it;
   * enhanced, the first part reports for the whole field, like the other
   * rules (`min`, `max`, a closed day, a date that does not exist):
   * `Form({ validate: true })` shows the message in the field's error
   * slot, a plain form blocks the submit and the browser shows it. Server
   * mode ignores it (each pick is a round trip; the route checks). The
   * server must check it either way.
   */
  required?: boolean;
  /** This field's wording while it is empty. @default `labels.required` (`labels.weekRequired` with `week`) */
  requiredMessage?: string;
  /** Messages for the picker's other rules (see {@link DatePickerMessages}). */
  messages?: DatePickerMessages;
  /**
   * The date shows and posts but cannot be changed: the calendar does not
   * open (an `inline` one shows the date and takes no pick), and there is
   * no clear button. Not a disabled look, and a screen reader hears
   * "read-only".
   */
  readonly?: boolean;
  /** Paint the error state (a server-side `RapidFormError` for this field). */
  invalid?: boolean;
  /** Id of the text that describes the control (a `FormField`'s help or error) → `aria-describedby` on the first part, or the trigger (and the no-script date fields). */
  describedBy?: string;
  /**
   * Client mode only: pick a whole ISO 8601 week instead of a day. The
   * calendar gains a week-number column, a day lights up its whole row,
   * and a pick takes the week. The value posts as `YYYY-Www` — the ISO
   * week-numbering year, which is not always the calendar year (29
   * December 2026 is in `2026-W53`, and so is 2 January 2027) — and the
   * trigger reads "Week 49, 2026". `value` is the picked week (`YYYY-Www`,
   * or any date in it), `min` / `max` are weeks too; `range` is ignored.
   * Without the script the control is a native `<input type="week">`,
   * with a `pattern` and placeholder for the browsers that show a text
   * box there. `weekDates()` turns the posted value into its Monday and
   * Sunday.
   */
  week?: boolean;
  /**
   * The day each row starts on. ISO weeks (`week`) always start on Monday,
   * so week mode ignores it. @default "monday"
   */
  weekStart?: DatePickerWeekStart;
  /**
   * Days that cannot be picked inside `min`–`max` — holidays, booked days:
   * ISO dates, or a predicate the server runs. Server mode asks the
   * predicate for each month it renders; client mode draws other months in
   * the browser, so the predicate is run here for every day between `min`
   * and `max` (else from a year before the month shown to two years after
   * it, four years at most) and the answer travels as a list. The arrow
   * keys step over these days, and typing one is reported. Not in week mode. The server must refuse
   * them too: a page without the script shows a native date field.
   */
  disabledDates?: string[] | ((iso: string) => boolean);
  /** Weekdays that cannot be picked, 0 = Sunday … 6 = Saturday (`[0, 6]`: no weekends). Not in week mode. */
  disabledWeekdays?: number[];
  /**
   * Client mode: a × at the end of the field empties it (a range: both
   * ends) while it holds anything. @default false
   */
  clearable?: boolean;
  /** The field's height and type size, matching `Input({ size })`. @default "md" */
  size?: InputSize;
  /** Accessible name when nothing visible names the picker (a toolbar filter); wins over `labelledBy`. Each part's own name follows it. */
  ariaLabel?: string;
  /**
   * Id of the visible label that names the picker (a FormField passes it):
   * the `aria-labelledby` of the field, of each part before its own name
   * ("Due date Month"), and of the native field a page without the script
   * shows.
   */
  labelledBy?: string;
  /** Built-in text, month and weekday names included, any subset replaced (see {@link DatePickerLabels}). */
  labels?: Partial<DatePickerLabels>;
  /** Extra attributes for the root; a caller's `class` is merged. */
  attrs?: Attrs;
};

const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * `"2026-09-14"` → `"14 Sep 2026"`, the way the trigger writes a date
 * (`labels.date` with `labels.monthsShort`: pass them for another
 * language or order); `""` for anything that is not an ISO date.
 */
export function formatDate(value?: string, labels?: Partial<Pick<DatePickerLabels, "date" | "monthsShort">>): string {
  const m = value ? ISO_RE.exec(value) : null;
  if (!m) return "";
  const names = labels?.monthsShort ?? DATE_PICKER_LABELS.monthsShort;
  return fillLabel(labels?.date ?? DATE_PICKER_LABELS.date, {
    day: Number(m[3]),
    month: names[Number(m[2]) - 1] ?? "?",
    year: m[1],
  });
}

/** The day an empty calendar opens on: today, or the nearest day `min` / `max` allow. */
const openingDay = (props: Pick<DatePickerPanelProps, "today" | "min" | "max">): string => {
  const today = props.today ?? todayIso();
  if (props.max && today > props.max) return props.max;
  return props.min && today < props.min ? props.min : today;
};

const todayIso = () => {
  const t = new Date();
  return iso(t.getFullYear(), t.getMonth(), t.getDate());
};

const WEEK_RE = /^(\d{4})-W(0[1-9]|[1-4]\d|5[0-3])$/;
const DAY_MS = 86400000;
const utcKey = (at: Date) => iso(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate());

/**
 * The ISO 8601 week a date falls in: `"2026-12-02"` → `"2026-W49"`. The
 * year is the week-numbering year — the one the week's Thursday is in —
 * so `"2027-01-01"` is `"2026-W53"` and `"2024-12-30"` is `"2025-W01"`.
 * Anything that is not an ISO date gives `""`.
 */
export function isoWeek(date?: string): string {
  const m = date ? ISO_RE.exec(date) : null;
  if (!m) return "";
  const at = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  at.setUTCDate(at.getUTCDate() - ((at.getUTCDay() + 6) % 7) + 3); // this week's Thursday
  const year = at.getUTCFullYear();
  const week = Math.floor((at.getTime() - Date.UTC(year, 0, 1)) / (7 * DAY_MS)) + 1;
  return `${pad(year, 4)}-W${pad(week)}`;
}

/**
 * The Monday and Sunday of an ISO week, as ISO dates: `"2026-W53"` →
 * `{ start: "2026-12-28", end: "2027-01-03" }` — what a handler turns a
 * posted week into. `undefined` for anything that is not a week of that
 * year (`"2025-W53"`: 2025 has 52).
 */
export function weekDates(week?: string): { start: string; end: string } | undefined {
  const m = week ? WEEK_RE.exec(week) : null;
  if (!m) return undefined;
  const jan4 = Date.UTC(Number(m[1]), 0, 4); // always in week 1
  const monday = jan4 - ((new Date(jan4).getUTCDay() + 6) % 7) * DAY_MS + (Number(m[2]) - 1) * 7 * DAY_MS;
  const start = utcKey(new Date(monday));
  return isoWeek(start) === week ? { start, end: utcKey(new Date(monday + 6 * DAY_MS)) } : undefined;
}

/** `"2026-W49"` → `"Week 49, 2026"` (`template` takes `{week}` and `{year}`); `""` for anything else. */
export function formatWeek(value?: string, template: string = DATE_PICKER_LABELS.week): string {
  const m = value ? WEEK_RE.exec(value) : null;
  return m ? fillLabel(template, { week: Number(m[2]), year: m[1] }) : "";
}

/** Week mode takes a week, or any date in it; anything else is no value. */
const weekValue = (value?: string) => (value && weekDates(value) ? value : isoWeek(value));
/** Week mode is the client's: a server-mode picker's links pick days. */
const inWeekMode = (props: DatePickerProps) => Boolean(props.week) && !props.buildDayHref && !props.buildMonthHref;
/** Client mode: no links, so datepicker.js draws the months and takes the picks. */
const inClientMode = (props: DatePickerProps) => !props.buildDayHref && !props.buildMonthHref;

/** The date can be typed: client mode, days (weeks and server-mode links are picked). */
const isTyped = (props: DatePickerProps) => inClientMode(props) && !inWeekMode(props);

type DatePart = "day" | "month" | "year";
const PART_OF: Record<string, DatePart> = { dd: "day", mm: "month", yyyy: "year" };
const FORMAT_RE = /^(dd|mm|yyyy)([-/. ])(dd|mm|yyyy)\2(dd|mm|yyyy)$/;

/** A format as its parts and its separator. Anything else throws, as an unknown icon name does: a wrong date order nobody notices is worse. */
function readFormat(format: string): { order: DatePart[]; separator: string } {
  const m = FORMAT_RE.exec(format);
  const order = m ? [m[1], m[3], m[4]].map((token) => PART_OF[token]) : [];
  if (new Set(order).size !== 3) {
    throw new Error(`DatePicker: "${format}" is no date format; use one of DatePickerFormat, such as "dd/mm/yyyy"`);
  }
  return { order, separator: m![2] };
}

/** Weekdays a row starts with: Monday (0 = Monday … 6 = Sunday) or Sunday. */
const sundayFirst = (props: DatePickerProps) => props.weekStart === "sunday" && !inWeekMode(props);
/** The column a day of the week sits in: getDay() → 0–6 from the row's start. */
const column = (day: number, sunday: boolean) => (sunday ? day : (day + 6) % 7);

/**
 * The days a client-mode picker cannot take inside its bounds, as a list:
 * `disabledDates` as given, or its predicate run over the window the
 * browser may show (see `DatePickerProps.disabledDates`).
 */
function disabledList(props: DatePickerProps, year: number, month: number): string[] {
  const given = props.disabledDates;
  if (!given) return [];
  if (Array.isArray(given)) return given.filter((d) => ISO_RE.test(d));
  const span = 4 * 366;
  const from = props.min && ISO_RE.test(props.min)
    ? Date.parse(`${props.min}T00:00:00Z`)
    : Date.UTC(year - 1, month, 1);
  const until = props.max && ISO_RE.test(props.max)
    ? Date.parse(`${props.max}T00:00:00Z`)
    : Date.UTC(year + 2, month + 1, 0);
  const out: string[] = [];
  for (let t = from, n = 0; t <= until && n < span; t += DAY_MS, n++) {
    const key = utcKey(new Date(t));
    if (given(key)) out.push(key);
  }
  return out;
}

/** Is this day off for a reason other than the bounds (a disabled date or weekday)? */
function offDay(props: DatePickerProps, key: string, list?: Set<string>): boolean {
  if (inWeekMode(props)) return false;
  const day = new Date(`${key}T00:00:00Z`).getUTCDay();
  if (props.disabledWeekdays?.includes(day)) return true;
  const given = props.disabledDates;
  if (!given) return false;
  if (typeof given === "function") return given(key);
  return (list ?? new Set(given)).has(key);
}

export type DatePickerPanelProps = DatePickerProps;

/**
 * The calendar panel alone — what a route returns for a swap of
 * `#<id>-panel`, and what datepicker.js re-renders client-side. In client
 * mode it ends with one empty day cell in a `<template data-datepicker-day>`
 * (and, in week mode, one empty week row in a
 * `<template data-datepicker-week>`): datepicker.js clones them for every
 * month it draws, so a cell is drawn in one place.
 */
export function DatePickerPanel(props: DatePickerPanelProps): Html {
  const today = props.today ?? todayIso();
  const weekMode = inWeekMode(props);
  const client = inClientMode(props);
  const L = resolveLabels(DATE_PICKER_LABELS, props.labels);
  const picked = weekMode ? weekValue(props.value) : "";
  const minWeek = weekMode ? weekValue(props.min) : "";
  const maxWeek = weekMode ? weekValue(props.max) : "";
  // A week is shown in the month its Thursday is in — the day its year goes by.
  const monday = weekDates(picked)?.start;
  const anchor = weekMode
    ? (monday ? utcKey(new Date(Date.parse(`${monday}T00:00:00Z`) + 3 * DAY_MS)) : today)
    : props.value || openingDay(props);
  const year = props.year ?? Number(anchor.slice(0, 4));
  const month = props.month ?? Number(anchor.slice(5, 7)) - 1;

  const sunday = sundayFirst(props);
  const len = new Date(year, month + 1, 0).getDate();
  const lead = column(new Date(year, month, 1).getDay(), sunday);
  const prevLen = new Date(year, month, 0).getDate();
  const cells = Math.ceil((lead + len) / 7) * 7;
  const offList = Array.isArray(props.disabledDates) ? new Set(props.disabledDates) : undefined;
  const bounded = (key: string) => Boolean((props.min && key < props.min) || (props.max && key > props.max));
  const offKey = (key: string) =>
    weekMode
      ? Boolean((minWeek && isoWeek(key) < minWeek) || (maxWeek && isoWeek(key) > maxWeek))
      : bounded(key) || offDay(props, key, offList);
  // One day is the tab stop (the arrow keys move it): the pick, else today,
  // else the month's first day that can be taken.
  const inMonth = (key?: string) => !!key && key.slice(0, 7) === iso(year, month, 1).slice(0, 7) && !offKey(key);
  const firstOpen = Array.from({ length: len }, (_, i) => iso(year, month, i + 1)).find((k) => !offKey(k));
  const pickDay = weekMode ? weekDates(picked)?.start : props.value;
  const stop = [pickDay, today, firstOpen].find(inMonth) ?? firstOpen;

  const days: Html[] = [];
  const rowWeeks: string[] = [];
  // Client mode draws one cell more: the empty one datepicker.js clones (`blankDay`).
  for (let i = 0; i < cells + (client ? 1 : 0); i++) {
    const blank = i === cells;
    const offset = i - lead + 1;
    let y = year, m = month, d = offset;
    if (offset < 1) {
      m = month - 1;
      d = prevLen + offset;
      if (m < 0) {
        m = 11;
        y--;
      }
    } else if (offset > len) {
      m = month + 1;
      d = offset - len;
      if (m > 11) {
        m = 0;
        y++;
      }
    }
    const key = blank ? "" : iso(y, m, d);
    const outside = !blank && (offset < 1 || offset > len);
    // Week mode: the row is the pick — Monday and Sunday are its ends, the days between its middle.
    const wk = weekMode && !blank ? isoWeek(key) : "";
    if (weekMode && !blank && i % 7 === 0) rowWeeks.push(wk);
    const inPick = weekMode && !blank && wk === picked;
    const disabled = !blank && offKey(key);
    const tabindex = blank ? undefined : key === stop ? "0" : "-1";
    const isStart = !blank && (weekMode ? inPick && i % 7 === 0 : key === props.value);
    const isEnd = !blank && (weekMode ? inPick && i % 7 === 6 : key === props.valueEnd);
    const between = !blank &&
      (weekMode
        ? inPick && !isStart && !isEnd
        : !!props.value && !!props.valueEnd && key > props.value && key < props.valueEnd);
    const cls = cx(
      "datepicker__day",
      outside && "datepicker__day--outside",
      key === today && "datepicker__day--today",
      between && "datepicker__day--in-range",
      isStart && "datepicker__day--start",
      isEnd && "datepicker__day--end",
    );
    const selected = weekMode ? inPick : isStart || isEnd;
    const cell = (day: Html) =>
      html`
        <div class="datepicker__cell" role="gridcell" ${renderAttrs({
          "aria-selected": blank ? undefined : selected ? "true" : "false",
        })}>${day}</div>
      `;
    const dayName = fillLabel(L.day, { day: d, month: L.months[m] ?? "", year: y });
    const label = blank
      ? undefined
      : weekMode
      ? fillLabel(L.weekDay, { day: dayName, week: formatWeek(wk, L.week) })
      : dayName;

    days.push(cell(
      props.buildDayHref && !disabled && !props.readonly
        // A link may not carry aria-pressed: the picked day is aria-current
        // (over "date" for today — the selection is the state that matters).
        ? html`
          <a
            class="${cls}"
            href="${props.buildDayHref(key)}"
            data-day="${key}"
            data-action="${props.buildDayHref(
              key,
            )}"
            data-target="#${props.id}"
            data-swap="outer"
            data-push${renderAttrs({
              "aria-label": label,
              "aria-current": selected ? "true" : key === today ? "date" : undefined,
              tabindex,
            })}
          >${d}</a>
        `
        : html`
          <button type="button" class="${cls}" data-day="${key}" ${renderAttrs({
            "aria-label": label,
            "aria-current": key === today ? "date" : undefined,
            "aria-pressed": selected ? "true" : undefined,
            disabled: disabled ? "" : undefined,
            tabindex,
          })}>${blank ? "" : d}</button>
        `,
    ));
  }
  const blankDay = client ? days.pop() : undefined;

  // Week mode: a row per week, its number first; a press anywhere in the row takes the week.
  // (One row more than the month has: the empty one datepicker.js clones, `blankWeek`.)
  const weekClass = (wk: string) =>
    cx(
      "datepicker__week",
      wk !== "" && wk === picked && "datepicker__week--selected",
      wk !== "" && Boolean((minWeek && wk < minWeek) || (maxWeek && wk > maxWeek)) && "datepicker__week--disabled",
    );
  const weekRows = weekMode
    ? [...rowWeeks, ""].map((wk, r) =>
      html`
        <div class="${weekClass(wk)}"
          role="row"
          data-week="${wk}"><span class="datepicker__weeknumber" aria-hidden="true">${wk
            ? String(Number(wk.slice(6)))
            : ""}</span>${days.slice(r * 7, r * 7 + 7)}</div>
      `
    )
    : [];
  const blankWeek = weekRows.pop();
  const body = weekMode ? weekRows : Array.from(
    { length: cells / 7 },
    (_, r) => html`<div class="datepicker__row" role="row">${days.slice(r * 7, r * 7 + 7)}</div>`,
  );
  // The cells datepicker.js clones when it draws a month: drawn here, once.
  const templates = client
    ? html`<template data-datepicker-day>${blankDay}</template>${
      weekMode ? html`<template data-datepicker-week>${blankWeek}</template>` : ""
    }`
    : "";
  const weekHead = weekMode ? html`<span class="datepicker__weekday" aria-hidden="true">${L.weekColumn}</span>` : "";

  const prev = month === 0 ? [year - 1, 11] : [year, month - 1];
  const next = month === 11 ? [year + 1, 0] : [year, month + 1];

  const prevYear = [year - 1, month];
  const nextYear = [year + 1, month];

  // `data-nav` names the step so datepicker.js can retarget every button
  // after a client-side month change; the server links carry it inertly.
  // A month with nothing between `min` and `max` keeps its button in the
  // tab order (aria-disabled), so the press that reached the end does not
  // drop focus.
  const nav = (ym: number[], step: string, label: string, icon: Html) => {
    const last = iso(ym[0], ym[1], new Date(ym[0], ym[1] + 1, 0).getDate());
    const first = iso(ym[0], ym[1], 1);
    const lo = weekMode ? minWeek : props.min;
    const hi = weekMode ? maxWeek : props.max;
    const off = step.startsWith("prev")
      ? Boolean(lo && (weekMode ? isoWeek(last) : last) < lo)
      : Boolean(hi && (weekMode ? isoWeek(first) : first) > hi);
    const href = off ? undefined : props.buildMonthHref?.(ym[0], ym[1]);
    return href
      ? html`
        <a
          class="datepicker__nav"
          href="${href}"
          aria-label="${label}"
          data-nav="${step}"
          data-action="${href}"
          data-target="#${props.id}"
          data-swap="outer"
        >${icon}</a>
      `
      : html`
        <button
          type="button"
          class="datepicker__nav"
          aria-label="${label}"
          data-nav="${step}"
          data-month="${ym[0]}-${ym[1]}" ${renderAttrs({ "aria-disabled": off ? "true" : undefined })}
        >
          ${icon}
        </button>
      `;
  };

  return html`
    <div
      class="datepicker__header"
    >
      <span class="datepicker__nav-group">${nav(
        prevYear,
        "prev-year",
        L.previousYear,
        Icon("chevronsLeft", { size: 14 }),
      )}${nav(
        prev,
        "prev",
        L.previousMonth,
        Icon("chevronLeft", { size: 14 }),
      )}</span><span class="datepicker__month" id="${props.id}-heading" aria-live="polite"
      >${fillLabel(L.heading, { month: L.months[month] ?? "", year })}</span><span class="datepicker__nav-group">${nav(
        next,
        "next",
        L.nextMonth,
        Icon("chevronRight", { size: 14 }),
      )}${nav(
        nextYear,
        "next-year",
        L.nextYear,
        Icon("chevronsRight", { size: 14 }),
      )}</span>
    </div><div
      class="datepicker__grid" role="grid" aria-labelledby="${props.id}-heading"
    >
      <div class="datepicker__weekdays" role="row">${weekHead}${(sunday
        ? [L.weekdays[6], ...L.weekdays.slice(0, 6)]
        : L.weekdays.slice(0, 7)).map((w) =>
          html`
            <span class="datepicker__weekday" role="columnheader">${w}</span>
          `
        )}</div>
      <div class="datepicker__days" role="rowgroup">${body}</div>${templates}
    </div>${props.presets?.length
      ? html`
        <div
          class="datepicker__footer">${props.presets.map((p) =>
            html`
              <a
                class="datepicker__preset"
                href="${p.href}"
                data-action="${p.href}"
                data-target="#${props
                  .id}"
                data-swap="outer"
                data-push
              >${p.label}</a>
            `
          )}<button type="submit" class="btn btn--primary btn--sm datepicker__apply">${L.apply}</button></div>
      `
      : ""}
  `;
}

/**
 * A date, a range of dates or (`week`) an ISO week. Client mode (no
 * `buildDayHref` / `buildMonthHref`) is a field to type in, day, month and
 * year in the order of `format`, with a calendar button at its end
 * (`calendar: false` leaves it out); datepicker.js runs both over a native
 * date field, which is what a page without the script shows and posts.
 * Weeks and server mode are picked: a trigger and the calendar panel;
 * server mode's month and day links are swaps that re-render the picker.
 * What posts is ISO either way. Every word it prints is in `labels`, month
 * and weekday names included, and what the script writes or reports later
 * travels on the root as `data-label-*`. In client mode `datepicker:change`
 * (`detail: { value, valueEnd }`) fires on the root for every change a
 * person makes.
 */
export function DatePicker(props: DatePickerProps): Html {
  const serverMode = !inClientMode(props);
  const week = inWeekMode(props);
  const typed = isTyped(props);
  const L = resolveLabels(DATE_PICKER_LABELS, props.labels);
  const range = Boolean(props.range) && !week;
  const start = week ? weekValue(props.value) || undefined : props.value;
  const min = week ? weekValue(props.min) || undefined : props.min;
  const max = week ? weekValue(props.max) || undefined : props.max;
  // Word order travels only where it differs from datepicker.js's own.
  const changed = (key: "date" | "day" | "heading" | "weekDay") =>
    L[key] === DATE_PICKER_LABELS[key] ? undefined : L[key];
  // Server mode works without JS (its links are plain GETs), so its value
  // travels in a hidden input. Client mode needs its script, so its value
  // input is a native date field — what a no-JS page shows and posts —
  // that datepicker.js turns hidden on enhance. Week mode's is a native
  // week field; Firefox and desktop Safari have none and show a text box,
  // which the pattern and placeholder cover.
  const triggerId = `${props.id}-trigger`;
  const required = !serverMode && props.required;
  // The name of its own (`ariaLabel`) is an element, so what is shown can follow it.
  const ownName = `${props.id}-name`;
  const labelledBy = props.ariaLabel ? ownName : props.labelledBy;
  const valueInput = (name: string, value: string | undefined, marker: string, label: string, first = false) =>
    serverMode
      ? html`
        <input type="hidden" ${renderAttrs({ name, value: value ?? "", [marker]: "" })}>
      `
      : html`
        <input ${renderAttrs({
          type: week ? "week" : "date",
          id: first ? `${props.id}-value` : `${props.id}-value-end`,
          class: "input datepicker__native",
          name,
          value: value ?? "",
          min,
          max,
          autocomplete: typed && !range ? props.autocomplete : undefined,
          pattern: week ? "\\d{4}-W(0[1-9]|[1-4]\\d|5[0-3])" : undefined,
          placeholder: week ? L.weekFormat : undefined,
          disabled: props.disabled ? "" : undefined,
          readonly: props.readonly ? "" : undefined,
          required: required ? "" : undefined,
          "aria-label": label,
          // The field's own label first, then (a range) which end this is.
          "aria-labelledby": labelledBy
            ? (range ? `${labelledBy} ${first ? `${props.id}-value` : `${props.id}-value-end`}` : labelledBy)
            : undefined,
          "aria-invalid": props.invalid ? "true" : undefined,
          "aria-describedby": props.describedBy,
          // Week mode: this field reports for the picker. datepicker.js
          // leaves it a week input so the browser still checks it, and the
          // validator shows its message on the trigger. (A typed date's
          // first part reports.)
          "data-validate-proxy": week && required ? `#${triggerId}` : undefined,
          "data-msg-required": week && required ? props.requiredMessage ?? L.weekRequired : undefined,
          "data-msg-min": week && required ? props.messages?.min : undefined,
          "data-msg-max": week && required ? props.messages?.max : undefined,
          [marker]: "",
        })}>
      `;

  const clearable = Boolean(props.clearable) && !serverMode && !props.readonly;
  const hasValue = Boolean(start || (range && props.valueEnd));
  // The month the panel opens on, for the window a disabled-date predicate is run over.
  const shownAt = start && !week ? start : openingDay(props);
  const offList = typed
    ? disabledList(props, props.year ?? Number(shownAt.slice(0, 4)), props.month ?? Number(shownAt.slice(5, 7)) - 1)
    : [];
  const offDays = week ? [] : (props.disabledWeekdays ?? []).filter((d) => d >= 0 && d <= 6);
  // What datepicker.js reports: this field's own wording, and the defaults behind it.
  const rules = {
    incomplete: L.incomplete,
    impossible: L.impossible,
    min: L.min,
    max: L.max,
    unavailable: offList.length || offDays.length ? L.unavailable : undefined,
    startMissing: range ? L.startMissing : undefined,
    endMissing: range ? L.endMissing : undefined,
    endBeforeStart: range ? L.endBeforeStart : undefined,
  };
  const msg = props.messages ?? {};
  const reports: Attrs = typed
    ? {
      "data-datepicker-typed": "",
      "data-datepicker-required": required ? "" : undefined,
      "data-msg-required": required ? props.requiredMessage : undefined,
      "data-msg-incomplete": msg.incomplete,
      "data-msg-impossible": msg.impossible,
      "data-msg-min": msg.min,
      "data-msg-max": msg.max,
      "data-msg-unavailable": msg.unavailable,
      "data-msg-start-missing": msg.startMissing,
      "data-msg-end-missing": msg.endMissing,
      "data-msg-end-before-start": msg.endBeforeStart,
      ...labelAttrs({ ...rules, required: required ? L.required : undefined }),
    }
    : {};
  const rootAttrs: Attrs = mergeAttrs(props.attrs, {
    id: props.id,
    "data-datepicker": "",
    // Client-mode state, read by datepicker.js when it re-renders.
    "data-datepicker-range": range ? "" : undefined,
    "data-datepicker-min": min,
    "data-datepicker-max": max,
    "data-datepicker-today": props.today,
    "data-datepicker-server": serverMode ? "" : undefined,
    "data-validate-group": typed || required ? "" : undefined,
    "data-datepicker-week": week ? "" : undefined,
    "data-datepicker-readonly": props.readonly ? "" : undefined,
    "data-datepicker-week-start": sundayFirst(props) ? "sunday" : undefined,
    "data-datepicker-disabled": offList.length ? offList.join(" ") : undefined,
    "data-datepicker-disabled-days": offDays.length ? offDays.join(" ") : undefined,
    // The names were set: datepicker.js keeps them whatever the page's language.
    "data-datepicker-fixed-names": !serverMode && namesSet(L) ? "" : undefined,
    // The text datepicker.js writes: a week on the trigger, a month it
    // draws, a message. Server mode writes none: its links re-render.
    "data-label-week": week ? L.week : undefined,
    ...(serverMode ? {} : labelAttrs({
      placeholder: week ? L.weekPlaceholder : undefined,
      months: L.months.join("|"),
      monthsShort: L.monthsShort.join("|"),
      date: changed("date"),
      day: changed("day"),
      heading: changed("heading"),
      weekDay: week ? changed("weekDay") : undefined,
    })),
    ...reports,
  });
  const clearButton = clearable
    ? ClearButton({
      label: L.clear,
      class: "datepicker__clear",
      hook: "data-datepicker-clear",
      filled: Boolean(hasValue),
      disabled: props.disabled,
    })
    : "";
  const withPanel = !typed || props.calendar !== false;

  return html`
    <div${classAttrs(
      "datepicker",
      rootAttrs,
      props.align === "end" && "datepicker--end",
      props.inline && "datepicker--inline",
      props.open && withPanel && "is-open",
      !serverMode && "datepicker--client",
      week && "datepicker--week",
      props.size === "sm" && "datepicker--sm",
      props.size === "lg" && "datepicker--lg",
      clearable && "datepicker--clearable",
      props.readonly && "datepicker--readonly",
    )}>${props.ariaLabel ? html`<span class="sr-only" id="${ownName}">${props.ariaLabel}</span>` : ""}${typed
      ? typedField(props, L, labelledBy, clearButton)
      : html`${triggerButton(props, L, labelledBy)}${clearButton}`}${valueInput(
        props.name,
        start,
        "data-datepicker-start",
        week ? L.weekField : range ? L.start : L.field,
        true,
      )}${range ? valueInput(`${props.name}_end`, props.valueEnd, "data-datepicker-end", L.end) : ""}${withPanel
      ? html`
        <div
          class="datepicker__panel"
          id="${props.id}-panel"
          role="${props.inline ? "group" : "dialog"}"
          aria-label="${L.panel}"
          ${props.open ? "" : html`
            hidden
          `}
        >
                ${DatePickerPanel(props)}
              </div>
      `
      : ""}
    </div>
  `;
}

/** The field of a picker that is only picked from (weeks, server mode): one button that says the value and opens the calendar. */
function triggerButton(props: DatePickerProps, L: DatePickerLabels, labelledBy?: string): Html {
  const week = inWeekMode(props);
  const start = week ? weekValue(props.value) : props.value;
  const hasValue = Boolean(start || (!week && props.range && props.valueEnd));
  const triggerId = `${props.id}-trigger`;
  const placeholder = week ? L.weekPlaceholder : L.placeholder;
  const triggerLabel = week
    ? formatWeek(start, L.week)
    : props.range
    ? `${formatDate(props.value, L) || L.start} – ${formatDate(props.valueEnd, L) || L.end}`
    : formatDate(props.value, L);
  // A button has no read-only state; a combobox (which a trigger that opens
  // a calendar is) does, and it takes no name from its text.
  const triggerNames = [labelledBy, labelledBy || props.readonly ? `${triggerId}-text` : undefined].filter(Boolean);
  return html`
    <button
      type="button"
      id="${triggerId}"
      class="${cx("datepicker__trigger", props.invalid && "datepicker__trigger--invalid")}"
      ${props.disabled
        ? html`
          disabled
        `
        : ""}
      aria-expanded="${props.open ? "true" : "false"}"
      aria-controls="${props
        .id}-panel"
      data-datepicker-trigger
      data-field-control${renderAttrs({
        "aria-haspopup": props.inline ? undefined : "dialog",
        "aria-label": triggerNames.length || triggerLabel ? undefined : placeholder,
        "aria-labelledby": triggerNames.join(" ") || undefined,
        "data-field-named": props.ariaLabel ? "" : undefined,
        role: props.readonly ? "combobox" : undefined,
        "aria-readonly": props.readonly ? "true" : undefined,
        "aria-invalid": props.invalid ? "true" : undefined,
        "aria-describedby": props.describedBy,
      })}
    >
      <span class="${cx("datepicker__text", !hasValue && "datepicker__text--placeholder")}" id="${triggerId}-text"
        data-datepicker-label>${triggerLabel || placeholder}</span><span class="datepicker__trigger-icon">${Icon(
          "calendar",
          { size: 15 },
        )}</span>
    </button>
  `;
}

/**
 * The field of a date that can be typed: day, month and year as three
 * number boxes in the order of `format` (a range: twice), then the × and
 * the calendar button. The first part (`<id>-<part>`) stands for the
 * field: it is what a label focuses and what reports.
 */
function typedField(
  props: DatePickerProps,
  L: DatePickerLabels,
  labelledBy: string | undefined,
  clear: Html | "",
): Html {
  const { order, separator } = readFormat(props.format ?? L.format);
  const range = Boolean(props.range);
  const names = { day: L.dayPart, month: L.monthPart, year: L.yearPart };
  const empty = { day: L.dayPlaceholder, month: L.monthPlaceholder, year: L.yearPlaceholder };
  const top = { day: "31", month: "12", year: "9999" };

  const group = (which: "start" | "end", value?: string) => {
    const m = value ? ISO_RE.exec(value) : null;
    const at = { day: m?.[3] ?? "", month: m?.[2] ?? "", year: m?.[1] ?? "" };
    const prefix = which === "end" ? `${props.id}-end` : props.id;
    const groupId = `${prefix}-group`;
    const parts = order.map((kind, i) => {
      const id = `${prefix}-${kind}`;
      const first = which === "start" && i === 0;
      // The field's label, which date of a range, then the part's own name.
      const before = [labelledBy, range ? groupId : undefined].filter(Boolean);
      return html`${
        i
          ? html`<span class="datepicker__sep" aria-hidden="true">${separator === " " ? "\u00a0" : separator}</span>`
          : ""
      }<input ${
        renderAttrs({
          id,
          class: "datepicker__part",
          type: "text",
          inputmode: "numeric",
          autocomplete: props.autocomplete === "bday" && !range ? `bday-${kind}` : "off",
          maxlength: kind === "year" ? "4" : "2",
          placeholder: empty[kind],
          value: at[kind],
          role: "spinbutton",
          "aria-label": names[kind],
          "aria-labelledby": before.length ? [...before, id].join(" ") : undefined,
          "aria-valuemin": "1",
          "aria-valuemax": top[kind],
          "aria-valuenow": at[kind] ? String(Number(at[kind])) : undefined,
          // A month is typed as a number and read out with its name.
          "aria-valuetext": kind === "month" && at.month
            ? `${Number(at.month)}, ${L.months[Number(at.month) - 1] ?? ""}`
            : undefined,
          "aria-required": first && props.required ? "true" : undefined,
          "aria-invalid": first && props.invalid ? "true" : undefined,
          "aria-describedby": first ? props.describedBy : undefined,
          "aria-readonly": props.readonly ? "true" : undefined,
          readonly: props.readonly ? "" : undefined,
          disabled: props.disabled ? "" : undefined,
          "data-datepicker-part": kind,
          "data-field-control": first ? "" : undefined,
          "data-field-named": first && props.ariaLabel ? "" : undefined,
          // One error slot has one owner: the first part carries the whole field's validity.
          "data-validate-skip": first ? undefined : "",
        })
      }>`;
    });
    return html`
      <span class="datepicker__parts" data-datepicker-group="${which}" ${renderAttrs(
        range ? { id: groupId, role: "group", "aria-label": L[which] } : {},
      )}>${parts}</span>
    `;
  };

  const glyph = Icon("calendar", { size: 15 });
  const toggle = props.calendar === false
    ? ""
    : props.readonly
    ? html`<span class="datepicker__trigger-icon" aria-hidden="true">${glyph}</span>`
    : html`<button ${
      renderAttrs({
        type: "button",
        id: `${props.id}-trigger`,
        class: "datepicker__toggle",
        "aria-label": L.toggle,
        "aria-haspopup": props.inline ? undefined : "dialog",
        "aria-expanded": props.open ? "true" : "false",
        "aria-controls": `${props.id}-panel`,
        "data-datepicker-trigger": "",
        disabled: props.disabled ? "" : undefined,
      })
    }>${glyph}</button>`;

  return html`<div${
    classAttrs(
      "datepicker__field",
      { role: "group", "aria-label": labelledBy ? undefined : L.field, "aria-labelledby": labelledBy },
      range && "datepicker__field--range",
      props.disabled && "datepicker__field--disabled",
      props.invalid && "datepicker__field--invalid",
    )
  }>${
    range
      ? html`<span class="datepicker__ends">${group("start", props.value)}<span class="datepicker__until"><span
      class="datepicker__dash" aria-hidden="true">–</span>${group("end", props.valueEnd)}</span></span>`
      : group("start", props.value)
  }${clear}${toggle}</div>`;
}
