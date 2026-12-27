/** Catalogue cases for components/card-stack — see examples/shared/catalogue.ts. */
import { type Html, html } from "@tundralibs/rapid/ui";
import { CardStack, type CardStackCard } from "../../../components/card-stack/card-stack.ts";
import { caseOf, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

/** The inert route the server case posts each choice to; the demo harness answers it. */
export const CARD_STACK_ROUTE = "?review-links";

const link = (slug: string, title: string, meta: string): Html =>
  html`
    <span class="text-sm text-muted">lnk.test/${slug}</span><h4 class="cat-review-title">${title}</h4><p
      class="text-sm text-muted">${meta}</p>
  `;

/** Expiring links to review. */
export const REVIEW_CARDS: CardStackCard[] = [
  {
    id: "launch",
    label: "Product launch page",
    content: link("launch", "Product launch page", "1,204 clicks · expires in 3 days"),
  },
  { id: "docs", label: "Docs home", content: link("docs", "Docs home", "640 clicks · no expiry") },
  { id: "promo-q4", label: "Q4 promotion", content: link("promo-q4", "Q4 promotion", "88 clicks · expired yesterday") },
  { id: "hiring", label: "We're hiring", content: link("hiring", "We're hiring", "312 clicks · expires in 30 days") },
  { id: "spring", label: "Spring sale", content: link("spring", "Spring sale", "2,018 clicks · expires next week") },
];

const startOver =
  html`<button type="button" class="btn btn--outline btn--sm" data-card-stack-reset>Start over</button>`;

export function entry(routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "card-stack",
    cases: [
      caseOf(
        `with an action — each card is a small POST form (card + choice + CSRF) to ${CARD_STACK_ROUTE}; drag the top card sideways past a third of its width (or flick it), press Skip / Keep, or use ←/→ on the focused deck: the matching submit button posts and the reply lands under the deck (#cat-stack-review)`,
        html`
          <div
            data-demo-runtime>${CardStack({
              id: "cat-stack-review",
              label: "Review expiring links",
              cards: REVIEW_CARDS,
              action: CARD_STACK_ROUTE,
              csrfToken: routes.csrfToken ?? "demo-token",
              reset: startOver,
            })}<template data-demo-fragment="${CARD_STACK_ROUTE}" data-demo-delay="200">Saved: <span data-demo-field="choice"></span> <span data-demo-field="card"></span></template></div>
        `,
      ),
      caseOf(
        "no action — plain buttons (shown with JS only), the page answers the cancelable card-stack:choose event (detail: card, choice, element); words of its own (#cat-stack-event)",
        CardStack({
          id: "cat-stack-event",
          label: "Triage",
          cards: REVIEW_CARDS.slice(0, 3),
          labels: {
            keep: "Save",
            skip: "Archive",
            kept: "Saved {label}",
            skipped: "Archived {label}",
            done: "Inbox zero",
          },
          reset: startOver,
        }),
      ),
      caseOf(
        "no cards — the end state, rendered by the server (#cat-stack-empty)",
        CardStack({
          id: "cat-stack-empty",
          label: "Review expiring links",
          cards: [],
          action: CARD_STACK_ROUTE,
          reset: html`<a class="btn btn--ghost btn--sm" href="?review-links=again">Review again</a>`,
        }),
      ),
    ],
  };
}
