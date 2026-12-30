import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { choiceCountAttrs } from "../../shared/choice-count.ts";
import { cx } from "../../shared/classnames.ts";
import { resolveLabels } from "../../shared/labels.ts";
import { nameAttrs } from "../form-field/form-field.ts";
import type { InputSize } from "../input/input.ts";

export type ChoiceType = "checkbox" | "radio";

export type ChoiceProps = {
  /** The native input it renders: a checkbox or a radio. */
  type: ChoiceType;
  /**
   * The input's id. `hint` and `error` need it: their ids (`<id>-hint`,
   * `<id>-error`) and the label's (`<id>-label`) derive from it, and
   * without one they are shown but not wired to the input.
   */
  id?: string;
  /** The field name; radios of one name are one set. */
  name?: string;
  /** What is submitted while checked. @default "on" (the browser's) */
  value?: string;
  /** Renders the input checked. */
  checked?: boolean;
  /** Disables the input: it cannot be changed and is not posted. */
  disabled?: boolean;
  /** The native rule: this box must be ticked, or one radio of the set picked. */
  required?: boolean;
  /** Visible label text. */
  label?: string | Html;
  /** Help text under the label; the input's description (`aria-describedby`). */
  hint?: string | Html;
  /**
   * An error message under the label (`RapidFormError.fields[name]`): it
   * takes the hint's place, joins the input's description and marks the
   * input `aria-invalid`. In a `Form({ validate })` it is cleared when the
   * box is changed, like a FormField's.
   */
  error?: string;
  /** The invalid state without a message of its own. */
  invalid?: boolean;
  /**
   * Checkbox only: the "some, not all" state. HTML has no attribute for
   * it, so the box carries `data-indeterminate` and choice.js sets the
   * property on load and after a swap; the mark goes once the box is
   * changed. Without the script the box shows as the server rendered it,
   * unchecked or checked: CSS could not tell when to stop drawing a dash,
   * and assistive technology would hear "not checked" either way.
   */
  indeterminate?: boolean;
  /**
   * Checkbox only: makes this the "select all" box of the checkboxes
   * named `selectAll` in the same form (choice.js). Checking it checks
   * them all, clearing it clears them, and it shows checked, unchecked or
   * indeterminate as they change. Do not give it that same `name`. Without
   * the script it is a plain checkbox.
   */
  selectAll?: string;
  /** The box's size and the label's type, from `--control-height-<size>` (half of it). @default "md" */
  size?: InputSize;
  /** Text shown when `required` fails, instead of the browser's wording. */
  requiredMessage?: string;
  /** Accessible name when there is no visible `label` (a table cell); wins over `label` and `labelledBy`. */
  ariaLabel?: string;
  /**
   * Id of a visible label outside the choice (a FormField passes it) →
   * `aria-labelledby`. The choice's own `label` follows it in the name.
   */
  labelledBy?: string;
  /** Id(s) of text that describes the input (a FormField's help or error), before the choice's own error and hint. */
  describedBy?: string;
  /** Extra attributes on the `<input>`; a `class` merges. */
  attrs?: Attrs;
};

const CHOICE_MARK = html`
  <span class="choice__mark"
    aria-hidden="true"><svg viewBox="0 0 16 16"><polyline class="choice__tick" points="3.5 8.5 6.6 11.4 12.5 4.8" pathLength="1"/><line class="choice__dash" x1="4" y1="8" x2="12" y2="8" pathLength="1"/></svg></span>
`;

/**
 * A native checkbox or radio inside its label. With `hint` or `error` the
 * text sits under the label and describes the input, and the label alone
 * stays its name.
 */
export function Choice(props: ChoiceProps): Html {
  const box = props.type === "checkbox";
  const invalid = Boolean(props.error) || Boolean(props.invalid);
  const described = Boolean(props.hint) || Boolean(props.error);
  const wired = described && props.id ? props.id : undefined;
  const describedBy = cx(
    props.describedBy,
    wired && props.error && `${wired}-error`,
    wired && props.hint && `${wired}-hint`,
  );
  // A FormField's label is `<id>-label`, so beside one the choice's own label is `<id>-text`.
  const labelId = props.label && props.id && (props.labelledBy ? `${props.id}-text` : wired && `${wired}-label`);
  // Without an id the two labels name the input natively (`for`, and the wrapping label).
  const labelledBy = props.labelledBy && props.label
    ? labelId && `${props.labelledBy} ${labelId}`
    : props.labelledBy ?? labelId;
  const attrs: Attrs = mergeAttrs(props.attrs, {
    id: props.id,
    name: props.name,
    value: props.value,
    checked: props.checked ? "" : undefined,
    disabled: props.disabled ? "" : undefined,
    required: props.required ? "" : undefined,
    "data-msg-required": props.required ? props.requiredMessage : undefined,
    ...nameAttrs({ ariaLabel: props.ariaLabel, labelledBy: labelledBy || undefined }, props.attrs),
    "aria-describedby": describedBy || undefined,
    "aria-invalid": invalid ? "true" : undefined,
    "data-indeterminate": box && props.indeterminate ? "" : undefined,
    "data-choice-parent": box ? props.selectAll : undefined,
  });

  // Each piece is one short template: `deno fmt` reflows a long one, and
  // the plain Choice's markup stays what it always was.
  const text = (part: "hint" | "error", content: string | Html, extra: Attrs = {}) =>
    html`<span${renderAttrs({ id: wired && `${wired}-${part}`, ...extra })}>${content}</span>`;
  const label = props.label &&
    (labelId
      ? html`<span${renderAttrs({ id: labelId, class: "choice__label" })}>${props.label}</span>`
      : html`<span class="choice__label">${props.label}</span>`);
  const error = props.error && text("error", props.error, { class: "choice__error form-field__error", role: "alert" });
  const hint = props.hint &&
    text("hint", props.hint, { class: "choice__hint form-field__help", hidden: props.error ? "" : undefined });
  const input = classAttrs("choice__input", attrs, invalid && "choice__input--invalid");
  // The drawn tick (and the indeterminate dash) for a checkbox: an SVG over
  // the box, so the stroke can draw itself in. A radio needs no mark.
  const mark = box ? CHOICE_MARK : "";

  return html`<label${
    renderAttrs({
      class: cx(
        "choice",
        described && "choice--described",
        props.size === "sm" && "choice--sm",
        props.size === "lg" && "choice--lg",
      ),
    })
  }><input type="${props.type}" ${input}>${mark}${label}${error}${hint}</label>`;
}

/** `Choice` as a checkbox. */
export function Checkbox(props: Omit<ChoiceProps, "type">): Html {
  return Choice({ ...props, type: "checkbox" });
}

/** `Choice` as a radio. */
export function Radio(props: Omit<ChoiceProps, "type" | "indeterminate" | "selectAll">): Html {
  return Choice({ ...props, type: "radio" });
}

/** The words a group of checkboxes has of its own: a `ChoiceGroup`'s, and a `ChoiceCardGroup`'s. */
export type ChoiceGroupLabels = {
  /** Reported while fewer than `min` boxes are ticked, unless `minMessage` words it; `{n}` is the number. @default "Pick at least {n}." */
  min: string;
  /** The same when `min` is 1. @default "Pick at least one." */
  minOne: string;
  /** Reported while more than `max` boxes are ticked, unless `maxMessage` words it; `{n}` is the number. @default "Pick no more than {n}." */
  max: string;
};

/** English defaults of {@link ChoiceGroupLabels}. */
export const CHOICE_GROUP_LABELS: ChoiceGroupLabels = {
  min: "Pick at least {n}.",
  minOne: "Pick at least one.",
  max: "Pick no more than {n}.",
};

export type ChoiceGroupProps = {
  /** The group's id; a visible `label` is `<id>-label`. */
  id?: string;
  /** The question the choices answer, shown above them; names the group. Leave it out inside a FormField. */
  label?: string | Html;
  /** Accessible name when no visible label names the group; wins over `label` and `labelledBy`. */
  ariaLabel?: string;
  /** Id of the visible label that names the group (a FormField passes it) → `aria-labelledby`. */
  labelledBy?: string;
  /** The `Choice`s, already rendered. */
  items: Html[];
  /** Side by side, wrapping, instead of stacked. */
  inline?: boolean;
  /**
   * Checkboxes: at least this many must be ticked. The browser refuses the
   * submit, and in a `Form({ validate })` the message stands once, under
   * the group, until enough are ticked. A disabled box does not count, and
   * when fewer than `min` can be ticked all of those are asked for. HTML has
   * no such rule, so it needs the script: the server checks it too.
   */
  min?: number;
  /** Text shown when `min` fails, instead of `labels.min` or `labels.minOne`; `{n}` is the number. */
  minMessage?: string;
  /**
   * Checkboxes: at most this many may be ticked. The boxes past it can
   * still be ticked: the message says so, in the same place and at the
   * same moments as `min`'s, until enough are unticked. A disabled box does
   * not count. It needs the script, so the server checks it too.
   */
  max?: number;
  /** Text shown when `max` fails, instead of `labels.max`; `{n}` is the number. */
  maxMessage?: string;
  /** Built-in text, any subset replaced (see {@link ChoiceGroupLabels}). */
  labels?: Partial<ChoiceGroupLabels>;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/**
 * Several choices stacked, or in a row with `inline`. Named (`label`,
 * `ariaLabel` or `labelledBy`) it is a `role="group"`, so a screen reader
 * says which question a radio answers.
 *
 * When to use: a plain list of checkboxes, or radios when the options are
 * many or long. Two to five short single choices read better as a
 * `Segmented`; options that each need a description or a price are a
 * `ChoiceCardGroup`.
 */
export function ChoiceGroup(props: ChoiceGroupProps): Html {
  const labelId = props.label && props.id ? `${props.id}-label` : undefined;
  const name = nameAttrs({
    // A text label without an id to point at names the group by itself.
    ariaLabel: props.ariaLabel ??
      (labelId || props.labelledBy || typeof props.label !== "string" ? undefined : props.label),
    labelledBy: labelId ?? props.labelledBy,
  }, props.attrs);
  const l = resolveLabels(CHOICE_GROUP_LABELS, props.labels);
  const root = classAttrs(
    "choice-group",
    mergeAttrs(props.attrs, {
      id: props.id,
      role: Object.keys(name).length ? "group" : undefined,
      ...name,
      ...choiceCountAttrs(props, l),
    }),
    props.inline && "choice-group--inline",
  );
  return html`
    <div ${root}>${props.label &&
      html`<span${renderAttrs({ class: "choice-group__label", id: labelId })}>${props.label}</span>`}${props
      .items}</div>
  `;
}
