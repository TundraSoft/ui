import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs } from "../../shared/attrs.ts";
import { frameHeader, type LayoutHeaderGround } from "../header.ts";

export type { LayoutHeaderGround } from "../header.ts";

export type SplitLayoutProps = {
  /** The header across the top of the frame; sticky unless `stickyHeader` is false. Without it and without `subheader` there is no header. */
  header?: Html;
  /**
   * A full-width second row under the header: an announcement or ticker
   * strip, a secondary nav. Content wider than the screen scrolls inside
   * the strip instead of widening the page.
   */
  subheader?: Html;
  /** The master pane (a list). Gets a stable id so it can be swapped. */
  pane: Html;
  /** The id of the master pane, for swapping the list. @default "pane" */
  paneId?: string;
  /** The detail. */
  content: Html;
  /** The id of the detail pane, for skip links and swaps. @default "main-content" */
  contentId?: string;
  /**
   * Which pane a phone shows — a route decision (e.g. `/inbox` → list,
   * `/inbox/42` → detail). The detail should carry its own back link.
   */
  mobileView?: "pane" | "detail";
  /** Under both panes, the full width: a status line, legal links. The page scrolls to it past the panes. */
  footer?: Html;
  /** Header is sticky by default. */
  stickyHeader?: boolean;
  /** `inverse` puts the whole header on the inverse surface (see {@link LayoutHeaderGround}). @default "default" */
  headerGround?: LayoutHeaderGround;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/**
 * Master/detail two-pane frame; one pane at a time on phones. Both panes
 * sit in the page's `<main>`, so whichever a phone shows is in it. A skip
 * link aimed at `#<contentId>` (the detail) lets a keyboard pass a long
 * list; where only the list shows, the script takes it there instead.
 */
export function SplitLayout(props: SplitLayoutProps): Html {
  return html`<div${
    classAttrs(
      "layout layout--split",
      props.attrs,
      props.mobileView === "detail" && "layout--show-detail",
      props.stickyHeader === false && "layout--static-header",
      !props.header && !props.subheader && "layout--no-header",
    )
  }>${
    frameHeader(props.header, props.subheader, props.headerGround)
  }<main class="layout__body"><section class="layout__pane" id="${
    props.paneId ?? "pane"
  }">${props.pane}</section><div class="layout__content" id="${
    props.contentId ?? "main-content"
  }">${props.content}</div></main>${
    props.footer && html`<footer class="layout__footer">${props.footer}</footer>`
  }</div>`;
}
