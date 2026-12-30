import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs } from "../../shared/attrs.ts";
import { resolveLabels } from "../../shared/labels.ts";
import { SidebarToggle } from "../../components/sidebar/sidebar.ts";
import { frameHeader, type LayoutHeaderGround, type LayoutHeaderWidth, type LayoutWidth } from "../header.ts";
import { tabBar, type TabBarItem } from "../tab-bar.ts";

export type { LayoutHeaderGround, LayoutHeaderWidth, LayoutWidth } from "../header.ts";
export type { TabBarItem } from "../tab-bar.ts";

/** The text `SidebarLayout` prints of its own. */
export type SidebarLayoutLabels = {
  /** Accessible name of the button that opens the sidebar drawer. Default "Open navigation". */
  drawerToggle: string;
  /** That button's name while the drawer is open. Default "Close navigation". */
  drawerClose: string;
  /** The phone tab bar's accessible name (`tabBar`). Default "Main". */
  tabBar: string;
  /** The tab bar's "More" tab. Default "More". */
  more: string;
  /** Title of the sheet the "More" tab opens. Default "More". */
  moreTitle: string;
  /** Accessible name of that sheet's × button. Default "Close". */
  moreClose: string;
  /** Accessible name of a tab with a dot, and of "More" while such an item is behind it. Default "{name}, needs attention". */
  alert: string;
};

/** English defaults of `SidebarLayoutLabels`. */
export const SIDEBAR_LAYOUT_LABELS: SidebarLayoutLabels = {
  drawerToggle: "Open navigation",
  drawerClose: "Close navigation",
  tabBar: "Main",
  more: "More",
  moreTitle: "More",
  moreClose: "Close",
  alert: "{name}, needs attention",
};

/** The phone (< 768px) tab bar beside a `SidebarLayout`'s sidebar. */
export type SidebarTabBar = {
  /**
   * The tabs, the most used first. List every page: on a phone the bar and
   * its "More" sheet stand in for the sidebar, whose drawer button is not
   * shown there (unless `menuButton`).
   */
  items: TabBarItem[];
  /** Show each item's `label` under its icon. @default true */
  showLabels?: boolean;
  /**
   * The most tabs the bar holds, the "More" tab included: what does not
   * fit moves into the "More" sheet. @default 5
   */
  max?: number;
  /**
   * Collect the overflow behind a "More" tab that opens a bottom `Sheet`
   * listing it (icon, label and badge). `false` keeps every item on the
   * bar, without the slots below. @default true
   */
  more?: boolean;
  /** Id of the "More" sheet. @default "tab-bar-more" */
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
  /** Keep the header's drawer button on a phone too, for an app whose bar does not hold every page. @default false */
  menuButton?: boolean;
};

export type SidebarLayoutProps = {
  /** Usually a `Navbar`. The drawer toggle is added in front of it. */
  header?: Html;
  /**
   * A full-width second row under the header: an announcement or ticker
   * strip, a secondary nav. Content wider than the screen scrolls inside
   * the strip instead of widening the page.
   */
  subheader?: Html;
  /** A `Sidebar` component whose `id` equals `sidebarId`. */
  sidebar: Html;
  /** The `id` of the `Sidebar` in `sidebar`: the drawer button and the backdrop act on it. */
  sidebarId: string;
  /** The page itself, in the `<main>`. */
  content: Html;
  /** Secondary column beside the content (activity feed, filters). */
  aside?: Html;
  /** Under the sidebar and the content, in a `<footer>`. Without it there is no footer. */
  footer?: Html;
  /** Which side of the content the sidebar sits on (`"end"` is the right, or the left in a right-to-left page). Below 992px the drawer slides in from that side. @default "start" */
  side?: "start" | "end";
  /** `boxed` caps the content and the footer at `--layout-max-width` and centres them (see {@link LayoutWidth}). @default "fluid" */
  width?: LayoutWidth;
  /** `boxed` lines the header's contents up with a boxed content column (see {@link LayoutHeaderWidth}). @default "full" */
  headerWidth?: LayoutHeaderWidth;
  /** `inverse` puts the whole header on the inverse surface (see {@link LayoutHeaderGround}). @default "default" */
  headerGround?: LayoutHeaderGround;
  /** Header is sticky by default. */
  stickyHeader?: boolean;
  /** Set false if the header already contains its own `SidebarToggle`. */
  drawerToggle?: boolean;
  /**
   * A tab bar at the foot of the window below 768px, for an app used on a
   * phone. It replaces the drawer button there; from 768 to 991px the
   * drawer works as without it, and from 992px the sidebar is in the page.
   * The bar sits above the home indicator (`viewport-fit=cover` in the
   * viewport meta) and publishes its height as `--layout-tabbar-height`, so
   * a save bar, a toast or a consent banner stays clear of it. Without a
   * script it shows every item and scrolls sideways.
   */
  tabBar?: SidebarTabBar;
  /** The id of the `<main>`, for skip links and swaps. @default "main-content" */
  contentId?: string;
  /** Built-in text; see `SidebarLayoutLabels`. */
  labels?: Partial<SidebarLayoutLabels>;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/**
 * Header + side navigation + content. The app frame. Below 992px the
 * sidebar is an off-canvas drawer: the root carries
 * `data-layout-drawer="#<sidebarId>"` (the hook drawer behaviour keys off),
 * the backdrop closes it, and the page under an open drawer does not
 * scroll.
 */
export function SidebarLayout(props: SidebarLayoutProps): Html {
  const l = resolveLabels(SIDEBAR_LAYOUT_LABELS, props.labels);
  const toggle = props.drawerToggle === false ? "" : SidebarToggle({
    targetId: props.sidebarId,
    labels: { name: l.drawerToggle, close: l.drawerClose },
    attrs: { class: "layout__drawer-toggle" },
  });

  const bar = props.tabBar;
  const showLabels = bar?.showLabels !== false;
  const phone = bar && tabBar("layout__tabbar", {
    items: bar.items,
    showLabels,
    max: bar.max ?? 5,
    more: bar.more !== false,
    moreId: bar.moreId ?? "tab-bar-more",
    moreStart: bar.moreStart,
    moreEnd: bar.moreEnd,
    moreActive: bar.moreActive,
    moreAlert: bar.moreAlert,
    labels: l,
  });

  return html`
    <div${classAttrs(
      "layout layout--sidebar",
      props.attrs,
      props.side === "end" && "layout--sidebar-end",
      props.width === "boxed" && "layout--boxed",
      props.headerWidth === "boxed" && "layout--header-boxed",
      props.stickyHeader === false && "layout--static-header",
      bar && "layout--tabbar",
      bar && showLabels && "layout--tabbar-labels",
      phone?.hasMore && "layout--tabbar-more",
      bar?.menuButton && "layout--tabbar-menu",
    )}
      data-layout-drawer="#${props.sidebarId}">${frameHeader(
        html`${toggle}${props.header ?? ""}`,
        props.subheader,
        props.headerGround,
      )}${phone &&
        html`<nav class="layout__tabbar" aria-label="${l.tabBar}">${phone.tabs}</nav>${phone.sheet}`}<div class="layout__body">${props
        .sidebar}<div class="layout__backdrop" data-toggle-close="#${props
        .sidebarId}"></div><main class="layout__content" id="${props.contentId ?? "main-content"}">${props
        .content}</main>${props.aside &&
        html`<aside class="layout__aside">${props.aside}</aside>`}</div>${props.footer &&
        html`<footer class="layout__footer">${props.footer}</footer>`}</div>
  `;
}
