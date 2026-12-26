/** Usage examples for components/shortcuts — merged into examples/docs/usage.ts. */
import { html } from "@tundralibs/rapid/ui";
import { shortcutAttrs, ShortcutKeys, ShortcutsDialog } from "../../../components/shortcuts/shortcuts.ts";
import { Button } from "../../../components/button/button.ts";
import { renderAttrs } from "../../../shared/attrs.ts";
import type { UsageExample } from "../usage.ts";

export const usage: Record<string, UsageExample[]> = {
  "components/shortcuts": [
    {
      title: "Declare shortcuts where they live, list them on ?",
      note:
        "Render the dialog once per page (`createCoreTemplate({ shortcutsDialog: true })` does). `activate` makes the keys press the element; without it the shortcut is only listed, for keys a script of yours handles.",
      render: () =>
        html`<a${
          renderAttrs({
            href: "/board",
            ...shortcutAttrs({ keys: "g b", group: "Navigation", label: "Go to the board", activate: true }),
          })
        }>Board</a>${
          Button({
            label: "New card",
            attrs: shortcutAttrs({ keys: "c", group: "Cards", label: "New card", activate: true }),
          })
        }${ShortcutsDialog()}`,
    },
    {
      title: "Keys drawn the dialog's way, anywhere",
      note: "`mod` is the platform's command key: ⌘ on Apple's platforms, Ctrl elsewhere (and without the script).",
      render: () =>
        html`<button type="button" class="btn btn--ghost" data-shortcuts-open>Shortcuts ${
          ShortcutKeys({ keys: "?" })
        }</button> ${ShortcutKeys({ keys: "mod+K" })} ${ShortcutKeys({ keys: "j / k" })}`,
    },
  ],
};
