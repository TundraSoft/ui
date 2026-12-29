import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { inline } from "../../shared/inline.ts";
import { resolveLabels } from "../../shared/labels.ts";

/**
 * What the mark says: done, failed or a warning (a tick, a cross, an
 * exclamation mark). A result is one of these three, so the kit's other
 * tones have no glyph here.
 */
export type StatusMarkTone = "success" | "danger" | "warning";

/** How big the mark is drawn: 1.5rem, 2rem, 3rem or 4.5rem across. `sm-md` suits a row or a card's heading. */
export type StatusMarkSize = "sm" | "sm-md" | "md" | "lg";

/** What a `danger` mark draws in its ring: a cross, or an exclamation mark. */
export type StatusMarkGlyph = "cross" | "alert";

/** The words a `StatusMark` says of its own: its accessible name per tone. */
export type StatusMarkLabels = {
  /** The mark's accessible name when `tone` is `success`. @default "Done" */
  success: string;
  /** The mark's accessible name when `tone` is `danger`. @default "Failed" */
  danger: string;
  /** The mark's accessible name when `tone` is `warning`. @default "Warning" */
  warning: string;
};

/** English defaults of {@link StatusMarkLabels}. */
export const STATUS_MARK_LABELS: StatusMarkLabels = {
  success: "Done",
  danger: "Failed",
  warning: "Warning",
};

export type StatusMarkProps = {
  /** The result it shows, which picks the glyph and its colour (see {@link StatusMarkTone}). */
  tone: StatusMarkTone;
  /** How big the mark is, see {@link StatusMarkSize}. @default "md" */
  size?: StatusMarkSize;
  /**
   * The glyph of a `danger` mark. `cross` says it failed; `alert` (an
   * exclamation mark) that something is wrong and wants a person: a payment
   * overdue, a certificate about to lapse. The other tones have one glyph.
   * Give such a mark an `ariaLabel`: its name is still `labels.danger`.
   * @default "cross"
   */
  glyph?: StatusMarkGlyph;
  /** A line under the mark ("Payment sent"). */
  caption?: string | Html;
  /**
   * Draw the mark when it comes into view (the ring, then the glyph, then
   * a small settle). `false`: it is simply there. @default true
   */
  draw?: boolean;
  /** The mark's accessible name. @default `labels[tone]` */
  ariaLabel?: string;
  /** Built-in text, any subset replaced (see {@link StatusMarkLabels}). */
  labels?: Partial<StatusMarkLabels>;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/** The glyph strokes inside the ring, on a 52-unit box. */
const GLYPHS: Record<StatusMarkTone, string[]> = {
  success: ["M15.5 27l7 7 14-15"],
  danger: ["M18.5 18.5l15 15", "M33.5 18.5l-15 15"],
  warning: ["M26 14.5v13", "M26 36.5v.5"],
};

/**
 * A result drawn in strokes: a tick in a ring for done, a cross for a
 * failure, an exclamation mark for a warning. With the script it draws
 * itself when it first comes into view — and so whenever a swap brings
 * one in (the reply to a payment, an import, a check) — ring first, then
 * the glyph, then a small settle; `uiStatusMark.draw(el)` replays it. Without
 * the script, under reduced motion and in print it is simply drawn.
 * The tone is in the glyph's shape as well as its colour, so forced
 * colours (one colour) still tell them apart.
 */
export function StatusMark(props: StatusMarkProps): Html {
  const l = resolveLabels(STATUS_MARK_LABELS, props.labels);
  const shape = props.tone === "danger" && props.glyph === "alert" ? "warning" : props.tone;
  const glyphs = GLYPHS[shape].map((d, i) =>
    html`<path class="${cx("status-mark__glyph", i > 0 && "status-mark__glyph--2")}" d="${d}" pathLength="1"></path>`
  );
  const svg = html`
    <svg class="status-mark__svg" viewBox="0 0 52 52" role="img" aria-label="${props.ariaLabel ?? l[props.tone]}"
      focusable="false"><circle class="status-mark__ring" cx="26" cy="26" r="23" pathLength="1"></circle>${glyphs}</svg>
  `;
  return inline(html`
    <span ${classAttrs(
      cx("status-mark", `status-mark--${props.tone}`, `status-mark--${props.size ?? "md"}`),
      mergeAttrs(props.attrs, { "data-status-mark": props.draw === false ? undefined : "" }),
    )}>${svg}${props.caption ? html`<span class="status-mark__caption">${props.caption}</span>` : ""}</span>
  `);
}
