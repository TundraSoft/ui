import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { resolveLabels } from "../../shared/labels.ts";

/**
 * What a control needs to be announced correctly inside a FormField: the
 * field contract. Every kit control takes these props by these names and
 * honours them, so the callback's argument is spread as it is:
 * `control: (a) => Input({ name: "email", ...a })`. A page's own control
 * maps them to `id`, `aria-describedby`, `aria-invalid`, `required` and
 * `aria-labelledby`. (`requiredMessage` and `disabled` are the control's
 * own props, spelled the same on every control that takes them.)
 */
export type FieldA11y = {
  /** The control's id, which the field's `<label for>` points at; empty when the field has no `id`. */
  id: string;
  /** Goes on the control's `aria-describedby`: the error or help id. */
  describedBy?: string;
  /** The field has an error: `aria-invalid="true"` and the danger frame. */
  invalid: boolean;
  /** The field is required (`FormField({ required })`): put `required` on the control too. */
  required: boolean;
  /**
   * Id of the field's visible `<label>` (`<id>-label`), when it has one,
   * for `aria-labelledby`. The `<label for>` reaches one labelable
   * element; a group (Segmented, Rating, Otp), a control in parts and the
   * native field a page without the script shows are named by this.
   */
  labelledBy?: string;
};

/**
 * The accessible name of a field control as attributes. `ariaLabel` (or an
 * `aria-label` in the caller's `attrs`) wins; otherwise the control is
 * named by `labelledBy`, followed by `part`, the id of the element that
 * says which part of the control this is ("Start time Minutes").
 */
export function nameAttrs(
  props: { ariaLabel?: string; labelledBy?: string },
  attrs?: Attrs,
  part?: string,
): Attrs {
  const label = props.ariaLabel ?? attrs?.["aria-label"];
  if (label !== undefined) return { "aria-label": label };
  const by = props.labelledBy ?? attrs?.["aria-labelledby"];
  return by ? { "aria-labelledby": part ? `${by} ${part}` : by } : {};
}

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
  /** The control's id: the label's `for`, and the base of the `<id>-label`, `<id>-help` and `<id>-error` ids. Without it none of them are wired. */
  id?: string;
  /** The field's visible label; without it the field has none. */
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
  /** Text under the control that describes it; an `error` takes its place. */
  help?: string | Html;
  /** Set this from `RapidFormError.fields[name]` (§6) to show a field error
   * instead of the help text. */
  error?: string;
  /**
   * The control. Pass a function to receive `{ id, describedBy, invalid,
   * required, labelledBy }` ({@link FieldA11y}) and spread it on the
   * control; a plain `Html` is fine when the control wires itself.
   */
  control: Html | ((a11y: FieldA11y) => Html);
  /** Span at the `md` breakpoint inside a `.form-grid`: 12 (default), 6, 4, 3. */
  span?: 12 | 6 | 4 | 3;
  /** Where the label sits: above the control, or beside it from 768px (see {@link FormFieldLayout}). @default "stacked" */
  layout?: FormFieldLayout;
  /** Built-in text, any subset replaced (see {@link FormFieldLabels}). */
  labels?: Partial<FormFieldLabels>;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

const marker = (props: { required?: boolean; optional?: boolean }, l: FormFieldLabels): Html | "" =>
  props.required
    ? html`<span class="form-field__required" aria-hidden="true">*</span>`
    : props.optional
    ? html`<span class="form-field__optional">${l.optional}</span>`
    : "";

/**
 * A label, a control and the help or error text under it, wired together: the
 * label names the control and the text describes it.
 */
export function FormField(props: FormFieldProps): Html {
  const l = resolveLabels(FORM_FIELD_LABELS, props.labels);
  // Without an id there is nothing to point at: no `for`, no ids on the
  // help and error text (an empty `for=""` or an `id="-error"` shared by
  // every such field on the page is worse than none).
  const id = props.id ?? "";
  const ref = (suffix: string) => (id ? `${id}-${suffix}` : undefined);
  const describedBy = props.error ? ref("error") : props.help ? ref("help") : undefined;
  const labelledBy = props.label ? ref("label") : undefined;
  const control = typeof props.control === "function"
    ? props.control({ id, describedBy, invalid: Boolean(props.error), required: Boolean(props.required), labelledBy })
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
      <label class="form-field__label" ${renderAttrs({ for: id || undefined, id: labelledBy })}>${props.label}${marker(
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
  /** Marks the legend with "*". */
  required?: boolean;
  /** Marks the legend "(optional)" (`labels.optional`). */
  optional?: boolean;
  /** The controls: radios, checkboxes, an address block's FormFields. */
  content: Html;
  /** Span inside a `.form-grid`, as `FormField.span`. */
  span?: 12 | 6 | 4 | 3;
  /** @default "stacked" — `horizontal` puts the legend beside the controls from 768px. */
  layout?: FormFieldLayout;
  /** Built-in text, any subset replaced (see {@link FormFieldLabels}). */
  labels?: Partial<FormFieldLabels>;
  /** Extra attributes on the `<fieldset>`; a `class` merges. */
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
  /** The fields; `FormField({ span })` sets how much of a row each takes. */
  fields: Html[];
  /** Extra attributes on the root; a `class` merges. */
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
