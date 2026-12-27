import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";
import { resolveLabels } from "../../shared/labels.ts";

/** The text a `LoadingBar` carries of its own. */
export type LoadingBarLabels = {
  /** What a screen reader calls the bar while it shows, when `ariaLabel` gives no name. @default "Loading" */
  name: string;
};

/** English defaults of {@link LoadingBarLabels}. */
export const LOADING_BAR_LABELS: LoadingBarLabels = { name: "Loading" };

export type LoadingBarProps = {
  /** The bar's `id`, on its root. @default "loading-bar" */
  id?: string;
  /** What a screen reader calls the bar while it shows. @default `labels.name` ("Loading") */
  ariaLabel?: string;
  /** Built-in text (see {@link LoadingBarLabels}): the place to translate the default name once. */
  labels?: Partial<LoadingBarLabels>;
  /**
   * How long a request must be in flight before the bar shows, in ms — a
   * quick swap shows nothing. @default 120
   */
  delay?: number;
  /** Extra attributes on the root (a `class` is merged). */
  attrs?: Attrs;
};

/**
 * A thin bar across the top of the page while rAPId swaps are in flight.
 *
 * Render it once per page (`createCoreTemplate({ loadingBar: true })` does
 * it for you). loading-bar.js starts it on the runtime's `rapid:request`
 * event once `delay` ms have passed, creeps it towards 90%, and completes
 * and fades it on `rapid:swapped` / `rapid:error` — when every request
 * that started has settled, so overlapping swaps show one bar. Under
 * reduced motion it is a full bar that appears and disappears, with no
 * creep. Rendered `hidden`, so it is out of the accessibility tree while
 * idle; while it shows it is an indeterminate `role="progressbar"` named
 * `ariaLabel`. `loading-bar:start` and `loading-bar:done` bubble from it.
 * A swap whose target sits inside `[data-loading-bar-ignore]` (a
 * background refresh nobody is waiting on) does not show it.
 * Without the script, or with no rAPId runtime on the page, it stays
 * hidden.
 */
export function LoadingBar(props: LoadingBarProps = {}): Html {
  const labels = resolveLabels(LOADING_BAR_LABELS, props.labels, { name: props.ariaLabel });
  const attrs = mergeAttrs(props.attrs, {
    id: props.id ?? "loading-bar",
    role: "progressbar",
    "aria-label": labels.name,
    "data-loading-bar": "",
    "data-loading-bar-delay": String(props.delay ?? 120),
    hidden: "",
  });
  return html`<div${classAttrs("loading-bar", attrs)}><span class="loading-bar__fill"></span></div>`;
}
