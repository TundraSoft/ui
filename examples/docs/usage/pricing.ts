/** Usage examples for components/pricing — merged into examples/docs/usage.ts. */
import { html } from "@tundralibs/rapid/ui";
import { Button } from "../../../components/button/button.ts";
import { PricingTable } from "../../../components/pricing/pricing.ts";
import type { UsageExample } from "../usage.ts";

export const usage: Record<string, UsageExample[]> = {
  "components/pricing": [
    {
      title: "Three plans with a yearly toggle",
      note:
        "The toggle is a pair of radios: it submits and works without JS; pricing.js only switches which price shows.",
      render: () =>
        PricingTable({
          toggle: { monthly: "Monthly", yearly: "Yearly", note: "save 20%" },
          plans: [
            {
              name: "Starter",
              price: "$0",
              period: "per month",
              features: ["10 invoices a month", { label: "Reminders", included: false }],
              action: Button({ label: "Start free", variant: "outline", href: "/signup" }),
            },
            {
              name: "Team",
              price: "$24",
              priceYearly: "$19",
              period: "per seat / month",
              features: ["Unlimited invoices", "Reminders", "Card payments"],
              action: Button({ label: "Start trial", href: "/signup?plan=team" }),
              recommended: true,
              badge: "Most popular",
            },
            {
              name: "Business",
              price: "$59",
              priceYearly: "$49",
              period: "per seat / month",
              features: ["Everything in Team", "Approvals", "Priority support"],
              action: Button({ label: "Talk to sales", variant: "outline", href: "/sales" }),
            },
          ],
        }),
    },
    {
      title: "Prices that roll, a saving badge and a seat total, in a checkout form",
      note:
        "Numeric amounts roll between the periods; the seat field is a real named field, so the form posts the count with the plan and the period. Read `billing` back into `toggle.value` after a round trip.",
      render: () =>
        html`<form method="post" action="/checkout">${
          PricingTable({
            currency: "USD",
            toggle: { monthly: "Monthly", yearly: "Yearly", value: "monthly", save: true },
            plans: [
              {
                name: "Team",
                amount: 24,
                amountYearly: 19,
                period: "per seat / month",
                seats: { id: "team-seats", name: "seats", min: 1, max: 50, value: 8 },
                features: ["Unlimited invoices", "Reminders"],
                action: Button({ label: "Choose Team", type: "submit", attrs: { name: "plan", value: "team" } }),
                recommended: true,
              },
              {
                name: "Business",
                amount: 59,
                amountYearly: 49,
                period: "per seat / month",
                seats: { id: "business-seats", name: "business-seats", min: 5, max: 500, step: 5, control: "number" },
                features: ["Everything in Team", "Approvals"],
                action: Button({
                  label: "Choose Business",
                  type: "submit",
                  variant: "outline",
                  attrs: { name: "plan", value: "business" },
                }),
              },
            ],
          })
        }</form>`,
    },
  ],
};
