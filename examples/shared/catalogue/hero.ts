/** Catalogue cases for components/hero — see examples/shared/catalogue.ts. */
import { html } from "@tundralibs/rapid/ui";
import { Button } from "../../../components/button/button.ts";
import { Hero } from "../../../components/hero/hero.ts";
import { Icon } from "../../../shared/icons.ts";
import { caseOf, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";
import { picture } from "../pictures.ts";

const actions = html`
  ${Button({ label: "Start free", size: "lg", href: "#" })}${Button({
    label: "See a demo",
    size: "lg",
    variant: "outline",
    href: "#",
    iconEnd: Icon("chevronRight", { size: 16 }),
  })}
`;
const photo = (seed: number) =>
  html`
    <img
      src="${picture(seed, 960, 640)}"
      width="960"
      height="640"
      alt="A product screenshot"
      loading="lazy"
      decoding="async"
    >
  `;

export function entry(_routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "hero",
    cases: [
      caseOf(
        "layout split · size lg · parallax media",
        Hero({
          eyebrow: "Invoicing for small teams",
          title: "Get paid on time, every time.",
          lead:
            "Send invoices your customers can pay in one click, chase the late ones for you, and see the cash land.",
          actions,
          media: photo(41),
          layout: "split",
          size: "lg",
          parallax: true,
          attrs: { id: "cat-hero-split" },
        }),
      ),
      caseOf(
        "align center · layout stacked · size md",
        Hero({
          title: "One place for every invoice",
          lead: "A calmer month end.",
          actions,
          media: photo(42),
          align: "center",
          layout: "stacked",
          size: "md",
        }),
      ),
      caseOf(
        "ground inverse — every colour token re-mapped, as an inverse Section; both CTAs read on the dark ground (#cat-hero-inverse)",
        Hero({
          eyebrow: "New",
          title: "Dark on purpose",
          lead: "The inverse surface, every token re-mapped.",
          actions,
          ground: "inverse",
          attrs: { id: "cat-hero-inverse" },
        }),
      ),
      caseOf(
        "ground accent · align start · no media",
        Hero({
          title: "A soft wash of the accent",
          lead: "A gradient with a plain fallback.",
          ground: "accent",
          align: "start",
        }),
      ),
      caseOf(
        "ground sunken · headingLevel 2 — a hero further down a page (#cat-hero-sunken)",
        Hero({
          title: "A band on the sunken ground",
          lead: "Its title is an h2: the page has its h1 already.",
          ground: "sunken",
          headingLevel: 2,
          align: "center",
          attrs: { id: "cat-hero-sunken" },
        }),
      ),
      caseOf(
        "mediaFrame false — the picture brings its own shape: no radius, clip or shadow (#cat-hero-plain-media)",
        Hero({
          title: "An illustration, unframed",
          lead: "A transparent drawing needs no card around it.",
          media: photo(43),
          mediaFrame: false,
          attrs: { id: "cat-hero-plain-media" },
        }),
      ),
      caseOf(
        "note — a small muted line under the buttons, split and stacked (#cat-hero-note)",
        html`${
          Hero({
            title: "Try it with your own numbers",
            lead: "Import last month's invoices and see who is late.",
            actions,
            note: "Free for 14 days. No card needed.",
            media: photo(44),
            layout: "split",
            headingLevel: 2,
            attrs: { id: "cat-hero-note" },
          })
        }${
          Hero({
            title: "Or start from a sample",
            actions,
            note: html`Read the <a href="#">terms of the trial</a>.`,
            align: "center",
            headingLevel: 2,
          })
        }`,
      ),
      caseOf("ground default", Hero({ title: "Just the words", ground: "default", align: "center" })),
      caseOf(
        "fill + footer — hero and its facts strip are the first screen: 100svh minus --hero-fill-offset (the sticky header) (#cat-hero-fill)",
        Hero({
          title: "The first screen, filled",
          lead: "The text centres in the room the footer leaves.",
          actions,
          align: "center",
          fill: true,
          footer: html`
            <ul class="cluster text-muted" aria-label="Facts">
              <li>99.99% uptime</li>
              <li>2B redirects a month</li>
              <li>SOC 2 Type II</li>
            </ul>
          `,
          attrs: { id: "cat-hero-fill" },
        }),
      ),
    ],
  };
}
