/** Usage examples for components/repeater — merged into examples/docs/usage.ts. */
import { html } from "@tundralibs/rapid/ui";
import { Button } from "../../../components/button/button.ts";
import { FormActions, FormField, FormGrid } from "../../../components/form-field/form-field.ts";
import { Form } from "../../../components/form/form.ts";
import { Input } from "../../../components/input/input.ts";
import { Repeater } from "../../../components/repeater/repeater.ts";
import type { UsageExample } from "../usage.ts";

export const usage: Record<string, UsageExample[]> = {
  "components/repeater": [
    {
      title: "Invoice lines in a form",
      note:
        'Every field of a row is named `<name>-<index>-<field>`. Those flat names are what rAPId\'s body parser hands the handler and what `formState()` keeps in `values`, so `rowsFrom(values, "lines")` gives the rows back for the re-render after a failed submit.',
      render: () =>
        Form({
          id: "invoice",
          action: "/invoices",
          content: html`
            ${Repeater({
              id: "lines",
              name: "lines",
              label: "Lines",
              min: 1,
              max: 20,
              labels: { add: "Add line", row: "Line {n}", remove: "Remove line {n}", removed: "Line {n} removed" },
              rows: [{ desc: "Design sprint", qty: "2" }],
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
                      span: 6,
                      control: Input({
                        id: `lines-${index}-qty`,
                        name: `lines-${index}-qty`,
                        type: "number",
                        min: 1,
                        value: line?.qty,
                      }),
                    }),
                  ],
                }),
            })}${FormActions({ content: Button({ label: "Save invoice", type: "submit" }) })}
          `,
        }),
    },
    {
      title: "Phone numbers that can be reordered",
      note:
        "A row with one field can name it `<name>-<index>`; `rowsFrom` reads it as `{ value }`. Without script the buttons post `phones-op` (`add`, `remove:1`, `up:1`, `down:0`): read it with `rowOpFrom`, apply it with `applyRowOp` and render the form again.",
      render: () =>
        Repeater({
          id: "phones",
          name: "phones",
          ariaLabel: "Phone numbers",
          reorder: true,
          max: 3,
          labels: { add: "Add number", row: "Number {n}", remove: "Remove number {n}" },
          rows: [{ value: "+44 20 7946 0958" }],
          row: (index, phone) =>
            Input({
              id: `phones-${index}`,
              name: `phones-${index}`,
              type: "tel",
              value: phone?.value,
              attrs: { "aria-label": "Phone number" },
            }),
        }),
    },
  ],
};
