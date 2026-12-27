import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";
import { FormErrorAlert } from "../alert/alert.ts";
import { Button } from "../button/button.ts";
import { labelAttrs, resolveLabels } from "../../shared/labels.ts";

/** The words a validated `Form` prints of its own (form.js; every other message is the browser's or the field's `messages`). */
export type FormLabels = {
  /** Reported on a confirm field (`match`) that differs, when the field has no `messages.match`. @default "Does not match." */
  mismatch: string;
  /** The save bar's text and its region's name (`saveBar`). @default "Unsaved changes" */
  unsaved: string;
  /** The save bar's reset button. @default "Discard" */
  discard: string;
  /** The save bar's Cancel link, in place of Discard (`saveBar: { cancelHref }`). @default "Cancel" */
  cancel: string;
  /** The save bar's submit button. @default "Save" */
  save: string;
};

/** English defaults of {@link FormLabels}. */
export const FORM_LABELS: FormLabels = {
  mismatch: "Does not match.",
  unsaved: "Unsaved changes",
  discard: "Discard",
  cancel: "Cancel",
  save: "Save",
};

/** Options of `Form({ saveBar })` beyond `true`. */
export type FormSaveBar = {
  /**
   * Render a Cancel link to this URL (`labels.cancel`) in place of the
   * Discard reset button: the way out of an edit page. Following it does
   * not ask about the unsaved edits — leaving them is what it is for.
   */
  cancelHref?: string;
};

export type FormProps = {
  /** The form's id. */
  id?: string;
  /** The URL it submits to. @default the page's own URL */
  action?: string;
  /** The HTTP method. @default "post" */
  method?: "get" | "post";
  /**
   * rAPId's `RapidFormError` (§6) — rendered as an error summary above
   * `content` (`FormErrorAlert`): one link per field that focuses it.
   */
  error?: { message: string; fields: Readonly<Record<string, string>> };
  /**
   * The label of each field name in the error summary (`{ email: "Email" }`).
   * A name left out takes its control's label in the form once form.js runs.
   */
  fieldLabels?: Readonly<Record<string, string>>;
  /** The control id of each field name, where it differs from the name (the summary's links). */
  fieldIds?: Readonly<Record<string, string>>;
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
   * `method: "get"`, `layout: false` with the bar's own row class in
   * `attrs` (the kit's layout is a column), and, for an in-place swap,
   * `data-action` / `data-target` / `data-swap` / `data-push` in `attrs`.
   */
  autosubmit?: boolean;
  /**
   * A bar pinned to the bottom of the screen while the form holds unsaved
   * edits: "Unsaved changes", Discard (a reset — every kit control goes back
   * to the value it was rendered with) and Save (a submit, which shows the
   * button's loading state while rAPId's request runs). It turns `guard`
   * on, which is what tracks the edits; a form with `autosubmit` saves as
   * it goes and never shows one. The bar is the form's last child, sticky
   * above the safe area and a `RailLayout` phone tab bar
   * (`--layout-tabbar-height`); its room at the form's end is kept while it
   * is hidden, so showing it moves nothing. Without JS it stays up, buttons
   * only, since nothing can tell the form is unsaved. An object turns it
   * on with options: `{ cancelHref }` puts a Cancel link where Discard
   * was. @default false
   */
  saveBar?: boolean | FormSaveBar;
  /**
   * The kit's form layout: the `.form` class, a column of fields with a gap
   * between them. `false` renders no class of the kit's own, so the
   * `<form>` takes the layout of whatever class `attrs` gives it, or none:
   * a filter bar laid out as a row, a one-button form in a table row, a
   * menu or a sentence (sign out, pause, delete), where a flex column
   * would stretch the button to the form's width. Everything else stays as
   * it is with the layout: the CSRF field, the error banner, and the
   * `data-validate` / `data-guard` / `data-dirty` / `data-autosubmit`
   * hooks the scripts read. @default true
   */
  layout?: boolean;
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
  /** The fields and buttons. */
  content: Html;
  /** Extra attributes on the `<form>` (`data-action`, `data-target`, `enctype`); a `class` merges. */
  attrs?: Attrs;
};

/**
 * The hidden CSRF field for a form the `Form` template does not build: a
 * `<form>` written by hand, or markup that already sits inside a form.
 * `Form({ csrfToken })` renders it for you, and `Form({ layout: false })`
 * covers a one-button form without the kit's column layout. rAPId's
 * `csrf()` middleware reads it when the `x-csrf-token` header is absent —
 * a submit without JS.
 */
export function CsrfField(props: { token?: string; name?: string }): Html {
  return props.token === undefined
    ? html``
    : html`<input type="hidden" name="${props.name ?? "_csrf"}" value="${props.token}">`;
}

/** The save bar `Form({ saveBar })` renders as the form's last child; form.js shows it while the form is unsaved. */
function SaveBar(l: FormLabels, opts: FormSaveBar): Html {
  return html`
    <div class="form-savebar" role="region" aria-label="${l.unsaved}"
      data-form-savebar><span class="form-savebar__text">${l
        .unsaved}</span><span class="form-savebar__actions">${Button(
          opts.cancelHref
            ? {
              label: l.cancel,
              variant: "ghost",
              size: "sm",
              href: opts.cancelHref,
              attrs: { "data-form-savebar-cancel": "" },
            }
            : { label: l.discard, variant: "ghost", size: "sm", type: "reset" },
        )}${Button({
          label: l.save,
          variant: "primary",
          size: "sm",
          type: "submit",
          attrs: { "data-form-savebar-save": "" },
        })}</span></div>
  `;
}

/**
 * A `<form>` with the kit's column of fields, its CSRF field and an error
 * summary, and by option inline validation, a warning about unsaved edits, a
 * save bar or submit-on-change.
 */
export function Form(props: FormProps): Html {
  const l = resolveLabels(FORM_LABELS, props.labels);
  const saveBar = Boolean(props.saveBar) && !props.autosubmit;
  const saveBarOpts: FormSaveBar = typeof props.saveBar === "object" ? props.saveBar : {};
  const guard = props.guard || saveBar;
  const attrs: Attrs = mergeAttrs(props.attrs, {
    id: props.id,
    action: props.action,
    method: props.method ?? "post",
    "data-validate": props.validate ? "" : undefined,
    "data-guard": guard ? "" : undefined,
    // Re-rendered with a refusal: what it holds is still unsaved.
    "data-dirty": guard && props.error ? "" : undefined,
    "data-autosubmit": props.autosubmit ? "" : undefined,
    ...(props.validate ? labelAttrs({ mismatch: l.mismatch }) : {}),
  });

  return html`
    <form ${classAttrs(props.layout !== false && "form", attrs, saveBar && "form--savebar")}>${CsrfField({
      token: props.csrfToken,
      name: props.csrfField,
    })}${props
      .error && FormErrorAlert(props.error, { fieldLabels: props.fieldLabels, ids: props.fieldIds })}${props
      .content}${saveBar && SaveBar(l, saveBarOpts)}</form>
  `;
}
