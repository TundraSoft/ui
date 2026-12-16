import { type Html, html } from "@tundralibs/rapid/ui";
import { inline } from "../../shared/inline.ts";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon } from "../../shared/icons.ts";
import { resolveLabels } from "../../shared/labels.ts";

/** Where the bubble sits relative to the trigger; it flips when there is no room. */
export type TooltipSide = "top" | "bottom" | "start" | "end";

export type TooltipProps = {
  /** Build the trigger's own `attrs.aria-describedby` from this same id. */
  id: string;
  trigger: string | Html;
  content: string | Html;
  /** @default "top" */
  side?: TooltipSide;
  /** Hover delay before it shows, in ms (focus shows at once). @default 150 */
  delay?: number;
  attrs?: Attrs;
};

/**
 * A short label on hover or focus. tooltip.js places the bubble in the
 * viewport (flipping to the other side when there is no room, the text
 * wrapping at a readable measure) and shows it after `delay`; a tap
 * toggles it on touch. Without JS the bubble still appears on hover and
 * focus, from CSS alone, above the trigger.
 */
export function Tooltip(props: TooltipProps): Html {
  const side = props.side ?? "top";
  const rootAttrs = classAttrs(
    "tooltip",
    mergeAttrs(props.attrs, {
      "data-tooltip": "",
      "data-tooltip-side": side,
      "data-tooltip-delay": props.delay === undefined ? undefined : String(props.delay),
    }),
    side !== "top" && `tooltip--${side}`,
  );
  const content = html`<span class="tooltip__content" role="tooltip" id="${props.id}">${props.content}</span>`;
  return inline(html`<span${rootAttrs}>${props.trigger}${content}</span>`);
}

/** The text `InfoTip` prints of its own. */
export type InfoTipLabels = {
  /** The (i) button's accessible name, when `ariaLabel` is not given. @default "More information" */
  info: string;
};

/** English defaults of {@link InfoTipLabels}. */
export const INFO_TIP_LABELS: InfoTipLabels = { info: "More information" };

export type InfoTipProps = {
  /** The bubble's id; the button is described by it. */
  id: string;
  /** What the (i) explains: a sentence or two. */
  content: string | Html;
  /** @default "top" */
  side?: TooltipSide;
  /** Name of the button — say what it explains ("About the click count"). @default `labels.info` */
  ariaLabel?: string;
  /** Built-in text, any subset replaced — see {@link InfoTipLabels}. */
  labels?: Partial<InfoTipLabels>;
  attrs?: Attrs;
};

/**
 * An (i) beside a label or a figure that explains it: a small icon button
 * holding a {@link Tooltip}. Hover or keyboard focus shows the bubble, a
 * tap toggles it (a phone has no hover), Escape hides it. The button is a
 * real `<button type="button">`, so it never submits a form around it, and
 * it is described by the bubble, so a screen reader reads the explanation
 * with its name.
 */
export function InfoTip(props: InfoTipProps): Html {
  const l = resolveLabels(INFO_TIP_LABELS, props.labels);
  const trigger = html`
    <button type="button" class="info-tip__button" aria-label="${props.ariaLabel ??
      l.info}"
      aria-describedby="${props.id}">${Icon("info", { size: 14 })}</button>
  `;
  return Tooltip({
    id: props.id,
    trigger,
    content: props.content,
    side: props.side,
    delay: 0,
    attrs: mergeAttrs(props.attrs, { class: cx("info-tip", props.attrs?.class) }),
  });
}

/**
 * The attributes of the light tooltip: `data-tip` (+ `data-tip-side`) for
 * one shared bubble that tooltip.js shows on hover and keyboard focus. For
 * an icon button that already carries its name (`aria-label` or an
 * `.sr-only` label) and wants the name shown on hover too — the bubble is
 * visual only and adds nothing to the accessible name.
 */
export function tipAttrs(text: string, side?: TooltipSide): Attrs {
  return { "data-tip": text, "data-tip-side": side && side !== "top" ? side : undefined };
}
