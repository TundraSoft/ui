import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon } from "../../shared/icons.ts";
import { resolveLabels } from "../../shared/labels.ts";

/** One column of a mega panel: an optional heading over a list of links. */
export type NavbarMegaColumn = {
  /** The heading above the column's links. */
  title?: string;
  /** The column's links. `description` and `icon` apply; a link's own `items` / `mega` do not (one level). */
  items: NavbarLink[];
};

/**
 * A link of the bar. Plain (`href` + `label`), or a parent that opens a
 * panel: `items` for a dropdown of links, `mega` for a wide panel.
 */
export type NavbarLink = {
  /**
   * Where the link goes. Optional only on a parent (`items` / `mega`):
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
  /** Inside a panel: an icon before the label. */
  icon?: Html;
  /** A dropdown of links under this one (each takes `description` and `icon`). */
  items?: NavbarLink[];
  /**
   * A wide panel spanning the navbar instead of a dropdown: titled columns
   * of links, or markup of your own. Wins over `items`.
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
  /** Accessible name of the phone-menu toggle. */
  toggle: string;
  /** Accessible name of the disclosure button beside a parent that is also a link; `{label}` is the link's label. */
  submenu: string;
};

/** English defaults of {@link NavbarLabels}. */
export const NAVBAR_LABELS: NavbarLabels = {
  toggle: "Toggle navigation",
  submenu: "{label} submenu",
};

export type NavbarProps = {
  /**
   * The bar's id; the phone menu is `<id>-nav` and a link's panel
   * `<id>-nav-panel-<index>`. Give each navbar on a page its own.
   * @default "navbar" (for the derived ids only)
   */
  id?: string;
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
   * Panels (`items` / `mega`) also open when a mouse rests on their link
   * and close shortly after it leaves. Never the only way: a click, a tap
   * and the keyboard work the same with or without it.
   */
  hover?: boolean;
  /** Replaces any of the built-in text. */
  labels?: Partial<NavbarLabels>;
  /** Extra attributes on the `<nav>`; a `class` merges. */
  attrs?: Attrs;
};

const megaColumns = (link: NavbarLink): NavbarMegaColumn[] => Array.isArray(link.mega) ? link.mega : [];

/** Which panel a link opens, if any. An empty `mega` / `items` opens none. */
function panelKind(link: NavbarLink): "mega" | "dropdown" | undefined {
  if (link.mega !== undefined && (!Array.isArray(link.mega) || link.mega.length > 0)) return "mega";
  return link.items && link.items.length > 0 ? "dropdown" : undefined;
}

/** A link is the current section when it, or any link in its panel, is `active`. */
const isCurrent = (link: NavbarLink): boolean =>
  Boolean(link.active) || Boolean(link.items?.some((item) => item.active)) ||
  megaColumns(link).some((column) => column.items.some((item) => item.active));

/** One link inside a panel. */
function subLink(link: NavbarLink): Html {
  return html`
    <li class="navbar__subitem">
      <a${classAttrs(
        "navbar__sublink",
        mergeAttrs(link.attrs, { href: link.href, "aria-current": link.active ? "page" : undefined }),
        link.active && "navbar__sublink--active",
      )}>${link.icon && html`<span class="navbar__sublink-icon">${link.icon}</span>`}<span
        class="navbar__sublink-text"><span class="navbar__sublink-label">${link.label}</span>${link.description &&
          html`<span class="navbar__sublink-description">${link.description}</span>`}</span></a></li>
  `;
}

const subList = (items: NavbarLink[], labelledBy?: string): Html =>
  html`
    <ul class="navbar__sublist" ${renderAttrs({ "aria-labelledby": labelledBy })}>${items.map(subLink)}</ul>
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
function parentItem(link: NavbarLink, kind: "mega" | "dropdown", panelId: string, labels: NavbarLabels): Html {
  const active = isCurrent(link) && "navbar__link--active";
  const chevron = html`<span class="navbar__chevron">${Icon("chevronDown", { size: 14 })}</span>`;
  const disclosure = { "aria-expanded": "false", "aria-controls": panelId, "data-navbar-trigger": "" };
  const trigger = link.href === undefined
    ? html`
      <button type="button" ${classAttrs(
        "navbar__link navbar__link--parent",
        mergeAttrs(link.attrs, disclosure),
        active,
      )}><span class="navbar__link-label">${link.label}</span>${chevron}</button>
    `
    : html`<a${
      classAttrs("navbar__link", mergeAttrs(link.attrs, { href: link.href }), active)
    }>${link.label}</a><button type="button" class="navbar__disclosure js-only"${
      renderAttrs({ ...disclosure, "aria-label": labels.submenu.replace("{label}", () => link.label) })
    }>${chevron}</button>`;
  return html`
    <div class="${cx("navbar__item", kind === "mega" && "navbar__item--mega")}"
      data-navbar-item>${trigger}<div class="${cx(
        "navbar__panel",
        kind === "mega" && "navbar__panel--mega",
      )}" id="${panelId}" data-navbar-panel data-noscript-open hidden>${kind === "mega"
        ? megaBody(link, panelId)
        : subList(link.items ?? [])}</div></div>
  `;
}

/**
 * The top bar: brand, links, actions, and a menu the links collapse into
 * below 768px. A link with `items` opens a dropdown of links, one with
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
  const hasPanels = (props.links ?? []).some((link) => panelKind(link));

  const links = (props.links ?? []).map((link, index) => {
    const kind = panelKind(link);
    if (kind) return parentItem(link, kind, `${navId}-panel-${index}`, labels);
    if (link.attrs || link.href === undefined) {
      return html`<a${
        classAttrs("navbar__link", mergeAttrs(link.attrs, { href: link.href }), link.active && "navbar__link--active")
      }>${link.label}</a>`;
    }
    return html`<a class="${
      cx("navbar__link", link.active && "navbar__link--active")
    }" href="${link.href}">${link.label}</a>`;
  });

  return html`
    <nav ${classAttrs(
      "navbar",
      mergeAttrs(props.attrs, {
        id: props.id,
        "data-navbar": hasPanels ? "" : undefined,
        "data-navbar-hover": hasPanels && props.hover ? "" : undefined,
      }),
    )}>${props.brand &&
      html`<div class="navbar__brand">${props.brand}</div>`}${hasMenu &&
      html`
        <button type="button" class="navbar__toggle js-only" data-toggle="#${navId}" aria-expanded="false"
          aria-controls="${navId}" aria-label="${labels.toggle}">&#9776;</button><div class="navbar__nav"
          id="${navId}">${links}${props.menuActions &&
            html`<div class="navbar__menu-actions">${props.menuActions}</div>`}</div>
      `}<div class="navbar__spacer"></div>${props.actions &&
      html`<div class="navbar__actions">${props.actions}</div>`}</nav>
  `;
}
