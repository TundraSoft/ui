/** Catalogue cases for components/testimonial — see examples/shared/catalogue.ts. */
import { html } from "@tundralibs/rapid/ui";
import { Avatar } from "../../../components/avatar/avatar.ts";
import { Testimonial, TestimonialGrid, type TestimonialProps } from "../../../components/testimonial/testimonial.ts";
import { caseOf, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

const voices: TestimonialProps[] = [
  {
    quote: "We stopped chasing. The reminders go out, the money comes in, and I read a book on the first of the month.",
    name: "Priya Natarajan",
    role: "Founder, Northwind Traders",
    avatar: Avatar({ initials: "PN", size: "sm" }),
    rating: 5,
  },
  {
    quote: "Our days-sales-outstanding went from 41 to 19 in a quarter.",
    name: "Marcus Thorne",
    role: "CFO, Contoso Ltd",
    avatar: Avatar({ initials: "MT", size: "sm" }),
    rating: 5,
  },
  {
    quote: "The first invoicing tool our accountant did not ask us to replace.",
    name: "Jamie Sun",
    role: "Operations, Fabrikam",
    avatar: Avatar({ initials: "JS", size: "sm" }),
    rating: 4,
  },
];

/** The same people again on one page: ids of their own. */
const named = (items: TestimonialProps[], set: string): TestimonialProps[] =>
  items.map((item, i) => ({ ...item, id: `cat-testimonial-${set}-${i + 1}` }));

export function entry(_routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "testimonial",
    cases: [
      caseOf("TestimonialGrid · columns 3", TestimonialGrid({ items: voices, columns: "3" })),
      caseOf("TestimonialGrid · columns 2", TestimonialGrid({ items: named(voices.slice(0, 2), "two"), columns: "2" })),
      caseOf(
        "variant large · rating",
        Testimonial({ ...voices[0], id: "cat-testimonial-large", variant: "large", logo: undefined }),
      ),
      caseOf("variant plain", Testimonial({ ...voices[1], id: "cat-testimonial-plain", variant: "plain" })),
      caseOf(
        "rating 4.6 — drawn and read as 4.6 (a liquid fill draws the tenths) · source, href and date (#cat-testimonial-source)",
        Testimonial({
          ...voices[1],
          id: "cat-testimonial-source",
          rating: 4.6,
          source: "G2",
          href: "#",
          date: "March 2026",
        }),
      ),
      caseOf(
        "a quote of paragraphs — the marks hang on the first and last one · labels.openQuote / closeQuote (#cat-testimonial-blocks)",
        Testimonial({
          id: "cat-testimonial-blocks",
          variant: "plain",
          name: "Élodie Martin",
          role: "Gérante, Atelier Martin",
          quote: html`
            <p>Nous avons arrêté de relancer nos clients.</p>
            <p>Les rappels partent seuls, et l'argent arrive.</p>
          `,
          labels: { openQuote: "« ", closeQuote: " »" },
          attrs: { lang: "fr" },
        }),
      ),
      caseOf(
        "a text quote in French — labels.openQuote / closeQuote (#cat-testimonial-fr)",
        Testimonial({
          id: "cat-testimonial-fr",
          variant: "plain",
          quote: "Le premier outil que notre comptable n'a pas voulu remplacer.",
          name: "Jamie Sun",
          labels: { openQuote: "« ", closeQuote: " »" },
          attrs: { lang: "fr" },
        }),
      ),
      caseOf(
        "variant card · rating 3 · no avatar",
        Testimonial({ ...voices[2], id: "cat-testimonial-card", variant: "card", avatar: undefined, rating: 3 }),
      ),
    ],
  };
}
