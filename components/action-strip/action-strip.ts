import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon, iconOf } from "../../shared/icons.ts";
import { labelAttrs, resolveLabels } from "../../shared/labels.ts";
import type { IconSlot } from "../../shared/vocabulary.ts";
import { Sheet } from "../sheet/sheet.ts";

/** What asking first looks like for one action (the page's `ConfirmModal`, modal.js). */
export type ActionConfirm = {
  /** The question. An empty string asks with the heading alone. */
  confirm?: string;
  /** The dialog's heading for this action ("Delete folder?"). */
  confirmTitle?: string;
  /** The OK button. @default the action's own label */
  confirmLabel?: string;
  /** OK stays off until this word is typed — for what cannot be undone (a workspace name). */
  confirmType?: string;
  /** OK must be held: `true` for 1.2 s, or the time in ms. */
  confirmHold?: boolean | number;
};

/** The `data-confirm*` attributes of {@link ActionConfirm}; nothing when `confirm` is unset. */
export function confirmAttrs(c: ActionConfirm): Attrs {
  if (c.confirm === undefined) return {};
  const hold = c.confirmHold === true ? "1200" : c.confirmHold ? String(c.confirmHold) : undefined;
  return {
    "data-confirm": c.confirm,
    "data-confirm-title": c.confirmTitle,
    "data-confirm-label": c.confirmLabel,
    "data-confirm-type": c.confirmType,
    "data-confirm-hold": hold,
  };
}

export type ActionStripItem = ActionConfirm & {
  /** Visible in the phone sheet; the icon button's accessible name and hover tip from 768px. */
  label: string;
  /** The icon from 768px — a kit icon name or your own `Html`. Without one the item shows its label. */
  icon?: IconSlot;
  /** A link (GET). */
  href?: string;
  /**
   * POST to this URL: a submit button in its own small form carrying the
   * CSRF field and `fields`. A destructive action is a POST, never a link.
   * Not inside another `<form>` (HTML has no nested forms).
   */
  post?: string;
  /** Hidden fields the POST carries. */
  fields?: Readonly<Record<string, string>>;
  /** With `post`: swap the reply `outer` into this selector instead of navigating. */
  target?: string;
  /** Rendered last, after a separator, in the danger colour. */
  danger?: boolean;
  /**
   * Off: a disabled `<button>` (an `href` item is rendered as one too, since
   * a link cannot be disabled), shown dimmed in the strip and in the phone
   * sheet, which copies it.
   */
  disabled?: boolean;
  /** Attributes on the button or link (a bare button needs its hook here). */
  attrs?: Attrs;
};

/** The text `ActionStrip` and `ActionSheet` print of their own. */
export type ActionStripLabels = {
  /** The group's and the phone kebab's name when `ariaLabel` is not given. @default "Actions" */
  actions: string;
};

/** English defaults of {@link ActionStripLabels}. */
export const ACTION_STRIP_LABELS: ActionStripLabels = { actions: "Actions" };

/** Where a collapsible strip starts: folded behind its ⋮, or with its icons showing. */
export type ActionStripCollapseStart = "collapsed" | "expanded";

/** What expands a folded strip: its ⋮ alone, or also a pointer resting on the row or card. */
export type ActionStripCollapseOpen = "click" | "hover";

/**
 * `ActionStrip({ collapse })` spelled out. `true` is `{ start: "collapsed",
 * open: "click" }`.
 */
export type ActionStripCollapse = {
  /**
   * `"collapsed"`: from 768px only the ⋮ shows; pressing it slides the
   * icons out over the row's or card's content towards its start (an
   * overlay with its own ground, so nothing beside it moves), and Escape,
   * a press outside, running an action, focus leaving or another strip
   * opening fold them back. `"expanded"`: the icons show in their own room
   * from the first paint (`is-open` and `aria-expanded="true"` are in the
   * markup) and the ⋮ folds and unfolds them in place — their room is
   * kept, so nothing moves either way, and since they cover nothing only
   * the ⋮ folds them. @default "collapsed"
   */
  start?: ActionStripCollapseStart;
  /**
   * `"hover"`: a fine pointer resting on the row or card (the nearest
   * `tr`, `.card` or `[data-action-strip-scope]`) also expands a folded
   * strip, after a short intent delay, and leaving folds what the hover
   * opened after a grace period. Never the only way in: the ⋮ and the
   * keyboard work the same. @default "click"
   */
  open?: ActionStripCollapseOpen;
};

export type ActionStripProps = {
  /** Base id; derive it from the row or card key (§4). */
  id: string;
  /** The actions, in order; the `danger` ones are drawn last, after a separator. */
  items: ActionStripItem[];
  /** Name of the group, the kebab and the sheet's heading: say which thing ("Actions for INV-2048"). */
  ariaLabel?: string;
  /** The shared sheet the phone kebab opens. @default "#action-sheet" ({@link ActionSheet}) */
  sheet?: string;
  /** `view.csrfToken`, for the items that `post`. */
  csrfToken?: string;
  /** The hidden field's name `csrfToken` posts under. @default "_csrf" */
  csrfField?: string;
  /** Show the icons at every width, never the kebab (a toolbar with room for them). No effect with `collapse`. */
  always?: boolean;
  /**
   * From 768px, fold the icons behind one ⋮ that expands them in place —
   * see {@link ActionStripCollapse}. Below 768 nothing changes: the same ⋮
   * opens the page's ActionSheet. Without the script the icons show and
   * the ⋮ is hidden, as for a plain strip.
   */
  collapse?: boolean | ActionStripCollapse;
  /** Built-in text, any subset replaced — see {@link ActionStripLabels}. */
  labels?: Partial<ActionStripLabels>;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/** One item: a link, a POST form or a bare button, icon-only when it has an icon. */
function stripItem(i: ActionStripItem, props: ActionStripProps): Html {
  const iconOnly = i.icon !== undefined;
  const cls = cx(
    "btn btn--ghost btn--sm action-strip__item",
    iconOnly && "btn--icon",
    i.danger && "action-strip__item--danger",
  );
  const attrs: Attrs = mergeAttrs(i.attrs, {
    ...confirmAttrs(i),
    "data-confirm-tone": i.danger && i.confirm !== undefined ? "danger" : undefined,
    "data-tip": iconOnly ? i.label : undefined,
    "data-action-strip-item": "",
    disabled: i.disabled ? "" : undefined,
  });
  const body = iconOnly
    ? html`${iconOf(i.icon!, 16)}<span class="sr-only" data-action-strip-label>${i.label}</span>`
    : html`<span data-action-strip-label>${i.label}</span>`;
  if (i.href && !i.disabled) return html`<a ${classAttrs(cls, { ...attrs, href: i.href })}>${body}</a>`;
  if (!i.post || i.disabled) return html`<button type="button" ${classAttrs(cls, attrs)}>${body}</button>`;
  const fields = Object.entries(i.fields ?? {}).map(([name, value]) =>
    html`<input type="hidden" name="${name}" value="${value}">`
  );
  const csrf = props.csrfToken === undefined
    ? ""
    : html`<input type="hidden" name="${props.csrfField ?? "_csrf"}" value="${props.csrfToken}">`;
  return html`
    <form class="action-strip__form" method="post" action="${i.post}"
      ${renderAttrs({
        "data-action": i.target ? i.post : undefined,
        "data-target": i.target,
        "data-swap": i.target ? "outer" : undefined,
      })}>${csrf}${fields}<button type="submit" ${classAttrs(cls, attrs)}>${body}</button></form>
  `;
}

/**
 * A row's, a card's or a list item's actions as icon buttons from 768px —
 * each named by its label (screen readers) and showing it on hover and
 * keyboard focus (`data-tip`) — and below 768 one kebab that opens the
 * page's one {@link ActionSheet} with the same actions as labelled rows.
 * The sheet is filled from this strip when it opens, so the actions are
 * written once and every row shares one dialog.
 *
 * Items link (`href`), POST (`post`, swapped with `target`) or are bare
 * buttons; any may ask first (`confirm`, `confirmType`, `confirmHold`).
 * A pick in the sheet closes it and clicks the strip's own item, so a
 * confirmation, a swap or a script hooked on that item runs exactly as it
 * would from the icon. Without the script the strip shows its items at
 * every width and the kebab is hidden.
 *
 * `collapse` folds the icons behind the same ⋮ from 768px too (see
 * {@link ActionStripCollapse}): one button that expands the strip in place
 * on a desktop and opens the sheet on a phone.
 */
export function ActionStrip(props: ActionStripProps): Html {
  const l = resolveLabels(ACTION_STRIP_LABELS, props.labels);
  const name = props.ariaLabel ?? l.actions;
  const plain = props.items.filter((i) => !i.danger);
  const danger = props.items.filter((i) => i.danger);
  const item = (i: ActionStripItem) => stripItem(i, props);
  const collapse = props.collapse === true ? {} : props.collapse || undefined;
  const expanded = collapse?.start === "expanded";
  const root = classAttrs(
    "action-strip",
    mergeAttrs(props.attrs, {
      id: props.id,
      role: "group",
      "aria-label": name,
      "data-action-strip": props.sheet ?? "#action-sheet",
      "data-action-strip-collapse": collapse ? collapse.open ?? "click" : undefined,
    }),
    props.always && !collapse && "action-strip--always",
    collapse && "action-strip--collapse",
    expanded && "action-strip--start-expanded is-open",
  );
  const items = html`${plain.map(item)}${
    danger.length ? html`<span class="action-strip__sep" aria-hidden="true"></span>${danger.map(item)}` : ""
  }`;
  if (collapse) {
    const itemsId = `${props.id}-items`;
    return html`
      <div ${root}><div class="action-strip__items" id="${itemsId}">${items}</div><button type="button"
          class="btn btn--ghost btn--sm btn--icon action-strip__more" aria-expanded="${expanded
            ? "true"
            : "false"}" aria-controls="${itemsId}" data-action-strip-more>${Icon("kebab", {
              size: 16,
            })}<span class="sr-only">${name}</span></button></div>
    `;
  }
  return html`
    <div
      ${root}><div class="action-strip__items">${plain.map(item)}${danger.length
        ? html`<span class="action-strip__sep" aria-hidden="true"></span>${danger.map(item)}`
        : ""}</div><button type="button" class="btn btn--ghost btn--sm btn--icon action-strip__more js-only" aria-haspopup="dialog"
        data-action-strip-more>${Icon("kebab", { size: 16 })}<span class="sr-only">${name}</span></button></div>
  `;
}

/** The text `ActionSheet` prints of its own. */
export type ActionSheetLabels = {
  /** Heading when the strip names none. @default "Actions" */
  title: string;
  /** The sheet's close button. @default "Close" */
  close: string;
};

/** English defaults of {@link ActionSheetLabels}. */
export const ACTION_SHEET_LABELS: ActionSheetLabels = { title: "Actions", close: "Close" };

export type ActionSheetProps = {
  /** The `<dialog>`'s id, which a strip's `sheet` selector names. @default "action-sheet" */
  id?: string;
  /** Built-in text — see {@link ActionSheetLabels}. */
  labels?: Partial<ActionSheetLabels>;
  /** Extra attributes on the `<dialog>`; a `class` merges. */
  attrs?: Attrs;
};

/**
 * The page's one sheet of actions, which every {@link ActionStrip}'s phone
 * kebab opens: a bottom `Sheet` whose heading becomes the strip's name and
 * whose list is filled, when it opens, from that strip's items (one row
 * drawn from the `<template>` here per item: its icon and its label).
 * Render it once per page, near the end of `<body>` (the core template's
 * `actionSheet` option does).
 */
export function ActionSheet(props: ActionSheetProps = {}): Html {
  const l = resolveLabels(ACTION_SHEET_LABELS, props.labels);
  const id = props.id ?? "action-sheet";
  return Sheet({
    id,
    title: l.title,
    side: "bottom",
    size: "sm",
    labels: { close: l.close },
    attrs: mergeAttrs(props.attrs, {
      class: cx("action-sheet", props.attrs?.class as string | undefined),
      "data-action-sheet": "",
      ...labelAttrs({ title: l.title }),
    }),
    body: html`
      <ul class="action-sheet__list" data-action-sheet-list></ul>
      <template data-action-sheet-item>
        <li><button
            type="button" class="action-sheet__item"><span class="action-sheet__icon" aria-hidden="true"></span><span
              class="action-sheet__label"></span></button></li>
      </template>
      <template data-action-sheet-sep>
        <li class="action-sheet__sep" aria-hidden="true"></li>
      </template>
    `,
  });
}
