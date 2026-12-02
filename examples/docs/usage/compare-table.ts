/** Usage examples for components/compare-table — merged into examples/docs/usage.ts. */
import { Button } from "../../../components/button/button.ts";
import { CompareTable } from "../../../components/compare-table/compare-table.ts";
import type { UsageExample } from "../usage.ts";

export const usage: Record<string, UsageExample[]> = {
  "components/compare-table": [
    {
      title: "Three plans against their features",
      note:
        "`true` is a tick, `false` a cross (each with words for a screen reader), a string is text. On a phone the table shows one plan at a time behind a row of plan tabs — radios and sibling selectors, no script — starting on the recommended one.",
      render: () =>
        CompareTable({
          id: "plans",
          caption: "What each plan includes",
          plans: [
            { name: "Free", price: "$0", action: Button({ label: "Start free", variant: "outline", href: "/signup" }) },
            {
              name: "Team",
              price: "$24",
              period: "per seat / month",
              action: Button({ label: "Start trial", href: "/signup?plan=team" }),
              recommended: true,
            },
            {
              name: "Business",
              price: "$59",
              period: "per seat / month",
              action: Button({ label: "Talk to sales", variant: "outline", href: "/sales" }),
            },
          ],
          groups: [
            {
              title: "Links",
              features: [
                { label: "Short links", values: ["50 a month", "Unlimited", "Unlimited"] },
                {
                  label: "Custom domains",
                  hint: "Your own domain in front of every short link.",
                  values: [false, "5", "Unlimited"],
                },
              ],
            },
            {
              title: "Security",
              features: [
                { label: "Single sign-on", href: "/features/sso", values: [false, false, true] },
                { label: "Audit log", values: [false, true, true] },
              ],
            },
          ],
        }),
    },
    {
      title: "A spec sheet that keeps every column",
      note:
        '`narrow: "scroll"` scrolls sideways below 992px with the feature column pinned. The plan header cannot pin inside a scroll box, which is why `switch` is the default.',
      render: () =>
        CompareTable({
          id: "specs",
          caption: "Limits by plan",
          narrow: "scroll",
          plans: [{ name: "Starter" }, { name: "Team" }, { name: "Business" }],
          groups: [{
            features: [
              { label: "Requests a minute", values: ["60", "600", "6,000"] },
              { label: "Webhooks", values: [false, true, true] },
            ],
          }],
        }),
    },
  ],
};
