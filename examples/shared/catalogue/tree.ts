/** Catalogue cases for components/tree — see examples/shared/catalogue.ts. */
import { html } from "@tundralibs/rapid/ui";
import { Tree, TreeBranch, type TreeNode } from "../../../components/tree/tree.ts";
import { Icon } from "../../../shared/icons.ts";
import { caseOf, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

const folder = Icon("folder", { size: 16 });
const file = Icon("file", { size: 16 });

const files: TreeNode[] = [
  {
    label: "components",
    icon: folder,
    expanded: true,
    children: [
      {
        label: "calendar",
        icon: folder,
        expanded: true,
        children: [
          { label: "calendar.ts", icon: file, href: "#calendar-ts", selected: true },
          { label: "calendar.css", icon: file, href: "#calendar-css" },
          { label: "calendar.js", icon: file, href: "#calendar-js" },
        ],
      },
      {
        label: "tree",
        icon: folder,
        children: [{ label: "tree.ts", icon: file, href: "#tree-ts" }, {
          label: "tree.css",
          icon: file,
          href: "#tree-css",
        }],
      },
      { label: "mod.ts", icon: file, href: "#mod" },
    ],
  },
  {
    label: "docs",
    icon: folder,
    children: [{ label: "UI-Components.md", icon: file, href: "#docs" }],
  },
  { label: "README.md", icon: file, href: "#readme" },
];

const checklist: TreeNode[] = [
  {
    label: "Onboarding",
    expanded: true,
    children: [{ label: "Create workspace" }, {
      label: "Invite team",
      children: [{ label: "Send invites" }, {
        label: "Assign roles",
      }],
    }],
  },
  { label: "Billing", children: [{ label: "Add card" }] },
];

export function entry(_routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "tree",
    cases: [
      caseOf(
        "a file tree — links, icons, one branch collapsed (#cat-tree-files: ↑↓←→ Home End Enter, type-ahead)",
        Tree({ id: "cat-tree-files", ariaLabel: "Files", items: files }),
      ),
      caseOf(
        "no links — rows select, parents toggle on click",
        Tree({ id: "cat-tree-list", ariaLabel: "Checklist", items: checklist }),
      ),
      caseOf(
        "size md, a long badge that gives way to the name, and a lazy branch: its children come from the server on first expand (TreeBranch; #cat-tree-lazy)",
        html`
          <div
            data-demo-runtime>${Tree({
              id: "cat-tree-lazy",
              ariaLabel: "Archive",
              size: "md",
              items: [
                {
                  label: "2026 reports and the very long folder name",
                  icon: folder,
                  badge: "7 here · 40 in all",
                },
                { label: "Older years", icon: folder, action: "/tree/older" },
              ],
            })}<template data-demo-fragment="/tree/older" data-demo-delay="300">${TreeBranch({
              parentId: "cat-tree-lazy-1",
              level: 1,
              items: [{ label: "2025", icon: folder, href: "#" }, { label: "2024", icon: folder, href: "#" }],
            })}</template></div>
        `,
      ),
    ],
  };
}
