/** Usage examples for components/reveal — merged into examples/docs/usage.ts. */
import { html } from "@tundralibs/rapid/ui";
import { Card } from "../../../components/card/card.ts";
import {
  CountUp,
  LazySection,
  Parallax,
  Reveal,
  RevealGroup,
  ScrollProgress,
  ScrollSteps,
} from "../../../components/reveal/reveal.ts";
import { SkeletonCard } from "../../../components/skeleton/skeleton.ts";
import type { UsageExample } from "../usage.ts";

export const usage: Record<string, UsageExample[]> = {
  "components/reveal": [
    {
      title: "A section that rises into view",
      note:
        "A rise only moves the block: the heading is readable from the first frame, even when a fast scroll passes it before it arrives. A page without the script shows it in place.",
      render: () =>
        Reveal({
          content: html`
            <h2>Why teams switch</h2>
          `,
          effect: "rise",
          tag: "section",
        }),
    },
    {
      title: "A picture that fades in",
      note:
        "`hide: true` starts the block transparent — for media and decoration, never for the text a reader is scanning.",
      render: () =>
        Reveal({
          content: html`
            <img src="/img/map.png" width="960" height="540" alt="Clicks by country" loading="lazy">
          `,
          hide: true,
        }),
    },
    {
      title: "A photograph that uncovers from the left",
      note:
        '`effect: "clip"` opens a `clip-path` from the `from` edge as the block scrolls in, once; an image directly inside settles from a slight zoom. Under reduced motion it is simply there.',
      render: () =>
        Reveal({
          content: html`
            <img src="/img/harbour.jpg" width="1200" height="675" alt="The harbour at dawn" loading="lazy">
          `,
          effect: "clip",
          from: "left",
        }),
    },
    {
      title: "Three cards, one after another",
      render: () =>
        RevealGroup({
          items: ["Send", "Chase", "Collect"].map((t) =>
            Card({
              title: t,
              body: html`
                <p>…</p>
              `,
            })
          ),
          stagger: true,
        }),
    },
    {
      title: "A band that loads as it nears the viewport",
      note: "With the rAPId runtime the section swaps in `/fragments/customers`; a plain page keeps the placeholder.",
      render: () =>
        html`
          ${Parallax({
            content: html`
              <img src="/img/texture.png" width="1200" height="400" alt="">
            `,
            speed: "slow",
          })}${LazySection({ id: "customers", action: "/fragments/customers", placeholder: SkeletonCard() })}
        `,
    },
    {
      title: "Stats that count up",
      note: "The markup carries the final figure; reveal.js counts from 0 once the number is seen.",
      render: () =>
        html`
          <p>${CountUp({ value: 12840, tag: "strong" })} invoices sent · ${CountUp({
            value: 0.98,
            format: "percent",
            duration: "slow",
          })} paid on time</p>
        `,
    },
    {
      title: "A reading-progress bar and a scrollytelling section",
      note:
        '`ScrollProgress` without a target is CSS-only where scroll timelines exist; `ScrollSteps` stacks below 768. `transition: "fade-in"` swaps pictures of different sizes without blending them.',
      render: () =>
        html`
          ${ScrollProgress()}${ScrollSteps({
            id: "how-it-works",
            height: "md",
            transition: "fade-in",
            steps: [
              {
                content: html`
                  <h3>Send</h3>
                `,
                media: html`
                  <img src="/img/send.png" width="800" height="600" alt="">
                `,
              },
              {
                content: html`
                  <h3>Collect</h3>
                `,
                media: html`
                  <img src="/img/collect.png" width="800" height="600" alt="">
                `,
              },
            ],
          })}
        `,
    },
  ],
};
