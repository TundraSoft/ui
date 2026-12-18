/** Catalogue cases for components/toggle — see examples/shared/catalogue.ts. */
import { Toggle, ToggleGroup, type ToggleSize, type ToggleVariant } from "../../../components/toggle/toggle.ts";
import { Icon } from "../../../shared/icons.ts";
import { caseOf, caseRow, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

const variants: ToggleVariant[] = ["subtle", "outline"];
const sizes: ToggleSize[] = ["sm", "md", "lg"];

export function entry(_routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "toggle",
    cases: [
      ...variants.map((variant) =>
        caseOf(
          `variant ${variant} · off, pressed, disabled, with name + value`,
          caseRow(
            Toggle({ id: `cat-toggle-${variant}-off`, variant, label: "Follow" }),
            Toggle({ id: `cat-toggle-${variant}-on`, variant, label: "Following", pressed: true }),
            Toggle({ id: `cat-toggle-${variant}-disabled`, variant, label: "Disabled", disabled: true }),
            Toggle({
              id: `cat-toggle-${variant}-named`,
              variant,
              label: "Pinned",
              icon: Icon("star", { size: 16 }),
              name: "pinned",
              value: "1",
            }),
          ),
        )
      ),
      ...sizes.map((size) =>
        caseOf(
          `size ${size}`,
          caseRow(
            Toggle({ id: `cat-toggle-size-${size}`, size, label: "Bold", icon: Icon("bold", { size: 16 }) }),
            Toggle({
              id: `cat-toggle-size-${size}-icon`,
              size,
              label: "Italic",
              icon: Icon("italic", { size: 16 }),
              iconOnly: true,
            }),
          ),
        )
      ),
      caseOf(
        "group · subtle, multiple, each with name + value (filters)",
        ToggleGroup({
          id: "cat-toggle-view",
          ariaLabel: "Show",
          items: [
            {
              id: "cat-toggle-view-grid",
              label: "Starred",
              icon: Icon("star", { size: 16 }),
              pressed: true,
              name: "show",
              value: "starred",
            },
            {
              id: "cat-toggle-view-list",
              label: "Shared",
              icon: Icon("list", { size: 16 }),
              name: "show",
              value: "shared",
            },
          ],
        }),
      ),
      caseOf(
        "group · subtle, size sm — the tray is one sm control tall (#cat-toggle-tray-sm)",
        ToggleGroup({
          id: "cat-toggle-tray-sm",
          ariaLabel: "Text style",
          size: "sm",
          items: [
            {
              id: "cat-toggle-tray-sm-b",
              label: "Bold",
              icon: Icon("bold", { size: 14 }),
              iconOnly: true,
              pressed: true,
            },
            { id: "cat-toggle-tray-sm-i", label: "Italic", icon: Icon("italic", { size: 14 }), iconOnly: true },
          ],
        }),
      ),
      caseOf(
        "group · outline, multiple (B / I / U)",
        ToggleGroup({
          id: "cat-toggle-format",
          ariaLabel: "Formatting",
          variant: "outline",
          items: [
            {
              id: "cat-toggle-format-b",
              label: "Bold",
              icon: Icon("bold", { size: 16 }),
              iconOnly: true,
              pressed: true,
            },
            { id: "cat-toggle-format-i", label: "Italic", icon: Icon("italic", { size: 16 }), iconOnly: true },
            { id: "cat-toggle-format-u", label: "Underline", icon: Icon("underline", { size: 16 }), iconOnly: true },
          ],
        }),
      ),
    ],
  };
}
