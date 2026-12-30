import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { choiceCountAttrs } from "../../shared/choice-count.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon } from "../../shared/icons.ts";
import { resolveLabels } from "../../shared/labels.ts";
import { CHOICE_GROUP_LABELS, type ChoiceGroupLabels } from "../choice/choice.ts";
import { nameAttrs } from "../form-field/form-field.ts";

export type ChoiceCardType = "radio" | "checkbox";
export type ChoiceCardSize = "sm" | "md" | "lg";

/** What one card shows, apart from the input itself. */
type CardFace = {
  /** The card's title: visible, and the input's accessible name. */
  label: string | Html;
  /** A line or two under the title; part of the input's description. */
  description?: string | Html;
  /** Leading media: an `Icon`, a logo, a small picture. */
  media?: Html;
  /** Trailing content: a price, a `Badge`. Read after the description. */
  aside?: string | Html;
  /** Cannot be chosen; drawn sunken. */
  disabled?: boolean;
};

export type ChoiceCardProps = CardFace & {
  /** The native input the card is: a radio or a checkbox. */
  type: ChoiceCardType;
  /**
   * The input's id. With one, the title alone names the input
   * (`<id>-label`) and the description and aside describe it; without
   * one the whole card's text is its name.
   */
  id?: string;
  /** The field name; radio cards of one name are one set. */
  name?: string;
  /** What is submitted while checked. */
  value?: string;
  /** Renders the input checked. */
  checked?: boolean;
  /** The native rule: this box must be ticked, or one radio of the set picked. */
  required?: boolean;
  /** Text shown when `required` fails, instead of the browser's wording. */
  requiredMessage?: string;
  /** The invalid state: a danger frame and `aria-invalid`. */
  invalid?: boolean;
  /** Accessible name instead of the title; wins over `labelledBy`. */
  ariaLabel?: string;
  /**
   * Id of a visible label outside the card (a FormField passes it) →
   * `aria-labelledby`. With an `id` the card's title follows it in the
   * name; without one the outside label is the whole name.
   */
  labelledBy?: string;
  /** Id(s) of text that describes the input (a FormField's help or error), before the description and aside. */
  describedBy?: string;
  /** The card's padding, gap, corner radius and text size. @default "md" */
  size?: ChoiceCardSize;
  /** Extra attributes on the `<input>`; a `class` merges. */
  inputAttrs?: Attrs;
  /** Extra attributes on the root `<label>`; a `class` merges. */
  attrs?: Attrs;
};

/**
 * A radio or checkbox drawn as a card. The whole card is the `<label>` of
 * a real `<input>`, which stays in the tab order and submits as usual: the
 * arrow keys move through a radio set and Space toggles a checkbox with no
 * script. The checked, focused, disabled and invalid looks hang off the
 * input (`input:checked + .choice-card__box`), and the corner mark changes
 * shape as well as colour (an invalid card's frame is dashed).
 *
 * When to use: options that each need a description, a price or a
 * picture. Short single choices are a `Segmented`; a plain list is a
 * `ChoiceGroup`.
 */
export function ChoiceCard(props: ChoiceCardProps): Html {
  const size = props.size ?? "md";
  const id = props.id;
  // A FormField's label is `<id>-label`, so beside one the title is `<id>-title`.
  const titleId = id && (props.labelledBy ? `${id}-title` : `${id}-label`);
  const described = cx(
    props.describedBy,
    id && props.description && `${id}-description`,
    id && props.aside && `${id}-aside`,
  );
  const input: Attrs = mergeAttrs(props.inputAttrs, {
    id,
    name: props.name,
    value: props.value,
    checked: props.checked ? "" : undefined,
    disabled: props.disabled ? "" : undefined,
    required: props.required ? "" : undefined,
    "data-msg-required": props.required ? props.requiredMessage : undefined,
    ...nameAttrs({
      ariaLabel: props.ariaLabel,
      labelledBy: props.labelledBy && titleId ? `${props.labelledBy} ${titleId}` : props.labelledBy ?? titleId,
    }, props.inputAttrs),
    "aria-describedby": described || undefined,
    "aria-invalid": props.invalid ? "true" : undefined,
  });
  const part = (tag: "label" | "description" | "aside", content: string | Html | undefined) =>
    content
      ? html`
        <span class="choice-card__${tag}" ${renderAttrs({
          id: tag === "label" ? titleId : id && `${id}-${tag}`,
        })}>${content}</span>
      `
      : "";

  return html`<label${
    classAttrs("choice-card", props.attrs, `choice-card--${props.type}`, size !== "md" && `choice-card--${size}`)
  }><input type="${props.type}"${classAttrs("choice-card__input", input)}><span class="choice-card__box">${
    props.media && html`<span class="choice-card__media">${props.media}</span>`
  }<span class="choice-card__body">${part("label", props.label)}${part("description", props.description)}</span>${
    part("aside", props.aside)
  }<span class="choice-card__mark" aria-hidden="true">${
    props.type === "checkbox" ? Icon("check", { size: 12 }) : html`<span class="choice-card__dot"></span>`
  }</span></span></label>`;
}

export type ChoiceCardItem = CardFace & {
  /** What this card submits under the group's `name`. */
  value: string;
  /** Checked, when the group's `value` does not say. */
  checked?: boolean;
  /** Extra attributes on this card's `<input>`. */
  inputAttrs?: Attrs;
  /** Extra attributes on this card's `<label>`. */
  attrs?: Attrs;
};

/** Cards per row from 768px, written as the other grids' columns are. */
export type ChoiceCardColumns = "1" | "2" | "3" | "4";

export type ChoiceCardGroupProps = {
  /** The fieldset's id; the cards are `<id>-0`, `<id>-1`, … and the texts `<id>-hint` and `<id>-error`. */
  id: string;
  /** `radio`: one of the cards. `checkbox`: any number of them. */
  type: ChoiceCardType;
  /** The field name every card submits under. */
  name: string;
  /** The legend: the visible name of the group. Leave it out inside a FormField, whose label names the group. */
  label?: string | Html;
  /** Accessible name when no visible label names the group; wins over `label` and `labelledBy`. */
  ariaLabel?: string;
  /** Id of the visible label that names the group (a FormField passes it) → `aria-labelledby`. */
  labelledBy?: string;
  /** The cards, in order. */
  items: readonly ChoiceCardItem[];
  /** The checked value, or the checked values of a checkbox group (`RapidFormError.values[name]`). */
  value?: string | readonly string[];
  /** Cards per row from 768px. A phone stacks them; from 576px there are two per row when more are asked for. @default "1" */
  columns?: ChoiceCardColumns;
  /** Help text under the cards; part of the group's description. */
  hint?: string | Html;
  /**
   * An error message under the cards (`RapidFormError.fields[name]`). It
   * takes the hint's place, joins the group's description and frames every
   * card in the danger colour for as long as the message is there.
   */
  error?: string;
  /**
   * Radios: one must be picked (the browser's own rule, on every radio).
   * Checkboxes: marked on the legend only; `min` is the rule that asks for
   * a number of them.
   */
  required?: boolean;
  /** Radios: the text shown when `required` fails, instead of the browser's wording. */
  requiredMessage?: string;
  /**
   * Checkboxes: at least this many must be ticked, as `ChoiceGroup`'s `min`:
   * one message for the group, under the cards. The legend is marked as
   * `required` marks it. It needs the script, so the server checks it too.
   */
  min?: number;
  /** Text shown when `min` fails, instead of `labels.min` or `labels.minOne`; `{n}` is the number. */
  minMessage?: string;
  /**
   * Checkboxes: at most this many may be ticked, as `ChoiceGroup`'s `max`:
   * a card past it can still be ticked, and the message under the cards
   * says so. It needs the script, so the server checks it too.
   */
  max?: number;
  /** Text shown when `max` fails, instead of `labels.max`; `{n}` is the number. */
  maxMessage?: string;
  /** Built-in text, any subset replaced (see {@link ChoiceGroupLabels}). */
  labels?: Partial<ChoiceGroupLabels>;
  /** The invalid state without a message of its own (a FormField around it shows it): every card in the danger frame. */
  invalid?: boolean;
  /** Id(s) of text that describes the group (a FormField's help or error), before its own error and hint. */
  describedBy?: string;
  /** Disables the whole fieldset, every card with it. */
  disabled?: boolean;
  /** The size of every card: its padding, gap, corner radius and text. @default "md" */
  size?: ChoiceCardSize;
  /** Extra attributes on the `<fieldset>`; a `class` merges. */
  attrs?: Attrs;
};

/**
 * A set of `ChoiceCard`s under one question: a `<fieldset>` with a
 * `<legend>`, the cards in a grid, and a hint or an error wired to the
 * group with `aria-describedby`. The hint and the error are FormField's
 * slots, so in a `Form({ validate })` the browser's "pick one" message for
 * a required radio set lands where a server error would, once for the
 * whole set.
 */
export function ChoiceCardGroup(props: ChoiceCardGroupProps): Html {
  const radio = props.type === "radio";
  const picked = props.value === undefined
    ? undefined
    : new Set(typeof props.value === "string" ? [props.value] : props.value);
  const columns = props.columns ?? "1";
  const l = resolveLabels(CHOICE_GROUP_LABELS, props.labels);
  const count = radio ? {} : choiceCountAttrs(props, l);
  const root: Attrs = mergeAttrs(props.attrs, {
    id: props.id,
    role: radio ? "radiogroup" : undefined,
    "aria-required": radio && props.required ? "true" : undefined,
    ...nameAttrs(props, props.attrs),
    "aria-invalid": props.invalid ? "true" : undefined,
    "aria-describedby": cx(props.describedBy, props.error && `${props.id}-error`, props.hint && `${props.id}-hint`) ||
      undefined,
    disabled: props.disabled ? "" : undefined,
    // form.js: moving between the cards is not leaving the field.
    "data-validate-group": "",
    ...count,
  });

  // The error comes first in the markup (and is drawn under the cards):
  // the cards' danger frame is a sibling rule off it, so the frame and
  // the message always come and go together.
  return html`
    <fieldset${classAttrs("choice-card-group", root, columns !== "1" && `choice-card-group--cols-${columns}`)}>
      ${props.label &&
        html`<legend class="choice-card-group__legend">${props.label}${
          (props.required || count["data-choice-min"]) &&
          html`<span class="form-field__required" aria-hidden="true">*</span>`
        }</legend>`}
      <div
        class="choice-card-group__field form-field">${props.error &&
          html`<p class="choice-card-group__error form-field__error" id="${props.id}-error" role="alert">${props.error}</p>`}<div class="choice-card-group__cards">${props
          .items.map((item, index) =>
            ChoiceCard({
              ...item,
              type: props.type,
              id: `${props.id}-${index}`,
              name: props.name,
              checked: picked ? picked.has(item.value) : item.checked,
              required: radio && props.required,
              requiredMessage: props.requiredMessage,
              invalid: props.invalid,
              size: props.size,
            })
          )}</div>${props.hint &&
          html`
            <p class="choice-card-group__hint form-field__help" id="${props.id}-hint" ${renderAttrs({
              hidden: props.error ? "" : undefined,
            })}>${props.hint}</p>
          `}</div>
      </fieldset>
  `;
}
