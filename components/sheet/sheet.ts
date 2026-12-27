import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";
import { Icon } from "../../shared/icons.ts";
import { labelAttrs, resolveLabels } from "../../shared/labels.ts";
import { dialogHeading, type DialogHeadingLevel, MODAL_LABELS, type ModalLabels } from "../modal/modal.ts";

/** The text `Sheet` prints of its own: the same words as `Modal`'s. */
export type SheetLabels = ModalLabels;

/** English defaults of `SheetLabels`. */
export const SHEET_LABELS: SheetLabels = { ...MODAL_LABELS };

/** Which edge the panel comes from on a wide screen; below 768px every sheet is a bottom sheet. */
export type SheetSide = "end" | "start" | "bottom";

/** Panel width (height for a bottom sheet): sm 20rem, md 28rem, lg 40rem. */
export type SheetSize = "sm" | "md" | "lg";

export type SheetProps = {
  /** Required: a trigger opens it by id (`data-sheet-open="#<id>"`). */
  id: string;
  /** Heading in the sticky header; omit for a bare panel and give `ariaLabel`. */
  title?: string | Html;
  /** The scrolling content. */
  body: string | Html;
  /** Sticky row at the foot — the actions of a form in the sheet. */
  footer?: string | Html;
  /** Edge it slides in from. @default "end" */
  side?: SheetSide;
  /** The panel's width, or a bottom sheet's height, see {@link SheetSize}. @default "md" */
  size?: SheetSize;
  /** Accessible name when there is no visible title. */
  ariaLabel?: string;
  /** Ids (space-separated) of what describes the sheet (`aria-describedby`), read after its name. */
  describedBy?: string;
  /** The title's heading level. @default 2 */
  headingLevel?: DialogHeadingLevel;
  /** Built-in text; see `SheetLabels`. */
  labels?: Partial<SheetLabels>;
  /**
   * Open as soon as it is on the page — on load, and when a swap puts it
   * there (sheet.js). Re-render a form's sheet with `open` after a failed
   * submit so its errors are in front of the person.
   */
  open?: boolean;
  /**
   * `false`: a flow that must finish — no × in the header, and the
   * backdrop and Escape do nothing either. Its own buttons (a footer's
   * Cancel, `[data-sheet-close]`) are the only way out, so give it one.
   * @default true
   */
  closable?: boolean;
  /**
   * `false`: the × stays, but the backdrop and Escape do nothing, so a
   * misclick never throws away a half-filled form. @default true
   */
  dismissible?: boolean;
  /** Ask before closing it while it holds unsaved input; see `Modal`'s `guard`. */
  guard?: boolean;
  /** Reset the forms inside whenever it closes; see `Modal`'s `resetOnClose`. */
  resetOnClose?: boolean;
  /** Extra attributes on the `<dialog>`; a `class` merges. */
  attrs?: Attrs;
};

/**
 * A side panel for a secondary task — a detail view, an edit form, a
 * filter rail — that keeps the page behind it in sight. A native
 * `<dialog>` opened with `.showModal()` (focus trap and `::backdrop` for
 * free) by any element carrying `data-sheet-open="#<id>"`; closed by
 * `[data-sheet-close]`, a click on the backdrop, or Escape (`closable`,
 * `dismissible` and `guard` narrow that). Slides in from `side` on a wide
 * screen; below 768px it is always a bottom sheet with a drag handle,
 * capped at 85% of the small viewport, scrolling inside, its footer clear
 * of the home indicator. Focus starts on a form's `autofocus` or first
 * field, as in `Modal`. The header and footer stay put while the body
 * scrolls. `sheet:open` (detail.trigger) and `sheet:close` bubble from it.
 */
export function Sheet(props: SheetProps): Html {
  const l = resolveLabels(SHEET_LABELS, props.labels);
  const titleId = `${props.id}-title`;
  const side = props.side ?? "end";
  const size = props.size ?? "md";
  const closable = props.closable !== false;
  const rootAttrs = classAttrs(
    "sheet",
    mergeAttrs(props.attrs, {
      id: props.id,
      "aria-labelledby": props.title ? titleId : undefined,
      "aria-label": props.title ? undefined : props.ariaLabel,
      "aria-describedby": props.describedBy,
      "data-sheet": "",
      "data-sheet-autoopen": props.open ? "" : undefined,
      "data-dialog-dismiss": !closable || props.dismissible === false ? "button" : undefined,
      "data-dialog-guard": props.guard ? "" : undefined,
      "data-dialog-reset-on-close": props.resetOnClose ? "" : undefined,
      ...(props.guard
        ? labelAttrs({ guardTitle: l.guardTitle, guardText: l.guardText, guardConfirm: l.guardConfirm })
        : {}),
    }),
    `sheet--${side}`,
    `sheet--${size}`,
  );
  const title = props.title
    ? dialogHeading(props.headingLevel, "sheet__title", titleId, props.title)
    : html`<span></span>`;
  const close = closable
    ? html`<button type="button" class="sheet__close" data-sheet-close aria-label="${l.close}">${
      Icon("x", { size: 16 })
    }</button>`
    : "";
  const header = props.title || closable ? html`<div class="sheet__header">${title}${close}</div>` : "";
  const footer = props.footer ? html`<div class="sheet__footer">${props.footer}</div>` : "";
  const handle = html`<span class="sheet__handle" aria-hidden="true"></span>`;
  const body = html`<div class="sheet__body" data-dropdown-clip>${props.body}</div>`;
  return html`
    <dialog${rootAttrs}>
      <div class="sheet__panel">${handle}${header}${body}${footer}</div>
      </dialog>
  `;
}
