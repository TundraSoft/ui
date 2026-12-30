import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon, iconOf } from "../../shared/icons.ts";
import { labelAttrs, resolveLabels } from "../../shared/labels.ts";
import type { IconSlot } from "../../shared/vocabulary.ts";
import { Input, InputIcon } from "../input/input.ts";

export type TreeNode = {
  /** The row's text. */
  label: string | Html;
  /** A link — the row navigates. Without one the row only selects / toggles. */
  href?: string;
  /** Leading icon: a kit icon by name (`"folder"`), or any `Html`. */
  icon?: IconSlot;
  /** The nodes under this one, which makes it a parent. */
  children?: TreeNode[];
  /** Render this parent open. Without JS every parent is open. */
  expanded?: boolean;
  /** The current item (`aria-selected`, `aria-current` on a link). */
  active?: boolean;
  /**
   * A node that cannot be used: listed (`aria-disabled`), but a click does
   * nothing, the arrow keys and type-ahead pass it, and its `href` is not
   * rendered. Its branch cannot be opened or closed; render it `expanded`
   * and the children stay usable, each unless it is `disabled` itself.
   */
  disabled?: boolean;
  /**
   * At the row's end: a count, a lock, a status (`12`, `Icon("lock")`). Text or a number is plain small text here, not
   * the pill other components draw; pass a `Badge` as `Html` for one.
   */
  badge?: string | number | Html;
  /**
   * A lazy branch: a parent whose children the server sends on first
   * expand. tree.js fetches this URL through `rapid.swap()` into the
   * branch's group (`<item id>-group`, inner HTML) and the route answers
   * `TreeBranch({ parentId, level, items })`. Leave `children` unset.
   * Without the runtime (or the script) the branch cannot open — give the
   * node an `href` to a page that lists it too.
   */
  action?: string;
  /** Extra attributes on the `<li>`; a `class` merges. */
  attrs?: Attrs;
};

/** Row height of a `Tree`: `--control-height-sm|md|lg`, so `data-density` retunes it. */
export type TreeSize = "sm" | "md" | "lg";

/** The words a `Tree` prints of its own. */
export type TreeLabels = {
  /** In a lazy branch while its children load. @default "Loading…" */
  loading: string;
  /** In a lazy branch whose children could not be loaded. @default "Could not load this folder. Close it and open it again to retry." */
  failed: string;
  /** `search`: accessible name of the box. @default "Search the tree" */
  search: string;
  /** `search`: placeholder of the box. @default "Search…" */
  searchPlaceholder: string;
  /** `search`: accessible name of the × that empties the box. @default "Clear search" */
  searchClear: string;
  /** `search`: shown, and announced, when nothing matches. @default "No matches." */
  empty: string;
  /** `search`: announced when one item matches. @default "1 result" */
  resultsOne: string;
  /** `search`: the same for any other count; `{n}` is the number. @default "{n} results" */
  resultsOther: string;
};

/** English defaults of {@link TreeLabels}. */
export const TREE_LABELS: TreeLabels = {
  loading: "Loading…",
  failed: "Could not load this folder. Close it and open it again to retry.",
  search: "Search the tree",
  searchPlaceholder: "Search…",
  searchClear: "Clear search",
  empty: "No matches.",
  resultsOne: "1 result",
  resultsOther: "{n} results",
};

/** The words of one tree's search box, when they differ from its `labels`. */
export type TreeSearch = {
  /** Placeholder of the box. @default `labels.searchPlaceholder` */
  placeholder?: string;
  /** Accessible name of the box. @default `labels.search` */
  ariaLabel?: string;
};

/** Any branch below loads its children on demand. */
const hasLazy = (items: TreeNode[]): boolean =>
  items.some((item) => (!item.children?.length && Boolean(item.action)) || hasLazy(item.children ?? []));

export type TreeProps = {
  /** Required: item ids derive from it (`<id>-0-2`). */
  id: string;
  /** Accessible name of the tree. */
  ariaLabel: string;
  /** The top level; a node's `children` nest. */
  items: TreeNode[];
  /** Row height. @default "sm" */
  size?: TreeSize;
  /**
   * A search box above the tree (script only). It keeps the items whose own
   * text holds what was typed, in any case, and the items above them;
   * branches with a match open for the search and go back to how they were
   * once the box is empty. An item that matches keeps what is under it. A
   * lazy branch (`action`) that was never opened is not searched, so give a
   * large tree a server search instead. An object words the box. The tree
   * then sits in a `<div id="<id>-box">`: that is what a swap replaces.
   * @default false
   */
  search?: boolean | TreeSearch;
  /** Built-in text, any subset replaced (see {@link TreeLabels}). */
  labels?: Partial<TreeLabels>;
  /** Extra attributes on the root `<ul>`; a `class` merges. */
  attrs?: Attrs;
};

function node(
  item: TreeNode,
  path: string,
  level: number,
  index: number,
  count: number,
  l: TreeLabels,
  under = false,
): Html {
  const id = `${path}`;
  const lazy = !item.children?.length && Boolean(item.action);
  const hasChildren = Boolean(item.children?.length) || lazy;
  const open = Boolean(item.expanded);
  // aria-disabled reaches everything inside the element: a usable node under
  // a disabled one says "false" for itself.
  const inert = under || Boolean(item.disabled);
  const groupId = `${id}-group`;
  const { class: extraClass, ...extra } = item.attrs ?? {};
  const row = html`<span class="tree__label">${
    item.icon && html`<span class="tree__icon">${iconOf(item.icon, 16)}</span>`
  }<span
      class="tree__text">${item.label}</span></span>${
    item.badge !== undefined && item.badge !== "" ? html`<span class="tree__badge">${item.badge}</span>` : ""
  }`;
  return html`
    <li ${classAttrs(
      cx(
        "tree__item",
        hasChildren && "tree__item--parent",
        item.disabled && "tree__item--disabled",
        extraClass,
      ),
      {
        ...extra,
        id,
        role: "treeitem",
        "aria-level": String(level),
        "aria-setsize": String(count),
        "aria-posinset": String(index + 1),
        "aria-selected": item.active ? "true" : "false",
        "aria-disabled": item.disabled ? "true" : under ? "false" : undefined,
        "aria-expanded": hasChildren ? (open ? "true" : "false") : undefined,
        tabindex: item.active && !item.disabled ? "0" : "-1",
        "data-tree-expanded": hasChildren && open ? "" : undefined,
        "data-tree-action": lazy ? item.action : undefined,
      },
    )}>
      <div class="tree__row">${hasChildren
        ? html`
          <button type="button" class="tree__toggle" tabindex="-1" aria-hidden="true" aria-controls="${groupId}"
            data-tree-toggle ${renderAttrs({ disabled: item.disabled ? "" : undefined })}>${Icon(
              "chevronRight",
              { size: 14 },
            )}</button>
        `
        : html`<span class="tree__spacer"></span>`}${item.href && !item.disabled
        ? html`
          <a class="tree__link" href="${item.href}" tabindex="-1" ${renderAttrs({
            "aria-current": item.active ? "page" : undefined,
          })}>${row}</a>
        `
        : html`<span class="tree__link">${row}</span>`}</div>${lazy
        ? html`
          <ul class="tree__group tree__group--lazy" role="group" id="${groupId}" aria-busy="true">
            <li class="tree__status" role="none">${l.loading}</li>
          </ul>
        `
        : hasChildren
        ? html`<ul class="tree__group" role="group" id="${groupId}">${
          item.children!.map((child, i) => node(child, `${id}-${i}`, level + 1, i, item.children!.length, l, inert))
        }</ul>`
        : ""}
    </li>
  `;
}

/**
 * A WAI-ARIA tree view: nested `<ul>`s of `role="treeitem"` rows, each
 * parent with a chevron toggle (pointer only, hidden from assistive
 * technology: the item's `aria-expanded` says it). tree.js collapses the
 * parents not marked `expanded` on init (so without JS every branch is
 * visible), toggles them on click, loads lazy branches (`action`) on first
 * expand, and walks the tree from the keyboard (Arrow keys, Home/End,
 * Enter/Space, type-ahead). Ids derive from `id` and the index path —
 * stable across renders and swaps. Two events bubble from an item:
 * `tree:select` (`detail: { id, href }`) and `tree:toggle` (`detail: { id,
 * expanded }`). `search` puts a box above it that filters the items as you
 * type.
 */
export function Tree(props: TreeProps): Html {
  const l = resolveLabels(TREE_LABELS, props.labels);
  const size = props.size && props.size !== "sm" ? `tree--${props.size}` : undefined;
  const tree = html`
    <ul ${classAttrs(
      "tree",
      mergeAttrs(props.attrs, { id: props.id, role: "tree", "aria-label": props.ariaLabel }),
      size,
    )} data-tree${hasLazy(props.items) ? renderAttrs(labelAttrs({ failed: l.failed })) : ""}>${props.items.map((
      item,
      i,
    ) => node(item, `${props.id}-${i}`, 1, i, props.items.length, l))}</ul>
  `;
  if (!props.search) return tree;
  const words = props.search === true ? {} : props.search;
  return html`
    <div class="tree-search"
      ${renderAttrs({
        id: `${props.id}-box`,
        "data-tree-search": "",
        ...labelAttrs({ resultsOne: l.resultsOne, resultsOther: l.resultsOther }),
      })}>${InputIcon({
        icon: "search",
        attrs: { class: "tree-search__box js-only" },
        // `form` names no form: the box is no field of a form around the tree,
        // which it would otherwise submit on Enter.
        control: Input({
          type: "search",
          size: "sm",
          id: `${props.id}-search`,
          placeholder: words.placeholder ?? l.searchPlaceholder,
          labels: { clear: l.searchClear },
          attrs: {
            form: `${props.id}-search-scope`,
            "aria-label": words.ariaLabel ?? l.search,
            "aria-controls": props.id,
            autocomplete: "off",
            spellcheck: "false",
            "data-tree-search-input": "",
            "data-validate-skip": "",
          },
        }),
      })}${tree}<p class="tree-search__empty" data-tree-search-empty hidden>${l.empty}</p></div>
  `;
}

export type TreeBranchProps = {
  /** The id of the treeitem whose branch this fills (`<tree id>-0-2`). */
  parentId: string;
  /** That item's `aria-level`; the children are one deeper. */
  level: number;
  /** The branch's children. */
  items: TreeNode[];
  /** Built-in text (see {@link TreeLabels}). */
  labels?: Partial<TreeLabels>;
};

/**
 * A lazy branch's children alone — what a `TreeNode.action` route returns
 * for the swap into `#<parentId>-group`. Ids continue the parent's path.
 * A fragment of `<li>`s without an element of its own, so it takes no
 * `attrs`: `TreeNode.attrs` reach an item.
 */
export function TreeBranch(props: TreeBranchProps): Html {
  const l = resolveLabels(TREE_LABELS, props.labels);
  return html`${
    props.items.map((item, i) => node(item, `${props.parentId}-${i}`, props.level + 1, i, props.items.length, l))
  }`;
}
