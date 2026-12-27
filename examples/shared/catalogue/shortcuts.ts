/** Catalogue cases for components/shortcuts — see examples/shared/catalogue.ts. */
import { html } from "@tundralibs/rapid/ui";
import { shortcutAttrs, ShortcutKeys, ShortcutsDialog } from "../../../components/shortcuts/shortcuts.ts";
import { ToastTemplate } from "../../../components/toast/toast.ts";
import { renderAttrs } from "../../../shared/attrs.ts";
import { caseOf, caseRow, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

export function entry(_routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "shortcuts",
    cases: [
      caseOf(
        "press ? anywhere (not in a field) — the list is what the page declares; g then b, x and c really work and toast (#cat-shortcuts-demo)",
        html`
          <div class="stack"
            id="cat-shortcuts-demo">${caseRow(
              html`
                <button type="button" class="btn btn--outline btn--sm" id="cat-shortcuts-open"
                  data-shortcuts-open>Show shortcuts ${ShortcutKeys({
                    keys: "?",
                    attrs: { class: "kbd--sm" },
                  })}</button><a${renderAttrs({
                    class: "btn btn--ghost btn--sm",
                    href: "#cat-shortcuts-board",
                    id: "cat-shortcuts-goto",
                    "data-toast-body": "Went to the board",
                    ...shortcutAttrs({ keys: "g b", group: "Navigation", label: "Go to the board", activate: true }),
                  })}>Go to the board</a><button${renderAttrs({
                    type: "button",
                    class: "btn btn--sm",
                    id: "cat-shortcuts-new",
                    "data-toast-body": "New card",
                    ...shortcutAttrs({ keys: "c", group: "Actions", label: "New card", activate: true }),
                  })}>New card</button><label class="choice"><input${renderAttrs({
                    type: "checkbox",
                    class: "choice__input",
                    id: "cat-shortcuts-done",
                    "data-toast-body": "Ticked the card",
                    ...shortcutAttrs({ keys: "x", group: "Actions", label: "Tick the current card", activate: true }),
                  })}><span class="choice__label">Done</span></label>
              `,
            )}<p class="text-muted" id="cat-shortcuts-board" tabindex="-1">The board: what g then b jumps to.</p><span${renderAttrs(
              {
                hidden: "",
                ...shortcutAttrs({ keys: "j / k", group: "Lists", label: "Next / previous card" }),
              },
            )}></span><span${renderAttrs({
              hidden: "",
              ...shortcutAttrs({ keys: "mod+K", group: "Navigation", label: "Open the palette" }),
            })}></span><span${renderAttrs({
              hidden: "",
              ...shortcutAttrs({ keys: "/", group: "Navigation", label: "Search" }),
            })}></span><span${renderAttrs({
              hidden: "",
              ...shortcutAttrs({ keys: "Shift+Esc", label: "Clear the selection" }),
            })}></span><input class="input" type="text" id="cat-shortcuts-field" aria-label="A field: shortcuts stay quiet while you type here" placeholder="Type here: c, x and ? do nothing">${ShortcutsDialog(
              { id: "cat-shortcuts-dialog" },
            )}${ToastTemplate({
              id: "cat-shortcuts-toast",
              on: "shortcuts:activate",
              from: "#cat-shortcuts-demo",
            })}</div>
        `,
      ),
      caseOf(
        "ShortcutKeys — a key, a chord with mod (⌘ on Apple's platforms, Ctrl elsewhere), a sequence, alternatives, a chord (#cat-shortcut-keys)",
        caseRow(
          html`<span id="cat-shortcut-keys">${ShortcutKeys({ keys: "?" })} ${ShortcutKeys({ keys: "mod+K" })} ${
            ShortcutKeys({ keys: "g b" })
          } ${ShortcutKeys({ keys: "j / k" })} ${ShortcutKeys({ keys: "Ctrl+Shift+P" })}</span>`,
        ),
      ),
      caseOf(
        'ShortcutKeys size: "sm" (a menu row, a palette result) beside "md", the default (#cat-shortcut-sizes)',
        caseRow(
          html`<span id="cat-shortcut-sizes">${ShortcutKeys({ keys: "mod+S", size: "sm" })} ${
            ShortcutKeys({ keys: "mod+S", size: "md" })
          }</span>`,
        ),
      ),
      caseOf(
        "filter: false — a second dialog opened by its own button, the list without the box (#cat-shortcuts-plain)",
        html`${
          caseRow(
            html`<button type="button" class="btn btn--outline btn--sm" data-shortcuts-open="#cat-shortcuts-plain">All shortcuts</button>`,
          )
        }${ShortcutsDialog({ id: "cat-shortcuts-plain", filter: false })}`,
      ),
    ],
  };
}
