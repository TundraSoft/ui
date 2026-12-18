import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, renderAttrs } from "../../shared/attrs.ts";
import { Icon } from "../../shared/icons.ts";
import { resolveLabels } from "../../shared/labels.ts";
import { Badge } from "../badge/badge.ts";

/** The text `Stat` prints of its own. */
export type StatLabels = {
  /** What a sparkline point is called when `sparklineLabels` has no name for it; `{n}` and `{total}` are filled. Default "{n} of {total}". */
  point: string;
  /** The tooltip of a sparkline point; `{label}` and `{value}` are filled. Default "{label}: {value}". */
  tip: string;
  /** Read before a trend that went up (the arrow is decorative). Default "Up". */
  up: string;
  /** Read before a trend that went down. Default "Down". */
  down: string;
  /** Read before a trend that did not move. Default "No change". */
  flat: string;
};

/** English defaults of `StatLabels`. */
export const STAT_LABELS: StatLabels = {
  point: "{n} of {total}",
  tip: "{label}: {value}",
  up: "Up",
  down: "Down",
  flat: "No change",
};

/** Fill the `{name}` placeholders of a label. */
const fill = (text: string, values: Record<string, string | number>): string =>
  text.replace(/\{(\w+)\}/g, (match, key: string) => (Object.hasOwn(values, key) ? String(values[key]) : match));

export type StatTone = "neutral" | "accent" | "success" | "warning" | "danger" | "info";

/** Which way a trend went: the arrow, and the words read before it. */
export type StatTrendDirection = "up" | "down" | "flat";

/**
 * Whether a trend is good news, which is not the same as its direction:
 * churn going up is `negative`, costs going down `positive`.
 */
export type StatTrendTone = "positive" | "negative" | "neutral";

/**
 * A change beside the value: `{ label: "+12.4%", direction: "up" }`. The
 * colour says whether it is good news (`tone`), the arrow which way it
 * went (`direction`) — two separate things, so a churn that rose reads as
 * an up arrow in the danger colour.
 */
export type StatTrend = {
  label: string;
  /** @default "flat" */
  direction?: StatTrendDirection;
  /** @default `positive` for up, `negative` for down, `neutral` for flat */
  tone?: StatTrendTone;
};

export type StatProps = {
  label: string | Html;
  value: string | Html;
  icon?: Html;
  tone?: StatTone;
  /** A change beside the value, as a badge with an arrow — see {@link StatTrend}. */
  trend?: StatTrend;
  /**
   * A small trend line under the value, drawn on the server as an inline
   * SVG (a polyline and a soft fill) from these points — no chart engine,
   * the same bytes on every render. Two or more numbers; the line fills
   * the tile's width. Say what it shows in `sparklineLabel`.
   */
  sparkline?: number[];
  /** Accessible name of the sparkline, e.g. "Daily signups, rising". Without it the drawing is decorative. */
  sparklineLabel?: string;
  /**
   * One label per point ("Mar", "Week 12"), shown with the value in the
   * tooltip of that point's column (a native `<title>`, so no script).
   * Without labels the tooltip reads "3 of 12: 48" (`labels.point`).
   */
  sparklineLabels?: string[];
  /**
   * A line under the value — "of 10,000 · renews 1 Nov", "+6 this month".
   * Muted, smaller than the label.
   */
  note?: string | Html;
  /**
   * Makes the figure a way into the list behind it ("Suspended" →
   * `/organisations?status=suspended`). The label becomes the link and
   * its hit area is stretched over the tile — over the whole `Card` when
   * the stat is a card's body — so the link's name stays the label, not
   * the label, value, trend and note read as one.
   */
  href?: string;
  /** Built-in text; see `StatLabels`. */
  labels?: Partial<StatLabels>;
  attrs?: Attrs;
};

const SPARK_W = 100;
const SPARK_H = 32;
const SPARK_PAD = 2;

/** Points of the sparkline in a 100×32 box, deterministic and compact. */
function sparkPoints(data: number[]): string {
  const n = data.length;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = max - min || 1;
  const x = (i: number) => n === 1 ? SPARK_W / 2 : (i / (n - 1)) * SPARK_W;
  const y = (v: number) => SPARK_PAD + (1 - (v - min) / span) * (SPARK_H - 2 * SPARK_PAD);
  return data.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
}

/**
 * The sparkline SVG: a line plus a filled area under it (currentColor),
 * and one hit column per point carrying its label in `data-tip` and a
 * `<title>`: stat.js shows the label in a tip above the point the moment
 * the pointer is over it; the title is the no-script fallback.
 */
function sparkline(data: number[], l: StatLabels, label?: string, labels?: string[]): Html {
  const points = sparkPoints(data);
  const first = points.split(" ")[0]!.split(",")[0];
  const last = points.split(" ").pop()!.split(",")[0];
  const area = `${first},${SPARK_H} ${points} ${last},${SPARK_H}`;
  const n = data.length;
  const step = n > 1 ? SPARK_W / (n - 1) : SPARK_W;
  const hits = data.map((v, i) => {
    const x = n > 1 ? Math.max(0, i * step - step / 2) : 0;
    const w = n > 1 ? (i === 0 || i === n - 1 ? step / 2 : step) : SPARK_W;
    const tip = fill(l.tip, { label: labels?.[i] ?? fill(l.point, { n: i + 1, total: n }), value: String(v) });
    return html`
      <rect class="stat__spark-hit" x="${x.toFixed(1)}" y="0" width="${w.toFixed(1)}" height="${String(SPARK_H)}"
        data-tip="${tip}">
        <title>${tip}</title>
      </rect>
    `;
  });
  return html`
    <svg class="stat__spark" viewBox="0 0 ${String(SPARK_W)} ${String(
      SPARK_H,
    )}" preserveAspectRatio="none" ${renderAttrs({
      role: label ? "img" : undefined,
      "aria-label": label,
      "aria-hidden": label ? undefined : "true",
    })}>
      <polygon class="stat__spark-area" points="${area}"></polygon>
      <polyline
        class="stat__spark-line"
        points="${points}"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linejoin="round"
        stroke-linecap="round"
        vector-effect="non-scaling-stroke"
      ></polyline>
      ${hits}
    </svg>
  `;
}

const TREND_TONE = { positive: "success", negative: "danger", neutral: "neutral" } as const;
const TREND_ICON = { up: "arrowUp", down: "arrowDown", flat: "minus" } as const;

/** The trend's badge: an arrow and the words for its direction (sr-only), the label, the tone's colour. */
function trendBadge(trend: StatTrend, l: StatLabels): Html {
  const direction = trend.direction ?? "flat";
  const tone = trend.tone ?? (direction === "up" ? "positive" : direction === "down" ? "negative" : "neutral");
  return Badge({
    tone: TREND_TONE[tone],
    label: html`${Icon(TREND_ICON[direction], { size: 12 })}<span class="sr-only">${l[direction]}</span>${trend.label}`,
    attrs: { class: `stat__trend-badge stat__trend-badge--${direction}`, "data-trend": tone },
  });
}

/**
 * A KPI tile: label on top, the value large with its trend inline beside
 * it, an optional icon chip at the top end, an optional note and
 * sparkline under. With `href` the tile (or its card) links to the list
 * behind the figure.
 */
export function Stat(props: StatProps): Html {
  const l = resolveLabels(STAT_LABELS, props.labels);
  const tone = props.tone ?? "neutral";
  const cls = classAttrs(
    "stat",
    props.attrs,
    tone !== "neutral" && `stat--${tone}`,
    props.icon && "stat--with-icon",
    props.note !== undefined && "stat--with-note",
    props.href !== undefined && "stat--link",
  );
  const label = props.href === undefined ? html`<span class="stat__label">${props.label}</span>` : html`
    <a class="stat__label stat__link"
      href="${props.href}">${props.label}<span class="stat__link-icon" aria-hidden="true">${Icon("chevronRight", {
        size: 14,
      })}</span></a>
  `;
  return html`
    <div ${cls}>
      ${label}${props.icon && html`
        <span class="stat__icon" aria-hidden="true">${props.icon}</span>
      `}<span class="stat__row"><span class="stat__value"
        >${props.value}</span>${props.trend &&
          html`
            <span class="stat__trend">${trendBadge(props.trend, l)}</span>
          `}</span>${props.note !== undefined
          ? html`<span class="stat__note">${props.note}</span>`
          : ""}${props.sparkline && props.sparkline.length > 1
          ? sparkline(props.sparkline, l, props.sparklineLabel, props.sparklineLabels)
          : ""}
      </div>
  `;
}
