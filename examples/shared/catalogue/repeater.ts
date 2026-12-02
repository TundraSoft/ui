/** Catalogue cases for components/repeater — see examples/shared/catalogue.ts. */
import { html } from "@tundralibs/rapid/ui";
import { Button } from "../../../components/button/button.ts";
import { FormActions, FormField, FormGrid } from "../../../components/form-field/form-field.ts";
import { Form } from "../../../components/form/form.ts";
import { Input } from "../../../components/input/input.ts";
import { Repeater, RepeaterNumber } from "../../../components/repeater/repeater.ts";
import { Select } from "../../../components/select/select.ts";
import { Slider } from "../../../components/slider/slider.ts";
import { caseOf, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

const roles = [
  { value: "member", label: "Member" },
  { value: "admin", label: "Admin" },
  { value: "billing", label: "Billing" },
];

export function entry(_routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "repeater",
    cases: [
      caseOf(
        "invoice lines — Add clones the template row, Remove renumbers the rest; min 1, max 4 (#cat-rp-lines)",
        Repeater({
          id: "cat-rp-lines",
          name: "lines",
          label: "Invoice lines",
          min: 1,
          max: 4,
          labels: {
            add: "Add line",
            row: "Line {n}",
            remove: "Remove line {n}",
            removed: "Line {n} removed",
            min: "An invoice needs at least {min} line.",
            max: "An invoice holds {max} lines at most.",
          },
          rows: [{ desc: "Design sprint", qty: "2", price: "4800" }, { desc: "Workshop day", qty: "1", price: "1500" }],
          row: (index, line) =>
            FormGrid({
              fields: [
                FormField({
                  id: `lines-${index}-desc`,
                  label: "Description",
                  span: 6,
                  control: Input({ id: `lines-${index}-desc`, name: `lines-${index}-desc`, value: line?.desc }),
                }),
                FormField({
                  id: `lines-${index}-qty`,
                  label: "Qty",
                  span: 3,
                  control: Input({
                    id: `lines-${index}-qty`,
                    name: `lines-${index}-qty`,
                    type: "number",
                    min: 1,
                    value: line?.qty ?? "1",
                  }),
                }),
                FormField({
                  id: `lines-${index}-price`,
                  label: "Price",
                  span: 3,
                  control: Input({
                    id: `lines-${index}-price`,
                    name: `lines-${index}-price`,
                    inputmode: "decimal",
                    value: line?.price,
                  }),
                }),
              ],
            }),
        }),
      ),
      caseOf(
        "reorder — move up / down, RepeaterNumber in the label, one unnamed field per row (#cat-rp-steps)",
        Repeater({
          id: "cat-rp-steps",
          name: "steps",
          ariaLabel: "Release steps",
          reorder: true,
          labels: {
            add: "Add step",
            row: "Step {n}",
            remove: "Remove step {n}",
            up: "Move step {n} up",
            down: "Move step {n} down",
            removed: "Step {n} removed",
            moved: "Step {n} moved to position {to}",
          },
          rows: [{ value: "Draft" }, { value: "Review" }, { value: "Publish" }],
          row: (index, step) =>
            FormField({
              id: `steps-${index}`,
              label: html`Step ${RepeaterNumber(index)}`,
              control: Input({ id: `steps-${index}`, name: `steps-${index}`, value: step?.value }),
            }),
        }),
      ),
      caseOf(
        "team invites — starts empty, a Select in every row, max 3 (#cat-rp-invites)",
        Repeater({
          id: "cat-rp-invites",
          name: "invites",
          label: "Invite teammates",
          max: 3,
          labels: {
            add: "Add teammate",
            row: "Teammate {n}",
            remove: "Remove teammate {n}",
            removed: "Teammate {n} removed",
            max: "Three invites at a time.",
          },
          row: (index, invite) =>
            FormGrid({
              fields: [
                FormField({
                  id: `invites-${index}-email`,
                  label: "Email",
                  span: 6,
                  control: Input({
                    id: `invites-${index}-email`,
                    name: `invites-${index}-email`,
                    type: "email",
                    value: invite?.email,
                  }),
                }),
                FormField({
                  id: `invites-${index}-role`,
                  label: "Role",
                  span: 6,
                  control: Select({
                    id: `invites-${index}-role`,
                    name: `invites-${index}-role`,
                    value: invite?.role ?? "member",
                    options: roles,
                    searchable: false,
                  }),
                }),
              ],
            }),
        }),
      ),
      caseOf(
        "in a validated form — a row's fields validate like any other; Enter submits the form, never a row's button (#cat-rp-form)",
        Form({
          id: "cat-rp-form",
          action: "?repeater",
          method: "get",
          validate: true,
          content: html`
            ${Repeater<Record<string, string>>({
              id: "cat-rp-items",
              name: "items",
              label: "Packing list",
              min: 1,
              max: 5,
              reorder: true,
              labels: { add: "Add item", row: "Item {n}", remove: "Remove item {n}", removed: "Item {n} removed" },
              rows: [{}],
              row: (index, item) =>
                FormGrid({
                  fields: [
                    FormField({
                      id: `items-${index}-name`,
                      label: "Item",
                      required: true,
                      span: 6,
                      control: Input({
                        id: `items-${index}-name`,
                        name: `items-${index}-name`,
                        required: true,
                        value: item?.name,
                        messages: { required: "Name the item." },
                      }),
                    }),
                    FormField({
                      id: `items-${index}-qty`,
                      label: "Qty",
                      required: true,
                      span: 6,
                      control: Input({
                        id: `items-${index}-qty`,
                        name: `items-${index}-qty`,
                        type: "number",
                        min: 1,
                        required: true,
                        value: item?.qty ?? "1",
                      }),
                    }),
                  ],
                }),
            })}${FormActions({ content: Button({ label: "Save list", type: "submit" }) })}
          `,
        }),
      ),
      caseOf(
        "shifts — a date, a time and a slider in every row; a row added in the browser sets its pickers up like the rendered ones (#cat-rp-shifts)",
        Repeater<Record<string, string>>({
          id: "cat-rp-shifts",
          name: "shifts",
          label: "Shifts",
          max: 4,
          labels: { add: "Add shift", row: "Shift {n}", remove: "Remove shift {n}", removed: "Shift {n} removed" },
          rows: [{ day: "2026-09-16", start: "09:00", hours: "6" }],
          row: (index, shift) =>
            FormGrid({
              fields: [
                FormField({
                  id: `shifts-${index}-day`,
                  label: "Day",
                  span: 4,
                  control: Input({
                    id: `shifts-${index}-day`,
                    name: `shifts-${index}-day`,
                    type: "date",
                    value: shift?.day,
                  }),
                }),
                FormField({
                  id: `shifts-${index}-start`,
                  label: "Starts",
                  span: 4,
                  control: Input({
                    id: `shifts-${index}-start`,
                    name: `shifts-${index}-start`,
                    type: "time",
                    value: shift?.start ?? "09:00",
                  }),
                }),
                FormField({
                  id: `shifts-${index}-hours`,
                  span: 4,
                  control: Slider({
                    id: `shifts-${index}-hours`,
                    name: `shifts-${index}-hours`,
                    label: "Hours",
                    min: 1,
                    max: 12,
                    value: Number(shift?.hours ?? 8),
                  }),
                }),
              ],
            }),
        }),
      ),
    ],
  };
}
