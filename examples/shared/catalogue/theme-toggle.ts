/** Catalogue cases for components/theme-toggle — see examples/shared/catalogue.ts. */
import { html } from "@tundralibs/rapid/ui";
import {
  ThemeChoice,
  type ThemeChoiceValue,
  ThemeToggle,
  type ThemeTransition,
} from "../../../components/theme-toggle/theme-toggle.ts";
import { Dropdown } from "../../../components/dropdown/dropdown.ts";
import { FormField } from "../../../components/form-field/form-field.ts";
import type { ButtonSize } from "../../../components/button/button.ts";
import { caseOf, caseRow, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

const transitions: ThemeTransition[] = ["fade", "wipe"];
const choices: ThemeChoiceValue[] = ["system", "light", "dark"];
const words: Record<ThemeChoiceValue, string> = { system: "System", light: "Light", dark: "Dark" };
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
      caseOf(
        "ThemeChoice — System, Light, Dark; System hands the choice back to the device (#cat-theme-choice)",
        FormField({
          id: "cat-theme-choice",
          label: "Theme",
          help: "Kept in this browser.",
          control: ({ id, labelledBy, describedBy }) => ThemeChoice({ id, labelledBy, describedBy }),
        }),
      ),
      caseOf(
        "ThemeChoice iconOnly, size, transition wipe (#cat-theme-choice-icons)",
        caseRow(
          ...sizes.map((size) =>
            ThemeChoice({
              id: size === "md" ? "cat-theme-choice-icons" : `cat-theme-choice-${size}`,
              iconOnly: true,
              size,
              transition: "wipe",
              ariaLabel: `Theme, ${size}`,
            })
          ),
        ),
      ),
      caseOf(
        "data-theme-set on plain buttons and on a menu's radio items (#cat-theme-set, #cat-theme-menu)",
        caseRow(
          html`<span class="toggle-group" role="group" aria-label="Theme buttons" id="cat-theme-set">${
            choices.map((choice) =>
              html`<button type="button" class="toggle toggle--outline" data-theme-set="${choice}">${
                words[choice]
              }</button>`
            )
          }</span>`,
          Dropdown({
            id: "cat-theme-menu",
            trigger: "Theme",
            items: choices.map((choice) => ({
              label: words[choice],
              checked: choice === "system",
              type: "radio" as const,
              name: "cat-theme",
              attrs: { "data-theme-set": choice },
            })),
          }),
        ),
      ),
    ],
  };
}
