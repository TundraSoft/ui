import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { resolveLabels } from "../../shared/labels.ts";

export type BadgeVariant =
  | "neutral"
  | "primary"
  | "accent"
  | "success"
  | "warning"
  | "danger"
  | "info"
  /** Monospace, for versions / ids / codes. */
  | "code";

const VARIANT_CLASS: Record<BadgeVariant, string> = {
  neutral: "badge--neutral",
  primary: "badge--primary",
  accent: "badge--accent",
  success: "badge--success",
  warning: "badge--warning",
  danger: "badge--danger",
  info: "badge--info",
  code: "badge--code",
};

export function Badge(
  props: {
    label: string | Html;
    variant?: BadgeVariant;
    /** Leading status dot — reads as "live state", not just a label. */
    dot?: boolean;
    attrs?: Attrs;
  },
): Html {
  const className = cx("badge", VARIANT_CLASS[props.variant ?? "neutral"]);
  return html`<span${classAttrs(className, props.attrs)}>${
    props.dot && html`<span class="badge__dot" aria-hidden="true"></span>`
  }${props.label}</span>`;
}

/** The words a `Chip` prints of its own. */
export type ChipLabels = {
  /** Accessible name of the remove button; `{name}` is the chip's label (empty when it is markup). @default "Remove {name}" */
  remove: string;
};

/** English defaults of {@link ChipLabels}. */
export const CHIP_LABELS: ChipLabels = { remove: "Remove {name}" };

export function Chip(
  props: {
    label: string | Html;
    removable?: boolean;
    /** Display-only: no hover/active affordance. */
    static?: boolean;
    /** Built-in text, any subset replaced (see {@link ChipLabels}). */
    labels?: Partial<ChipLabels>;
    attrs?: Attrs;
  },
): Html {
  const l = resolveLabels(CHIP_LABELS, props.labels);
  const name = typeof props.label === "string" ? props.label : "";
  const attrs: Attrs = mergeAttrs(props.attrs, {
    "data-dismissible": props.removable ? "" : undefined,
  });
  return html`<span${
    classAttrs("chip", attrs, props.static && "chip--static", props.removable && "chip--removable")
  }>${props.label}${
    props.removable &&
    html`<button type="button" class="chip__remove" data-dismiss aria-label="${
      l.remove.replace("{name}", () => name)
    }">&times;</button>`
  }</span>`;
}
