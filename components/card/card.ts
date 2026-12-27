import { type Html, html, render } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon } from "../../shared/icons.ts";
import { inline } from "../../shared/inline.ts";
import { fillLabel, resolveLabels } from "../../shared/labels.ts";
import type { Tone } from "../../shared/vocabulary.ts";
import { Badge } from "../badge/badge.ts";
import type { ActionStripCollapse } from "../action-strip/action-strip.ts";
import { type RowAction, RowActions } from "../data-table/data-table.ts";
import { CsrfField } from "../form/form.ts";
import type { RatioValue } from "../ratio/ratio.ts";

export type CardVariant = "outlined" | "elevated" | "flat" | "danger";
export type CardOrientation = "vertical" | "horizontal";
/**
 * The root element. `form` is for a card that is itself a form (see
 * {@link CardEdit}); give it `action` / `method` through `attrs`, and no
 * `menu` item that posts (a form inside a form is dropped by the parser).
 */
export type CardTag = "div" | "a" | "button" | "form";
/** The tone of `Card({ status })` — the edge's colour and the badge's. */
export type CardStatusTone = Tone;
/** How `Card({ menu })` shows its actions: the kit's Dropdown behind a ⋮, or icon buttons ({@link RowActions} `icons`). */
export type CardMenuDisplay = "menu" | "icons";

/** The heading level of a card's title (`<h2>` … `<h6>`). */
export type CardHeadingLevel = 2 | 3 | 4 | 5 | 6;

export type CardMediaProps = {
  /** The image's URL. */
  src: string;
  /** The image's `alt` text. */
  alt: string;
  /** The media's shape, in the `Ratio` component's vocabulary. @default "16x9" */
  ratio?: RatioValue;
  /** Defaults to lazy — cards are usually many in a list. Use "eager" for
   * a hero that is in the first viewport. */
  loading?: "lazy" | "eager";
  /** Content pinned over the media, e.g. a title on a feature image. */
  overlay?: string | Html;
  /** Extra attributes on the media's box; a `class` merges. */
  attrs?: Attrs;
};

export type CardHeaderProps = {
  /** Before the title: an `Avatar` or an icon. */
  avatar?: string | Html;
  /**
   * The card's title, rendered as a heading (`<h3 class="card__title">`
   * unless `headingLevel` says otherwise), so a screen-reader user can move
   * from card to card by heading. Markup that is itself a heading
   * (`html\`<h2>…</h2>\``) is kept as it is, in a plain wrapper.
   */
  title?: string | Html;
  /** A quieter line under the title. */
  subtitle?: string | Html;
  /** e.g. a kebab menu button. Sits above the stretched link (see `href`
   * on `CardProps`) so it stays independently clickable. */
  actions?: string | Html;
  /**
   * The level of the title's heading: match the page's outline (a grid of
   * cards under an `<h2>` section is `3`). It keeps the card's own type
   * size whatever the level. A card that is a `<button>` (`tag: "button"`)
   * cannot hold a heading, so its title stays a plain line. @default 3
   */
  headingLevel?: CardHeadingLevel;
  /** Extra attributes on the header; a `class` merges. */
  attrs?: Attrs;
};

export type CardFooterProps = {
  /** What the footer holds, usually buttons. */
  content: string | Html;
  /** Push the first and last items to opposite ends. @default false */
  split?: boolean;
  /** Extra attributes on the footer; a `class` merges. */
  attrs?: Attrs;
};

/** The words a `Card` prints of its own. */
export type CardLabels = {
  /** Screen-reader text of the full-card link of a card with `href` and no title. @default "View" */
  view: string;
  /** Accessible name of the `menu` kebab and its group; `{title}` is the card's title (empty when it is markup). @default "Actions for {title}" */
  actions: string;
  /** Accessible name of the `select` checkbox; `{title}` as above. @default "Select {title}" */
  select: string;
  /** The `edit` button. @default "Edit" */
  edit: string;
};

/** English defaults of {@link CardLabels}. */
export const CARD_LABELS: CardLabels = {
  view: "View",
  actions: "Actions for {title}",
  select: "Select {title}",
  edit: "Edit",
};

/**
 * `Card({ menu })`: the card's actions behind a ⋮ in its header — the same
 * {@link RowActions} a table row uses, so items link (`href`), POST
 * (`post`, swapped with `target`) or are bare buttons, and any may
 * `confirm` first. The card also opens it on a right-click, or on
 * Shift+F10 / the menu key while focus is inside it (card.js), as an
 * Explorer row does: one menu, not a second context menu to keep in step.
 */
export type CardMenu = {
  /** The actions, in order (see `RowAction`). */
  items: RowAction[];
  /** @default "menu" — see {@link CardMenuDisplay}. */
  display?: CardMenuDisplay;
  /**
   * `display: "icons"`: fold the icons behind one ⋮ from 768px that slides
   * them out over the header — see `ActionStripCollapse` (start collapsed
   * or expanded, open on click or also on hover).
   */
  collapse?: boolean | ActionStripCollapse;
  /** Base id of the menu (the Dropdown is `<id>-menu`). @default the card's `id` (required when this is not set) */
  id?: string;
  /** Name of the kebab and the group. @default `labels.actions` with the card's title */
  ariaLabel?: string;
  /** `view.csrfToken`, for the items that `post`. */
  csrfToken?: string;
  /** The name of the CSRF field the `post` items send with `csrfToken`. @default "_csrf" */
  csrfField?: string;
};

/**
 * `Card({ select })`: a checkbox at the start of the header, for a grid of
 * cards that is acted on in bulk (`CardGrid` wires it). Without
 * `href` the whole card is its label, so a click anywhere on it ticks it.
 */
export type CardSelect = {
  /** What the checkbox posts. */
  value: string;
  /**
   * The field name the ticked checkbox posts `value` under; `CardGrid` sets it from `selectName`.
   * @default "selected"
   */
  name?: string;
  /** Id of the form the checkbox posts with when the card is not inside it (a bulk form). */
  form?: string;
  /** Renders the checkbox ticked and the card drawn as selected. */
  checked?: boolean;
  /** The checkbox's accessible name. @default `labels.select` with the card's title */
  ariaLabel?: string;
  /** Extra attributes on the checkbox. */
  attrs?: Attrs;
};

/**
 * `Card({ status })`: a coloured edge at the card's start (logical: the
 * right in RTL) and the same state in words. Colour is never the only
 * carrier: `label` is shown as a badge, or with `badge: false` read to
 * screen readers alone (when the card says it in its own text already).
 */
export type CardStatus = {
  /** The colour of the edge and of the badge. */
  tone: CardStatusTone;
  /** The state in words ("Live", "Certificate expired"). */
  label: string;
  /** Show `label` as a dotted badge in the header. `false`: screen-reader text only. @default true */
  badge?: boolean;
};

/**
 * `Card({ edit })`: an Edit button in the header that swaps the card for
 * its edit form ({@link CardEdit}) in place — a link to `href` (a page that
 * renders the form without the runtime) carrying `data-action` +
 * `data-target="#<id>"` + `data-swap="outer"`, so rAPId fetches the form
 * and replaces the card with it. The card carries `data-morph="<id>"`
 * (components/effects) and so does the form, so the swap's View Transition
 * grows the card into the form instead of cross-fading. Needs the card's `id`.
 */
export type CardEditTrigger = {
  /** The URL of the edit form (a page without JS; the fragment on a swap). */
  href: string;
  /** The button's text. @default `labels.edit` */
  label?: string;
};

export type CardProps = Omit<CardHeaderProps, "attrs"> & {
  /** The card's id. `edit` needs it to swap the card, `menu` to name its parts. */
  id?: string;
  /** Forces the root element's tag; overrides the `href` stretched-link
   * behavior below (falls back to wrapping the whole root in `<a>`). */
  tag?: CardTag;
  /**
   * Makes the card link to `href` without wrapping the whole thing in an
   * `<a>` — the title becomes a "stretched link" covering the full card
   * (or, with no title, an invisible full-card link), so `actions`/
   * `footer` buttons keep working instead of the anchor swallowing their
   * clicks.
   */
  href?: string;
  /** Its look. @default "outlined" */
  variant?: CardVariant;
  /** The media above the content, or beside it. @default "vertical" */
  orientation?: CardOrientation;
  /** Hover/focus affordance; also makes a non-link root focusable. */
  interactive?: boolean;
  /** Draw it as the picked one. @default false */
  selected?: boolean;
  /** A picture at the top (or the side): the props of `CardMedia`. */
  media?: CardMediaProps;
  /** The card's content. */
  body?: string | Html;
  /**
   * The body takes no padding: for a `DataTable`, a list or a chart that
   * runs to the card's edges (a table in it drops its own frame). The
   * header and footer keep theirs. @default false
   */
  flush?: boolean;
  /** Under the body, usually buttons. */
  footer?: string | Html;
  /** Push the footer's first and last items to opposite ends. @default false */
  footerSplit?: boolean;
  /** Built-in text, any subset replaced (see {@link CardLabels}). */
  labels?: Partial<CardLabels>;
  /** Actions behind a ⋮ in the header, also opened by a right-click or Shift+F10 — see {@link CardMenu}. */
  menu?: CardMenu;
  /** A checkbox at the header's start — see {@link CardSelect}. */
  select?: CardSelect;
  /** A coloured start edge plus the state in words — see {@link CardStatus}. */
  status?: CardStatus;
  /** An Edit button that swaps the card for its form in place — see {@link CardEditTrigger}. */
  edit?: CardEditTrigger;
  /**
   * A control before everything else in the header: a `SortableHandle`
   * when the card is an item of a sortable grid (`CardGrid({ sortable })`
   * renders one).
   */
  handle?: Html;
  /** Escape hatch for rAPId's data-* wiring, aria-*, etc. */
  attrs?: Attrs;
};

const VARIANT_CLASS: Record<CardVariant, string> = {
  outlined: "",
  elevated: "card--elevated",
  flat: "card--flat",
  danger: "card--danger",
};

/** A label with `{title}` filled from a plain-text title (markup fills nothing). */
const withTitle = (label: string, title: CardProps["title"]) =>
  fillLabel(label, { title: typeof title === "string" ? title : "" }).trim();

/** A card's picture, in a box of a fixed ratio, so nothing moves when it loads. */
export function CardMedia(props: CardMediaProps): Html {
  const ratio = props.ratio ?? "16x9";
  const attrs = classAttrs("card__media", props.attrs, ratio !== "16x9" && `card__media--${ratio}`);

  return html`
    <div
      ${inline(attrs)}
    >
      <img src="${props.src}" alt="${props.alt}" loading="${props.loading ??
        "lazy"}" decoding="async">${props.overlay &&
        html`
          <div class="card__media-overlay">${props.overlay}</div>
        `}
    </div>
  `;
}

/** `<hN class>…</hN>` for a typed level: fixed templates, never a level spliced into markup. */
function headingTag(level: CardHeadingLevel | undefined, className: string, content: unknown): Html {
  switch (level) {
    case 2:
      return html`<h2 class="${className}">${content}</h2>`;
    case 4:
      return html`<h4 class="${className}">${content}</h4>`;
    case 5:
      return html`<h5 class="${className}">${content}</h5>`;
    case 6:
      return html`<h6 class="${className}">${content}</h6>`;
    default:
      return html`<h3 class="${className}">${content}</h3>`;
  }
}

/** Rendered markup that already opens with a heading of its own. */
const isHeadingMarkup = (title: CardHeaderProps["title"]): boolean =>
  typeof title === "object" && title !== null && /^\s*<h[1-6][\s>]/i.test(String(render(title)));

/** A card's header: avatar, title, subtitle and actions. Empty markup when it is given none of them. */
export function CardHeader(
  props: CardHeaderProps,
  opts: {
    /** The title is a plain line, not a heading (a card that is a `<button>`). */
    plainTitle?: boolean;
    titleHref?: string;
    /** Before the avatar: a checkbox, a drag handle. */
    lead?: Html;
    /** After `actions`: a status badge, the menu. */
    trail?: Html;
  } = {},
): Html {
  if (!props.avatar && !props.title && !props.subtitle && !props.actions && !opts.lead && !opts.trail) {
    return html`
    `;
  }

  const titleContent = opts.titleHref
    ? html`
      <a class="card__title-link" href="${opts.titleHref}">${props.title}</a>
    `
    : props.title;

  const asHeading = !opts.plainTitle && !isHeadingMarkup(props.title);
  const title = !props.title
    ? ""
    : asHeading
    ? headingTag(props.headingLevel, "card__title", titleContent)
    : html`<div class="card__title">${titleContent}</div>`;
  const heading = (props.title || props.subtitle) &&
    html`
      <div class="card__heading">${title}${props.subtitle &&
        html`
          <div class="card__subtitle">${props.subtitle}</div>
        `}</div>
    `;

  // `actions` and `trail` share the one end slot; without `trail` the
  // markup is what it always was.
  const end = opts.trail ? html`${props.actions}${opts.trail}` : props.actions;
  return html`
    <div${classAttrs("card__header", props.attrs)}>${opts.lead}${props.avatar && html`
      <div class="card__avatar">${props.avatar}</div>
    `}${heading}${end && html`
      <div class="card__actions">${end}</div>
    `}</div>
  `;
}

/** A card's body: its content with the card's padding, or none with `flush`. */
export function CardBody(body: string | Html, flush = false): Html {
  return html`
    <div class="${cx("card__body", flush && "card__body--flush")}">${body}</div>
  `;
}

/** A card's footer, usually its buttons. */
export function CardFooter(props: CardFooterProps): Html {
  return html`
    <div${classAttrs("card__footer", props.attrs, props.split && "card__footer--split")}>${props.content}</div>
  `;
}

/** The Edit link's attributes: a plain link, and a swap of the card when it has an id. */
function renderableEdit(href: string, id: string | undefined): Attrs {
  return {
    href,
    "data-action": id ? href : undefined,
    "data-target": id ? `#${id}` : undefined,
    "data-swap": id ? "outer" : undefined,
    "data-card-edit": "",
  };
}

function renderRoot(
  tag: CardTag,
  className: string,
  attrs: Attrs,
  inner: Html,
): Html {
  const rendered = renderAttrs(attrs);
  switch (tag) {
    case "a":
      return html`
        <a class="${className}" ${rendered}>${inner}</a>
      `;
    case "button":
      return html`
        <button type="button" class="${className}" ${rendered}>${inner}</button>
      `;
    case "form":
      return html`
        <form class="${className}" ${rendered}>${inner}</form>
      `;
    default:
      return html`
        <div class="${className}" ${rendered}>${inner}</div>
      `;
  }
}

/**
 * A bounded block of related content: optional media, header, body and footer.
 * It can be a link as a whole (`href`), be selected, carry a menu of actions,
 * a status edge, or an Edit button that swaps it for its form.
 */
export function Card(props: CardProps): Html {
  const l = resolveLabels(CARD_LABELS, props.labels);
  const tag: CardTag = props.tag ?? "div";
  const useStretchLink = Boolean(props.href) && tag !== "a";
  const isInteractive = Boolean(props.href) || Boolean(props.interactive);
  const needsFocusHandling = props.interactive && tag === "div" &&
    !useStretchLink;

  // `attrs.class` is merged into the component's own class list rather
  // than emitted as a second `class` attribute (which browsers ignore).
  const { class: extraClass, ...restAttrs } = props.attrs ?? {};
  const className = cx(
    "card",
    VARIANT_CLASS[props.variant ?? "outlined"],
    props.orientation === "horizontal" && "card--horizontal",
    isInteractive && "card--clickable",
    (props.selected || props.select?.checked) && "card--selected",
    props.status && `card--status card--status-${props.status.tone}`,
    props.select && "card--selectable",
    // The checkbox's label stretches over a card that is not a link.
    props.select && !props.href && !props.interactive && tag === "div" && "card--select-whole",
    extraClass,
  );

  const menuId = props.menu ? props.menu.id ?? props.id : undefined;
  if (props.menu && !menuId) throw new Error("Card: `menu` needs the card's `id` (or `menu.id`)");
  const morph = props.edit && props.id ? props.id : undefined;

  const attrs: Attrs = mergeAttrs(restAttrs, {
    id: props.id,
    href: tag === "a" ? props.href : undefined,
    role: needsFocusHandling ? "button" : undefined,
    tabindex: needsFocusHandling ? "0" : undefined,
    "data-card-menu": props.menu ? "" : undefined,
    "data-morph": morph,
  });

  const select = props.select;
  const lead = props.handle || select
    ? html`${props.handle}${
      select && html`<label class="card__select"><input type="checkbox" ${
        classAttrs(
          "card__select-input",
          mergeAttrs(select.attrs, {
            name: select.name ?? "selected",
            value: select.value,
            form: select.form,
            checked: select.checked ? "" : undefined,
            "aria-label": select.ariaLabel ?? withTitle(l.select, props.title),
            "data-card-select": "",
          }),
        )
      }></label>`
    }`
    : undefined;

  const status = props.status;
  const statusMark = status &&
    (status.badge === false ? html`<span class="sr-only card__status-text">${status.label}</span>` : Badge({
      label: status.label,
      tone: status.tone,
      dot: true,
      attrs: { class: "card__status" },
    }));
  const editButton = props.edit &&
    html`<a ${
      classAttrs(
        "btn btn--outline btn--sm card__edit",
        renderableEdit(props.edit.href, props.id),
      )
    }>${Icon("edit", { size: 14 })}<span>${props.edit.label ?? l.edit}</span></a>`;
  const menu = props.menu &&
    RowActions({
      id: menuId!,
      display: props.menu.display ?? "menu",
      items: props.menu.items,
      ariaLabel: props.menu.ariaLabel ?? withTitle(l.actions, props.title),
      csrfToken: props.menu.csrfToken,
      csrfField: props.menu.csrfField,
      collapse: props.menu.collapse,
    });
  const trail = statusMark || editButton || menu ? html`${statusMark}${editButton}${menu}` : undefined;

  // `attrs` are the card's own, not its header's.
  const header = CardHeader({ ...props, attrs: undefined }, {
    plainTitle: tag === "button" || needsFocusHandling,
    titleHref: useStretchLink && props.title ? props.href : undefined,
    lead,
    trail,
  });
  const body = props.body !== undefined ? CardBody(props.body, props.flush) : html`
  `;
  const footer = props.footer ? CardFooter({ content: props.footer, split: props.footerSplit }) : html`
  `;

  const stretchFallback = useStretchLink && !props.title
    ? html`
      <a class="card__stretch-link" href="${props.href}"><span class="sr-only">${l.view}</span></a>
    `
    : html`
    `;

  const inner = html`
    ${props.media && CardMedia(props.media)}<div class="card__content">${header}${body}${footer}</div>${stretchFallback}
  `;

  return renderRoot(tag, className, attrs, inner);
}

/** The words a `CardEdit` prints of its own. */
export type CardEditLabels = {
  /** The submit button. @default "Save" */
  save: string;
  /** The link back to the card. @default "Cancel" */
  cancel: string;
};

/** English defaults of {@link CardEditLabels}. */
export const CARD_EDIT_LABELS: CardEditLabels = { save: "Save", cancel: "Cancel" };

export type CardEditProps = {
  /** The id of the card this form stands in for: the swap target both ways, and the morph's name. */
  id: string;
  /** Where the form posts. The reply is the card again (or this form with its errors, §6). */
  action: string;
  /** The URL of the card on its own: Cancel links there and swaps it back. */
  cancelHref: string;
  /** The form's fields (`FormField`s, a `FormGrid`). */
  fields: Html;
  /** The heading of the form. */
  title?: string | Html;
  /** A quieter line under it. */
  subtitle?: string | Html;
  /** An error banner above the fields (`FormErrorAlert`). */
  error?: Html;
  /** `view.csrfToken`: a hidden field for a submit without the runtime. */
  csrfToken?: string;
  /** The name of the hidden CSRF field, sent with `csrfToken`. @default "_csrf" */
  csrfField?: string;
  /** The card's look, as `CardProps.variant`. */
  variant?: CardVariant;
  /** Built-in text, any subset replaced — see {@link CardEditLabels}. */
  labels?: Partial<CardEditLabels>;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/**
 * A card's edit form, rendered in the card's place: a `<form class="card">`
 * with the card's `id`, posting to `action` and swapping its reply into
 * `#<id>` (`outer`), with Save and a Cancel link that swaps the card back
 * from `cancelHref`. Both carry `data-morph="<id>"`, so the View
 * Transition rAPId runs for every swap grows the card into the form and
 * back ({@link CardEditTrigger} is the other half). Server-first: without
 * the runtime the Edit link opens a page holding this form, Save posts it
 * (answer with a redirect) and Cancel is a link.
 *
 * card.js moves focus into the first field when the form arrives and back
 * to the card's Edit button when the card returns, and Escape inside the
 * form (when nothing inside it took the key) follows Cancel.
 */
export function CardEdit(props: CardEditProps): Html {
  const l = resolveLabels(CARD_EDIT_LABELS, props.labels);
  const target = `#${props.id}`;
  const footer = html`
    <a class="btn btn--ghost btn--sm" href="${props.cancelHref}" data-action="${props
      .cancelHref}" data-target="${target}"
      data-swap="outer" data-card-edit-cancel>${l
        .cancel}</a><button type="submit"
      class="btn btn--primary btn--sm">${l.save}</button>
  `;
  return Card({
    tag: "form",
    id: props.id,
    title: props.title,
    subtitle: props.subtitle,
    variant: props.variant,
    body: html`
      ${CsrfField({ token: props.csrfToken, name: props.csrfField })}${props.error}<div
        class="card__fields">${props.fields}</div>
    `,
    footer,
    attrs: mergeAttrs(props.attrs, {
      class: cx("card--editing", props.attrs?.class),
      method: "post",
      action: props.action,
      "data-action": props.action,
      "data-target": target,
      "data-swap": "outer",
      "data-morph": props.id,
      "data-card-editing": "",
    }),
  });
}
