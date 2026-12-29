import { type Html, html } from "@tundralibs/rapid/ui";
import { inline } from "../../shared/inline.ts";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon, type IconName, iconOf } from "../../shared/icons.ts";
import { labelAttrs, resolveLabels } from "../../shared/labels.ts";
import type { IconSlot } from "../../shared/vocabulary.ts";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "subtle"
  | "ghost"
  | "accent"
  | "danger";
export type ButtonSize = "sm" | "md" | "lg";

/** The variants quiet enough to carry a {@link ButtonTone}. */
export type ButtonQuietVariant = "ghost" | "outline" | "subtle";

/** What a quiet button means, drawn as its colour. */
export type ButtonTone = "danger";

/** A `tone` needs a quiet `variant`; the others colour themselves. */
export type ButtonProps = {
  /**
   * The id of the button, or of the link with `href`; with `hold` it also names
   * the hidden hint (`<id>-hold-hint`).
   */
  id?: string;
  /** The button's text or markup; with `iconOnly` it is for screen readers only. */
  label?: string | Html;
  /**
   * Before the label: markup, or an icon by name — built in or added with
   * `registerIcons()` — drawn at the button's size (14 / 16 / 18px).
   */
  iconStart?: Html | IconName;
  /** After the label; as `iconStart`. */
  iconEnd?: Html | IconName;
  /**
   * A square icon button: the icon is `iconStart` (or `iconEnd`), and
   * `label` is kept for screen readers only (visually hidden) — it is the
   * button's name unless `ariaLabel` is given.
   */
  iconOnly?: boolean;
  /**
   * The accessible name, when the visible label is not enough or there is
   * none (an icon-only button). Wins over `attrs["aria-label"]`.
   */
  ariaLabel?: string;
  /** The button's look, its colour and weight. @default "primary" */
  variant?: ButtonVariant;
  /**
   * `"danger"` on a `ghost`, `outline` or `subtle` button: danger text, and
   * the soft danger ground under the pointer. For a destructive action that
   * is one of several (Remove beside Edit, a row's icon button). The one a
   * dialog or a danger zone is about is `variant: "danger"`, a filled button.
   */
  tone?: ButtonTone;
  /** The height, padding and type size, and the size of an icon named by string. @default "md" */
  size?: ButtonSize;
  /**
   * The `<button>`'s `type`; `attrs.type` applies when this is unset. A link
   * (`href`) has none. @default "button"
   */
  type?: "button" | "submit" | "reset";
  /**
   * Renders a link to this URL instead of a `<button>`, so `type`, `hold` and
   * `progress` do nothing. A `disabled` one renders as a disabled `<button>`.
   */
  href?: string;
  /** Disables the button; with `href` it is rendered as a disabled `<button>`, since a link cannot be disabled. */
  disabled?: boolean;
  /**
   * Busy: a spinner over the label, which stays (transparent) so the width
   * does not change. The button is `aria-disabled` and `aria-busy`, a
   * click or key press on it does nothing (button.js stops it in the
   * capture phase — no second submit), and `labels.loading` is read after
   * its name. It keeps its variant's colours.
   */
  loading?: boolean;
  /** Fills the container's width. */
  block?: boolean;
  /**
   * Press and hold to confirm: a fill sweeps across while the button is
   * held (pointer, Space or Enter) and the click goes through only when it
   * is full; letting go early cancels. A number is the hold in ms. @default 1200
   * A click from assistive technology (no key or pointer down) goes
   * straight through — pair a destructive one with `data-confirm` if it
   * must still ask. Without the script it is a plain button.
   */
  hold?: boolean | number;
  /**
   * The button shows the progress of the request it starts — the submit of
   * its `form[data-action]`, or its own `data-action` — as a bar along its
   * bottom edge, filled from rAPId's `rapid:progress` (an upload) and
   * indeterminate while the total is unknown. When the reply lands it pops
   * and shows `labels.done` with a tick that draws itself for a moment,
   * then its own label again; a failed request (`rapid:error`, a 4xx/5xx)
   * shows `labels.failed` instead. The three faces share one grid cell, so
   * the button never changes width, and the outcome is announced to screen
   * readers. Without the runtime nothing fills: it is a plain
   * button. Scripts doing their own work call `uiButton.progress()` and
   * `uiButton.state(button, "done" | "failed")`.
   */
  progress?: boolean;
  /** Built-in text; see `ButtonLabels`. */
  labels?: Partial<ButtonLabels>;
  /** Extra attributes on the `<button>` or `<a>`; a `class` merges, and the button's own attributes win. */
  attrs?: Attrs;
} & ({ variant?: ButtonVariant; tone?: undefined } | { variant: ButtonQuietVariant; tone?: ButtonTone });

/** The text a `Button` prints of its own. */
export type ButtonLabels = {
  /**
   * The description of a `hold` button (`aria-describedby`, visually
   * hidden; not part of its name). @default "Press and hold to confirm"
   */
  hold: string;
  /** Read after the name of a `loading` button (visually hidden). @default "Loading…" */
  loading: string;
  /** What a `progress` button says, with a tick, once its request succeeded. @default "Done" */
  done: string;
  /** What a `progress` button says once its request failed. @default "Failed" */
  failed: string;
};

/** English defaults of `ButtonLabels`. */
export const BUTTON_LABELS: ButtonLabels = {
  hold: "Press and hold to confirm",
  loading: "Loading…",
  done: "Done",
  failed: "Failed",
};

/** A tick drawn by CSS (`stroke-dashoffset` over a `pathLength` of 1). */
const drawnTick = (size: number): Html =>
  html`
    <svg class="btn__tick" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <polyline points="20 6 9 17 4 12" pathLength="1" />
    </svg>
  `;

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  primary: "",
  secondary: "btn--secondary",
  outline: "btn--outline",
  subtle: "btn--subtle",
  ghost: "btn--ghost",
  accent: "btn--accent",
  danger: "btn--danger",
};

const SIZE_CLASS: Record<ButtonSize, string> = {
  sm: "btn--sm",
  md: "",
  lg: "btn--lg",
};

/**
 * A button, or with `href` a link that looks like one. Variants, three sizes,
 * icons on either side or alone, a loading state, press-and-hold to confirm
 * and the progress of its own request.
 */
export function Button(props: ButtonProps): Html {
  const isLink = Boolean(props.href) && !props.disabled;
  // A link goes somewhere: it is not held, and it starts no request to follow.
  const hold = !isLink && props.hold;
  const progress = !isLink && props.progress;
  const className = cx(
    "btn",
    VARIANT_CLASS[props.variant ?? "primary"],
    props.tone && `btn--tone-${props.tone}`,
    SIZE_CLASS[props.size ?? "md"],
    props.iconOnly && "btn--icon",
    props.block && "btn--block",
    props.loading && "btn--loading",
    Boolean(hold) && "btn--hold",
    progress && "btn--progress",
  );

  const l = resolveLabels(BUTTON_LABELS, props.labels);
  // Icon-only: the label is for screen readers.
  const label = props.iconOnly && props.label !== undefined
    ? html`<span class="sr-only">${props.label}</span>`
    : props.label;
  const iconSize = props.size === "sm" ? 14 : props.size === "lg" ? 18 : 16;
  const start = props.iconStart === undefined ? undefined : iconOf(props.iconStart, iconSize);
  const end = props.iconEnd === undefined ? undefined : iconOf(props.iconEnd, iconSize);
  let content = html`${start}${label}${end}`;
  // The hint describes the button (aria-describedby) and is no part of its
  // name: `hidden` content is left out of a name computed from content.
  // With an id it is wired here; otherwise button.js gives the hint an id.
  const hintId = hold && props.id ? `${props.id}-hold-hint` : undefined;
  const holdMarkup = Boolean(hold) &&
    html`
      <span class="btn__hold" aria-hidden="true">${content}</span><span class="btn__hold-hint" ${renderAttrs({
        id: hintId,
      })} data-hold-hint
        hidden>${l.hold}</span>
    `;
  // Progress: the label and its two outcomes share one grid cell; CSS
  // shows the one named by `data-button-state` (button.js).
  const progressMarkup = progress && html`<span class="btn__progress" aria-hidden="true"></span>`;
  if (progress) {
    const size = props.size === "lg" ? 16 : 14;
    content = html`
      <span class="btn__face">${content}</span><span
        class="btn__outcome btn__outcome--done">${drawnTick(size)}${props.iconOnly ? "" : l.done}</span><span
        class="btn__outcome btn__outcome--failed">${Icon("x", { size })}${props.iconOnly ? "" : l.failed}</span>
    `;
  }
  const busy = props.loading && html`<span class="sr-only btn__busy">, ${l.loading}</span>`;
  const inner = holdMarkup || progressMarkup || busy ? html`${content}${holdMarkup}${progressMarkup}${busy}` : content;
  const describedBy = hintId ? [props.attrs?.["aria-describedby"], hintId].filter(Boolean).join(" ") : undefined;
  const loading = props.loading ? { "aria-disabled": "true", "aria-busy": "true" } : {};

  if (isLink) {
    const attrs: Attrs = mergeAttrs(props.attrs, {
      id: props.id,
      href: props.href,
      "aria-label": props.ariaLabel,
      ...loading,
    });
    return inline(html`<a${classAttrs(className, attrs)}>${inner}</a>`);
  }

  const { type, ...given } = props.attrs ?? {};
  const attrs: Attrs = mergeAttrs(given, {
    id: props.id,
    disabled: props.disabled ? "" : undefined,
    "aria-label": props.ariaLabel,
    "aria-describedby": describedBy,
    ...loading,
    "data-hold-confirm": hold ? String(hold === true ? 1200 : hold) : undefined,
    "data-button-progress": progress ? "" : undefined,
    "data-label-done": progress ? l.done : undefined,
    "data-label-failed": progress ? l.failed : undefined,
  });

  return inline(html`
    <button type="${props.type ?? type ?? "button"}" ${classAttrs(className, attrs)}>${inner}</button>
  `);
}

/** How a `ButtonGroup` lays its buttons out. */
export type ButtonGroupOrientation = "horizontal" | "vertical";

export type ButtonGroupProps = {
  /** The rendered buttons, fused in this order. */
  buttons: Html[];
  /** Names the group (`role="group"`): say what the buttons act on ("Text alignment"). */
  ariaLabel?: string;
  /** Sizes every `.btn` in the group (their own size classes are overridden). */
  size?: ButtonSize;
  /** `"vertical"`: stacked, fused top to bottom. @default "horizontal" */
  orientation?: ButtonGroupOrientation;
  /** Extra attributes on the group; a `class` merges, and `role` and a set `aria-label` win. */
  attrs?: Attrs;
};

/**
 * Buttons fused into one segmented control (e.g. "Export" + a caret). It
 * is a `role="group"`; give it an `ariaLabel` when the buttons alone do
 * not say what they act on.
 */
export function ButtonGroup(props: ButtonGroupProps): Html {
  const attrs = mergeAttrs(props.attrs, {
    role: "group",
    "aria-label": props.ariaLabel,
  });
  return inline(html`
    <span ${classAttrs(
      "btn-group",
      attrs,
      props.size && props.size !== "md" && `btn-group--${props.size}`,
      props.orientation === "vertical" && "btn-group--vertical",
    )}>${props.buttons}</span>
  `);
}

/** The words a `CopyButton` prints of its own. */
export type CopyButtonLabels = {
  /** The visible text, and the accessible name of an icon-only button. @default "Copy" */
  copy: string;
  /** Shown for two seconds after a copy, and announced. @default "Copied" */
  copied: string;
  /** Shown for two seconds, and announced at once, when the browser refused the copy. @default "Could not copy." */
  failed: string;
};

/** English defaults of {@link CopyButtonLabels}. */
export const COPY_BUTTON_LABELS: CopyButtonLabels = {
  copy: "Copy",
  copied: "Copied",
  failed: "Could not copy.",
};

export type CopyButtonProps = {
  /** The button's id. */
  id?: string;
  /** The text copied. */
  value: string;
  /** The text, visible unless `iconOnly`. @default `labels.copy`, "Copy" */
  label?: string;
  /**
   * Icon-only: the copy icon turns into a check for two seconds; `label`
   * (or `ariaLabel`) names the button for screen readers.
   */
  iconOnly?: boolean;
  /** Built-in text, any subset replaced (see {@link CopyButtonLabels}). */
  labels?: Partial<CopyButtonLabels>;
  /** Leading icon, by name or markup; `false` for none (not with `iconOnly`). @default the copy icon */
  icon?: IconSlot | false;
  /** The button's look. @default "outline", or "ghost" with `iconOnly` */
  variant?: ButtonVariant;
  /** The button's size, as `ButtonProps.size`. @default "sm" */
  size?: ButtonSize;
  /** Accessible name when the label alone is not enough ("Copy short link"). */
  ariaLabel?: string;
  /** Extra attributes on the button; a `class` merges. */
  attrs?: Attrs;
};

/**
 * A button that copies `value` to the clipboard (shared/js/copy.js) and
 * says so: for two seconds its copy icon shrinks away while a tick draws
 * itself in its place and its label turns into `labels.copied`; then both
 * ease back. The two labels share one grid cell, so the button keeps one
 * width. The change is announced to screen readers. When the browser
 * refuses the copy, the button shows a cross and `labels.failed` in the
 * danger colour instead (and `copy:error` fires). Under reduced motion the
 * icon and the label simply swap. Without script it is an
 * inert button — pair it with the visible text it copies.
 */
export function CopyButton(props: CopyButtonProps): Html {
  const l = resolveLabels(COPY_BUTTON_LABELS, props.labels);
  const done = l.copied;
  const iconOnly = Boolean(props.iconOnly);
  const size = iconOnly ? 15 : 14;
  const glyph = props.icon === false ? undefined : iconOf(props.icon ?? "copy", size);
  const cross = html`<span class="btn__copy-cross">${Icon("x", { size })}</span>`;
  // The icon, the tick and the cross that replace it share one cell.
  const icon = glyph &&
    html`
      <span class="btn__copy-icon"
        aria-hidden="true"><span class="btn__copy-glyph">${glyph}</span>${drawnTick(size)}${cross}</span>
    `;
  const attrs = mergeAttrs(props.attrs, {
    class: cx("btn--copy", props.attrs?.class),
    "data-copy": props.value,
    "data-copy-announce": done,
    ...labelAttrs({ failed: l.failed }),
  });
  if (iconOnly) {
    return Button({
      id: props.id,
      iconOnly: true,
      iconStart: icon || drawnTick(size),
      label: props.label ?? l.copy,
      ariaLabel: props.ariaLabel,
      variant: props.variant ?? "ghost",
      size: props.size ?? "sm",
      attrs,
    });
  }
  // With no icon to turn into it, the tick leads the "Copied" twin.
  const label = html`
    ${icon}<span
      class="btn__copy-text"><span class="btn__copy-label" data-copy-label>${props.label ??
        l.copy}</span><span class="btn__copy-done" data-copy-done>${glyph
        ? ""
        : drawnTick(size)}${done}</span><span class="btn__copy-failed" data-copy-error>${glyph ? "" : cross}${l
        .failed}</span></span>
  `;
  return Button({
    id: props.id,
    label,
    ariaLabel: props.ariaLabel,
    variant: props.variant ?? "outline",
    size: props.size ?? "sm",
    attrs,
  });
}
