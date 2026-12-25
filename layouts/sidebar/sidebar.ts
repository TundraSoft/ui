import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs } from "../../shared/attrs.ts";
import { resolveLabels } from "../../shared/labels.ts";
import { SidebarToggle } from "../../components/sidebar/sidebar.ts";
import { frameHeader, type LayoutHeaderWidth, type LayoutWidth } from "../header.ts";

export type { LayoutHeaderWidth, LayoutWidth } from "../header.ts";

/** The text `SidebarLayout` prints of its own. */
export type SidebarLayoutLabels = {
  /** Accessible name of the button that opens the sidebar drawer. Default "Open navigation". */
  drawerToggle: string;
  /** That button's name while the drawer is open. Default "Close navigation". */
  drawerClose: string;
};

/** English defaults of `SidebarLayoutLabels`. */
export const SIDEBAR_LAYOUT_LABELS: SidebarLayoutLabels = {
  drawerToggle: "Open navigation",
  drawerClose: "Close navigation",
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
  sidebarId: string;
  content: Html;
  /** Secondary column beside the content (activity feed, filters). */
  aside?: Html;
  footer?: Html;
  side?: "start" | "end";
  /** @default "fluid" */
  width?: LayoutWidth;
  /** @default "full" */
  headerWidth?: LayoutHeaderWidth;
  /** Header is sticky by default. */
  stickyHeader?: boolean;
  /** Set false if the header already contains its own `SidebarToggle`. */
  drawerToggle?: boolean;
  contentId?: string;
  /** Built-in text; see `SidebarLayoutLabels`. */
  labels?: Partial<SidebarLayoutLabels>;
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

  return html`
    <div${classAttrs(
      "layout layout--sidebar",
      props.attrs,
      props.side === "end" && "layout--sidebar-end",
      props.width === "boxed" && "layout--boxed",
      props.headerWidth === "boxed" && "layout--header-boxed",
      props.stickyHeader === false && "layout--static-header",
    )}
      data-layout-drawer="#${props.sidebarId}">${frameHeader(
        html`${toggle}${props.header ?? ""}`,
        props.subheader,
      )}<div class="layout__body">${props.sidebar}<div class="layout__backdrop" data-toggle-close="#${props
        .sidebarId}"></div><main class="layout__content" id="${props.contentId ?? "main-content"}">${props
        .content}</main>${props.aside &&
        html`<aside class="layout__aside">${props.aside}</aside>`}</div>${props.footer &&
        html`<footer class="layout__footer">${props.footer}</footer>`}</div>
  `;
}
