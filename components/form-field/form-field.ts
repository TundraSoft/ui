import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { resolveLabels } from "../../shared/labels.ts";

/**
 * What a control needs to be announced correctly inside a FormField — the
 * one field contract every kit control takes the same way: `id`,
 * `describedBy` (its `aria-describedby`), `invalid` (`aria-invalid` and the
 * danger frame) and `required`. Pass them straight through:
 * `control: (a) => Input({ name: "email", ...a })` — `Input`, `Textarea`,
 * `NumberInput`, `Select`, `Combobox`, `FileInput`, `Dropzone`, `Editor`,
 * `Otp` and the pickers all take these four props by these names.
 */
export type FieldA11y = {
  id: string;
  /** Put this on the control's `aria-describedby` — the error or help id. */
  describedBy?: string;
  invalid: boolean;
  /** The field is required (`FormField({ required })`): put `required` on the control too. */
  required: boolean;
  /**
   * Id of the field's visible `<label>` (`<id>-label`), when it has one.
   * The `<label for>` names the control a script builds (a Select's
   * button, a picker's trigger); a control whose no-script native field
   * is another element (`Select`, `TimePicker`, the date, month and
   * date-time pickers) puts this on that field's `aria-labelledby`, so a
   * page without the script still names it.
   */
  labelId?: string;
};

/** The words a `FormField` or `FormFieldset` prints of its own. */
export type FormFieldLabels = {
  /** The marker after the label of a field with `optional`. @default "(optional)" */
  optional: string;
};

/** English defaults of {@link FormFieldLabels}. */
export const FORM_FIELD_LABELS: FormFieldLabels = { optional: "(optional)" };

/**
 * `stacked` puts the label above the control; `horizontal` puts it beside
 * the control from 768px (settings pages), stacked below.
 */
export type FormFieldLayout = "stacked" | "horizontal";

export type FormFieldProps = {
  id?: string;
  label?: string | Html;
  /**
   * Marks the label with "*" and, when `control` is a function, hands
   * `required: true` to it (`FieldA11y.required`) so the control itself is
   * required — the mark alone tells neither the browser nor a screen reader.
   */
  required?: boolean;
  /**
   * The other convention: mark the fields that may be left empty
   * ("(optional)", `labels.optional`) and leave the required ones plain.
   */
  optional?: boolean;
  help?: string | Html;
  /** Set this from `RapidFormError.fields[name]` (§6) to show a field error
   * instead of the help text. */
  error?: string;
  /**
   * The control. Pass a function to receive `{ id, describedBy, invalid,
   * required }` so the control can wire `aria-describedby`, `aria-invalid`
   * and `required` itself — a plain `Html` is fine when the control has no
   * text to be described by.
   */
  control: Html | ((a11y: FieldA11y) => Html);
  /** Span at the `md` breakpoint inside a `.form-grid`: 12 (default), 6, 4, 3. */
  span?: 12 | 6 | 4 | 3;
  /** @default "stacked" */
  layout?: FormFieldLayout;
  /** Built-in text, any subset replaced (see {@link FormFieldLabels}). */
  labels?: Partial<FormFieldLabels>;
  attrs?: Attrs;
};

const marker = (props: { required?: boolean; optional?: boolean }, l: FormFieldLabels): Html | "" =>
  props.required
    ? html`<span class="form-field__required" aria-hidden="true">*</span>`
    : props.optional
    ? html`<span class="form-field__optional">${l.optional}</span>`
    : "";

export function FormField(props: FormFieldProps): Html {
  const l = resolveLabels(FORM_FIELD_LABELS, props.labels);
  // Without an id there is nothing to point at: no `for`, no ids on the
  // help and error text (an empty `for=""` or an `id="-error"` shared by
  // every such field on the page is worse than none).
  const id = props.id ?? "";
  const ref = (suffix: string) => (id ? `${id}-${suffix}` : undefined);
  const describedBy = props.error ? ref("error") : props.help ? ref("help") : undefined;
  const labelId = props.label ? ref("label") : undefined;
  const control = typeof props.control === "function"
    ? props.control({ id, describedBy, invalid: Boolean(props.error), required: Boolean(props.required), labelId })
    : props.control;

  return html`<div${
    classAttrs(
      "form-field",
      props.attrs,
      props.span && props.span !== 12 && `form-grid__col-${props.span}`,
      props.layout === "horizontal" && "form-field--horizontal",
    )
  }>${
    props.label &&
    html`
      <label class="form-field__label" ${renderAttrs({ for: id || undefined, id: labelId })}>${props.label}${marker(
        props,
        l,
      )}</label>
    `
  }${control}${
    props.error
      ? html`
        <p class="form-field__error" ${renderAttrs({ id: ref("error") })} role="alert">${props.error}</p>
      `
      : props.help && html`
        <p class="form-field__help" ${renderAttrs({ id: ref("help") })}>${props.help}</p>
      `
  }</div>`;
}

export type FormFieldsetProps = {
  /** Base of the description and error ids (`<id>-description`, `<id>-error`); also the fieldset's id. */
  id?: string;
  /** The group's name — what a screen reader says on entering any control inside. */
  legend: string | Html;
  /** A line under the legend, read with the group. */
  description?: string | Html;
  /** A message about the group as a whole (`RapidFormError.fields[name]` for a radio group). */
  error?: string;
  required?: boolean;
  optional?: boolean;
  /** The controls: radios, checkboxes, an address block's FormFields. */
  content: Html;
  /** Span inside a `.form-grid`, as `FormField.span`. */
  span?: 12 | 6 | 4 | 3;
  /** @default "stacked" — `horizontal` puts the legend beside the controls from 768px. */
  layout?: FormFieldLayout;
  labels?: Partial<FormFieldLabels>;
  attrs?: Attrs;
};

/**
 * A group of fields under one name: a native `<fieldset>` + `<legend>`
 * (a radio or checkbox group, an address block, a date of birth in three
 * parts), with an optional description and a group-level error, both
 * wired to the fieldset's `aria-describedby`. A FormField's `<label for>`
 * names one control; a group needs a legend. The validator (form.js)
 * reports a bare control inside it (a required radio) in the fieldset's
 * own error slot.
 */
export function FormFieldset(props: FormFieldsetProps): Html {
  const l = resolveLabels(FORM_FIELD_LABELS, props.labels);
  const ref = (suffix: string) => (props.id ? `${props.id}-${suffix}` : undefined);
  const describedBy = [props.description && ref("description"), props.error && ref("error")].filter(Boolean)
    .join(" ");
  const attrs = mergeAttrs(props.attrs, {
    id: props.id,
    "aria-describedby": describedBy || undefined,
    "aria-invalid": props.error ? "true" : undefined,
  });
  return html`
    <fieldset${classAttrs(
      "form-fieldset",
      attrs,
      props.span && props.span !== 12 && `form-grid__col-${props.span}`,
      props.layout === "horizontal" && "form-fieldset--horizontal",
    )}
      data-validate-field><legend class="form-fieldset__legend">${props.legend}${marker(
        props,
        l,
      )}</legend>${props.description &&
        html`
          <p class="form-fieldset__description" ${renderAttrs({ id: ref("description") })}>${props.description}</p>
        `}<div class="form-fieldset__content">${props.content}</div>${props.error && html`
        <p class="form-field__error" ${renderAttrs({ id: ref("error") })} role="alert">${props.error}</p>
      `}</fieldset>
  `;
}

export type FormGridProps = {
  fields: Html[];
  attrs?: Attrs;
};

/**
 * A 12-column grid of fields. It reads its own width (a container query),
 * not the viewport's: in a card, a modal or a side panel narrower than
 * 36rem every field takes the full row, however wide the screen.
 */
export function FormGrid(props: FormGridProps): Html {
  return html`<div${classAttrs("form-grid", props.attrs)}>${props.fields}</div>`;
}

/** The form's buttons, at the end of the row; they wrap onto a second line when the row is too narrow. */
export function FormActions(props: { content: Html; attrs?: Attrs }): Html {
  return html`<div${classAttrs("form-actions", props.attrs)}>${props.content}</div>`;
}
