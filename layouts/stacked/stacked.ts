import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs } from "../../shared/attrs.ts";
import { frameHeader, type LayoutHeaderGround, type LayoutHeaderWidth } from "../header.ts";

export type { LayoutHeaderGround, LayoutHeaderWidth, LayoutWidth } from "../header.ts";

/** `StackedLayout`'s content width: `LayoutWidth` plus `bleed` (full-width bands). */
export type StackedLayoutWidth = "fluid" | "boxed" | "bleed";

export type StackedLayoutProps = {
  /** Usually a `Navbar`. */
  header?: Html;
  /**
   * A full-width second row under the header: an announcement or ticker
   * strip, a secondary nav. Content wider than the screen scrolls inside
   * the strip instead of widening the page.
   */
  subheader?: Html;
  /** The page itself, in the `<main>`. */
  content: Html;
  /** Under the content, in a `<footer>`. Without it there is no footer. */
  footer?: Html;
  /**
   * `fluid` (default) fills the frame, its content column padded by the
   * gutter (and, from 1400px, capped at `--layout-max-width`); `boxed` caps
   * and centres the column; `bleed` drops the column's padding and gap so
   * each section spans the viewport and sets its own inner width — a
   * marketing page of full-width bands. The footer loses its padding and
   * top rule the same way, so a footer band spans the viewport too.
   */
  width?: StackedLayoutWidth;
  /** `boxed` lines the header's contents up with a boxed content column (see {@link LayoutHeaderWidth}). @default "full" */
  headerWidth?: LayoutHeaderWidth;
  /** `inverse` puts the whole header on the inverse surface (see {@link LayoutHeaderGround}). @default "default" */
  headerGround?: LayoutHeaderGround;
  /** Header is sticky by default. */
  stickyHeader?: boolean;
  /** Stable id for the swap/push region (§4). Default `main-content`. */
  contentId?: string;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/** Header → content → footer. The simplest frame. */
export function StackedLayout(props: StackedLayoutProps): Html {
  return html`<div${
    classAttrs(
      "layout layout--stacked",
      props.attrs,
      props.width === "boxed" && "layout--boxed",
      props.width === "bleed" && "layout--bleed",
      props.headerWidth === "boxed" && "layout--header-boxed",
      props.stickyHeader === false && "layout--static-header",
    )
  }>${frameHeader(props.header, props.subheader, props.headerGround)}<main class="layout__content" id="${
    props.contentId ?? "main-content"
  }">${props.content}</main>${props.footer && html`<footer class="layout__footer">${props.footer}</footer>`}</div>`;
}
