import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs } from "../../shared/attrs.ts";
import { frameHeader } from "../header.ts";

export type SplitLayoutProps = {
  header?: Html;
  /**
   * A full-width second row under the header: an announcement or ticker
   * strip, a secondary nav. Content wider than the screen scrolls inside
   * the strip instead of widening the page.
   */
  subheader?: Html;
  /** The master pane (a list). Gets a stable id so it can be swapped. */
  pane: Html;
  paneId?: string;
  /** The detail. */
  content: Html;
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
  attrs?: Attrs;
};

/**
 * Master/detail two-pane frame; one pane at a time on phones. A skip link
 * aimed at `#<contentId>` (the detail) lets a keyboard pass a long list.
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
  }>${frameHeader(props.header, props.subheader)}<div class="layout__body"><section class="layout__pane" id="${
    props.paneId ?? "pane"
  }">${props.pane}</section><main class="layout__content" id="${
    props.contentId ?? "main-content"
  }">${props.content}</main></div>${
    props.footer && html`<footer class="layout__footer">${props.footer}</footer>`
  }</div>`;
}
