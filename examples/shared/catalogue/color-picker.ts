/** Catalogue cases for components/color-picker — see examples/shared/catalogue.ts. */
import { html } from "@tundralibs/rapid/ui";
import { type ColorFormat, ColorPicker } from "../../../components/color-picker/color-picker.ts";
import { FormField } from "../../../components/form-field/form-field.ts";
import { caseOf, caseRow, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

const formats: ColorFormat[] = ["hex", "rgb", "hsl"];
const presets = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#0f172a"];

export function entry(_routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "color-picker",
    cases: [
      caseOf(
        "default — a swatch button opens the panel; the native color input posts (#cat-cp-1)",
        ColorPicker({ id: "cat-cp-1", name: "brand", value: "#3b82f6", presets }),
      ),
      caseOf(
        "sizes sm / lg — the trigger matches an Input of that size (#cat-cp-sm, #cat-cp-lg)",
        caseRow(
          ColorPicker({ id: "cat-cp-sm", name: "csm", value: "#f59e0b", size: "sm" }),
          ColorPicker({ id: "cat-cp-lg", name: "clg", value: "#f59e0b", size: "lg" }),
        ),
      ),
      caseOf(
        "format hex / rgb / hsl — the field and the posted value",
        caseRow(
          ...formats.map((format) =>
            ColorPicker({ id: `cat-cp-${format}`, name: `tone-${format}`, format, value: "#10b981" })
          ),
        ),
      ),
      caseOf(
        "alpha — an alpha slider; the posted value carries it (#rrggbbaa)",
        ColorPicker({ id: "cat-cp-alpha", name: "overlay", value: "#0f172a80", alpha: true, presets }),
      ),
      caseOf(
        "inline — the panel in the flow, always open, in a FormField (#cat-cp-inline)",
        FormField({
          id: "cat-cp-inline-native",
          label: "Accent",
          help: "Contrast is measured against the page surface.",
          control: ColorPicker({
            id: "cat-cp-inline",
            name: "accent",
            value: "#8b5cf6",
            inline: true,
            presets,
            attrs: { class: "cat-field-picker" },
          }),
        }),
      ),
      caseOf(
        "contrastWith + minContrast — a card's two colours: each is measured against the other, and the text is refused under 4.5:1 (#cat-cp-text, #cat-cp-ground)",
        html`<form>${
          caseRow(
            FormField({
              id: "cat-cp-text",
              label: "Card text",
              control: (a) =>
                ColorPicker({
                  ...a,
                  name: "card_text",
                  value: "#1f2937",
                  contrastWith: "#cat-cp-ground",
                  minContrast: 4.5,
                }),
            }),
            FormField({
              id: "cat-cp-ground",
              label: "Card ground",
              control: (a) =>
                ColorPicker({ ...a, name: "card_ground", value: "#fef3c7", contrastWith: "#cat-cp-text", presets }),
            }),
          )
        }</form>`,
      ),
      caseOf(
        "contrastWith a colour — what is printed on white is measured on white, day and night (#cat-cp-print)",
        ColorPicker({
          id: "cat-cp-print",
          name: "print",
          value: "#b45309",
          contrastWith: "#ffffff",
          ariaLabel: "Print colour",
        }),
      ),
      caseOf(
        "disabled",
        html`
          ${ColorPicker({ id: "cat-cp-disabled", name: "frozen", value: "#ef4444", disabled: true })}
        `,
      ),
      caseOf(
        "clearable — a colour that may be left out: empty, and holding one with its × (#cat-cp-clear-empty, #cat-cp-clear)",
        caseRow(
          FormField({
            id: "cat-cp-clear-empty",
            label: "Label colour",
            control: (a) => ColorPicker({ ...a, name: "label_colour", clearable: true, presets }),
          }),
          FormField({
            id: "cat-cp-clear",
            label: "Cover colour",
            control: (a) => ColorPicker({ ...a, name: "cover_colour", value: "#10b981", clearable: true, presets }),
          }),
        ),
      ),
      caseOf(
        "compact — the swatch and the chevron alone, for a toolbar; also clearable (#cat-cp-compact, #cat-cp-compact-clear)",
        caseRow(
          ColorPicker({ id: "cat-cp-compact", name: "ink", value: "#8b5cf6", compact: true, ariaLabel: "Text colour" }),
          ColorPicker({
            id: "cat-cp-compact-clear",
            name: "highlight",
            value: "#f59e0b",
            compact: true,
            clearable: true,
            ariaLabel: "Highlight",
          }),
        ),
      ),
    ],
  };
}
