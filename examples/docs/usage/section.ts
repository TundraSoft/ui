/** Usage examples for components/section — merged into examples/docs/usage.ts. */
import { html } from "@tundralibs/rapid/ui";
import { Button } from "../../../components/button/button.ts";
import { FeatureGrid } from "../../../components/feature-grid/feature-grid.ts";
import { Section } from "../../../components/section/section.ts";
import type { UsageExample } from "../usage.ts";

export const usage: Record<string, UsageExample[]> = {
  "components/section": [
    {
      title: "A titled band of a landing page",
      note:
        'The `id` is the anchor (`/#features`) and names the title (`features-title`), which labels the `<section>`. Put sections in `StackedLayout({ width: "bleed" })`: the ground runs edge to edge and the container keeps the content on the page column.',
      render: () =>
        Section({
          id: "features",
          eyebrow: "Why teams switch",
          title: "Everything between the invoice and the money",
          lead: "Three things every finance team does by hand, done for you.",
          actions: Button({ label: "See every feature", variant: "outline", href: "/features" }),
          content: FeatureGrid({
            items: [
              { title: "Send in one click", text: "An invoice your customer can pay from the email it arrives in." },
              { title: "Reminders that chase", text: "Late invoices are followed up until they are paid." },
              { title: "See the cash land", text: "Every payment is matched to its invoice as it arrives." },
            ],
          }),
        }),
    },
    {
      title: "A closing call to action on the inverse ground",
      note:
        "Inside an `inverse` section the text, surface, border, button, link and focus-ring tokens are re-mapped, so the buttons and the link need no variant of their own.",
      render: () =>
        Section({
          id: "start",
          title: "Send your first invoice today",
          lead: html`Free for the first ten invoices. <a href="/pricing">See what is included</a>.`,
          actions: html`${Button({ label: "Start free", size: "lg", href: "/signup" })}${
            Button({ label: "See a demo", size: "lg", variant: "outline", href: "/demo" })
          }`,
          ground: "inverse",
          align: "center",
          spacing: "lg",
        }),
    },
    {
      title: "A reading column",
      note: '`width: "narrow"` caps the content at `--layout-measure`; `level` picks the heading and its size.',
      render: () =>
        Section({
          title: "How reminders are timed",
          titleId: "reminders-title",
          headingLevel: 3,
          width: "narrow",
          ground: "sunken",
          content: html`<p>The first reminder goes out three days before an invoice falls due.</p>`,
        }),
    },
  ],
};
