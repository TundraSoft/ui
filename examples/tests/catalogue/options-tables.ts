/// <reference lib="dom" />
/**
 * Options of the tables and what stands in their rows: a wrapping column, room around two lines, icons that line up,
 * a filter outside the table, an Explorer row's actions in the page's sheet. The row that grows into its page needs
 * two pages over http: ../test-app.ts.
 */
import { type Html, html } from "@tundralibs/rapid/ui";
import type { Page } from "puppeteer-core";
import { ActionSheet } from "../../../components/action-strip/action-strip.ts";
import {
  DataTable,
  type DataTableColumn,
  type DataTableProps,
  RowActions,
} from "../../../components/data-table/data-table.ts";
import { Explorer } from "../../../components/explorer/explorer.ts";
import { bare, check, pause } from "./harness.ts";

type Row = Record<string, unknown> & { id: string };
const long =
  "Two laptops for the new designers, the first one needed before Monday, the second can wait for the next order.";
const table = (columns: DataTableColumn<Row>[], rows: Row[], extra: Partial<DataTableProps<Row>> = {}) =>
  DataTable<Row>({ id: "opt", columns, rows, rowKey: (r) => r.id, ...extra });

async function wrapping(): Promise<void> {
  const columns = (more: Partial<DataTableColumn<Row>>): DataTableColumn<Row>[] => [
    { key: "ref", label: "Ref", pinned: true },
    { key: "note", label: "Note", ...more },
    { key: "sum", label: "Sum" },
  ];
  const rows = [{ id: "1", ref: "R-1", note: `${long} ${long}`, sum: "$1" }, {
    id: "2",
    ref: "R-2",
    note: "Short",
    sum: "$2",
  }];
  const read = (p: Page) =>
    p.evaluate(() => {
      const [first, second] = document.querySelectorAll(".data-table__row");
      const note = first.children[1] as HTMLElement;
      const text = document.createRange();
      text.selectNodeContents(note);
      const box = document.querySelector(".data-table__scroll")!;
      const font = parseFloat(getComputedStyle(document.documentElement).fontSize);
      const cell = note.getBoundingClientRect();
      const words = text.getBoundingClientRect();
      return {
        width: words.width / font,
        column: cell.width / font,
        whole: words.right <= cell.right && words.bottom <= cell.bottom && note.scrollWidth <= note.clientWidth,
        lines: new Set([...text.getClientRects()].map((r) => Math.round(r.top))).size,
        spare: box.scrollWidth - box.clientWidth,
        one: second.getBoundingClientRect().height,
        title: note.title,
        icons: first.querySelector(".data-table__actions")?.getBoundingClientRect().right ?? 0,
        edge: box.getBoundingClientRect().right,
      };
    });
  const actions = {
    rowActions: (r: Row) =>
      RowActions({
        id: `opt-${r.id}`,
        display: "icons",
        ariaLabel: "Actions",
        items: [{ label: "Open", icon: "externalLink", href: "#" }],
      }),
  };
  for (const [width, density] of [[1280, "default"], [820, "compact"]] as const) {
    const p = await bare(table(columns({ wrap: true }), rows, { density, ...actions }), { width });
    const at = await read(p);
    check(
      at.whole && at.lines > 1 && at.column >= 14 && at.width > 20 && at.width <= 28.1 && at.spare <= 0 &&
        at.icons <= at.edge,
      `options: wrap at ${width}, ${density} (${JSON.stringify(at)})`,
    );
    await p.close();
    const f = await bare(table(columns({ wrap: true, fill: true }), rows, { density, ...actions }), { width });
    const filled = await read(f);
    check(
      filled.whole && filled.lines > 1 && filled.width > (width === 1280 ? 40 : 28) && !filled.title &&
        filled.spare <= 0,
      `options: wrap with fill at ${width}, ${density} (${JSON.stringify(filled)})`,
    );
    await f.close();
  }
  // On a phone: a table that scrolls wraps the column too, and in cards the text takes the card's width.
  const phone = await bare(table(columns({ wrap: true }), rows), { width: 390 });
  const narrow = await read(phone);
  check(
    narrow.whole && narrow.lines > 3 && narrow.column < 29,
    `options: wrap in a table that scrolls on a phone (${JSON.stringify(narrow)})`,
  );
  await phone.close();
  const cards = await bare(table(columns({ wrap: true, fill: true }), rows, { responsive: "cards" }), { width: 390 });
  const card = await read(cards);
  check(card.whole && card.lines > 3 && card.spare <= 0, `options: wrap in a phone card (${JSON.stringify(card)})`);
  await cards.close();
}

/** Two lines keep their distance from the row's edges; one line, or a control, is as tall as the row's height. */
async function twoLines(): Promise<void> {
  const columns: DataTableColumn<Row>[] = [
    { key: "name", label: "Name", render: (r) => r.two ? html`${r.name}<br><small>Second line</small>` : `${r.name}` },
    { key: "state", label: "State" },
  ];
  const rows = [{ id: "1", name: "One", state: "Open" }, { id: "2", name: "Two", state: "Open", two: true }];
  for (const [density, touch, height, room] of [["default", false, 34, 4], ["compact", true, 28, 2]] as const) {
    const p = await bare(table(columns, rows, { density }), { touch });
    const at = await p.evaluate(() => {
      const [one, two] = document.querySelectorAll(".data-table__row");
      const cell = two.children[0];
      const text = document.createRange();
      text.selectNodeContents(cell);
      const outer = cell.getBoundingClientRect();
      const inner = text.getBoundingClientRect();
      return {
        one: one.getBoundingClientRect().height,
        above: inner.top - outer.top,
        below: outer.bottom - inner.bottom,
      };
    });
    check(
      Math.abs(at.one - height) < 0.6 && at.above >= room && at.below >= room,
      `options: a row of two lines, ${density}${touch ? ", touch" : ""} (${JSON.stringify(at)})`,
    );
    await p.close();
  }
}

/** The last icon of each row stands under the one above it, and a danger action alone draws no separator. */
async function icons(): Promise<void> {
  const one = [{ label: "Delete", icon: "trash" as const, danger: true, post: "#" }];
  const two = [{ label: "Edit", icon: "edit" as const, href: "#" }, ...one];
  const rows = [{ id: "1", name: "One" }, { id: "2", name: "Two" }];
  for (const dir of ["ltr", "rtl"]) {
    const p = await bare(
      html`<div dir="${dir}">${
        table([{ key: "name", label: "Name" }], rows, {
          rowActions: (r) =>
            RowActions({ id: `opt-${r.id}`, display: "icons", ariaLabel: "Actions", items: r.id === "1" ? one : two }),
        })
      }</div>`,
    );
    const at = await p.evaluate(() =>
      [...document.querySelectorAll(".data-table__row")].map((row) => ({
        x: [...row.querySelectorAll(".action-strip svg")].filter((el) => el.getClientRects().length).at(-1)!
          .getBoundingClientRect().left,
        lines: [...row.querySelectorAll(".action-strip__sep")].filter((el) => el.getClientRects().length).length,
      }))
    );
    check(
      Math.abs(at[0].x - at[1].x) < 0.6 && at[0].lines === 0 && at[1].lines === 1,
      `options: the last icon of a row of one and a row of two, ${dir} (${JSON.stringify(at)})`,
    );
    await p.close();
  }
}

async function outsideFilter(): Promise<void> {
  const page = (filterable: boolean): Html =>
    html`<div data-filter-scope>
      <select id="opt-pick" aria-label="State" data-table-filter data-filter-col="state">
        <option value="">All</option><option value="Open">Open</option>
      </select>${
      table([{ key: "name", label: "Name" }, { key: "state", label: "State", filterable }], [
        { id: "1", name: "Open day", state: "Closed" },
        { id: "2", name: "Two", state: "Open" },
      ])
    }</div>`;
  for (const filterable of [true, false]) {
    const p = await bare(page(filterable));
    const said: string[] = [];
    p.on("console", (m) => m.type() === "warn" && said.push(m.text()));
    for (const value of ["Open", "", "Open"]) await p.select("#opt-pick", value);
    await pause();
    const shown = await p.$$eval(
      ".data-table__row",
      (els) => els.filter((el) => el.getClientRects().length).map((el) => (el as HTMLElement).dataset.rowKey).join(),
    );
    check(
      filterable ? shown === "2" && !said.length : shown === "1,2" && said.length === 1 && said[0].includes('"state"'),
      `options: an outside filter, filterable ${filterable} (rows ${shown}; said ${JSON.stringify(said)})`,
    );
    await p.close();
  }
}

/** The ⋮ of a phone card and of a tile opens the page's sheet; a right-click, and a page without one, the menu. */
async function explorerSheet(): Promise<void> {
  const explorer = (view: "list" | "grid") =>
    Explorer({
      id: "opt-files",
      ariaLabel: "Files",
      view,
      items: [{ kind: "item", id: "1", label: "Plan.pdf", href: "#plan" }],
      actionsDisplay: "icons",
      actions: () => ({
        quick: [{ label: "Copy link", icon: "copy", copy: "https://lnk.test/plan" }],
        menu: [
          { label: "Rename", icon: "edit", href: "#rename" },
          { label: "Delete", icon: "trash", danger: true, post: "#" },
        ],
      }),
    });
  const more = ".explorer__menu [data-row-actions]";
  const state = (p: Page) =>
    p.evaluate(() => {
      const sheet = document.querySelector<HTMLDialogElement>("#action-sheet");
      return {
        sheet: Boolean(sheet?.open),
        rows: [...sheet?.querySelectorAll(".action-sheet__item") ?? []].map((el) =>
          `${el.textContent!.trim()}${el.querySelector("svg") ? "+icon" : ""}`
        ).join(),
        menu: [...document.querySelectorAll(".explorer__menu .dropdown__panel")].some((el) =>
          el.getClientRects().length
        ),
      };
    });
  for (const [view, width] of [["list", 390], ["grid", 1280]] as const) {
    const p = await bare(html`${explorer(view)}${ActionSheet()}`, { width });
    await p.click(more);
    await pause(400);
    const open = await state(p);
    check(
      open.sheet && !open.menu && open.rows === "Copy link+icon,Rename+icon,Delete+icon",
      `options: the ⋮ of an Explorer ${view} at ${width} (${JSON.stringify(open)})`,
    );
    await p.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>(".action-sheet__item")].find((el) =>
        el.textContent!.includes("Rename")
      )?.click()
    );
    await pause(400);
    const after = await p.evaluate(() => location.hash);
    check(after === "#rename" && !(await state(p)).sheet, `options: a pick in the Explorer's sheet (went to ${after})`);
    await p.click(".data-table__row", { button: "right" });
    await pause(400);
    const right = await state(p);
    check(right.menu && !right.sheet, `options: a right-click in an Explorer ${view} (${JSON.stringify(right)})`);
    await p.keyboard.press("Escape");
    await p.close();
  }
  const p = await bare(explorer("list"), { width: 390 });
  await p.click(more);
  await pause(400);
  check((await state(p)).menu, "options: the ⋮ of an Explorer on a page without a sheet opened no menu");
  await p.close();
}

export async function optionsTables(group: string): Promise<void> {
  if (group !== "data") return;
  await wrapping();
  await twoLines();
  await icons();
  await outsideFilter();
  await explorerSheet();
}
