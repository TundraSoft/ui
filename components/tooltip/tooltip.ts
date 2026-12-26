import { type Html, html } from "@tundralibs/rapid/ui";
import { inline } from "../../shared/inline.ts";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";
import { Icon, type IconName } from "../../shared/icons.ts";
import { resolveLabels } from "../../shared/labels.ts";

/** Where a bubble sits relative to its trigger; it flips when there is no room. */
export type TooltipSide = "top" | "bottom" | "start" | "end";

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
  /** Which side of the button the bubble opens on; it flips where there is no room. @default "top" */
  side?: TooltipSide;
  /** Hover delay before it shows, in ms (focus shows at once). @default 0 */
  delay?: number;
  /** The button's glyph: a kit icon name or your own `Html`. @default "info" */
  icon?: IconName | Html;
  /** Name of the button — say what it explains ("About the click count"). @default `labels.info` */
  ariaLabel?: string;
  /** Built-in text, any subset replaced — see {@link InfoTipLabels}. */
  labels?: Partial<InfoTipLabels>;
  /** Attributes on the button; a `class` merges with its own. */
  buttonAttrs?: Attrs;
  /** Attributes on the wrapper; a `class` merges with its own. */
  attrs?: Attrs;
};

/**
 * An (i) beside a label or a figure that explains it: a small icon button
 * with its own bubble (`role="tooltip"`, rich `Html` allowed). Hover or
 * keyboard focus shows the bubble, a mouse click keeps it, a tap toggles
 * it (a phone has no hover); the pointer can move onto the bubble to read it, and Escape
 * hides it (WCAG 1.4.13). The button is a real `<button type="button">`,
 * so it never submits a form around it, and it is described by the
 * bubble, so a screen reader reads the explanation with its name. Without
 * JS the bubble still appears on hover and focus, from CSS alone.
 *
 * For a short label on any other element (an icon button's name shown on
 * hover) use {@link tipAttrs}: there is one tooltip mechanism, and these
 * are its two forms.
 */
export function InfoTip(props: InfoTipProps): Html {
  const l = resolveLabels(INFO_TIP_LABELS, props.labels);
  const side = props.side ?? "top";
  const glyph = props.icon === undefined
    ? Icon("info", { size: 14 })
    : typeof props.icon === "string"
    ? Icon(props.icon, { size: 14 })
    : props.icon;
  const button = classAttrs(
    "info-tip__button",
    mergeAttrs(props.buttonAttrs, {
      type: "button",
      "aria-label": props.ariaLabel ?? l.info,
      "aria-describedby": props.id,
    }),
  );
  const root = classAttrs(
    "tooltip info-tip",
    mergeAttrs(props.attrs, {
      "data-tooltip": "",
      "data-tooltip-side": side,
      "data-tooltip-delay": String(props.delay ?? 0),
    }),
    side !== "top" && `tooltip--${side}`,
  );
  return inline(
    html`<span${root}><button ${button}>${glyph}</button><span class="tooltip__content" role="tooltip" id="${props.id}">${props.content}</span></span>`,
  );
}

/**
 * A tooltip on any element: `data-tip` (+ `data-tip-side`) for one shared
 * bubble that tooltip.js shows on hover and keyboard focus (hoverable,
 * Escape hides it). For an element that already carries its name (text,
 * `aria-label` or an `.sr-only` label) and wants it shown on hover too —
 * an icon button, a truncated cell — the bubble is visual only and adds
 * nothing to the accessible name. To explain something with more than a
 * name, use {@link InfoTip}.
 */
export function tipAttrs(text: string, side?: TooltipSide): Attrs {
  return { "data-tip": text, "data-tip-side": side && side !== "top" ? side : undefined };
}
