/**
 * Layouts are frames: chrome and slots, never content. Each is a plain
 * function of typed `Html` slots; `asRapidLayout()` (templates/layout.ts)
 * turns any of them into the `RapidTemplate` a rAPId app hands to
 * `ui.layout`.
 */
export type { LayoutHeaderGround, LayoutHeaderWidth, LayoutWidth } from "./header.ts";
export type { TabBarItem } from "./tab-bar.ts";
export { StackedLayout, type StackedLayoutProps, type StackedLayoutWidth } from "./stacked/stacked.ts";
export {
  SIDEBAR_LAYOUT_LABELS,
  SidebarLayout,
  type SidebarLayoutLabels,
  type SidebarLayoutProps,
  type SidebarTabBar,
} from "./sidebar/sidebar.ts";
export {
  RAIL_LAYOUT_LABELS,
  type RailItem,
  RailLayout,
  type RailLayoutLabels,
  type RailLayoutProps,
  type RailTabBar,
} from "./rail/rail.ts";
export { SplitLayout, type SplitLayoutProps } from "./split/split.ts";
export { ArticleLayout, type ArticleLayoutProps } from "./article/article.ts";
export { DOCS_LAYOUT_LABELS, DocsLayout, type DocsLayoutLabels, type DocsLayoutProps } from "./docs/docs.ts";
export { AuthLayout, type AuthLayoutProps } from "./auth/auth.ts";
export { FocusLayout, type FocusLayoutProps } from "./focus/focus.ts";
