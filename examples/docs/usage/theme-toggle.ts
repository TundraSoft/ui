/** Usage examples for components/theme-toggle — merged into examples/docs/usage.ts. */
import { ThemeToggle } from "../../../components/theme-toggle/theme-toggle.ts";
import type { UsageExample } from "../usage.ts";

export const usage: Record<string, UsageExample[]> = {
  "components/theme-toggle": [
    {
      title: "In a navbar's actions",
      note: "A moon while the page is light, a sun while it is dark; `aria-pressed` says whether dark mode is on.",
      render: () => ThemeToggle(),
    },
    {
      title: "With words that say what a click does, and the wipe",
      render: () => ThemeToggle({ text: true, transition: "wipe", variant: "outline" }),
    },
  ],
};
