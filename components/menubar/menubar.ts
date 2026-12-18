import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { resolveLabels } from "../../shared/labels.ts";
import { Menu, type MenuItem } from "../menu/menu.ts";

/** One top-level menu of the bar: a button and the panel it opens. */
export type MenubarItem = {
  label: string | Html;
  /**
   * The panel's entries, in the kit's shared item model (links, buttons
   * with `attrs`, POSTs, `danger`, `disabled`, choices, separators,
   * `shortcut` hints, submenus) — rendered with `Menu({ items, menu: true })`.
   */
  items: MenuItem[];
  disabled?: boolean;
  /** Attributes on the button. */
  attrs?: Attrs;
};

/** The text `Menubar` prints of its own. */
export type MenubarLabels = {
  /** The bar's accessible name when `ariaLabel` is not given. Default "Application". */
  name: string;
};

/** English defaults of `MenubarLabels`. */
export const MENUBAR_LABELS: MenubarLabels = { name: "Application" };

export type MenubarProps = {
  /** Required: panel ids derive from it. */
  id: string;
  /** Accessible name of the bar. @default `labels.name` ("Application") */
  ariaLabel?: string;
  items: MenubarItem[];
  /** `view.csrfToken`, for items that `post`. */
  csrfToken?: string;
  /** The form field rAPId's `csrf()` middleware reads. @default "_csrf" */
  csrfField?: string;
  /** Built-in text; see `MenubarLabels`. */
  labels?: Partial<MenubarLabels>;
  attrs?: Attrs;
};

/**
 * An application menu bar (File · Edit · View …): `role="menubar"` of
 * buttons, each opening a `Menu` panel beneath it. menubar.js opens on
 * click, switches on hover while one is open, moves between menus with
 * ← →, opens with ↓ / Enter / Space, walks a panel's items with ↑ ↓,
 * Home / End and type-ahead, opens a submenu with → (← comes back),
 * closes on Escape (focus back on the button), an outside press or a pick,
 * and shifts a panel sideways to stay on screen. Below 768px the bar
 * scrolls sideways. Without the script every panel is open in flow, so
 * its links still work.
 */
export function Menubar(props: MenubarProps): Html {
  const l = resolveLabels(MENUBAR_LABELS, props.labels, { name: props.ariaLabel });
  return html`<div${classAttrs("menubar", mergeAttrs(props.attrs, { id: props.id, "aria-label": l.name }))}${
    renderAttrs({ role: "menubar", "data-menubar": "" })
  }>${
    props.items.map((item, i) => {
      const panelId = `${props.id}-menu-${i}`;
      return html`
        <div
          class="menubar__item"><button type="button"${classAttrs(
            "menubar__button",
            item.attrs,
            item.disabled && "menubar__button--disabled",
          )}${renderAttrs({
            role: "menuitem",
            "aria-haspopup": "menu",
            "aria-expanded": "false",
            "aria-controls": panelId,
            "aria-disabled": item.disabled ? "true" : undefined,
            tabindex: i === 0 ? "0" : "-1",
            "data-menubar-button": "",
          })}>${item
            .label}</button><div class="menubar__panel" id="${panelId}" role="menu" data-menubar-panel data-noscript-open hidden>${Menu(
              {
                items: item.items,
                id: `${panelId}-list`,
                menu: true,
                csrfToken: props.csrfToken,
                csrfField: props.csrfField,
              },
            )}</div></div>
      `;
    })
  }</div>`;
}
