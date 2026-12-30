/** Catalogue cases for components/compare-table — see examples/shared/catalogue.ts. */
import { Badge } from "../../../components/badge/badge.ts";
import { Button } from "../../../components/button/button.ts";
import { type CompareGroup, type ComparePlan, CompareTable } from "../../../components/compare-table/compare-table.ts";
import { caseOf, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

const plans: ComparePlan[] = [
  {
    name: "Free",
    price: "$0",
    period: "for ever",
    action: Button({ label: "Start free", variant: "outline", size: "sm", href: "#cat-compare" }),
  },
  {
    name: "Starter",
    price: "$9",
    period: "a month",
    action: Button({ label: "Choose Starter", variant: "outline", size: "sm", href: "#cat-compare" }),
  },
  {
    name: "Team",
    price: "$24",
    period: "per seat / month",
    action: Button({ label: "Start 14-day trial", size: "sm", href: "#cat-compare" }),
    recommended: true,
  },
  {
    name: "Business",
    price: "$59",
    period: "per seat / month",
    action: Button({ label: "Talk to sales", variant: "outline", size: "sm", href: "#cat-compare" }),
  },
];

const groups: CompareGroup[] = [
  {
    title: "Links",
    features: [
      { label: "Short links", values: ["50 a month", "2,000 a month", "Unlimited", "Unlimited"] },
      {
        label: "Custom domains",
        hint: "Your own domain in front of every short link, with its certificate renewed for you.",
        values: [false, "1", "5", "Unlimited"],
      },
      { label: "QR codes", href: "#cat-compare", values: [true, true, true, true] },
    ],
  },
  {
    title: "Analytics",
    features: [
      { label: "Click history", values: ["30 days", "1 year", "Unlimited", "Unlimited"] },
      {
        label: "Export to CSV",
        hint: "Every click with its time, country, device and referrer.",
        values: [false, false, true, true],
      },
    ],
  },
  {
    title: "Team and security",
    features: [
      { label: "Seats", values: ["1", "3", "10", "Unlimited"] },
      {
        label: "Single sign-on",
        hint: "SAML and OIDC, with users created on first sign-in.",
        values: [false, false, false, true],
      },
      { label: "Audit log", values: [false, false, true, true] },
      {
        label: "Uptime commitment",
        values: [false, false, false, Badge({ label: "99.99%", tone: "success" })],
      },
    ],
  },
];

const five: ComparePlan[] = [
  ...plans,
  {
    name: "Enterprise",
    price: "Let's talk",
    action: Button({ label: "Contact us", variant: "outline", size: "sm", href: "#cat-compare-many" }),
  },
];
const widen = (g: CompareGroup): CompareGroup => ({
  ...g,
  features: g.features.map((f) => ({ ...f, values: [...f.values, f.values[3]] })),
});

/** Five groups, all folded but the first. */
const folding: CompareGroup[] = [
  ...groups.map((g, i) => ({ ...g, collapsed: i > 0 })),
  {
    title: "Integrations",
    collapsed: true,
    features: [{ label: "Webhooks", values: [false, true, true, true] }],
  },
  {
    title: "Support",
    collapsed: true,
    features: [
      { label: "Email", values: [true, true, true, true] },
      { label: "Phone", values: [false, false, false, true] },
    ],
  },
];

export function entry(_routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "compare-table",
    cases: [
      caseOf(
        "4 plans · narrow switch (the default) · headingLevel 3 (group titles are h3s too) — group headings, ticks and crosses, text and markup cells, hints, a linked feature, a recommended plan; below 768px one plan at a time behind the plan tabs, no script (#cat-compare)",
        CompareTable({
          id: "cat-compare",
          caption: "What each plan includes",
          plans,
          groups,
          narrow: "switch",
          headingLevel: 3,
        }),
      ),
      caseOf(
        "narrow scroll — every column stays; below 992px the table scrolls sideways with the feature column pinned (#cat-compare-scroll)",
        CompareTable({
          id: "cat-compare-scroll",
          caption: "What each plan includes, side by side",
          plans,
          groups,
          narrow: "scroll",
          labels: { recommended: "Most popular" },
        }),
      ),
      caseOf(
        "2 plans — fits a phone as it is, so no switcher · stickyHeader false · no group titles (#cat-compare-two)",
        CompareTable({
          id: "cat-compare-two",
          caption: "Starter against Team",
          plans: [plans[1], plans[2]],
          groups: [{
            features: groups.flatMap((g) => g.features).map((f) => ({
              ...f,
              hint: undefined,
              values: [f.values[1], f.values[2]],
            })),
          }],
          stickyHeader: false,
        }),
      ),
      caseOf(
        "5 plans · selected 0 — too narrow for a tablet too: the switcher applies below 992px, starting on the first plan (#cat-compare-many)",
        CompareTable({
          id: "cat-compare-many",
          caption: "Every plan, enterprise included",
          plans: five,
          groups: groups.map(widen),
          selected: 0,
        }),
      ),
      caseOf(
        "collapsible · headingLevel 3 — groups that fold, each title a button with its number of rows; the first starts open, the rest say collapsed; on a phone the plan tabs stay one switch for the whole table (#cat-compare-folds)",
        CompareTable({
          id: "cat-compare-folds",
          caption: "What each plan includes, group by group",
          plans,
          groups: folding,
          collapsible: true,
          headingLevel: 3,
        }),
      ),
      caseOf(
        "collapsible · narrow scroll — the folded titles stay pinned with the feature column (#cat-compare-folds-scroll)",
        CompareTable({
          id: "cat-compare-folds-scroll",
          caption: "What each plan includes, side by side, group by group",
          plans,
          groups: folding,
          collapsible: true,
          narrow: "scroll",
        }),
      ),
    ],
  };
}
