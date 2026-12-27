import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon } from "../../shared/icons.ts";
import { labelAttrs, resolveLabels } from "../../shared/labels.ts";
import { Menu, type MenuItem, type MenuLabels, type MenuSize } from "../menu/menu.ts";
import { shortcutAttrs } from "../shortcuts/shortcuts.ts";

/** The text `Sidebar` prints of its own. */
export type SidebarLabels = {
  /** The nav landmark's accessible name — make it distinct per nav when a page has several. Default "Main". */
  nav: string;
  /** Accessible name of the drawer's close (×) button. Default "Close navigation". */
  close: string;
  /** Accessible name of the desktop collapse toggle while the sidebar is expanded. Default "Collapse sidebar". */
  collapse: string;
  /** Accessible name of the desktop collapse toggle while the sidebar is the icon rail. Default "Expand sidebar". */
  expand: string;
  /** The collapse toggle's visible text (the foot position shows it). Default "Collapse". */
  collapseText: string;
  /** Accessible name of the resize handle (`resizable`). Default "Resize sidebar". */
  resize: string;
  /** Accessible name of the open drawer (below 992px, where the sidebar is a dialog). Default "Navigation". */
  drawer: string;
};

/** English defaults of `SidebarLabels`. */
export const SIDEBAR_LABELS: SidebarLabels = {
  nav: "Main",
  close: "Close navigation",
  collapse: "Collapse sidebar",
  expand: "Expand sidebar",
  collapseText: "Collapse",
  resize: "Resize sidebar",
  drawer: "Navigation",
};

/** A labelled, non-collapsing group of links (`Sidebar({ sections })`). */
export type SidebarSection = {
  /** The group's heading; on the collapsed rail it gives way to a rule. */
  label?: string | Html;
  /** The group's links. */
  items: MenuItem[];
};

/** Where the desktop collapse toggle sits. */
export type SidebarTogglePosition = "foot" | "edge";

export type SidebarProps = {
  /**
   * The `<aside>`'s id, which the menus' ids derive from. Without it there is no collapse toggle, resize handle or
   * close button.
   */
  id?: string;
  /** The nav landmark's accessible name. @default `labels.nav` ("Main") */
  ariaLabel?: string;
  /**
   * At the top: a logo and the product's name. Wrap the name in `<span class="sidebar__brand-label">` to hide it on the
   * collapsed rail.
   */
  brand?: string | Html;
  /**
   * Below the brand: an action button, an organisation switcher. Wrap a
   * control's text in `<span class="sidebar__label">` and it folds to its
   * icon on the collapsed rail (the text becomes its `title`), as menu
   * labels do. A dropdown in it floats free of the sidebar's scroll box.
   */
  head?: Html;
  /** The main links. */
  items?: MenuItem[];
  /** Labelled groups after `items`, in the same nav. */
  sections?: SidebarSection[];
  /**
   * Above the collapse toggle, pinned to the bottom: a usage card, a help
   * link. Hidden on the collapsed rail — a theme's unlayered
   * `.sidebar--collapsed .sidebar__foot` rule restyles it there instead.
   */
  foot?: Html;
  /**
   * Adds a desktop-only "collapse to icons" toggle (§ mini sidebar). Needs
   * `id` set — the toggle targets it by selector. `true` puts it at the
   * foot; `{ position: "edge" }` makes it a small round button straddling
   * the sidebar's end border at the top (Linear/Notion style), and the nav
   * scrolls between a fixed head and foot.
   */
  collapsible?: boolean | {
    position?: SidebarTogglePosition;
    /**
     * A key that collapses and expands the sidebar ("[" is the usual one),
     * when focus is not in a text field and no modifier is held: bound
     * through `shortcutAttrs` on the toggle, so the page's `?` dialog lists
     * it (as `labels.collapse`) and it carries `aria-keyshortcuts`.
     */
    shortcut?: string;
  };
  /**
   * Render the sidebar collapsed (`true`) or expanded (`false`) and make
   * that the stored choice: a value given here wins over the one
   * collapse-sidebar.js keeps in localStorage, so there is no snap from
   * full width to the rail after the first paint. Pair with the
   * `sidebar:collapse` event (`detail.collapsed`): store it in a cookie and
   * pass it back here on the next render. Unset, the stored choice applies
   * once the script runs. Needs `collapsible`.
   */
  collapsed?: boolean;
  /**
   * From 992px, a handle on the sidebar's end edge drags its width between
   * `--sidebar-min-width` and `--sidebar-max-width` (also the arrow keys,
   * Home and End; a double-click goes back to the theme's width). The
   * width is `--layout-sidebar-width` on the sidebar, kept in localStorage
   * per sidebar id; `sidebar:resize` (`detail.width`, px) fires on a
   * change. Enter resets it like the double-click. Not while collapsed. Needs `id`. A pointer can only drag it
   * (the keys and collapsing to the rail are the single-press ways), so
   * keep it an enhancement over a width that already works.
   */
  resizable?: boolean;
  /** `view.csrfToken`, for the items that `post`. A token is per request: render the sidebar in the request. */
  csrfToken?: string;
  /** The form field rAPId's `csrf()` middleware reads. @default "_csrf" */
  csrfField?: string;
  /** Built-in text of the links' `Menu`s; see `MenuLabels`. */
  menuLabels?: Partial<MenuLabels>;
  /** Row height of the links (`Menu`'s size; `data-density` retunes it). @default "md" */
  size?: MenuSize;
  /**
   * A close (×) button at the top of the off-canvas drawer (below 992px,
   * with script), after the brand: a `[data-toggle-close]` that closes the
   * drawer and returns focus to the toggle that opened it. Needs `id`.
   * Never shown on desktop. @default true
   */
  closeButton?: boolean;
  /** Built-in text; see `SidebarLabels`. */
  labels?: Partial<SidebarLabels>;
  /** Extra attributes on the `<aside>`; a `class` merges. */
  attrs?: Attrs;
};

/**
 * Side navigation: a brand, a head slot, links (`items`) and labelled
 * groups of them (`sections`) in one `<nav>`, a foot. From 992px a column
 * that can collapse to an icon rail (each parent's children in a flyout
 * beside it) and be resized; below that, with the script, an off-canvas
 * drawer that a `SidebarToggle` opens. Without it a plain column.
 */
export function Sidebar(props: SidebarProps): Html {
  const l = resolveLabels(SIDEBAR_LABELS, props.labels, { nav: props.ariaLabel });
  const options = typeof props.collapsible === "object" ? props.collapsible : {};
  const position: SidebarTogglePosition = options.position ?? "foot";
  const collapsed = props.collapsible && props.id ? props.collapsed : undefined;
  // The collapse toggle needs a selector to target; without an id it
  // would emit `data-collapse="#"`, which throws in querySelector. Its name
  // follows the state (collapse-sidebar.js swaps it from data-label-*).
  const collapseToggle = props.collapsible && props.id &&
    html`
      <button type="button" class="${cx(
        "sidebar__collapse-toggle js-only",
        position === "edge" && "sidebar__collapse-toggle--edge",
      )}" data-collapse="#${props.id}" aria-expanded="${collapsed ? "false" : "true"}"
        aria-controls="${props.id}"
        aria-label="${collapsed ? l.expand : l.collapse}" ${renderAttrs({
          ...labelAttrs({ collapse: l.collapse, expand: l.expand }),
          ...(options.shortcut ? shortcutAttrs({ keys: options.shortcut, label: l.collapse, activate: true }) : {}),
        })}
      ><span class="sidebar__collapse-icon" aria-hidden="true">${Icon("chevronLeft", {
        size: 16,
      })}</span><span class="sidebar__collapse-label"
        >${l.collapseText}</span></button>
    `;
  const menu = {
    size: props.size,
    csrfToken: props.csrfToken,
    csrfField: props.csrfField,
    labels: props.menuLabels,
  };
  const edge = position === "edge" && !!collapseToggle;
  const resize = props.resizable && props.id &&
    html`
      <div class="sidebar__resize js-only" ${renderAttrs({
        role: "separator",
        tabindex: "0",
        "aria-orientation": "vertical",
        "aria-label": l.resize,
        "aria-controls": props.id,
        // Placeholders until collapse-sidebar.js measures the real widths (px).
        "aria-valuenow": "50",
        "aria-valuemin": "0",
        "aria-valuemax": "100",
        "data-sidebar-resize": "",
      })}></div>
    `;
  const close = props.closeButton !== false && props.id &&
    html`<button type="button" class="${
      cx("sidebar__close btn btn--ghost btn--sm btn--icon", !props.brand && "sidebar__close--flow")
    }" data-toggle-close="#${props.id}" aria-label="${l.close}">${Icon("x", { size: 16 })}</button>`;
  const sections = (props.sections ?? []).map((section, index) => {
    const labelId = props.id ? `${props.id}-section-${index}` : undefined;
    const name: Attrs = section.label === undefined
      ? {}
      : labelId
      ? { "aria-labelledby": labelId }
      : { "aria-label": typeof section.label === "string" ? section.label : undefined };
    return html`<div ${classAttrs("sidebar__section", { role: "group", ...name })}>${
      section.label !== undefined &&
      html`<p ${classAttrs("sidebar__section-label", { id: labelId })}>${section.label}</p>`
    }${
      // Without a sidebar id each section still needs a base of its own, or
      // every section's submenus would share the default "menu" ids.
      Menu({
        items: section.items,
        id: props.id ? `${props.id}-menu-${index + 1}` : `menu-${index + 1}`,
        ...menu,
      })}</div>`;
  });

  return html`<aside${
    classAttrs(
      "sidebar",
      mergeAttrs(props.attrs, {
        id: props.id,
        "data-sidebar-collapsed": collapsed === undefined ? undefined : String(collapsed),
        ...(props.id ? labelAttrs({ drawer: l.drawer }) : {}),
      }),
      collapsed && "sidebar--collapsed",
      edge && "sidebar--toggle-edge",
      resize && "sidebar--resizable",
      close && "sidebar--has-close",
    )
  }>${props.brand && html`<div class="sidebar__brand">${props.brand}</div>`}${close}${edge && collapseToggle}${
    props.head && html`<div class="sidebar__head" data-dropdown-clip>${props.head}</div>`
  }<nav class="sidebar__nav" aria-label="${l.nav}">${
    props.items && Menu({ items: props.items, id: props.id ? `${props.id}-menu` : undefined, ...menu })
  }${sections}</nav>${props.foot && html`<div class="sidebar__foot" data-dropdown-clip>${props.foot}</div>`}${
    !edge && collapseToggle
  }${resize}${
    collapseToggle &&
    html`
      <template data-sidebar-flyout-title>
        <li class="menu__flyout-title"></li>
      </template>
    `
  }</aside>`;
}

/** The text `SidebarToggle` prints of its own. */
export type SidebarToggleLabels = {
  /** The button's accessible name when `ariaLabel` is not given. Default "Open navigation". */
  name: string;
  /** Its name while the drawer is open. Default "Close navigation". */
  close: string;
};

/** English defaults of `SidebarToggleLabels`. */
export const SIDEBAR_TOGGLE_LABELS: SidebarToggleLabels = { name: "Open navigation", close: "Close navigation" };

export type SidebarToggleProps = {
  /** The `id` of the `Sidebar` it opens. */
  targetId: string;
  /** What the button shows. @default the `menu` icon, turning into `x` while the drawer is open */
  label?: string | Html;
  /**
   * The button's accessible name, open or closed (`aria-expanded` tells the
   * two apart). @default `labels.name`, and `labels.close` while it is open
   */
  ariaLabel?: string;
  /** Built-in text; see `SidebarToggleLabels`. */
  labels?: Partial<SidebarToggleLabels>;
  /** Extra attributes on the button; a `class` merges. */
  attrs?: Attrs;
};

/**
 * Off-canvas drawer trigger — pair with a `Sidebar` whose `id` matches.
 * Shown below the lg breakpoint (where the sidebar is off-canvas), hidden
 * above it. Class-only toggle (`data-toggle-class`): the sidebar must
 * never get `hidden`, or it would stay `display:none` after resizing to
 * desktop.
 */
export function SidebarToggle(props: SidebarToggleProps): Html {
  const l = resolveLabels(SIDEBAR_TOGGLE_LABELS, props.labels, {
    name: props.ariaLabel ?? props.attrs?.["aria-label"],
  });
  const fixed = props.ariaLabel !== undefined || props.attrs?.["aria-label"] !== undefined;
  const attrs: Attrs = mergeAttrs(props.attrs, {
    "data-toggle": `#${props.targetId}`,
    "data-toggle-class": "",
    "aria-expanded": "false",
    "aria-controls": props.targetId,
    "aria-label": l.name,
    ...(fixed ? {} : labelAttrs({ open: l.name, close: l.close })),
  });
  return html`
    <button type="button" ${classAttrs("navbar__toggle navbar__toggle--sidebar js-only", attrs)}>${props.label ??
      html`<span class="navbar__toggle-icon" aria-hidden="true">${Icon("menu", { size: 20 })}${
        Icon("x", { size: 20 })
      }</span>`}</button>
  `;
}
