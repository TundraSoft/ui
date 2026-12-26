import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { type FieldA11y, FormField, FormGrid } from "../form-field/form-field.ts";
import { Input, type ValidationMessages } from "../input/input.ts";
import { labelAttrs, resolveLabels } from "../../shared/labels.ts";

export type CardFieldPart = "number" | "expiry" | "name" | "cvc";

/** The words `CardFields` prints of its own. */
export type CardFieldsLabels = {
  /** Label of the number field. @default "Card number" */
  number: string;
  /** Label of the expiry field. @default "Expiry" */
  expiry: string;
  /** Label of the name field. @default "Name on card" */
  name: string;
  /** Label of the security-code field. @default "CVC" */
  cvc: string;
  /** Placeholder of the number field. @default "1234 5678 9012 3456" */
  numberPlaceholder: string;
  /** Placeholder of the expiry field. @default "MM/YY" */
  expiryPlaceholder: string;
  /** Placeholder of the security-code field. @default "123" */
  cvcPlaceholder: string;
  /** The message for a complete number that fails the checksum (`luhn`). @default "Check the card number." */
  luhn: string;
  /** The message for an expiry date in the past. @default "This card has expired." */
  expired: string;
  /** The message for an expiry month outside 01–12, when `messages.expiry` gives none. @default "Enter MM/YY." */
  expiryFormat: string;
  /** Brand shown beside the number for an Amex prefix. @default "Amex" */
  amex: string;
  /** Brand shown beside the number for a Visa prefix. @default "Visa" */
  visa: string;
  /** Brand shown beside the number for a Mastercard prefix. @default "Mastercard" */
  mastercard: string;
  /** Brand shown beside the number for a Discover prefix. @default "Discover" */
  discover: string;
  /** Brand shown beside the number for a Diners prefix. @default "Diners" */
  diners: string;
  /** Brand shown beside the number for a JCB prefix. @default "JCB" */
  jcb: string;
};

/** English defaults of {@link CardFieldsLabels}. */
export const CARD_FIELDS_LABELS: CardFieldsLabels = {
  number: "Card number",
  expiry: "Expiry",
  name: "Name on card",
  cvc: "CVC",
  numberPlaceholder: "1234 5678 9012 3456",
  expiryPlaceholder: "MM/YY",
  cvcPlaceholder: "123",
  luhn: "Check the card number.",
  expired: "This card has expired.",
  expiryFormat: "Enter MM/YY.",
  amex: "Amex",
  visa: "Visa",
  mastercard: "Mastercard",
  discover: "Discover",
  diners: "Diners",
  jcb: "JCB",
};

export type CardFieldsProps = {
  /** Base of the field names: `<name>-number`, `<name>-expiry`, `<name>-name`, `<name>-cvc`. @default "card" */
  name?: string;
  /** Which parts to render, in this order. Number is always present. @default all four */
  fields?: CardFieldPart[];
  /** Required for every rendered part (default), or per part. */
  required?: boolean | Partial<Record<CardFieldPart, boolean>>;
  /** Shown under each required part left empty, instead of the browser's wording. */
  requiredMessage?: string;
  /**
   * Also check the number's Luhn checksum (offline; catches a mistyped
   * digit, says nothing about whether the card exists). Off by default —
   * the format rules are length, digits, expiry range and CVC length.
   */
  luhn?: boolean;
  /** Built-in text, any subset replaced: field labels, placeholders, the script's messages, brand names (see {@link CardFieldsLabels}). */
  labels?: Partial<CardFieldsLabels>;
  /**
   * Validator messages per part, shown for a malformed value.
   * The checksum and expired messages are `labels.luhn` / `labels.expired`.
   */
  messages?: Partial<Record<CardFieldPart, string>>;
  /**
   * Server-side errors per part (`RapidFormError.fields[<name>-number]`
   * etc.), rendered like any FormField error.
   */
  errors?: Partial<Record<CardFieldPart, string>>;
  /**
   * Values to re-render — name and expiry only. The number and CVC are
   * never echoed back into markup, whatever is passed.
   */
  values?: Partial<Record<"name" | "expiry", string>>;
  /** Disables every field of the group, so none of them is posted. */
  disabled?: boolean;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

const SPAN: Record<CardFieldPart, 12 | 6> = { number: 12, name: 12, expiry: 6, cvc: 6 };

/**
 * Card details as a group of FormFields — number (grouped as typed, brand
 * shown from the prefix), expiry (`MM/YY`, the slash inserted, not in the
 * past), name on card and CVC (3 digits, 4 for Amex — the number drives
 * it). Every part is a native input with `autocomplete="cc-*"`, so
 * browsers and password managers fill it. Format checks only: length,
 * digits, expiry range, CVC length, plus the Luhn checksum when `luhn` is
 * set. Pair with `Form({ validate: true })` for inline messages.
 *
 * Rendering card fields means the card number reaches your server unless
 * the form posts to a payment processor's endpoint — which puts the app in
 * PCI scope. Use it knowingly.
 */
export function CardFields(props: CardFieldsProps): Html {
  const name = props.name ?? "card";
  const parts: CardFieldPart[] = props.fields?.length
    ? [...new Set<CardFieldPart>(["number", ...props.fields])]
    : ["number", "expiry", "name", "cvc"];
  const labels = resolveLabels(CARD_FIELDS_LABELS, props.labels);
  const isRequired = (part: CardFieldPart) =>
    typeof props.required === "object" ? props.required[part] ?? true : props.required ?? true;
  const fieldId = (part: CardFieldPart) => `${name}-${part}`;

  const field = (part: CardFieldPart): Html => {
    const id = fieldId(part);
    const required = isRequired(part);
    const messages: ValidationMessages = { pattern: props.messages?.[part] };
    const control = (a: FieldA11y) => {
      const common = {
        ...a,
        name: id,
        requiredMessage: props.requiredMessage,
        disabled: props.disabled,
        messages,
      };
      switch (part) {
        case "number":
          return html`
            <div
              class="input-group card-fields__number-group">${Input({
                ...common,
                type: "text",
                autocomplete: "cc-number",
                pattern: "[0-9 ]{13,23}",
                maxLength: 23,
                placeholder: labels.numberPlaceholder,
                extraClass: "input-group__control card-fields__number",
                attrs: {
                  inputmode: "numeric",
                  "data-card-number": "",
                },
              })}<span class="input-group__addon card-fields__brand" data-card-brand aria-live="polite"></span></div>
          `;
        case "expiry":
          return Input({
            ...common,
            type: "text",
            autocomplete: "cc-exp",
            pattern: "(0[1-9]|1[0-2])/[0-9]{2}",
            // MM/YYYY, as some browsers fill it; the script makes it MM/YY.
            maxLength: 7,
            placeholder: labels.expiryPlaceholder,
            attrs: {
              inputmode: "numeric",
              "data-card-expiry": "",
            },
            value: props.values?.expiry,
          });
        case "name":
          return Input({
            ...common,
            type: "text",
            autocomplete: "cc-name",
            value: props.values?.name,
            attrs: { "data-card-name": "" },
          });
        case "cvc":
          return Input({
            ...common,
            type: "text",
            autocomplete: "cc-csc",
            pattern: "[0-9]{3}",
            maxLength: 3,
            placeholder: labels.cvcPlaceholder,
            attrs: { inputmode: "numeric", "data-card-cvc": "" },
          });
      }
    };
    return FormField({ id, label: labels[part], required, error: props.errors?.[part], span: SPAN[part], control });
  };

  return html`<div class="card-fields" data-card-fields ${
    renderAttrs(mergeAttrs(props.attrs, {
      "data-luhn": props.luhn ? "" : undefined,
      ...labelAttrs({
        luhn: labels.luhn,
        expired: labels.expired,
        expiryFormat: labels.expiryFormat,
        amex: labels.amex,
        visa: labels.visa,
        mastercard: labels.mastercard,
        discover: labels.discover,
        diners: labels.diners,
        jcb: labels.jcb,
      }),
    }))
  }>${FormGrid({ fields: parts.map(field) })}</div>`;
}
