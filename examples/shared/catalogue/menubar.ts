/** Catalogue cases for components/menubar — see examples/shared/catalogue.ts. */
import { Menubar } from "../../../components/menubar/menubar.ts";
import { caseOf, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

export function entry(_routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "menubar",
    cases: [
      caseOf(
        "File · Edit · View · Help — click opens, hover switches while open, ← → ↓ Escape from the keyboard (#cat-menubar-1)",
        Menubar({
          id: "cat-menubar-1",
          ariaLabel: "Editor",
          items: [
            {
              label: "File",
              children: [
                { label: "New", href: "#" },
                { label: "Open…", href: "#" },
                { label: "Save", href: "#" },
                {
                  label: "Export",
                  children: [{ label: "PDF", href: "#" }, { label: "Markdown", href: "#" }],
                },
              ],
            },
            {
              label: "Edit",
              children: [{ label: "Undo", href: "#" }, { label: "Redo", href: "#" }, { label: "Find…", href: "#" }],
            },
            {
              label: "View",
              children: [{ label: "Zoom in", href: "#" }, { label: "Zoom out", href: "#" }, {
                label: "Full screen",
                href: "#",
              }],
            },
            { label: "Window", disabled: true, children: [{ label: "Minimise", href: "#" }] },
            { label: "Help", children: [{ label: "Documentation", href: "#" }, { label: "About", href: "#" }] },
          ],
        }),
      ),
      caseOf(
        "a parent with a page of its own — the submenu's first item is its link (#cat-menubar-page)",
        Menubar({
          id: "cat-menubar-page",
          ariaLabel: "Reports",
          items: [{
            label: "Reports",
            children: [{ label: "Sales", href: "#sales", children: [{ label: "By region", href: "#region" }] }],
          }],
        }),
      ),
      caseOf(
        "many menus — the bar scrolls sideways below 768px instead of wrapping (#cat-menubar-wide)",
        Menubar({
          id: "cat-menubar-wide",
          ariaLabel: "Workspace",
          items: ["File", "Edit", "Selection", "View", "Go", "Run", "Terminal", "Window", "Help"].map((label) => ({
            label,
            children: [{ label: `${label} action one`, href: "#" }, { label: `${label} action two`, href: "#" }],
          })),
        }),
      ),
    ],
  };
}
