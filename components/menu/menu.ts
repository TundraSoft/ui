import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon, isIconName } from "../../shared/icons.ts";
import { fillLabel, resolveLabels } from "../../shared/labels.ts";
import { type ActionConfirm, confirmAttrs } from "../action-strip/action-strip.ts";
import { Badge, type BadgeTone } from "../badge/badge.ts";
import { shortcutAttrs, ShortcutKeys } from "../shortcuts/shortcuts.ts";

/**
 * What an item is when it is not a link or a parent. `checkbox` and
 * `radio` are menu choices (`role="menuitemcheckbox"` / `"menuitemradio"`
 * in a menu, `aria-pressed` toggles elsewhere) that menu.js flips on a
 * click, dispatching `menu:check`.
 */
export type MenuItemType = "link" | "button" | "checkbox" | "radio";

/** Row height of a `Menu`: `--control-height-sm|md|lg`, so `data-density` retunes it. */
export type MenuSize = "sm" | "md" | "lg";

/**
 * One entry of a `Menu`, and the one item model every kit menu shares —
 * Sidebar, Menubar, `Dropdown({ items })` and `ContextMenu({ items })`.
 *
 * - a link (`href`); a parent (`children`), which may also be a link to
 *   its section's index page (`href` + `children`: the link and a small
 *   disclosure button beside it);
 * - a button (no `href`): give it `attrs` (`data-action`, `data-modal-open`,
 *   `data-theme-toggle`, …);
 * - a POST (`post` + `fields`, a submit button in its own small form with
 *   the CSRF field; `target` makes it a rAPId swap), optionally `confirm`ed;
 * - a choice (`type: "checkbox" | "radio"` + `checked`);
 * - a rule between groups ({@link MENU_SEPARATOR}).
 */
export type MenuItem = ActionConfirm & {
  /**
   * A parent's sublist id, in place of `<menu id>-sub-<index path>`; other
   * items ignore it (an id for the link or button goes in `attrs`).
   */
  id?: string;
  label: string | Html;
  /**
   * Where the item goes. On a parent the link and a disclosure button stand
   * side by side; in a `menu` container, where one item cannot be both,
   * the parent opens its submenu and the link is the submenu's first item.
   */
  href?: string;
  /**
   * Before the label: markup, or an icon by name (built in or added with
   * `registerIcons()`, drawn at 16px). Any other string is shown as text.
   */
  icon?: string | Html;
  /** The current page (`aria-current="page"`). */
  active?: boolean;
  children?: MenuItem[];
  /** Render a parent with its sublist open (e.g. the section the current
   * page lives in). menu.js also opens it when a child matches the URL. */
  expanded?: boolean;
  /**
   * A count or short status after the label (`Tickets 6`; a parent can
   * carry its children's sum). A string or number is drawn as a `Badge`
   * in `badgeTone`; `Html` goes in as it is. It sits outside
   * `.menu__link-label`, so the collapsed rail's flyout title and link
   * tooltip read the label alone, and the rail hides it.
   */
  badge?: string | number | Html;
  /** Variant of a string/number `badge`. @default "neutral" */
  badgeTone?: BadgeTone;
  /**
   * On the collapsed rail, where the badge is hidden, mark the icon with a
   * dot (`.menu__link--alert`) so the item still asks for attention.
   * @default true when `badgeTone` is "danger"
   */
  alert?: boolean;
  /**
   * Extra attributes on the item's link or button — a rAPId swap
   * (`data-action`, `data-target`, `data-push`), a `data-modal-open`, an
   * `aria-label`. The item's own attributes win; `class` merges. In a
   * `role="menu"` list an item with `href` and `children` is a button and,
   * leading its submenu, a link: both take the `class`, the `aria-label`
   * and `data-*` hooks, the link alone those that act (a swap, a confirm).
   */
  attrs?: Attrs;
  /** Shown but not usable: `aria-disabled`, no `href`, skipped by the arrow keys, its click ignored. */
  disabled?: boolean;
  /** A destructive item, in the danger colour. Make it a `post`, never a link. */
  danger?: boolean;
  /** A rule between groups; every other field is ignored. Use {@link MENU_SEPARATOR}. */
  separator?: boolean;
  /**
   * A keyboard shortcut (`"⌘+E"`, `"g i"`): drawn as `ShortcutKeys` at the
   * row's end and bound through `shortcutAttrs({ activate: true })`, so
   * typing it presses the item — even while its menu is closed — and the
   * page's `?` dialog lists it.
   */
  shortcut?: string;
  /** The `?` dialog's heading for `shortcut`. @default the dialog's "Other" */
  shortcutGroup?: string;
  /**
   * POST to this URL: a submit button in its own small form carrying the
   * CSRF field (`MenuProps.csrfToken`) and `fields`. A plain POST (PRG)
   * unless `target` makes it a swap. Not inside another `<form>`.
   */
  post?: string;
  /** Hidden fields the POST carries. */
  fields?: Readonly<Record<string, string>>;
  /** With `post`: swap the reply `outer` into this selector instead of navigating. */
  target?: string;
  /** What the item is when it has no `href` or `children`. @default "button" (or "link" with `href`) */
  type?: MenuItemType;
  /** A `checkbox` / `radio` item's state. */
  checked?: boolean;
  /** A `radio` item's group: picking one unticks the others with the same `name` in the menu. */
  name?: string;
  /** A choice's value, in `menu:check`'s `detail.value`. */
  value?: string;
};

/** A rule between groups of a menu: `[open, save, MENU_SEPARATOR, quit]`. */
export const MENU_SEPARATOR: MenuItem = { label: "", separator: true };

/** The words a `Menu` prints of its own. */
export type MenuLabels = {
  /** Accessible name of the disclosure beside a parent that is also a link; `{label}` is the parent's label. @default "{label} submenu" */
  submenu: string;
  /** Read after a parent button whose sublist holds the current page (visually hidden). @default "current section" */
  current: string;
};

/** English defaults of {@link MenuLabels}. */
export const MENU_LABELS: MenuLabels = { submenu: "{label} submenu", current: "current section" };

export type MenuProps = {
  items: MenuItem[];
  /**
   * Base for the sublist ids (`<id>-sub-<index path>`). Deterministic —
   * a module-level counter would drift across server renders and break
   * `data-toggle`/`aria-controls` after a swap (§4). Defaults to "menu";
   * set it when a page has more than one Menu with submenus.
   */
  id?: string;
  /**
   * Render for a container whose role is `menu` (a Dropdown or ContextMenu
   * panel, a Menubar panel): the lists and rows become `role="none"`, the
   * items `menuitem` / `menuitemcheckbox` / `menuitemradio`, separators
   * `separator`, and a parent a `menuitem` with `aria-haspopup="menu"`
   * whose sublist is itself a `menu` (→ opens it, ← comes back).
   */
  menu?: boolean;
  /** Row height. @default "md" */
  size?: MenuSize;
  /** `view.csrfToken`, for the items that `post`. */
  csrfToken?: string;
  /** The form field rAPId's `csrf()` middleware reads. @default "_csrf" */
  csrfField?: string;
  /** Built-in text, any subset replaced (see {@link MenuLabels}). */
  labels?: Partial<MenuLabels>;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

type Ctx = { menu: boolean; labels: MenuLabels; csrfToken?: string; csrfField?: string };

function renderBadge(item: MenuItem): Html | "" {
  if (item.badge === undefined || item.badge === "") return "";
  const content = typeof item.badge === "string" || typeof item.badge === "number"
    ? Badge({ label: String(item.badge), tone: item.badgeTone ?? "neutral" })
    : item.badge;
  return html`<span class="menu__badge">${content}</span>`;
}

function linkClass(item: MenuItem, extra?: string): string {
  const alert = item.alert ?? (item.badge !== undefined && item.badgeTone === "danger");
  return cx(
    "menu__link",
    item.active && "menu__link--active",
    alert && "menu__link--alert",
    item.danger && "menu__link--danger",
    item.disabled && "menu__link--disabled",
    extra,
  );
}

/** Any item below `item` is the current page. */
const holdsCurrent = (item: MenuItem): boolean =>
  (item.children ?? []).some((child) => child.active || holdsCurrent(child));

const caret = html`<span class="menu__caret" aria-hidden="true">${Icon("chevronRight", { size: 14 })}</span>`;

/** The shortcut's attributes and keycaps, when the item has one. */
function shortcutOf(item: MenuItem): { attrs: Attrs; keys: Html | "" } {
  if (!item.shortcut || item.disabled) return { attrs: {}, keys: "" };
  const label = typeof item.label === "string" ? item.label : String(item.attrs?.["aria-label"] ?? "");
  return {
    attrs: shortcutAttrs({
      keys: item.shortcut,
      label,
      group: item.shortcutGroup,
      activate: true,
      whenHidden: true,
    }),
    keys: html`<span class="menu__shortcut">${ShortcutKeys({ keys: item.shortcut, size: "sm" })}</span>`,
  };
}

function inner(item: MenuItem, shortcutKeys: Html | "", check = false): Html {
  const glyph = typeof item.icon === "string" && isIconName(item.icon) ? Icon(item.icon, { size: 16 }) : item.icon;
  const icon = glyph && html`<span class="menu__icon">${glyph}</span>`;
  const mark = check ? html`<span class="menu__check" aria-hidden="true"></span>` : "";
  return html`${mark}${icon}<span class="menu__link-label">${item.label}</span>${renderBadge(item)}${shortcutKeys}`;
}

/** Attributes that do something when pressed: on a parent they stay with its page's link. */
const ACTS =
  /^data-(?:(?:confirm|shortcut|copy)(?:-|$)|(?:action|method|target|swap|load|push)$|(?:.*-)?(?:open|close|toggle|dismiss)$)/;

/** What the button of a parent that is also a page takes from `attrs`: its look, name and `data-*` hooks. */
const parentAttrs = (attrs: Attrs = {}): Attrs =>
  Object.fromEntries(
    Object.entries(attrs).filter(([name]) =>
      name === "class" || name === "aria-label" || (name.startsWith("data-") && !ACTS.test(name))
    ),
  );

function renderParent(item: MenuItem, path: string, ctx: Ctx): Html {
  const subId = item.id ?? `${path}`;
  const open = Boolean(item.expanded);
  const children = item.children!.map((child, i) => renderItem(child, `${path}-${i}`, ctx));
  // In a menu one item cannot both open a submenu and go somewhere: its page leads the submenu.
  const leads = ctx.menu && item.href !== undefined;
  if (leads) {
    children.unshift(
      renderItem({ ...item, id: undefined, children: undefined, badge: undefined, alert: undefined }, path, ctx),
    );
  }
  const sc = leads ? { attrs: {}, keys: "" as const } : shortcutOf(item);
  const base: Attrs = leads ? parentAttrs(item.attrs) : mergeAttrs(item.attrs, { ...confirmAttrs(item), ...sc.attrs });
  const sublist = html`<ul ${
    classAttrs(cx("menu__sublist", open && "is-open"), {
      id: subId,
      role: ctx.menu ? "menu" : undefined,
      hidden: open ? undefined : "",
      "aria-label": ctx.menu ? (typeof item.label === "string" ? item.label : item.attrs?.["aria-label"]) : undefined,
    })
  }>${children}</ul>`;
  const disclosure = { "data-toggle": `#${subId}`, "aria-expanded": open ? "true" : "false", "aria-controls": subId };

  // A parent that is also a link: the link, and a disclosure button beside it.
  if (item.href && !ctx.menu) {
    const current = item.active ? "page" : holdsCurrent(item) ? "true" : undefined;
    return html`
      <li
        class="menu__item--split"><a ${classAttrs(
          linkClass(item),
          mergeAttrs(
            base,
            item.disabled ? { role: "link", "aria-disabled": "true" } : { href: item.href, "aria-current": current },
          ),
        )}>${inner(item, sc.keys)}</a><button type="button" ${classAttrs("menu__disclosure", {
          ...disclosure,
          "aria-label": fillLabel(ctx.labels.submenu, {
            label: typeof item.label === "string" ? item.label : String(item.attrs?.["aria-label"] ?? ""),
          }),
        })}>${caret}</button>${sublist}</li>
    `;
  }

  const current = holdsCurrent(item);
  const own: Attrs = {
    type: "button",
    ...disclosure,
    role: ctx.menu ? "menuitem" : undefined,
    "aria-haspopup": ctx.menu ? "menu" : undefined,
    "aria-disabled": item.disabled ? "true" : undefined,
  };
  // A parent button's role is the disclosure, so a current section says it in words.
  const note = ctx.menu ? "" : html`
    <span class="sr-only menu__current-note" ${current ? "" : html`
      hidden
    `}>, ${ctx.labels.current}</span>
  `;
  return html`<li${
    ctx.menu
      ? html`
        role="none"
      `
      : ""
  }><button ${classAttrs(linkClass(item), mergeAttrs(base, own))}>${
    inner(item, sc.keys)
  }${note}${caret}</button>${sublist}</li>`;
}

function renderItem(item: MenuItem, path: string, ctx: Ctx): Html {
  const none = ctx.menu
    ? html`
      role="none"
    `
    : "";
  if (item.separator) {
    return ctx.menu
      ? html`<li class="menu__separator" role="separator"></li>`
      : html`<li class="menu__separator" aria-hidden="true"></li>`;
  }
  if (item.children && item.children.length > 0) return renderParent(item, path, ctx);

  const sc = shortcutOf(item);
  const base: Attrs = mergeAttrs(item.attrs, { ...confirmAttrs(item), ...sc.attrs });
  const type = item.type ?? (item.href ? "link" : "button");

  if (type === "checkbox" || type === "radio") {
    const state = item.checked ? "true" : "false";
    const own: Attrs = {
      type: "button",
      role: ctx.menu ? (type === "checkbox" ? "menuitemcheckbox" : "menuitemradio") : undefined,
      "aria-checked": ctx.menu ? state : undefined,
      "aria-pressed": ctx.menu ? undefined : state,
      "aria-disabled": item.disabled ? "true" : undefined,
      "data-menu-check": type,
      "data-menu-name": item.name,
      "data-menu-value": item.value,
    };
    return html`<li${none}><button ${classAttrs(linkClass(item, "menu__link--check"), mergeAttrs(base, own))}>${
      inner(item, sc.keys, true)
    }</button></li>`;
  }

  if (item.post && !item.disabled) {
    const fields = Object.entries(item.fields ?? {}).map(([name, value]) =>
      html`<input type="hidden" name="${name}" value="${value}">`
    );
    const csrf = ctx.csrfToken === undefined
      ? ""
      : html`<input type="hidden" name="${ctx.csrfField ?? "_csrf"}" value="${ctx.csrfToken}">`;
    return html`
      <li${none}>
        <form class="menu__form" method="post" action="${item.post}"
          ${renderAttrs({
            role: ctx.menu ? "none" : undefined,
            "data-action": item.target ? item.post : undefined,
            "data-target": item.target,
            "data-swap": item.target ? "outer" : undefined,
          })}>${csrf}${fields}<button ${classAttrs(
            linkClass(item),
            mergeAttrs(base, { type: "submit", role: ctx.menu ? "menuitem" : undefined }),
          )}>${inner(item, sc.keys)}</button></form>
        </li>
    `;
  }

  if (type === "link" && item.href) {
    const own: Attrs = item.disabled
      ? { role: ctx.menu ? "menuitem" : "link", "aria-disabled": "true" }
      : { href: item.href, "aria-current": item.active ? "page" : undefined, role: ctx.menu ? "menuitem" : undefined };
    return html`<li${none}><a ${classAttrs(linkClass(item), mergeAttrs(base, own))}>${inner(item, sc.keys)}</a></li>`;
  }

  const own: Attrs = {
    type: "button",
    role: ctx.menu ? "menuitem" : undefined,
    "aria-disabled": item.disabled ? "true" : undefined,
  };
  return html`<li${none}><button ${classAttrs(linkClass(item), mergeAttrs(base, own))}>${
    inner(item, sc.keys)
  }</button></li>`;
}

/**
 * A vertical list of navigation links and actions — the rows of a Sidebar,
 * a Menubar panel, `Dropdown({ items })` and `ContextMenu({ items })`. See
 * {@link MenuItem} for what an entry can be. menu.js marks the current link
 * (and its parents) and follows a rAPId push; with `menu: true` the arrow
 * keys, Home/End and type-ahead walk the items (`uiMenu`).
 *
 * For navigation, use Menu; a `ListGroup` with `href`s is a list of rows
 * where one may be selected, not the site's navigation.
 */
export function Menu(props: MenuProps): Html {
  const base = `${props.id ?? "menu"}-sub`;
  const ctx: Ctx = {
    menu: Boolean(props.menu),
    labels: resolveLabels(MENU_LABELS, props.labels),
    csrfToken: props.csrfToken,
    csrfField: props.csrfField,
  };
  const size = props.size && props.size !== "md" ? `menu__list--${props.size}` : undefined;
  return html`<ul${classAttrs("menu__list", mergeAttrs(props.attrs, { role: ctx.menu ? "none" : undefined }), size)}>${
    props.items.map((item, i) => renderItem(item, `${base}-${i}`, ctx))
  }</ul>`;
}
