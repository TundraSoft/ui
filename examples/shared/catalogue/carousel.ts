/** Catalogue cases for components/carousel — see examples/shared/catalogue.ts. */
import { html } from "@tundralibs/rapid/ui";
import { Card } from "../../../components/card/card.ts";
import { Carousel } from "../../../components/carousel/carousel.ts";
import { caseOf, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

const cards = Array.from({ length: 6 }, (_, i) =>
  Card({
    title: `Story ${i + 1}`,
    subtitle: "A customer",
    body: html`
      <p>How a team of ${String(3 + i)} cut its month end from a week to an afternoon.</p>
    `,
  }));
// Drawn, not fetched: a photo from another host renders differently run to
// run when the suites block outside hosts (alt text painted or not), which
// made the 375 visual baseline flip. Fills are demo colours, not tokens.
const SHOT_FILLS = ["#3b5b7a", "#6b4f7a", "#4f7a5b", "#7a6a4f", "#7a4f55"];
const pictures = Array.from({ length: 5 }, (_, i) =>
  html`
    <svg viewBox="0 0 960 540" width="100%" role="img" aria-label="Screenshot ${String(i + 1)}">
      <rect width="960" height="540" fill="${SHOT_FILLS[i]}"></rect>
      <rect x="64" y="64" width="832" height="56" rx="12" fill="#ffffff" fill-opacity="0.18"></rect>
      <rect x="64" y="152" width="400" height="300" rx="16" fill="#ffffff" fill-opacity="0.12"></rect>
      <rect x="496" y="152" width="400" height="140" rx="16" fill="#ffffff" fill-opacity="0.12"></rect>
      <rect x="496" y="312" width="400" height="140" rx="16" fill="#ffffff" fill-opacity="0.12"></rect>
      <text x="96" y="102" fill="#ffffff" font-size="28" font-family="sans-serif">Screenshot ${String(i + 1)}</text>
    </svg>
  `);

export function entry(_routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "carousel",
    cases: [
      caseOf(
        "no id: optional, several on one page never collide (#cat-carousel-no-id)",
        html`
          <div id="cat-carousel-no-id">
            ${Carousel({ ariaLabel: "Two stories", items: cards.slice(0, 2) })}
          </div>
        `,
      ),
      caseOf(
        "perView 3 · gap md · peek · dots + controls (#cat-carousel-cards)",
        Carousel({
          id: "cat-carousel-cards",
          ariaLabel: "Customer stories",
          items: cards,
          perView: "3",
          gap: "md",
          peek: true,
        }),
      ),
      caseOf(
        "perView 1 · loop · autoplay 4000 (#cat-carousel-shots)",
        Carousel({
          id: "cat-carousel-shots",
          ariaLabel: "Screenshots",
          items: pictures,
          perView: "1",
          loop: true,
          autoplay: 4000,
        }),
      ),
      caseOf(
        "perView 2 · gap lg · no dots",
        Carousel({
          id: "cat-carousel-two",
          ariaLabel: "Pairs",
          items: cards.slice(0, 4),
          perView: "2",
          gap: "lg",
          dots: false,
        }),
      ),
      caseOf(
        "perView auto · gap sm · no controls (slides keep their width)",
        Carousel({
          id: "cat-carousel-auto",
          ariaLabel: "Tags",
          items: ["Invoices", "Reminders", "Payments", "Reports", "Approvals", "Multi-currency", "Audit log"].map((t) =>
            html`
              <span class="badge badge--neutral">${t}</span>
            `
          ),
          perView: "auto",
          gap: "sm",
          controls: false,
        }),
      ),
      caseOf(
        'controls "sides" · stack md · stackReducedMotion · stackNoScript — arrows at the middle edges (outside the slides when the page has room), a plain list below 768, with reduced motion or without the script (#cat-carousel-sides)',
        Carousel({
          id: "cat-carousel-sides",
          ariaLabel: "Tour",
          items: pictures.slice(0, 4),
          controls: "sides",
          stack: "md",
          stackReducedMotion: true,
          stackNoScript: true,
        }),
      ),
      caseOf(
        'effect "depth" — the middle slide faces you, its neighbours turn away and shrink as they leave it; slides snap to the middle (#cat-carousel-depth)',
        Carousel({ id: "cat-carousel-depth", ariaLabel: "Customer stories, in depth", items: cards, effect: "depth" }),
      ),
      ...([
        [
          "tilt",
          "the neighbours overlap the middle slide, turned away, smaller and out of focus the further they are (the default look)",
        ],
        ["overlap", "they overlap it flat, smaller and out of focus"],
        ["side", "they stand side by side with it, smaller and out of focus"],
      ] as const).map(([look, note]) =>
        caseOf(
          `effect "coverflow", coverflow "${look}" — ${note}; drag, arrows, dots and ←/→ (#cat-carousel-cover-${look})`,
          Carousel({
            id: `cat-carousel-cover-${look}`,
            ariaLabel: `Screens, coverflow ${look}`,
            items: pictures,
            effect: "coverflow",
            coverflow: look,
          }),
        )
      ),
      caseOf(
        'scroll "page" — the slides move sideways as the page scrolls down: pinned under the header (slides fill the frame) in a band of that screen plus one per later slide, each slide holding 80% of its screen, the outgoing one fading through the move; arrows, dots and keys scroll the page; a slide taller than the frame stacks instead (#cat-carousel-page)',
        Carousel({
          id: "cat-carousel-page",
          ariaLabel: "How it works",
          // The last slide holds an absolutely positioned .sr-only caption: it must stay inside its slide (and the
          // track's clip), not widen the page.
          items: [
            ...pictures.slice(0, 3),
            html`
              <figure class="m-0">${pictures[3]}<figcaption class="sr-only">The fourth screen</figcaption></figure>
            `,
          ],
          controls: "sides",
          scroll: "page",
          stack: "md",
        }),
      ),
    ],
  };
}
