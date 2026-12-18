/** Usage examples for components/toggle — merged into examples/docs/usage.ts. */
import { Toggle, ToggleGroup } from "../../../components/toggle/toggle.ts";
import { Icon } from "../../../shared/icons.ts";
import type { UsageExample } from "../usage.ts";

export const usage: Record<string, UsageExample[]> = {
  "components/toggle": [
    {
      title: "Formatting buttons",
      note: "Each toggle is pressed or not on its own; one choice out of several (grid or list view) is a `Segmented`.",
      render: () =>
        ToggleGroup({
          id: "format",
          ariaLabel: "Formatting",
          variant: "outline",
          items: [
            { label: "Bold", icon: Icon("bold", { size: 16 }), iconOnly: true, pressed: true },
            { label: "Italic", icon: Icon("italic", { size: 16 }), iconOnly: true },
            { label: "Underline", icon: Icon("underline", { size: 16 }), iconOnly: true },
          ],
        }),
    },
    {
      title: "A single toggle with a visible label",
      note: "Listen for `toggle:change` (`detail.pressed`) to react without a form.",
      render: () =>
        Toggle({ id: "watch", label: "Watching", icon: Icon("eye", { size: 16 }), variant: "outline", pressed: true }),
    },
  ],
};
