import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon } from "../../shared/icons.ts";
import { fillLabel, resolveLabels } from "../../shared/labels.ts";
import { Select, type SelectProps } from "../select/select.ts";

/** The text `Pagination` prints of its own. */
export type PaginationLabels = {
  /** The nav's accessible name when `ariaLabel` is not given. Default "Pagination". */
  name: string;
  /** Accessible name of a page link; `{n}` is the page. Default "Page {n}". */
  page: string;
  /** The line a phone shows in place of the page numbers; `{page}` and `{total}` are filled. Default "Page {page} of {total}". */
  status: string;
  /** Accessible name of the ‹ link. Default "Previous page". */
  previous: string;
  /** Accessible name of the › link. Default "Next page". */
  next: string;
  /** The range shown with `total`: `{from}`, `{to}` and `{total}` are filled, grouped. Default "{from}–{to} of {total}". */
  range: string;
  /** The range when the page is empty (`total` 0). Default "Nothing to show.". */
  rangeEmpty: string;
  /** The label of the rows-per-page Select (`pageSize`). Default "Rows per page". */
  pageSize: string;
  /** The page-size form's submit button, shown only without the script. Default "Apply". */
  apply: string;
};

/** English defaults of `PaginationLabels`. */
export const PAGINATION_LABELS: PaginationLabels = {
  name: "Pagination",
  page: "Page {n}",
  status: "Page {page} of {total}",
  previous: "Previous page",
  next: "Next page",
  range: "{from}–{to} of {total}",
  rangeEmpty: "Nothing to show.",
  pageSize: "Rows per page",
  apply: "Apply",
};

const group = (n: number) => n.toLocaleString("en-US");

/**
 * Cursor paging, for an API that pages by cursor and knows no page count:
 * only ‹ and ›, each present while it has somewhere to go.
 */
export type PaginationCursor = {
  /** The previous page's URL; without it ‹ is shown disabled. */
  prev?: string;
  /** The next page's URL; without it › is shown disabled. */
  next?: string;
};

/**
 * A rows-per-page `Select` beside the pager: a small GET form (a rAPId
 * swap of `target` when there is one, pushed to history) that submits on
 * a pick, with an Apply button only a page without the script shows.
 */
export type PaginationPageSize = {
  /** The current page size. */
  value: number;
  /** The sizes offered. */
  options: readonly number[];
  /** The field's name. @default "size" */
  name?: string;
  /** Where the form GETs. @default the current URL (`""`) */
  action?: string;
  /**
   * The rest of the query to keep (the sort, the filters), as hidden fields
   * — a GET form replaces the query string, so state the URL must keep
   * travels here. Leave the page out: a new size starts at page 1.
   */
  fields?: Readonly<Record<string, string>>;
};

export type PaginationProps = {
  /**
   * The nav's id, and the base of every link's id (`<id>-prev`, `<id>-next`,
   * `<id>-page-<n>`): with ids, focus stays on the link that was used when
   * the swap replaces the region (rAPId re-focuses an element by id).
   * @default derived from `target` (`#orders` → `orders-pagination`) when
   * that is given
   */
  id?: string;
  /** The current page, from 1. Required unless `cursor`. */
  page?: number;
  /** How many pages there are. Required unless `cursor`. */
  totalPages?: number;
  /**
   * Build a page's URL — implement with rAPId's `withQuery()` (§7) so
   * existing query params survive: `(p) => withQuery(path, view.query, { page: p })`.
   * Required unless `cursor`.
   */
  buildHref?: (page: number) => string;
  /** Cursor paging instead of page numbers — see {@link PaginationCursor}. */
  cursor?: PaginationCursor;
  /** How many page numbers show on each side of the current page; the first and last pages always show. @default 1 */
  siblingCount?: number;
  /**
   * How many items there are in all: shows "21–40 of 1,204" (`labels.range`)
   * before the pager, with `perPage` (or `pageSize.value`) and `page`.
   */
  total?: number;
  /** Items per page, for the range text. @default `pageSize.value` */
  perPage?: number;
  /** A rows-per-page picker — see {@link PaginationPageSize}. */
  pageSize?: PaginationPageSize;
  /**
   * Make every link a rAPId swap of `target` (a selector — the paginated
   * region, e.g. `#orders`), pushed to history. Without `target` the
   * runtime would swap the response into the link itself.
   */
  target?: string;
  /** The nav's accessible name — distinct per nav when a page has several. @default `labels.name` ("Pagination") */
  ariaLabel?: string;
  /** Built-in text; see `PaginationLabels`. */
  labels?: Partial<PaginationLabels>;
  /** Built-in text of the page-size `Select` (its keyboard hints). */
  selectLabels?: SelectProps["labels"];
  /** Extra attributes on every page link and arrow link; a `class` merges, and the link's own attributes win. */
  linkAttrs?: Attrs;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

function pageRange(current: number, total: number, siblings: number): (number | "ellipsis")[] {
  const range: (number | "ellipsis")[] = [];
  const start = Math.max(2, current - siblings);
  const end = Math.min(total - 1, current + siblings);

  range.push(1);
  if (start > 2) range.push("ellipsis");
  for (let page = start; page <= end; page++) range.push(page);
  if (end < total - 1) range.push("ellipsis");
  if (total > 1) range.push(total);

  return range;
}

/**
 * Page links: ‹ · 1 … 4 5 6 … 20 · ›, folding to ‹ · "Page 5 of 20" · › on a
 * phone (the current page stays in the accessibility tree). Optional: the
 * range text ("21–40 of 1,204"), a rows-per-page Select, and cursor paging
 * (‹ and › only). Every link carries a stable id so focus survives a swap.
 */
export function Pagination(props: PaginationProps): Html {
  const siblingCount = props.siblingCount ?? 1;
  const cursor = props.cursor;
  if (!cursor && (props.page === undefined || props.totalPages === undefined || !props.buildHref)) {
    throw new Error("Pagination: give `page`, `totalPages` and `buildHref`, or `cursor`");
  }
  const page = props.page ?? 1;
  const totalPages = props.totalPages ?? 1;
  const l = resolveLabels(PAGINATION_LABELS, props.labels, { name: props.ariaLabel });
  const target = props.target;
  const base = props.id ?? (target?.startsWith("#") ? `${target.slice(1)}-pagination` : undefined);
  const idOf = (part: string) => (base ? `${base}-${part}` : undefined);

  // Every item carries its kind on the <li>, so a phone can fold the row
  // (pagination.css hides the other page numbers and the ellipses below
  // 576px and shows the status instead): prev · "Page 2 of 8" · next.
  const item = (kind: "page" | "nav" | "ellipsis", current: boolean, body: Html) =>
    html`<li class="${
      cx("pagination__item", `pagination__item--${kind}`, current && "pagination__item--current")
    }">${body}</li>`;

  const swapAttrs = (href: string): Attrs => ({
    "data-action": target ? href : undefined,
    "data-target": target,
    "data-swap": target ? "outer" : undefined,
    "data-push": target ? "" : undefined,
  });

  function anchor(href: string, label: Html | string, own: Attrs, kind: "page" | "nav", current = false) {
    const attrs = mergeAttrs(props.linkAttrs, { ...own, ...swapAttrs(href) });
    return item(
      kind,
      current,
      html`
        <a href="${href}" ${classAttrs("pagination__link", attrs)}>${label}</a>
      `,
    );
  }

  const pageLink = (pageNo: number) =>
    anchor(
      props.buildHref!(pageNo),
      String(pageNo),
      {
        id: idOf(`page-${pageNo}`),
        "aria-current": pageNo === page ? "page" : undefined,
        "aria-label": fillLabel(l.page, { n: pageNo }),
      },
      "page",
      pageNo === page,
    );

  // ‹ and ›: chevron icons (mirrored right to left), the words for
  // assistive technology in the link. Disabled ones are not links at all —
  // a focusable `href="#"` that does nothing is a trap — but say what they
  // are (`role="link"` + `aria-disabled`, the words inside).
  const arrow = (dir: "prev" | "next", href: string | undefined) => {
    const words = dir === "prev" ? l.previous : l.next;
    const glyph = html`
      ${Icon(dir === "prev" ? "chevronLeft" : "chevronRight", { size: 16 })}<span
        class="sr-only">${words}</span>
    `;
    if (href === undefined) {
      return item(
        "nav",
        false,
        html`<span class="pagination__link pagination__link--disabled" role="link" aria-disabled="true">${glyph}</span>`,
      );
    }
    return anchor(href, glyph, { id: idOf(dir), rel: dir }, "nav");
  };

  const prevHref = cursor ? cursor.prev : page > 1 ? props.buildHref!(page - 1) : undefined;
  const nextHref = cursor ? cursor.next : page < totalPages ? props.buildHref!(page + 1) : undefined;

  const pages = cursor
    ? ""
    : totalPages <= 1
    ? item("page", true, html`<span class="pagination__link" aria-current="page">1</span>`)
    : pageRange(page, totalPages, siblingCount).map((entry) =>
      entry === "ellipsis"
        ? item("ellipsis", false, html`<span class="pagination__ellipsis" aria-hidden="true">&hellip;</span>`)
        : pageLink(entry)
    );
  // The phone's line. Not aria-hidden: below 576px it stands in for the
  // page links, which are display: none there (and so out of the tree);
  // above, it is display: none itself.
  const status = cursor
    ? ""
    : html`<li class="pagination__status">${fillLabel(l.status, { page, total: Math.max(totalPages, 1) })}</li>`;

  // "21–40 of 1,204": the items this page holds, of all of them.
  const perPage = props.perPage ?? props.pageSize?.value;
  const range = props.total !== undefined && perPage
    ? html`<p class="pagination__range">${
      props.total === 0 ? l.rangeEmpty : fillLabel(l.range, {
        from: group(Math.min(props.total, (page - 1) * perPage + 1)),
        to: group(Math.min(props.total, page * perPage)),
        total: group(props.total),
      })
    }</p>`
    : "";

  const size = props.pageSize;
  const sizeId = base ? `${base}-size` : undefined;
  const sizeForm = size
    ? html`
      <form class="pagination__size" method="get" action="${size.action ?? ""}" ${renderAttrs({
        "data-action": target ? size.action ?? "" : undefined,
        "data-method": target ? "get" : undefined,
        "data-target": target,
        "data-swap": target ? "outer" : undefined,
        "data-push": target ? "" : undefined,
      })}
        data-autosubmit>${Object.entries(size.fields ?? {}).map(([name, value]) =>
          html`<input type="hidden" name="${name}" value="${value}">`
        )}<span class="pagination__size-label" aria-hidden="true">${l.pageSize}</span>${Select({
          id: sizeId,
          name: size.name ?? "size",
          value: String(size.value),
          size: "sm",
          fit: true,
          searchable: false,
          ariaLabel: l.pageSize,
          labels: props.selectLabels,
          options: size.options.map((n) => ({ value: String(n), label: String(n) })),
        })}<button type="submit" class="btn btn--sm pagination__size-apply">${l.apply}</button></form>
    `
    : "";

  const nav = html`
    <nav aria-label="${l.name}" ${classAttrs(
      cx(cursor && "pagination-nav--cursor"),
      mergeAttrs(range || sizeForm ? {} : props.attrs, { id: range || sizeForm ? undefined : props.id }),
    )}>
      <ul class="pagination">${arrow("prev", prevHref)}${pages}${status}${arrow("next", nextHref)}</ul>
    </nav>
  `;

  if (!range && !sizeForm) return nav;
  return html`<div${
    classAttrs("pagination-bar", mergeAttrs(props.attrs, { id: props.id }))
  }>${range}${sizeForm}${nav}</div>`;
}
