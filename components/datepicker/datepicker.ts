import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon } from "../../shared/icons.ts";
import { fillLabel, labelAttrs, MONTH_NAMES, MONTH_NAMES_SHORT, resolveLabels } from "../../shared/labels.ts";
import type { InputSize } from "../input/input.ts";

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
  /** The trigger's text while no date is picked. @default "Pick a date" */
  placeholder: string;
  /** A range: the trigger's text for a start that is not picked yet, and the name of the first no-script field. @default "Start date" */
  start: string;
  /** A range: the same for the end. @default "End date" */
  end: string;
  /** Accessible name of the field a page without the script shows. @default "Date" */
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
  /**
   * Reported (by datepicker.js) for a required range with a start and no
   * end, unless `messages.incomplete` words it for this field.
   * @default "Pick an end date."
   */
  incomplete: string;
  /** Twelve month names, January first: the panel's heading and each day's accessible name. @default `MONTH_NAMES` */
  months: string[];
  /** Twelve short names, January first: the date on the trigger. @default `MONTH_NAMES_SHORT` */
  monthsShort: string[];
  /** Seven column headings, Monday first (`weekStart: "sunday"` moves Sunday to the front). @default "M", "T", "W", "T", "F", "S", "S" */
  weekdays: string[];
  /** A date on the trigger; `{month}` is the short name. @default "{day} {month} {year}" */
  date: string;
  /** A day's accessible name; `{month}` is the full name. @default "{day} {month} {year}" */
  day: string;
  /** The panel's heading. @default "{month} {year}" */
  heading: string;
  /** A picked week, on the trigger and in each day's accessible name: `{week}` and `{year}` are replaced. @default "Week {week}, {year}" */
  week: string;
  /** A day's accessible name in week mode: `{day}` is the day's own name, `{week}` its week's. @default "{day}, {week}" */
  weekDay: string;
  /** Reported while a `required` picker is empty, unless `requiredMessage` words it. @default "Pick a date." */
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
  incomplete: "Pick an end date.",
  required: "Pick a date.",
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

/** Messages for a DatePicker's rules besides `required` (`requiredMessage`). */
export type DatePickerMessages = {
  /** A required range with a start and no end. @default `labels.incomplete` */
  incomplete?: string;
  /** A date before `min` (on a required field, which the browser checks). */
  min?: string;
  /** A date after `max`. */
  max?: string;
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
  /** Pick a start and an end date. */
  range?: boolean;
  /** The first day that can be picked, ISO yyyy-mm-dd (with `week`, a week). */
  min?: string;
  /** The last day that can be picked, ISO yyyy-mm-dd (with `week`, a week). */
  max?: string;
  /**
   * Server mode: month nav and day picks are GET links that rAPId swaps
   * (`outer`) into `#<id>` — the route answers with the re-rendered
   * `DatePicker`. Omit both and datepicker.js runs the calendar
   * client-side (month nav, picking, range selection) with no server.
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
  /** Which edge of the trigger the floating panel aligns to. */
  align?: "start" | "end";
  /** Render the panel in normal flow instead of floating below the trigger. */
  inline?: boolean;
  /** Disable the trigger (and the hidden inputs). */
  disabled?: boolean;
  /**
   * Client mode: a date must be picked (a range: both ends). The native
   * field carries `required`, so a page without the script enforces it;
   * enhanced, the field stays a (CSS-hidden) date input that reports
   * through the trigger — `Form({ validate: true })` shows the message in
   * the field's error slot, a plain form blocks the submit and shows it
   * the same way. Server mode ignores it (each pick is a round trip; the
   * route checks). The server must check it either way.
   */
  required?: boolean;
  /** This field's wording while nothing is picked. @default `labels.required` (`labels.weekRequired` with `week`) */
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
  /** Paint the error state on the trigger (a server-side `RapidFormError` for this field). */
  invalid?: boolean;
  /** Id of the text that describes the control (a `FormField`'s help or error) → the trigger's `aria-describedby` (and the no-script date fields'). */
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
   * keys step over these days. Not in week mode. The server must refuse
   * them too: a page without the script shows a native date field.
   */
  disabledDates?: string[] | ((iso: string) => boolean);
  /** Weekdays that cannot be picked, 0 = Sunday … 6 = Saturday (`[0, 6]`: no weekends). Not in week mode. */
  disabledWeekdays?: number[];
  /**
   * Client mode: a × at the end of the trigger empties the field (a range:
   * both ends) while it holds a value. @default false
   */
  clearable?: boolean;
  /** Trigger height and type size, matching `Input({ size })`. @default "md" */
  size?: InputSize;
  /** Accessible name when nothing visible names the picker (a toolbar filter); wins over `labelledBy`. The date shown follows it. */
  ariaLabel?: string;
  /**
   * Id of the visible label that names the picker (a FormField passes it):
   * the trigger's `aria-labelledby`, the date shown following it, and that
   * of the native field a page without the script shows.
   */
  labelledBy?: string;
  /** Built-in text, month and weekday names included, any subset replaced (see {@link DatePickerLabels}). */
  labels?: Partial<DatePickerLabels>;
  /** Extra attributes for the root; a caller's `class` is merged. */
  attrs?: Attrs;
};

const pad = (n: number) => String(n).padStart(2, "0");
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
  return `${String(year).padStart(4, "0")}-W${pad(week)}`;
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
 * A date, a range of dates or (`week`) an ISO week: a trigger and a
 * calendar panel. Client mode (no `buildDayHref` / `buildMonthHref`) is
 * run by datepicker.js over a native date field, which is what a page
 * without the script shows and posts; server mode's month and day links
 * are swaps that re-render the picker. Every word it prints is in
 * `labels` — month and weekday names included — and what the script
 * writes later travels on the root as `data-label-*`. In client mode
 * `datepicker:change` (`detail: { value, valueEnd }`) fires on the root for
 * every change a person makes.
 */
export function DatePicker(props: DatePickerProps): Html {
  const serverMode = Boolean(props.buildDayHref || props.buildMonthHref);
  const week = inWeekMode(props);
  const L = resolveLabels(DATE_PICKER_LABELS, props.labels);
  const range = Boolean(props.range) && !week;
  const start = week ? weekValue(props.value) || undefined : props.value;
  const min = week ? weekValue(props.min) || undefined : props.min;
  const max = week ? weekValue(props.max) || undefined : props.max;
  const placeholder = week ? L.weekPlaceholder : L.placeholder;
  const triggerLabel = week
    ? formatWeek(start, L.week)
    : range
    ? `${formatDate(props.value, L) || L.start} – ${formatDate(props.valueEnd, L) || L.end}`
    : formatDate(props.value, L);
  // Word order travels only where it differs from datepicker.js's own.
  const changed = (key: "date" | "day" | "heading" | "weekDay") =>
    L[key] === DATE_PICKER_LABELS[key] ? undefined : L[key];
  // Server mode works without JS (its links are plain GETs), so its value
  // travels in a hidden input. Client mode needs its script to pick
  // anything, so its value input is a native date field — what a no-JS
  // page shows and posts — that datepicker.js turns hidden on enhance.
  // Week mode's is a native week field; Firefox and desktop Safari have
  // none and show a text box, which the pattern and placeholder cover.
  const triggerId = `${props.id}-trigger`;
  const required = !serverMode && props.required;
  // The name of its own (`ariaLabel`) is an element, so what is shown can follow it.
  const ownName = `${props.id}-name`;
  const labelledBy = props.ariaLabel ? ownName : props.labelledBy;
  const valueInput = (name: string, value: string | undefined, marker: string, label: string, reports = false) =>
    serverMode
      ? html`
        <input type="hidden" ${renderAttrs({ name, value: value ?? "", [marker]: "" })}>
      `
      : html`
        <input ${renderAttrs({
          type: week ? "week" : "date",
          id: reports ? `${props.id}-value` : `${props.id}-value-end`,
          class: "input datepicker__native",
          name,
          value: value ?? "",
          min,
          max,
          pattern: week ? "\\d{4}-W(0[1-9]|[1-4]\\d|5[0-3])" : undefined,
          placeholder: week ? L.weekFormat : undefined,
          disabled: props.disabled ? "" : undefined,
          readonly: props.readonly ? "" : undefined,
          required: required ? "" : undefined,
          "aria-label": label,
          // The field's own label first, then (a range) which end this is.
          "aria-labelledby": labelledBy
            ? (range ? `${labelledBy} ${reports ? `${props.id}-value` : `${props.id}-value-end`}` : labelledBy)
            : undefined,
          "aria-invalid": props.invalid ? "true" : undefined,
          "aria-describedby": props.describedBy,
          // The one field that reports for the picker: datepicker.js leaves
          // it a date input so the browser still checks it, and the
          // validator shows its message on the trigger.
          "data-validate-proxy": required && reports ? `#${triggerId}` : undefined,
          "data-msg-required": required && reports
            ? props.requiredMessage ?? (week ? L.weekRequired : L.required)
            : undefined,
          "data-msg-incomplete": required && reports && range ? props.messages?.incomplete : undefined,
          "data-msg-min": required && reports ? props.messages?.min : undefined,
          "data-msg-max": required && reports ? props.messages?.max : undefined,
          [marker]: "",
        })}>
      `;

  const clearable = Boolean(props.clearable) && !serverMode && !props.readonly;
  const hasValue = Boolean(start || (range && props.valueEnd));
  // The month the panel opens on, for the window a disabled-date predicate is run over.
  const shownAt = start && !week ? start : openingDay(props);
  const offList = serverMode || week
    ? []
    : disabledList(props, props.year ?? Number(shownAt.slice(0, 4)), props.month ?? Number(shownAt.slice(5, 7)) - 1);
  const offDays = week ? [] : (props.disabledWeekdays ?? []).filter((d) => d >= 0 && d <= 6);
  const rootAttrs: Attrs = mergeAttrs(props.attrs, {
    id: props.id,
    "data-datepicker": "",
    // Client-mode state, read by datepicker.js when it re-renders.
    "data-datepicker-range": range ? "" : undefined,
    "data-datepicker-min": min,
    "data-datepicker-max": max,
    "data-datepicker-today": props.today,
    "data-datepicker-server": serverMode ? "" : undefined,
    "data-validate-group": required ? "" : undefined,
    "data-datepicker-week": week ? "" : undefined,
    "data-datepicker-readonly": props.readonly ? "" : undefined,
    "data-datepicker-week-start": sundayFirst(props) ? "sunday" : undefined,
    "data-datepicker-disabled": offList.length ? offList.join(" ") : undefined,
    "data-datepicker-disabled-days": offDays.length ? offDays.join(" ") : undefined,
    // The names were set: datepicker.js keeps them whatever the page's language.
    "data-datepicker-fixed-names": !serverMode && namesSet(L) ? "" : undefined,
    // The text datepicker.js writes — on the trigger, in a month it
    // draws, as a validity. Server mode writes none: its links re-render.
    "data-label-week": week ? L.week : undefined,
    ...(serverMode ? {} : labelAttrs({
      placeholder,
      start: range ? L.start : undefined,
      end: range ? L.end : undefined,
      incomplete: required && range ? L.incomplete : undefined,
      months: L.months.join("|"),
      monthsShort: L.monthsShort.join("|"),
      date: changed("date"),
      day: changed("day"),
      heading: changed("heading"),
      weekDay: week ? changed("weekDay") : undefined,
    })),
  });
  // A button has no read-only state; a combobox (which a trigger that opens
  // a calendar is) does, and it takes no name from its text.
  const triggerNames = [labelledBy, labelledBy || props.readonly ? `${triggerId}-text` : undefined].filter(Boolean);

  return html`
    <div${classAttrs(
      "datepicker",
      rootAttrs,
      props.align === "end" && "datepicker--end",
      props.inline && "datepicker--inline",
      props.open && "datepicker--open",
      !serverMode && "datepicker--client",
      week && "datepicker--week",
      props.size === "sm" && "datepicker--sm",
      props.size === "lg" && "datepicker--lg",
      clearable && "datepicker--clearable",
      props.readonly && "datepicker--readonly",
    )}>${props.ariaLabel ? html`<span class="sr-only" id="${ownName}">${props.ariaLabel}</span>` : ""}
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
        <span class="datepicker__trigger-icon">${Icon("calendar", {
          size: 15,
        })}</span><span id="${triggerId}-text" data-datepicker-label>${triggerLabel ||
          placeholder}</span>
      </button>${clearable
        ? html`
          <button type="button" class="datepicker__clear" aria-label="${L.clear}"
            data-datepicker-clear${renderAttrs({
              hidden: hasValue && !props.disabled ? undefined : "",
              disabled: props.disabled ? "" : undefined,
            })}>${Icon("x", { size: 14 })}</button>
        `
        : ""}${valueInput(
          props.name,
          start,
          "data-datepicker-start",
          week ? L.weekField : range ? L.start : L.field,
          true,
        )}${range ? valueInput(`${props.name}_end`, props.valueEnd, "data-datepicker-end", L.end) : ""}<div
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
    </div>
  `;
}
