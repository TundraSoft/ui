import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { Icon } from "../../shared/icons.ts";
import { resolveLabels } from "../../shared/labels.ts";

/** The text `SplitPane` prints of its own. */
export type SplitPaneLabels = {
  /** Accessible name of the divider between the panes. Default "Resize panes". */
  separator: string;
};

/** English defaults of `SplitPaneLabels`. */
export const SPLIT_PANE_LABELS: SplitPaneLabels = { separator: "Resize panes" };

/** Side by side (`horizontal`, the divider is vertical) or stacked (`vertical`). */
export type SplitPaneOrientation = "horizontal" | "vertical";

export type SplitPaneProps = {
  /** Required: the panes' ids and the separator's `aria-controls` derive from it. */
  id: string;
  /** The divider's accessible name. @default `labels.separator` ("Resize panes") */
  ariaLabel?: string;
  /** The first pane (left / top). */
  start: Html;
  /** The second pane (right / bottom). */
  end: Html;
  /** Side by side or one above the other, see {@link SplitPaneOrientation}. @default "horizontal" */
  orientation?: SplitPaneOrientation;
  /** Start pane's share, a whole percent (a fraction is rounded), kept between `min` and `max`. @default 50 */
  initial?: number;
  /**
   * Smallest start share, in percent. For a least width whatever the box
   * measures, set `--split-min-start` (a length) in your own CSS: the pane
   * never gets narrower, and the divider says the share it really has.
   * @default 20
   */
  min?: number;
  /** Largest start share, in percent. @default 80 */
  max?: number;
  /**
   * Persist the position in localStorage under this key. Without it the
   * position lasts for the page. Only the script can read a stored
   * position, so a page that has one paints at `initial` first and then
   * moves to it.
   */
  storageKey?: string;
  /** Built-in text; see `SplitPaneLabels`. */
  labels?: Partial<SplitPaneLabels>;
  /** Keep the panes side by side on a phone (by default they stack below 768px). */
  keep?: boolean;
  /** Pad both panes (content that is not already a card or a list). */
  padded?: boolean;
  /** The box is `--split-height` tall (24rem) when vertical, at least that when horizontal — retune it in `attrs.class`'s own rule. */
  attrs?: Attrs;
};

/**
 * Two panes with a draggable divider. The start pane's share is the
 * `--split-start` custom property. The stylesheet reads it from
 * `data-split-initial`, so the first paint already has it; split-pane.js
 * changes it for a stored value, a pointer drag, the arrow keys (±2%),
 * Home/End, or Enter or a double-click (reset). `--split-min-start` is the
 * first pane's least width. The divider is a `role="separator"` with
 * `aria-valuenow`. Below 768px the panes stack and the divider hides unless
 * `keep`. Without the script there is no divider and the panes keep their
 * `initial` share.
 */
export function SplitPane(props: SplitPaneProps): Html {
  const l = resolveLabels(SPLIT_PANE_LABELS, props.labels, { separator: props.ariaLabel });
  const orientation = props.orientation ?? "horizontal";
  const min = props.min ?? 20;
  const max = props.max ?? 80;
  // A whole percent inside the limits: what split-pane.css can read.
  const initial = Math.round(Math.min(max, Math.max(min, props.initial ?? 50)));
  return html`
    <div${classAttrs(
      "split-pane",
      mergeAttrs(props.attrs, { id: props.id }),
      `split-pane--${orientation}`,
      props.keep && "split-pane--keep",
      props.padded && "split-pane--padded",
    )}${renderAttrs({
      "data-split-pane": "",
      "data-split-initial": String(initial),
      "data-split-min": String(min),
      "data-split-max": String(max),
      "data-split-storage": props.storageKey,
    })}>
      <div class="split-pane__pane split-pane__pane--start" id="${props.id}-start">${props.start}</div>
      <div${classAttrs("split-pane__separator js-only", {
        role: "separator",
        tabindex: "0",
        "aria-orientation": orientation === "horizontal" ? "vertical" : "horizontal",
        "aria-label": l.separator,
        "aria-controls": `${props.id}-start`,
        "aria-valuenow": String(initial),
        "aria-valuemin": String(min),
        "aria-valuemax": String(max),
        "data-split-separator": "",
      })}><span class="split-pane__grip">${Icon("grip", { size: 14 })}</span></div>
        <div class="split-pane__pane split-pane__pane--end" id="${props.id}-end">${props.end}</div>
      </div>
  `;
}
