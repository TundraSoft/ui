import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon } from "../../shared/icons.ts";
import { labelAttrs, resolveLabels } from "../../shared/labels.ts";

/** The text `Modal` prints of its own. */
export type ModalLabels = {
  /** Accessible name of the × button in the header. Default "Close". */
  close: string;
  /** With `guard`: the heading of the question asked before unsaved input is thrown away. Default "Discard changes?" */
  guardTitle: string;
  /** With `guard`: the question's text. Default "What you entered here will be lost." */
  guardText: string;
  /** With `guard`: the button that closes anyway. Default "Discard" */
  guardConfirm: string;
};

/** English defaults of `ModalLabels`. */
export const MODAL_LABELS: ModalLabels = {
  close: "Close",
  guardTitle: "Discard changes?",
  guardText: "What you entered here will be lost.",
  guardConfirm: "Discard",
};

/** Width of a `Modal`: sm 24rem, md 32rem, lg 48rem, full the whole viewport (less a margin). */
export type ModalSize = "sm" | "md" | "lg" | "full";

/**
 * A `Modal` below 576px: `sheet` docks it to the bottom edge, full width,
 * growing with its content up to nearly the full height (the body scrolls
 * beyond that); `center` keeps the floating box; `full` fills the screen.
 */
export type ModalPhone = "sheet" | "center" | "full";

/** The heading level of a dialog's title. */
export type DialogHeadingLevel = 2 | 3 | 4 | 5 | 6;

export type ModalProps = {
  /** The `<dialog>`'s id: a `data-modal-open="#<id>"` trigger opens it, and the title is `<id>-title`. */
  id: string;
  /**
   * Heading in the header. Without one the header holds only the ×: give
   * `ariaLabel`. A dialog with no header at all is `closable: false`,
   * which also turns off Escape and the backdrop.
   */
  title?: string | Html;
  /** The content between the header and the footer; it scrolls when it is too tall for the dialog. */
  body: string | Html;
  /**
   * The row of actions under the body, aligned to the end; it stays in view while a long body scrolls. Without it there
   * is no footer.
   */
  footer?: string | Html;
  /** Accessible name when there is no visible title. */
  ariaLabel?: string;
  /**
   * Ids (space-separated) of what describes the dialog — read after its
   * name when it opens (`aria-describedby`). Give the intro paragraph of a
   * body an id and name it here.
   */
  describedBy?: string;
  /** The title's heading level. @default 2 */
  headingLevel?: DialogHeadingLevel;
  /** The box's width, see {@link ModalSize}. @default "md" */
  size?: ModalSize;
  /** How it sits on a phone (below 576px). @default "sheet" */
  phone?: ModalPhone;
  /**
   * `false`: a flow that must finish — no × in the header, and the
   * backdrop and Escape do nothing either. Its own buttons (a footer's
   * Cancel, `[data-modal-close]`) are the only way out, so give it one.
   * @default true
   */
  closable?: boolean;
  /**
   * `false`: the × stays, but the backdrop and Escape do nothing, so a
   * misclick never throws away a half-filled form. @default true
   */
  dismissible?: boolean;
  /**
   * Ask before closing it while it holds unsaved input: typing in it marks
   * it dirty, and the backdrop, Escape, the × or Cancel then ask in the
   * page's `ConfirmModal` ("Discard changes?", `labels.guard*`) first. A
   * valid submit or a reset clears the mark, and so does an `Editor`'s
   * autosave when its text is the only thing changed.
   */
  guard?: boolean;
  /** Built-in text; see `ModalLabels`. */
  labels?: Partial<ModalLabels>;
  /**
   * Open as soon as it is on the page — on load, and when a swap puts it
   * there (modal.js). Re-render a form's modal with `open` after a failed
   * submit so its errors are in front of the person, not behind a click.
   */
  open?: boolean;
  /**
   * Put the forms inside back to how they rendered whenever the dialog
   * closes (Cancel, the close button, Escape, the backdrop): values, and
   * the validator's state with them — touched marks, inline errors,
   * `aria-invalid`. A quick-create dialog then opens clean the second
   * time. modal.js calls `form.reset()`; every kit control follows a reset.
   */
  resetOnClose?: boolean;
  /** Extra attributes on the `<dialog>`; a `class` merges. */
  attrs?: Attrs;
};

/** A dialog's title at its heading level (no `raw()`: one literal tag per level). */
export function dialogHeading(
  level: DialogHeadingLevel | undefined,
  className: string,
  id: string,
  title: string | Html,
): Html {
  switch (level) {
    case 3:
      return html`<h3 class="${className}" id="${id}">${title}</h3>`;
    case 4:
      return html`<h4 class="${className}" id="${id}">${title}</h4>`;
    case 5:
      return html`<h5 class="${className}" id="${id}">${title}</h5>`;
    case 6:
      return html`<h6 class="${className}" id="${id}">${title}</h6>`;
    default:
      return html`<h2 class="${className}" id="${id}">${title}</h2>`;
  }
}

/**
 * A native `<dialog>` — open it with any trigger carrying
 * `attrs: { "data-modal-open": "#<id>" }` (see modal.js), never by
 * toggling a CSS class; `.showModal()` is what gets the browser's
 * built-in focus-trapping and `::backdrop` for free.
 *
 * With a form inside, focus starts on the field marked `autofocus`, else
 * on the first one; without one, on the ×. Opened by touch it stays on the
 * ×, so the phone's keyboard does not cover the form.
 */
export function Modal(props: ModalProps): Html {
  const l = resolveLabels(MODAL_LABELS, props.labels);
  const titleId = `${props.id}-title`;
  const size = props.size ?? "md";
  const phone = props.phone ?? "sheet";
  const closable = props.closable !== false;
  return html`<dialog${
    classAttrs(
      "modal",
      mergeAttrs(props.attrs, { id: props.id }),
      size !== "md" && `modal--${size}`,
      phone !== "sheet" && `modal--phone-${phone}`,
    )
  }${
    renderAttrs({
      "aria-labelledby": props.title ? titleId : undefined,
      "aria-label": props.title ? undefined : props.ariaLabel,
      "aria-describedby": props.describedBy,
      "data-modal-autoopen": props.open ? "" : undefined,
      "data-dialog-reset-on-close": props.resetOnClose ? "" : undefined,
      "data-dialog-dismiss": !closable || props.dismissible === false ? "button" : undefined,
      "data-dialog-guard": props.guard ? "" : undefined,
      ...(props.guard
        ? labelAttrs({ guardTitle: l.guardTitle, guardText: l.guardText, guardConfirm: l.guardConfirm })
        : {}),
    })
  }>${
    (props.title || closable) &&
    html`
      <div
        class="modal__header">${props.title
          ? dialogHeading(props.headingLevel, "modal__title", titleId, props.title)
          : html`<span></span>`}${closable
          ? html`<button type="button" class="modal__close" data-modal-close aria-label="${l.close}">${
            Icon("x", { size: 16 })
          }</button>`
          : ""}</div>
    `
  }<div class="modal__body" data-dropdown-clip>${props.body}</div>${
    props.footer && html`<div class="modal__footer">${props.footer}</div>`
  }</dialog>`;
}

/** The text `ConfirmModal` prints of its own. */
export type ConfirmModalLabels = Pick<ModalLabels, "close"> & {
  /** The dialog's heading, when `title` is not given. Default "Are you sure?". */
  title: string;
  /**
   * The OK button when the trigger says nothing better: a trigger's
   * `data-confirm-label` wins, then the trigger's own text ("Delete
   * folder" asks with a "Delete folder" button), then this. Also sent to
   * modal.js (`data-label-confirm`). Default "Confirm".
   */
  confirm: string;
  /** The button that drops the action. Default "Cancel". */
  cancel: string;
  /**
   * Above the field of a type-to-confirm question (`data-confirm-type`);
   * `{value}` is what has to be typed. Default "Type {value} to confirm."
   */
  type: string;
  /** Read after the OK button's name when it must be held (`data-confirm-hold`). Default "Press and hold to confirm" */
  hold: string;
};

/** English defaults of `ConfirmModalLabels`. */
export const CONFIRM_MODAL_LABELS: ConfirmModalLabels = {
  close: MODAL_LABELS.close,
  title: "Are you sure?",
  confirm: "Confirm",
  cancel: "Cancel",
  type: "Type {value} to confirm.",
  hold: "Press and hold to confirm",
};

export type ConfirmModalProps = {
  /** The `<dialog>`'s id; the question's text is `<id>-text`. @default "confirm-dialog" */
  id?: string;
  /** The dialog's heading. @default `labels.title` ("Are you sure?") */
  title?: string;
  /** Built-in text; see `ConfirmModalLabels`. */
  labels?: Partial<ConfirmModalLabels>;
  /** Extra attributes on the `<dialog>`; a `class` merges. */
  attrs?: Attrs;
};

/**
 * The page's one confirmation dialog. Any link, button or submit button
 * carrying `data-confirm="<question>"` (`RowAction.confirm`, or `attrs`)
 * asks here first; Confirm carries on with exactly what was clicked —
 * same submitter, same swap — Cancel or Escape drops it. The OK button
 * turns danger when the trigger is a danger button, by `variant` or `tone` (or carries
 * `data-confirm-tone="danger"`). Render it once per page (the core
 * template does, unless `confirmDialog: false`); without it modal.js
 * falls back to the browser's `confirm()`, whose only words are the
 * trigger's own question and the browser's buttons.
 *
 * It is an `alertdialog` described by its question, so a screen reader
 * reads what is being confirmed as it opens. Focus starts on OK, or on
 * Cancel when the action is destructive (a danger tone), so a stray Enter
 * never deletes.
 *
 * More on the trigger: `data-confirm-title` (the heading), an empty
 * `data-confirm=""` (a heading alone, no text), `data-confirm-label` (the
 * OK button, else the trigger's own text), `data-confirm-type="<word>"`
 * (OK stays off until the word is typed — deleting a workspace) and
 * `data-confirm-hold="<ms>"` (OK must be held that long, Button({ hold })).
 */
export function ConfirmModal(props: ConfirmModalProps = {}): Html {
  const l = resolveLabels(CONFIRM_MODAL_LABELS, props.labels, { title: props.title });
  const id = props.id ?? "confirm-dialog";
  return Modal({
    id,
    title: l.title,
    labels: { close: l.close },
    phone: "center",
    describedBy: `${id}-text`,
    attrs: mergeAttrs(props.attrs, {
      class: cx("modal--confirm", props.attrs?.class as string | undefined),
      role: "alertdialog",
      "data-confirm-dialog": "",
      ...labelAttrs({ confirm: l.confirm }),
    }),
    body: html`
      <p class="modal__text" id="${id}-text" data-confirm-text></p><label class="modal__type" data-confirm-type-field
        hidden><span
              class="modal__type-label"${renderAttrs(
                labelAttrs({ type: l.type }),
              )}></span><input class="input" type="text" autocomplete="off" spellcheck="false" data-confirm-type-input></label>
    `,
    footer: html`
      <button type="button" class="btn btn--ghost" data-modal-close>${l
        .cancel}</button><button type="button" class="btn"
        data-confirm-ok><span data-confirm-ok-text>${l.confirm}</span><span class="btn__hold" aria-hidden="true"
          data-confirm-ok-fill></span><span class="sr-only" data-confirm-hold-hint hidden>. ${l.hold}</span></button>
    `,
  });
}
