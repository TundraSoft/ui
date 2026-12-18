import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";

export type SeparatorOrientation = "horizontal" | "vertical";
/** Space around the rule. */
export type SeparatorSpacing = "sm" | "md" | "lg";

export type SeparatorProps = {
  /** Text set into the rule ("or", "Today"). */
  label?: string | Html;
  orientation?: SeparatorOrientation;
  spacing?: SeparatorSpacing;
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
  attrs?: Attrs;
};

/** A rule, optionally with a label in it; vertical for toolbars. */
export function Separator(props: SeparatorProps): Html {
  const vertical = props.orientation === "vertical";
  const attrs = classAttrs(
    "separator",
    mergeAttrs(props.attrs, {
      role: props.decorative ? undefined : "separator",
      "aria-orientation": props.decorative || !vertical ? undefined : "vertical",
      "aria-hidden": props.decorative ? "true" : undefined,
    }),
    vertical && "separator--vertical",
    props.spacing && props.spacing !== "md" && `separator--${props.spacing}`,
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
