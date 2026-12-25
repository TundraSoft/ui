/** Usage examples for components/choice-card — merged into examples/docs/usage.ts. */
import { ChoiceCard, ChoiceCardGroup } from "../../../components/choice-card/choice-card.ts";
import { Icon } from "../../../shared/icons.ts";
import type { UsageExample } from "../usage.ts";

export const usage: Record<string, UsageExample[]> = {
  "components/choice-card": [
    {
      title: "Pick one plan",
      note:
        "A radio set: the arrow keys move the choice with no script. Pass `error` from `RapidFormError.fields.plan` and `value` from `values.plan` to render a failed submit.",
      render: () =>
        ChoiceCardGroup({
          id: "plan",
          type: "radio",
          name: "plan",
          label: "Plan",
          columns: "3",
          required: true,
          value: "team",
          hint: "You can change plans at any time.",
          items: [
            { value: "starter", label: "Starter", description: "One workspace, three seats.", aside: "Free" },
            { value: "team", label: "Team", description: "Unlimited workspaces and roles.", aside: "$12 / seat" },
            { value: "scale", label: "Scale", description: "SSO and an audit log.", aside: "$29 / seat" },
          ],
        }),
    },
    {
      title: "One card that stands alone",
      render: () =>
        ChoiceCard({
          type: "checkbox",
          id: "audit-log",
          name: "addons",
          value: "audit",
          label: "Audit log",
          description: "Every change, kept for a year.",
          media: Icon("shield", { size: 22 }),
          aside: "+$4",
        }),
    },
  ],
};
