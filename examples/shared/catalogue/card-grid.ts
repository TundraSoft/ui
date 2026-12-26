/** Catalogue cases for components/card-grid — see examples/shared/catalogue.ts. */
import { html } from "@tundralibs/rapid/ui";
import { CardGrid, type CardGridItem } from "../../../components/card-grid/card-grid.ts";
import { CsrfField } from "../../../components/form/form.ts";
import { Icon } from "../../../shared/icons.ts";
import { caseOf, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";
import { groupActions } from "./card.ts";

const links: CardGridItem[] = [
  ["launch", "Launch post", "lnk.test/launch"],
  ["price", "Pricing page", "lnk.test/price"],
  ["web26", "Webinar", "lnk.test/web26"],
  ["docs", "Docs home", "lnk.test/docs"],
  ["jobs", "Careers", "lnk.test/jobs"],
  ["up", "Status", "lnk.test/up"],
].map(([key, title, subtitle]) => ({ key, label: title, title, subtitle }));

/** The bulk operations: submit buttons naming `op`, Delete asking first. */
const bulkActions = html`
  <button type="submit" class="btn btn--outline btn--sm" name="op" value="tag">${Icon("tag", {
    size: 14,
  })} Tag</button><button
    type="submit" class="btn btn--outline btn--sm" name="op" value="move">${Icon("folder", {
      size: 14,
    })} Move</button><button type="submit"
    class="btn btn--danger btn--sm" name="op" value="delete" data-confirm="The selected links stop redirecting at once."
    data-confirm-title="Delete the selected links?">${Icon("trash", { size: 14 })} Delete</button>
`;

const widgets: [string, string, string][] = [
  ["clicks", "Clicks", "4,812 this week"],
  ["countries", "Countries", "38 countries"],
  ["devices", "Devices", "62% mobile"],
  ["referrers", "Referrers", "Top: newsletter"],
  ["campaigns", "Campaigns", "7 running"],
  ["top", "Top links", "lnk.test/spring leads"],
];

export function entry(routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "card-grid",
    cases: [
      caseOf(
        "selectable + bulkActions — tick a card (or click it) and the bar turns to ink with the count; Shift+click (or Shift+Space) ticks the range from the last card toggled; Select all N; the bulk form posts `selected` + `op`, the cards in no form (#cat-cg-bulk)",
        CardGrid({
          id: "cat-cg-bulk",
          csrfToken: routes.csrfToken,
          ariaLabel: "Links",
          selectable: true,
          bulkAction: "?bulk",
          bulkActions,
          items: links,
        }),
      ),
      caseOf(
        'gap "sm" / "lg" — the same spacing scale as Grid (#cat-cg-gap-sm)',
        html`<div class="stack">${
          (["sm", "lg"] as const).map((gap) =>
            CardGrid({
              id: `cat-cg-gap-${gap}`,
              ariaLabel: `Widgets, gap ${gap}`,
              gap,
              items: widgets.slice(0, 3).map(([key, title, note]) => ({
                key: `${gap}-${key}`,
                label: title,
                title,
                body: html`<p class="text-muted text-sm">${note}</p>`,
              })),
            })
          )
        }</div>`,
      ),
      caseOf(
        "sortable — drag a card by its grip, or focus the grip: Space lifts, the arrow keys move across and between rows, Space drops; the order posts as hidden `order` fields (#cat-cg-sort)",
        html`<form id="cat-cg-sort-form" method="post" action="?order">${CsrfField({ token: routes.csrfToken })}${
          CardGrid({
            id: "cat-cg-sort",
            ariaLabel: "Dashboard widgets",
            sortable: { form: "cat-cg-sort-form" },
            items: widgets.map(([key, title, note]) => ({
              key,
              label: title,
              title,
              body: html`<p class="text-muted text-sm">${note}</p>`,
            })),
          })
        }</form>`,
      ),
      caseOf(
        'menus as collapsed icon strips (menu: { display: "icons", collapse }) — one ⋮ per card, one strip out at a time; the last card starts expanded (#cat-cg-fold)',
        CardGrid({
          id: "cat-cg-fold",
          ariaLabel: "Links with folded actions",
          items: links.slice(0, 3).map((item, i) => ({
            ...item,
            menu: {
              csrfToken: routes.csrfToken,
              display: "icons" as const,
              collapse: i === 2 ? { start: "expanded" as const } : true,
              items: [
                { label: "Open", icon: "externalLink" as const, href: `#${item.key}` },
                { label: "Edit", icon: "edit" as const, href: `?edit=${item.key}` },
                {
                  label: "Delete",
                  icon: "trash" as const,
                  danger: true,
                  post: "?delete",
                  fields: { key: item.key },
                  confirm: `Delete ${item.label}?`,
                },
              ],
            },
          })),
        }),
      ),
      caseOf(
        "everything at once — menus (right-click a card), status edges, a server-rendered selection, a card no bulk operation acts on (selectable: false), and a new order (#cat-cg-all)",
        CardGrid({
          id: "cat-cg-all",
          csrfToken: routes.csrfToken,
          ariaLabel: "Link groups",
          selectable: true,
          selected: ["spring"],
          bulkAction: "?bulk",
          bulkActions,
          sortable: true,
          labels: { countOne: "1 group selected", countOther: "{n} groups selected" },
          items: [
            {
              key: "spring",
              label: "spring-26",
              title: "spring-26",
              subtitle: "12 links",
              status: { tone: "success", label: "Live" },
              menu: { csrfToken: routes.csrfToken, items: groupActions("spring-26") },
            },
            {
              key: "docs",
              label: "docs",
              title: "docs",
              subtitle: "48 links",
              status: { tone: "warning", label: "2 broken" },
              menu: { csrfToken: routes.csrfToken, items: groupActions("docs") },
            },
            {
              key: "system",
              label: "system",
              title: "system",
              subtitle: "Built in: cannot be deleted",
              selectable: false,
            },
          ],
        }),
      ),
    ],
  };
}
