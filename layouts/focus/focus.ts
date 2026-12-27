import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs } from "../../shared/attrs.ts";

export type FocusLayoutProps = {
  /** Minimal: a logo and an exit link, typically. */
  header?: Html;
  /** The page itself, in the one centred column. */
  content: Html;
  /** Under the column, in a `<footer>`. Without it there is no footer. */
  footer?: Html;
  /** `wide` widens the column from `--layout-focus-width` to `--layout-measure`. @default "narrow" */
  width?: "narrow" | "wide";
  /** The id of the `<main>`, for skip links and swaps. @default "main-content" */
  contentId?: string;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/** One centred column, no distractions. */
export function FocusLayout(props: FocusLayoutProps): Html {
  return html`<div${
    classAttrs(
      "layout layout--focus layout--static-header",
      props.attrs,
      props.width === "wide" && "layout--focus-wide",
    )
  }>${props.header && html`<header class="layout__header">${props.header}</header>`}<main class="layout__content" id="${
    props.contentId ?? "main-content"
  }">${props.content}</main>${props.footer && html`<footer class="layout__footer">${props.footer}</footer>`}</div>`;
}
