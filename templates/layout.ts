import {
  type Html,
  html,
  type RapidLayoutData,
  type RapidTemplate,
  type RapidView,
  template,
} from "@tundralibs/rapid/ui";
import { Breadcrumb, type BreadcrumbItem } from "../components/breadcrumb/breadcrumb.ts";
import { Navbar, type NavbarLabels, type NavbarLink } from "../components/navbar/navbar.ts";
import { Sidebar, type SidebarLabels } from "../components/sidebar/sidebar.ts";
import type { MenuItem } from "../components/menu/menu.ts";
import { SidebarLayout, type SidebarLayoutLabels } from "../layouts/sidebar/sidebar.ts";
import { StackedLayout } from "../layouts/stacked/stacked.ts";

/**
 * What a route hands its frame through rAPId's `layoutData` (rAPId ≥ 0.9),
 * as this library reads it. `crumbs` is the one key the library itself
 * draws (`PageCrumbs`, `createLayoutTemplate`); anything else — a phone
 * bar's way back, a section's badge — is the app's own convention.
 */
export type LayoutPage = {
  /** The trail to this page, last item current: drawn by `PageCrumbs`. */
  crumbs?: BreadcrumbItem[];
  [key: string]: unknown;
};

/** What a frame receives: the page's markup, its title, and the route's `layoutData`. */
export type LayoutData<P = LayoutPage> = {
  /** The page's rendered markup, for the frame's content slot. */
  body: Html;
  /** The route's page title. */
  title?: string;
  /** The route's `layoutData`; its `crumbs` are what `PageCrumbs` draws. */
  page?: P;
};

/**
 * Turn any layout into the `RapidTemplate<RapidLayoutData>` that
 * `Application.initialize({ ui: { layout } })` (or a route's or module's
 * `layout`) expects. The frame's configuration is fixed at initialize
 * time, so it is a closure; per page it gets the body, the route's `title`
 * and the route's `layoutData` as `data.page`, then rAPId's `view`, for
 * what belongs to the request (`view.csrfToken` for a menu item that
 * posts, `view.path`):
 *
 *   ui: { layout: asRapidLayout((body, data) => SidebarLayout({ header, sidebar, sidebarId,
 *     content: html`${PageCrumbs(data.page)}${body}` })) }
 *
 * and on a route: `template: { render: LinkView, layoutData: (d) => ({ crumbs: [...] }) }`.
 * rAPId types `page` as an open record, so `P` is the app's own contract,
 * not checked against the route.
 */
export function asRapidLayout<P = LayoutPage>(
  frame: (body: Html, data: LayoutData<P>, view: RapidView) => Html,
): RapidTemplate<RapidLayoutData> {
  return template<RapidLayoutData>((data, view) => frame(data.body, data as LayoutData<P>, view), "layout");
}

/**
 * The page's breadcrumb from its `layoutData.crumbs` — nothing when the
 * route sets none. Folds the middle crumbs on a narrow content column
 * (`Breadcrumb({ collapse })`). Place it at the top of the content slot.
 */
export function PageCrumbs(page?: LayoutPage): Html {
  const items = page?.crumbs;
  return items?.length ? html`<div class="layout__crumbs">${Breadcrumb({ items, collapse: true })}</div>` : html``;
}

/**
 * The text the frame of `createLayoutTemplate` prints of its own: its
 * `Sidebar`'s (`nav`, `close`, `collapse`, `collapseText`) and its
 * `SidebarLayout`'s (`drawerToggle`, `drawerClose`).
 */
export type LayoutLabels = SidebarLabels & SidebarLayoutLabels;

export type LayoutConfig = {
  /** The brand at the start of the `Navbar`. */
  brand?: string | Html;
  /** The `Navbar`'s links. */
  navLinks?: NavbarLink[];
  /** Controls in the `Navbar`'s actions slot, after the links. */
  navActions?: Html;
  /** The sidebar's links. One that posts (`post`) carries the request's CSRF token. */
  sidebarItems?: MenuItem[];
  /** The form field rAPId's `csrf()` middleware reads. @default "_csrf" */
  csrfField?: string;
  /** Built-in text of the frame's `Navbar`; see `NavbarLabels`. */
  navbarLabels?: Partial<NavbarLabels>;
  /** Built-in text of the frame; see `LayoutLabels`. */
  labels?: Partial<LayoutLabels>;
};

/**
 * Convenience: a Navbar (+ optional Sidebar) frame from plain config —
 * StackedLayout without `sidebarItems`, SidebarLayout with them. A route's
 * `layoutData: { crumbs }` is drawn at the top of the content.
 */
export function createLayoutTemplate(config: LayoutConfig = {}): RapidTemplate<RapidLayoutData> {
  const sidebarId = "main-sidebar";
  const navbar = Navbar({
    id: "main-navbar",
    brand: config.brand,
    links: config.navLinks,
    actions: config.navActions,
    labels: config.navbarLabels,
  });

  if (!config.sidebarItems) {
    return asRapidLayout((body, data) =>
      StackedLayout({ header: navbar, content: html`${PageCrumbs(data.page)}${body}` })
    );
  }

  const items = config.sidebarItems;
  return asRapidLayout((body, data, view) =>
    SidebarLayout({
      header: navbar,
      sidebar: Sidebar({
        id: sidebarId,
        items,
        collapsible: true,
        csrfToken: view.csrfToken,
        csrfField: config.csrfField,
        labels: config.labels,
      }),
      sidebarId,
      labels: config.labels,
      content: html`${PageCrumbs(data.page)}${body}`,
    })
  );
}
