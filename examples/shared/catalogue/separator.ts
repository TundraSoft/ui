/** Catalogue cases for components/separator — see examples/shared/catalogue.ts. */
import { html } from "@tundralibs/rapid/ui";
import { Button } from "../../../components/button/button.ts";
import { Separator, type SeparatorOrientation } from "../../../components/separator/separator.ts";
import { caseCopy, caseOf, caseRow, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

const orientations: SeparatorOrientation[] = ["horizontal", "vertical"];

export function entry(_routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "separator",
    cases: [
      caseOf(
        "plain rule — no margin of its own, the parent's gap spaces it (here a .stack)",
        html`<div class="stack">${caseCopy}${Separator({})}${caseCopy}</div>`,
      ),
      caseOf(
        "with a label — the label is also the rule's name (aria-label)",
        html`<div class="stack">${caseCopy}${Separator({ label: "or" })}${caseCopy}</div>`,
      ),
      caseOf(
        "beam — a soft light crosses the rule and the label lights up as it passes, then rests; off under reduced motion (#cat-sep-beam)",
        html`<div class="stack">${caseCopy}${
          Separator({ decorative: true, label: "Today", beam: true, attrs: { id: "cat-sep-beam" } })
        }${caseCopy}</div>`,
      ),
      caseOf(
        "beam on a plain rule (#cat-sep-beam-plain)",
        html`<div class="stack">${caseCopy}${
          Separator({ beam: true, attrs: { id: "cat-sep-beam-plain" } })
        }${caseCopy}</div>`,
      ),
      caseOf(
        "decorative (aria-hidden)",
        html`<div class="stack">${caseCopy}${Separator({ decorative: true, label: "Today" })}${caseCopy}</div>`,
      ),
      ...orientations.map((orientation) =>
        caseOf(
          `orientation ${orientation} · in a toolbar`,
          caseRow(
            Button({ label: "Cut", variant: "ghost", size: "sm" }),
            Button({ label: "Copy", variant: "ghost", size: "sm" }),
            Separator({ orientation }),
            Button({ label: "Paste", variant: "ghost", size: "sm" }),
          ),
        )
      ),
    ],
  };
}
