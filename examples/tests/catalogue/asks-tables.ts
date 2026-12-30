/// <reference lib="dom" />
/**
 * Tables, lists and what holds them, as downstream apps found them: a filter over a grouped table, totals under columns
 * that hide by width, bars that start on one line, a list's corners, a wide table in a `Collapsible`, the weight of a
 * card's second line, a heatmap's one hue, a filtered list of links, a flush list in a card, an inline `Empty` on a phone,
 * and the soft status grounds on a contrast band.
 */
import { type Html, html } from "@tundralibs/rapid/ui";
import type { Page } from "puppeteer-core";
import { Alert } from "../../../components/alert/alert.ts";
import { Badge } from "../../../components/badge/badge.ts";
import { Button } from "../../../components/button/button.ts";
import { Card } from "../../../components/card/card.ts";
import { Chart } from "../../../components/chart/chart.ts";
import { Choice } from "../../../components/choice/choice.ts";
import { Accordion, Collapsible } from "../../../components/collapsible/collapsible.ts";
import { DataTable, type DataTableColumn, type DataTableProps } from "../../../components/data-table/data-table.ts";
import { Dropdown } from "../../../components/dropdown/dropdown.ts";
import { Empty } from "../../../components/empty/empty.ts";
import { ListGroup, type ListGroupItem } from "../../../components/list-group/list-group.ts";
import { Timeline } from "../../../components/timeline/timeline.ts";
import { bare, check, pause } from "./harness.ts";

type Row = Record<string, unknown> & { id: string; name: string; team: string };
const people: Row[] = [
  { id: "1", name: "Ada", team: "Design", plan: "Team", seats: 4, spend: 120 },
  { id: "2", name: "Ben", team: "Design", plan: "Free", seats: 1, spend: 0 },
  { id: "3", name: "Cleo", team: "Support", plan: "Team", seats: 6, spend: 1234567 },
  { id: "4", name: "Dev", team: "Support", plan: "Trial", seats: 2, spend: 30 },
];
const names: DataTableColumn<Row>[] = [{ key: "name", label: "Name" }, { key: "plan", label: "Plan" }];
const table = (more: Partial<DataTableProps<Row>> = {}): Html =>
  DataTable<Row>({ id: "ask", columns: names, rows: people, rowKey: (r) => r.id, ...more });

/** What a person sees of the table: a heading as `# Design`, a subtotal as `= 2`, a row as its name. */
const seen = (p: Page) =>
  p.evaluate(() =>
    [...document.querySelectorAll<HTMLTableRowElement>("#ask tbody tr")].filter((tr) => tr.getClientRects().length).map(
      (tr) => {
        const text = (tr.querySelector(".data-table__group-label") ?? tr.cells[0]).textContent!.trim();
        return tr.matches(".data-table__group")
          ? `# ${text}`
          : tr.matches(".data-table__subtotal")
          ? `= ${text}`
          : text;
      },
    ).join(", ")
  );

async function groupedFilter(): Promise<void> {
  const scope = (body: Html) =>
    html`
      <div
        data-filter-scope><input data-table-search aria-label="Search">${body}<p data-filter-empty hidden>None</p></div>
    `;
  const search = async (p: Page, text: string) => {
    await p.click("[data-table-search]", { count: 3 });
    await p.keyboard.press("Backspace");
    if (text) await p.keyboard.type(text);
  };
  /** Replaces a row, or adds one after it, as the runtime does it: the new markup, then the event on what arrived. */
  const swap = (p: Page, key: string, name: string, how: "outer" | "after") =>
    p.evaluate(
      (key, name, how) => {
        const row = document.querySelector<HTMLTableRowElement>(`[data-row-key="${key}"]`)!;
        const fresh = row.cloneNode(true) as HTMLTableRowElement;
        fresh.hidden = false;
        fresh.cells[0].textContent = name;
        if (how === "outer") row.replaceWith(fresh);
        else {
          fresh.dataset.rowKey = `${key}b`;
          row.after(fresh);
        }
        fresh.dispatchEvent(new CustomEvent("rapid:swapped", { bubbles: true, detail: { swap: how } }));
      },
      key,
      name,
      how,
    );
  const groupings = {
    "plain headings": { rowGroup: (r: Row) => r.team },
    sections: {
      rowGroup: (r: Row) => r.team,
      groups: { collapsible: true, subtotal: (rows: readonly Row[]) => ({ plan: rows.length }) },
    },
  };
  for (const [name, more] of Object.entries(groupings)) {
    const sum = name === "sections" ? ", = Subtotal" : "";
    for (const responsive of ["scroll", "cards"] as const) {
      const width = responsive === "cards" ? 390 : 1000;
      const p = await bare(scope(table({ ...more, responsive })), { width });
      await p.evaluate(() =>
        document.addEventListener("filter:applied", (e) => {
          document.body.dataset.count = JSON.stringify((e as CustomEvent).detail);
        })
      );
      const at = async (what: string, wanted: string, visible: number, total = 4) => {
        const [shows, count] = [await seen(p), await p.evaluate(() => document.body.dataset.count)];
        const same = JSON.stringify({ visible, total });
        check(shows === wanted && count === same, `asks: ${name}, ${responsive}, ${what}: ${shows}; ${count}`);
      };
      await search(p, "cleo");
      await at("a group without a match", `# Support, Cleo${sum}`, 1);
      // The words of a heading are not a row's: nothing matches, and no heading stands alone.
      await search(p, "design");
      await at("a heading's own words", "", 0);
      check(
        await p.$eval("[data-filter-empty]", (el) => !(el as HTMLElement).hidden),
        `asks: ${name}: no "none" text when none match`,
      );
      await search(p, "dev");
      await swap(p, "2", "Devi", "outer");
      await at("a row that now matches", `# Design, Devi${sum}, # Support, Dev${sum}`, 2);
      await swap(p, "2", "Ben", "outer");
      await at("a row that no longer matches", `# Support, Dev${sum}`, 1);
      await swap(p, "1", "Devon", "after");
      await at("a new row", `# Design, Devon${sum}, # Support, Dev${sum}`, 2, 5);
      await search(p, "");
      await at("an emptied box", `# Design, Ada, Devon, Ben${sum}, # Support, Cleo, Dev${sum}`, 5, 5);
      await p.close();
    }
  }
  // A folded section: a filter does not open it, and opening it does not lose the filter.
  const p = await bare(scope(table({
    rowGroup: (r) => r.team,
    groups: { collapsible: true, collapsed: (team) => team === "Support" },
  })));
  await search(p, "cleo");
  const folded = await seen(p);
  await p.click("[data-group='Support'] [data-group-toggle]");
  const open = await seen(p);
  await search(p, "ada");
  const other = await seen(p);
  await search(p, "dev");
  const back = await seen(p);
  await p.click("[data-group='Support'] [data-group-toggle]");
  await search(p, "");
  const all = await seen(p);
  check(
    folded === "# Support" && open === "# Support, Cleo" && other === "# Design, Ada" && back === "# Support, Dev" &&
      all === "# Design, Ada, Ben, # Support",
    `asks: a filter over a folded section (${JSON.stringify({ folded, open, other, back, all })})`,
  );
  await p.close();
}

/** A group's count follows the filter, in the table's own words. */
async function groupCounts(): Promise<void> {
  const own = { groupCountOne: "1 person", groupCountOther: "{n} people" };
  for (const [labels, one, two] of [[undefined, "1 row", "2 rows"], [own, "1 person", "2 people"]] as const) {
    const grouped = table({
      labels,
      rowGroup: (r) => r.team,
      groups: { count: true, collapsible: true, collapsed: (team) => team === "Support" },
    });
    const p = await bare(
      html`<div data-filter-scope><input data-table-search aria-label="Search">${grouped}</div>`,
    );
    const counts = () =>
      p.$$eval(
        ".data-table__group-count",
        (els) => els.filter((el) => el.getClientRects().length).map((el) => el.textContent!.trim()).join(),
      );
    const said = [await counts()];
    for (const text of ["cleo", "e", ""]) {
      await p.click("[data-table-search]", { count: 3 });
      await p.keyboard.press("Backspace");
      if (text) await p.keyboard.type(text);
      said.push(await counts());
    }
    // "e" is in Ben, in Cleo and Dev, and in the plans Free and Team of the first two.
    check(
      said.join(" | ") === [`${two},${two}`, one, `${two},${two}`, `${two},${two}`].join(" | "),
      `asks: a group's count under a filter (${said.join(" | ")})`,
    );
    await p.close();
  }
}

async function totalsByWidth(): Promise<void> {
  const hide = (cls: string) => ({ headAttrs: { class: cls }, cellAttrs: { class: cls } });
  const columns: DataTableColumn<Row>[] = [
    { key: "name", label: "Name" },
    { key: "team", label: "Team", ...hide("hide-lg") },
    { key: "plan", label: "Plan", headAttrs: { class: "hide-md" }, cellAttrs: () => ({ class: "hide-md" }) },
    { key: "seats", label: "Seats", numeric: true, ...hide("hide-sm") },
    { key: "spend", label: "Spend", numeric: true },
  ];
  const totals = { team: "2 teams", plan: "3 plans", seats: 13, spend: 1234717 };
  const shown = {
    1280: "Name,Team,Plan,Seats,Spend",
    900: "Name,Plan,Seats,Spend",
    700: "Name,Seats,Spend",
    390: "Name,Spend",
  };
  const read = (p: Page) =>
    p.evaluate(() => {
      const on = (cells: Iterable<HTMLElement>) => [...cells].filter((c) => c.getClientRects().length);
      const heads = on(document.querySelectorAll<HTMLElement>("#ask thead tr:first-child > *"));
      const edges = (cells: HTMLElement[]) =>
        cells.map((c) => {
          const { left, right } = c.getBoundingClientRect();
          return `${Math.round(left)}–${Math.round(right)}`;
        }).join(" ");
      const sums = [...document.querySelectorAll<HTMLTableRowElement>("#ask .data-table__subtotal")];
      const first = on(
        document.querySelector("#ask .data-table__row")!.querySelectorAll<HTMLElement>("td[data-label]"),
      );
      return {
        heads: heads.map((h) => h.textContent!.trim()).filter((t) =>
          t && !["Select all rows", "Details", "Actions"].includes(t)
        ).join(),
        edges: edges(heads),
        off: sums.map((tr) => edges(on(tr.cells))).filter((e) => e !== edges(heads)),
        rows: sums.length,
        // No empty column left over at the end from a cell that spans them all.
        gap: Math.round(
          document.querySelector(".data-table__table")!.getBoundingClientRect()[
            document.dir === "rtl" ? "left" : "right"
          ] - heads.at(-1)!.getBoundingClientRect()[document.dir === "rtl" ? "left" : "right"],
        ),
        // Cards: the labels a total is drawn with, and the labels of a card.
        labels: sums.map((tr) => on(tr.cells).map((c) => c.dataset.label).filter(Boolean).join()),
        card: first.map((c) => c.dataset.label).join(),
      };
    });
  const parts: [string, Partial<DataTableProps<Row>>][] = [
    ["totals", { totals }],
    ["groups", {
      totals,
      selectable: true,
      rowGroup: (r) => `${r.team}, with a heading much longer than its columns are wide on a phone`,
      groups: { collapsible: true, subtotal: () => totals },
      rowDetail: () => html`<p>Detail</p>`,
      rowActions: () => html`<button type="button" class="btn btn--sm">Go</button>`,
    }],
  ];
  for (const [name, more] of parts) {
    for (const dir of ["ltr", "rtl"]) {
      const p = await bare(table({ columns, ...more }), { root: `dir="${dir}"` });
      for (const [width, wanted] of Object.entries(shown)) {
        await p.setViewport({ width: Number(width), height: 800 });
        const at = await read(p);
        check(
          at.heads === wanted && at.off.length === 0 && at.rows > 0 && at.gap === 0,
          `asks: ${name} at ${width}, ${dir} (${JSON.stringify(at)})`,
        );
      }
      await p.close();
    }
    const cards = await bare(table({ columns, responsive: "cards", ...more }));
    for (const [width, wanted] of Object.entries(shown)) {
      await cards.setViewport({ width: Number(width), height: 800 });
      const at = await read(cards);
      const values = wanted.replace("Name,", "");
      check(
        Number(width) >= 768
          ? at.heads === wanted && at.off.length === 0
          : at.labels.every((l) => l === values) && at.card === `Name,${values}`,
        `asks: ${name} in cards at ${width} (${JSON.stringify(at)})`,
      );
    }
    await cards.close();
  }
  // The Columns menu on top: a column switched off and on again, beside one hidden by width.
  const p = await bare(table({ columns, totals, columnToggle: true }), { width: 700 });
  const flip = (key: string) => p.$eval(`[data-col-toggle="${key}"]`, (box) => (box as HTMLInputElement).click());
  await flip("seats");
  const off = await read(p);
  await flip("seats");
  const on = await read(p);
  check(
    off.heads === "Name,Spend" && !off.off.length && !off.gap && on.heads === "Name,Seats,Spend" && !on.off.length,
    `asks: totals with the Columns menu (${JSON.stringify({ off, on })})`,
  );
  await p.close();
}

/** Every bar of a column starts on one line, however long the largest figure is. */
async function bars(): Promise<void> {
  const chart = (format?: (n: number) => string): DataTableColumn<Row>[] => [
    { key: "name", label: "Name" },
    { key: "spend", label: "Spend", numeric: true, chart: { type: "bar", format } },
  ];
  const long = (n: number) => `$${n.toLocaleString("en-US")}.00 a year`;
  for (
    const [name, columns, width] of [
      ["seven digits", chart(), 1000],
      ["over sixteen characters", chart(long), 1000],
      ["cards", chart(), 390],
    ] as const
  ) {
    for (const dir of ["ltr", "rtl"]) {
      const p = await bare(table({ columns: [...columns], responsive: "cards" }), { width, root: `dir="${dir}"` });
      const at = await p.$$eval(".data-table__chart--bar", (all) =>
        all.map((el) => {
          const value = el.querySelector(".data-table__chart-value")!;
          const text = document.createRange();
          text.selectNodeContents(value);
          return {
            bar: Math.round(el.querySelector("svg")!.getBoundingClientRect().left),
            lines: new Set([...text.getClientRects()].map((r) => Math.round(r.top))).size,
          };
        }));
      const same = new Set(at.map((b) => b.bar)).size === 1;
      check(
        at.length === 4 && at.every((b) => b.lines === 1) && (same || name === "over sixteen characters"),
        `asks: bars, ${name}, ${dir} (${JSON.stringify(at)})`,
      );
      await p.close();
    }
  }
}

/** The frame's corners belong to the first and the last row, whatever the rows are. */
async function listCorners(): Promise<void> {
  const labels = ["One", "Two", "Three"];
  const kinds: Record<string, Omit<ListGroupItem, "label">> = {
    plain: {},
    link: { href: "#" },
    button: { action: true },
    actions: { href: "#", actions: html`<button type="button">Go</button>` },
    dismissible: { dismissible: true },
  };
  const lists: Record<string, Html> = {};
  for (const [kind, more] of Object.entries(kinds)) {
    const items = labels.map((label) => ({ label, ...more }));
    lists[kind] = ListGroup({ items });
    lists[`${kind}, one row`] = ListGroup({ items: items.slice(0, 1) });
    lists[`${kind}, flush`] = Card({ title: "Card", body: ListGroup({ items, variant: "flush" }) });
  }
  const p = await bare(html`<div class="stack">${Object.values(lists)}</div>`);
  const read = await p.$$eval(".list-group", (all) =>
    all.map((list) => {
      const corners = (el: Element) => {
        const s = getComputedStyle(el);
        return [s.borderTopLeftRadius, s.borderTopRightRadius, s.borderBottomRightRadius, s.borderBottomLeftRadius]
          .map((r) => (parseFloat(r) ? 1 : 0)).join("");
      };
      return [...list.children].map((li) => {
        const item = li.matches(".list-group__item") ? li : li.querySelector(":scope > .list-group__item");
        return item ? `${corners(li)}/${corners(item)}` : corners(li);
      });
    }));
  Object.keys(lists).forEach((name, i) => {
    const rows = read[i].map((one) => one.split("/"));
    const wanted = name.includes("flush")
      ? ["0000", "0000", "0000"]
      : name.includes("one row")
      ? ["1111"]
      : ["1100", "0000", "0011"];
    check(
      rows.length === wanted.length && rows.every((row, n) => row.every((r) => r === wanted[n])),
      `asks: corners of a list, ${name} (${read[i].join()}, wanted ${wanted.join()})`,
    );
  });
  await p.close();
}

/** A filter hides whole rows of links and buttons, and what is left has the frame's corners and no line of a row that went. */
async function listFilter(): Promise<void> {
  const kinds: Record<string, Omit<ListGroupItem, "label">> = {
    plain: {},
    link: { href: "#" },
    button: { action: true },
    actions: { href: "#", actions: html`<button type="button">Go</button>` },
    dismissible: { href: "#", dismissible: true },
  };
  const items = (more: Omit<ListGroupItem, "label">) =>
    ["One", "Two", "Three"].map((label) => ({ label, ...more, attrs: { "data-filter-item": "", class: "mine" } }));
  const p = await bare(html`
    <div data-filter-scope><input data-table-search aria-label="Search">${Object.values(kinds).map((more) =>
      ListGroup({ items: items(more) })
    )}</div>
  `);
  await p.type("[data-table-search]", "two");
  await pause(200);
  const left = await p.$$eval(
    ".list-group",
    (all) =>
      all.map((list) =>
        [...list.children].filter((li) => li.getClientRects().length).map((li) => {
          const s = getComputedStyle(li);
          return `${li.textContent!.includes("Two")} ${s.borderTopWidth} ${parseFloat(s.borderTopLeftRadius) > 0} ${
            parseFloat(s.borderBottomLeftRadius) > 0
          }`;
        }).join("; ")
      ),
  );
  Object.keys(kinds).forEach((kind, i) =>
    check(
      left[i] === "true 0px true true",
      `asks: a filtered list, ${kind} (${left[i]}, wanted one row, no line, round)`,
    )
  );
  await p.close();
}

/** In a card's flush body a marked first or last row follows the card's corners; the rows' side padding is a knob. */
async function listInCard(): Promise<void> {
  const list = ListGroup({ variant: "flush", items: [{ label: "One", href: "#", active: true }, { label: "Two" }] });
  const cards = [
    Card({ flush: true, body: list }),
    Card({ flush: true, title: "Card", body: list }),
    Card({ flush: true, body: list, footer: html`Foot` }),
  ];
  const p = await bare(html`
    <div class="stack">${cards}</div>
    <div id="knob">${list}</div>
  `);
  await p.addStyleTag({ content: "#knob { --list-group-padding-inline: 0px }" });
  const read = await p.$$eval(".card .list-group", (all) =>
    all.map((list) => {
      const on = (el: Element, side: "Top" | "Bottom") => parseFloat(getComputedStyle(el)[`border${side}LeftRadius`]);
      const rows = [...list.querySelectorAll(".list-group__item")];
      return [on(rows[0], "Top"), on(rows[1], "Bottom"), on(list.closest(".card")!, "Top") - 1].join();
    }));
  const [, , inner] = read[0].split(",").map(Number);
  check(
    inner > 0 &&
      read.join(" | ") === [`${inner},${inner},${inner}`, `0,${inner},${inner}`, `${inner},0,${inner}`].join(" | "),
    `asks: a flush list's corners in a card, with a header, with a footer (${read.join(" | ")})`,
  );
  const padding = await p.$eval("#knob .list-group__item", (el) => getComputedStyle(el).paddingInlineStart);
  check(padding === "0px", `asks: --list-group-padding-inline is not read (${padding})`);
  await p.close();
}

/** An inline Empty keeps a line of words: its button goes under them where the row is narrow. */
async function inlineEmpty(): Promise<void> {
  const empty = Empty({
    id: "e",
    variant: "inline",
    icon: "search",
    title: "No links match this filter",
    text: "Try another word, or clear the filter.",
    actions: Button({ label: "Clear every filter there is" }),
  });
  for (const width of [390, 900]) {
    const p = await bare(empty, { width });
    const at = await p.evaluate(() => {
      const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
      const [icon, body, action] = [".empty__icon", ".empty__body", ".empty__actions"].map(box);
      return {
        words: body.width,
        beside: icon.right <= body.left && icon.bottom > body.top,
        under: action.top >= body.bottom,
        over: document.documentElement.scrollWidth - innerWidth,
      };
    });
    check(
      at.words >= 192 && at.beside && at.under === (width === 390) && at.over <= 0,
      `asks: an inline Empty at ${width}px (${JSON.stringify(at)})`,
    );
    await p.close();
  }
}

/** On a contrast band a status mark, a badge and an alert's words stand out from their soft ground, day and night. */
async function softOnInverse(): Promise<void> {
  const tones = ["success", "warning", "danger", "info"] as const;
  const p = await bare(html`
    <div data-ground="inverse" id="band">
      ${Timeline({ items: tones.map((tone) => ({ title: tone, tone, icon: "check" })) })}
      ${tones.map((tone) => Badge({ label: tone, tone }))}
      ${tones.map((tone) =>
        Alert({ tone, body: Choice({ type: "checkbox", id: `c-${tone}`, name: tone, label: "I understand" }) })
      )}
    </div>
  `);
  for (const theme of ["light", "dark"]) {
    await p.evaluate((theme) => {
      document.documentElement.dataset.theme = theme;
    }, theme);
    await pause(500);
    const low = await p.evaluate(() => {
      const pen = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", {
        willReadFrequently: true,
      })!;
      const light = (color: string) => {
        pen.clearRect(0, 0, 1, 1);
        pen.fillStyle = color;
        pen.fillRect(0, 0, 1, 1);
        const [r, g, b, a] = pen.getImageData(0, 0, 1, 1).data;
        const [x, y, z] = [r, g, b].map((v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
        return a < 250 ? null : 0.2126 * x + 0.7152 * y + 0.0722 * z;
      };
      const ground = (el: Element | null): number => {
        for (; el; el = el.parentElement) {
          const on = light(getComputedStyle(el).backgroundColor);
          if (on !== null) return on;
        }
        return 1;
      };
      const all = document.querySelectorAll("#band :is(.timeline__marker, .badge, .choice__label, .alert__icon)");
      const seen = [...all].map((el) => {
        const [a, b] = [light(getComputedStyle(el).color) ?? 0, ground(el)].sort((x, y) => y - x);
        return { name: `${el.className} ${el.textContent!.trim()}`, ratio: (a + 0.05) / (b + 0.05) };
      });
      return { count: seen.length, low: seen.filter((one) => one.ratio < 4.5) };
    });
    check(low.count === 16 && !low.low.length, `asks: soft grounds on a band, ${theme} page (${JSON.stringify(low)})`);
  }
  await p.close();
}

async function wideInCollapsible(): Promise<void> {
  const columns = Array.from({ length: 12 }, (_, i): DataTableColumn<Row> => ({
    key: `c${i}`,
    label: `Column ${i}`,
    render: () => "A longer value",
  }));
  const content = html`${
    Dropdown({
      id: "ask-menu",
      trigger: "Menu",
      searchable: false,
      content: html`<ul class="menu__list">${
        Array.from({ length: 8 }, (_, i) => html`<li><a class="menu__link" href="#">Item ${String(i)}</a></li>`)
      }</ul>`,
    })
  }${table({ columns, rows: people.slice(0, 1) })}`;
  for (
    const [name, body, row] of [
      ["Collapsible", Collapsible({ id: "ask-row", title: "Row", content, open: true }), "#ask-row"],
      ["Accordion", Accordion({ id: "ask-acc", items: [{ title: "Row", content, open: true }] }), "#ask-acc-0"],
    ] as const
  ) {
    const p = await bare(body, { width: 390 });
    const at = await p.evaluate(() => {
      const box = document.querySelector(".data-table__scroll")!;
      return { page: document.documentElement.scrollWidth, box: box.clientWidth, table: box.scrollWidth };
    });
    check(
      at.page === 390 && at.box < 390 && at.table > 800,
      `asks: a wide table in a ${name} at 390 (${JSON.stringify(at)})`,
    );
    // A menu in the open row reaches past the row's end, and is there to be pressed.
    await p.click("#ask-menu > button");
    await pause();
    const menu = await p.evaluate((row) => {
      const last = [...document.querySelectorAll("#ask-menu .menu__link")].at(-1)!.getBoundingClientRect();
      const hit = document.elementFromPoint(last.left + 8, last.top + last.height / 2);
      return {
        past: last.bottom > document.querySelector(row)!.getBoundingClientRect().bottom,
        hit: hit?.textContent,
      };
    }, row);
    check(menu.past && menu.hit === "Item 7", `asks: a menu in an open ${name} (${JSON.stringify(menu)})`);
    await p.keyboard.press("Escape");
    await pause();
    // It still opens and shuts through heights in between.
    const heights = (p: Page) =>
      p.evaluate((row) =>
        new Promise<number[]>((done) => {
          const el = document.querySelector<HTMLDetailsElement>(row)!;
          const all: number[] = [];
          const start = performance.now();
          el.querySelector("summary")!.click();
          const step = () => {
            all.push(Math.round(el.getBoundingClientRect().height));
            if (performance.now() - start < 600) requestAnimationFrame(step);
            else done(all);
          };
          step();
        }), row);
    for (const way of ["shut", "open"]) {
      const all = await heights(p);
      const [low, high] = [Math.min(...all), Math.max(...all)];
      check(
        high > low + 40 && all.some((h) => h > low + 4 && h < high - 4) && all.at(-1) === (way === "open" ? high : low),
        `asks: a ${name} does not animate ${way} (${[...new Set(all)].join()})`,
      );
    }
    await p.close();
  }
}

/** In a card, the title's weight is the name's; a second line under it is regular. */
async function cardTitles(): Promise<void> {
  const columns: DataTableColumn<Row>[] = [
    {
      key: "name",
      label: "Name",
      render: (r) =>
        html`
          <span class="a">${r.name}</span><br><span class="text-muted b">${r
            .team}</span> <small class="c">Small</small> <span
            class="text-muted text-semibold d">Kept</span>
        `,
    },
    { key: "plan", label: "Plan" },
  ];
  const weights = (p: Page) =>
    p.$eval(
      ".data-table__row",
      (row) => ["a", "b", "c", "d"].map((c) => getComputedStyle(row.querySelector(`.${c}`)!).fontWeight).join(),
    );
  const kinds: [string, Partial<DataTableProps<Row>>][] = [
    ["alone", {}],
    ["after a checkbox", { selectable: true }],
    ["after a detail toggle", { rowDetail: () => html`<p>Detail</p>` }],
    ["a row header", { columns: [{ ...columns[0], rowHeader: true }, columns[1]] }],
  ];
  for (const [name, more] of kinds) {
    const p = await bare(table({ columns, responsive: "cards", ...more }), { width: 390 });
    const at = await weights(p);
    check(at === "600,400,400,600", `asks: a card's title, ${name} (${at})`);
    await p.close();
  }
}

/** A heatmap's rows share one hue; a scale, or colours of its own, still decide where they are given. */
async function heatmap(): Promise<void> {
  const series = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((name) => ({
    name,
    data: [10, 50, 90].map((y, i) => ({ x: `${i}`, y })),
  }));
  const heat = (id: string, options: Record<string, unknown> = {}) =>
    Chart({ id, type: "heatmap", series, height: 200, options });
  const p = await bare(
    html`${heat("one")}${heat("own", { colors: ["#0f766e", "#b45309", "#7c3aed"] })}${
      heat("scale", {
        plotOptions: {
          heatmap: {
            enableShades: false,
            colorScale: { ranges: [{ from: 0, to: 40, color: "#64748b" }, { from: 41, to: 100, color: "#b45309" }] },
          },
        },
      })
    }${Chart({ id: "tree", type: "bar", series, height: 200 })}`,
    { engine: true, height: 1000 },
  );
  await p.waitForFunction(() => document.querySelectorAll(".apexcharts-svg").length === 4);
  const read = () =>
    p.evaluate(() => {
      const fills = (id: string) =>
        [...document.querySelectorAll(`#${id} .apexcharts-heatmap-series`)].map((row) =>
          [...row.querySelectorAll(".apexcharts-heatmap-rect")].map((r) => r.getAttribute("fill")).join(" ")
        );
      const token = (id: string) =>
        getComputedStyle(document.getElementById(id)!).getPropertyValue("--apx-series-3").trim();
      return {
        one: fills("one"),
        own: new Set(fills("own")).size,
        scale: new Set(fills("scale").flatMap((row) => row.split(" "))).size,
        other: token("tree") !== token("one"),
      };
    });
  let light = "";
  for (const theme of ["light", "dark"]) {
    await p.evaluate((theme) => {
      document.documentElement.dataset.theme = theme;
    }, theme);
    await pause(1500);
    const at = await read();
    check(
      at.one.length === 7 && new Set(at.one).size === 1 && new Set(at.one[0].split(" ")).size === 3 &&
        at.one[0] !== light && at.own === 3 && at.scale === 2 && at.other,
      `asks: a heatmap's colours, ${theme} (${JSON.stringify(at)})`,
    );
    light = at.one[0];
  }
  await p.close();
}

export async function asksTables(group: string): Promise<void> {
  if (group === "data") {
    await groupedFilter();
    await groupCounts();
    await totalsByWidth();
    await bars();
    await cardTitles();
  }
  if (group === "navigation") {
    await listCorners();
    await listFilter();
    await listInCard();
  }
  if (group === "feedback") {
    await inlineEmpty();
    await softOnInverse();
  }
  if (group === "cards") await wideInCollapsible();
  if (group === "charts") await heatmap();
}
