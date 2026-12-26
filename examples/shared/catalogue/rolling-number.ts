/** Catalogue cases for components/rolling-number — see examples/shared/catalogue.ts. */
import { html } from "@tundralibs/rapid/ui";
import { Badge } from "../../../components/badge/badge.ts";
import { Button } from "../../../components/button/button.ts";
import { RollingNumber } from "../../../components/rolling-number/rolling-number.ts";
import { caseOf, caseRow, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

const PUSH_UP = '{"channel": "cat-rolling", "data": {"value": 128{n}}}';
const PUSH_DOWN = '{"channel": "cat-rolling", "data": {"value": 999}}';

export function entry(_routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "rolling-number",
    cases: [
      caseOf(
        "a count that rolls — pushes on its channel set new values (#cat-rolling, channel cat-rolling)",
        html`<div class="stack stack--sm"><span class="text-semibold">${
          RollingNumber({ id: "cat-rolling", value: 1280, channel: "cat-rolling" })
        }</span>${
          caseRow(
            Button({
              label: "Push a bigger number",
              size: "sm",
              variant: "outline",
              attrs: { "data-demo-event": "rapid:push", "data-demo-detail": PUSH_UP },
            }),
            Button({
              label: "Push 999",
              size: "sm",
              variant: "outline",
              attrs: { "data-demo-event": "rapid:push", "data-demo-detail": PUSH_DOWN },
            }),
          )
        }</div>`,
      ),
      caseOf(
        "effect: odometer — every wheel turns as far as its place travelled: +57 spins the ones for laps while the tens step and the hundreds tick once (#cat-odometer)",
        html`<div class="stack stack--sm"><span class="text-semibold">${
          RollingNumber({ id: "cat-odometer", value: 1280, effect: "odometer" })
        }</span>${
          caseRow(
            ...[["+57", "57"], ["+1,000", "1000"], ["−38", "-38"]].map(([label, add]) =>
              Button({
                label,
                size: "sm",
                variant: "outline",
                attrs: {
                  "data-demo-call": "uiRollingNumber.set",
                  "data-demo-target": "#cat-odometer",
                  "data-demo-add": add,
                },
              })
            ),
          )
        }</div>`,
      ),
      caseOf(
        "formats — currency, percent, in a badge",
        caseRow(
          RollingNumber({ value: 4210.5, format: { style: "currency", currency: "USD" } }),
          RollingNumber({ value: 0.64, format: { style: "percent" } }),
          Badge({ label: RollingNumber({ id: "cat-rolling-badge", value: 12 }), tone: "danger" }),
        ),
      ),
    ],
  };
}
