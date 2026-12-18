import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { resolveLabels } from "../../shared/labels.ts";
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
  id?: string;
  name?: string;
  value?: string;
  placeholder?: string;
  rows?: number;
  disabled?: boolean;
  readonly?: boolean;
  required?: boolean;
  invalid?: boolean;
  /** Ids for the control's `aria-describedby` (a FormField's help or error), joined with the counter's. */
  describedBy?: string;
  /** Text size and padding, matching `Input({ size })`. @default "md" */
  size?: InputSize;
  /** Native constraints; `Form({ validate: true })` shows them inline. */
  minLength?: number;
  maxLength?: number;
  /** Per-rule messages for the validator. */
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
  extraClass?: string;
  attrs?: Attrs;
};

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
    ...messageAttrs(props.messages),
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
