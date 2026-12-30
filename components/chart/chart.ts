import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { labelAttrs, resolveLabels } from "../../shared/labels.ts";

/**
 * The one charting engine this library supports: ApexCharts, pinned.
 * It is NOT bundled (§8: a small, stable set of file paths) — a page adds
 * it with `ChartScript()` (static HTML) or
 * `createCoreTemplate({ scripts: [APEXCHARTS] })` (a rAPId app), and
 * chart.js (this component's behaviour script) renders every
 * `[data-chart]` it finds once `window.ApexCharts` exists — a silent
 * no-op on a page that never loaded the library. Bump the version here
 * and nowhere else; the integrity hash is the sha384 of the file at
 * that exact URL (`openssl dgst -sha384 -binary | base64`).
 *
 * `styleHashes` is for a strict Content-Security-Policy. ApexCharts adds
 * `<style>` elements at run time (one in `<head>`, one inside every
 * chart), and a `style-src` without `'unsafe-inline'` drops them — charts
 * still draw, but tooltips and legends lose their layout — unless their
 * hashes are listed. These are those hashes for this version, already in
 * source-list form: `style-src 'self' ${APEXCHARTS.styleHashes.join(" ")}`.
 * They change only with the version; `test-catalogue.ts` hashes what the
 * engine really injects and fails when this list is out of date.
 * (Everything else the engine styles goes through the CSSOM, which a
 * style policy does not restrict.)
 */
export const APEXCHARTS: {
  readonly version: string;
  readonly src: string;
  readonly integrity: string;
  readonly styleHashes: readonly string[];
} = {
  version: "7.4.0",
  src: "https://cdn.jsdelivr.net/npm/apexcharts@7.4.0/dist/apexcharts.min.js",
  integrity: "sha384-fnhrfzODrKsQTTXTYoDIc5f/SIP1KuiO4hz6PmkcIBHYVaAj8QpSOtByqodkU2iO",
  styleHashes: [
    "'sha256-LIRGrE7DI57kPmRm0bzhd4saAx/pCOrzJNYZIklSVyk='",
    "'sha256-cJUBhQPEW+O7+PAZUHiwm1+OdkmD0bWMUq/knNQGWmk='",
  ],
};

/** The pinned, integrity-checked, deferred `<script>` for a static page. */
export function ChartScript(): Html {
  return html`<script src="${APEXCHARTS.src}" integrity="${APEXCHARTS.integrity}" crossorigin="anonymous" defer></script>`;
}

/** Every `chart.type` ApexCharts ${APEXCHARTS.version} renders. */
export type ChartType =
  | "line"
  | "area"
  | "bar"
  | "pie"
  | "donut"
  | "radialBar"
  | "scatter"
  | "bubble"
  | "heatmap"
  | "candlestick"
  | "boxPlot"
  | "violin"
  | "histogram"
  | "radar"
  | "polarArea"
  | "rangeBar"
  | "rangeArea"
  | "waterfall"
  | "dumbbell"
  | "streamgraph"
  | "raincloud"
  | "treemap"
  | "unit"
  | "waffle"
  | "sunburst"
  | "funnel"
  | "pyramid"
  | "gauge";

export const chartTypes: readonly ChartType[] = [
  "line",
  "area",
  "bar",
  "pie",
  "donut",
  "radialBar",
  "scatter",
  "bubble",
  "heatmap",
  "candlestick",
  "boxPlot",
  "violin",
  "histogram",
  "radar",
  "polarArea",
  "rangeBar",
  "rangeArea",
  "waterfall",
  "dumbbell",
  "streamgraph",
  "raincloud",
  "treemap",
  "unit",
  "waffle",
  "sunburst",
  "funnel",
  "pyramid",
  "gauge",
];

/** One axis series: `{ name, data }` where `data` is numbers, `[x, y]`
 * pairs, or `{ x, y }` points (`y` an array for candlestick/boxPlot/
 * range types). Circular types (pie, donut, radialBar, polarArea,
 * gauge, waffle) take a plain number array plus `labels`. */
export type ChartSeries = readonly number[] | readonly { name?: string; data: readonly unknown[] }[];

/**
 * A number format for a chart, as data. A chart's options reach the page
 * as JSON, and JSON has no functions — an ApexCharts `formatter` passed in
 * `options` is dropped on the way (Chart warns on the server when it sees
 * one). chart.js turns these specs into formatters in the browser, with
 * `Intl.NumberFormat` and the page's `<html lang>`:
 *
 * - `"number"` — grouped, at most 2 decimals (12,000.5). The default for
 *   the value axis, so a float never prints as `12000.000001`.
 * - `"integer"` — grouped, rounded (12,001). On a line, area, bar,
 *   scatter or histogram chart the value axis also gets whole-number ticks
 *   — a whole `stepSize` (1, 2, 5, 10…) with `min`/`max` on it; bars
 *   start at 0, and so does a line or area whose values come near it —
 *   unless `options` sets the axis's
 *   `min`, `max`, `stepSize` or `tickAmount` itself.
 * - `"compact"` — 12K, 3.4M.
 * - `"percent"` — a ratio as a percentage (0.25 → 25%).
 * - `"currency:USD"` — any ISO 4217 code ($12,000.00).
 * - `"unit:kilobyte"` — any `Intl` unit (12 kB, 30 ms with `unit:millisecond`).
 * - `{ intl, prefix, suffix }` — `Intl.NumberFormatOptions` verbatim plus
 *   text around the number (`{ intl: { maximumFractionDigits: 0 }, suffix: " sh" }`).
 *
 * Anything that is not a number (a category name) is shown as it is.
 */
export type ChartFormat =
  | "number"
  | "integer"
  | "compact"
  | "percent"
  | `currency:${string}`
  | `unit:${string}`
  | ChartFormatOptions;

/** The object form of a {@link ChartFormat}. */
export type ChartFormatOptions = {
  /** `Intl.NumberFormat` options, e.g. `{ style: "currency", currency: "EUR", maximumFractionDigits: 0 }`. */
  intl?: Intl.NumberFormatOptions;
  /** Text before the formatted number. */
  prefix?: string;
  /** Text after the formatted number (`" sh"`, `"¢"`). */
  suffix?: string;
};

/**
 * The words a `Chart` prints of its own. (The prop is `text`, because a
 * chart's `labels` are its data labels.) ApexCharts' own wording — the
 * toolbar, "No data" — is the engine's: set it through `options`
 * (`chart.locales`, `noData`).
 */
export type ChartText = {
  /** Accessible name of a legend toggle whose series is shown; `{name}` is the series. @default "{name} — visible. Press Enter or Space to toggle." */
  legendVisible: string;
  /** Accessible name of a legend toggle whose series is hidden. @default "{name} — hidden. Press Enter or Space to toggle." */
  legendHidden: string;
  /** The data table's caption when the chart has no `title`. @default "Chart data" */
  data: string;
};

/** English defaults of {@link ChartText}. */
export const CHART_TEXT: ChartText = {
  legendVisible: "{name} — visible. Press Enter or Space to toggle.",
  legendHidden: "{name} — hidden. Press Enter or Space to toggle.",
  data: "Chart data",
};

export type ChartProps = {
  /**
   * The chart's id. The summary and data table take theirs from it, and only
   * with it does the chart point to them (`aria-describedby`).
   */
  id?: string;
  /** Which of ApexCharts' chart types is drawn; `raincloud` is drawn as a violin with the raincloud preset. */
  type: ChartType;
  /** The data: a list of numbers for a circular chart, else one `{ name, data }` per series. */
  series: ChartSeries;
  /** X-axis categories for axis charts. */
  categories?: readonly (string | number)[];
  /** Slice labels for circular charts. */
  labels?: readonly string[];
  /** Pixel height (ApexCharts also accepts a CSS string). @default 240 */
  height?: number | string;
  /** The title drawn on the chart, also the data table's caption. Without it the caption is the `data` text. */
  title?: string;
  /** Stacks the series on one another. @default false */
  stacked?: boolean;
  /** Horizontal bars. */
  horizontal?: boolean;
  /** Sparkline: no axes, grid, legend or toolbar — for a Stat tile. */
  sparkline?: boolean;
  /** ApexCharts' zoom/export toolbar. @default false */
  toolbar?: boolean;
  /**
   * How values read: the value axis (the y axis; the x axis of horizontal
   * bars), the tooltip, the data labels and the data table; for a circular
   * chart, the tooltip, a donut's centre value and the table. Without it the value axis still
   * uses `"number"`. See {@link ChartFormat}.
   */
  format?: ChartFormat;
  /** How a numeric x axis reads (scatter, bubble, histogram) — its labels, the tooltip's x and the table's row names. */
  xFormat?: ChartFormat;
  /**
   * Anything else, verbatim ApexCharts options (apexcharts.com/docs/
   * options) — deep-merged over what the props above produce, so a
   * key here always wins. Colours, fonts and light/dark mode come from
   * the library's tokens (chart.css maps `--apx-*` to them) and should
   * not normally be set; a heatmap draws every row in the first series
   * colour, and `colors` with real colours gives each row its own. JSON
   * only: a function (an ApexCharts `formatter`, an event handler) cannot
   * reach the page and is dropped, with a warning — use `format` /
   * `xFormat` for numbers.
   */
  options?: Readonly<Record<string, unknown>>;
  /**
   * One or two sentences saying what the chart shows and what to take from
   * it ("Revenue rose 12% in Q3; costs stayed flat"). Rendered for screen
   * readers and wired as the chart's description; the drawn chart itself
   * carries no values a screen reader can reach.
   */
  summary?: string;
  /**
   * Render the series as a `<table>` too: hidden from sight while the chart
   * is drawn (a screen reader can read every value), shown in its place
   * when there is no script or the engine never loads (CSP, offline).
   * @default true
   */
  table?: boolean;
  /** Built-in text, any subset replaced (see {@link ChartText}) — what other components call `labels`. */
  text?: Partial<ChartText>;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

function merge(base: Obj, over: Readonly<Obj>): Obj {
  const out: Obj = { ...base };
  for (const [k, v] of Object.entries(over)) {
    out[k] = isObj(v) && isObj(out[k]) ? merge(out[k] as Obj, v) : v;
  }
  return out;
}

/** The ApexCharts options object a `Chart` renders with — exported so a
 * test or a custom partial can inspect exactly what the props produce. */
export function chartOptions(props: ChartProps): Obj {
  // `raincloud` is a first-class alias in ApexCharts' types, but the CDN
  // bundle draws nothing for it; a violin with the raincloud preset (half
  // density, box, rain to the side) is what the alias resolves to anyway.
  const raincloud = props.type === "raincloud";
  const base: Obj = {
    chart: {
      type: raincloud ? "violin" : props.type,
      height: props.height ?? 240,
      stacked: props.stacked ?? false,
      toolbar: { show: props.toolbar ?? false },
      sparkline: { enabled: props.sparkline ?? false },
    },
    series: props.series,
  };
  if (props.categories) base.xaxis = { categories: props.categories };
  if (props.labels) base.labels = props.labels;
  if (props.title) base.title = { text: props.title };
  if (props.horizontal) base.plotOptions = { bar: { horizontal: true } };
  if (raincloud) {
    base.plotOptions = {
      ...(base.plotOptions as Obj | undefined),
      violin: {
        side: props.horizontal ? "top" : "right",
        box: { show: true, whiskers: "tukey" },
        points: { show: true, position: props.horizontal ? "bottom" : "left" },
      },
    };
  }
  return props.options ? merge(base, props.options) : base;
}

/**
 * An ApexCharts chart. Renders an empty `.chart` box carrying the
 * options as JSON; chart.js draws it, follows the page's light/dark
 * mode, and re-inits after a rAPId swap. Each legend toggle is named by
 * its series ("Mobile — visible. Press Enter or Space to toggle.", worded
 * by `text`). See `APEXCHARTS` for loading the engine.
 */
export function Chart(props: ChartProps): Html {
  if (props.options) warnFunctions(props.options, props.id);
  const formats = props.format || props.xFormat ? JSON.stringify({ value: props.format, x: props.xFormat }) : undefined;
  const t = resolveLabels(CHART_TEXT, props.text);
  const attrs: Attrs = mergeAttrs(props.attrs, {
    id: props.id,
    "data-chart-format": formats,
    ...labelAttrs({ legendVisible: t.legendVisible, legendHidden: t.legendHidden }),
  });
  const options = chartOptions(props);
  const chart = options.chart as Obj | undefined;
  const height = reserveHeight(chart?.height);
  // ApexCharts gives the element `min-height: height + parentHeightOffset`
  // (15 by default) when it mounts: reserve the same, or the box still grows.
  const offset = typeof chart?.parentHeightOffset === "number" ? chart.parentHeightOffset : 15;
  // The box holds the chart's height before the engine draws (no jump when
  // it mounts, nothing to guess in a theme). A zero-width float carries it:
  // an SVG's `height` attribute sizes it without a style attribute (§9),
  // and `.chart` is a flow root, so the float sets its minimum height
  // while the engine's own canvas flows over it.
  const reserve = height === undefined
    ? ""
    : html`<svg class="chart__reserve" width="0" height="${
      String(height + offset)
    }" aria-hidden="true" focusable="false"></svg>`;
  const summaryId = props.id && props.summary ? `${props.id}-summary` : undefined;
  const tableId = props.id ? `${props.id}-data` : undefined;
  const table = props.table === false ? undefined : dataTable(props, props.title ?? t.data, tableId);
  const described = [summaryId, table && tableId].filter(Boolean).join(" ") || undefined;
  return html`
    <div${classAttrs("chart", mergeAttrs(attrs, { "aria-describedby": described }))} data-chart="${JSON.stringify(
      options,
    )}" data-chart-type="${props.type}">${reserve}${props.summary
      ? html`
        <p class="chart__summary sr-only" ${renderAttrs({ id: summaryId })}>${props.summary}</p>
      `
      : ""}${table ?? ""}</div>
  `;
}

/**
 * `Intl` options for a {@link ChartFormat}: the server's half of
 * shared/js/format.js, whose names and digits it repeats (test-catalogue.ts
 * compares the two for every name).
 */
function intlOptions(format: ChartFormat): Intl.NumberFormatOptions {
  if (typeof format === "object") return format.intl ?? { maximumFractionDigits: 2 };
  const [kind, arg] = format.split(":");
  switch (kind) {
    case "integer":
      return { maximumFractionDigits: 0 };
    case "compact":
      return { notation: "compact", maximumFractionDigits: 1 };
    case "percent":
      return { style: "percent", maximumFractionDigits: 1 };
    case "currency":
      return { style: "currency", currency: arg || "USD" };
    case "unit":
      return { style: "unit", unit: arg, maximumFractionDigits: 2 };
    default:
      return { maximumFractionDigits: 2 };
  }
}

/** A number as `format` prints it; without one, grouped and unrounded to three places. */
function numberText(value: number, format: ChartFormat | undefined): string {
  if (format === undefined) return value.toLocaleString("en-US");
  const { prefix = "", suffix = "" } = typeof format === "object" ? format : {};
  let text: string;
  try {
    text = new Intl.NumberFormat("en-US", intlOptions(format)).format(value);
  } catch { // an unknown currency or unit: the browser falls back to "number" too
    text = new Intl.NumberFormat("en-US", intlOptions("number")).format(value);
  }
  return `${prefix}${text}${suffix}`;
}

/** A cell's text: a number, a string, an `{ x, y }` point's y, a range's two ends. */
function cellText(value: unknown, format?: ChartFormat): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return numberText(value, format);
  if (Array.isArray(value)) return value.map((v) => cellText(v, format)).join(" – ");
  if (isObj(value)) {
    if ("y" in value) return cellText(value.y, format);
    if ("value" in value) return cellText(value.value, format);
  }
  return String(value);
}

/** Whether a data point is a shape a table cell can hold (a number, text, a range, an `{ x, y }`). */
function tabular(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === "number" || typeof value === "string") return true;
  if (Array.isArray(value)) return value.every((v) => typeof v === "number" || typeof v === "string");
  return isObj(value) && ("y" in value || "value" in value) && !("data" in value) && !("children" in value) &&
    tabular(value.y ?? value.value);
}

/** A data point's row name: its `x` when it carries one. */
function pointName(value: unknown, format: ChartFormat | undefined): string | undefined {
  return isObj(value) && "x" in value ? cellText(value.x, format) : undefined;
}

/**
 * The series as a table, in a `.chart__data` box (a table cannot be
 * shrunk to a visually hidden 1px; its box can): one row per category (or per label for a
 * circular chart), one column per series. Undefined when the series do
 * not have a shape a table can hold.
 */
function dataTable(props: ChartProps, caption: string, id: string | undefined): Html | undefined {
  const series = props.series;
  if (!series.length) return undefined;
  const attrs = renderAttrs({ id });
  if (typeof series[0] === "number") {
    const values = series as readonly number[];
    return html`
      <div class="chart__data" ${attrs}>
        <table>
          <caption>${caption}</caption>
          <tbody>${values.map((value, i) =>
            html`
              <tr>
                <th scope="row">${props.labels?.[i] ?? String(i + 1)}</th>
                <td>${cellText(value, props.format)}</td>
              </tr>
            `
          )}</tbody>
        </table>
      </div>
    `;
  }
  const named = series as readonly { name?: string; data: readonly unknown[] }[];
  if (!named.every((s) => isObj(s) && Array.isArray(s.data) && s.data.every(tabular))) return undefined;
  const length = Math.max(...named.map((s) => s.data.length));
  if (length === 0 || length > 400) return undefined;
  const rowName = (i: number) =>
    props.categories?.[i] !== undefined
      ? (typeof props.categories[i] === "number" && props.xFormat
        ? cellText(props.categories[i], props.xFormat)
        : String(props.categories[i]))
      : named.map((s) => pointName(s.data[i], props.xFormat)).find((x) => x !== undefined) ?? String(i + 1);
  return html`
    <div class="chart__data" ${attrs}>
      <table>
        <caption>${caption}</caption>
        <thead>
          <tr><td></td>${named.map((s, i) => html`<th scope="col">${s.name ?? String(i + 1)}</th>`)}</tr>
        </thead>
        <tbody>${Array.from(
          { length },
          (_, i) =>
            html`<tr><th scope="row">${rowName(i)}</th>${
              named.map((s) => html`<td>${cellText(s.data[i], props.format)}</td>`)
            }</tr>`,
        )}</tbody>
      </table>
    </div>
  `;
}

/** The pixel height a chart's box reserves: a number, or a `px` string. A `%` (or any other unit) reserves nothing. */
function reserveHeight(height: unknown): number | undefined {
  if (typeof height === "number") return height > 0 ? height : undefined;
  if (typeof height !== "string") return undefined;
  const px = /^\s*(\d+(?:\.\d+)?)(?:px)?\s*$/.exec(height);
  return px ? Number(px[1]) : undefined;
}

const warned = new Set<string>();

/** Names (once per process) every function in `options` — JSON drops them. */
function warnFunctions(value: unknown, id: string | undefined, path = "options"): void {
  if (typeof value === "function") {
    const where = `${id ?? "(no id)"} ${path}`;
    if (warned.has(where)) return;
    warned.add(where);
    console.warn(
      `Chart ${where} is a function. Chart options are sent to the page as JSON, which drops functions — ` +
        "use the `format` / `xFormat` props for number formats.",
    );
    return;
  }
  if (Array.isArray(value)) value.forEach((v, i) => warnFunctions(v, id, `${path}[${i}]`));
  else if (isObj(value)) { for (const [k, v] of Object.entries(value)) warnFunctions(v, id, `${path}.${k}`); }
}
