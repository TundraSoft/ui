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
  /** A date in a day's name: `{day}`, `{month}` (from `months`), `{year}`. @default "{day} {month} {year}" */
  date: string;
  /** The line beside the title: `{count}` is the sum over the days shown. @default "{count} contributions" */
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
  /** The seven row captions, Monday first (`weekStart` reorders them; every other one shows). @default "Mon" … "Sun" */
  weekdays: readonly string[];
};

/** English defaults of `ActivityHeatmapLabels`. */
export const ACTIVITY_HEATMAP_LABELS: ActivityHeatmapLabels = {
  day: "{count} contributions on {date}",
  dayOne: "{count} contribution on {date}",
  dayNone: "No contributions on {date}",
  date: "{day} {month} {year}",
  summary: "{count} contributions",
  summaryOne: "{count} contribution",
  less: "Less",
  more: "More",
  months: MONTH_NAMES,
  monthsShort: MONTH_NAMES_SHORT,
  weekdays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
};

/** One day's count. Days missing from the list count as zero. */
export type ActivityDay = {
  /** ISO date, `YYYY-MM-DD`. */
  date: string;
  /** How many things happened that day; a negative number counts as zero. */
  count: number;
};

/** Which day begins each column. */
export type ActivityHeatmapWeekStart = "monday" | "sunday";

export type ActivityHeatmapProps = {
  /** Required: the title is `<id>-title`, the detail line `<id>-detail`. */
  id: string;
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
  /** What the detail line says while no day is hovered or focused. */
  idle?: string;
  /** The first day of each column. @default "monday" */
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

/**
 * A year (or any number of weeks) of daily counts as a grid of squares,
 * one column per week, rendered by the server: no chart engine. Five
 * levels painted from the accent colour, a "Less … More" legend, month
 * captions over the columns, weekday captions down the side and the total
 * above. Every day is a list item named in words ("12 contributions on 4
 * March 2026"); the grid is one Tab stop and the arrow keys walk it (←/→ a
 * week, ↑/↓ a day, Home/End the first and last day), with the hovered or
 * focused day's words in the detail line (activity-heatmap.js). On a
 * narrow screen the grid scrolls sideways and starts at the newest week.
 */
export function ActivityHeatmap(props: ActivityHeatmapProps): Html {
  const l = resolveLabels(ACTIVITY_HEATMAP_LABELS, props.labels);
  const weeks = Math.max(1, Math.floor(props.weeks ?? 53));
  const weekStart = props.weekStart === "sunday" ? 0 : 1;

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
  const sum = shown.reduce((total, day) => total + day.count, 0);
  const max = shown.reduce((top, day) => Math.max(top, day.count), 0);
  const levels = (props.levels?.length ? [...props.levels].sort((a, b) => a - b) : defaultLevels(max)).slice(0, 4);
  /** The level class (0–4) of a count: its threshold's place, spread over four steps. */
  const levelOf = (count: number) => {
    let k = 0;
    levels.forEach((t, i) => {
      if (count >= t && count > 0) k = i + 1;
    });
    return k === 0 ? 0 : Math.round((k * 4) / levels.length);
  };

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

  const cells = shown.map((day, i) => {
    const when = dateOf(day.n);
    const name = fillLabel(day.count === 0 ? l.dayNone : day.count === 1 ? l.dayOne : l.day, {
      count: grouped(day.count),
      date: when.words,
    });
    return html`<li${
      renderAttrs({
        class: `heatmap__day heatmap__day--l${levelOf(day.count)}`,
        tabindex: i === shown.length - 1 ? "0" : "-1",
        "data-date": when.iso,
      })
    }><span class="sr-only">${name}</span></li>`;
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
  const months = monthAt.map((m) => html`<span>${m === undefined ? "" : l.monthsShort[m] ?? ""}</span>`);

  const rows = Array.from({ length: 7 }, (_, i) => l.weekdays[(weekStart + i + 6) % 7] ?? "");
  const legend = [0, ...levels.map((_, i) => Math.round(((i + 1) * 4) / levels.length))];

  return html`
    <div${classAttrs(
      "heatmap",
      mergeAttrs(props.attrs, {
        id: props.id,
        "data-heatmap": "",
        "data-heatmap-idle": props.idle,
        "data-heatmap-still": props.entrance === false ? "" : undefined,
      }),
      weekStart === 0 && "heatmap--sunday",
    )}>
      <div
        class="heatmap__head"><span class="heatmap__title" id="${props.id}-title">${props
          .title}</span><span class="heatmap__summary">${props.summary ??
          fillLabel(sum === 1 ? l.summaryOne : l.summary, { count: grouped(sum) })}</span></div>
      <div class="heatmap__scroll">
        <div class="heatmap__frame">
          <div class="heatmap__months" aria-hidden="true">${months}</div>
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
