import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, renderAttrs } from "../../shared/attrs.ts";
import { Icon, iconOf } from "../../shared/icons.ts";
import { resolveLabels } from "../../shared/labels.ts";
import type { IconSlot } from "../../shared/vocabulary.ts";
import { Sheet } from "../../components/sheet/sheet.ts";
import { frameHeader, type LayoutWidth } from "../header.ts";

export type { LayoutHeaderWidth, LayoutWidth } from "../header.ts";

/** The text `RailLayout` prints of its own. */
export type RailLayoutLabels = {
  /** The rail nav's accessible name. Default "Main". */
  nav: string;
  /** The phone tab bar's "More" tab (`tabBar.more`). Default "More". */
  more: string;
  /** Title of the sheet the "More" tab opens. Default "More". */
  moreTitle: string;
  /** Accessible name of that sheet's × button. Default "Close". */
  moreClose: string;
};

/** English defaults of `RailLayoutLabels`. */
export const RAIL_LAYOUT_LABELS: RailLayoutLabels = {
  nav: "Main",
  more: "More",
  moreTitle: "More",
  moreClose: "Close",
};

export type RailItem = {
  /** The URL the link goes to. */
  href: string;
  /** The link's accessible name and tooltip. Defaults to `label`; the rail shows only the icon, so give one of the two. */
  ariaLabel?: string;
  /**
   * The words under the icon on the phone tab bar when `tabBar.showLabels` is on
   * (the desktop rail stays icon-only), and in the "More" sheet. Also the
   * link's name when there is no `ariaLabel`.
   */
  label?: string;
  /** A kit icon by name, or markup. */
  icon: IconSlot;
  /** Marks the current page (`aria-current="page"`); when the item is behind "More", that tab is marked too. */
  active?: boolean;
};

/** The phone (< 768px) tab bar. */
export type RailTabBar = {
  /** Show each item's `label` under its icon. @default false */
  showLabels?: boolean;
  /**
   * The most tabs the bar holds, the "More" tab included: with more items
   * than this, the first `max - 1` stay on the bar and the rest move into
   * the "More" sheet. @default 5
   */
  max?: number;
  /**
   * Collect the overflow behind a "More" tab that opens a bottom `Sheet`
   * listing it (icon and label). `false` keeps every item on the bar, which
   * then scrolls sideways. @default true
   */
  more?: boolean;
  /** Id of the "More" sheet. @default "rail-more" */
  moreId?: string;
};

export type RailLayoutProps = {
  /** One or two characters, or a mark. Hidden on the mobile tab bar. */
  brand?: Html | string;
  /** The navigation links, in order: down the rail, or along the tab bar on a phone. */
  items: RailItem[];
  /** Pinned to the rail's end (settings, avatar). Hidden on mobile. */
  end?: Html;
  /** The header across the top of the frame, above the rail and the content; sticky unless `stickyHeader` is false. Without it and without `subheader` there is no header. */
  header?: Html;
  /**
   * A full-width second row under the header: an announcement or ticker
   * strip, a secondary nav. Content wider than the screen scrolls inside
   * the strip instead of widening the page.
   */
  subheader?: Html;
  /** The page itself, in the `<main>` beside the rail. */
  content: Html;
  /**
   * Under the content, beside the rail (above the tab bar on a phone,
   * which pads it clear of the bar instead of the content).
   */
  footer?: Html;
  /** `boxed` caps the content and the footer at `--layout-max-width` and centres them (see {@link LayoutWidth}). @default "fluid" */
  width?: LayoutWidth;
  /** Header is sticky by default. */
  stickyHeader?: boolean;
  /** The id of the `<main>`, for skip links and swaps. @default "main-content" */
  contentId?: string;
  /**
   * The phone tab bar: labels under the icons, and a "More" tab for what
   * does not fit. Without it the bar shows every item, icons only. On a
   * phone the bar sits above the home indicator either way
   * (`env(safe-area-inset-bottom)`, which needs `viewport-fit=cover` in the
   * viewport meta) and its height is `--layout-tabbar-height` on
   * `.layout--rail`, for anything else pinned to the bottom (a form's save
   * bar reads it).
   */
  tabBar?: RailTabBar;
  /** Built-in text; see `RailLayoutLabels`. */
  labels?: Partial<RailLayoutLabels>;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

const itemName = (item: RailItem): string => item.ariaLabel ?? item.label ?? "";
const itemText = (item: RailItem): string => item.label ?? item.ariaLabel ?? "";

/** Icon rail + content; the rail becomes a bottom tab bar on phones. */
export function RailLayout(props: RailLayoutProps): Html {
  const l = resolveLabels(RAIL_LAYOUT_LABELS, props.labels);
  const bar = props.tabBar;
  const showLabels = bar?.showLabels === true;
  const max = Math.max(2, bar?.max ?? 5);
  const overflow = bar && bar.more !== false && props.items.length > max ? props.items.slice(max - 1) : [];
  const moreId = bar?.moreId ?? "rail-more";
  const moreCurrent = overflow.some((item) => item.active);

  const link = (item: RailItem, extra: boolean) =>
    html`
      <a ${classAttrs("layout__rail-link", undefined, extra && "layout__rail-link--overflow")} href="${item
        .href}" ${renderAttrs(
          {
            "aria-label": itemName(item),
            title: itemName(item),
            "aria-current": item.active ? "page" : undefined,
          },
        )}>${iconOf(item.icon, 20)}${showLabels && html`<span class="layout__rail-label">${itemText(item)}</span>`}</a>
    `;

  const more = overflow.length
    ? html`
      <button type="button" ${classAttrs(
        "layout__rail-link layout__rail-more",
        undefined,
        moreCurrent && "is-current",
      )} data-sheet-open="#${moreId}" aria-haspopup="dialog"
        ${renderAttrs({
          "aria-label": showLabels ? undefined : l.more,
          title: l.more,
        })}>${Icon("more", { size: 20 })}${showLabels &&
          html`<span class="layout__rail-label">${l.more}</span>`}</button>
    `
    : "";

  const sheet = overflow.length
    ? Sheet({
      id: moreId,
      title: l.moreTitle,
      side: "bottom",
      size: "sm",
      labels: { close: l.moreClose },
      attrs: { class: "layout__rail-sheet" },
      body: html`<ul class="layout__rail-more-list">${
        overflow.map((item) =>
          html`<li><a class="layout__rail-more-link" href="${item.href}" ${
            renderAttrs({
              "aria-current": item.active ? "page" : undefined,
            })
          }>${iconOf(item.icon, 20)}<span>${itemText(item)}</span></a></li>`
        )
      }</ul>`,
    })
    : "";

  const overflowFrom = props.items.length - overflow.length;
  const main = html`<main class="layout__content" id="${props.contentId ?? "main-content"}">${props.content}</main>`;
  return html`<div${
    classAttrs(
      "layout layout--rail",
      props.attrs,
      props.width === "boxed" && "layout--boxed",
      showLabels && "layout--rail-labels",
      overflow.length > 0 && "layout--rail-more",
      props.footer !== undefined && "layout--has-footer",
      props.stickyHeader === false && "layout--static-header",
    )
  }>${
    frameHeader(props.header, props.subheader)
  }<div class="layout__body"><nav class="layout__rail" aria-label="${l.nav}">${
    props.brand && html`<span class="layout__rail-brand">${props.brand}</span>`
  }${props.items.map((item, i) => link(item, i >= overflowFrom))}${more}${
    props.end && html`<span class="layout__rail-end">${props.end}</span>`
  }</nav>${sheet}${
    props.footer === undefined
      ? main
      : html`<div class="layout__column">${main}<footer class="layout__footer">${props.footer}</footer></div>`
  }</div></div>`;
}
