import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon, iconOf } from "../../shared/icons.ts";
import { fillLabel, labelAttrs, resolveLabels } from "../../shared/labels.ts";
import type { IconSlot } from "../../shared/vocabulary.ts";
import { badgeOf, type BadgeTone } from "../badge/badge.ts";
import type { SectionGround } from "../section/section.ts";

/** One column of a mega panel: an optional heading over a list of links. */
export type NavbarMegaColumn = {
  /** The heading above the column's links. */
  title?: string;
  /** The column's links. `description` and `icon` apply; a link's own `children` / `mega` do not (one level). */
  items: NavbarLink[];
};

/**
 * A link of the bar. Plain (`href` + `label`), or a parent that opens a
 * panel: `children` for a dropdown of links, `mega` for a wide panel.
 */
export type NavbarLink = {
  /**
   * Where the link goes. Optional only on a parent (`children` / `mega`):
   * without it the parent is a button that opens the panel; with it the
   * parent stays a link (to the section's index page) and a small
   * disclosure button beside it opens the panel.
   */
  href?: string;
  /** The link's text. */
  label: string;
  /**
   * The page being shown. On a link inside a panel it also marks the
   * panel's parent as the current section.
   */
  active?: boolean;
  /** Inside a panel: a line of text under the label. */
  description?: string;
  /** An icon before the label, by name or as markup — on a top-level link as well as inside a panel. */
  icon?: IconSlot;
  /**
   * A top-level link's count or short status after the label ("Inbox 3"):
   * a string or number is drawn as a `Badge` in `badgeTone`; `Html`
   * goes in as it is.
   */
  badge?: string | number | Html;
  /** Variant of a string/number `badge`. @default "neutral" */
  badgeTone?: BadgeTone;
  /** A dropdown of links under this one (each takes `description` and `icon`). */
  children?: NavbarLink[];
  /**
   * A wide panel spanning the navbar instead of a dropdown: titled columns
   * of links, or markup of your own. Wins over `children`. With
   * `overflow: "more"`, markup of your own cannot be copied into the More
   * panel: such a link folds there as one link to its `href`, and one
   * without an `href` never folds.
   */
  mega?: Html | NavbarMegaColumn[];
  /** Mega panel only: a slot beside the columns (below them under 992px) — a promo card, the latest post. */
  featured?: Html;
  /**
   * Extra attributes on the link — or, for a parent without `href`, on its
   * button (`data-action` + `data-target` + `data-push` for a swap).
   */
  attrs?: Attrs;
};

/** The built-in text of a `Navbar`. */
export type NavbarLabels = {
  /** The `<nav>`'s accessible name when `ariaLabel` gives none; distinct from a Sidebar's "Main". @default "Site" */
  nav: string;
  /**
   * Accessible name of the phone-menu toggle. Not "Open navigation": that
   * is the sidebar drawer's button, and a page can show both.
   * @default "Open menu"
   */
  toggle: string;
  /** Its name while the menu is open. @default "Close menu" */
  close: string;
  /** Accessible name of the disclosure button beside a parent that is also a link; `{label}` is the link's label. */
  submenu: string;
  /**
   * Read after the label of a parent button whose panel holds the current
   * page (visually hidden; a parent that is a link says it with
   * `aria-current="true"` instead).
   */
  current: string;
  /** The trailing disclosure that links fold into when the bar runs out of room (`overflow: "more"`). */
  more: string;
};

/** English defaults of {@link NavbarLabels}. */
export const NAVBAR_LABELS: NavbarLabels = {
  nav: "Site",
  toggle: "Open menu",
  close: "Close menu",
  submenu: "{label} submenu",
  current: "current section",
  more: "More",
};

/**
 * What a sticky bar does as the page scrolls: `shadow` lifts it with a
 * shadow once the page has moved, `hide` slides it out of view on the way
 * down and back on the way up.
 */
export type NavbarScroll = "shadow" | "hide";

/**
 * Where the phone-menu toggle sits below 768px: `start` right after the
 * brand, `end` at the bar's trailing edge, after the actions.
 */
export type NavbarTogglePosition = "start" | "end";

/** What happens to top-level links that do not fit the bar from 768px: `more` folds them into a trailing "More" panel. */
export type NavbarOverflow = "more";

/** The bar's ground, in the words of `Section({ ground })`: the page's surface, or the inverse one. */
export type NavbarGround = Extract<SectionGround, "default" | "inverse">;

export type NavbarProps = {
  /**
   * The bar's id; the phone menu is `<id>-nav` and a link's panel
   * `<id>-nav-panel-<index>`. Give each navbar on a page its own.
   * @default "navbar" (for the derived ids only)
   */
  id?: string;
  /** The `<nav>`'s accessible name. @default `labels.nav` ("Site") */
  ariaLabel?: string;
  /** The site's name or logo, at the start of the bar. */
  brand?: string | Html;
  /** The bar's links; below 768px they fold into the menu behind the toggle. */
  links?: NavbarLink[];
  /** Extra content pinned to the end, e.g. a user menu or theme switch. */
  actions?: string | Html;
  /**
   * Controls that move into the collapsed phone menu (below 768px), after
   * the links — where `actions` has run out of room. Hidden on wider
   * screens. The usual pairing: the same control in `actions` carries
   * `hide-md`, so each width shows it exactly once. Renders the menu
   * toggle even when there are no `links`.
   */
  menuActions?: Html;
  /**
   * Panels (`children` / `mega`) also open when a mouse rests on their link
   * and close shortly after it leaves. Never the only way: a click, a tap
   * and the keyboard work the same with or without it.
   */
  hover?: boolean;
  /**
   * The sticky bar reacts to the page scrolling. `shadow`: a shadow once
   * the page has scrolled (a CSS scroll-driven animation where the browser
   * has one, navbar.js otherwise). `hide`: it slides up out of view while
   * the page scrolls down and comes back as soon as it scrolls up — never
   * while focus is inside it, a panel or the phone menu is open; focus
   * arriving in it brings it back. Inside a layout header the header moves.
   */
  scroll?: NavbarScroll;
  /**
   * From 768px a bar under the current top-level link that glides to the
   * link the pointer is over and back (keyboard focus moves it at once).
   */
  indicator?: boolean;
  /**
   * `more`: from 768px, top-level links that do not fit fold into a
   * trailing "More" panel (`labels.more`), last first, and come back as
   * room returns (navbar.js measures). Without the script nothing folds.
   */
  overflow?: NavbarOverflow;
  /**
   * The phone-menu toggle (below 768px). `"end"` moves it to the bar's
   * trailing edge, after the actions; it stays first in the Tab order, right
   * before the menu it opens. `false` renders no toggle: the links and
   * `menuActions` are then not shown below 768px at all — for a page that
   * offers its navigation elsewhere there (a drawer, a tab bar).
   * @default "start"
   */
  toggle?: NavbarTogglePosition | false;
  /**
   * `inverse` puts the bar on the inverse surface (dark on a light page,
   * light on a dark one): its links, buttons, borders and focus rings
   * follow, and so does the phone menu. What floats from it (a dropdown, a
   * mega panel, More) keeps the page's own palette. In a layout with
   * `headerGround: "inverse"` the bar needs no ground of its own.
   * @default "default"
   */
  ground?: NavbarGround;
  /** Replaces any of the built-in text. */
  labels?: Partial<NavbarLabels>;
  /** Extra attributes on the `<nav>`; a `class` merges. */
  attrs?: Attrs;
};

const megaColumns = (link: NavbarLink): NavbarMegaColumn[] => Array.isArray(link.mega) ? link.mega : [];

/** A top-level link's face: the label, with its icon and badge when it has them. */
function face(link: NavbarLink): Html | string {
  const content = badgeOf(link.badge, link.badgeTone);
  if (!link.icon && !content) return link.label;
  const badge = content && html`<span class="navbar__link-badge">${content}</span>`;
  return html`
    ${link.icon && html`<span class="navbar__link-icon" aria-hidden="true">${iconOf(link.icon, 16)}</span>`}<span
      class="navbar__link-text">${link.label}</span>${badge}
  `;
}

/** An Html `mega` (markup of the caller's own) cannot be copied into More. */
const opaqueMega = (link: NavbarLink): boolean =>
  link.mega !== undefined && !Array.isArray(link.mega) && panelKind(link) === "mega";

/** Which panel a link opens, if any. An empty `mega` / `children` opens none. */
function panelKind(link: NavbarLink): "mega" | "dropdown" | undefined {
  if (link.mega !== undefined && (!Array.isArray(link.mega) || link.mega.length > 0)) return "mega";
  return link.children && link.children.length > 0 ? "dropdown" : undefined;
}

/** A link is the current section when it, or any link in its panel, is `active`. */
const isCurrent = (link: NavbarLink): boolean =>
  Boolean(link.active) || Boolean(link.children?.some((item) => item.active)) ||
  megaColumns(link).some((column) => column.items.some((item) => item.active));

/** One link inside a panel. */
function subLink(link: NavbarLink, itemAttrs?: Attrs): Html {
  return html`
    <li${classAttrs("navbar__subitem", itemAttrs)}>
      <a${classAttrs(
        "navbar__sublink",
        mergeAttrs(link.attrs, { href: link.href, "aria-current": link.active ? "page" : undefined }),
        link.active && "navbar__sublink--active",
      )}>${link.icon && html`<span class="navbar__sublink-icon">${iconOf(link.icon, 16)}</span>`}<span
        class="navbar__sublink-text"><span class="navbar__sublink-label">${link.label}</span>${link.description &&
          html`<span class="navbar__sublink-description">${link.description}</span>`}</span></a></li>
  `;
}

const subList = (items: NavbarLink[], labelledBy?: string): Html =>
  html`
    <ul class="navbar__sublist" ${renderAttrs({ "aria-labelledby": labelledBy })}>${items.map((item) =>
      subLink(item)
    )}</ul>
  `;

/** A mega panel's inside: the columns (or the caller's markup) and the featured slot. */
function megaBody(link: NavbarLink, panelId: string): Html {
  const body = Array.isArray(link.mega)
    ? html`<div class="navbar__mega-columns">${
      link.mega.map((column, index) => {
        const titleId = `${panelId}-col-${index}`;
        return html`<div class="navbar__mega-column">${
          column.title &&
          html`<p class="navbar__mega-title" id="${titleId}">${column.title}</p>`
        }${subList(column.items, column.title ? titleId : undefined)}</div>`;
      })
    }</div>`
    : html`<div class="navbar__mega-body">${link.mega}</div>`;
  return html`<div class="navbar__mega">${body}${
    link.featured &&
    html`<div class="navbar__mega-featured">${link.featured}</div>`
  }</div>`;
}

/**
 * A parent link and its panel — APG "disclosure navigation", not a menu:
 * a button with `aria-expanded` / `aria-controls` and a plain list of
 * links. The panel carries `data-noscript-open` so that, with scripting
 * off, the reset shows it in flow (see navbar.css).
 */
function parentItem(
  link: NavbarLink,
  kind: "mega" | "dropdown",
  panelId: string,
  labels: NavbarLabels,
  index?: number,
): Html {
  const current = isCurrent(link);
  const active = current && "navbar__link--active";
  const chevron = html`<span class="navbar__chevron">${Icon("chevronDown", { size: 14 })}</span>`;
  const disclosure = { "aria-expanded": "false", "aria-controls": panelId, "data-navbar-trigger": "" };
  // The current section, told to a screen reader as well as drawn: a link
  // is `aria-current` ("page" for its own page, "true" for a page in its
  // panel — APG disclosure navigation marks the current link this way); a
  // button's role is the disclosure, so it says it in its name instead.
  const trigger = link.href === undefined
    ? html`
      <button type="button" ${classAttrs(
        "navbar__link navbar__link--parent",
        mergeAttrs(link.attrs, disclosure),
        active,
      )}><span class="navbar__link-label">${face(link)}${current &&
        html`<span class="sr-only">, ${labels.current}</span>`}</span>${chevron}</button>
    `
    : html`<a${
      classAttrs(
        "navbar__link",
        mergeAttrs(link.attrs, {
          href: link.href,
          "aria-current": link.active ? "page" : current ? "true" : undefined,
        }),
        active,
      )
    }>${face(link)}</a><button type="button" class="navbar__disclosure js-only"${
      renderAttrs({ ...disclosure, "aria-label": fillLabel(labels.submenu, { label: link.label }) })
    }>${chevron}</button>`;
  return html`
    <div class="${cx("navbar__item", kind === "mega" && "navbar__item--mega")}"
      data-navbar-item${renderAttrs({
        "data-navbar-index": index === undefined ? undefined : String(index),
      })}>${trigger}<div class="${cx(
        "navbar__panel",
        kind === "mega" && "navbar__panel--mega",
      )}" id="${panelId}" data-navbar-panel data-noscript-open hidden>${kind === "mega"
        ? megaBody(link, panelId)
        : subList(link.children ?? [])}</div></div>
  `;
}

/**
 * The top bar: brand, links, actions, and a menu the links collapse into
 * below 768px. A link with `children` opens a dropdown of links, one with
 * `mega` a panel as wide as the bar (navbar.js: click, Escape, focus and
 * outside-press handling, optional `hover`); in the phone menu both are
 * collapsible sections in flow. A link `active` inside a panel marks its
 * parent as the current section.
 *
 * Without the script the panels cannot be opened, so they are shown in
 * flow under their parents (`@media (scripting: none)`), every link
 * reachable; give a parent an `href` to its section's index page as well
 * for browsers that predate that media feature.
 */
export function Navbar(props: NavbarProps): Html {
  const navId = `${props.id ?? "navbar"}-nav`;
  const hasMenu = Boolean(props.links && props.links.length > 0) || Boolean(props.menuActions);
  const labels = resolveLabels(NAVBAR_LABELS, props.labels);
  const more = props.overflow === "more" && Boolean(props.links && props.links.length > 0);
  const hasPanels = more || (props.links ?? []).some((link) => panelKind(link));
  // Only a bar that folds links into "More" numbers them.
  const at = (index: number) => (more ? String(index) : undefined);

  const links = (props.links ?? []).map((link, index) => {
    const kind = panelKind(link);
    if (kind) {
      // Markup of the caller's own folds only as a link to its href; without one it stays in the bar.
      const folds = more && !(opaqueMega(link) && link.href === undefined);
      return parentItem(link, kind, `${navId}-panel-${index}`, labels, folds ? index : undefined);
    }
    const current = link.active ? "page" : undefined;
    if (link.attrs || link.href === undefined || more || link.icon || link.badge !== undefined) {
      return html`<a${
        classAttrs(
          "navbar__link",
          mergeAttrs(link.attrs, { href: link.href, "aria-current": current, "data-navbar-index": at(index) }),
          link.active && "navbar__link--active",
        )
      }>${face(link)}</a>`;
    }
    if (link.active) {
      return html`<a class="navbar__link navbar__link--active" href="${link.href}" aria-current="page">${link.label}</a>`;
    }
    return html`<a class="navbar__link" href="${link.href}">${link.label}</a>`;
  });

  const navInner = html`${links}${more && moreItem(props.links ?? [], `${navId}-panel-more`, labels)}${
    props.menuActions && html`<div class="navbar__menu-actions">${props.menuActions}</div>`
  }`;
  // toggle: false — the links stay in the bar from 768px; nothing opens them below.
  const bareNav = html`<div class="navbar__nav" id="${navId}">${navInner}</div>`;

  return html`
    <nav ${classAttrs(
      "navbar",
      mergeAttrs(props.attrs, {
        id: props.id,
        "aria-label": props.ariaLabel ??
          (props.attrs?.["aria-label"] || props.attrs?.["aria-labelledby"] ? undefined : labels.nav),
        "data-ground": props.ground === "inverse" ? "inverse" : undefined,
        "data-navbar": hasPanels ? "" : undefined,
        "data-navbar-hover": hasPanels && props.hover ? "" : undefined,
        "data-navbar-scroll": props.scroll,
        "data-navbar-indicator": props.indicator ? "" : undefined,
        "data-navbar-overflow": more ? "more" : undefined,
      }),
      props.scroll && `navbar--scroll-${props.scroll}`,
      props.indicator && "navbar--indicator",
      props.toggle === "end" && "navbar--toggle-end",
      props.toggle === false && hasMenu && "navbar--no-toggle",
    )}>${props.brand &&
      html`<div class="navbar__brand">${props.brand}</div>`}${hasMenu && (props.toggle === false ? bareNav : html`
        <button type="button" class="navbar__toggle js-only" data-toggle="#${navId}" data-toggle-class
          aria-expanded="false" aria-controls="${navId}" aria-label="${labels.toggle}" ${renderAttrs(
            labelAttrs({ open: labels.toggle, close: labels.close }),
          )}>${toggleGlyph()}</button><div
          class="navbar__nav" id="${navId}">${navInner}</div>
      `)}<div class="navbar__spacer"></div>${props.actions &&
      html`<div class="navbar__actions">${props.actions}</div>`}</nav>
  `;
}

/**
 * The phone-menu toggle's face: the icon set's `menu`, turning into `x`
 * while the menu is open (navbar.css, off `aria-expanded`). SidebarToggle
 * draws the same.
 */
function toggleGlyph(): Html {
  return html`<span class="navbar__toggle-icon" aria-hidden="true">${Icon("menu", { size: 20 })}${
    Icon("x", { size: 20 })
  }</span>`;
}

/**
 * `overflow: "more"`: a trailing disclosure holding a copy of every
 * top-level link (a parent as a titled group of its links), each hidden
 * until navbar.js folds its original away. Rendered here rather than built
 * by the script, so the markup has one source.
 */
function moreItem(links: NavbarLink[], panelId: string, labels: NavbarLabels): Html {
  const copies = links.map((link, index) => {
    const kind = panelKind(link);
    const own = { "data-navbar-more-for": String(index), hidden: "" };
    if (!kind) return subLink(link, own);
    if (opaqueMega(link)) {
      return link.href === undefined ? "" : subLink({ href: link.href, label: link.label, active: link.active }, own);
    }
    const titleId = `${panelId}-group-${index}`;
    const children = kind === "mega" ? megaColumns(link).flatMap((column) => column.items) : link.children ?? [];
    const list = link.href === undefined
      ? children
      : [{ href: link.href, label: link.label, active: link.active }, ...children];
    return html`<li${
      classAttrs("navbar__subitem navbar__more-group", own)
    }><p class="navbar__mega-title" id="${titleId}">${link.label}</p>${subList(list, titleId)}</li>`;
  });
  return html`
    <div class="navbar__item navbar__more" data-navbar-item data-navbar-more hidden><button type="button"
      class="navbar__link navbar__link--parent" aria-expanded="false" aria-controls="${panelId}"
      data-navbar-trigger><span class="navbar__link-label">${labels.more}</span><span class="navbar__chevron">${Icon(
        "chevronDown",
        { size: 14 },
      )}</span></button><div class="navbar__panel" id="${panelId}" data-navbar-panel hidden><ul class="navbar__sublist">${copies}</ul></div></div>
  `;
}
