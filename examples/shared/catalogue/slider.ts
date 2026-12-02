/** Catalogue cases for components/slider — see examples/shared/catalogue.ts. */
import { type Html, html } from "@tundralibs/rapid/ui";
import { Button } from "../../../components/button/button.ts";
import { FormField } from "../../../components/form-field/form-field.ts";
import { Slider } from "../../../components/slider/slider.ts";
import { caseOf, caseRow, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

/** A column wide enough for a track to read (a slider has no width of its own in a row). */
const col = (content: Html): Html => html`<div class="cat-col">${content}</div>`;

export function entry(_routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "slider",
    cases: [
      caseOf(
        "showValue in a FormField — the field's label names it, the slider shows its value (#cat-sl-field)",
        FormField({
          label: "Position size",
          id: "cat-sl-field",
          control: Slider({
            id: "cat-sl-field",
            name: "size",
            showValue: true,
            min: 0,
            max: 500,
            step: 50,
            value: 150,
            unit: "shares",
            unitOne: "share",
          }),
        }),
      ),
      caseOf(
        "unit / unitOne (#concurrency)",
        Slider({
          id: "concurrency",
          name: "concurrency",
          label: "Concurrency",
          min: 1,
          max: 32,
          value: 12,
          unit: "workers",
          unitOne: "worker",
        }),
      ),
      caseOf(
        "plain / unit / step",
        caseRow(
          Slider({ id: "cat-sl-1", name: "s1", label: "Plain", value: 40 }),
          Slider({
            id: "cat-sl-2",
            name: "s2",
            label: "Workers",
            min: 1,
            max: 32,
            value: 12,
            unit: "workers",
            unitOne: "worker",
          }),
          Slider({ id: "cat-sl-3", name: "s3", label: "Step 5", min: 0, max: 50, step: 5, value: 25 }),
        ),
      ),
      caseOf(
        "scale + format / disabled",
        caseRow(
          Slider({
            id: "cat-sl-4",
            name: "s4",
            label: "Size",
            min: 0,
            max: 3,
            value: 1,
            scale: ["S", "M", "L", "XL"],
            format: (v) => ["Small", "Medium", "Large", "XL"][v],
          }),
          Slider({ id: "cat-sl-5", name: "s5", label: "Disabled", value: 30, disabled: true }),
        ),
      ),
      caseOf(
        "range · two thumbs on one track, posted as price and price_end (#cat-sl-range)",
        col(Slider({ id: "cat-sl-range", name: "price", label: "Price", range: true, value: 20, valueEnd: 80 })),
      ),
      caseOf(
        "range · unit, minGap 5: the thumbs stop five apart (#cat-sl-gap)",
        col(
          Slider({
            id: "cat-sl-gap",
            name: "team",
            label: "Team size",
            range: true,
            min: 1,
            max: 51,
            value: 6,
            valueEnd: 21,
            minGap: 5,
            unit: "people",
            unitOne: "person",
            labels: { from: "Smallest team", to: "Largest team", range: "{from} to {to}" },
          }),
        ),
      ),
      caseOf(
        "range · scale with ticks (#cat-sl-steps)",
        col(
          Slider({
            id: "cat-sl-steps",
            name: "tier",
            label: "Sizes in stock",
            range: true,
            min: 0,
            max: 4,
            value: 1,
            valueEnd: 3,
            scale: ["XS", "S", "M", "L", "XL"],
          }),
        ),
      ),
      caseOf(
        "range · format on first paint, aria-valuetext per thumb (#cat-sl-format)",
        col(
          Slider({
            id: "cat-sl-format",
            name: "budget",
            label: "Budget",
            range: true,
            min: 0,
            max: 1000,
            step: 50,
            value: 200,
            valueEnd: 650,
            format: (v) => `$${v}`,
          }),
        ),
      ),
      caseOf(
        "range · thumbs met at the top and at the bottom: the one that can move takes the press (#cat-sl-top, #cat-sl-bottom)",
        html`<div class="cat-col stack">${
          Slider({ id: "cat-sl-top", name: "top", label: "Both at 100", range: true, value: 100, valueEnd: 100 })
        }${
          Slider({ id: "cat-sl-bottom", name: "bottom", label: "Both at 0", range: true, value: 0, valueEnd: 0 })
        }</div>`,
      ),
      caseOf(
        "range · dir=rtl (#cat-sl-rtl)",
        html`<div class="cat-col" dir="rtl">${
          Slider({
            id: "cat-sl-rtl",
            name: "rtl",
            label: "السعر",
            range: true,
            value: 20,
            valueEnd: 60,
            labels: { from: "من", to: "إلى" },
          })
        }</div>`,
      ),
      caseOf(
        "range · disabled (#cat-sl-off)",
        col(
          Slider({
            id: "cat-sl-off",
            name: "off",
            label: "Locked",
            range: true,
            value: 30,
            valueEnd: 70,
            disabled: true,
          }),
        ),
      ),
      caseOf(
        "range in a FormField · showValue, ariaLabel names the pair, Reset puts both back (#cat-sl-form)",
        html`<form class="cat-col stack" id="cat-sl-form">${
          FormField({
            label: "Delivery window",
            id: "cat-sl-window",
            control: Slider({
              id: "cat-sl-window",
              name: "window",
              range: true,
              showValue: true,
              ariaLabel: "Delivery window",
              min: 8,
              max: 20,
              value: 10,
              valueEnd: 14,
              unit: "h",
              labels: { from: "Earliest", to: "Latest" },
            }),
          })
        }<div>${Button({ label: "Reset", type: "reset", variant: "outline", size: "sm" })}</div></form>`,
      ),
    ],
  };
}
