/** Catalogue cases for components/choice-card — see examples/shared/catalogue.ts. */
import { html } from "@tundralibs/rapid/ui";
import { Badge } from "../../../components/badge/badge.ts";
import { Button } from "../../../components/button/button.ts";
import {
  ChoiceCard,
  ChoiceCardGroup,
  type ChoiceCardSize,
  type ChoiceCardType,
} from "../../../components/choice-card/choice-card.ts";
import { FormActions } from "../../../components/form-field/form-field.ts";
import { Form } from "../../../components/form/form.ts";
import { Icon } from "../../../shared/icons.ts";
import { caseOf, caseRow, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

const types: ChoiceCardType[] = ["radio", "checkbox"];
const sizes: ChoiceCardSize[] = ["sm", "md", "lg"];

const plans = [
  { value: "starter", label: "Starter", description: "One workspace, three seats.", aside: "Free" },
  { value: "team", label: "Team", description: "Unlimited workspaces and roles.", aside: "$12 / seat" },
  { value: "scale", label: "Scale", description: "SSO, audit log and a named contact.", aside: "$29 / seat" },
];

export function entry(_routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "choice-card",
    cases: [
      ...types.map((type) =>
        caseOf(
          `ChoiceCard ${type} — unchecked / checked / disabled / disabled checked`,
          caseRow(
            ...[
              { label: "Unchecked", checked: false, disabled: false },
              { label: "Checked", checked: true, disabled: false },
              { label: "Disabled", checked: false, disabled: true },
              { label: "Disabled, checked", checked: true, disabled: true },
            ].map((state, index) =>
              html`
                <div class="cat-col">${ChoiceCard({
                  type,
                  id: `cat-cc-${type}-${index}`,
                  // Each radio stands alone here, so every state can show at once.
                  name: type === "radio" ? `cat-cc-${type}-${index}` : `cat-cc-${type}`,
                  value: String(index),
                  label: state.label,
                  description: "A line that says what choosing this means.",
                  checked: state.checked,
                  disabled: state.disabled,
                })}</div>
              `
            ),
          ),
        )
      ),
      caseOf(
        "sizes sm / md / lg — one radio set (#cat-cc-size-sm …)",
        caseRow(
          ...sizes.map((size) =>
            html`
              <div class="cat-col">${ChoiceCard({
                type: "radio",
                id: `cat-cc-size-${size}`,
                name: "cat-cc-size",
                value: size,
                size,
                label: `Size ${size}`,
                description: "Padding, type and radius follow the size.",
                checked: size === "md",
              })}</div>
            `
          ),
        ),
      ),
      caseOf(
        "media and aside — an icon ahead, a price or a badge behind; invalid",
        caseRow(
          html`
            <div class="cat-col">${ChoiceCard({
              type: "checkbox",
              id: "cat-cc-media",
              name: "cat-cc-extra",
              value: "audit",
              label: "Audit log",
              description: "Every change, kept for a year.",
              media: Icon("shield", { size: 22 }),
              aside: "+$4",
              checked: true,
            })}</div>
          `,
          html`
            <div class="cat-col">${ChoiceCard({
              type: "checkbox",
              id: "cat-cc-badge",
              name: "cat-cc-extra",
              value: "sso",
              label: "Single sign-on",
              media: Icon("lock", { size: 22 }),
              aside: Badge({ label: "Beta", tone: "info" }),
            })}</div>
          `,
          html`
            <div class="cat-col">${ChoiceCard({
              type: "checkbox",
              id: "cat-cc-invalid",
              name: "cat-cc-extra",
              value: "terms",
              label: "Invalid",
              description: "The server refused this one.",
              invalid: true,
            })}</div>
          `,
        ),
      ),
      caseOf(
        "ChoiceCardGroup radio — three columns, a hint, arrow keys move the choice (#cat-cc-plan)",
        ChoiceCardGroup({
          id: "cat-cc-plan",
          type: "radio",
          name: "cat-cc-plan",
          label: "Plan",
          columns: "3",
          value: "team",
          hint: "You can change plans at any time.",
          items: plans,
        }),
      ),
      caseOf(
        "ChoiceCardGroup checkbox — two columns, two checked, one disabled (#cat-cc-addons)",
        ChoiceCardGroup({
          id: "cat-cc-addons",
          type: "checkbox",
          name: "cat-cc-addons",
          label: "Add-ons",
          columns: "2",
          value: ["backups", "support"],
          items: [
            { value: "backups", label: "Daily backups", description: "Kept for 30 days.", aside: "+$5" },
            { value: "support", label: "Priority support", description: "A reply within the hour.", aside: "+$20" },
            { value: "region", label: "EU region", description: "Not on this plan.", disabled: true },
            { value: "sla", label: "99.99% SLA", aside: "+$40" },
          ],
        }),
      ),
      caseOf(
        "ChoiceCardGroup error — the message frames every card; four columns, size sm (#cat-cc-error)",
        ChoiceCardGroup({
          id: "cat-cc-error",
          type: "radio",
          name: "cat-cc-cycle",
          label: "Billing cycle",
          columns: "4",
          size: "sm",
          required: true,
          hint: "Yearly saves two months.",
          error: "Choose a billing cycle.",
          items: [
            { value: "monthly", label: "Monthly" },
            { value: "quarterly", label: "Quarterly" },
            { value: "yearly", label: "Yearly" },
            { value: "two", label: "Two years" },
          ],
        }),
      ),
      caseOf(
        "ChoiceCardGroup disabled — one column",
        html`
          <div class="cat-narrow">${ChoiceCardGroup({
            id: "cat-cc-off",
            type: "radio",
            name: "cat-cc-off",
            label: "Region",
            disabled: true,
            value: "eu",
            items: [{ value: "eu", label: "Frankfurt" }, { value: "us", label: "Virginia" }],
          })}</div>
        `,
      ),
      caseOf(
        "min / minMessage and max — two cards at least, three at most; one message under them, and every card that can be picked framed (#cat-cc-min)",
        Form({
          id: "cat-cc-min",
          action: "?channels",
          method: "get",
          validate: true,
          content: html`
            ${ChoiceCardGroup({
              id: "cat-cc-min-group",
              type: "checkbox",
              name: "cat-cc-channels",
              label: "Backup channels",
              columns: "3",
              min: 2,
              minMessage: "Pick {n} channels or more, so an alert always gets through.",
              max: 3,
              items: [
                { value: "email", label: "Email", description: "Within a minute." },
                { value: "sms", label: "Text message", description: "Charged per message." },
                { value: "call", label: "Phone call", description: "For urgent alerts." },
                { value: "chat", label: "Chat", description: "In a channel you name." },
              ],
            })}${FormActions({ content: Button({ label: "Continue", type: "submit" }) })}
          `,
        }),
      ),
      caseOf(
        "required radio set in a validated form — one message for the set (#cat-cc-form)",
        Form({
          id: "cat-cc-form",
          action: "?cards",
          method: "get",
          validate: true,
          content: html`
            ${ChoiceCardGroup({
              id: "cat-cc-req",
              type: "radio",
              name: "cat-cc-req",
              label: "Workspace size",
              columns: "3",
              required: true,
              hint: "Sets the starting seat count.",
              items: [
                { value: "s", label: "Small", description: "Up to 10 people." },
                { value: "m", label: "Medium", description: "Up to 100 people." },
                { value: "l", label: "Large", description: "More than 100." },
              ],
            })}${FormActions({ content: Button({ label: "Continue", type: "submit" }) })}
          `,
        }),
      ),
    ],
  };
}
