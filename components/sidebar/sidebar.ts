import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon } from "../../shared/icons.ts";
import { resolveLabels } from "../../shared/labels.ts";
import { Menu, type MenuItem } from "../menu/menu.ts";

/** The text `Sidebar` prints of its own. */
export type SidebarLabels = {
  /** The nav landmark's accessible name — make it distinct per nav when a page has several. Default "Main". */
  nav: string;
  /** Accessible name of the drawer's close (×) button. Default "Close navigation". */
  close: string;
  /** Accessible name of the desktop collapse toggle. Default "Collapse sidebar". */
  collapse: string;
  /** The collapse toggle's visible text (the foot position shows it). Default "Collapse". */
  collapseText: string;
};

/** English defaults of `SidebarLabels`. */
export const SIDEBAR_LABELS: SidebarLabels = {
  nav: "Main",
  close: "Close navigation",
  collapse: "Collapse sidebar",
  collapseText: "Collapse",
};

/** A labelled, non-collapsing group of links (`Sidebar({ sections })`). */
export type SidebarSection = {
  /** The group's heading; on the collapsed rail it gives way to a rule. */
  label?: string | Html;
  items: MenuItem[];
};

/** Where the desktop collapse toggle sits. */
export type SidebarTogglePosition = "foot" | "edge";

export type SidebarProps = {
  id?: string;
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
   * Older form of `labels.nav`: still honoured, and wins over it when both are set.
   * @deprecated Use `labels.nav`.
   */
  navLabel?: string;
  /**
   * Adds a desktop-only "collapse to icons" toggle (§ mini sidebar). Needs
   * `id` set — the toggle targets it by selector. `true` puts it at the
   * foot; `{ position: "edge" }` makes it a small round button straddling
   * the sidebar's end border at the top (Linear/Notion style), and the nav
   * scrolls between a fixed head and foot.
   */
  collapsible?: boolean | { position?: SidebarTogglePosition };
  /**
   * A close (×) button at the top of the off-canvas drawer (below 992px,
   * with script), after the brand: a `[data-toggle-close]` that closes the
   * drawer and returns focus to the toggle that opened it. Needs `id`.
   * Never shown on desktop. @default true
   */
  closeButton?: boolean;
  /**
   * Older form of `labels.close`: still honoured, and wins over it when both are set.
   * @deprecated Use `labels.close`.
   */
  closeLabel?: string;
  /** Built-in text; see `SidebarLabels`. */
  labels?: Partial<SidebarLabels>;
  attrs?: Attrs;
};

export function Sidebar(props: SidebarProps): Html {
  const l = resolveLabels(SIDEBAR_LABELS, props.labels, { nav: props.navLabel, close: props.closeLabel });
  const position: SidebarTogglePosition =
    (typeof props.collapsible === "object" ? props.collapsible.position : undefined) ?? "foot";
  // The collapse toggle needs a selector to target; without an id it
  // would emit `data-collapse="#"`, which throws in querySelector.
  const collapseToggle = props.collapsible && props.id &&
    html`
      <button type="button" class="${cx(
        "sidebar__collapse-toggle js-only",
        position === "edge" && "sidebar__collapse-toggle--edge",
      )}" data-collapse="#${props.id}" aria-expanded="true" aria-controls="${props.id}"
        aria-label="${l.collapse}"
      ><span class="sidebar__collapse-icon" aria-hidden="true">${Icon("chevronLeft", {
        size: 16,
      })}</span><span class="sidebar__collapse-label"
        >${l.collapseText}</span></button>
    `;
  const edge = position === "edge" && !!collapseToggle;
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
      Menu({ items: section.items, id: props.id ? `${props.id}-menu-${index + 1}` : `menu-${index + 1}` })}</div>`;
  });

  return html`<aside${
    classAttrs(
      "sidebar",
      mergeAttrs(props.attrs, { id: props.id }),
      edge && "sidebar--toggle-edge",
      close && "sidebar--has-close",
    )
  }>${props.brand && html`<div class="sidebar__brand">${props.brand}</div>`}${close}${edge && collapseToggle}${
    props.head && html`<div class="sidebar__head" data-dropdown-clip>${props.head}</div>`
  }<nav class="sidebar__nav" aria-label="${l.nav}">${
    props.items && Menu({ items: props.items, id: props.id ? `${props.id}-menu` : undefined })
  }${sections}</nav>${props.foot && html`<div class="sidebar__foot" data-dropdown-clip>${props.foot}</div>`}${
    !edge && collapseToggle
  }</aside>`;
}

/** The text `SidebarToggle` prints of its own. */
export type SidebarToggleLabels = {
  /** The button's accessible name when `ariaLabel` is not given. Default "Open navigation". */
  name: string;
};

/** English defaults of `SidebarToggleLabels`. */
export const SIDEBAR_TOGGLE_LABELS: SidebarToggleLabels = { name: "Open navigation" };

export type SidebarToggleProps = {
  /** The `id` of the `Sidebar` it opens. */
  targetId: string;
  /** What the button shows. @default the ☰ glyph */
  label?: string | Html;
  /** The button's accessible name. @default `labels.name` ("Open navigation") */
  ariaLabel?: string;
  /** Built-in text; see `SidebarToggleLabels`. */
  labels?: Partial<SidebarToggleLabels>;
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
  const attrs: Attrs = mergeAttrs(props.attrs, {
    "data-toggle": `#${props.targetId}`,
    "data-toggle-class": "",
    "aria-expanded": "false",
    "aria-controls": props.targetId,
    "aria-label": l.name,
  });
  return html`
    <button type="button" ${classAttrs("navbar__toggle navbar__toggle--sidebar js-only", attrs)}>${props.label ??
      html`&#9776;`}</button>
  `;
}
