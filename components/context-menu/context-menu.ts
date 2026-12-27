import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { Menu, type MenuItem } from "../menu/menu.ts";

export type ContextMenuProps = {
  /** Required: triggers point at it with `data-context-menu="#<id>"`. */
  id: string;
  /** The items — a `Menu({ items, menu: true })`, or any list of `.menu__link` links and buttons. */
  content?: Html;
  /**
   * The items in the kit's shared model (links, buttons with `attrs`,
   * POSTs, `danger`, `disabled`, choices, separators, `shortcut` hints —
   * see `MenuItem`). Wins over `content`.
   */
  items?: MenuItem[];
  /** `view.csrfToken`, for `items` that `post`. */
  csrfToken?: string;
  /** The form field rAPId's `csrf()` middleware reads. @default "_csrf" */
  csrfField?: string;
  /** Accessible name of the menu. */
  ariaLabel?: string;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/**
 * A menu that opens at the pointer on right-click (or a long press on
 * touch, Shift+F10 / the Menu key from the keyboard) on any element
 * carrying `data-context-menu="#<id>"` (context-menu.js). It is placed at
 * the pointer, flips to stay on screen, walks its items with the arrow
 * keys, Home / End and type-ahead (→ / ← for a submenu), and closes on a pick, Escape, an outside click, a scroll or a
 * resize — focus returns to the element it opened on. Rendered hidden;
 * without the script the browser's own context menu stays. `context-menu:open`
 * and `context-menu:close` (`detail.trigger`: the element it opened on) bubble
 * from it.
 */
export function ContextMenu(props: ContextMenuProps): Html {
  return html`<div${
    classAttrs("context-menu", mergeAttrs(props.attrs, { id: props.id, "aria-label": props.ariaLabel }))
  }${renderAttrs({ role: "menu", "data-context-menu-panel": "", hidden: "", tabindex: "-1" })}>${
    props.items
      ? Menu({
        items: props.items,
        id: `${props.id}-menu`,
        menu: true,
        csrfToken: props.csrfToken,
        csrfField: props.csrfField,
      })
      : props.content ?? ""
  }</div>`;
}
