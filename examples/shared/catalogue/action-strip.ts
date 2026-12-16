/** Catalogue cases for components/action-strip — see examples/shared/catalogue.ts. */
import { html } from "@tundralibs/rapid/ui";
import { ActionSheet, ActionStrip, type ActionStripItem } from "../../../components/action-strip/action-strip.ts";
import { Card } from "../../../components/card/card.ts";
import { caseOf, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

const linkItems = (key: string): ActionStripItem[] => [
  { label: "Open", icon: "externalLink", href: "#" },
  { label: "Copy link", icon: "copy", attrs: { "data-copy": `https://brv.ly/${key}` } },
  { label: "Edit", icon: "edit", href: "#" },
  {
    label: "Delete link",
    icon: "trash",
    danger: true,
    post: "?delete",
    fields: { key },
    confirm: `“${key}” stops redirecting at once.`,
    confirmTitle: "Delete this link?",
  },
];

export function entry(_routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "action-strip",
    cases: [
      caseOf(
        "icons from 768px, one kebab below it opening the page's ActionSheet (#cat-as-row)",
        html`<div class="cluster">${
          ActionStrip({
            id: "cat-as-row",
            ariaLabel: "Actions for spring-sale",
            items: linkItems("spring-sale"),
          })
        }</div>`,
      ),
      caseOf(
        "on a card's header, with type-to-confirm and hold-to-confirm actions (#cat-as-card)",
        Card({
          title: "Workspace · Acme",
          subtitle: "12 members · 3 domains",
          actions: ActionStrip({
            id: "cat-as-card",
            ariaLabel: "Actions for Acme",
            items: [
              { label: "Rename", icon: "edit", attrs: { "data-toast-open": "#cat-as-toast" } },
              {
                label: "Archive",
                icon: "download",
                confirm: "Members keep read access.",
                confirmHold: true,
              },
              {
                label: "Delete workspace",
                icon: "trash",
                danger: true,
                post: "?delete",
                confirm: "Every link and domain in Acme goes with it.",
                confirmTitle: "Delete Acme?",
                confirmType: "acme",
              },
            ],
          }),
          body: "The strip sits in the card's actions slot; on a phone it is one kebab.",
        }),
      ),
      caseOf(
        "always: icons at every width (a toolbar with room), items without icons show their label",
        ActionStrip({
          id: "cat-as-always",
          always: true,
          items: [
            { label: "Bold", icon: "edit" },
            { label: "Share", icon: "send" },
            { label: "Export" },
          ],
        }),
      ),
      caseOf(
        "ActionSheet — the page's one sheet, rendered once (core template: actionSheet: true)",
        html`
          ${ActionSheet()}<template id="cat-as-toast">
            <div class="toast" role="status">Rename picked.</div>
          </template>
        `,
      ),
    ],
  };
}
