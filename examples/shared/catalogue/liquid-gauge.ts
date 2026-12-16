/** Catalogue cases for components/liquid-gauge — see examples/shared/catalogue.ts. */
import { html } from "@tundralibs/rapid/ui";
import { Button } from "../../../components/button/button.ts";
import {
  LiquidGauge,
  type LiquidGaugeShape,
  type LiquidGaugeSize,
} from "../../../components/liquid-gauge/liquid-gauge.ts";
import { caseOf, caseRow, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

const shapes: LiquidGaugeShape[] = ["circle", "jug", "drop"];
const sizes: LiquidGaugeSize[] = ["sm", "md", "lg"];

export function entry(_routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "liquid-gauge",
    cases: [
      caseOf(
        "a new value pours in or drains — pushes on its channel (#cat-gauge, channel cat-gauge)",
        html`<div class="stack stack--sm">${
          LiquidGauge({
            id: "cat-gauge",
            value: 64,
            label: "Storage used",
            detail: "6.4 of 10 GB",
            channel: "cat-gauge",
          })
        }${
          caseRow(
            ...[0, 25, 64, 100].map((value) =>
              Button({
                label: `${value}%`,
                size: "sm",
                variant: "outline",
                attrs: {
                  "data-demo-event": "rapid:push",
                  "data-demo-detail": JSON.stringify({
                    channel: "cat-gauge",
                    data: { value, detail: `${value / 10} of 10 GB` },
                  }),
                },
              })
            ),
          )
        }</div>`,
      ),
      caseOf(
        "shapes",
        caseRow(
          ...shapes.map((shape, i) =>
            LiquidGauge({ id: `cat-gauge-${shape}`, value: 30 + i * 25, label: shape, shape })
          ),
        ),
      ),
      caseOf(
        "sizes · max other than 100 with its own spoken value · no percentage",
        caseRow(
          ...sizes.map((size) =>
            LiquidGauge({ id: `cat-gauge-${size}`, value: 7, max: 10, label: `${size}`, size, valueText: "7 of 10 GB" })
          ),
          LiquidGauge({ id: "cat-gauge-novalue", value: 40, label: "Daily goal", hideValue: true }),
        ),
      ),
    ],
  };
}
