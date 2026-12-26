import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";
import { labelAttrs, resolveLabels } from "../../shared/labels.ts";

/** Which way the area scrolls. */
export type ScrollAreaAxis = "y" | "x" | "both";

/**
 * Height steps: the kit's one `maxHeight` scale, 15 / 24 / 36rem
 * (`--max-height-sm|md|lg`; `--scroll-area-max-height` retunes one area).
 */
export type ScrollAreaSize = "sm" | "md" | "lg";

/** The words a `ScrollArea` prints of its own. */
export type ScrollAreaLabels = {
  /** The area's name while it is a tab stop and has no `ariaLabel`. @default "Scrollable content" */
  region: string;
};

/** English defaults of {@link ScrollAreaLabels}. */
export const SCROLL_AREA_LABELS: ScrollAreaLabels = { region: "Scrollable content" };

export type ScrollAreaProps = {
  /** What scrolls inside the box. */
  content: Html;
  /** Which way it scrolls: `y` up and down, `x` sideways, `both` either way. @default "y" */
  axis?: ScrollAreaAxis;
  /** Caps the height (a vertical or both-axis area); without it the area fills its box. */
  maxHeight?: ScrollAreaSize;
  /** Edge shadows that show there is more to scroll. @default true */
  shadows?: boolean;
  /** A thinner scrollbar track. */
  thin?: boolean;
  /**
   * Names the area as a region (`role="region"` + `aria-label`). Without
   * it, an area that overflows is still a named tab stop: a group called
   * `labels.region`.
   */
  ariaLabel?: string;
  /** Built-in text, any subset replaced — see {@link ScrollAreaLabels}. */
  labels?: Partial<ScrollAreaLabels>;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/**
 * A scroll container with a styled scrollbar (thin, token colours, on
 * every engine) and edge shadows that appear only where there is more to
 * scroll — pure CSS (`background-attachment: local`); the shadow is
 * `--scroll-shadow-color`, light in dark mode. While its content
 * overflows it is a tab stop with a name (shared/js/scroll.js), so the
 * keyboard can reach and scroll it even when it holds nothing focusable;
 * an area that fits is no stop. The kit's other scroll boxes (CodeBlock,
 * DiffView, Prose code) follow the same rule. For a box a person must
 * scroll, use this rather than a bare `overflow: auto`.
 */
export function ScrollArea(props: ScrollAreaProps): Html {
  const l = resolveLabels(SCROLL_AREA_LABELS, props.labels);
  const axis = props.axis ?? "y";
  const name = props.ariaLabel;
  // Capped, sideways or named: it can scroll by its own props, so the
  // server renders the tab stop (no-JS keyboards get in); the script drops
  // it while nothing spills. An uncapped area is set up by the script alone.
  const capped = Boolean(props.maxHeight) || axis !== "y" || Boolean(name);
  return html`<div${
    classAttrs(
      "scroll-area",
      mergeAttrs(props.attrs, {
        role: name ? "region" : capped ? "group" : undefined,
        "aria-label": name ?? (capped ? l.region : undefined),
        tabindex: capped ? "0" : undefined,
        "data-scroll-focus": "",
        // The fallback name is the script's to drop while the area fits.
        "data-scroll-named": !name && capped ? "" : undefined,
        ...labelAttrs({ region: l.region }),
      }),
      `scroll-area--${axis}`,
      props.maxHeight && `scroll-area--${props.maxHeight}`,
      props.shadows === false && "scroll-area--plain",
      props.thin && "scroll-area--thin",
    )
  }>${props.content}</div>`;
}
