import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { iconOf } from "../../shared/icons.ts";
import { resolveLabels } from "../../shared/labels.ts";
import type { IconSlot } from "../../shared/vocabulary.ts";
import { badgeOf, type BadgeTone, Count } from "../badge/badge.ts";

/**
 * Where the tab list sits. `"vertical"` puts it beside the panels from
 * 768px (below that it is the horizontal, scrolling strip again), and the
 * arrow keys follow: Up / Down instead of Left / Right.
 */
export type TabsOrientation = "horizontal" | "vertical";

/**
 * How the selected tab is marked: `"underline"` is a bar gliding along the
 * list's edge, `"pills"` a filled thumb gliding behind the tab.
 */
export type TabsVariant = "underline" | "pills";

/**
 * How the selected tab is shown changing. `"glide"`: the bar or the thumb
 * glides to it, its text changing colour on its own. `"clip"`: a copy of
 * the strip painted in the selected style is clipped to the selected tab
 * and the clip slides, so the text changes colour exactly at the
 * indicator's edge (tabs.js; without the script both look the same).
 */
export type TabsIndicator = "glide" | "clip";

/** The strip's size: `sm` for tabs inside a card or a panel, `lg` for a page's top-level sections. @default "md" */
export type TabsSize = "sm" | "md" | "lg";

/** What a tab (in `Tabs`) and a tab link (in `TabLinks`) can carry beside its label. */
type TabExtras = {
  /** Before the label: a kit icon by name, or markup. */
  icon?: IconSlot;
  /** A number after the label: plain, or markup (a compact figure). */
  count?: number | string | Html;
  /** The exact figure as a tooltip when `count` is rounded. */
  countTitle?: string;
  /** After the label, a plan or a status: a string or number is drawn as a `Badge` in `badgeTone`; `Html` goes in as it is. */
  badge?: string | number | Html;
  /** The tone of a text or number `badge`; an `Html` one keeps its own. @default "neutral" */
  badgeTone?: BadgeTone;
};

/** Icon, label, count and badge, in that order: one markup for both strips. */
const tabContent = (item: TabExtras & { label: string | Html }): Html =>
  html`${item.icon ? html`<span class="tabs__icon">${iconOf(item.icon, 16)}</span>` : ""}${item.label}${
    item.count === undefined ? "" : html`
      ${Count({
        value: typeof item.count === "number" ? String(item.count) : item.count,
        title: item.countTitle,
        attrs: { class: "tabs__count" },
      })}
    `
  }${badgeOf(item.badge, item.badgeTone)}`;

export type TabItem = TabExtras & {
  /** Page-unique: becomes `tab-<id>` / `panel-<id>`, and the `#tab-<id>`
   * deep link tabs.js honours. Two Tabs on one page must not share ids. */
  id: string;
  /** The tab's text (or markup: an icon and a word). */
  label: string | Html;
  /** The panel this tab shows. */
  content: Html;
  /**
   * Shown, but not selectable: `aria-disabled`, skipped by the arrow keys,
   * and neither a click nor a `#tab-<id>` deep link activates it.
   */
  disabled?: boolean;
};

export type TabsProps = {
  /** The root's id. */
  id?: string;
  /** The tabs, in order, each with its panel. */
  items: TabItem[];
  /** The selected tab's id. @default the first tab that is not disabled */
  active?: string;
  /** Where the strip sits, see {@link TabsOrientation}. @default "horizontal" */
  orientation?: TabsOrientation;
  /** How the selected tab is marked, see {@link TabsVariant}. @default "underline" */
  variant?: TabsVariant;
  /** How the mark moves to a newly selected tab, see {@link TabsIndicator}. @default "glide" */
  indicator?: TabsIndicator;
  /** The strip's size, see {@link TabsSize}. @default "md" */
  size?: TabsSize;
  /** The tab list's accessible name, when no heading beside it names it. */
  ariaLabel?: string;
  /** Attributes on the strip (`.tabs__list`) itself — a class merges (a scroll fade, a sticky strip). */
  listAttrs?: Attrs;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/** The modifier classes an orientation, a variant and a size add to the root: none for the defaults. */
const tabsClasses = (
  props: { orientation?: TabsOrientation; variant?: TabsVariant; indicator?: TabsIndicator; size?: TabsSize },
): (string | false)[] => [
  props.orientation === "vertical" && "tabs--vertical",
  props.variant === "pills" && "tabs--pills",
  props.indicator === "clip" && "tabs--clip",
  props.size !== undefined && props.size !== "md" && `tabs--${props.size}`,
];

/**
 * Panels behind a strip of tabs. tabs.js selects on click and with the
 * arrow keys (roving tabindex, Home / End; Up / Down when the list is
 * vertical), honours a `#tab-<id>` deep link, glides the indicator to the
 * selected tab and scrolls a long strip — never the page — to show it.
 */
export function Tabs(props: TabsProps): Html {
  // A disabled tab is never the selected one: the first that can be takes over.
  const selectable = props.items.filter((item) => !item.disabled);
  const activeId = selectable.length === props.items.length || selectable.some((item) => item.id === props.active)
    ? props.active ?? props.items[0]?.id
    : selectable[0]?.id;

  // Roving tabindex: only the selected tab is in the Tab order; arrow
  // keys (tabs.js) move between the rest.
  const tab = (item: TabItem): Html =>
    html`
      <button type="button" class="tabs__tab" role="tab" id="tab-${item.id}" aria-selected="${item.id === activeId
        ? "true"
        : "false"}"
        tabindex="${item.id === activeId ? "0" : "-1"}" aria-controls="panel-${item.id}">${tabContent(item)}</button>
    `;
  // A template of its own, so the one above stays byte for byte the markup
  // every Tabs has always rendered (an interpolated attribute would cost
  // it a space once the formatter has been over this file).
  const disabledTab = (item: TabItem): Html =>
    html`
      <button type="button" class="tabs__tab" role="tab" id="tab-${item.id}" aria-selected="false" tabindex="-1"
        aria-controls="panel-${item.id}" aria-disabled="true">${tabContent(item)}</button>
    `;
  const tabs = props.items.map((item) => item.disabled ? disabledTab(item) : tab(item));

  const panels = props.items.map((item) =>
    html`
      <div class="tabs__panel" role="tabpanel" id="panel-${item.id}" aria-labelledby="tab-${item.id}" tabindex="0"
        ${item.id === activeId ? "" : html`
          hidden
        `}>${item.content}</div>
    `
  );

  const root = classAttrs("tabs", mergeAttrs(props.attrs, { id: props.id }), ...tabsClasses(props));
  if (props.listAttrs) {
    const list = classAttrs(
      "tabs__list",
      mergeAttrs(props.listAttrs, {
        role: "tablist",
        "aria-orientation": props.orientation === "vertical" ? "vertical" : undefined,
        "aria-label": props.ariaLabel,
      }),
    );
    return html`
      <div${root}>
        <div${list}>${tabs}</div>${panels}</div>
    `;
  }
  // Without listAttrs: the markup every Tabs has always rendered, to the byte.
  return html`<div${root}><div class="tabs__list" role="tablist"${
    renderAttrs({
      "aria-orientation": props.orientation === "vertical" ? "vertical" : undefined,
      "aria-label": props.ariaLabel,
    })
  }>${tabs}</div>${panels}</div>`;
}

export type TabLink = TabExtras & {
  /** The link's text. */
  label: string | Html;
  /** The page this tab is. */
  href: string;
  /** The page being shown. */
  active?: boolean;
  /** Extra attributes on the link (`data-action` + `data-target` + `data-push` for a swap). */
  attrs?: Attrs;
};

/** The words a `TabLinks` prints of its own. */
export type TabLinksLabels = {
  /** The `<nav>`'s accessible name when `ariaLabel` gives none. @default "Sections" */
  nav: string;
};

/** English defaults of {@link TabLinksLabels}. */
export const TAB_LINKS_LABELS: TabLinksLabels = { nav: "Sections" };

export type TabLinksProps = {
  /** The links, in order. */
  items: TabLink[];
  /** The nav's accessible name ("Project sections"). @default `labels.nav` */
  ariaLabel?: string;
  /** The nav's id. */
  id?: string;
  /**
   * `"vertical"` stacks the links from 768px (a section nav beside the
   * page); below that they are the horizontal strip. @default "horizontal"
   */
  orientation?: TabsOrientation;
  /** How the selected tab is marked, see {@link TabsVariant}. @default "underline" */
  variant?: TabsVariant;
  /** How the mark moves to a newly selected tab, see {@link TabsIndicator}. @default "glide" */
  indicator?: TabsIndicator;
  /** The strip's size, see {@link TabsSize}. @default "md" */
  size?: TabsSize;
  /** Attributes on the strip (`.tabs__list`) itself — a class merges (a scroll fade, a sticky strip). */
  listAttrs?: Attrs;
  /** Built-in text, any subset replaced — see {@link TabLinksLabels}. */
  labels?: Partial<TabLinksLabels>;
  /** Extra attributes on the `<nav>`; a `class` merges. */
  attrs?: Attrs;
};

/**
 * Tabs that are pages: a `<nav>` of links in the tab strip's look, the
 * current one `aria-current="page"`, the content whatever each page renders
 * below. Use `Tabs` when the panels are all on this page. Needs no script;
 * with it the indicator glides and a long strip scrolls to the current link.
 */
export function TabLinks(props: TabLinksProps): Html {
  const l = resolveLabels(TAB_LINKS_LABELS, props.labels);
  const links = props.items.map((item) =>
    html`<a${
      classAttrs(
        "tabs__tab",
        mergeAttrs(item.attrs, { href: item.href, "aria-current": item.active ? "page" : undefined }),
      )
    }>${tabContent(item)}</a>`
  );
  return html`
    <nav${classAttrs(
      "tabs tabs--links",
      mergeAttrs(props.attrs, { id: props.id }),
      ...tabsClasses(props),
    )}${renderAttrs({
      "aria-label": props.ariaLabel ?? l.nav,
    })}>
      <div${classAttrs("tabs__list", props.listAttrs)}>${links}</div>
      </nav>
  `;
}
