import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon } from "../../shared/icons.ts";
import { inline } from "../../shared/inline.ts";
import { fillLabel, resolveLabels } from "../../shared/labels.ts";
import type { Tone } from "../../shared/vocabulary.ts";

/**
 * The kit's tone vocabulary on a badge: `neutral` (the default, a quiet
 * pill), `accent` (filled with the accent), and the four status tones as
 * soft pills.
 */
export type BadgeTone = Tone;

/** A badge's size: `sm` for a dense row, `md` the default, `lg` beside a heading. */
export type BadgeSize = "sm" | "md" | "lg";

export type BadgeProps = {
  /** The text inside the pill. */
  label: string | Html;
  /** The pill's colour; see {@link BadgeTone}. @default "neutral" */
  tone?: BadgeTone;
  /** The pill's size; see {@link BadgeSize}. @default "md" */
  size?: BadgeSize;
  /** Monospace and squared off: a version, an id, a code. */
  mono?: boolean;
  /** Leading status dot — reads as "live state", not just a label. */
  dot?: boolean;
  /** Extra attributes on the badge's `<span>`; a `class` merges. */
  attrs?: Attrs;
};

/** A short label in a pill: a status, a plan, a version. */
export function Badge(props: BadgeProps): Html {
  const tone = props.tone ?? "neutral";
  const className = cx(
    "badge",
    `badge--${tone}`,
    props.size && props.size !== "md" && `badge--${props.size}`,
    props.mono && "badge--mono",
  );
  return html`<span${classAttrs(className, props.attrs)}>${
    props.dot && html`<span class="badge__dot" aria-hidden="true"></span>`
  }${props.label}</span>`;
}

/**
 * An item's `badge` slot (`Menu`, `Navbar`, `ListGroup`, `Tabs`): a string
 * or number as a `Badge` in `tone`, `Html` as it is, nothing when it is
 * unset or empty. `0` is a badge.
 */
export function badgeOf(badge: string | number | Html | undefined, tone?: BadgeTone): Html | "" {
  if (badge === undefined || badge === "") return "";
  return typeof badge === "string" || typeof badge === "number" ? Badge({ label: String(badge), tone }) : badge;
}

export type CountProps = {
  /**
   * The figure: a number (grouped, "1,204"), or text / markup already
   * written ("99+", or a visible figure plus sr-only words).
   */
  value: number | string | Html;
  /** The exact figure behind a compact one ("1,204" behind "1.2K"), as a tooltip. */
  title?: string;
  /** The pill's colour; `alert` overrides it. @default "neutral" */
  tone?: BadgeTone;
  /**
   * Needs attention: the danger fill, strong, whatever the tone — an
   * unread count, a column over its limit.
   */
  alert?: boolean;
  /** Attributes for the pill; a `class` merges. */
  attrs?: Attrs;
};

/**
 * The kit's one count pill (`.count`): a small figure beside a label — a
 * tab's or a segment's count, a menu item's, a board column's, a list
 * section's. Every component that shows a count draws this, so they read
 * as one family and a theme retunes them all at once (`--count-*`).
 */
export function Count(props: CountProps): Html {
  const value = typeof props.value === "number" ? props.value.toLocaleString("en-US") : props.value;
  return inline(html`<span${
    classAttrs(
      "count",
      mergeAttrs(props.attrs, { title: props.title }),
      props.tone && props.tone !== "neutral" && `count--${props.tone}`,
      props.alert && "count--alert",
    )
  }>${value}</span>`);
}

/** The words a `Chip` prints of its own. */
export type ChipLabels = {
  /** Accessible name of the remove button; `{name}` is the chip's name (`ariaLabel`, else its text label). @default "Remove {name}" */
  remove: string;
};

/** English defaults of {@link ChipLabels}. */
export const CHIP_LABELS: ChipLabels = { remove: "Remove {name}" };

export type ChipProps = {
  /** What the chip says. */
  label: string | Html;
  /**
   * What the chip is called in its remove button's name when `label` is
   * markup (an icon and a name) — the text a screen reader should hear.
   * @default the label, when it is text
   */
  ariaLabel?: string;
  /** Adds a remove button; a click on it takes the chip off the page. */
  removable?: boolean;
  /** Built-in text, any subset replaced (see {@link ChipLabels}). */
  labels?: Partial<ChipLabels>;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/**
 * A removable pill: a filter that is on, a picked value. It is the kit's
 * one pill of this kind — a Combobox / TagInput token draws the same
 * visual (`.chip` look, its × a 24px target) — so a filter bar and a
 * multi-select read as one family.
 */
export function Chip(props: ChipProps): Html {
  const l = resolveLabels(CHIP_LABELS, props.labels);
  const name = props.ariaLabel ?? (typeof props.label === "string" ? props.label : "");
  const attrs: Attrs = mergeAttrs(props.attrs, {
    "data-dismissible": props.removable ? "" : undefined,
  });
  return html`<span${classAttrs("chip", attrs, props.removable && "chip--removable")}>${props.label}${
    props.removable &&
    html`<button type="button" class="chip__remove" data-dismiss${
      renderAttrs({ "aria-label": fillLabel(l.remove, { name }).trim() })
    }>${Icon("x", { size: 12 })}</button>`
  }</span>`;
}
