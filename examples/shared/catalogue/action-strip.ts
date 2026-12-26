/** Catalogue cases for components/action-strip — see examples/shared/catalogue.ts. */
import { html } from "@tundralibs/rapid/ui";
import { ActionSheet, ActionStrip, type ActionStripItem } from "../../../components/action-strip/action-strip.ts";
import { Card } from "../../../components/card/card.ts";
import { caseOf, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

const linkItems = (key: string): ActionStripItem[] => [
  { label: "Open", icon: "externalLink", href: "#" },
  { label: "Copy link", icon: "copy", attrs: { "data-copy": `https://lnk.test/${key}` } },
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

export function entry(routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "action-strip",
    cases: [
      caseOf(
        "icons from 768px, one kebab below it opening the page's ActionSheet (#cat-as-row)",
        html`<div class="cluster">${
          ActionStrip({
            id: "cat-as-row",
            csrfToken: routes.csrfToken,
            ariaLabel: "Actions for spring-sale",
            items: linkItems("spring-sale"),
          })
        }</div>`,
      ),
      caseOf(
        "a disabled item — a link and a POST, both off; the phone sheet copies them dimmed (#cat-as-off)",
        html`<div class="cluster">${
          ActionStrip({
            id: "cat-as-off",
            csrfToken: routes.csrfToken,
            ariaLabel: "Actions for archived-link",
            items: [
              { label: "Open", icon: "externalLink", href: "#", disabled: true },
              { label: "Copy link", icon: "copy", attrs: { "data-copy": "https://lnk.test/archived-link" } },
              { label: "Delete link", icon: "trash", danger: true, post: "?delete", disabled: true },
            ],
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
            csrfToken: routes.csrfToken,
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
        "collapse: true — from 768px the icons rest behind the ⋮, which slides them out towards the start over what is beside it; Escape, a press outside, an action or focus leaving folds them; below 768 the ⋮ opens the ActionSheet (#cat-as-fold)",
        html`<div class="cluster"><span>spring-sale · 1,204 clicks this week</span>${
          ActionStrip({
            id: "cat-as-fold",
            csrfToken: routes.csrfToken,
            ariaLabel: "Actions for spring-sale",
            collapse: true,
            items: linkItems("spring-sale"),
          })
        }</div>`,
      ),
      caseOf(
        'collapse open "hover" — a fine pointer resting on the card also expands it, leaving folds it after a moment; the ⋮ and the keyboard still work (#cat-as-fold-hover)',
        Card({
          title: "Workspace · Globex",
          subtitle: "4 members · 1 domain",
          actions: ActionStrip({
            id: "cat-as-fold-hover",
            csrfToken: routes.csrfToken,
            ariaLabel: "Actions for Globex",
            collapse: { start: "collapsed", open: "hover" },
            items: linkItems("globex"),
          }),
          body: "Rest the pointer on this card.",
        }),
      ),
      caseOf(
        'collapse start "expanded" — the icons show from the first paint (is-open, aria-expanded="true" in the markup) and the ⋮ folds them in place; their room is kept (#cat-as-fold-open)',
        html`<div class="cluster"><span>autumn-drop · 88 clicks</span>${
          ActionStrip({
            id: "cat-as-fold-open",
            csrfToken: routes.csrfToken,
            ariaLabel: "Actions for autumn-drop",
            collapse: { start: "expanded", open: "click" },
            items: linkItems("autumn-drop"),
          })
        }</div>`,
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
