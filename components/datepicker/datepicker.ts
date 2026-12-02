import { type Html, html } from "@tundralibs/rapid/ui";
import { renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon } from "../../shared/icons.ts";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
/** Monday-first, to match the rest of the library's week handling. */
const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

export type DatePickerProps = {
  /** Required: the panel is a swap target for month navigation. */
  id: string;
  name: string;
  /** ISO yyyy-mm-dd. */
  start?: string;
  end?: string;
  /** Month shown; defaults to the month of `start`. */
  year?: number;
  month?: number;
  today?: string;
  range?: boolean;
  min?: string;
  max?: string;
  /**
   * Server mode: month nav and day picks are GET links that rAPId swaps
   * (`outer`) into `#<id>` — the route answers with the re-rendered
   * `DatePicker`. Omit both and datepicker.js runs the calendar
   * client-side (month nav, picking, range selection) with no server.
   */
  buildMonthHref?: (year: number, month: number) => string;
  buildDayHref?: (iso: string) => string;
  presets?: { label: string; href: string }[];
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
  /** Text shown when `required` fails, instead of the browser's wording. */
  requiredMessage?: string;
  /** A required range with a start and no end. @default "Pick an end date." */
  incompleteMessage?: string;
  /** Paint the error state on the trigger (a server-side `RapidFormError` for this field). */
  invalid?: boolean;
  /** Id of the text that describes the control (a `FormField`'s help or error) → the trigger's `aria-describedby`. */
  describedBy?: string;
  /**
   * Client mode only: pick a whole ISO 8601 week instead of a day. The
   * calendar gains a week-number column, a day lights up its whole row,
   * and a pick takes the week. The value posts as `YYYY-Www` — the ISO
   * week-numbering year, which is not always the calendar year (29
   * December 2026 is in `2026-W53`, and so is 2 January 2027) — and the
   * trigger reads "Week 49, 2026". `start` is the picked week (`YYYY-Www`,
   * or any date in it), `min` / `max` are weeks too; `range` is ignored.
   * Without the script the control is a native `<input type="week">`,
   * with a `pattern` and placeholder for the browsers that show a text
   * box there. `weekDates()` turns the posted value into its Monday and
   * Sunday.
   */
  week?: boolean;
  /** Week mode's text, for translation. */
  labels?: Partial<DatePickerLabels>;
};

/** The text week mode renders (`DatePicker({ week: true })`). */
export type DatePickerLabels = {
  /** A picked week, on the trigger and in each day's accessible name: `{week}` and `{year}` are replaced. */
  week: string;
  /** The trigger's text while no week is picked. */
  weekPlaceholder: string;
  /** The heading of the week-number column. */
  weekColumn: string;
  /** Accessible name of the field a page without the script shows. */
  weekField: string;
  /** The hint inside that field — a text box where the browser has no week input. */
  weekFormat: string;
};

const LABELS: DatePickerLabels = {
  week: "Week {week}, {year}",
  weekPlaceholder: "Pick a week",
  weekColumn: "Wk",
  weekField: "Week",
  weekFormat: "YYYY-Www",
};

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function formatDate(value?: string): string {
  const m = value ? ISO_RE.exec(value) : null;
  if (!m) return "";
  return `${Number(m[3])} ${SHORT[Number(m[2]) - 1] ?? "?"} ${m[1]}`;
}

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
export function formatWeek(value?: string, template: string = LABELS.week): string {
  const m = value ? WEEK_RE.exec(value) : null;
  return m ? template.replace("{week}", String(Number(m[2]))).replace("{year}", m[1]) : "";
}

/** Week mode takes a week, or any date in it; anything else is no value. */
const weekValue = (value?: string) => (value && weekDates(value) ? value : isoWeek(value));
/** Week mode is the client's: a server-mode picker's links pick days. */
const inWeekMode = (props: DatePickerProps) => Boolean(props.week) && !props.buildDayHref && !props.buildMonthHref;

export type DatePickerPanelProps = DatePickerProps;

/**
 * The calendar panel alone — what a route returns for a swap of
 * `#<id>-panel`, and what datepicker.js re-renders client-side.
 */
export function DatePickerPanel(props: DatePickerPanelProps): Html {
  const today = props.today ?? todayIso();
  const weekMode = inWeekMode(props);
  const L = { ...LABELS, ...props.labels };
  const picked = weekMode ? weekValue(props.start) : "";
  const minWeek = weekMode ? weekValue(props.min) : "";
  const maxWeek = weekMode ? weekValue(props.max) : "";
  // A week is shown in the month its Thursday is in — the day its year goes by.
  const monday = weekDates(picked)?.start;
  const anchor = weekMode
    ? (monday ? utcKey(new Date(Date.parse(`${monday}T00:00:00Z`) + 3 * DAY_MS)) : today)
    : props.start ?? today;
  const year = props.year ?? Number(anchor.slice(0, 4));
  const month = props.month ?? Number(anchor.slice(5, 7)) - 1;

  const len = new Date(year, month + 1, 0).getDate();
  const lead = (new Date(year, month, 1).getDay() + 6) % 7;
  const prevLen = new Date(year, month, 0).getDate();
  const cells = Math.ceil((lead + len) / 7) * 7;

  const days: Html[] = [];
  const rowWeeks: string[] = [];
  for (let i = 0; i < cells; i++) {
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
    const key = iso(y, m, d);
    const outside = offset < 1 || offset > len;
    // Week mode: the row is the pick — Monday and Sunday are its ends, the days between its middle.
    const wk = weekMode ? isoWeek(key) : "";
    if (weekMode && i % 7 === 0) rowWeeks.push(wk);
    const inPick = weekMode && wk === picked;
    const disabled = weekMode
      ? Boolean((minWeek && wk < minWeek) || (maxWeek && wk > maxWeek))
      : Boolean((props.min && key < props.min) || (props.max && key > props.max));
    const isStart = weekMode ? inPick && i % 7 === 0 : key === props.start;
    const isEnd = weekMode ? inPick && i % 7 === 6 : key === props.end;
    const between = weekMode
      ? inPick && !isStart && !isEnd
      : !!props.start && !!props.end && key > props.start && key < props.end;
    const cls = cx(
      "datepicker__day",
      outside && "datepicker__day--outside",
      key === today && "datepicker__day--today",
      between && "datepicker__day--in-range",
      isStart && "datepicker__day--start",
      isEnd && "datepicker__day--end",
    );
    const selected = weekMode ? inPick : isStart || isEnd;
    const label = weekMode ? `${d} ${MONTHS[m]} ${y}, ${formatWeek(wk, L.week)}` : `${d} ${MONTHS[m]} ${y}`;

    days.push(
      props.buildDayHref && !disabled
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
            })}
          >${d}</a>
        `
        : html`
          <button type="button" class="${cls}" data-day="${key}" ${renderAttrs({
            "aria-label": label,
            "aria-current": key === today ? "date" : undefined,
            "aria-pressed": selected ? "true" : undefined,
            disabled: disabled ? "" : undefined,
          })}>${d}</button>
        `,
    );
  }

  // Week mode: a row per week, its number first; a press anywhere in the row takes the week.
  const body = weekMode
    ? rowWeeks.map((wk, r) =>
      html`
        <div class="${cx(
          "datepicker__week",
          wk === picked && "datepicker__week--selected",
          Boolean((minWeek && wk < minWeek) || (maxWeek && wk > maxWeek)) && "datepicker__week--disabled",
        )}"
          data-week="${wk}"><span class="datepicker__weeknumber" aria-hidden="true">${String(
            Number(wk.slice(6)),
          )}</span>${days.slice(r * 7, r * 7 + 7)}</div>
      `
    )
    : days;
  const weekHead = weekMode ? html`<span class="datepicker__weekday">${L.weekColumn}</span>` : "";

  const prev = month === 0 ? [year - 1, 11] : [year, month - 1];
  const next = month === 11 ? [year + 1, 0] : [year, month + 1];

  const prevYear = [year - 1, month];
  const nextYear = [year + 1, month];

  // `data-nav` names the step so datepicker.js can retarget every button
  // after a client-side month change; the server links carry it inertly.
  const nav = (ym: number[], step: string, label: string, icon: Html) => {
    const href = props.buildMonthHref?.(ym[0], ym[1]);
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
          data-month="${ym[0]}-${ym[1]}"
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
        "Previous year",
        Icon("chevronsLeft", { size: 14 }),
      )}${nav(
        prev,
        "prev",
        "Previous month",
        Icon("chevronLeft", { size: 14 }),
      )}</span><span class="datepicker__month" aria-live="polite"
      >${MONTHS[
        month
      ]} ${year}</span><span class="datepicker__nav-group">${nav(
        next,
        "next",
        "Next month",
        Icon("chevronRight", { size: 14 }),
      )}${nav(
        nextYear,
        "next-year",
        "Next year",
        Icon("chevronsRight", { size: 14 }),
      )}</span>
    </div><div
      class="datepicker__grid"
    >
      <div class="datepicker__weekdays" aria-hidden="true">${weekHead}${WEEKDAYS.map((w) =>
        html`
          <span class="datepicker__weekday">${w}</span>
        `
      )}</div>
      <div class="datepicker__days">${body}</div>
    </div>${props.presets?.length
      ? html`
        <div class="datepicker__footer">${props.presets.map((p) =>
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
        )}<button type="submit" class="datepicker__apply">Apply</button></div>
      `
      : ""}
  `;
}

export function DatePicker(props: DatePickerProps): Html {
  const serverMode = Boolean(props.buildDayHref || props.buildMonthHref);
  const week = inWeekMode(props);
  const L = { ...LABELS, ...props.labels };
  const range = Boolean(props.range) && !week;
  const start = week ? weekValue(props.start) || undefined : props.start;
  const min = week ? weekValue(props.min) || undefined : props.min;
  const max = week ? weekValue(props.max) || undefined : props.max;
  const placeholder = week ? L.weekPlaceholder : "Pick a date";
  const triggerLabel = week
    ? formatWeek(start, L.week)
    : range
    ? `${formatDate(props.start) || "Start date"} – ${formatDate(props.end) || "End date"}`
    : formatDate(props.start);
  // Server mode works without JS (its links are plain GETs), so its value
  // travels in a hidden input. Client mode needs its script to pick
  // anything, so its value input is a native date field — what a no-JS
  // page shows and posts — that datepicker.js turns hidden on enhance.
  // Week mode's is a native week field; Firefox and desktop Safari have
  // none and show a text box, which the pattern and placeholder cover.
  const triggerId = `${props.id}-trigger`;
  const required = !serverMode && props.required;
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
          required: required ? "" : undefined,
          "aria-label": label,
          // The one field that reports for the picker: datepicker.js leaves
          // it a date input so the browser still checks it, and the
          // validator shows its message on the trigger.
          "data-validate-proxy": required && reports ? `#${triggerId}` : undefined,
          "data-msg-required": required && reports ? props.requiredMessage : undefined,
          "data-msg-incomplete": required && reports && range ? props.incompleteMessage : undefined,
          [marker]: "",
        })}>
      `;

  return html`
    <div class="${cx(
      "datepicker",
      props.align === "end" && "datepicker--end",
      props.inline && "datepicker--inline",
      props.open && "datepicker--open",
      !serverMode && "datepicker--client",
      week && "datepicker--week",
    )}" id="${props.id}" data-datepicker${renderAttrs({
      // Client-mode state, read by datepicker.js when it re-renders.
      "data-datepicker-range": range ? "" : undefined,
      "data-datepicker-min": min,
      "data-datepicker-max": max,
      "data-datepicker-today": props.today,
      "data-datepicker-server": serverMode ? "" : undefined,
      "data-validate-group": required ? "" : undefined,
      // Week mode, and the text datepicker.js writes on the trigger there.
      "data-datepicker-week": week ? "" : undefined,
      "data-label-week": week ? L.week : undefined,
      "data-label-placeholder": week ? L.weekPlaceholder : undefined,
    })}>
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
        data-datepicker-trigger${renderAttrs({
          "aria-label": triggerLabel ? undefined : placeholder,
          "aria-invalid": props.invalid ? "true" : undefined,
          "aria-describedby": props.describedBy,
        })}
      >
        <span class="datepicker__trigger-icon">${Icon("calendar", {
          size: 15,
        })}</span><span data-datepicker-label>${triggerLabel ||
          placeholder}</span>
      </button>${valueInput(
        props.name,
        start,
        "data-datepicker-start",
        week ? L.weekField : range ? "Start date" : "Date",
        true,
      )}${range ? valueInput(`${props.name}_end`, props.end, "data-datepicker-end", "End date") : ""}<div
        class="datepicker__panel"
        id="${props.id}-panel"
        role="group"
        aria-label="Calendar"
        ${props.open ? "" : html`
          hidden
        `}
      >
        ${DatePickerPanel(props)}
      </div>
    </div>
  `;
}
