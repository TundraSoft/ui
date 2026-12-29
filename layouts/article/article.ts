import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs } from "../../shared/attrs.ts";
import { frameHeader, type LayoutHeaderGround } from "../header.ts";

export type { LayoutHeaderGround } from "../header.ts";

export type ArticleLayoutProps = {
  /** The header across the top of the frame; sticky unless `stickyHeader` is false. Without it and without `subheader` there is no header. */
  header?: Html;
  /**
   * A full-width second row under the header: an announcement or ticker
   * strip, a secondary nav. Content wider than the screen scrolls inside
   * the strip instead of widening the page.
   */
  subheader?: Html;
  /** The page itself, inside an `<article>` in the reading column. */
  content: Html;
  /** Table of contents, related posts, author card… */
  aside?: Html;
  /** Which side of the column the aside sits on from 992px (`"end"` is the right, or the left in a right-to-left page); below that it is under the content. @default "end" */
  asideSide?: "start" | "end";
  /** Under the content, in the frame's `<footer>`. Without it there is no footer. */
  footer?: Html;
  /** `reading` (default) caps at --layout-measure; `wide` at --layout-max-width. */
  measure?: "reading" | "wide";
  /** `false` lets the header scroll away with the page. @default true */
  stickyHeader?: boolean;
  /** `inverse` puts the whole header on the inverse surface (see {@link LayoutHeaderGround}). @default "default" */
  headerGround?: LayoutHeaderGround;
  /** The id of the `<main>` content region, for skip links and swaps. @default "main-content" */
  contentId?: string;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/** A reading column with an optional aside. */
export function ArticleLayout(props: ArticleLayoutProps): Html {
  return html`<div${
    classAttrs(
      "layout layout--article",
      props.attrs,
      props.measure === "wide" && "layout--article-wide",
      props.aside && "layout--has-aside",
      props.asideSide === "start" && "layout--aside-start",
      props.stickyHeader === false && "layout--static-header",
    )
  }>${frameHeader(props.header, props.subheader, props.headerGround)}<main class="layout__content" id="${
    props.contentId ?? "main-content"
  }"><article class="layout__article">${props.content}</article>${
    props.aside && html`<aside class="layout__aside">${props.aside}</aside>`
  }</main>${props.footer && html`<footer class="layout__footer">${props.footer}</footer>`}</div>`;
}
