/** Catalogue cases for components/number-input — see examples/shared/catalogue.ts. */
import { html } from "@tundralibs/rapid/ui";
import { NumberInput } from "../../../components/number-input/number-input.ts";
import { FormField } from "../../../components/form-field/form-field.ts";
import { caseOf, caseRow, type CatalogueEntryInput, type CatalogueState, srLabel } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

const sizes = ["sm", "md", "lg"] as const;
const formats = ["plain", "group"] as const;

export function entry(_routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "number-input",
    cases: [
      caseOf(
        "sizes (#cat-ni-md: steppers, hold to repeat, bounds 0–10)",
        caseRow(
          ...sizes.map((size) =>
            html`
              <div class="cat-narrow">${srLabel(`cat-ni-${size}`, `Quantity (${size})`)}${NumberInput({
                id: `cat-ni-${size}`,
                name: `qty-${size}`,
                size,
                value: 2,
                min: 0,
                max: 10,
              })}</div>
            `
          ),
        ),
      ),
      caseOf(
        "unit, step, format group (thousands separators while not focused — #cat-ni-group)",
        caseRow(
          ...formats.map((format) =>
            html`
              <div class="cat-narrow">${srLabel(`cat-ni-${format}`, `Amount (${format})`)}${NumberInput({
                id: `cat-ni-${format}`,
                name: `amount-${format}`,
                format,
                value: format === "group" ? 125000 : 2.5,
                step: format === "group" ? 500 : 0.5,
                min: 0,
                unit: format === "group" ? "USD" : "kg",
              })}</div>
            `
          ),
        ),
      ),
      caseOf(
        'money: decimals: 2 keeps two places when it shows, steps and is left (#cat-ni-price: 19 → "19.00", + gives "19.50"); a string value keeps its zeros (#cat-ni-string: "19.00")',
        caseRow(
          html`
            <div class="cat-narrow">${FormField({
              id: "cat-ni-price",
              label: "Price",
              control: NumberInput({ id: "cat-ni-price", name: "price", value: 19, step: 0.5, min: 0, decimals: 2 }),
            })}</div>
          `,
          html`
            <div class="cat-narrow">${FormField({
              id: "cat-ni-string",
              label: "Discount",
              control: NumberInput({ id: "cat-ni-string", name: "discount", value: "19.00", step: 0.01, min: 0 }),
            })}</div>
          `,
        ),
      ),
      caseOf(
        "in a FormField; invalid / disabled",
        caseRow(
          html`
            <div class="cat-narrow">${FormField({
              id: "cat-ni-seats",
              label: "Seats",
              help: "Up to 500 per workspace.",
              control: NumberInput({ id: "cat-ni-seats", name: "seats", value: 5, min: 1, max: 500, required: true }),
            })}</div>
          `,
          html`
            <div class="cat-narrow">${FormField({
              id: "cat-ni-invalid",
              label: "Quantity",
              error: "At least 1.",
              control: NumberInput({ id: "cat-ni-invalid", name: "bad", value: 0, min: 1, invalid: true }),
            })}</div>
          `,
          html`
            <div class="cat-narrow">${FormField({
              id: "cat-ni-disabled",
              label: "Locked",
              control: NumberInput({
                id: "cat-ni-disabled",
                name: "off",
                value: 3,
                disabled: true,
              }),
            })}</div>
          `,
        ),
      ),
      caseOf(
        "steps from the value that is there (#cat-ni-step: min 1, step 1000 — 600 and + gives 1600); snap: true keeps the native grid from min (#cat-ni-snap: 600 and + gives 1001); read-only; describedBy and messages",
        caseRow(
          html`
            <div class="cat-narrow">${FormField({
              id: "cat-ni-step",
              label: "Budget",
              help: "Type any amount; − and + move it by 1,000.",
              control: (a) =>
                NumberInput({
                  id: a.id,
                  name: "budget",
                  value: 600,
                  min: 1,
                  max: 100000,
                  step: 1000,
                  describedBy: a.describedBy,
                  messages: { min: "At least 1.", max: "At most 100,000." },
                  inputAttrs: { "data-cat": "budget" },
                }),
            })}</div>
          `,
          html`
            <div class="cat-narrow">${FormField({
              id: "cat-ni-snap",
              label: "Boxes of 1,000 (snap)",
              control: (a) =>
                NumberInput({
                  id: a.id,
                  name: "boxes",
                  value: 600,
                  min: 1,
                  step: 1000,
                  snap: true,
                  describedBy: a.describedBy,
                }),
            })}</div>
          `,
          html`
            <div class="cat-narrow">${FormField({
              id: "cat-ni-ro",
              label: "Seats (read-only)",
              control: (a) =>
                NumberInput({ id: a.id, name: "ro", value: 12, readonly: true, describedBy: a.describedBy }),
            })}</div>
          `,
        ),
      ),
    ],
  };
}
