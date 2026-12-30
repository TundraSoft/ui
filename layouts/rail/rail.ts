import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs } from "../../shared/attrs.ts";
import { resolveLabels } from "../../shared/labels.ts";
import { frameHeader, type LayoutHeaderGround, type LayoutWidth } from "../header.ts";
import { tabBar, type TabBarItem } from "../tab-bar.ts";

export type { LayoutHeaderGround, LayoutHeaderWidth, LayoutWidth } from "../header.ts";
export type { TabBarItem } from "../tab-bar.ts";

/** The text `RailLayout` prints of its own. */
export type RailLayoutLabels = {
  /** The rail nav's accessible name. Default "Main". */
  nav: string;
  /** The phone tab bar's "More" tab (`tabBar.more`). Default "More". */
  more: string;
  /** Title of the sheet the "More" tab opens. Default "More". */
  moreTitle: string;
  /** Accessible name of that sheet's × button. Default "Close". */
  moreClose: string;
  /** Accessible name of an item with a dot, and of "More" while such an item is behind it. Default "{name}, needs attention". */
  alert: string;
};

/** English defaults of `RailLayoutLabels`. */
export const RAIL_LAYOUT_LABELS: RailLayoutLabels = {
  nav: "Main",
  more: "More",
  moreTitle: "More",
  moreClose: "Close",
  alert: "{name}, needs attention",
};

/** One item of the rail, and of the phone tab bar it becomes. */
export type RailItem = TabBarItem;

/** The phone (< 768px) tab bar. */
export type RailTabBar = {
  /** Show each item's `label` under its icon. @default false */
  showLabels?: boolean;
  /**
   * The most tabs the bar holds, the "More" tab included: with more items
   * than this, the first `max - 1` stay on the bar and the rest move into
   * the "More" sheet. @default 5
   */
  max?: number;
  /**
   * Collect the overflow behind a "More" tab that opens a bottom `Sheet`
   * listing it (icon and label). `false` keeps every item on the bar, which
   * then scrolls sideways. @default true
   */
  more?: boolean;
  /** Id of the "More" sheet. @default "rail-more" */
  moreId?: string;
  /** Above the list in the "More" sheet: a workspace switcher. With it or `moreEnd` the bar always has a "More" tab. */
  moreStart?: Html;
  /** Under the list in the "More" sheet: plan use, help, sign out. */
  moreEnd?: Html;
  /**
   * The current page is in `moreStart` or `moreEnd` (a `Menu` of pages):
   * marks "More" as current, as an `active` item behind it does by itself.
   * @default false
   */
  moreActive?: boolean;
  /**
   * Something in `moreStart` or `moreEnd` asks for attention: puts the dot
   * on "More", as an item with an `alert` behind it does by itself.
   * @default false
   */
  moreAlert?: boolean;
};

export type RailLayoutProps = {
  /** One or two characters, or a mark. Hidden on the mobile tab bar. */
  brand?: Html | string;
  /** The navigation links, in order: down the rail, or along the tab bar on a phone. */
  items: RailItem[];
  /** Pinned to the rail's end (settings, avatar). Hidden on mobile. */
  end?: Html;
  /** The header across the top of the frame, above the rail and the content; sticky unless `stickyHeader` is false. Without it and without `subheader` there is no header. */
  header?: Html;
  /**
   * A full-width second row under the header: an announcement or ticker
   * strip, a secondary nav. Content wider than the screen scrolls inside
   * the strip instead of widening the page.
   */
  subheader?: Html;
  /** The page itself, in the `<main>` beside the rail. */
  content: Html;
  /**
   * Under the content, beside the rail (above the tab bar on a phone,
   * which pads it clear of the bar instead of the content).
   */
  footer?: Html;
  /** `boxed` caps the content and the footer at `--layout-max-width` and centres them (see {@link LayoutWidth}). @default "fluid" */
  width?: LayoutWidth;
  /** `inverse` puts the whole header on the inverse surface (see {@link LayoutHeaderGround}). @default "default" */
  headerGround?: LayoutHeaderGround;
  /** Header is sticky by default. */
  stickyHeader?: boolean;
  /** The id of the `<main>`, for skip links and swaps. @default "main-content" */
  contentId?: string;
  /**
   * The phone tab bar: labels under the icons, and a "More" tab for what
   * does not fit. Without it the bar shows every item, icons only. On a
   * phone the bar sits above the home indicator either way
   * (`env(safe-area-inset-bottom)`, which needs `viewport-fit=cover` in the
   * viewport meta) and its height is `--layout-tabbar-height` on
   * `.layout--rail`, for anything else pinned to the bottom (a form's save
   * bar reads it).
   */
  tabBar?: RailTabBar;
  /** Built-in text; see `RailLayoutLabels`. */
  labels?: Partial<RailLayoutLabels>;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/** Icon rail + content; the rail becomes a bottom tab bar on phones. */
export function RailLayout(props: RailLayoutProps): Html {
  const l = resolveLabels(RAIL_LAYOUT_LABELS, props.labels);
  const bar = props.tabBar;
  const showLabels = bar?.showLabels === true;
  const { tabs, sheet, hasMore } = tabBar("layout__rail", {
    items: props.items,
    showLabels,
    max: bar?.max ?? 5,
    more: bar !== undefined && bar.more !== false,
    moreId: bar?.moreId ?? "rail-more",
    moreStart: bar?.moreStart,
    moreEnd: bar?.moreEnd,
    moreActive: bar?.moreActive,
    moreAlert: bar?.moreAlert,
    labels: l,
  });
  const main = html`<main class="layout__content" id="${props.contentId ?? "main-content"}">${props.content}</main>`;
  return html`<div${
    classAttrs(
      "layout layout--rail",
      props.attrs,
      props.width === "boxed" && "layout--boxed",
      showLabels && "layout--rail-labels",
      hasMore && "layout--rail-more",
      props.footer !== undefined && "layout--has-footer",
      props.stickyHeader === false && "layout--static-header",
    )
  }>${
    frameHeader(props.header, props.subheader, props.headerGround)
  }<div class="layout__body"><nav class="layout__rail" aria-label="${l.nav}">${
    props.brand && html`<span class="layout__rail-brand">${props.brand}</span>`
  }${tabs}${props.end && html`<span class="layout__rail-end">${props.end}</span>`}</nav>${sheet}${
    props.footer === undefined
      ? main
      : html`<div class="layout__column">${main}<footer class="layout__footer">${props.footer}</footer></div>`
  }</div></div>`;
}
