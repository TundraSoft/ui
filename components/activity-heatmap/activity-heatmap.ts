import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { fillLabel, MONTH_NAMES, MONTH_NAMES_SHORT, resolveLabels } from "../../shared/labels.ts";

/** The text `ActivityHeatmap` prints of its own. */
export type ActivityHeatmapLabels = {
  /** A day's accessible name: `{count}` and `{date}` (from `date`). @default "{count} contributions on {date}" */
  day: string;
  /** A day with a count of one. @default "{count} contribution on {date}" */
  dayOne: string;
  /** A day with nothing on it. @default "No contributions on {date}" */
  dayNone: string;
  /** An hour's accessible name: `{count}`, `{weekday}` (from `weekdayNames`) and `{time}` (from `hours`). @default "{count} contributions on {weekday} at {time}" */
  hour: string;
  /** An hour with a count of one. @default "{count} contribution on {weekday} at {time}" */
  hourOne: string;
  /** An hour with nothing on it. @default "No contributions on {weekday} at {time}" */
  hourNone: string;
  /** A date in a day's name: `{day}`, `{month}` (from `months`), `{year}`. @default "{day} {month} {year}" */
  date: string;
  /** The line beside the title: `{count}` is the sum over the days or hours shown. @default "{count} contributions" */
  summary: string;
  /** The same when the sum is one. @default "{count} contribution" */
  summaryOne: string;
  /** The legend's low end. @default "Less" */
  less: string;
  /** The legend's high end. @default "More" */
  more: string;
  /** The twelve month names, January first, for the days' names. @default `MONTH_NAMES` */
  months: readonly string[];
  /** The twelve short month names over the columns. @default `MONTH_NAMES_SHORT` */
  monthsShort: readonly string[];
  /** The seven row captions, Monday first (`weekStart` reorders them; over days every other one shows). @default "Mon" … "Sun" */
  weekdays: readonly string[];
  /** The seven weekday names in full, Monday first, for the hours' names. @default "Monday" … "Sunday" */
  weekdayNames: readonly string[];
  /** The 24 hours of a day, midnight first ("12 am", "1 am", …): in the hours' names, and every sixth over the columns. @default "00:00" … "23:00" */
  hours: readonly string[];
};

/** English defaults of `ActivityHeatmapLabels`. */
export const ACTIVITY_HEATMAP_LABELS: ActivityHeatmapLabels = {
  day: "{count} contributions on {date}",
  dayOne: "{count} contribution on {date}",
  dayNone: "No contributions on {date}",
  hour: "{count} contributions on {weekday} at {time}",
  hourOne: "{count} contribution on {weekday} at {time}",
  hourNone: "No contributions on {weekday} at {time}",
  date: "{day} {month} {year}",
  summary: "{count} contributions",
  summaryOne: "{count} contribution",
  less: "Less",
  more: "More",
  months: MONTH_NAMES,
  monthsShort: MONTH_NAMES_SHORT,
  weekdays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  weekdayNames: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
  hours: Array.from({ length: 24 }, (_, hour) => `${String(hour).padStart(2, "0")}:00`),
};

/** One day's count. Days missing from the list count as zero. */
export type ActivityDay = {
  /** ISO date, `YYYY-MM-DD`. */
  date: string;
  /** How many things happened that day; a negative number counts as zero. */
  count: number;
};

/** The count of one hour of the week. Hours missing from the list count as zero. */
export type ActivityHour = {
  /** 1 is Monday and 7 is Sunday. 0 is Sunday too, so the number `Date#getDay()` gives works as it is. */
  weekday: number;
  /** 0 to 23. */
  hour: number;
  /** How many things happened in that hour; a negative number counts as zero. */
  count: number;
};

/** Which day begins each week: the top of a column of days, or the first row of hours. */
export type ActivityHeatmapWeekStart = "monday" | "sunday";

/** What `ActivityHeatmap` takes to draw weeks of days. */
export type ActivityHeatmapDays = {
  /** The counts, in any order. A date given twice adds up. */
  days: ActivityDay[];
  /**
   * The last day shown (ISO), at the bottom of the newest column. Never
   * read from the clock, so a page renders the same bytes every day.
   * @default the latest date in `days`
   */
  end?: string;
  /** How many week columns. @default 53 */
  weeks?: number;
  /** Not with `days`. */
  hours?: undefined;
};

/** What `ActivityHeatmap` takes to draw the hours of a week. */
export type ActivityHeatmapHours = {
  /**
   * The counts of a week's hours, in any order: seven rows of 24 cells. An
   * hour given twice adds up, and one outside the ranges of `ActivityHour`
   * is left out. The hours are drawn as given: move them into the reader's
   * time zone before you count them.
   */
  hours: ActivityHour[];
  /** Not with `hours`. */
  days?: undefined;
  /** Only with `days`. */
  end?: undefined;
  /** Only with `days`. */
  weeks?: undefined;
};

/** The counts: `days` or `hours`, one of the two. */
export type ActivityHeatmapCounts = ActivityHeatmapDays | ActivityHeatmapHours;

export type ActivityHeatmapProps = ActivityHeatmapCounts & {
  /** Required: the title is `<id>-title`, the detail line `<id>-detail`. */
  id: string;
  /**
   * The lowest count of each coloured level, ascending (up to four):
   * `[1, 4, 8, 13]` paints 1–3 the lightest and 13+ the darkest. Zero is
   * always the empty level. @default `1` and a quarter, half and three
   * quarters of the highest count shown
   */
  levels?: number[];
  /** The visible title above the grid ("Contributions"), which also names it. */
  title: string;
  /** The grid's accessible name, when the title is not enough. */
  ariaLabel?: string;
  /** Beside the title. @default `labels.summary` with the sum */
  summary?: string | Html;
  /** What the detail line says while no day or hour is hovered or focused. */
  idle?: string;
  /** The first day of each week: the top of a column of days, the first row of hours. @default "monday" */
  weekStart?: ActivityHeatmapWeekStart;
  /**
   * `false` keeps the squares still: a grid below the fold does not grow in
   * when it comes into view (`data-heatmap-still`). @default true
   */
  entrance?: boolean;
  /** Built-in text; see `ActivityHeatmapLabels`. */
  labels?: Partial<ActivityHeatmapLabels>;
  /** Extra attributes on the root; a `class` merges, and the component's own attributes win. */
  attrs?: Attrs;
};

const DAY = 86_400_000;

/** Days since the epoch of an ISO date (UTC, so no time zone moves it). */
const dayNumber = (iso: string): number => {
  const [y, m, d] = iso.split("-").map(Number);
  return Math.floor(Date.UTC(y, (m || 1) - 1, d || 1) / DAY);
};

const grouped = (n: number) => n.toLocaleString("en-US");

/** The default levels: 1, then a quarter, half and three quarters of the top count, strictly rising. */
function defaultLevels(max: number): number[] {
  if (max <= 0) return [];
  const out: number[] = [];
  for (const t of [1, Math.ceil(max / 4), Math.ceil(max / 2), Math.ceil((max * 3) / 4)]) {
    if (t > (out.at(-1) ?? 0)) out.push(t);
  }
  return out;
}

/** The sum of the counts, the level (0–4) of each, and the levels the legend shows. */
function scale(counts: number[], given?: number[]) {
  const sum = counts.reduce((total, count) => total + count, 0);
  const max = counts.reduce((top, count) => Math.max(top, count), 0);
  const levels = (given?.length ? [...given].sort((a, b) => a - b) : defaultLevels(max)).slice(0, 4);
  /** The level class (0–4) of a count: its threshold's place, spread over four steps. */
  const levelOf = (count: number) => {
    let k = 0;
    levels.forEach((t, i) => {
      if (count >= t && count > 0) k = i + 1;
    });
    return k === 0 ? 0 : Math.round((k * 4) / levels.length);
  };
  return { sum, max, levelOf, legend: [0, ...levels.map((_, i) => Math.round(((i + 1) * 4) / levels.length))] };
}

/** What the two grids differ in: the captions over the columns, the squares, and the levels these are painted from. */
type Grid = { captions: Html[]; cells: Html[]; scale: ReturnType<typeof scale> };

/** One square: its level, its place in the Tab order and its name in words. */
const cell = (count: number, level: number, stop: boolean, name: string, attrs?: Attrs): Html =>
  html`<li${
    renderAttrs({ class: `heatmap__day heatmap__day--l${level}`, tabindex: stop ? "0" : "-1", ...attrs })
  }><span class="sr-only">${fillLabel(name, { count: grouped(count) })}</span></li>`;

/** Weeks of days, a column per week. */
function daysGrid(
  props: ActivityHeatmapProps & ActivityHeatmapDays,
  l: ActivityHeatmapLabels,
  weekStart: number,
): Grid {
  const weeks = Math.max(1, Math.floor(props.weeks ?? 53));
  const counts = new Map<number, number>();
  for (const day of props.days) {
    const n = dayNumber(day.date);
    counts.set(n, (counts.get(n) ?? 0) + Math.max(0, day.count));
  }
  const last = props.end ? dayNumber(props.end) : Math.max(...counts.keys(), 0);
  // Day 0 of the epoch was a Thursday: (n + 4) % 7 is the weekday, 0 = Sunday.
  const weekday = (n: number) => (((n + 4) % 7) + 7) % 7;
  const offset = (weekday(last) - weekStart + 7) % 7;
  const first = last - offset - (weeks - 1) * 7;

  const shown: { n: number; count: number }[] = [];
  for (let n = first; n <= last; n++) shown.push({ n, count: counts.get(n) ?? 0 });
  const painted = scale(shown.map((day) => day.count), props.levels);

  const dateOf = (n: number) => {
    const d = new Date(n * DAY);
    return {
      iso: d.toISOString().slice(0, 10),
      words: fillLabel(l.date, {
        day: String(d.getUTCDate()),
        month: l.months[d.getUTCMonth()] ?? "",
        year: String(d.getUTCFullYear()),
      }),
    };
  };

  const cells = shown.map(({ n, count }, i) => {
    const when = dateOf(n);
    const name = fillLabel(count === 0 ? l.dayNone : count === 1 ? l.dayOne : l.day, { date: when.words });
    return cell(count, painted.levelOf(count), i === shown.length - 1, name, { "data-date": when.iso });
  });

  // A caption over the column where a month's first week starts; the first
  // column's only when the next caption is three columns away or more.
  const monthAt: (number | undefined)[] = [];
  for (let w = 0; w < weeks; w++) {
    const month = new Date((first + w * 7) * DAY).getUTCMonth();
    const before = w === 0 ? undefined : new Date((first + (w - 1) * 7) * DAY).getUTCMonth();
    monthAt.push(month !== before ? month : undefined);
  }
  const next = monthAt.findIndex((m, w) => w > 0 && m !== undefined);
  if (next > 0 && next < 3) monthAt[0] = undefined;
  if (weeks > 1 && monthAt[weeks - 1] !== undefined) monthAt[weeks - 1] = undefined;
  const captions = monthAt.map((m) => html`<span>${m === undefined ? "" : l.monthsShort[m] ?? ""}</span>`);
  return { captions, cells, scale: painted };
}

/** The hours of a week, a row per day. */
function hoursGrid(
  props: ActivityHeatmapProps & ActivityHeatmapHours,
  l: ActivityHeatmapLabels,
  weekStart: number,
): Grid {
  const counts = new Array<number>(7 * 24).fill(0);
  for (const { weekday, hour, count } of props.hours) {
    if (!Number.isInteger(weekday) || weekday < 0 || weekday > 7) continue;
    if (!Number.isInteger(hour) || hour < 0 || hour > 23) continue;
    counts[((weekday - weekStart + 7) % 7) * 24 + hour] += Math.max(0, count);
  }
  const painted = scale(counts, props.levels);
  // The busiest hour takes the Tab stop: it is what the grid is asked for. A tie, or no count at all, takes the first.
  const busiest = counts.indexOf(painted.max);
  const cells = counts.map((count, i) => {
    const name = fillLabel(count === 0 ? l.hourNone : count === 1 ? l.hourOne : l.hour, {
      weekday: l.weekdayNames[(weekStart + Math.floor(i / 24) + 6) % 7] ?? "",
      time: l.hours[i % 24] ?? "",
    });
    return cell(count, painted.levelOf(count), i === busiest, name);
  });
  const captions = [0, 6, 12, 18].map((hour) => html`<span>${l.hours[hour] ?? ""}</span>`);
  return { captions, cells, scale: painted };
}

/**
 * Counts over time as a grid of squares, rendered by the server: no chart
 * engine. `days` draws a year (or any number of weeks) of daily counts, one
 * column per week, with month captions over the columns. `hours` draws the
 * hours of a week, one row per day and 24 columns, for "when does it
 * happen".
 *
 * Five levels are painted from the accent colour, with a "Less … More"
 * legend, weekday captions down the side and the total above. Every square
 * is a list item named in words ("12 contributions on 4 March 2026", "12
 * contributions on Monday at 14:00"), and the hovered or focused one's
 * words show in the detail line (activity-heatmap.js). The grid is one Tab
 * stop, and Home and End go to its first and last square. Over days ←/→
 * move a week and ↑/↓ a day; over hours ←/→ move an hour and ↑/↓ a day,
 * from the busiest hour. On a narrow screen a grid of days scrolls sideways
 * and starts at the newest week; one of hours fits.
 */
export function ActivityHeatmap(props: ActivityHeatmapProps): Html {
  const l = resolveLabels(ACTIVITY_HEATMAP_LABELS, props.labels);
  const weekStart = props.weekStart === "sunday" ? 0 : 1;
  const { captions, cells, scale: { sum, legend } } = props.hours
    ? hoursGrid(props, l, weekStart)
    : daysGrid(props, l, weekStart);
  const rows = Array.from({ length: 7 }, (_, i) => l.weekdays[(weekStart + i + 6) % 7] ?? "");

  return html`
    <div${classAttrs(
      "heatmap",
      mergeAttrs(props.attrs, {
        id: props.id,
        "data-heatmap": props.hours ? "hours" : "",
        "data-heatmap-idle": props.idle,
        "data-heatmap-still": props.entrance === false ? "" : undefined,
      }),
      props.hours ? "heatmap--hours" : weekStart === 0 && "heatmap--sunday",
    )}>
      <div
        class="heatmap__head"><span class="heatmap__title" id="${props.id}-title">${props
          .title}</span><span class="heatmap__summary">${props.summary ??
          fillLabel(sum === 1 ? l.summaryOne : l.summary, { count: grouped(sum) })}</span></div>
      <div class="heatmap__scroll">
        <div class="heatmap__frame">
          <div class="${props.hours ? "heatmap__hours" : "heatmap__months"}" aria-hidden="true">${captions}</div>
          <div class="heatmap__weekdays" aria-hidden="true">${rows.map((name) => html`<span>${name}</span>`)}</div>
          <ol${renderAttrs({
            class: "heatmap__grid",
            "aria-labelledby": props.ariaLabel ? undefined : `${props.id}-title`,
            "aria-label": props.ariaLabel,
          })}>${cells}</ol></div></div><div class="heatmap__foot"><p class="heatmap__detail" id="${props
            .id}-detail" aria-hidden="true" data-heatmap-detail>${props.idle ??
            ""}</p><div class="heatmap__legend" aria-hidden="true"><span>${l.less}</span>${legend.map((k) =>
              html`<span class="heatmap__swatch heatmap__day--l${k}"></span>`
            )}<span>${l.more}</span></div></div></div>
  `;
}
