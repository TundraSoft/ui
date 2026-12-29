/** Catalogue cases for components/pricing — see examples/shared/catalogue.ts. */
import { html } from "@tundralibs/rapid/ui";
import { Button } from "../../../components/button/button.ts";
import { type PricingPlan, PricingTable } from "../../../components/pricing/pricing.ts";
import { effectAttrs } from "../../../components/effects/effects.ts";
import { caseOf, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

const plans: PricingPlan[] = [
  {
    name: "Starter",
    price: "$0",
    priceYearly: "$0",
    period: "per month",
    description: "For the first ten invoices.",
    features: ["10 invoices a month", "One user", { label: "Automatic reminders", included: false }, {
      label: "Card payments",
      included: false,
    }],
    action: Button({ label: "Start free", variant: "outline", href: "#" }),
  },
  {
    name: "Team",
    price: "$24",
    priceYearly: "$19",
    period: "per seat / month",
    description: "Invoicing that chases itself.",
    features: ["Unlimited invoices", "Up to 10 users", "Automatic reminders", "Card payments", {
      label: "Multi-currency",
      included: false,
    }],
    action: Button({ label: "Start 14-day trial", href: "#" }),
    recommended: true,
    badge: "Most popular",
  },
  {
    name: "Business",
    price: "$59",
    priceYearly: "$49",
    period: "per seat / month",
    description: "For finance teams.",
    features: ["Everything in Team", "Unlimited users", "Multi-currency", "Approvals", "Priority support"],
    action: Button({ label: "Talk to sales", variant: "outline", href: "#" }),
  },
];

/** The same plans as numbers: the prices roll between the periods. */
const amounts: PricingPlan[] = plans.map(({ price: _p, priceYearly: _y, ...p }, i) => ({
  ...p,
  amount: [0, 24, 59][i],
  amountYearly: [0, 19, 49][i],
}));

/** A plan's call to action inside the checkout form: it posts the plan with the seats and the period. */
const choose = (label: string, plan: string, variant?: "outline") =>
  Button({ label, type: "submit", variant, attrs: { name: "plan", value: plan } });

export function entry(_routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "pricing",
    cases: [
      caseOf(
        "columns 3 · monthly/yearly toggle · a recommended plan (#cat-pricing-3)",
        PricingTable({
          plans,
          columns: "3",
          toggle: { monthly: "Monthly", yearly: "Yearly", note: "save 20%", name: "cat-billing" },
          attrs: { id: "cat-pricing-3" },
        }),
      ),
      caseOf(
        "amounts · prices roll between periods · save badge from the amounts (#cat-pricing-roll)",
        PricingTable({
          plans: amounts,
          toggle: { monthly: "Monthly", yearly: "Yearly", name: "cat-roll-billing", save: true },
          attrs: { id: "cat-pricing-roll" },
        }),
      ),
      caseOf(
        "seats · slider and number control · opens on yearly · EUR · inside a checkout form (#cat-pricing-seats)",
        html`<form id="cat-pricing-checkout" method="get" action="#cat-pricing-seats">${
          PricingTable({
            columns: "2",
            currency: "EUR",
            toggle: { monthly: "Monthly", yearly: "Yearly", name: "billing", value: "yearly", save: "2 months free" },
            plans: [
              {
                ...amounts[1],
                seats: { id: "cat-seats-team", name: "team-seats", min: 1, max: 50, value: 8, control: "slider" },
                action: choose("Choose Team", "team"),
              },
              {
                ...amounts[2],
                amount: 59.5,
                amountYearly: 49.5,
                badge: undefined,
                seats: {
                  id: "cat-seats-business",
                  name: "business-seats",
                  min: 5,
                  max: 500,
                  step: 5,
                  value: 20,
                  control: "number",
                  label: "Seats (min 5)",
                },
                action: choose("Choose Business", "business", "outline"),
              },
            ],
            attrs: { id: "cat-pricing-seats" },
          })
        }</form>`,
      ),
      caseOf(
        "toggle.billedYearly — on Yearly each plan says what the year costs (amountYearly × 12, × seats); descriptions of different lengths, prices still level across the row (#cat-pricing-billed)",
        PricingTable({
          id: "cat-pricing-billed",
          toggle: { monthly: "Monthly", yearly: "Yearly", name: "cat-billed-billing", billedYearly: true },
          plans: [
            { ...amounts[0], description: "Free." },
            {
              ...amounts[1],
              description: "Invoicing that chases itself, with reminders, card payments and up to ten people on it.",
              seats: { id: "cat-billed-seats", name: "billed-seats", min: 1, max: 20, value: 2, control: "number" },
            },
            { ...amounts[2], amount: 59.5, amountYearly: 47 },
          ],
        }),
      ),
      caseOf(
        "plan attrs — effectAttrs({ beam: true }) on the recommended plan: a light runs round its border (#cat-pricing-beam)",
        PricingTable({
          id: "cat-pricing-beam",
          plans: plans.map((p) => p.recommended ? { ...p, attrs: effectAttrs({ beam: true }) } : p),
        }),
      ),
      caseOf("columns 2 · no toggle", PricingTable({ plans: plans.slice(0, 2), columns: "2" })),
      caseOf(
        "columns 4 — two by two from 768px (the recommended plan's raise only from 992px, four across), four across from 992px (#cat-pricing-4)",
        PricingTable({
          id: "cat-pricing-4",
          plans: [...plans, {
            ...plans[2],
            name: "Enterprise",
            price: "Let's talk",
            period: undefined,
            recommended: false,
          }],
          columns: "4",
        }),
      ),
      caseOf(
        "recommendedFirst — the recommended plan leads on a phone · feature hints (an InfoTip) · headingLevel 3 · the default badge (labels.recommended) (#cat-pricing-first)",
        PricingTable({
          id: "cat-pricing-first",
          recommendedFirst: true,
          headingLevel: 3,
          columns: "3",
          plans: [
            plans[0],
            {
              ...plans[1],
              badge: undefined,
              features: [
                "Unlimited invoices",
                { label: "Automatic reminders", hint: "Three reminders, timed around the due date." },
                { label: "Multi-currency", included: false, hint: "Bill in 30 currencies on Business." },
              ],
            },
            plans[2],
          ],
        }),
      ),
    ],
  };
}
