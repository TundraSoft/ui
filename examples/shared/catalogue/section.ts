/** Catalogue cases for components/section — see examples/shared/catalogue.ts. */
import { html } from "@tundralibs/rapid/ui";
import { Button } from "../../../components/button/button.ts";
import { Card } from "../../../components/card/card.ts";
import { FeatureGrid } from "../../../components/feature-grid/feature-grid.ts";
import { FormField } from "../../../components/form-field/form-field.ts";
import { Input } from "../../../components/input/input.ts";
import { Section } from "../../../components/section/section.ts";
import { Icon } from "../../../shared/icons.ts";
import { caseOf, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

const features = (variant: "plain" | "cards") =>
  FeatureGrid({
    variant,
    items: [
      {
        icon: Icon("send", { size: 20 }),
        title: "Send in one click",
        text: "An invoice your customer can pay from the email it arrives in.",
      },
      {
        icon: Icon("bell", { size: 20 }),
        title: "Reminders that chase",
        text: "Late invoices are followed up for you, politely, until they are paid.",
      },
      {
        icon: Icon("trendUp", { size: 20 }),
        title: "See the cash land",
        text: "Every payment is matched to its invoice the moment it arrives.",
      },
    ],
  });

export function entry(_routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "section",
    cases: [
      caseOf(
        "ground default · width default · align start · spacing md · level 2 — eyebrow, title, lead, actions beside the title from 768px (#cat-section-default)",
        Section({
          id: "cat-section-default",
          eyebrow: "Why teams switch",
          title: "Everything between the invoice and the money",
          lead: "Three things every finance team does by hand, done for you.",
          actions: Button({
            label: "See every feature",
            variant: "outline",
            href: "#cat-section-inverse",
            iconEnd: Icon("arrowDown", { size: 14 }),
          }),
          content: features("plain"),
          ground: "default",
          width: "default",
          align: "start",
          spacing: "md",
          headingLevel: 2,
        }),
      ),
      caseOf(
        "ground sunken · align center · spacing sm · divider (#cat-section-sunken)",
        Section({
          id: "cat-section-sunken",
          title: "A calmer month end",
          lead: "Centred, on the sunken ground, with a hairline along its top.",
          actions: Button({ label: "Start free", href: "#cat-section-default" }),
          content: features("cards"),
          ground: "sunken",
          align: "center",
          spacing: "sm",
          divider: true,
        }),
      ),
      caseOf(
        "ground accent · width narrow · level 3 — a reading measure on a soft accent wash (#cat-section-accent)",
        Section({
          id: "cat-section-accent",
          eyebrow: "From the handbook",
          title: "How reminders are timed",
          headingLevel: 3,
          content: html`
            <p>
              The first reminder goes out three days before an invoice falls due, the second on the day, and a third a
              week later. Each one is written to be answered, and <a href="#cat-section-default">a reply stops the
              sequence</a>.
            </p>
          `,
          ground: "accent",
          width: "narrow",
        }),
      ),
      caseOf(
        "ground inverse · width wide · spacing lg — text, surface, border, button, link and focus-ring tokens re-mapped for everything inside (#cat-section-inverse)",
        Section({
          id: "cat-section-inverse",
          eyebrow: "Get started",
          title: "Send your first invoice today",
          lead: html`
            Free for the first ten invoices. <a href="#cat-section-default">Read what is included</a>.
          `,
          actions: html`
            ${Button({ label: "Start free", href: "#cat-section-default" })}${Button({
              label: "See a demo",
              variant: "outline",
              href: "#cat-section-default",
            })}${Button({ label: "Talk to sales", variant: "accent", href: "#cat-section-default" })}${Button({
              label: "Pricing",
              variant: "ghost",
              href: "#cat-section-default",
            })}
          `,
          content: html`
            <div class="cat-row">
              <div class="cat-col">
                ${Card({
                  title: "A card on the inverse ground",
                  subtitle: "Its surface, border and text follow.",
                  body: html`
                    <p>Muted copy stays readable, and <a href="#cat-section-default">a link</a> takes the inverse accent.</p>
                  `,
                })}
              </div>
              <div class="cat-col">
                ${Input({
                  id: "cat-section-email",
                  name: "email",
                  type: "email",
                  placeholder: "you@company.com",
                  attrs: { "aria-label": "Work email" },
                })}
              </div>
            </div>
          `,
          ground: "inverse",
          width: "wide",
          spacing: "lg",
        }),
      ),
      caseOf(
        "ground inverse — status text keeps 4.5:1 (the on-inverse tones): a field error, a success note, a danger button; a --section-backdrop gradient over the ground (#cat-section-status)",
        Section({
          id: "cat-section-status",
          title: "Join the beta",
          attrs: { class: "cat-band-backdrop" },
          content: html`
            <div class="cat-row">
              <div class="cat-col">${FormField({
                id: "cat-section-status-email",
                label: "Work email",
                error: "Enter an email address with an @.",
                control: ({ id, describedBy }) =>
                  Input({
                    id,
                    name: "email",
                    type: "email",
                    invalid: true,
                    attrs: { "aria-describedby": describedBy },
                  }),
              })}</div>
              <div class="cat-col stack">
                <p class="form-field__valid" id="cat-section-status-ok">Saved two minutes ago.</p>
                ${Button({ label: "Leave the beta", variant: "danger" })}
              </div>
            </div>
          `,
          ground: "inverse",
          spacing: "sm",
        }),
      ),
      caseOf(
        "width bleed — the content runs edge to edge, the header keeps the page column (#cat-section-bleed)",
        Section({
          id: "cat-section-bleed",
          title: "Edge to edge",
          lead: "For a marquee, a map, a picture that wants the whole width.",
          content: html`
            <div class="cat-swatch">Full-bleed content</div>
          `,
          width: "bleed",
          spacing: "sm",
        }),
      ),
      caseOf(
        "headingLevel 1 — the page's title on a page with no hero · header only (#cat-section-page)",
        Section({
          id: "cat-section-page",
          eyebrow: "Pricing",
          title: "One price, every feature",
          lead: "A section with no content is a header band.",
          headingLevel: 1,
          align: "center",
        }),
      ),
      caseOf(
        "headingLevel 4 · no id — the title's own id (titleId) still labels the section (#cat-section-small-title)",
        Section({
          title: "A small section inside a page",
          titleId: "cat-section-small-title",
          headingLevel: 4,
          content: html`
            <p>Its title is a step under a level-3 one, at every width.</p>
          `,
          spacing: "sm",
        }),
      ),
    ],
  };
}
