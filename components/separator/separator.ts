import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";

export type SeparatorOrientation = "horizontal" | "vertical";

export type SeparatorProps = {
  /**
   * Text set into the rule ("or", "Today"). A `separator` role hides its
   * children from assistive technology, so a string label is also the
   * rule's `aria-label`; for markup, say it in `ariaLabel`.
   */
  label?: string | Html;
  /** Accessible name of the rule. @default `label` when it is a string */
  ariaLabel?: string;
  /** `vertical` draws an upright rule, for between things in a row. @default "horizontal" */
  orientation?: SeparatorOrientation;
  /** Purely visual: `aria-hidden` instead of `role="separator"`. */
  decorative?: boolean;
  /**
   * A soft light travels along the rule from the reading start, then rests;
   * a label lights up as it passes (a masked, `aria-hidden` lit copy drawn
   * over the rule). Horizontal only; off under reduced motion, in forced
   * colours and on paper. Tune with `--separator-beam-color` (the lit rule),
   * `--separator-beam-text` (the lit label) and `--separator-beam-duration`.
   */
  beam?: boolean;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/**
 * A rule, optionally with a label in it; vertical for toolbars. It has no
 * outer margin: the parent's gap spaces it (`.stack`, `.cluster`, a
 * Toolbar), or a class of the page's own in `attrs.class`.
 */
export function Separator(props: SeparatorProps): Html {
  const vertical = props.orientation === "vertical";
  const attrs = classAttrs(
    "separator",
    mergeAttrs(props.attrs, {
      role: props.decorative ? undefined : "separator",
      "aria-orientation": props.decorative || !vertical ? undefined : "vertical",
      "aria-hidden": props.decorative ? "true" : undefined,
      "aria-label": props.decorative
        ? undefined
        : props.ariaLabel ?? (typeof props.label === "string" ? props.label : undefined),
    }),
    vertical && "separator--vertical",
    props.label && "separator--labelled",
    props.beam && !vertical && "separator--beam",
  );
  const beam = props.beam && !vertical
    ? html`<span class="separator__beam" aria-hidden="true">${
      props.label ? html`<span class="separator__label separator__beam-label">${props.label}</span>` : ""
    }</span>`
    : "";
  return html`<div${attrs}>${props.label && html`<span class="separator__label">${props.label}</span>`}${beam}</div>`;
}
