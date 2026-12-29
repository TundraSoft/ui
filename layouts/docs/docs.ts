import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs } from "../../shared/attrs.ts";
import { Icon, iconOf } from "../../shared/icons.ts";
import { resolveLabels } from "../../shared/labels.ts";
import type { IconSlot } from "../../shared/vocabulary.ts";
import { SidebarToggle } from "../../components/sidebar/sidebar.ts";
import { frameHeader, type LayoutHeaderGround } from "../header.ts";

export type { LayoutHeaderGround } from "../header.ts";

/** The text `DocsLayout` prints of its own. */
export type DocsLayoutLabels = {
  /**
   * The table of contents: its nav's accessible name, its heading, and the
   * button that unfolds it where it is a disclosure. Default "On this page".
   */
  toc: string;
  /** Accessible name of the button that opens the nav drawer. Default "Open navigation". */
  drawerToggle: string;
  /** That button's name while the drawer is open. Default "Close navigation". */
  drawerClose: string;
};

/** English defaults of `DocsLayoutLabels`. */
export const DOCS_LAYOUT_LABELS: DocsLayoutLabels = {
  toc: "On this page",
  drawerToggle: "Open navigation",
  drawerClose: "Close navigation",
};

export type DocsLayoutProps = {
  /** The header across the top of the frame, usually a `Navbar`; the drawer button is added in front of it. */
  header?: Html;
  /**
   * A full-width second row under the header: an announcement or ticker
   * strip, a secondary nav. Content wider than the screen scrolls inside
   * the strip instead of widening the page.
   */
  subheader?: Html;
  /** A `Sidebar` component whose `id` equals `navId`. */
  nav: Html;
  /** The `id` of the `Sidebar` in `nav`: the drawer button and the backdrop act on it. */
  navId: string;
  /** The page itself, inside an `<article>` in the `<main>`. */
  content: Html;
  /** "On this page" links. */
  toc?: Html;
  /** Under the frame's body, in a `<footer>`. Without it there is no footer. */
  footer?: Html;
  /** `false` lets the header scroll away with the page. @default true */
  stickyHeader?: boolean;
  /** `inverse` puts the whole header on the inverse surface (see {@link LayoutHeaderGround}). @default "default" */
  headerGround?: LayoutHeaderGround;
  /** The id of the `<main>`, for skip links and swaps; the contents panel is `<contentId>-toc`. @default "main-content" */
  contentId?: string;
  /**
   * The drawer button's glyph, in place of the three-line `menu` icon —
   * so it does not read as a second copy of a Navbar's phone-menu button
   * beside it (`"columns"`, say; a kit icon name or markup). It still turns into an
   * `x` while the drawer is open. Or give the header's Navbar
   * `toggle: false` and let the drawer be the phone's navigation.
   * @default the `menu` icon
   */
  drawerIcon?: IconSlot;
  /** Built-in text; see `DocsLayoutLabels`. */
  labels?: Partial<DocsLayoutLabels>;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/**
 * Nav · content · table of contents. Below 992px the nav is an off-canvas
 * drawer: the root carries `data-layout-drawer="#<navId>"` (the hook drawer
 * behaviour keys off) and the page under an open drawer does not scroll.
 */
export function DocsLayout(props: DocsLayoutProps): Html {
  const l = resolveLabels(DOCS_LAYOUT_LABELS, props.labels);
  const tocId = `${props.contentId ?? "main-content"}-toc`;
  return html`
    <div${classAttrs("layout layout--docs", props.attrs, props.stickyHeader === false && "layout--static-header")}
      data-layout-drawer="#${props.navId}">${frameHeader(
        html`${
          SidebarToggle({
            targetId: props.navId,
            labels: { name: l.drawerToggle, close: l.drawerClose },
            label: props.drawerIcon &&
              html`<span class="navbar__toggle-icon" aria-hidden="true">${iconOf(props.drawerIcon, 20)}${
                Icon("x", { size: 20 })
              }</span>`,
            attrs: { class: "layout__drawer-toggle" },
          })
        }${props.header ?? ""}`,
        props.subheader,
        props.headerGround,
      )}<div class="layout__body">${props.nav}<div class="layout__backdrop" data-toggle-close="#${props
        .navId}"></div><main class="layout__content" id="${props.contentId ??
        "main-content"}"><article class="layout__article">${props.content}</article>${props.toc &&
        html`
          <nav class="layout__toc"
            aria-label="${l
              .toc}"><button type="button" class="layout__toc-toggle js-only" data-toggle="#${tocId}" data-toggle-class aria-expanded="false" aria-controls="${tocId}">${l
              .toc}</button><p class="layout__toc-title">${l
              .toc}</p><div class="layout__toc-body" id="${tocId}" data-scrollspy>${props
              .toc}</div></nav>
        `}</main></div>${props.footer && html`<footer class="layout__footer">${props.footer}</footer>`}</div>
  `;
}
