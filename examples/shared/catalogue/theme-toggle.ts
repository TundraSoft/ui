/** Catalogue cases for components/theme-toggle — see examples/shared/catalogue.ts. */
import { html } from "@tundralibs/rapid/ui";
import { ThemeToggle, type ThemeTransition } from "../../../components/theme-toggle/theme-toggle.ts";
import type { ButtonSize } from "../../../components/button/button.ts";
import { caseOf, caseRow, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

const transitions: ThemeTransition[] = ["fade", "wipe"];
const sizes: ButtonSize[] = ["sm", "md", "lg"];

export function entry(_routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "theme-toggle",
    cases: [
      caseOf(
        "icon only — a moon while light, a sun while dark; aria-pressed while dark mode is on (#cat-theme-toggle-icon)",
        ThemeToggle({ id: "cat-theme-toggle-icon" }),
      ),
      caseOf(
        "text — the words say what a click does; they are the name, so no aria-pressed (#cat-theme-toggle-text)",
        ThemeToggle({ id: "cat-theme-toggle-text", text: true, variant: "outline" }),
      ),
      caseOf(
        "transition fade / wipe",
        caseRow(
          ...transitions.map((transition) =>
            ThemeToggle({ id: `cat-theme-toggle-${transition}`, transition, text: true })
          ),
        ),
      ),
      caseOf(
        "sizes sm / md / lg",
        caseRow(...sizes.map((size) => ThemeToggle({ id: `cat-theme-toggle-${size}`, size }))),
      ),
      caseOf(
        "a hand-written toggle using the same hooks (data-theme-when)",
        html`<button type="button" class="btn btn--outline" data-theme-toggle="next" id="cat-theme-toggle-own"><span
            data-theme-when="light">Go dark</span><span data-theme-when="dark">Go light</span></button>`,
      ),
    ],
  };
}
