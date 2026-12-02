import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";
import { FormErrorAlert } from "../alert/alert.ts";
import { labelAttrs, resolveLabels } from "../../shared/labels.ts";

/** The words a validated `Form` prints of its own (form.js; every other message is the browser's or the field's `messages`). */
export type FormLabels = {
  /** Reported on a confirm field (`match`) that differs, when the field has no `messages.match`. @default "Does not match" */
  mismatch: string;
};

/** English defaults of {@link FormLabels}. */
export const FORM_LABELS: FormLabels = { mismatch: "Does not match" };

export type FormProps = {
  id?: string;
  action?: string;
  method?: "get" | "post";
  /** rAPId's `RapidFormError` (§6) — rendered as a banner above `content`. */
  error?: { message: string; fields: Readonly<Record<string, string>> };
  /**
   * Client-side validation (form.js): the browser's own constraint checks
   * (`required`, `type`, `minLength`, `pattern`, `min`/`max`, `match`) are
   * shown inline in each field's error slot on blur and on submit, with
   * the submit blocked and the first invalid field focused. Without JS the
   * browser validates natively; the server must validate regardless.
   */
  validate?: boolean;
  /**
   * Warn before leaving the page with unsaved edits (form.js): once any
   * field changes, navigating away asks for confirmation until the form
   * submits (or is swapped out by its own reply). A guarded form rendered
   * with an `error` starts unsaved, and a swap that fails (`rapid:error`)
   * puts the mark back.
   */
  guard?: boolean;
  /**
   * Submit on every change of a choice — a select, a radio, a checkbox, a
   * combobox pick — but not on typing: Enter still submits a search box
   * (shared/js/autosubmit.js). For a filter bar: give it
   * `method: "get"` and, for an in-place swap, `attrs` with `data-action`
   * / `data-target` / `data-swap` / `data-push`.
   */
  autosubmit?: boolean;
  /**
   * `view.csrfToken`: rendered as the hidden field rAPId's `csrf()`
   * middleware checks when a POST arrives without the header (a no-JS
   * submit). Pass it on every POST form.
   */
  csrfToken?: string;
  /** The field's name. @default "_csrf" */
  csrfField?: string;
  /** Built-in text, any subset replaced (see {@link FormLabels}); read by form.js, so it matters with `validate`. */
  labels?: Partial<FormLabels>;
  content: Html;
  attrs?: Attrs;
};

/**
 * The hidden CSRF field for a form the `Form` template does not build (a
 * one-button form, a form in a modal). rAPId's `csrf()` middleware reads
 * it when the `x-csrf-token` header is absent — a submit without JS.
 */
export function CsrfField(props: { token?: string; name?: string }): Html {
  return props.token === undefined
    ? html``
    : html`<input type="hidden" name="${props.name ?? "_csrf"}" value="${props.token}">`;
}

export function Form(props: FormProps): Html {
  const l = resolveLabels(FORM_LABELS, props.labels);
  const attrs: Attrs = mergeAttrs(props.attrs, {
    id: props.id,
    action: props.action,
    method: props.method ?? "post",
    "data-validate": props.validate ? "" : undefined,
    "data-guard": props.guard ? "" : undefined,
    // Re-rendered with a refusal: what it holds is still unsaved.
    "data-dirty": props.guard && props.error ? "" : undefined,
    "data-autosubmit": props.autosubmit ? "" : undefined,
    ...(props.validate ? labelAttrs({ mismatch: l.mismatch }) : {}),
  });

  return html`
    <form ${classAttrs("form", attrs)}>${CsrfField({ token: props.csrfToken, name: props.csrfField })}${props
      .error && FormErrorAlert(props.error)}${props.content}</form>
  `;
}
