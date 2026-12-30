/** Catalogue cases for components/tree — see examples/shared/catalogue.ts. */
import { html } from "@tundralibs/rapid/ui";
import { Tree, TreeBranch, type TreeNode } from "../../../components/tree/tree.ts";
import { ComboboxList } from "../../../components/combobox/combobox.ts";
import { CommandList } from "../../../components/command/command.ts";
import { Input } from "../../../components/input/input.ts";
import { ListGroup } from "../../../components/list-group/list-group.ts";
import { Menu } from "../../../components/menu/menu.ts";
import { Navbar } from "../../../components/navbar/navbar.ts";
import { Pagination } from "../../../components/pagination/pagination.ts";
import { TabLinks } from "../../../components/tabs/tabs.ts";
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
          { label: "calendar.ts", icon: file, href: "#calendar-ts", active: true },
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

/** Five levels, each with a count. */
const deep: TreeNode[] = ["Workspace:1240", "Marketing:140", "Creative assets:24", "Summer campaign:5", "Posters:3"]
  .reduceRight<TreeNode[]>((children, item) => {
    const [label, badge] = item.split(":") as [string, string];
    return [{ label, badge, icon: folder, href: "#", expanded: children.length > 0, children }];
  }, []);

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

/** Disabled nodes: a link, a closed branch, an open branch whose children still work. */
const access: TreeNode[] = [
  { label: "Handbook", icon: file, href: "#handbook" },
  { label: "Payroll", icon: folder, href: "#payroll", disabled: true, badge: Icon("lock", { size: 14 }) },
  { label: "Contracts", icon: folder, disabled: true, children: [{ label: "2026", icon: file, href: "#contracts" }] },
  {
    label: "Shared with me",
    icon: folder,
    disabled: true,
    expanded: true,
    children: [{ label: "Roadmap", icon: file, href: "#roadmap" }, { label: "Budget", icon: file, disabled: true }],
  },
  { label: "Archive", icon: file, href: "#archive" },
];

/** One of each row that reads as a control, beside a field, at one density. */
const rows = (density: "compact" | "default" | "comfortable") => {
  const id = `cat-density-${density}`;
  const two = (extra: Record<string, unknown> = {}) => [
    { label: "Invoices", href: "#", active: true, ...extra },
    { label: "Clients", href: "#" },
  ];
  return html`
    <div class="stack" id="${id}" data-density="${density}">
      <p class="text-muted">${density}</p>
      ${Input({ id: `${id}-field`, value: "A field", attrs: { "aria-label": `A field, ${density}` } })}
      <div class="combobox__list cat-listbox" role="listbox" aria-label="Options, ${density}">${ComboboxList({
        id: `${id}-options`,
        options: [{ value: "a", label: "Ada Grant" }, { value: "b", label: "Graham Bell" }],
      })}</div>
      <div role="listbox" aria-label="Commands, ${density}">${CommandList({
        id: `${id}-command`,
        items: [{ label: "New invoice" }, { label: "Open table" }],
      })}</div>
      ${Menu({ id: `${id}-menu`, items: two() })}
      ${Tree({ id: `${id}-tree`, ariaLabel: `Files, ${density}`, items: two() })}
      ${ListGroup({ items: two() })}
      ${TabLinks({ ariaLabel: `Sections, ${density}`, items: two() })}
      ${Pagination({
        ariaLabel: `Pages, ${density}`,
        page: 2,
        totalPages: 3,
        buildHref: () => "#",
      })}
      ${Navbar({ id: `${id}-navbar`, brand: html`Acme`, links: two() })}
    </div>
  `;
};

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
        "disabled nodes — a locked link, a closed branch that cannot open, an open one whose children still work: no click, passed by the arrow keys (#cat-tree-disabled)",
        Tree({ id: "cat-tree-disabled", ariaLabel: "Folders you can open", items: access }),
      ),
      caseOf(
        "data-density compact, default and comfortable — every row that reads as a control moves with the field beside it: list options, results, menu and tree rows, list items, tabs, pages, navbar links (#cat-density-compact, #cat-density-default, #cat-density-comfortable)",
        html`${rows("compact")}${rows("default")}${rows("comfortable")}`,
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
      caseOf(
        "search — keeps what matches and what is above it, opens the branches that hold a match and puts them back once the box is empty; ↓ goes to the first match (#cat-tree-search)",
        Tree({
          id: "cat-tree-search",
          ariaLabel: "Project files",
          items: files,
          search: { placeholder: "Search files…", ariaLabel: "Search project files" },
        }),
      ),
      caseOf(
        "a narrow tree five levels deep — a count is never cut and the name ends in an ellipsis before it (#cat-tree-narrow)",
        html`<div class="cat-tree-narrow">${
          Tree({ id: "cat-tree-narrow", ariaLabel: "Workspace", items: deep })
        }</div>`,
      ),
    ],
  };
}
