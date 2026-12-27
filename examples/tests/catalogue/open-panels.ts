/// <reference lib="dom" />
/**
 * Accessibility scans with a panel open. A new kind of panel is one more row in `OPEN_PANELS`.
 */
import { writeTextFile } from "@tundralibs/compat/file";
import type { KeyInput, Page } from "puppeteer-core";
import { closeIsolated, pool } from "../browser.ts";
import { addAxe, axeAllowed, browser, entries, fail, fileOf, isolatedPage, outDir, pause, root } from "./harness.ts";

/* ---------------------------------------------------------------------------
 * decidedOpenPanels: accessibility scans with a panel open.
 * Decisions round (2026-12-25). Owned by one builder. Nothing outside this function changes with it.
 * ------------------------------------------------------------------------- */
/**
 * `true`: a serious or critical finding that axe-allowlist.json does not name
 * fails the suite, as it does for a closed page. `false`: it is only written
 * down (.test-output/catalogue/axe-open.json) and the block fails only for a
 * panel it could not open.
 */
const OPEN_PANEL_AXE_ENFORCE = true;

/** One thing a person does on the way to an open panel. A bare string is a click on that selector. */
type OpenStep = string | { hover: string } | { double: string } | { right: string } | { key: string } | {
  type: string;
};
/**
 * One kind of panel: the page it is on (a component's name, or another demo
 * page's path with the `group` whose turn it runs in), how it opens, and what
 * is on screen once it has. The next panel is one more row.
 */
type OpenPanel = { kind: string; page: string; group?: string; width?: number; open: OpenStep[]; shown: string };

const OPEN_PANELS: OpenPanel[] = [
  /* Dropdown */
  {
    kind: "Dropdown, plain",
    page: "dropdown",
    open: ["[aria-controls=cat-dd-plain-panel]"],
    shown: "#cat-dd-plain-panel",
  },
  {
    kind: "Dropdown, search box",
    page: "dropdown",
    open: ["[aria-controls=cat-dd-long-panel]"],
    shown: "#cat-dd-long-panel",
  },
  {
    kind: "Dropdown, search box, sub-items open",
    page: "dropdown",
    open: ["[aria-controls=cat-dd-long-panel]", "[aria-controls=cat-dd-long-menu-sub-0]"],
    shown: "#cat-dd-long-menu-sub-0",
  },
  {
    kind: "Dropdown, menu items, submenu open",
    page: "dropdown",
    open: ["[aria-controls=cat-dd-items-panel]", "[aria-controls=cat-dd-items-menu-sub-1]"],
    shown: "#cat-dd-items-menu-sub-1",
  },
  /* Select and Combobox */
  { kind: "Select list, plain", page: "select", open: ["#cat-sel-few"], shown: "#cat-sel-few-list" },
  { kind: "Select list, searchable", page: "select", open: ["#cat-sel-long"], shown: "#cat-sel-long-list" },
  {
    kind: "Select list, search with no match",
    page: "select",
    open: ["#cat-sel-long", { type: "zzz" }],
    shown: "#cat-sel-long-list",
  },
  { kind: "Combobox list, single", page: "combobox", open: ["#cat-cb-nocaret"], shown: "#cat-cb-nocaret-list" },
  { kind: "Combobox list, multi", page: "combobox", open: ["#cat-cb-hide"], shown: "#cat-cb-hide-list" },
  {
    kind: "Combobox list, create row",
    page: "combobox",
    open: ["#cat-cb-new", { type: "Quito" }],
    shown: "#cat-cb-new-list [data-combobox-create]",
  },
  {
    kind: "Combobox list, no matches",
    page: "combobox",
    open: ["#cat-cb-nocaret", { type: "zzz" }],
    shown: "#cat-cb-nocaret-list",
  },
  {
    kind: "Combobox create form",
    page: "combobox",
    open: ["[data-combobox-create-panel='#cat-cb-create-create'] [data-combobox-create-open]"],
    shown: "#cat-cb-create-create",
  },
  /* Popover, dialogs, sheets */
  { kind: "Popover", page: "popover", open: ["[data-popover-trigger][aria-controls=gh-card]"], shown: "#gh-card" },
  { kind: "Modal with a form", page: "modal", open: ["[data-modal-open='#cat-modal-3']"], shown: "#cat-modal-3[open]" },
  {
    kind: "Modal with a form, a Select open in it",
    page: "modal",
    open: ["[data-modal-open='#cat-modal-3']", "#cat-modal-sel"],
    shown: "#cat-modal-sel-list",
  },
  { kind: "Confirm dialog", page: "modal", open: ["#cat-confirm-title"], shown: "#confirm-dialog[open]" },
  { kind: "Confirm dialog, type the word", page: "modal", open: ["#cat-confirm-type"], shown: "#confirm-dialog[open]" },
  { kind: "Confirm dialog, hold", page: "modal", open: ["#cat-confirm-hold"], shown: "#confirm-dialog[open]" },
  { kind: "Sheet, side", page: "sheet", open: ["#cat-sheet-end-open"], shown: "#cat-sheet-end[open]" },
  { kind: "Sheet, bottom", page: "sheet", open: ["#cat-sheet-bottom-open"], shown: "#cat-sheet-bottom[open]" },
  {
    kind: "Sheet, a form on a phone",
    page: "sheet",
    width: 390,
    open: ["#cat-sheet-form-open"],
    shown: "#cat-sheet-form[open]",
  },
  {
    kind: "Action sheet",
    page: "action-strip",
    width: 390,
    open: ["[data-action-strip-more]"],
    shown: "#action-sheet[open]",
  },
  {
    kind: "Action strip unfolded",
    page: "action-strip",
    open: ["[aria-controls=cat-as-fold-items]"],
    shown: "#cat-as-fold-items",
  },
  { kind: "Shortcuts dialog", page: "shortcuts", open: ["#cat-shortcuts-open"], shown: "#cat-shortcuts-dialog[open]" },
  { kind: "Lock screen", page: "lock-screen", open: ["[data-lock-now='#cat-lock']"], shown: "#cat-lock[open]" },
  { kind: "Lightbox", page: "lightbox", open: ["#cat-lb-thumb-0"], shown: "#cat-lb[open]" },
  { kind: "Tour step", page: "tour", open: ["#cat-tour-start"], shown: "#cat-tour-1-card" },
  /* Menus and navigation */
  { kind: "Command palette", page: "command", open: ["[data-command-open='#site-palette']"], shown: "#site-palette" },
  {
    kind: "Command palette, no matches",
    page: "command",
    open: ["[data-command-open='#site-palette']", { type: "zzz" }],
    shown: "#site-palette",
  },
  { kind: "Context menu", page: "context-menu", open: [{ right: "#cat-ctx-card" }], shown: "#cat-ctx-menu" },
  {
    kind: "Context menu, choices and a shortcut",
    page: "context-menu",
    open: [{ right: "#cat-ctx-model-card" }],
    shown: "#cat-ctx-model",
  },
  { kind: "Menubar menu", page: "menubar", open: ["#cat-menubar-1-button-0"], shown: "#cat-menubar-1-menu-0" },
  {
    kind: "Menubar menu, submenu open",
    page: "menubar",
    open: ["#cat-menubar-1-button-0", "[aria-controls=cat-menubar-1-menu-0-list-sub-3]"],
    shown: "#cat-menubar-1-menu-0-list-sub-3",
  },
  {
    kind: "Navbar dropdown",
    page: "navbar",
    open: ["[aria-controls=cat-nav-dd-nav-panel-0]"],
    shown: "#cat-nav-dd-nav-panel-0",
  },
  {
    kind: "Navbar mega menu",
    page: "navbar",
    open: ["[aria-controls=cat-nav-mega-nav-panel-0]"],
    shown: "#cat-nav-mega-nav-panel-0",
  },
  {
    kind: "Navbar phone menu",
    page: "navbar",
    width: 390,
    open: ["[aria-controls=cat-nav-dd-nav]"],
    shown: "#cat-nav-dd-nav",
  },
  {
    kind: "Navbar phone menu, a section open",
    page: "navbar",
    width: 390,
    open: ["[aria-controls=cat-nav-mega-nav]", "[aria-controls=cat-nav-mega-nav-panel-0]"],
    shown: "#cat-nav-mega-nav-panel-0",
  },
  {
    kind: "Sidebar drawer",
    page: "sidebar",
    width: 390,
    open: [".layout__drawer-toggle"],
    shown: ".layout__body > .sidebar",
  },
  {
    kind: "Sidebar rail flyout",
    page: "sidebar",
    open: ["[data-collapse='#cat-sb-2']", "[aria-controls=cat-sb-2-menu-sub-2]"],
    shown: "#cat-sb-2 .menu__sublist--flyout",
  },
  {
    kind: "Breadcrumb's folded menu",
    page: "breadcrumb",
    width: 390,
    open: [".breadcrumb__more-button"],
    shown: ".breadcrumb__menu[open] .breadcrumb__menu-list",
  },
  {
    kind: "Rail layout's More sheet",
    page: "frames/rail.html",
    group: "navigation",
    width: 390,
    open: ["[data-sheet-open='#rail-more']"],
    shown: "#rail-more[open]",
  },
  {
    kind: "Docs layout's contents list",
    page: "frames/docs.html",
    group: "navigation",
    width: 390,
    open: [".layout__toc-toggle"],
    shown: "#main-content-toc",
  },
  { kind: "Fab actions", page: "fab", open: ["#cat-fab-dial"], shown: "#cat-fab-dial-menu" },
  /* Pickers */
  { kind: "Date calendar", page: "datepicker", open: ["#cat-dp-1-trigger"], shown: "#cat-dp-1-panel" },
  {
    kind: "Date calendar, range with days off",
    page: "datepicker",
    open: ["#cat-dp-range-trigger"],
    shown: "#cat-dp-range-panel",
  },
  { kind: "Month picker", page: "monthpicker", open: ["#cat-mp-1-trigger"], shown: "#cat-mp-1-panel" },
  { kind: "Year picker", page: "monthpicker", open: ["#cat-yp-lg-trigger"], shown: "#cat-yp-lg-panel" },
  { kind: "Time list", page: "timepicker", open: ["[aria-controls=tp-basic-list]"], shown: "#tp-basic-list" },
  { kind: "Colour panel", page: "color-picker", open: ["#cat-cp-1"], shown: "#cat-cp-1-panel" },
  { kind: "Colour panel with alpha", page: "color-picker", open: ["#cat-cp-alpha"], shown: "#cat-cp-alpha-panel" },
  /* Tips */
  { kind: "Tooltip (data-tip)", page: "tooltip", open: [{ hover: "#cat-tip-row [data-tip]" }], shown: "#ui-tip" },
  { kind: "InfoTip", page: "tooltip", open: [{ hover: "[aria-describedby=cat-tip]" }], shown: "#cat-tip" },
  /* Editor */
  {
    kind: "Editor link form",
    page: "editor",
    open: ["#note-editor [data-editor-cmd=link]"],
    shown: "#note-editor [data-editor-popover]",
  },
  {
    kind: "Editor slash list",
    page: "editor",
    open: ["#cat-ed-suggest-html-editor [data-editor-surface]", { key: "Control+End" }, { key: "Enter" }, {
      type: "/",
    }],
    shown: "#cat-ed-suggest-html-slash",
  },
  {
    kind: "Editor people list",
    page: "editor",
    open: ["#cat-ed-suggest-md", { type: " @" }],
    shown: "#cat-ed-suggest-md-mention",
  },
  {
    kind: "Editor selection toolbar",
    page: "editor",
    open: [{ double: "#cat-ed-bubble-editor [data-editor-surface] p" }],
    shown: "#cat-ed-bubble-editor [data-editor-bubble]",
  },
  /* Data */
  {
    kind: "Row actions, strip",
    page: "data-table",
    open: ["[data-row-actions='#inv-row-INV-2047-strip']"],
    shown: "#inv-row-INV-2047-strip",
  },
  {
    kind: "Row actions, menu",
    page: "data-table",
    open: ["[data-row-actions='#cat-dt-menu-1-menu-panel']"],
    shown: "#cat-dt-menu-1-menu-panel",
  },
  {
    kind: "Table bulk bar",
    page: "data-table",
    open: ["#invoices [data-select-row]"],
    shown: "#invoices [data-bulk-bar]",
  },
  {
    kind: "Table Columns menu",
    page: "data-table",
    open: ["[aria-controls=orders-columns-panel]"],
    shown: "#orders-columns-panel",
  },
  {
    kind: "Kanban Move menu",
    page: "kanban",
    open: ["#cat-kanban-client-card-c1-move-toggle"],
    shown: "#cat-kanban-client-card-c1-move-panel",
  },
  {
    kind: "Card menu",
    page: "card",
    open: ["[aria-controls=cat-card-menu-menu-panel]"],
    shown: "#cat-card-menu-menu-panel",
  },
  {
    kind: "Explorer's phone folder picker",
    page: "explorer",
    width: 390,
    open: ["#cat-explorer-files .explorer__picker-trigger"],
    shown: "#cat-explorer-files .explorer__picker[open] > :not(summary)",
  },
  {
    kind: "Explorer row menu",
    page: "explorer",
    open: ["[aria-controls=cat-explorer-files-act-brand-menu-panel]"],
    shown: "#cat-explorer-files-act-brand-menu-panel",
  },
  /* Messages */
  // The pointer rests on a toast: that stops its clock, which the two scans can outlast.
  {
    kind: "Toast",
    page: "toast",
    open: ["#cat-toast-text", { hover: "#toast-region .toast" }],
    shown: "#toast-region .toast",
  },
  {
    kind: "Undo toast",
    page: "toast",
    open: ["#cat-undo-row-1 button[type=submit]", { hover: "#toast-region .toast" }],
    shown: "#toast-region .toast",
  },
  { kind: "Consent banner", page: "consent", open: [], shown: "#cat-consent-banner" },
  {
    kind: "Inbox popover",
    page: "inbox",
    open: ["[aria-controls=cat-inbox-float-panel]"],
    shown: "#cat-inbox-float-panel",
  },
];

type OpenFinding = {
  page: string;
  panel: string;
  width: number;
  scheme: "light" | "dark";
  rule: string;
  impact: string;
  help: string;
  helpUrl: string;
  target: string;
  html: string;
  /** axe's own words for what it measured. */
  why: string;
  /** Inside what opened, as opposed to the page around it. */
  inPanel: boolean;
  allowlisted: boolean;
};
const openPanelFindings: OpenFinding[] = [];

/**
 * Opens every kind of panel the way a person does and runs the catalogue's
 * axe pass on the whole page with it open, light then dark (the colour scheme
 * changes under the open panel, so each panel is opened once).
 */
export async function decidedOpenPanels(group: string): Promise<void> {
  const rows = OPEN_PANELS.filter((row) => (row.group ?? entries.find((e) => e.name === row.page)?.group) === group);
  if (!rows.length) return;

  /** On screen, and at rest: no enter animation left to run. */
  const settled = (p: Page, shown: string) =>
    p.waitForFunction(
      (sel) => {
        const el = document.querySelector<HTMLElement>(sel);
        if (!el || !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false;
        const box = el.getBoundingClientRect();
        if (!box.width || !box.height || box.right <= 0 || box.left >= innerWidth) return false;
        return document.getAnimations().every((a) =>
          // Longer than any entrance: a spinner, or a toast's countdown.
          a.playState !== "running" || Number(a.effect?.getComputedTiming().endTime) > 2000 ||
          !(a.effect as KeyframeEffect).target?.closest(sel)
        );
      },
      { timeout: 4000, polling: 50 },
      shown,
    );
  /** The first match on screen, centred without the page's smooth scroll, and where a pointer would press it. */
  const reach = async (p: Page, sel: string) => {
    const at = await p.evaluate((s) => {
      const el = [...document.querySelectorAll<HTMLElement>(s)].find((e) => e.getClientRects().length);
      if (!el) return null;
      el.scrollIntoView({ block: "center", behavior: "instant" });
      const box = el.getBoundingClientRect();
      return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    }, sel);
    if (!at) throw new Error(`nothing on screen matches ${sel}`);
    // A scroll closes a menu opened at the pointer: let this one be reported first.
    await pause(60);
    const covered = await p.evaluate(
      ({ x, y }, s) => {
        const hit = document.elementFromPoint(x, y);
        return hit?.closest(s) || hit?.closest("label") ? null : hit?.outerHTML.slice(0, 120) ?? "nothing";
      },
      at,
      sel,
    );
    if (covered) throw new Error(`${sel} is covered by ${covered}`);
    return at;
  };
  const step = async (p: Page, s: OpenStep) => {
    if (typeof s === "string") {
      const at = await reach(p, s);
      await p.mouse.click(at.x, at.y);
    } else if ("hover" in s) {
      const at = await reach(p, s.hover);
      await p.mouse.move(at.x, at.y);
    } else if ("double" in s) {
      const at = await reach(p, s.double);
      await p.mouse.click(at.x, at.y, { count: 2 });
    } else if ("right" in s) {
      const at = await reach(p, s.right);
      await p.mouse.click(at.x, at.y, { button: "right" });
    } else if ("type" in s) await p.keyboard.type(s.type);
    else {
      const [key, ...held] = s.key.split("+").reverse() as KeyInput[];
      for (const k of held) await p.keyboard.down(k);
      await p.keyboard.press(key!);
      for (const k of held) await p.keyboard.up(k);
    }
    await pause();
  };

  await pool(rows, async (row) => {
    const path = row.group ? row.page : fileOf(row.page);
    const width = row.width ?? 1280;
    const p = await isolatedPage(browser);
    try {
      // Lanes are background tabs: focus has to work as it does in front.
      await (await p.createCDPSession()).send("Emulation.setFocusEmulationEnabled", { enabled: true });
      const media = (scheme: string) => p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: scheme }]);
      await media("light");
      await p.setViewport({ width, height: 900, hasTouch: width < 768 });
      await p.goto(`file://${root}/${path}`, { waitUntil: "networkidle0", timeout: 30000 });
      // No colour on its way from light to dark when the scheme changes under the panel.
      await p.addStyleTag({ content: "*, *::before, *::after { transition: none !important; }" });
      for (const s of row.open) await step(p, s);
      await settled(p, row.shown);
      await addAxe(p);

      for (const scheme of ["light", "dark"] as const) {
        await media(scheme);
        await pause(100);
        const found = await p.evaluate(async (shown) => {
          // deno-lint-ignore no-explicit-any
          const result = await (globalThis as any).axe.run(document, {
            preload: false,
            runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
            rules: { "color-contrast": { enabled: true } },
            resultTypes: ["violations"],
            elementRef: true,
          });
          type Node = { target: unknown[]; html: string; failureSummary?: string; element?: Element };
          type Violation = { id: string; impact: string; help: string; helpUrl: string; nodes: Node[] };
          return (result.violations as Violation[]).flatMap((v) =>
            v.nodes.map((n) => ({
              rule: v.id,
              impact: v.impact,
              help: v.help,
              helpUrl: v.helpUrl,
              target: n.target.map(String).join(" "),
              html: n.html,
              why: (n.failureSummary ?? "").replace(/\s+/g, " "),
              inPanel: !!n.element?.closest(shown),
            }))
          );
        }, row.shown);
        // The scan is only worth its name if the panel was still there for it.
        await settled(p, row.shown);
        for (const f of found) {
          const allowlisted = !!axeAllowed(f.rule, f.target);
          openPanelFindings.push({ page: path, panel: row.kind, width, scheme, ...f, allowlisted });
          if (OPEN_PANEL_AXE_ENFORCE && !allowlisted && (f.impact === "serious" || f.impact === "critical")) {
            fail(`${path}: axe with "${row.kind}" open, ${scheme}: ${f.rule} (${f.impact}): ${f.help}: ${f.target}`);
          }
        }
      }
    } catch (e) {
      fail(`${path}: "${row.kind}" could not be opened for its accessibility scan: ${e}`);
    } finally {
      await closeIsolated(p);
    }
  });
  const order = new Map(OPEN_PANELS.map((row, i) => [row.kind, i]));
  openPanelFindings.sort((a, b) => order.get(a.panel)! - order.get(b.panel)!);
  await writeTextFile(`${outDir}/axe-open.json`, JSON.stringify(openPanelFindings, null, 2));
}
