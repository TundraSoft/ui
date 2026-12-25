import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon } from "../../shared/icons.ts";
import { inline } from "../../shared/inline.ts";
import { fillLabel, labelAttrs, resolveLabels } from "../../shared/labels.ts";
import { nameAttrs } from "../form-field/form-field.ts";
import { CsrfField } from "../form/form.ts";

/** Text and control size: `sm` for a table cell, `md` for body text, `lg` reads as a title. */
export type InlineEditSize = "sm" | "md" | "lg";

/**
 * What focus leaving the editor does: `keep` leaves it open (default),
 * `save` submits a changed value (and just closes an unchanged one; an
 * invalid one stays open with its message), `cancel` restores the value
 * and closes. A window that merely loses focus does neither.
 */
export type InlineEditBlur = "save" | "cancel" | "keep";

/** Every piece of built-in text, for translation. `{label}` is the field's `label` / `ariaLabel`. */
export type InlineEditLabels = {
  /** Screen-reader text before the value on the text button. @default "Edit {label}" */
  edit: string;
  /** The Save button (its accessible name with `icons`). @default "Save" */
  save: string;
  /** The Cancel button (its accessible name with `icons`). @default "Cancel" */
  cancel: string;
  /** Shown in the error slot when the request fails (`rapid:error`, inline-edit.js). @default "Could not save. Try again." */
  failed: string;
};

/** English defaults of {@link InlineEditLabels}. */
export const INLINE_EDIT_LABELS: InlineEditLabels = {
  edit: "Edit {label}",
  save: "Save",
  cancel: "Cancel",
  failed: "Could not save. Try again.",
};

const CONTROL_SIZE: Record<InlineEditSize, { input: string; button: string }> = {
  sm: { input: "input--sm", button: "btn--sm" },
  md: { input: "", button: "" },
  lg: { input: "input--lg", button: "btn--lg" },
};

export type InlineEditProps = {
  /** Required: the field is `<id>-input`, the text button `<id>-text`, the error `<id>-input-error`. */
  id: string;
  /** The field's name: what the form posts. */
  name: string;
  /** The current (saved) value. */
  value?: string;
  /** A visible label above the value. */
  label?: string;
  /** The field's accessible name when there is no visible `label` (a title, a table cell); wins over `labelledBy`. */
  ariaLabel?: string;
  /**
   * Id of a visible label outside the component (a FormField passes it) →
   * `aria-labelledby` on the field, and before the value on the text button.
   */
  labelledBy?: string;
  /** Shown as the text while the value is empty ("Add a description"), and as the field's placeholder. */
  placeholder?: string;
  /** A textarea: Enter adds a line, Ctrl/Cmd+Enter saves. */
  multiline?: boolean;
  /** Rows of the textarea. @default 3 */
  rows?: number;
  /** Native constraint: the value cannot be empty. */
  required?: boolean;
  /** Native constraint: the longest value, in characters. */
  maxLength?: number;
  /** Text for a missing `required` value (`data-msg-required`). Default: the browser's own. */
  requiredMessage?: string;
  /**
   * Anything else for the field itself: `type` (`"email"`, `"url"`…),
   * `pattern`, `minlength`, `inputmode`, `autocomplete`, `data-msg-*`.
   */
  inputAttrs?: Attrs;
  /** The error state without a message of its own (a FormField around it shows it): renders open, in the danger frame. */
  invalid?: boolean;
  /** Id(s) of text that describes the field (a FormField's help or error), before its own `error`. */
  describedBy?: string;
  /** The server's verdict on a rejected value. The component then renders open, the message under the field. */
  error?: string;
  /**
   * With `error`: the value that is still stored, when `value` is the
   * rejected submission. Cancel goes back to it.
   */
  savedValue?: string;
  /** Render with the editor open. @default true with `error` or `invalid`, else false */
  editing?: boolean;
  /** What focus leaving the editor does. @default "keep" */
  blur?: InlineEditBlur;
  /** Text and control size — see {@link InlineEditSize}. @default "md" */
  size?: InlineEditSize;
  /** Save and Cancel as icon buttons (named by `labels`) — for a table cell. */
  icons?: boolean;
  /**
   * `false`: no `<form>` of its own — a bare field and buttons whose Save
   * (and `blur: "save"`) submits the form around it. Use this inside
   * another form.
   * @default true
   */
  form?: boolean;
  /** Where the form posts (with `form`). Default: the current URL. */
  action?: string;
  /**
   * `view.csrfToken`: rendered as the hidden field rAPId's `csrf()` checks
   * when a POST arrives without the header (a submit without the script).
   */
  csrfToken?: string;
  /** The CSRF field's name. @default "_csrf" */
  csrfField?: string;
  /** Read-only: the text is shown, the button and the field are disabled. */
  disabled?: boolean;
  /**
   * Wording of the buttons, the text button's screen-reader prefix and the
   * failed-save message, any subset replaced (see {@link InlineEditLabels}).
   */
  labels?: Partial<InlineEditLabels>;
  /**
   * Root attributes. For an in-place save with rAPId put `data-action`,
   * `data-target` (usually `#<id>`) and `data-swap="outer"` here and answer
   * with this component re-rendered.
   */
  attrs?: Attrs;
};

/**
 * Click-to-edit text: a title, a description, a table cell. Progressive —
 * the markup is a small `<form method="post">` holding the value's field
 * and a Save button, which is what a page without the script shows and
 * what posts. With the script it reads as plain text: the text is a
 * button (a pencil beside it) that swaps to the field with Save and
 * Cancel. Enter saves (Ctrl/Cmd+Enter in a `multiline` field), Escape
 * cancels and restores the value, `blur` decides what focus leaving does,
 * and focus returns to the text afterwards.
 *
 * Saving is the form submitting — nothing is fetched by the component.
 * With `data-action` / `data-target` / `data-swap` in `attrs` rAPId swaps
 * the reply in place; the component shows a pending state from
 * `rapid:request` until `rapid:swapped` or `rapid:error`, and the `failed`
 * label on an error. `required`, `maxLength` and anything in `inputAttrs`
 * are native constraints, reported in the field's error slot by form.js
 * (the form carries `data-validate`), exactly like `Form({ validate })`;
 * `error` is the server's message in the same slot. It fires
 * `inline-edit:open`, `inline-edit:cancel` and `inline-edit:save`
 * (`detail: { name, value, previous }`).
 *
 * **It renders a `<form>`, so it cannot sit inside another form** (HTML
 * has no nested forms: the parser drops the inner one). Inside a form
 * pass `form: false` — the field and the buttons alone, posted by the
 * form around them.
 */
export function InlineEdit(props: InlineEditProps): Html {
  const id = props.id;
  const labels = resolveLabels(INLINE_EDIT_LABELS, props.labels);
  const size = props.size ?? "md";
  const sizes = CONTROL_SIZE[size];
  const value = props.value ?? "";
  const ownForm = props.form !== false;
  const invalid = Boolean(props.error || props.invalid);
  const editing = props.editing ?? invalid;
  const inputId = `${id}-input`;
  const errorId = `${inputId}-error`;
  const off = props.disabled ? "" : undefined;
  const labelledBy = props.label || props.ariaLabel ? undefined : props.labelledBy;
  // A field is never left without a name: its `name` is the last resort.
  // (An outer label is read before the button's own text, so it is not repeated there.)
  const fieldName = props.label ?? props.ariaLabel ?? (labelledBy ? "" : props.name);
  const editLabel = fillLabel(labels.edit, { label: fieldName }).trim();

  const control = classAttrs(
    props.multiline ? "input input--multiline inline-edit__input" : "input inline-edit__input",
    mergeAttrs(props.multiline ? props.inputAttrs : { type: "text", ...props.inputAttrs }, {
      id: inputId,
      name: props.name,
      ...nameAttrs({ ariaLabel: props.label ? undefined : fieldName || undefined, labelledBy }, props.inputAttrs),
      placeholder: props.placeholder,
      required: props.required ? "" : undefined,
      maxlength: props.maxLength === undefined ? undefined : String(props.maxLength),
      rows: props.multiline ? String(props.rows ?? 3) : undefined,
      disabled: off,
      // An edit that was never saved must not come back after a reload.
      autocomplete: props.inputAttrs?.autocomplete ?? "off",
      "data-inline-edit-input": "",
      "data-msg-required": props.requiredMessage,
      "aria-invalid": invalid ? "true" : undefined,
      "aria-describedby": cx(props.describedBy, props.error && errorId) || undefined,
    }),
    sizes.input,
    invalid && "input--invalid",
  );
  const field = props.multiline
    ? html`<textarea ${control}>${value}</textarea>`
    : html`<input ${control} value="${value}">`;

  const text = html`
    <button type="button"
      ${classAttrs("inline-edit__text js-only", {
        id: `${id}-text`,
        "data-inline-edit-open": "",
        "aria-labelledby": labelledBy && `${labelledBy} ${id}-text`,
        "aria-describedby": props.describedBy,
        disabled: off,
      })}><span class="sr-only">${editLabel}: </span><span ${classAttrs("inline-edit__value", {
        "data-inline-edit-value": "",
        "data-placeholder": props.placeholder,
        "data-empty": value ? undefined : "",
      })}>${value || props.placeholder || ""}</span><span class="inline-edit__icon" aria-hidden="true">${Icon("edit", {
        size: size === "lg" ? 16 : 14,
      })}</span></button>
  `;

  const shape = props.icons ? "btn--icon" : undefined;
  const save = html`<button type="submit" ${
    classAttrs(
      "btn inline-edit__save",
      {
        id: `${id}-save`,
        "data-inline-edit-save": "",
        "aria-label": props.icons ? labels.save : undefined,
        title: props.icons ? labels.save : undefined,
        disabled: off,
      },
      sizes.button,
      shape,
    )
  }>${props.icons ? Icon("check", { size: 16 }) : labels.save}</button>`;
  const cancel = html`<button type="button" ${
    classAttrs(
      "btn btn--ghost inline-edit__cancel js-only",
      {
        "data-inline-edit-cancel": "",
        "aria-label": props.icons ? labels.cancel : undefined,
        title: props.icons ? labels.cancel : undefined,
      },
      sizes.button,
      shape,
    )
  }>${props.icons ? Icon("x", { size: 16 }) : labels.cancel}</button>`;

  const label = props.label
    ? html`<label class="form-field__label inline-edit__label" for="${inputId}">${props.label}</label>`
    : "";
  const error = props.error ? html`<p class="form-field__error" id="${errorId}" role="alert">${props.error}</p>` : "";
  const body = html`
    ${label}<div
      class="inline-edit__field">${text}${field}<span class="inline-edit__actions">${save}${cancel}</span>${error}</div>
  `;

  const root = classAttrs(
    "inline-edit",
    mergeAttrs(props.attrs, {
      id,
      method: ownForm ? "post" : undefined,
      action: ownForm ? props.action : undefined,
      "data-inline-edit": "",
      "data-inline-edit-blur": props.blur ?? "keep",
      "data-inline-edit-saved": props.savedValue,
      "data-validate": ownForm ? "" : undefined,
      "data-editing": editing ? "" : undefined,
      ...labelAttrs({ failed: labels.failed }),
    }),
    `inline-edit--${size}`,
    props.multiline && "inline-edit--multiline",
    props.disabled && "inline-edit--disabled",
  );

  return inline(
    ownForm
      ? html`<form ${root}>${CsrfField({ token: props.csrfToken, name: props.csrfField })}${body}</form>`
      : html`<div ${root}>${body}</div>`,
  );
}
