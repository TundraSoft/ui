/** Catalogue cases for components/load-more — see examples/shared/catalogue.ts. */
import { type Html, html } from "@tundralibs/rapid/ui";
import { LoadMore, type LoadMoreProps, type LoadMoreTag } from "../../../components/load-more/load-more.ts";
import { caseOf, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

/** One sample list: how it is marked up, how long it is, and how its LoadMore behaves. */
type MoreList = {
  tag: LoadMoreTag;
  /** Items per page. */
  size: number;
  /** Pages in all; the reply for the last one carries no LoadMore. */
  pages: number;
  /** What an item is called. */
  noun: string;
  more?: Partial<LoadMoreProps>;
};

/**
 * The lists the cases (and the example app's `more` route) page through.
 * `broken` has a second page nobody serves: its load fails.
 */
export const moreLists: Record<string, MoreList> = {
  click: { tag: "div", size: 3, pages: 4, noun: "Release" },
  items: { tag: "li", size: 3, pages: 3, noun: "Comment" },
  rows: { tag: "tr", size: 3, pages: 3, noun: "Invoice", more: { colspan: 2 } },
  auto: { tag: "div", size: 4, pages: 5, noun: "Event", more: { auto: true, autoLimit: 2 } },
  broken: { tag: "div", size: 2, pages: 2, noun: "Draft" },
  small: {
    tag: "div",
    size: 2,
    pages: 3,
    noun: "Reply",
    more: {
      label: "Show 2 more replies",
      variant: "subtle",
      size: "sm",
      labels: { loading: "Fetching replies", loaded: "{n} replies added", end: "That was the last reply" },
    },
  },
};

const item = (list: MoreList, name: string, n: number): Html =>
  list.tag === "tr"
    ? html`
      <tr data-more-item="${name}-${String(n)}">
        <td>${list.noun} ${String(n)}</td>
        <td>$${String(n * 120)}.00</td>
      </tr>
    `
    : list.tag === "li"
    ? html`<li class="cat-more__item" data-more-item="${name}-${String(n)}">${list.noun} ${String(n)}</li>`
    : html`<div class="cat-more__item" data-more-item="${name}-${String(n)}">${list.noun} ${String(n)}</div>`;

/**
 * One page of a sample list: its items, then the LoadMore for the next
 * page (none after the last) — what a route answers a swap with, and what
 * the page itself ends its first screen with.
 */
export function morePage(routes: DemoRoutes, name: string, page: number): Html {
  const list = moreLists[name];
  if (!list || page < 1 || page > list.pages) return html``;
  const first = (page - 1) * list.size + 1;
  const items = Array.from({ length: list.size }, (_, i) => item(list, name, first + i));
  const next = page < list.pages
    ? LoadMore({ id: `cat-more-${name}`, href: routes.more(name, page + 1), tag: list.tag, ...list.more })
    : "";
  return html`${items}${next}`;
}

/** A whole sample list from its first page: the container the items and the LoadMore sit in. */
export function moreList(routes: DemoRoutes, name: string, page = 1): Html {
  const list = moreLists[name];
  if (!list) return html``;
  const body = morePage(routes, name, page);
  if (list.tag === "tr") {
    return html`
      <table class="cat-table" id="cat-more-${name}-list">
        <thead>
          <tr>
            <th>Invoice</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>${body}</tbody>
      </table>
    `;
  }
  if (list.tag === "li") return html`<ul class="cat-more" id="cat-more-${name}-list">${body}</ul>`;
  return html`<div class="cat-more" id="cat-more-${name}-list">${body}</div>`;
}

/**
 * What a static page's stand-in runtime answers with: one `<template>`
 * per later page, keyed by the URL the LoadMore asks for.
 */
const replies = (routes: DemoRoutes, name: string): Html[] =>
  Array.from(
    { length: Math.max(0, moreLists[name]!.pages - 1) },
    (_, i) =>
      html`<template data-demo-fragment="${routes.more(name, i + 2)}" data-demo-delay="450">${
        morePage(routes, name, i + 2)
      }</template>`,
  );

const sample = (routes: DemoRoutes, name: string): Html =>
  html`<div data-demo-runtime>${moreList(routes, name)}${name === "broken" ? "" : replies(routes, name)}</div>`;

const tags: LoadMoreTag[] = ["div", "li", "tr"];

export function entry(routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "load-more",
    cases: [
      caseOf(
        `tag ${
          tags[0]
        } — click to load: three more take its place, focus moves to the first of them, the last page brings no button (#cat-more-click)`,
        sample(routes, "click"),
      ),
      caseOf(`tag ${tags[1]} — the last item of a list (#cat-more-items)`, sample(routes, "items")),
      caseOf(`tag ${tags[2]} + colspan — the last row of a table body (#cat-more-rows)`, sample(routes, "rows")),
      caseOf(
        "auto · autoLimit 2 — scroll the box: two pages load on their own, then it waits for a click, which starts the count again (#cat-more-auto)",
        html`<div class="cat-more-scroll" tabindex="0" role="region" aria-label="A list that loads as it scrolls">${
          sample(routes, "auto")
        }</div>`,
      ),
      caseOf(
        "a load that fails — the error line shows and is announced, the link stays to try again (#cat-more-broken)",
        sample(routes, "broken"),
      ),
      caseOf(
        "label, variant, size and labels — the app's own words and a quieter button (#cat-more-small)",
        sample(routes, "small"),
      ),
    ],
  };
}
