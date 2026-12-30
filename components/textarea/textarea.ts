import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { resolveLabels } from "../../shared/labels.ts";
import { nameAttrs } from "../form-field/form-field.ts";
import {
  attr,
  Counter,
  INPUT_LABELS,
  type InputLabels,
  type InputSize,
  joinIds,
  messageAttrs,
  type ValidationMessages,
} from "../input/input.ts";

export type TextareaProps = {
  /** The control's id, for a label's `for`. */
  id?: string;
  /** The form field it submits as. */
  name?: string;
  /** The text it is rendered with. */
  value?: string;
  /** Hint text while it is empty; not a replacement for a label. */
  placeholder?: string;
  /**
   * Visible lines of text (native `rows`). Without it the box has room for
   * a few; with `autosize` the text sets the height instead.
   */
  rows?: number;
  /** Cannot be used, and is left out of the submit. */
  disabled?: boolean;
  /** The text shows and posts but cannot be changed. */
  readonly?: boolean;
  /** Native constraint: the value cannot be empty. */
  required?: boolean;
  /** Shown when `required` fails, instead of the browser's wording. */
  requiredMessage?: string;
  /** Paint the error state (a server-side `RapidFormError` for this field): the danger frame and `aria-invalid`. */
  invalid?: boolean;
  /** Ids for the control's `aria-describedby` (a FormField's help or error), joined with the counter's. */
  describedBy?: string;
  /** Id of the visible label that names the field (a FormField passes it) → `aria-labelledby`. */
  labelledBy?: string;
  /** Accessible name when no visible label names the field; wins over `labelledBy`. */
  ariaLabel?: string;
  /** Text size and padding, matching `Input({ size })`. @default "md" */
  size?: InputSize;
  /** Native constraints; `Form({ validate: true })` shows them inline. */
  minLength?: number;
  /** Native constraint: the longest value, in characters. */
  maxLength?: number;
  /** Per-rule messages for the validator (`required` has its own prop, `requiredMessage`). */
  messages?: ValidationMessages;
  /** A route that checks the value on the server on blur — see `Input.validateAction`. */
  validateAction?: string;
  /** With `maxLength`: a live "12 / 280" counter under the control. Needs an `id` or `name`. */
  counter?: boolean;
  /** The counter's wording — `{n}` typed, `{max}` allowed — as in `InputLabels`. */
  labels?: Partial<Pick<InputLabels, "counter">>;
  /** Grow with the content instead of scrolling (`field-sizing: content`, with a script fallback). */
  autosize?: boolean;
  /**
   * With `autosize`: grow up to this many lines, then scroll. Without it
   * the box grows without limit (or up to `--textarea-autosize-max`).
   */
  maxRows?: number;
  /** Extra classes on the `<textarea>`. */
  extraClass?: string;
  /** Extra attributes on the `<textarea>`; a `class` merges. */
  attrs?: Attrs;
};

/**
 * A multi-line text field: a native `<textarea>` in the kit's field frame,
 * with an optional live character counter and a height that follows its
 * content.
 */
export function Textarea(props: TextareaProps): Html {
  const className = cx(
    "input",
    "textarea",
    props.size === "sm" && "input--sm",
    props.size === "lg" && "input--lg",
    props.invalid && "input--invalid",
    props.autosize && "textarea--autosize",
    props.extraClass,
  );

  const attrs: Attrs = mergeAttrs(props.attrs, {
    ...messageAttrs(props.messages, props.requiredMessage),
    ...nameAttrs(props, props.attrs),
    minlength: attr(props.minLength),
    maxlength: attr(props.maxLength),
    id: props.id,
    name: props.name,
    placeholder: props.placeholder,
    rows: props.rows !== undefined ? String(props.rows) : undefined,
    disabled: props.disabled ? "" : undefined,
    readonly: props.readonly ? "" : undefined,
    required: props.required ? "" : undefined,
    "data-validate-action": props.validateAction,
    "data-counter": props.counter && props.maxLength ? "" : undefined,
    "data-autosize": props.autosize ? "" : undefined,
    "data-autosize-max": props.autosize && props.maxRows ? String(props.maxRows) : undefined,
    "aria-invalid": props.invalid ? "true" : undefined,
    "aria-describedby": joinIds(
      props.describedBy,
      props.attrs?.["aria-describedby"],
      props.counter && props.maxLength && (props.id ?? props.name) ? `${props.id ?? props.name}-counter` : undefined,
    ),
  });

  const control = html`<textarea ${classAttrs(className, attrs)}>${props.value ?? ""}</textarea>`;
  if (props.counter && props.maxLength) {
    const pattern = resolveLabels(INPUT_LABELS, props.labels).counter;
    return html`${control}${Counter(props.id ?? props.name ?? "", props.maxLength, props.value?.length ?? 0, pattern)}`;
  }
  return control;
}
