import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon } from "../../shared/icons.ts";
import { fillLabel, labelAttrs, MONTH_NAMES, resolveLabels } from "../../shared/labels.ts";

import type { Tone } from "../../shared/vocabulary.ts";

/** What an event means, as its chip's colour: the kit's {@link Tone}. */
export type CalendarTone = Tone;

/** Which day begins the week. */
export type CalendarWeekStart = "sunday" | "monday";

export type CalendarEvent = {
  /** Yours: on each of its chips as `data-event-id` (a multi-day event has one chip a day). */
  id: string;
  /** ISO day (`2026-10-14`). */
  date: string;
  /** ISO day of a multi-day event's last day; it fills every day in between. */
  end?: string;
  /** The event's name, on its chip after `time`. */
  title: string;
  /** The chip links here. */
  href?: string;
  /** The chip's colour. @default "neutral" */
  tone?: CalendarTone;
  /** Shown before the title (`"09:30"`). */
  time?: string;
};

/** The words a `Calendar` prints of its own. */
export type CalendarLabels = {
  /** The chip beside today's number. @default "Today" */
  today: string;
  /** The button that unfolds a day's hidden events; `{n}` is how many. @default "+{n} more" */
  more: string;
  /** The same button once the day is unfolded. @default "Show less" */
  less: string;
  /** Below 768px, in place of the list of days, when the month has no events. @default "No events this month." */
  none: string;
  /** Accessible name of the previous-month link. @default "Previous month" */
  prev: string;
  /** Accessible name of the next-month link. @default "Next month" */
  next: string;
  /** The twelve month names, January first. @default "January" … "December" */
  months: readonly string[];
  /** The seven column headings, Monday first (`weekStart` reorders them). @default "Mon" … "Sun" */
  weekdays: readonly string[];
  /** The seven weekday names in full, Monday first: read in each day's accessible name. @default "Monday" … "Sunday" */
  weekdayNames: readonly string[];
  /** The heading: `{month}` is a name from `months`, `{year}` the year. @default "{month} {year}" */
  title: string;
  /** A day number in words, for a screen reader: `{weekday}` (from `weekdayNames`), `{day}`, `{month}` (from `months`), `{year}`. @default "{weekday} {day} {month} {year}" */
  day: string;
};

/** English defaults of {@link CalendarLabels}. */
export const CALENDAR_LABELS: CalendarLabels = {
  today: "Today",
  more: "+{n} more",
  less: "Show less",
  none: "No events this month.",
  prev: "Previous month",
  next: "Next month",
  months: MONTH_NAMES,
  weekdays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  weekdayNames: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
  title: "{month} {year}",
  day: "{weekday} {day} {month} {year}",
};

export type CalendarProps = {
  /** Required: the region a month swap replaces, and the base of every inner id. */
  id: string;
  /** The year of the month shown, as four digits. */
  year: number;
  /** 0-based, like `Date`. */
  month: number;
  /** The events, in any order; a day lists its own in the order given. */
  events: CalendarEvent[];
  /** ISO day that gets the today ring. Omit and no day is marked — the server knows the date, not this template. */
  today?: string;
  /** The day that starts each week row. @default "monday" */
  weekStart?: CalendarWeekStart;
  /** Prev/next month links — `(year, month) => url`; implement with `withQuery()` so other params survive. */
  buildHref?: (year: number, month: number) => string;
  /**
   * Make the month links rAPId swaps of this selector (`#<id>`, outer,
   * pushed to history) instead of full navigations.
   */
  target?: string;
  /** A day number becomes a link here (`(iso) => url`) — a day view, a "new event on" form. */
  buildDayHref?: (iso: string) => string;
  /** Chips shown per day before the rest fold into "+N more". @default 3 */
  maxEvents?: number;
  /** The month heading's level. @default 2 */
  headingLevel?: 2 | 3 | 4 | 5 | 6;
  /** Built-in text, any subset replaced (see {@link CalendarLabels}); `{n}` in `more` stands for the number. */
  labels?: Partial<CalendarLabels>;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/**
 * A month of events: a table of 7 columns with a weekday header, leading and
 * trailing days from the neighbouring months muted, today ringed
 * (`aria-current="date"`), events as tone-coloured chips stacked in their
 * day (multi-day events fill each day), the overflow folded into a
 * "+N more" button calendar.js folds out and back. Below 768px it becomes
 * a list of the days that have events. Month navigation is links the
 * server answers (a rAPId swap with `target`), so the whole thing works
 * without JS.
 */
export function Calendar(props: CalendarProps): Html {
  const { year, month } = props;
  const labels = resolveLabels(CALENDAR_LABELS, props.labels);
  const MONTHS = labels.months;
  const DAYS = labels.weekdays;
  const maxEvents = props.maxEvents ?? 3;
  const mondayFirst = (props.weekStart ?? "monday") === "monday";
  const dayNames = mondayFirst ? DAYS : [DAYS[6], ...DAYS.slice(0, 6)];

  const first = new Date(Date.UTC(year, month, 1));
  const lead = (first.getUTCDay() - (mondayFirst ? 1 : 0) + 7) % 7;
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const total = Math.ceil((lead + daysInMonth) / 7) * 7;

  // Events per ISO day, multi-day spans expanded.
  const byDay = new Map<string, CalendarEvent[]>();
  for (const event of props.events) {
    const start = new Date(`${event.date}T00:00:00Z`);
    const end = event.end ? new Date(`${event.end}T00:00:00Z`) : start;
    for (let t = start.getTime(); t <= end.getTime() && t - start.getTime() < 366 * 86400000; t += 86400000) {
      const key = new Date(t).toISOString().slice(0, 10);
      byDay.set(key, [...(byDay.get(key) ?? []), event]);
    }
  }

  const prev = month === 0 ? [year - 1, 11] : [year, month - 1];
  const next = month === 11 ? [year + 1, 0] : [year, month + 1];
  const navLink = (to: number[], label: string, icon: "chevronLeft" | "chevronRight") => {
    if (!props.buildHref) return "";
    const href = props.buildHref(to[0], to[1]);
    return html`
      <a class="btn btn--ghost btn--sm btn--icon calendar__nav" href="${href}" aria-label="${label}" ${renderAttrs({
        "data-action": props.target ? href : undefined,
        "data-target": props.target,
        "data-swap": props.target ? "outer" : undefined,
        "data-push": props.target ? "" : undefined,
      })}
      >${Icon(icon, { size: 16 })}</a>
    `;
  };

  const chip = (event: CalendarEvent, hidden: boolean) => {
    const tone = event.tone ?? "neutral";
    const body = html`
      ${event.time && html`
        <span class="calendar__time">${event.time}</span>
      `}<span
        class="calendar__event-title"
      >${event.title}</span>
    `;
    // A folded chip is a class, not `hidden`: the phone's agenda lists
    // every event, and the reset's `[hidden]` could not be overruled there.
    const cls = cx(
      "calendar__event",
      tone !== "neutral" && `calendar__event--${tone}`,
      hidden && "calendar__event--folded",
    );
    return event.href
      ? html`
        <a class="${cls}" href="${event.href}" data-event-id="${event.id}">${body}</a>
      `
      : html`
        <span class="${cls}" data-event-id="${event.id}">${body}</span>
      `;
  };

  let anyEvent = false; // in the month itself: the phone's list skips the neighbours' days
  const cells: Html[] = [];
  for (let i = 0; i < total; i++) {
    const offset = i - lead;
    const date = new Date(Date.UTC(year, month, offset + 1));
    const key = date.toISOString().slice(0, 10);
    const inMonth = offset >= 0 && offset < daysInMonth;
    const events = byDay.get(key) ?? [];
    if (inMonth && events.length) anyEvent = true;
    const isToday = props.today === key;
    const shown = events.slice(0, maxEvents);
    const rest = events.slice(maxEvents);
    const moreText = fillLabel(labels.more, { n: rest.length });
    const dayNo = date.getUTCDate();
    const weekday = (date.getUTCDay() + 6) % 7;
    const dayLabel = fillLabel(labels.day, {
      weekday: labels.weekdayNames[weekday] ?? "",
      day: dayNo,
      month: MONTHS[date.getUTCMonth()] ?? "",
      year: date.getUTCFullYear(),
    });
    const number = props.buildDayHref
      ? html`
        <a class="calendar__day-number" href="${props.buildDayHref(key)}" aria-label="${dayLabel}">${dayNo}</a>
      `
      : html`
        <span
          class="calendar__day-number"><span aria-hidden="true">${dayNo}</span><span class="sr-only">${dayLabel}</span></span>
      `;
    cells.push(html`
      <div class="${cx(
        "calendar__day",
        !inMonth && "calendar__day--outside",
        isToday && "calendar__day--today",
        events.length === 0 && "calendar__day--empty",
      )}" role="cell" data-date="${key}" ${renderAttrs({ "aria-current": isToday ? "date" : undefined })}>
        <div
          class="calendar__day-head"><span class="calendar__day-weekday" aria-hidden="true">${DAYS[weekday] ??
            ""}</span>${number}${isToday &&
            html`
              <span class="calendar__today-label">${labels.today}</span>
            `}</div>
        <div class="calendar__events">${shown.map((e) => chip(e, false))}${rest.map((e) => chip(e, true))}${rest.length
          ? html`
            <button type="button" class="calendar__more" data-calendar-more aria-expanded="false" ${renderAttrs(
              labelAttrs({ more: moreText, less: labels.less }),
            )}>${moreText}</button>
          `
          : ""}</div>
      </div>
    `);
  }

  // Rows of seven: a table's cells must sit in role=row parents.
  const weeks: Html[] = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(html`
      <div class="calendar__week" role="row">${cells.slice(i, i + 7)}</div>
    `);
  }

  const titleId = `${props.id}-title`;
  const level = props.headingLevel ?? 2;
  return html`
    <div ${classAttrs(
      "calendar",
      mergeAttrs(props.attrs, { id: props.id }),
      !anyEvent && "calendar--none",
    )} data-calendar>
      <div class="calendar__header">
        <h${level} class="calendar__title" id="${titleId}">${fillLabel(labels.title, {
          month: MONTHS[month] ?? "",
          year,
        })}</h${level}>
        <div class="calendar__actions">${navLink(prev, labels.prev, "chevronLeft")}${navLink(
          next,
          labels.next,
          "chevronRight",
        )}</div>
      </div>
      <div class="calendar__grid" role="table" aria-labelledby="${titleId}">
        <div class="calendar__weekdays" role="row">${dayNames.map((d) =>
          html`
            <div class="calendar__weekday" role="columnheader">${d}</div>
          `
        )}</div>
        <div class="calendar__days" role="rowgroup">${weeks}</div>
      </div>${anyEvent ? "" : html`<p class="calendar__none">${labels.none}</p>`}
    </div>
  `;
}
