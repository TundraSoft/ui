/**
 * The phone tab bar two layouts share: `RailLayout`, whose rail becomes one
 * below 768px, and `SidebarLayout({ tabBar })`, which draws one beside its
 * sidebar. Internal to the layouts; each documents its own `tabBar`. The
 * styles are layouts/tab-bar.css.
 */
import { type Html, html } from "@tundralibs/rapid/ui";
import { badgeOf, type BadgeTone, Count } from "../components/badge/badge.ts";
import { Sheet } from "../components/sheet/sheet.ts";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../shared/attrs.ts";
import { Icon, iconOf } from "../shared/icons.ts";
import { fillLabel } from "../shared/labels.ts";
import type { IconSlot } from "../shared/vocabulary.ts";

/** One tab: a link, or a button when it has no `href`. */
export type TabBarItem = {
  /** The URL the link goes to. Without it the item is a `<button>` that does what its `attrs` say. */
  href?: string;
  /** The accessible name and tooltip. Defaults to `label`; where only the icon shows, give one of the two. */
  ariaLabel?: string;
  /**
   * The words under the icon on the phone tab bar when `showLabels` is on
   * (a desktop rail stays icon-only), and in the "More" sheet. Also the
   * item's name when there is no `ariaLabel`.
   */
  label?: string;
  /** A kit icon by name, or markup. */
  icon: IconSlot;
  /** Marks the current page (`aria-current="page"`); when the item is behind "More", that tab is marked too. */
  active?: boolean;
  /**
   * A count at the icon's corner, or at the end of the item's row in the
   * "More" sheet. A number above 99 is drawn as "99+"; the item's name says
   * the exact one ("Alerts, 120").
   */
  badge?: string | number;
  /** The badge's colour; `danger` is the solid fill of the `NotificationBell`. @default "neutral" */
  badgeTone?: BadgeTone;
  /**
   * Asks for attention: a dot at the icon's corner when there is no `badge`,
   * and a dot on "More" while the item is behind it.
   * @default true when `badgeTone` is "danger" and there is a `badge`
   */
  alert?: boolean;
  /**
   * Extra attributes on the link or button; a `class` merges. For an item
   * that acts on the page instead of leaving it:
   * `{ "data-command-open": "#palette" }`. In the "More" sheet such a button
   * closes the sheet first.
   */
  attrs?: Attrs;
};

/** The words the bar prints, resolved by the layout. */
type TabBarWords = { more: string; moreTitle: string; moreClose: string; alert: string };

type TabBarConfig = {
  items: readonly TabBarItem[];
  showLabels: boolean;
  max: number;
  more: boolean;
  moreId: string;
  moreStart?: Html;
  moreEnd?: Html;
  moreActive?: boolean;
  moreAlert?: boolean;
  labels: TabBarWords;
};

const itemName = (item: TabBarItem): string => item.ariaLabel ?? item.label ?? "";
const itemText = (item: TabBarItem): string => item.label ?? item.ariaLabel ?? "";
const badged = (item: TabBarItem): boolean => item.badge !== undefined && item.badge !== "";
const alerts = (item: TabBarItem): boolean => item.alert ?? (badged(item) && item.badgeTone === "danger");

/** The icon, with what sits at its corner. An item with neither badge nor alert is the bare icon. */
function marked(icon: Html, mark: Html | false): Html {
  return mark ? html`<span class="layout__tabbar-icon">${icon}${mark}</span>` : icon;
}

const dot = html`<span class="layout__tabbar-alert" aria-hidden="true"></span>`;

/**
 * The tabs, the "More" tab and its sheet. `block` names the classes
 * (`layout__rail-link` or `layout__tabbar-link`).
 */
export function tabBar(block: "layout__rail" | "layout__tabbar", config: TabBarConfig): {
  tabs: Html;
  sheet: Html | "";
  hasMore: boolean;
} {
  const { items, showLabels, labels: l, moreId, moreStart, moreEnd } = config;
  const own = block === "layout__tabbar";
  const max = Math.max(2, config.max);
  const slots = moreStart !== undefined || moreEnd !== undefined;
  const hasMore = config.more && (slots || items.length > max);
  const kept = hasMore ? Math.min(items.length, max - 1) : items.length;
  const overflow = items.slice(kept);
  const current = config.moreActive === true || overflow.some((item) => item.active);
  const attention = config.moreAlert === true || overflow.some(alerts);

  const tab = (item: TabBarItem, extra: boolean) => {
    const { class: added, ...attrs } = item.attrs ?? {};
    const big = typeof item.badge === "number" && item.badge > 99;
    const mark = badged(item)
      ? Count({
        value: big ? "99+" : String(item.badge),
        tone: item.badgeTone,
        alert: item.badgeTone === "danger",
        attrs: { class: "layout__tabbar-badge", "aria-hidden": "true" },
      })
      : item.alert === true && dot;
    const name = itemName(item);
    const cls = classAttrs(`${block}-link`, { class: added }, extra && `${block}-link--overflow`);
    const rest = renderAttrs(mergeAttrs(attrs, {
      "aria-label": badged(item) ? `${name}, ${item.badge}` : mark ? fillLabel(l.alert, { name }) : name,
      title: name,
      "aria-current": item.active ? "page" : undefined,
    }));
    const inner = html`${marked(iconOf(item.icon, 20), mark)}${
      showLabels && html`<span class="${block}-label">${itemText(item)}</span>`
    }`;
    return item.href === undefined ? html`<button type="button" ${cls} ${rest}>${inner}</button>` : html`
      <a ${cls} href="${item.href}" ${rest}>${inner}</a>
    `;
  };

  const more = hasMore
    ? html`
      <button type="button" ${classAttrs(
        `${block}-link ${block}-more`,
        undefined,
        current && "is-current",
      )} data-sheet-open="#${moreId}" aria-haspopup="dialog"
        ${renderAttrs({
          "aria-label": attention ? fillLabel(l.alert, { name: l.more }) : showLabels ? undefined : l.more,
          title: l.more,
          "aria-current": own && current ? "true" : undefined,
        })}>${marked(Icon("more", { size: 20 }), attention && dot)}${showLabels &&
          html`<span class="${block}-label">${l.more}</span>`}</button>
    `
    : "";

  const row = (item: TabBarItem) => {
    // The hidden tab keeps an `id`: the same one twice would be a duplicate.
    const { class: added, id: _id, ...attrs } = item.attrs ?? {};
    const cls = `${block}-more-link`;
    const flag = item.alert === true && !badged(item);
    const badge = badged(item) && html`<span class="layout__tabbar-end">${badgeOf(item.badge, item.badgeTone)}</span>`;
    const inner = html`${marked(iconOf(item.icon, 20), flag && dot)}<span>${itemText(item)}</span>${badge}`;
    const rest = renderAttrs(mergeAttrs(attrs, {
      // A press that stays on the page (a swap, a hash) must not leave the sheet open over it.
      "data-sheet-close": item.href !== undefined && (own || item.attrs) ? "" : undefined,
      "data-sheet-pick": item.href === undefined ? "" : undefined,
      "aria-label": flag ? fillLabel(l.alert, { name: itemText(item) }) : undefined,
      "aria-current": item.active ? "page" : undefined,
    }));
    const head = classAttrs(cls, { class: added });
    return html`<li>${
      item.href === undefined
        ? html`
          <button type="button" ${head}${rest}>${inner}</button>
        `
        : html`<a${head} href="${item.href}" ${rest}>${inner}</a>`
    }</li>`;
  };

  const list = overflow.length ? html`<ul class="${block}-more-list">${overflow.map(row)}</ul>` : "";
  const sheet = hasMore
    ? Sheet({
      id: moreId,
      title: l.moreTitle,
      side: "bottom",
      size: slots ? "md" : "sm",
      labels: { close: l.moreClose },
      attrs: { class: `${block}-sheet` },
      body: slots ? html`<div class="layout__tabbar-slots">${moreStart ?? ""}${list}${moreEnd ?? ""}</div>` : list,
    })
    : "";

  return { tabs: html`${items.map((item, i) => tab(item, i >= kept))}${more}`, sheet, hasMore };
}
