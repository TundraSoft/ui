/** Usage examples for components/carousel — merged into examples/docs/usage.ts. */
import { html } from "@tundralibs/rapid/ui";
import { Card } from "../../../components/card/card.ts";
import { Carousel } from "../../../components/carousel/carousel.ts";
import type { UsageExample } from "../usage.ts";

export const usage: Record<string, UsageExample[]> = {
  "components/carousel": [
    {
      title: "Customer stories, three at a time",
      note: "The track snaps and scrolls by hand with no script; carousel.js adds the buttons, dots and keys.",
      render: () =>
        Carousel({
          id: "stories",
          ariaLabel: "Customer stories",
          perView: "3",
          peek: true,
          items: ["Northwind", "Contoso", "Fabrikam", "Globex"].map((name) =>
            Card({
              title: name,
              body: html`
                <p>How ${name} cut its month end to an afternoon.</p>
              `,
            })
          ),
        }),
    },
    {
      title: "Plans in depth",
      note:
        '`effect: "depth"` centres one slide and turns its neighbours away, smaller as they leave the middle. Width, angle, shrink and an opt-in dim (for pictures: faded text fails contrast) are `--carousel-depth-*` knobs; reduced motion keeps a flat row.',
      render: () =>
        Carousel({
          id: "plans",
          ariaLabel: "Plans",
          effect: "depth",
          items: ["Starter", "Team", "Business", "Enterprise"].map((name) => Card({ title: name, body: "Per seat" })),
        }),
    },
    {
      title: "Screens in a coverflow",
      note:
        '`effect: "coverflow"` snaps like `"depth"` but tucks the neighbours in behind the middle slide, turned and blurred by their distance. Blur, not fading, shows the distance, so the middle slide keeps full contrast. `coverflow` picks the look: `"tilt"` (overlapping and turned, the default), `"overlap"` (overlapping, flat) or `"side"` (side by side). Knobs: `--carousel-coverflow-pull`, `-turn`, `-shrink`, `-blur`, `-darken`.',
      render: () =>
        Carousel({
          id: "screens",
          ariaLabel: "Screens",
          effect: "coverflow",
          coverflow: "overlap",
          items: ["Overview", "Links", "Analytics", "Domains"].map((name) => Card({ title: name, body: "A screen" })),
        }),
    },
    {
      title: "Screenshots that advance on their own",
      render: () =>
        Carousel({
          id: "shots",
          ariaLabel: "Screenshots",
          loop: true,
          autoplay: 5000,
          items: [1, 2, 3].map((n) =>
            html`
              <img src="/img/shot-${String(n)}.png" width="960" height="540" alt="Screen ${String(n)}" loading="lazy">
            `
          ),
        }),
    },
    {
      title: "A product tour that moves as the page scrolls",
      note:
        '`scroll: "page"` pins the carousel under the header, slides filling the frame; the page\'s scroll moves them, each holding for `hold` (80%) of its screen while the outgoing one fades through the brief move, and the side arrows, dots and keys scroll the page to a slide. A slide taller than the frame, a screen below 768px, reduced motion or no script give a plain list of the slides.',
      render: () =>
        Carousel({
          id: "tour",
          ariaLabel: "How it works",
          controls: "sides",
          scroll: "page",
          stack: "md",
          stackReducedMotion: true,
          stackNoScript: true,
          items: ["Shorten", "Brand", "Measure"].map((step) =>
            html`
              <img src="/img/tour-${step.toLowerCase()}.png" width="1200" height="720" alt="${step}" loading="lazy">
            `
          ),
        }),
    },
  ],
};
