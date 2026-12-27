/** Catalogue cases for components/figure — see examples/shared/catalogue.ts. */
import { html } from "@tundralibs/rapid/ui";
import { Figure, type FigureAlign, type FigureSize } from "../../../components/figure/figure.ts";
import { caseOf, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";
import { picture } from "../pictures.ts";

const aligns: FigureAlign[] = ["start", "center", "end", "wide"];
const sizes: FigureSize[] = ["sm", "md", "lg"];

const photo = (seed: string) =>
  html`
    <img
      src="${picture(seed, 800, 450)}"
      width="800"
      height="450"
      alt="A placeholder photograph"
      loading="lazy"
      decoding="async"
    >
  `;

export function entry(_routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "figure",
    cases: [
      ...aligns.map((align) =>
        caseOf(
          `align ${align} · size sm`,
          Figure({
            align,
            size: "sm",
            media: photo(`fig-${align}`),
            caption: `Figure aligned ${align}. The caption follows the alignment.`,
          }),
        )
      ),
      ...sizes.map((size) =>
        caseOf(
          `size ${size}`,
          Figure({
            size,
            media: photo(`fig-${size}`),
            caption: html`<strong>Figure 1.</strong> Caption with markup.`,
          }),
        )
      ),
      caseOf("no caption", Figure({ size: "sm", media: photo("fig-plain") })),
      caseOf(
        "clip: false — media with its own shape keeps it (a mockup's outline ring), beside the default clip that cuts it square (#cat-figure-unclipped)",
        html`
          <div class="cat-row">${Figure({
            clip: false,
            media: html`<span class="cat-mockup" role="img" aria-label="A phone mockup"></span>`,
            caption: "clip: false",
            attrs: { id: "cat-figure-unclipped" },
          })}${Figure({
            media: html`<span class="cat-mockup" role="img" aria-label="A phone mockup"></span>`,
            caption: "default (clipped)",
            attrs: { id: "cat-figure-clipped" },
          })}</div>
        `,
      ),
    ],
  };
}
