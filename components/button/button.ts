import { type Html, html } from "@tundralibs/rapid/ui";
import { inline } from "../../shared/inline.ts";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon } from "../../shared/icons.ts";
import { resolveLabels } from "../../shared/labels.ts";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "subtle"
  | "ghost"
  | "accent"
  | "danger";
export type ButtonSize = "sm" | "md" | "lg";

export type ButtonProps = {
  id?: string;
  label?: string | Html;
  iconStart?: Html;
  iconEnd?: Html;
  /** No visible label — pass an accessible name via `attrs["aria-label"]`. */
  iconOnly?: boolean;
  variant?: ButtonVariant;
  size?: ButtonSize;
  type?: "button" | "submit" | "reset";
  href?: string;
  disabled?: boolean;
  loading?: boolean;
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
   * the button never changes width, and the outcome is announced through
   * the toast region. Without the runtime nothing fills: it is a plain
   * button. Scripts doing their own work call `uiButton.progress()` and
   * `uiButton.state(button, "done" | "failed")`.
   */
  progress?: boolean;
  /** Built-in text; see `ButtonLabels`. */
  labels?: Partial<ButtonLabels>;
  attrs?: Attrs;
};

/** The text a `Button` prints of its own. */
export type ButtonLabels = {
  /** Read after the label of a `hold` button (visually hidden). @default "press and hold to confirm" */
  hold: string;
  /** What a `progress` button says, with a tick, once its request succeeded. @default "Done" */
  done: string;
  /** What a `progress` button says once its request failed. @default "Failed" */
  failed: string;
};

/** English defaults of `ButtonLabels`. */
export const BUTTON_LABELS: ButtonLabels = { hold: "press and hold to confirm", done: "Done", failed: "Failed" };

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

export function Button(props: ButtonProps): Html {
  const className = cx(
    "btn",
    VARIANT_CLASS[props.variant ?? "primary"],
    SIZE_CLASS[props.size ?? "md"],
    props.iconOnly && "btn--icon",
    props.block && "btn--block",
    props.loading && "btn--loading",
    Boolean(props.hold) && "btn--hold",
    props.progress && "btn--progress",
  );

  const l = resolveLabels(BUTTON_LABELS, props.labels);
  let content = html`${props.iconStart}${props.label}${props.iconEnd}`;
  const hold = Boolean(props.hold) &&
    html`<span class="btn__hold" aria-hidden="true">${content}</span><span class="sr-only">, ${l.hold}</span>`;
  // Progress: the label and its two outcomes share one grid cell; CSS
  // shows the one named by `data-button-state` (button.js).
  const progress = props.progress && html`<span class="btn__progress" aria-hidden="true"></span>`;
  if (props.progress) {
    const size = props.size === "lg" ? 16 : 14;
    content = html`
      <span class="btn__face">${content}</span><span
        class="btn__outcome btn__outcome--done">${drawnTick(size)}${props.iconOnly ? "" : l.done}</span><span
        class="btn__outcome btn__outcome--failed">${Icon("x", { size })}${props.iconOnly ? "" : l.failed}</span>
    `;
  }
  const inner = hold || progress ? html`${content}${hold}${progress}` : content;

  if (props.href && !props.disabled) {
    const attrs: Attrs = mergeAttrs(props.attrs, {
      id: props.id,
      href: props.href,
    });
    return inline(html`<a${classAttrs(className, attrs)}>${inner}</a>`);
  }

  const attrs: Attrs = mergeAttrs(props.attrs, {
    id: props.id,
    disabled: props.disabled ? "" : undefined,
    "aria-busy": props.loading ? "true" : undefined,
    "data-hold-confirm": props.hold ? String(props.hold === true ? 1200 : props.hold) : undefined,
    "data-button-progress": props.progress ? "" : undefined,
    "data-label-done": props.progress ? l.done : undefined,
    "data-label-failed": props.progress ? l.failed : undefined,
  });

  return inline(html`
    <button type="${props.type ?? "button"}" ${classAttrs(className, attrs)}>${inner}</button>
  `);
}

/** Buttons fused into one segmented control (e.g. "Export" + a caret). */
export function ButtonGroup(props: { buttons: Html[]; attrs?: Attrs }): Html {
  return inline(html`
    <span ${classAttrs("btn-group", props.attrs ?? {})}>${props.buttons}</span>
  `);
}

/** The words a `CopyButton` prints of its own. */
export type CopyButtonLabels = {
  /** The visible text, and the accessible name of an icon-only button. @default "Copy" */
  copy: string;
  /** Shown for two seconds after a copy, and announced. @default "Copied" */
  copied: string;
};

/** English defaults of {@link CopyButtonLabels}. */
export const COPY_BUTTON_LABELS: CopyButtonLabels = { copy: "Copy", copied: "Copied" };

export type CopyButtonProps = {
  id?: string;
  /** The text copied. */
  value: string;
  /**
   * The visible text. `false`: icon-only — the copy icon turns into a check
   * for two seconds, and `ariaLabel` names the button. @default `labels.copy`, "Copy"
   */
  label?: string | false;
  /**
   * Shown for two seconds after a copy. Deprecated: use `labels.copied`.
   * @deprecated Use `labels.copied`.
   */
  doneLabel?: string;
  /** Built-in text, any subset replaced (see {@link CopyButtonLabels}). */
  labels?: Partial<CopyButtonLabels>;
  /** Leading icon. @default the copy icon */
  icon?: Html | false;
  variant?: ButtonVariant;
  /** @default "sm" */
  size?: ButtonSize;
  /** Accessible name when the label alone is not enough ("Copy short link"); an icon-only button falls back to `labels.copy`. */
  ariaLabel?: string;
  attrs?: Attrs;
};

/**
 * A button that copies `value` to the clipboard (shared/js/copy.js) and
 * says so: for two seconds its copy icon shrinks away while a tick draws
 * itself in its place and its label turns into `labels.copied`; then both
 * ease back. The two labels share one grid cell, so the button keeps one
 * width. The change is announced through the toast region. Under reduced
 * motion the icon and the label simply swap. Without script it is an
 * inert button — pair it with the visible text it copies.
 */
export function CopyButton(props: CopyButtonProps): Html {
  const l = resolveLabels(COPY_BUTTON_LABELS, props.labels, { copied: props.doneLabel });
  const done = l.copied;
  const iconOnly = props.label === false;
  const size = iconOnly ? 15 : 14;
  const glyph = props.icon === false ? undefined : props.icon || Icon("copy", { size });
  // The icon and the tick that replaces it share one cell.
  const icon = glyph &&
    html`<span class="btn__copy-icon" aria-hidden="true"><span class="btn__copy-glyph">${glyph}</span>${
      drawnTick(size)
    }</span>`;
  const attrs = mergeAttrs(props.attrs, {
    class: cx("btn--copy", props.attrs?.class),
    "data-copy": props.value,
    "data-copy-announce": done,
    "aria-label": iconOnly ? props.ariaLabel ?? l.copy : props.ariaLabel,
  });
  if (iconOnly) {
    return Button({
      id: props.id,
      iconOnly: true,
      label: icon || drawnTick(size),
      variant: props.variant ?? "ghost",
      size: props.size ?? "sm",
      attrs,
    });
  }
  // With no icon to turn into it, the tick leads the "Copied" twin.
  const label = html`
    ${icon}<span
      class="btn__copy-text"><span class="btn__copy-label" data-copy-label>${props.label ??
        l.copy}</span><span class="btn__copy-done" data-copy-done>${glyph ? "" : drawnTick(size)}${done}</span></span>
  `;
  return Button({
    id: props.id,
    label,
    variant: props.variant ?? "outline",
    size: props.size ?? "sm",
    attrs,
  });
}
