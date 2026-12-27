/// <reference lib="dom" />
/**
 * Tables: DataTable's options, selection, detail rows, groups, live rows; and the Explorer built on it.
 */
import type { Page } from "puppeteer-core";
import { closeIsolated, isNetworkNoise } from "../browser.ts";
import { browser, check, fail, fileOf, isolatedPage, pause, r3At, root } from "./harness.ts";

/**
 * DataTable detail rows through a page that shrinks to nothing and back
 * (2026-12-02). Chrome makes the page 1×1 while it takes a full-page
 * screenshot; data-table.js measured the scroll box then and wrote a 0px
 * detail width, and a frame painted before the observer caught up showed
 * every open detail one word per line — the visual suite's intermittent
 * data-table failure on CI. Read in the first frame after the restore,
 * before any ResizeObserver has run, the detail must already be whole.
 */
export async function detailWidthAfterShrink(group: string): Promise<void> {
  if (group !== "data") return;
  const p = await browser.newPage();
  await p.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await p.setViewport({ width: 375, height: 812 });
  p.on("pageerror", (e) => fail(`${fileOf("data-table")} (detail width): pageerror: ${e}`));
  await p.goto(`file://${root}/${fileOf("data-table")}`, { waitUntil: "networkidle0", timeout: 30000 });
  const frames = (n: number) =>
    p.evaluate((n) =>
      new Promise<void>((done) => {
        const step = (k: number) => (k ? requestAnimationFrame(() => step(k - 1)) : done());
        step(n);
      }), n);
  await frames(2);
  await p.setViewport({ width: 1, height: 1 });
  await frames(2);
  await p.setViewport({ width: 375, height: 812 });
  const widths = await p.evaluate(() =>
    new Promise<{ table?: string; wrap: number; box: number }[]>((done) =>
      requestAnimationFrame(() =>
        done(
          [...document.querySelectorAll<HTMLElement>(".data-table__detail-wrap")]
            .filter((w) => w.parentElement!.getBoundingClientRect().height > 0)
            .map((w) => ({
              table: w.closest(".data-table")?.id,
              wrap: Math.round(w.getBoundingClientRect().width),
              box: w.closest<HTMLElement>(".data-table__scroll")!.clientWidth,
            })),
        )
      )
    )
  );
  const collapsed = widths.filter((w) => w.wrap < 150);
  check(
    widths.length >= 4 && collapsed.length === 0,
    `data: open detail rows collapse in the first frame after the page shrinks and comes back (${
      JSON.stringify(collapsed.length ? collapsed : widths)
    })`,
  );
  await p.close();
}

/** Explorer: the client switch, search on the page, right-click / Shift+F10 opening the row's menu, tiles on a phone. */
export async function explorerChecks(group: string): Promise<void> {
  if (group !== "data") return;
  const p = await browser.newPage();
  await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
  await p.setViewport({ width: 1280, height: 900 });
  p.on("pageerror", (e) => fail(`${fileOf("explorer")} (explorer): pageerror: ${e}`));
  await p.goto(`file://${root}/${fileOf("explorer")}`, { waitUntil: "networkidle0", timeout: 30000 });
  const root_ = "#cat-explorer-files";
  const visibleRows = () =>
    p.$$eval(`${root_} tbody tr[data-row-key]`, (rows) => rows.filter((r) => (r as HTMLElement).offsetParent).length);

  const quickShown = () =>
    p.$eval(`${root_} tr[data-row-key="budget"] .explorer__quick`, (el) => getComputedStyle(el).display !== "none");
  check(await quickShown(), "explorer: quick actions show on a list row at 1280");

  await p.$eval(`${root_} [data-explorer-view="grid"]`, (el) => (el as HTMLElement).click());
  const grid = await p.$eval(root_, (el) => ({
    view: el.getAttribute("data-view"),
    pressed: el.querySelector('[data-explorer-view="grid"]')?.getAttribute("aria-pressed"),
    body: getComputedStyle(el.querySelector("tbody")!).display,
    // The headings are out of sight; the select-all cell beside them is not (decision 14).
    head: Math.max(
      ...[...el.querySelectorAll("thead th:not(.data-table__select)")].map((th) => th.getBoundingClientRect().height),
    ),
  }));
  check(
    grid.view === "grid" && grid.pressed === "true" && grid.body === "grid" && grid.head <= 1,
    `explorer: the switch lays the rows out as tiles (${JSON.stringify(grid)})`,
  );
  check(!(await quickShown()), "explorer: quick actions leave a tile (the ⋮ menu holds them)");

  await p.type(`${root_} input[data-table-search]`, "pdf");
  await pause(300);
  check((await visibleRows()) === 1, `explorer: search filters the tiles (${await visibleRows()} visible)`);
  await p.$eval(`${root_} input[data-table-search]`, (el) => {
    (el as HTMLInputElement).value = "";
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await pause(200);
  await p.$eval(`${root_} [data-explorer-view="list"]`, (el) => (el as HTMLElement).click());

  // Right-click opens the row's own ⋮ menu, with the quick action at its top.
  const row = await p.$(`${root_} tr[data-row-key="budget"]`);
  await row!.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  // The scroll's own event comes a frame later; a menu that opened before it would be closed by it.
  await p.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(null)))));
  const box = await row!.boundingBox();
  await p.mouse.click(box!.x + 300, box!.y + box!.height / 2, { button: "right" });
  await p.waitForFunction(
    (selector) => document.querySelector(selector)?.getAttribute("aria-expanded") === "true",
    { timeout: 2000 },
    `${root_} tr[data-row-key="budget"] [data-row-actions]`,
  ).catch(() => {});
  const menu = await p.$eval(`${root_} tr[data-row-key="budget"] [data-row-actions]`, (trigger) => {
    const panel = document.querySelector(trigger.getAttribute("data-row-actions")!) as HTMLElement;
    return {
      expanded: trigger.getAttribute("aria-expanded"),
      items: [...panel.querySelectorAll("a, button")].map((el) => el.textContent!.trim()),
    };
  });
  check(
    menu.expanded === "true" && menu.items[0] === "Download" && menu.items.includes("Delete"),
    `explorer: a right-click opens the row's ⋮ menu, quick actions first (${JSON.stringify(menu)})`,
  );
  await p.keyboard.press("Escape");
  await pause(300);

  // Shift+F10 on a focused name does the same from the keyboard.
  await p.focus(`${root_} tr[data-row-key="brand"] .explorer__open`);
  await p.keyboard.down("Shift");
  await p.keyboard.press("F10");
  await p.keyboard.up("Shift");
  await pause(300);
  check(
    await p.$eval(`${root_} tr[data-row-key="brand"] [data-row-actions]`, (el) => el.getAttribute("aria-expanded")) ===
      "true",
    "explorer: Shift+F10 in a row opens its ⋮ menu",
  );
  await p.keyboard.press("Escape");

  // actionsDisplay: "strip" — the strip in a list at 1280, by click and by right-click; the menu on a tile.
  {
    const S = "#cat-explorer-strip";
    const shown = (sel: string) => p.$$eval(sel, (els) => els.filter((el) => el.getClientRects().length > 0).length);
    check(
      (await shown(`${S} .explorer__strip [data-row-actions]`)) === 4 &&
        (await shown(`${S} .explorer__menu [data-row-actions]`)) === 0,
      "explorer: actionsDisplay strip shows the strip kebab in a list, not the menu's",
    );
    const srow = await p.$(`${S} tr[data-row-key]:nth-child(3)`);
    await srow!.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    const sbox = await srow!.boundingBox();
    await p.mouse.click(sbox!.x + 300, sbox!.y + sbox!.height / 2, { button: "right" });
    await pause(400);
    const opened = await srow!.evaluate((row) => {
      const strip = row.querySelector(".data-table__row-actions") as HTMLElement;
      const menuTrigger = row.querySelector(".explorer__menu [data-row-actions]")!;
      return { strip: !strip.hidden, menu: menuTrigger.getAttribute("aria-expanded") };
    });
    check(
      opened.strip && opened.menu === "false",
      `explorer: a right-click in a strip list opens the row's strip (${JSON.stringify(opened)})`,
    );
    await p.keyboard.press("Escape");
    await pause(400);
    await p.$eval(S, (el) => el.setAttribute("data-view", "grid"));
    await pause(100);
    check(
      (await shown(`${S} .explorer__strip [data-row-actions]`)) === 0 &&
        (await shown(`${S} .explorer__menu [data-row-actions]`)) === 4,
      "explorer: a tile keeps the ⋮ menu with actionsDisplay strip",
    );
    await p.$eval(S, (el) => el.setAttribute("data-view", "list"));
  }

  // labelHtml + wrap: "word" — a squeezed column breaks a short link after the host's slash, never inside a word.
  {
    const lines = await p.$eval("#cat-explorer-short", (root) => {
      (root as HTMLElement).style.width = "300px";
      const label = root.querySelector('tr[data-row-key="careers"] .explorer__label')!;
      const [host, slug] = [...label.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE);
      const rects = (node: Node) => {
        const range = document.createRange();
        range.selectNodeContents(node);
        return [...range.getClientRects()].filter((r) => r.width > 0);
      };
      const out = {
        hostLines: rects(host).length,
        slugBelow: rects(slug)[0].top > rects(host)[0].top,
        menu: document.querySelector(
          root.querySelector('tr[data-row-key="careers"] [data-row-actions]')!.getAttribute("data-row-actions")!,
        )?.getAttribute("aria-label"),
      };
      (root as HTMLElement).style.removeProperty("width");
      return out;
    });
    check(
      lines.hostLines === 1 && lines.slugBelow &&
        lines.menu === "Actions for go.northwind.com/careers-engineering-2027",
      `explorer: labelHtml breaks after the host with wrap word, the menu keeps the plain label (${
        JSON.stringify(lines)
      })`,
    );
  }

  // The server-driven case: the switch is links and the search a GET form.
  const server = await p.$eval("#cat-explorer-links", (el) => ({
    links: [...el.querySelectorAll("a.explorer__view")].map((a) => a.getAttribute("href")),
    form: el.querySelector("form.explorer__search")?.getAttribute("method"),
  }));
  check(
    server.links.join() === "?show=list,?show=grid" && server.form === "get",
    `explorer: viewHref renders links, a server search a GET form (${JSON.stringify(server)})`,
  );

  check(
    await p.$eval(`${root_} .explorer__picker`, (el) => getComputedStyle(el).display === "none"),
    "explorer: the phone folder picker is hidden beside a folder panel",
  );

  // A phone: no folder panel, a folder picker of links instead, two tiles across.
  await p.setViewport({ width: 390, height: 844 });
  await p.$eval(`${root_} .explorer__picker-trigger`, (el) => {
    el.scrollIntoView({ block: "start", behavior: "instant" });
    (el as HTMLElement).click();
  });
  await pause(200);
  const pick = await p.$eval(root_, (el) => {
    const picker = el.querySelector(".explorer__picker") as HTMLDetailsElement;
    const links = [...picker.querySelectorAll("a.explorer__pick-link")] as HTMLElement[];
    const current = picker.querySelector('[aria-current="page"]') as HTMLElement;
    const berlin = links.find((a) => a.textContent!.includes("Berlin"))!;
    const pad = (a: HTMLElement) => parseFloat(getComputedStyle(a).paddingInlineStart);
    return {
      shown: getComputedStyle(picker).display !== "none",
      open: picker.open,
      links: links.length,
      current: current?.textContent?.trim(),
      indent: pad(berlin) > pad(links[0]),
    };
  });
  check(
    pick.shown && pick.open && pick.links === 10 && pick.current?.startsWith("Campaigns 2026") && pick.indent,
    `explorer: on a phone the folder panel is a picker of links, current marked, nesting indented (${
      JSON.stringify(pick)
    })`,
  );
  await p.mouse.click(5, 5);
  await pause(100);
  check(
    !(await p.$eval(`${root_} .explorer__picker`, (el) => (el as HTMLDetailsElement).open)),
    "explorer: a click outside closes the folder picker",
  );
  check(!(await p.$("#cat-explorer-grid .explorer__picker")), "explorer: tree.phone: hidden renders no folder picker");
  await p.$eval(`${root_} [data-explorer-view="grid"]`, (el) => (el as HTMLElement).click());
  await pause(200);
  const phone = await p.$eval(root_, (el) => {
    const tiles = [...el.querySelectorAll("tbody tr[data-row-key]")].map((r) => r.getBoundingClientRect());
    return {
      nav: getComputedStyle(el.querySelector(".split-pane__pane--start")!).display,
      sameRow: Math.abs(tiles[0].top - tiles[1].top) < 2,
      overflow: document.documentElement.scrollWidth - innerWidth,
    };
  });
  await p.$eval(`${root_} [data-explorer-view="list"]`, (el) => (el as HTMLElement).click());
  await pause(200);
  const empties = await p.$$eval(
    "#cat-explorer-links td.explorer__cell:empty",
    (cells) => ({ all: cells.length, shown: cells.filter((c) => getComputedStyle(c).display !== "none").length }),
  );
  check(
    empties.all > 0 && empties.shown === 0,
    `explorer: a phone card hides a cell with nothing in it (${JSON.stringify(empties)})`,
  );
  check(
    phone.nav === "none" && phone.sameRow && phone.overflow <= 0,
    `explorer: a phone hides the folder panel and shows two tiles across (${JSON.stringify(phone)})`,
  );
  await p.close();
}

/**
 * DataTable's opt-in features (2026-12-02): expandable detail rows, the
 * Columns menu and the filter row — each alone, together with selection,
 * the bulk bar and row actions, at 375px, and with scripting off.
 */
export async function tableFeatures(group: string): Promise<void> {
  if (group !== "data") return;
  type Options = { width?: number; js?: boolean; before?: () => void; reduced?: boolean };
  type Probe = { submits: { form: string; fields: [string, string][] }[]; events: { type: string; detail: unknown }[] };
  // Each tab gets a context of its own: the Columns menu keeps its choice
  // in localStorage, and file:// pages otherwise share one.
  const open = async (o: Options = {}) => {
    const p = await isolatedPage(browser);
    await p.emulateMediaFeatures([
      { name: "prefers-color-scheme", value: "light" },
      { name: "prefers-reduced-motion", value: o.reduced ? "reduce" : "no-preference" },
    ]);
    await p.setViewport({ width: o.width ?? 1280, height: 900 });
    if (o.js === false) await p.setJavaScriptEnabled(false);
    else {
      p.on("pageerror", (e) => fail(`data-table (features): pageerror: ${e}`));
      p.on("console", (m) => m.type() === "error" && !isNetworkNoise(m) && fail(`data-table (features): ${m.text()}`));
    }
    // What the page did: submits (never sent — the pages are static) and
    // the component's own events.
    await p.evaluateOnNewDocument(() => {
      const probe: Probe = { submits: [], events: [] };
      (window as unknown as { probe: Probe }).probe = probe;
      // window, bubbling: after every script on document had its say.
      addEventListener("submit", (event) => {
        const form = event.target as HTMLFormElement;
        if (event.defaultPrevented) return;
        event.preventDefault();
        const fields = [...new FormData(form, (event as SubmitEvent).submitter)].map(([k, v]) => [k, String(v)]);
        probe.submits.push({ form: form.id, fields: fields as [string, string][] });
        // busy.js veiled the region the swap would replace; no reply is coming.
        document.querySelectorAll("[data-busy]").forEach((el) => {
          el.removeAttribute("data-busy");
          el.removeAttribute("aria-busy");
        });
      });
      // The page as the server sent it, before any script's init ran.
      document.addEventListener("readystatechange", () => {
        if (document.readyState === "interactive") {
          (window as unknown as { original: string }).original = document.documentElement.outerHTML;
        }
      });
      for (const type of ["data-table:expand", "data-table:columns"]) {
        addEventListener(type, (event) => probe.events.push({ type, detail: (event as CustomEvent).detail }));
      }
    });
    if (o.before) await p.evaluateOnNewDocument(o.before);
    await p.goto(`file://${root}/${fileOf("data-table")}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };
  const probeOf = (p: Page) => p.evaluate(() => (window as unknown as { probe: Probe }).probe);
  const centre = (p: Page, selector: string) =>
    p.$eval(selector, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  const domClick = (p: Page, selector: string) => p.$eval(selector, (el) => (el as HTMLElement).click());
  /** What a table shows: its visible rows, which details are open, and how its cells line up. */
  const shape = (p: Page, id: string) =>
    p.$eval(`#${id}`, (table) => {
      const shown = (el: Element | null) => !!el && el.getClientRects().length > 0;
      const grid = table.querySelector<HTMLTableElement>(".data-table__table")!;
      const head = [...grid.tHead!.rows[0].cells];
      const rows = [...grid.tBodies[0].rows];
      return {
        rows: rows.filter((r) => r.matches(".data-table__row") && shown(r)).map((r) => r.getAttribute("data-row-key")),
        details: rows.filter((r) => r.matches(".data-table__detail") && shown(r)).map((r) =>
          r.getAttribute("data-detail-for")
        ),
        columns: head.filter(shown).map((th) => th.getAttribute("data-col") ?? th.className),
        // Every cell that spans the table spans exactly the columns that show.
        spans: rows.filter((r) => r.cells.length === 1 && shown(r)).map((r) => r.cells[0].colSpan),
        width: head.filter(shown).length,
        // A body row's visible cells start where the header's do.
        aligned: rows.filter((r) => r.matches(".data-table__row") && shown(r)).every((r) => {
          const cells = [...r.cells].filter(shown);
          const heads = head.filter(shown);
          return cells.length === heads.length &&
            cells.every((c, i) =>
              Math.abs(c.getBoundingClientRect().left - heads[i].getBoundingClientRect().left) < 1.5
            );
        }),
        overflow: document.documentElement.scrollWidth - innerWidth,
        empty: shown(table.querySelector("[data-filter-empty]")),
      };
    });
  const toggleOf = (id: string, key: string) => `#${id} [data-row-key="${key}"] [data-row-expand]`;

  /* ------------------------------------------------------- detail rows */
  {
    const p = await open();
    await centre(p, "#cat-dt-detail");
    const first = await p.$eval("#cat-dt-detail", (table) => {
      const toggle = (key: string) => table.querySelector<HTMLElement>(`[data-row-key="${key}"] [data-row-expand]`);
      const a1 = toggle("a1")!;
      const controlled = document.getElementById(a1.getAttribute("aria-controls")!) as HTMLTableRowElement | null;
      return {
        name: a1.getAttribute("aria-label"),
        expanded: [toggle("a1"), toggle("a2")].map((t) => t!.getAttribute("aria-expanded")).join(),
        controls: controlled?.matches("tr.data-table__detail[data-detail-for=a1]") ?? false,
        size: Math.min(a1.getBoundingClientRect().width, a1.getBoundingClientRect().height),
        noDetail: !toggle("a3") && !!table.querySelector('[data-row-key="a3"] > td.data-table__expand') &&
          !table.querySelector('[data-detail-for="a3"]'),
        // The detail is not a row of data: no row class, no key, no checkbox.
        plain: !controlled?.matches(".data-table__row, [data-row-key]") && controlled?.cells.length === 1,
      };
    });
    check(
      first.name === "Details for Northwind" && first.expanded === "false,true" && first.controls && first.size >= 24 &&
        first.noDetail && first.plain,
      `data: the detail toggle (${JSON.stringify(first)})`,
    );
    const state = await shape(p, "cat-dt-detail");
    check(
      state.details.join() === "a2" && state.spans.every((s) => s === state.width),
      `data: only the row rendered open shows its detail, spanning the table (${JSON.stringify(state)})`,
    );

    // Open: the detail shows, animated; the chevron turns; the event fires.
    await p.click(toggleOf("cat-dt-detail", "a1"));
    const opening = await p.$eval("#cat-dt-detail-detail-a1 .data-table__detail-wrap", (wrap) => ({
      animation: getComputedStyle(wrap).animationName,
      clip: getComputedStyle(wrap.firstElementChild!).overflowY,
    }));
    await pause(400);
    const opened = await p.$eval("#cat-dt-detail", (table) => {
      const toggle = table.querySelector<HTMLElement>('[data-row-key="a1"] [data-row-expand]')!;
      const detail = document.getElementById("cat-dt-detail-detail-a1")!;
      const wrap = detail.querySelector(".data-table__detail-wrap")!;
      return {
        expanded: toggle.getAttribute("aria-expanded"),
        turn: getComputedStyle(toggle.querySelector("svg")!).rotate,
        height: detail.getBoundingClientRect().height,
        text: detail.textContent!.includes("Northwind"),
        settled: getComputedStyle(wrap).animationName,
        clip: getComputedStyle(wrap.firstElementChild!).overflowY,
        under: Math.abs(
          detail.getBoundingClientRect().top - toggle.closest("tr")!.getBoundingClientRect().bottom,
        ),
      };
    });
    check(
      opening.animation === "data-table-detail-in" && opening.clip === "hidden",
      `data: a detail does not animate open (${JSON.stringify(opening)})`,
    );
    check(
      opened.expanded === "true" && opened.turn === "90deg" && opened.height > 40 && opened.text &&
        opened.settled === "none" && opened.clip === "visible" && opened.under < 1,
      `data: a detail does not open under its row (${JSON.stringify(opened)})`,
    );
    const seen = await probeOf(p);
    check(
      JSON.stringify(seen.events) ===
        JSON.stringify([{ type: "data-table:expand", detail: { key: "a1", expanded: true } }]),
      `data: data-table:expand on open (${JSON.stringify(seen.events)})`,
    );

    // Close with focus inside the detail: it goes to the toggle, never to <body>.
    await p.focus("#cat-dt-detail-detail-a1 a");
    await domClick(p, toggleOf("cat-dt-detail", "a1"));
    const closing = await p.$eval(
      "#cat-dt-detail-detail-a1 .data-table__detail-wrap",
      (wrap) => getComputedStyle(wrap).animationName,
    );
    await pause(400);
    const closed = await p.evaluate(() => ({
      shown: document.getElementById("cat-dt-detail-detail-a1")!.getClientRects().length,
      focus: document.activeElement?.matches('[data-row-key="a1"] [data-row-expand]') ?? false,
      expanded: document.activeElement?.getAttribute("aria-expanded"),
    }));
    check(
      closing === "data-table-detail-out" && closed.shown === 0 && closed.focus && closed.expanded === "false",
      `data: closing a detail (${JSON.stringify({ closing, closed })})`,
    );

    // The keyboard: the toggle is a button.
    await p.keyboard.press("Enter");
    await pause(400);
    const byEnter = (await shape(p, "cat-dt-detail")).details.join();
    await p.keyboard.press("Space");
    await pause(400);
    const bySpace = (await shape(p, "cat-dt-detail")).details.join();
    check(
      byEnter === "a1,a2" && bySpace === "a2",
      `data: Enter / Space on the detail toggle (${byEnter} | ${bySpace})`,
    );
    await closeIsolated(p);

    // Reduced motion: no animation, and nothing waits for one.
    const calm = await open({ reduced: true });
    await centre(calm, "#cat-dt-detail");
    await calm.click(toggleOf("cat-dt-detail", "a1"));
    const still = await calm.$eval(
      "#cat-dt-detail-detail-a1 .data-table__detail-wrap",
      (wrap) => getComputedStyle(wrap).animationName,
    );
    await domClick(calm, toggleOf("cat-dt-detail", "a1"));
    const gone = await calm.$eval("#cat-dt-detail-detail-a1", (el) => el.getClientRects().length);
    check(still === "none" && gone === 0, `data: detail rows under reduced motion (${still}, ${gone})`);
    await closeIsolated(calm);
  }

  /* --------------- details with selection, the bulk bar and row actions */
  {
    const p = await open();
    await centre(p, "#cat-dt-detail-all");
    const ground = (selector: string) => p.$eval(selector, (el) => getComputedStyle(el).backgroundColor);
    const plainCell = (key: string) => `#cat-dt-detail-all [data-row-key="${key}"] > td:nth-child(4)`;
    const detailCell = (key: string) => `#cat-dt-detail-all-detail-${key} > td`;
    await p.click(toggleOf("cat-dt-detail-all", "a1"));
    await pause(400);
    const before = {
      selectedRow: await ground(plainCell("a2")),
      selectedDetail: await ground(detailCell("a2")),
      otherDetail: await ground(detailCell("a1")),
    };
    check(
      before.selectedDetail === before.selectedRow && before.otherDetail !== before.selectedRow,
      `data: a selected row's detail does not take the selected ground (${JSON.stringify(before)})`,
    );
    await p.click('#cat-dt-detail-all [data-select-row][value="a1"]');
    // Off the row: a hovered row paints its own ground.
    await p.mouse.move(2, 2);
    await pause(150);
    const ticked = await p.$eval("#cat-dt-detail-all", (table) => ({
      count: table.querySelector("[data-bulk-count]")!.textContent,
      bar: table.querySelector("[data-bulk-bar]")!.getClientRects().length > 0,
      boxes: table.querySelectorAll("[data-select-row]").length,
      inDetails: table.querySelectorAll(".data-table__detail [data-select-row]").length,
    }));
    check(
      ticked.count === "2 rows selected" && ticked.bar && ticked.boxes === 4 && ticked.inDetails === 0 &&
        (await ground(detailCell("a1"))) === (await ground(plainCell("a1"))),
      `data: selecting a row with an open detail (${JSON.stringify(ticked)})`,
    );
    await p.click("#cat-dt-detail-all [data-select-all]");
    await pause(150);
    const all = await p.$eval(
      "#cat-dt-detail-all",
      (table) => [...table.querySelectorAll<HTMLInputElement>("[data-select-row]")].filter((b) => b.checked).length,
    );
    check(all === 4, `data: select-all with detail rows ticked ${all} of 4 rows`);

    // The bulk form posts the selection and nothing a detail or a row action holds.
    await domClick(p, '#cat-dt-detail-all [data-bulk-bar] button[type="submit"]');
    const bulk = (await probeOf(p)).submits.at(-1);
    check(
      bulk?.form === "cat-dt-detail-all-bulk" &&
        bulk.fields.map(([k, v]) => `${k}=${v}`).sort().join("&") ===
          "op=archive&selected=a1&selected=a2&selected=a3&selected=a4",
      `data: the bulk form with detail rows posts ${JSON.stringify(bulk)}`,
    );
    await domClick(p, "#cat-dt-detail-all [data-bulk-clear]");

    // A row's action strip is the row's height, not row + detail, and
    // starts after the sticky cells (selection, toggle, pinned name).
    await domClick(p, '[data-row-actions="#cat-dt-detail-all-row-a1-strip"]');
    await pause(400);
    const strip = await p.evaluate(() => {
      const el = document.getElementById("cat-dt-detail-all-row-a1-strip")!;
      const row = el.closest("tr")!;
      const stuck = Math.max(
        ...[...row.querySelectorAll("td.data-table__select, td.data-table__expand, td.data-table__cell--pinned")]
          .map((td) => td.getBoundingClientRect().right),
      );
      const r = el.getBoundingClientRect();
      return {
        shown: !el.hidden,
        height: Math.abs(r.height - row.cells[0].getBoundingClientRect().height),
        clear: r.left - stuck,
        detail: document.getElementById("cat-dt-detail-all-detail-a1")!.getClientRects().length > 0,
      };
    });
    check(
      strip.shown && strip.height < 1.5 && strip.clear > -1 && strip.detail,
      `data: a row action strip beside an open detail (${JSON.stringify(strip)})`,
    );
    await p.keyboard.press("Escape");
    await pause(400);

    // Names for the view transition: one per row and one per detail, none twice.
    const names = await p.$$eval(
      "#cat-dt-detail-all tbody tr",
      (rows) => rows.map((r) => (r as HTMLElement).style.viewTransitionName).filter(Boolean),
    );
    check(
      names.length === 8 && new Set(names).size === 8,
      `data: view-transition names of rows and details must all differ (${names})`,
    );

    // A sort swap re-renders the table (here: the server's markup again,
    // rows reversed). What was open stays open, what was ticked stays ticked.
    await p.click('#cat-dt-detail-all [data-select-row][value="a3"]');
    await p.evaluate(() => {
      const w = window as unknown as { original: string };
      const table = document.getElementById("cat-dt-detail-all")!;
      const next = new DOMParser().parseFromString(w.original, "text/html").getElementById("cat-dt-detail-all")!;
      const body = next.querySelector("tbody")!;
      const pairs = [...body.querySelectorAll("tr.data-table__row")].map((row) => [row, row.nextElementSibling!]);
      body.replaceChildren(...pairs.reverse().flat());
      table.replaceWith(next);
      next.dispatchEvent(new CustomEvent("rapid:swapped", { bubbles: true, detail: { method: "GET" } }));
    });
    await pause(300);
    const swapped = await p.$eval("#cat-dt-detail-all", (table) => ({
      order: [...table.querySelectorAll("tr[data-row-key]")].map((r) => r.getAttribute("data-row-key")).join(),
      open: [...table.querySelectorAll(".data-table__detail")].filter((r) => r.getClientRects().length).map((r) =>
        r.getAttribute("data-detail-for")
      ).sort().join(),
      expanded: [...table.querySelectorAll('[data-row-expand][aria-expanded="true"]')].length,
      checked: [...table.querySelectorAll<HTMLInputElement>("[data-select-row]")].filter((b) => b.checked).map((b) =>
        b.value
      ).join(),
      names: new Set(
        [...table.querySelectorAll<HTMLElement>("tbody tr")].map((r) => r.style.viewTransitionName).filter(Boolean),
      ).size,
    }));
    check(
      // The server's own tick (a2) stays; the remembered one (a3) is put back.
      swapped.order === "a4,a2,a3,a1" && swapped.open === "a1,a2" && swapped.expanded === 2 &&
        swapped.checked === "a2,a3" && swapped.names === 8,
      `data: open details and names after a sort swap (${JSON.stringify(swapped)})`,
    );
    check(
      (await p.evaluate(() => document.querySelectorAll("form form").length)) === 0,
      "data: a form sits inside another form on the data-table page",
    );
    await closeIsolated(p);
  }

  /* -------------------------------- a wide table: sticky cells + detail */
  {
    const p = await open();
    await centre(p, "#cat-dt-detail-wide");
    await p.$eval("#cat-dt-detail-wide .data-table__scroll", (box) => {
      box.scrollLeft = 320;
    });
    await pause(200);
    const wide = await p.$eval("#cat-dt-detail-wide", (table) => {
      const box = table.querySelector(".data-table__scroll")!;
      const row = table.querySelector('[data-row-key="a1"]')!;
      const edge = (selector: string) => row.querySelector(selector)!.getBoundingClientRect();
      const wrap = table.querySelector("#cat-dt-detail-wide-detail-a1 .data-table__detail-wrap")!
        .getBoundingClientRect();
      const view = box.getBoundingClientRect();
      return {
        scrolled: box.scrollLeft,
        select: Math.abs(edge("td.data-table__select").left - view.left),
        toggle: Math.abs(edge("td.data-table__expand").left - edge("td.data-table__select").right),
        pinned: Math.abs(edge("td.data-table__cell--pinned").left - edge("td.data-table__expand").right),
        end: Math.abs(edge("td:last-child").right - view.right),
        detailStart: Math.abs(wrap.left - view.left),
        detailFits: wrap.width <= box.clientWidth + 1,
        cell: table.querySelector<HTMLTableCellElement>("#cat-dt-detail-wide-detail-a1 > td")!.getBoundingClientRect()
          .width > box.clientWidth + 100,
      };
    });
    check(
      wide.scrolled > 0 && wide.select < 2 && wide.toggle < 2 && wide.pinned < 2 && wide.end < 2,
      `data: the selection, toggle, pinned and pinEnd cells do not stay put (${JSON.stringify(wide)})`,
    );
    check(
      wide.cell && wide.detailStart < 2 && wide.detailFits,
      `data: a wide table's detail scrolls out of view (${JSON.stringify(wide)})`,
    );

    // Right to left: the same cells stick to the right edge, the detail
    // with them, and the chevron is mirrored (shut it points left, open down).
    await centre(p, "#cat-dt-detail-rtl");
    await p.$eval("#cat-dt-detail-rtl .data-table__scroll", (box) => {
      box.scrollLeft = -260;
    });
    await pause(200);
    const rtl = await p.$eval("#cat-dt-detail-rtl", (table) => {
      const box = table.querySelector(".data-table__scroll")!;
      const view = box.getBoundingClientRect();
      const row = table.querySelector('[data-row-key="a2"]')!;
      const edge = (selector: string) => row.querySelector(selector)!.getBoundingClientRect();
      const chevron = (key: string) =>
        getComputedStyle(table.querySelector(`[data-row-key="${key}"] [data-row-expand] svg`)!);
      const wrap = table.querySelector("#cat-dt-detail-rtl-detail-a1 .data-table__detail-wrap")!
        .getBoundingClientRect();
      return {
        scrolled: box.scrollLeft,
        select: Math.abs(edge("td.data-table__select").right - view.right),
        toggle: Math.abs(edge("td.data-table__expand").right - edge("td.data-table__select").left),
        pinned: Math.abs(edge("td.data-table__cell--pinned").right - edge("td.data-table__expand").left),
        shut: `${chevron("a2").scale} ${chevron("a2").rotate}`,
        open: `${chevron("a1").scale} ${chevron("a1").rotate}`,
        detail: Math.abs(wrap.right - view.right) < 2 && wrap.width <= box.clientWidth + 1,
      };
    });
    check(
      rtl.scrolled < 0 && rtl.select < 2 && rtl.toggle < 2 && rtl.pinned < 2 && rtl.shut === "-1 1 none" &&
        rtl.open === "-1 1 -90deg" && rtl.detail,
      `data: detail rows in a right-to-left table (${JSON.stringify(rtl)})`,
    );
    await closeIsolated(p);
  }

  /* ------------------------------------------------------ lazy details */
  {
    // Nothing on this page can answer the fetch: the first open ends with
    // the link. (The page's stand-in runtime, there for the live cases, has
    // no fragment for it, so its request fails after its delay.)
    const p = await open();
    await centre(p, "#cat-dt-lazy");
    await p.click(toggleOf("cat-dt-lazy", "a1"));
    await p.waitForFunction(
      () => document.querySelector("#cat-dt-lazy-detail-a1 .data-table__detail-link")?.getClientRects().length,
      { timeout: 2000 },
    ).catch(() => {});
    await pause(100);
    const inert = await p.$eval("#cat-dt-lazy-detail-a1", (detail) => {
      const link = detail.querySelector<HTMLAnchorElement>(".data-table__detail-link")!;
      return {
        link: link.getClientRects().length > 0 && link.getAttribute("href"),
        text: link.textContent,
        skeleton: detail.querySelector(".data-table__detail-skeleton")!.getClientRects().length,
        slot: detail.querySelector("[data-detail-load]")!.getAttribute("data-action"),
      };
    });
    check(
      inert.link === "?account=a1" && inert.text === "Open the account's details" && inert.skeleton === 0 &&
        inert.slot === "?account=a1",
      `data: a lazy detail without the runtime shows no link (${JSON.stringify(inert)})`,
    );
    await closeIsolated(p);

    // With a runtime: fetched once, on first open, as an outer swap of the
    // placeholder; a request that fails leaves the link. The placeholder is
    // never marked `data-load` by the script: the runtime loads every
    // [data-load] a swap brings in, and would fetch it a second time.
    const q = await open({
      before: () => {
        const calls: { url: string; swap: unknown; marked: boolean; slot: boolean }[] = [];
        const w = window as unknown as { rapid: unknown; calls: typeof calls };
        w.calls = calls;
        w.rapid = {
          swap: (url: string, target: Element, opts: { swap?: string }) => {
            calls.push({
              url,
              swap: opts?.swap,
              marked: target.hasAttribute("data-load"),
              slot: target.matches("[data-detail-load]"),
            });
            if (url.endsWith("a2")) {
              target.dispatchEvent(
                new CustomEvent("rapid:error", { bubbles: true, detail: { status: 500, body: "" } }),
              );
              return Promise.resolve(false);
            }
            const loaded = document.createElement("p");
            loaded.setAttribute("data-loaded", url);
            loaded.textContent = "Loaded";
            target.replaceWith(loaded);
            return Promise.resolve(true);
          },
        };
      },
    });
    await centre(q, "#cat-dt-lazy");
    const skeleton = await q.$eval("#cat-dt-lazy-detail-a1", (d) => !!d.querySelector(".skeleton"));
    await q.click(toggleOf("cat-dt-lazy", "a1"));
    await pause(400);
    await q.click(toggleOf("cat-dt-lazy", "a1"));
    await pause(400);
    await q.click(toggleOf("cat-dt-lazy", "a1"));
    await pause(400);
    await q.click(toggleOf("cat-dt-lazy", "a2"));
    await pause(400);
    const lazy = await q.evaluate(() => ({
      calls: (window as unknown as { calls: unknown[] }).calls,
      loaded: document.querySelector("#cat-dt-lazy-detail-a1 [data-loaded]")?.getClientRects().length ?? 0,
      failed: document.querySelector<HTMLElement>("#cat-dt-lazy-detail-a2 .data-table__detail-link")!.getClientRects()
        .length,
    }));
    check(
      skeleton && JSON.stringify(lazy.calls) === JSON.stringify([
            { url: "?account=a1", swap: "outer", marked: false, slot: true },
            { url: "?account=a2", swap: "outer", marked: false, slot: true },
          ]) &&
        lazy.loaded > 0 && lazy.failed > 0,
      `data: a lazy detail through the runtime (${JSON.stringify(lazy)})`,
    );
    await closeIsolated(q);
  }

  /* --------------------------------------------------------- columns */
  {
    const p = await open();
    await centre(p, "#cat-dt-cols");
    const sheets = await p.evaluate(() => document.querySelectorAll("style").length);
    const menu = () =>
      p.$$eval(
        "#cat-dt-cols [data-col-toggle]",
        (boxes) =>
          boxes.map((b) => `${b.getAttribute("data-col-toggle")}:${(b as HTMLInputElement).checked ? 1 : 0}`).join(),
      );
    let state = await shape(p, "cat-dt-cols");
    check(
      (await menu()) === "plan:1,owner:0,seats:1" &&
        state.columns.join() === "data-table__select,data-table__expand,name,status,plan,seats" && state.aligned &&
        state.spans.length === 2 && state.spans.every((s) => s === 6),
      `data: columns as the server rendered them (${await menu()} ${JSON.stringify(state)})`,
    );

    // Tick Owner: its cells show in every row, and whatever spans the table grows.
    await p.click("#cat-dt-cols-columns [data-toggle]");
    await pause(300);
    await p.click('#cat-dt-cols [data-col-toggle="owner"]');
    const panelOpen = await p.$eval("#cat-dt-cols-columns-panel", (el) => el.getClientRects().length > 0);
    await p.click(toggleOf("cat-dt-cols", "a1"));
    await pause(400);
    state = await shape(p, "cat-dt-cols");
    check(
      state.columns.join() === "data-table__select,data-table__expand,name,status,plan,owner,seats" && state.aligned &&
        state.spans.length === 3 && state.spans.every((s) => s === 7) && state.overflow <= 0,
      `data: showing a column (${JSON.stringify(state)})`,
    );
    check(panelOpen, "data: the Columns menu shuts when a box is ticked");

    // Untick Plan: gone from the header, the body and the stored choice.
    await p.click("#cat-dt-cols-columns [data-toggle]");
    await pause(300);
    await p.click('#cat-dt-cols [data-col-toggle="plan"]');
    state = await shape(p, "cat-dt-cols");
    const stored = await p.evaluate(() => localStorage.getItem("ui-data-table-columns:cat-dt-cols"));
    let seen = await probeOf(p);
    check(
      state.columns.join() === "data-table__select,data-table__expand,name,status,owner,seats" && state.aligned &&
        state.spans.every((s) => s === 6) && stored === '{"plan":false,"owner":true,"seats":true}',
      `data: hiding a column (${JSON.stringify(state)} ${stored})`,
    );
    check(
      JSON.stringify(seen.events.filter((e) => e.type === "data-table:columns").at(-1)?.detail) ===
        '{"hidden":["plan"],"visible":["owner","seats"]}',
      `data: data-table:columns (${JSON.stringify(seen.events)})`,
    );
    // Hidden with the attribute on each cell: no stylesheet is generated (CSP).
    const how = await p.$eval("#cat-dt-cols", (table) => ({
      attribute: [...table.querySelectorAll('[data-col="plan"]')].every((c) => (c as HTMLElement).hidden),
      cells: table.querySelectorAll('[data-col="plan"]').length,
      sheets: document.querySelectorAll("style").length,
      inline: table.querySelectorAll("[data-col][style]").length,
    }));
    check(
      how.attribute && how.cells === 5 && how.sheets === sheets && how.inline === 0,
      `data: how a column is hidden (${JSON.stringify(how)})`,
    );

    // The search box and the selection work on what is left.
    await p.type("#cat-dt-cols [data-table-search]", "lab");
    state = await shape(p, "cat-dt-cols");
    check(state.rows.join() === "a4", `data: search with a column hidden (${JSON.stringify(state.rows)})`);
    await p.$eval("#cat-dt-cols [data-table-search]", (el) => {
      (el as HTMLInputElement).value = "";
      el.dispatchEvent(new Event("input", { bubbles: true }));
    });

    // After a swap the server's markup is back; the choice is applied again.
    await p.evaluate(() => {
      const w = window as unknown as { original: string };
      const next = new DOMParser().parseFromString(w.original, "text/html").getElementById("cat-dt-cols")!;
      document.getElementById("cat-dt-cols")!.replaceWith(next);
      next.dispatchEvent(new CustomEvent("rapid:swapped", { bubbles: true, detail: { method: "GET" } }));
    });
    await pause(300);
    state = await shape(p, "cat-dt-cols");
    check(
      (await menu()) === "plan:0,owner:1,seats:1" &&
        state.columns.join() === "data-table__select,data-table__expand,name,status,owner,seats" &&
        state.spans.every((s) => s === 6) && state.details.join() === "a1",
      `data: the column choice after a swap (${await menu()} ${JSON.stringify(state)})`,
    );

    // And on the next visit.
    await p.reload({ waitUntil: "networkidle0" });
    state = await shape(p, "cat-dt-cols");
    check(
      (await menu()) === "plan:0,owner:1,seats:1" &&
        state.columns.join() === "data-table__select,data-table__expand,name,status,owner,seats",
      `data: the column choice on reload (${await menu()} ${JSON.stringify(state.columns)})`,
    );

    // The form never submits while the script runs (every tick has applied).
    await p.$eval("#cat-dt-cols-columns-form", (form) => (form as HTMLFormElement).requestSubmit());
    seen = await probeOf(p);
    check(seen.submits.length === 0, `data: the Columns form submits with the script on (${JSON.stringify(seen)})`);

    // Many columns: a search box in the menu; the first column and the one pinEnd pins are not offered.
    await centre(p, "#cat-dt-cols-many");
    await p.click("#cat-dt-cols-many-columns [data-toggle]");
    await pause(300);
    await p.keyboard.type("ren");
    await pause(150);
    const many = await p.$eval("#cat-dt-cols-many", (table) => {
      const boxes = [...table.querySelectorAll<HTMLInputElement>("[data-col-toggle]")];
      return {
        offered: boxes.map((b) => b.getAttribute("data-col-toggle")).join(),
        found: boxes.filter((b) => b.getClientRects().length > 0).map((b) => b.getAttribute("data-col-toggle")).join(),
        search: document.activeElement?.matches("[data-dropdown-search]") ?? false,
      };
    });
    check(
      many.offered === "region,plan,owner,renewal,billing,usage,seats,invoices,tickets" && many.found === "renewal" &&
        many.search,
      `data: a long Columns menu (${JSON.stringify(many)})`,
    );
    await p.click('#cat-dt-cols-many [data-col-toggle="renewal"]');
    await pause(200);
    const pinned = await p.$eval("#cat-dt-cols-many", (table) => {
      const box = table.querySelector(".data-table__scroll")!;
      box.scrollLeft = 200;
      const last = table.querySelector("thead th:last-child")!;
      return {
        scrolled: box.scrollLeft > 0,
        last: last.getAttribute("data-col"),
        stuck: Math.abs(last.getBoundingClientRect().right - box.getBoundingClientRect().right),
        hidden: table.querySelector('th[data-col="renewal"]')!.getClientRects().length,
      };
    });
    check(
      pinned.scrolled && pinned.last === "notes" && pinned.stuck < 2 && pinned.hidden === 0,
      `data: pinEnd with a column hidden (${JSON.stringify(pinned)})`,
    );
    await closeIsolated(p);
  }

  /* ----------------------------------------------- filters, client side */
  {
    const p = await open();
    const type = async (selector: string, text: string) => {
      await p.$eval(selector, (el) => {
        (el as HTMLInputElement).value = "";
        el.dispatchEvent(new Event("input", { bubbles: true }));
      });
      if (text) await p.type(selector, text);
    };
    /** Picks a filter select's option the way a person does: open the list, click the option. */
    const pick = async (id: string, value: string) => {
      await p.click(`#${id}`);
      await pause(300);
      await p.click(`#${id}-listbox [role="option"][data-value="${value}"]`);
      await pause(300);
    };
    // One type each.
    await centre(p, "#cat-dt-filter-text");
    await type("#cat-dt-filter-text-filter-name", "LAB");
    const text = (await shape(p, "cat-dt-filter-text")).rows.join();
    await centre(p, "#cat-dt-filter-select");
    const sticky = await p.$eval("#cat-dt-filter-select", (table) => {
      const cell = table.querySelector(".data-table__filters > td")!;
      const style = getComputedStyle(cell);
      return { position: style.position, top: style.top, head: table.querySelector("thead th")!.clientHeight };
    });
    await pick("cat-dt-filter-select-filter-status", "Active");
    const active = (await shape(p, "cat-dt-filter-select")).rows.join();
    await pick("cat-dt-filter-select-filter-status", "Trial");
    const trial = (await shape(p, "cat-dt-filter-select")).rows.join();
    await pick("cat-dt-filter-select-filter-status", "");
    const any = (await shape(p, "cat-dt-filter-select")).rows.join();
    check(text === "a4", `data: a text column filter matches anywhere, any case (${text})`);
    check(
      active === "a1,a3" && trial === "a4" && any === "a1,a2,a3,a4",
      `data: a select column filter matches whole words ("Active" must not keep "Inactive") (${active} | ${trial} | ${any})`,
    );
    check(
      sticky.position === "sticky" && parseFloat(sticky.top) > 0 && Math.abs(parseFloat(sticky.top) - 34) < 1,
      `data: the filter row is not sticky under the header (${JSON.stringify(sticky)})`,
    );

    // Everything at once: two text filters, two selects, the toolbar's
    // search box, selection and details.
    await centre(p, "#cat-dt-all");
    // DOM clicks: a2's detail row slides open and pushes the rows down, so
    // a pointer click aimed at a4 during that lands on a3 (the weekly
    // health run caught it: details came back a2,a3).
    await p.$eval(toggleOf("cat-dt-all", "a2"), (el) => (el as HTMLElement).click());
    await p.$eval(toggleOf("cat-dt-all", "a4"), (el) => (el as HTMLElement).click());
    await pause(400);
    await type("#cat-dt-all-filter-name", "north");
    let state = await shape(p, "cat-dt-all");
    check(
      state.rows.join() === "a1,a4" && state.details.join() === "a4" && !state.empty,
      `data: a column filter hides a row and its open detail (${JSON.stringify(state)})`,
    );
    await pick("cat-dt-all-filter-plan", "Team");
    await type("#cat-dt-all-filter-owner", "lovelace");
    state = await shape(p, "cat-dt-all");
    check(state.rows.join() === "a4", `data: column filters combine with AND (${JSON.stringify(state.rows)})`);
    await type("#cat-dt-all-filter-owner", "");
    await type("#cat-dt-all [data-table-search]:not([data-filter-col])", "24");
    state = await shape(p, "cat-dt-all");
    check(state.rows.join() === "a1", `data: column filters AND the search box (${JSON.stringify(state.rows)})`);
    await type("#cat-dt-all [data-table-search]:not([data-filter-col])", "");

    // A column filter looks at its own column: "Grace" owns a row, but is in no name.
    await type("#cat-dt-all-filter-name", "grace");
    state = await shape(p, "cat-dt-all");
    check(
      state.rows.length === 0 && state.details.length === 0 && state.empty,
      `data: a column filter matched another column, or the empty note is missing (${JSON.stringify(state)})`,
    );
    await type("#cat-dt-all-filter-name", "");
    await pick("cat-dt-all-filter-plan", "");
    state = await shape(p, "cat-dt-all");
    check(
      state.rows.length === 4 && state.details.join() === "a2,a4" && !state.empty,
      `data: clearing the filters brings rows and their open details back (${JSON.stringify(state)})`,
    );
    // A detail is never an item: words only a detail holds match no row,
    // and a detail is never counted as a match.
    await type("#cat-dt-all [data-table-search]:not([data-filter-col])", "owned by");
    state = await shape(p, "cat-dt-all");
    check(
      state.rows.length === 0 && state.details.length === 0 && state.empty,
      `data: a detail row is matched or counted by the filter (${JSON.stringify(state)})`,
    );
    await type("#cat-dt-all [data-table-search]:not([data-filter-col])", "");

    // The clear button of a text filter, selection while filtered, and a
    // hidden column taking its filter with it.
    await type("#cat-dt-all-filter-name", "fab");
    await p.click('#cat-dt-all [data-select-row][value="a3"]');
    const bar = await p.$eval("#cat-dt-all [data-bulk-count]", (el) => el.getClientRects().length && el.textContent);
    await domClick(p, "#cat-dt-all [data-bulk-clear]");
    await p.click("#cat-dt-all .data-table__filter [data-input-clear-button]");
    state = await shape(p, "cat-dt-all");
    check(
      bar === "1 row selected" && state.rows.length === 4,
      `data: selecting a filtered row, then the filter's clear button (${bar} ${JSON.stringify(state.rows)})`,
    );
    await p.click("#cat-dt-all-columns [data-toggle]");
    await pause(300);
    await p.click('#cat-dt-all [data-col-toggle="owner"]');
    const ownerFilter = await p.$eval("#cat-dt-all-filter-owner", (el) => el.getClientRects().length);
    state = await shape(p, "cat-dt-all");
    check(
      ownerFilter === 0 && state.aligned && !state.columns.includes("owner"),
      `data: a hidden column keeps its filter cell (${ownerFilter} ${JSON.stringify(state.columns)})`,
    );
    const names = await p.$$eval("#cat-dt-all [data-col-filter]", (els) =>
      els.map((el) => {
        const named = el.matches("select") ? document.getElementById(el.id.replace(/-native$/, ""))! : el;
        return named.getAttribute("aria-label");
      }).join());
    check(
      names === "Filter Name,Filter Status,Filter Plan,Filter by owner",
      `data: filter controls are not named (${names})`,
    );

    // The orders table, as a static page has it: filtered here, every
    // detail rendered with it. "Shipped" must not keep "Unshipped".
    await centre(p, "#orders");
    await pick("orders-filter-status", "Shipped");
    const shipped = (await shape(p, "orders")).rows.join();
    await type("#orders-filter-customer", "north");
    await p.click(toggleOf("orders", "SO-1045"));
    await pause(400);
    const orders = await shape(p, "orders");
    const detail = await p.$eval("#orders-detail-SO-1045", (el) => el.textContent!.includes("Northwind Foods"));
    check(
      shipped === "SO-1041,SO-1045,SO-1047" && orders.rows.join() === "SO-1041,SO-1045" &&
        orders.details.join() === "SO-1045" && detail,
      `data: the orders table on a static page (${shipped} ${JSON.stringify(orders)})`,
    );
    await closeIsolated(p);
  }

  /* --------------------------- filters, server side (the forms' wiring) */
  {
    const p = await open();
    await centre(p, "#cat-dt-server");
    const wiring = await p.$eval("#cat-dt-server", (table) => {
      const form = (selector: string) => table.querySelector<HTMLInputElement>(selector)?.form?.id;
      const filters = document.getElementById("cat-dt-server-filters")!;
      return {
        text: form("#cat-dt-server-filter-name"),
        select: form("#cat-dt-server-filter-status-native"),
        box: form("[data-select-row]"),
        swap: ["data-action", "data-method", "data-target", "data-swap"].map((a) => filters.getAttribute(a)).join(),
        push: filters.hasAttribute("data-push"),
        apply: table.querySelector(".data-table__filter-apply")!.getClientRects().length,
        columnsApply: table.querySelector(".data-table__columns-apply")!.getClientRects().length,
        // The request's column choice: Owner was not in it.
        columns: [...table.querySelectorAll("thead th[data-col]")].filter((th) => th.getClientRects().length).map((
          th,
        ) => th.getAttribute("data-col")).join(),
        stored: localStorage.getItem("ui-data-table-columns:cat-dt-server"),
        nested: document.querySelectorAll("form form").length,
      };
    });
    check(
      wiring.text === "cat-dt-server-filters" && wiring.select === "cat-dt-server-filters" &&
        wiring.box === "cat-dt-server-bulk" && wiring.swap === "?filtered,get,#cat-dt-server,outer" && wiring.push &&
        wiring.nested === 0,
      `data: the filter form's wiring (${JSON.stringify(wiring)})`,
    );
    check(
      wiring.apply === 0 && wiring.columnsApply === 0,
      `data: an Apply button shows while the script runs (${JSON.stringify(wiring)})`,
    );
    check(
      wiring.columns === "name,status,plan" && wiring.stored === '{"status":true,"plan":true,"owner":false}',
      `data: a column choice from the request (${JSON.stringify(wiring)})`,
    );

    // Enter in a text filter submits the filter form: its fields, the
    // hidden state, and nothing of the bulk form.
    const sent = (fields: [string, string][]) => fields.map(([k, v]) => `${k}=${v}`).join("&");
    await p.focus("#cat-dt-server-filter-name");
    await p.keyboard.press("Enter");
    let seen = await probeOf(p);
    check(
      seen.submits.length === 1 && seen.submits[0].form === "cat-dt-server-filters" &&
        sent(seen.submits[0].fields) === "sort=name&dir=asc&cols=&cols=status&cols=plan&q=north&status=&plan=",
      `data: Enter in a text filter (${JSON.stringify(seen.submits)})`,
    );
    // A pick in a select submits it too.
    await p.click("#cat-dt-server-filter-status");
    await pause(300);
    await p.click('#cat-dt-server-filter-status-listbox [role="option"][data-value="Trial"]');
    await pause(300);
    seen = await probeOf(p);
    check(
      seen.submits.length === 2 && seen.submits[1].form === "cat-dt-server-filters" &&
        sent(seen.submits[1].fields).endsWith("q=north&status=Trial&plan="),
      `data: a pick in a select filter (${JSON.stringify(seen.submits)})`,
    );
    // The bulk form and a row action keep to themselves.
    await p.click('#cat-dt-server [data-select-row][value="a1"]');
    await domClick(p, '#cat-dt-server [data-bulk-bar] button[type="submit"]');
    await domClick(p, '[data-row-actions="#cat-dt-server-row-a4-strip"]');
    await pause(400);
    await domClick(p, '#cat-dt-server-row-a4-strip form[action="?lock"] button');
    seen = await probeOf(p);
    check(
      seen.submits.length === 4 && seen.submits[2].form === "cat-dt-server-bulk" &&
        sent(seen.submits[2].fields) === "op=archive&selected=a1" &&
        sent(seen.submits[3].fields) === "_csrf=demo-token&id=a4",
      `data: the bulk form and a row action beside the filter form (${JSON.stringify(seen.submits.slice(2))})`,
    );
    await closeIsolated(p);
  }

  /* --------------------------------------------------- scripting off */
  {
    const p = await open({ js: false });
    const plain = await p.evaluate(() => {
      const shown = (el: Element | null) => !!el && el.getClientRects().length > 0;
      const all = (selector: string) => [...document.querySelectorAll(selector)];
      const columns = document.getElementById("cat-dt-server-columns")!;
      const status = document.getElementById("cat-dt-server-filter-status-native") as HTMLSelectElement;
      return {
        // Every detail shows; there is nothing to toggle.
        details: all("#cat-dt-detail .data-table__detail").filter(shown).length,
        toggles: all("#cat-dt-detail [data-row-expand]").filter(shown).length,
        // A lazy detail is its link.
        links: all("#cat-dt-lazy .data-table__detail-link").filter(shown).map((a) => a.getAttribute("href")).join(),
        skeletons: all("#cat-dt-lazy .data-table__detail-skeleton").filter(shown).length,
        // The filter form's button, and a native select to choose with.
        apply: shown(document.querySelector("#cat-dt-server .data-table__filter-apply")),
        select: shown(status) && status.form?.id,
        // Filters that only a script can run are not shown; the server's are.
        clientFilters: shown(document.querySelector("#cat-dt-filter-text .data-table__filters")),
        serverFilters: shown(document.querySelector("#cat-dt-server .data-table__filters")),
        // The Columns menu is its form, in flow, with its button.
        trigger: shown(columns.querySelector(".dropdown__trigger")),
        panel: getComputedStyle(columns.querySelector(".dropdown__panel")!).position,
        boxes: all("#cat-dt-server [data-col-toggle]").filter(shown).length,
        columnsApply: shown(columns.querySelector(".data-table__columns-apply")),
        overflow: document.documentElement.scrollWidth - innerWidth,
      };
    });
    check(
      plain.details === 3 && plain.toggles === 0,
      `data: without the script a detail is hidden, or a dead toggle shows (${JSON.stringify(plain)})`,
    );
    check(
      plain.links === "?account=a1,?account=a2,?account=a3" && plain.skeletons === 0,
      `data: without the script a lazy detail has no link (${JSON.stringify(plain)})`,
    );
    check(
      plain.apply && plain.select === "cat-dt-server-filters" && !plain.trigger && plain.panel === "static" &&
        plain.boxes === 3 && plain.columnsApply && plain.overflow <= 0,
      `data: the filter and Columns forms without the script (${JSON.stringify(plain)})`,
    );
    check(
      !plain.clientFilters && plain.serverFilters,
      `data: without the script, client-side filters are dead controls (${JSON.stringify(plain)})`,
    );
    // Apply: a GET with the filters and the kept state, nothing of the bulk form.
    await p.select("#cat-dt-server-filter-status-native", "Active");
    await Promise.all([
      p.waitForNavigation({ waitUntil: "load" }),
      p.click("#cat-dt-server .data-table__filter-apply"),
    ]);
    const filtered = new URL(p.url()).searchParams;
    check(
      filtered.get("q") === "north" && filtered.get("status") === "Active" && filtered.get("sort") === "name" &&
        filtered.getAll("cols").join() === ",status,plan" && !filtered.has("selected") && !filtered.has("op") &&
        !filtered.has("_csrf"),
      `data: the filter form's GET without the script (${filtered})`,
    );
    // The Columns form: one entry per ticked box, plus the empty one.
    await p.click('#cat-dt-server [data-col-toggle="plan"]');
    await Promise.all([
      p.waitForNavigation({ waitUntil: "load" }),
      p.click("#cat-dt-server .data-table__columns-apply"),
    ]);
    const chosen = new URL(p.url()).searchParams;
    check(
      chosen.getAll("cols").join() === ",status" && chosen.get("sort") === "name" && !chosen.has("q"),
      `data: the Columns form's GET without the script (${chosen})`,
    );
    await closeIsolated(p);
  }

  /* ------------------------------------------------------------ 375px */
  {
    const p = await open({ width: 375 });
    // Cards: the toggle at the card's top end, the detail hanging under its card.
    await centre(p, "#cat-dt-detail-cards");
    const gap = await p.$eval("#cat-dt-detail-cards", (table) => {
      const rows = [...table.querySelectorAll(".data-table__row")];
      return rows[2].getBoundingClientRect().top - rows[1].getBoundingClientRect().bottom;
    });
    await p.click(toggleOf("cat-dt-detail-cards", "a2"));
    await pause(400);
    const card = await p.$eval("#cat-dt-detail-cards", (table) => {
      const row = table.querySelector<HTMLElement>('[data-row-key="a2"]')!;
      const detail = document.getElementById("cat-dt-detail-cards-detail-a2")!.querySelector("td")!;
      const toggle = row.querySelector("[data-row-expand]")!.getBoundingClientRect();
      const title = row.querySelector("td.data-table__expand + td")!;
      const kebab = row.querySelector("[data-row-actions]")!.getBoundingClientRect();
      const r = row.getBoundingClientRect();
      const d = detail.getBoundingClientRect();
      return {
        joined: Math.abs(d.top - r.bottom) < 1.5 && Math.abs(d.left - r.left) < 1.5 &&
          Math.abs(d.right - r.right) < 1.5,
        square: getComputedStyle(row).borderEndEndRadius,
        round: getComputedStyle(detail).borderEndEndRadius,
        height: d.height,
        // One line: checkbox, title, toggle, kebab.
        line: Math.abs((toggle.top + toggle.bottom) / 2 - (kebab.top + kebab.bottom) / 2),
        order: title.getBoundingClientRect().left < toggle.left && toggle.right <= kebab.left + 1,
        title: title.textContent!.trim() + "/" + getComputedStyle(title).fontWeight,
        overflow: document.documentElement.scrollWidth - innerWidth,
      };
    });
    check(
      Math.abs(gap - 12) < 1.5,
      `data: cards with (shut) details between them lose their gap (${gap}px)`,
    );
    check(
      card.joined && card.square === "0px" && card.round !== "0px" && card.height > 40 && card.line < 6 &&
        card.order && card.title === "Contoso/600" && card.overflow <= 0,
      `data: a detail under its card at 375 (${JSON.stringify(card)})`,
    );

    // Cards with filters: the header is hidden from sight, the filters are not;
    // the value a filter was rendered with is applied on load.
    await centre(p, "#cat-dt-filter-cards");
    const cards = await p.$eval("#cat-dt-filter-cards", (table) => {
      const name = document.getElementById("cat-dt-filter-cards-filter-name")!.getBoundingClientRect();
      const status = document.getElementById("cat-dt-filter-cards-filter-status")!.getBoundingClientRect();
      // The heading row is clipped to a pixel (still there for assistive technology).
      const heading = table.querySelector("thead tr")!.getBoundingClientRect();
      return {
        name: name.width > 100 && name.right <= innerWidth,
        status: status.width > 100 && status.right <= innerWidth,
        heading: heading.width <= 1 && heading.height <= 1,
        rows: [...table.querySelectorAll(".data-table__row")].filter((r) => r.getClientRects().length).map((r) =>
          r.getAttribute("data-row-key")
        ).join(),
        overflow: document.documentElement.scrollWidth - innerWidth,
      };
    });
    check(
      cards.name && cards.status && cards.heading && cards.rows === "a1,a3" && cards.overflow <= 0,
      `data: filters above the cards at 375 (${JSON.stringify(cards)})`,
    );
    await p.type("#cat-dt-filter-cards-filter-name", "fab");
    const narrowed = (await shape(p, "cat-dt-filter-cards")).rows.join();
    check(narrowed === "a3", `data: a card filter at 375 (${narrowed})`);

    // The scrolling table, everything on: a detail stays in view, the
    // Columns menu opens inside the viewport, the page does not scroll sideways.
    await centre(p, "#cat-dt-all");
    await p.click(toggleOf("cat-dt-all", "a1"));
    await pause(400);
    await p.click("#cat-dt-all-columns [data-toggle]");
    await pause(400);
    const phone = await p.$eval("#cat-dt-all", (table) => {
      const box = table.querySelector(".data-table__scroll")!;
      const wrap = table.querySelector("#cat-dt-all-detail-a1 .data-table__detail-wrap")!.getBoundingClientRect();
      const panel = document.getElementById("cat-dt-all-columns-panel")!.getBoundingClientRect();
      const toggle = table.querySelector("[data-row-expand]")!.getBoundingClientRect();
      return {
        scrolls: box.scrollWidth > box.clientWidth,
        detail: wrap.width <= box.clientWidth + 1 && wrap.left >= box.getBoundingClientRect().left - 1,
        panel: panel.width > 0 && panel.left >= 0 && panel.right <= innerWidth,
        target: Math.min(toggle.width, toggle.height),
        overflow: document.documentElement.scrollWidth - innerWidth,
      };
    });
    check(
      phone.scrolls && phone.detail && phone.panel && phone.target >= 24 && phone.overflow <= 0,
      `data: details, filters and the Columns menu at 375 (${JSON.stringify(phone)})`,
    );
    await closeIsolated(p);

    // Scripting off at 375: every card's detail shows, as a block under it.
    const q = await open({ width: 375, js: false });
    const off = await q.$eval("#cat-dt-detail-cards", (table) => ({
      details: [...table.querySelectorAll(".data-table__detail")].filter((r) => r.getClientRects().length).length,
      display: getComputedStyle(table.querySelector(".data-table__detail")!).display,
      // Inside its table (the page itself is wider than a phone without its script).
      overflow: Math.max(...[...table.querySelectorAll(".data-table__detail > td")].map((td) =>
        td.getBoundingClientRect().right
      )) -
        table.getBoundingClientRect().right,
    }));
    check(
      off.details === 3 && off.display === "block" && off.overflow <= 1,
      `data: card details without the script at 375 (${JSON.stringify(off)})`,
    );
    await closeIsolated(q);
  }
}

/**
 * The data-grid opt-ins of DataTable (2026-12-17): sections that fold with
 * subtotals and sticky headings, tiny charts, cells edited in place, cards
 * under section headings on a phone, and rows the server pushes, which glow.
 * Outcomes, measured: rows on screen, positions, widths, posted fields.
 */
export async function dataGridMocks(group: string): Promise<void> {
  if (group !== "data") return;
  const open = async (width = 1280, reduced = false) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([
      { name: "prefers-color-scheme", value: "light" },
      { name: "prefers-reduced-motion", value: reduced ? "reduce" : "no-preference" },
    ]);
    await p.setViewport({ width, height: 900 });
    p.on("pageerror", (e) => fail(`${fileOf("data-table")} (data grid): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf("data-table")}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };

  // Sections: fold and unfold, subtotals, a sticky heading.
  {
    const p = await open();
    const r = await p.evaluate(async () => {
      const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));
      const table = document.querySelector<HTMLElement>("#cat-grid-sections")!;
      table.scrollIntoView({ block: "center", behavior: "instant" });
      const shown = () =>
        [...table.querySelectorAll("tr.data-table__row")].filter((row) => row.getClientRects().length).length;
      const toggle = (group: string) =>
        table.querySelector<HTMLButtonElement>(`tbody[data-group="${group}"] [data-group-toggle]`)!;
      const start = shown();
      const partnersStart = toggle("Partners").getAttribute("aria-expanded");
      toggle("Marketing").click();
      await sleep(50);
      const folded = shown();
      const marketingAria = toggle("Marketing").getAttribute("aria-expanded");
      const subtotalWhileFolded = Boolean(
        table.querySelector('tbody[data-group="Marketing"] .data-table__subtotal')?.getClientRects().length,
      );
      let event: unknown = null;
      table.addEventListener("data-table:group", (e) => (event = (e as CustomEvent).detail), { once: true });
      toggle("Partners").click();
      await sleep(400);
      const unfolded = shown();
      toggle("Marketing").click();
      await sleep(400);
      const subtotals = [...table.querySelectorAll(".data-table__subtotal")].map((row) =>
        row.querySelector("td.data-table__num")?.textContent?.trim()
      );
      // Sticky: scroll the capped box until Product's rows pass under the header.
      const box = table.querySelector<HTMLElement>(".data-table__scroll")!;
      const heading = table.querySelector<HTMLElement>('tbody[data-group="Product"] .data-table__group > th')!;
      // The header's cells are what stick (thead itself scrolls away).
      const head = table.querySelector("thead th:not(.data-table__select)")!;
      const row = table.querySelector<HTMLElement>('tr[data-row-key="log"]')!;
      box.scrollTop += row.getBoundingClientRect().top - head.getBoundingClientRect().bottom - 10;
      await sleep(80);
      const headBottom = head.getBoundingClientRect().bottom;
      const stuckTop = heading.getBoundingClientRect().top;
      const docsUnder = table.querySelector<HTMLElement>('tr[data-row-key="docs"]')!.getBoundingClientRect().top <
        heading.getBoundingClientRect().bottom;
      const hit = document.elementFromPoint(heading.getBoundingClientRect().left + 40, stuckTop + 6);
      return {
        start,
        partnersStart,
        folded,
        marketingAria,
        subtotalWhileFolded,
        unfolded,
        event,
        subtotals,
        headBottom,
        stuckTop,
        docsUnder,
        hitHeading: Boolean(hit && heading.contains(hit)),
      };
    });
    check(
      r.start === 5 && r.partnersStart === "false",
      `DataTable groups: a group rendered folded shows its rows (${r.start} rows, aria-expanded ${r.partnersStart})`,
    );
    check(
      r.folded === 2 && r.marketingAria === "false" && r.subtotalWhileFolded,
      `DataTable groups: folding Marketing leaves ${r.folded} rows (want 2), aria-expanded ${r.marketingAria}, subtotal shown ${r.subtotalWhileFolded}`,
    );
    check(
      r.unfolded === 4 && JSON.stringify(r.event) === JSON.stringify({ group: "Partners", collapsed: false }),
      `DataTable groups: unfolding Partners shows ${r.unfolded} rows (want 4), event ${JSON.stringify(r.event)}`,
    );
    check(
      r.subtotals.join() === "7,946,6,947,506",
      `DataTable groups: subtotals read ${r.subtotals.join(" | ")} (want 7,946 | 6,947 | 506)`,
    );
    check(
      Math.abs(r.stuckTop - r.headBottom) <= 1.5 && r.docsUnder && r.hitHeading,
      `DataTable groups.sticky: the heading sits at ${r.stuckTop}, not under the header (${r.headBottom}), or rows do not pass beneath it`,
    );
    await p.close();
  }

  // Tiny charts, an editable cell by keyboard, compact in a flush card.
  {
    const p = await open();
    const bars = await p.evaluate(() => {
      const table = document.querySelector<HTMLElement>("#cat-grid-charts")!;
      table.scrollIntoView({ block: "center", behavior: "instant" });
      return [...table.querySelectorAll<HTMLElement>("tr.data-table__row")].map((row) => {
        const bar = row.querySelector(".data-table__chart--bar")!;
        const track = bar.querySelector(".data-table__chart-track")!.getBoundingClientRect().width;
        const fill = bar.querySelector(".data-table__chart-fill")!.getBoundingClientRect().width;
        const columns = [...row.querySelectorAll(".data-table__chart--bars .data-table__chart-fill")].map((c) =>
          c.getBoundingClientRect().height
        );
        return {
          share: fill / track,
          text: bar.querySelector(".data-table__chart-value")?.textContent?.trim(),
          spoken: row.querySelector(".data-table__chart--bars .sr-only")?.textContent?.trim(),
          hidden: [...row.querySelectorAll(".data-table__chart-svg")].every((svg) =>
            svg.getAttribute("aria-hidden") === "true"
          ),
          columns,
        };
      });
    });
    const clicks = [4812, 1930, 1204, 6105, 842];
    const largest = Math.max(...clicks);
    check(
      bars.length === 5 && bars.every((b, i) => Math.abs(b.share - clicks[i] / largest) < 0.02),
      `DataTable chart bar: widths are not the value over the column's largest (${
        bars.map((b) => b.share.toFixed(2))
      })`,
    );
    check(
      bars[0]?.text === "4,812" && bars.every((b) => b.hidden),
      `DataTable chart: the value is not text beside a hidden picture (${bars[0]?.text})`,
    );
    const week = bars[0]?.columns ?? [];
    check(
      bars[0]?.spoken === "Last 7 days: 3, 5, 4, 8, 9, 7, 10" && week.length === 7 &&
        Math.abs(week[6] / week[0] - 10 / 3) < 0.2,
      `DataTable chart bars: the series is not spoken, or the columns are not proportional (${
        bars[0]?.spoken
      }; ${week})`,
    );

    // Edit by keyboard: F2 opens, Escape cancels, Enter posts the cell's own form.
    await p.evaluate(() => {
      const cell = document.querySelector<HTMLElement>('#cat-grid-edit tr[data-row-key="spring"] td')!;
      cell.scrollIntoView({ block: "center", behavior: "instant" });
      cell.querySelector<HTMLElement>("[data-inline-edit-open]")!.focus();
      (globalThis as unknown as { posted: unknown[] }).posted = [];
      document.addEventListener("submit", (event) => {
        const form = event.target as HTMLFormElement;
        event.preventDefault();
        (globalThis as unknown as { posted: unknown[] }).posted.push({
          fields: [...new FormData(form).entries()].map(([k, v]) => `${k}=${v}`),
          action: form.getAttribute("data-action"),
          target: form.getAttribute("data-target"),
          swap: form.getAttribute("data-swap"),
          inForm: Boolean(form.parentElement?.closest("form")),
        });
      });
    });
    const input = "#cat-grid-edit-edit-name-spring-input";
    await p.keyboard.press("F2");
    await pause(150);
    const opened = await p.evaluate((sel) => document.activeElement === document.querySelector(sel), input);
    await p.keyboard.type("Spring sale");
    await p.keyboard.press("Escape");
    await pause(150);
    const cancelled = await p.evaluate((sel) => ({
      value: document.querySelector<HTMLInputElement>(sel)!.value,
      editing: document.querySelector("#cat-grid-edit-edit-name-spring")!.hasAttribute("data-editing"),
      focus: document.activeElement?.matches("[data-inline-edit-open]") ?? false,
    }), input);
    check(opened, "DataTable edit: F2 in the cell did not open its editor with focus in the field");
    check(
      cancelled.value === "Spring launch" && !cancelled.editing && cancelled.focus,
      `DataTable edit: Escape did not restore the value and close (${JSON.stringify(cancelled)})`,
    );
    await p.keyboard.press("Enter");
    await pause(150);
    await p.evaluate((sel) => (document.querySelector<HTMLInputElement>(sel)!.value = ""), input);
    await p.keyboard.type("Spring sale");
    await p.keyboard.press("Enter");
    await pause(200);
    const posted = await p.evaluate(() => (globalThis as unknown as { posted: Record<string, unknown>[] }).posted);
    check(
      posted.length === 1 && JSON.stringify(posted[0].fields).includes('"name=Spring sale"') &&
        posted[0].action === "?cell=spring" && posted[0].target === "#cat-grid-edit-edit-name-spring" &&
        posted[0].swap === "outer" && posted[0].inForm === false,
      `DataTable edit: Enter did not post the cell's own form to swap itself (${JSON.stringify(posted)})`,
    );

    const compact = await p.evaluate(() => {
      const table = document.querySelector<HTMLElement>("#cat-grid-compact")!;
      table.scrollIntoView({ block: "center", behavior: "instant" });
      const row = table.querySelector<HTMLElement>("tr.data-table__row")!;
      const text = row.querySelector<HTMLElement>("[data-inline-edit-open]")!;
      const card = table.closest(".card")!.getBoundingClientRect();
      const box = table.getBoundingClientRect();
      return {
        row: row.getBoundingClientRect().height,
        text: text.getBoundingClientRect().height,
        border: getComputedStyle(table).borderTopWidth,
        edges: Math.abs(box.left - card.left) <= 1.5 && Math.abs(box.right - card.right) <= 1.5,
      };
    });
    check(
      compact.row <= 29 && compact.text <= 28 && compact.text >= 24 && compact.border === "0px" && compact.edges,
      `DataTable compact in a flush card: row ${compact.row}px, editor ${compact.text}px, border ${compact.border}, edges ${compact.edges}`,
    );
    await p.close();
  }

  // On a phone: cards under their section headings, the subtotal with them.
  {
    const p = await open(375);
    const r = await p.evaluate(() => {
      const table = document.querySelector<HTMLElement>("#cat-grid-sections")!;
      table.scrollIntoView({ block: "start", behavior: "instant" });
      return [...table.querySelectorAll<HTMLElement>("tbody.data-table__section")].map((section) => {
        const heading = section.querySelector<HTMLElement>(".data-table__group")!.getBoundingClientRect();
        const subtotal = section.querySelector<HTMLElement>(".data-table__subtotal")!.getBoundingClientRect();
        const cards = [...section.querySelectorAll<HTMLElement>("tr.data-table__row")]
          .filter((row) => row.getClientRects().length)
          .map((row) => row.getBoundingClientRect());
        return {
          group: section.dataset.group,
          heading: heading.height > 0,
          order: cards.every((c) => c.top >= subtotal.bottom - 1) && subtotal.top >= heading.bottom - 1,
          cards: cards.length,
          cardsAreCards: cards.every((c) => c.width > 250),
        };
      });
    });
    check(
      r.length === 3 && r.every((s) => s.heading && s.order && s.cardsAreCards) &&
        r.map((s) => s.cards).join() === "3,2,0",
      `DataTable groups on a phone: not heading, subtotal, then cards per section (${JSON.stringify(r)})`,
    );
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
    check(!overflow, "DataTable groups on a phone: the page scrolls sideways");
    await p.close();
  }

  // Pushed rows land, replace and glow; the glow goes again.
  for (const reduced of [false, true]) {
    const p = await open(1280, reduced);
    const tag = reduced ? " (reduced motion)" : "";
    const read = () =>
      p.evaluate(() =>
        [...document.querySelectorAll<HTMLTableRowElement>("#cat-grid-live tr[data-row-key]")].map((row) => ({
          key: row.dataset.rowKey,
          glow: getComputedStyle(row.cells[0]).backgroundColor,
          clicks: row.cells[2].querySelector(".data-table__chart-value")?.textContent?.trim(),
        }))
      );
    const none = (c: string) => c === "rgba(0, 0, 0, 0)" || c === "transparent";
    await p.evaluate(() =>
      document.querySelector("#cat-grid-live")!.scrollIntoView({ block: "center", behavior: "instant" })
    );
    await p.click("#cat-grid-live-new");
    await pause(450);
    const landed = await read();
    const announced = await p.evaluate(() => document.querySelector("[data-ui-announcer]")?.textContent ?? "");
    check(
      landed.length === 5 && landed[0].key === "n1" && !none(landed[0].glow) &&
        landed.slice(1).every((r) => none(r.glow)),
      `DataTable live${tag}: a pushed row did not land on top glowing (${JSON.stringify(landed)})`,
    );
    check(announced.includes("1 new row"), `DataTable live${tag}: the new row was not announced (${announced})`);
    await p.click("#cat-grid-live-update");
    await pause(450);
    const updated = await read();
    const spring = updated.find((r) => r.key === "spring");
    check(
      updated.length === 5 && spring?.clicks === "4,932" && !none(spring.glow),
      `DataTable live${tag}: a pushed known key did not replace its row glowing (${JSON.stringify(spring)})`,
    );
    await pause(2500);
    const after = await read();
    check(after.every((r) => none(r.glow)), `DataTable live${tag}: the glow stayed (${JSON.stringify(after)})`);
    if (!reduced) {
      // A log that grows at its end and keeps the newest five.
      for (let i = 0; i < 4; i++) {
        await p.click("#cat-grid-log-push");
        await pause(350);
      }
      const log = await p.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>("#cat-grid-log tr[data-row-key]")].map((row) => row.dataset.rowKey)
      );
      check(
        log.join() === "e0,e1,e2,e3,e4",
        `DataTable live insert append / max: the log reads ${log.join()} (want e0,e1,e2,e3,e4)`,
      );
    }
    await p.close();
  }
}

/**
 * UI review (data group): the fixes the data review asked for, each one
 * failing against the bundle before it. Phone checks run at 375.
 */
export async function uiReviewData(group: string): Promise<void> {
  if (group !== "data" && group !== "charts") return;
  const open = async (name: string, width = 1280, options: { touch?: boolean; js?: boolean } = {}) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width, height: 800, hasTouch: !!options.touch, isMobile: !!options.touch });
    if (options.js === false) await p.setJavaScriptEnabled(false);
    p.on("pageerror", (e) => fail(`${fileOf(name)} (UI review data): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };
  const block = async (what: string, run: () => Promise<void>) => {
    try {
      await run();
    } catch (e) {
      fail(`UI review data — ${what}: threw ${e}`);
    }
  };

  if (group === "charts") {
    await block("chart text alternative", async () => {
      const p = await open("chart");
      const r = await p.evaluate(() => {
        const el = document.getElementById("cat-chart-summary")!;
        const box = el.querySelector<HTMLElement>(".chart__data");
        const table = box?.querySelector("table");
        const summary = document.getElementById("cat-chart-summary-summary");
        return {
          described: el.getAttribute("aria-describedby"),
          rows: table?.tBodies[0]?.rows.length ?? 0,
          heads: [...(table?.tHead?.rows[0]?.cells ?? [])].map((c) => c.textContent),
          width: box?.getBoundingClientRect().width ?? -1,
          summary: summary?.textContent,
          legendHeights: [...document.querySelectorAll<HTMLElement>(".apexcharts-legend-series")].map((l) =>
            l.getBoundingClientRect().height
          ).filter((h) => h > 0),
        };
      });
      if (r.described !== "cat-chart-summary-summary cat-chart-summary-data") {
        fail(`chart: the summary and table must describe the chart (${r.described})`);
      }
      if (r.rows !== 6 || r.heads.join("|") !== "|Revenue|Costs") fail(`chart: the data table (${JSON.stringify(r)})`);
      if (r.width > 1) fail(`chart: the data table must be hidden from sight while the chart draws (${r.width}px)`);
      if (!r.summary?.includes("Revenue rose")) fail("chart: the summary text is missing");
      if (r.legendHeights.some((h) => h < 24)) fail(`chart: legend toggles under 24px (${r.legendHeights})`);
      await p.close();
      // Without script, the table takes the chart's place, inside the height the box reserved.
      const nojs = await open("chart", 1280, { js: false });
      const shown = await nojs.evaluate(() => {
        const el = document.getElementById("cat-chart-summary")!;
        return {
          width: el.querySelector<HTMLElement>(".chart__data")!.getBoundingClientRect().width,
          box: Math.round(el.getBoundingClientRect().height),
        };
      });
      if (shown.width < 200 || shown.box !== 215) {
        fail(`chart: without script the data table must show in the reserved box (${JSON.stringify(shown)})`);
      }
      await nojs.close();
    });
    return;
  }

  await block("data table: name, sort hints and ids, row link, totals", async () => {
    const p = await open("data-table");
    const r = await p.evaluate(() => {
      const root = document.getElementById("cat-dt-review")!;
      const table = root.querySelector("table")!;
      const sorts = [...root.querySelectorAll<HTMLAnchorElement>(".data-table__sort")];
      return {
        labelledby: table.getAttribute("aria-labelledby"),
        title: document.getElementById(table.getAttribute("aria-labelledby") ?? "")?.textContent?.trim(),
        ids: sorts.map((a) => a.id),
        hints: sorts.map((a) => !!a.querySelector(".data-table__sort-hint")),
        current: sorts.map((a) => a.closest("th")!.hasAttribute("aria-sort")),
        headText: sorts[1]?.textContent?.trim(),
        foot: table.tFoot?.textContent?.replace(/\s+/g, " ").trim(),
        link: root.querySelector<HTMLAnchorElement>("tbody .data-table__row-link")?.getAttribute("href"),
        template: !!root.querySelector(":scope > template[data-table-error-template]"),
      };
    });
    if (r.labelledby !== "cat-dt-review-title" || r.title !== "Accounts") {
      fail(`data-table: a titled table must be named by its title (${JSON.stringify(r)})`);
    }
    if (r.ids.join() !== "cat-dt-review-sort-name,cat-dt-review-sort-plan,cat-dt-review-sort-seats") {
      fail(`data-table: sort links need stable ids for focus restore (${r.ids})`);
    }
    if (r.hints.join() !== "false,true,true" || r.current.join() !== "true,false,false") {
      fail(`data-table: inactive sortable headings must carry a hint (${JSON.stringify(r)})`);
    }
    if (r.headText !== "Plan") fail(`data-table: a heading keeps its own case (${r.headText})`);
    if (!r.foot?.startsWith("Total") || !r.foot.includes("147")) fail(`data-table: totals foot (${r.foot})`);
    if (r.link !== "#account-a1") fail(`data-table: rowHref link (${r.link})`);
    if (!r.template) fail("data-table: the failed-swap notice template is missing");

    // A click on a row's empty space follows its link; one on the checkbox does not.
    const followed = await p.evaluate(() => {
      location.hash = "";
      const row = document.querySelector<HTMLElement>("#cat-dt-review tbody tr.data-table__row")!;
      row.querySelectorAll("td")[3]!.click();
      const after = location.hash;
      location.hash = "";
      row.querySelector<HTMLInputElement>("input[data-select-row]")!.click();
      return { after, box: location.hash };
    });
    if (followed.after !== "#account-a1" || followed.box !== "") {
      fail(`data-table: rowHref row click (${JSON.stringify(followed)})`);
    }

    // Shift-click ticks the range from the last box ticked.
    const range = await p.evaluate(() => {
      const boxes = [...document.querySelectorAll<HTMLInputElement>("#cat-dt-review tbody input[data-select-row]")];
      boxes.forEach((b) => b.checked && b.click());
      boxes[0].click();
      const hit = boxes[3].closest<HTMLElement>(".data-table__select-hit")!;
      hit.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, shiftKey: true }));
      return boxes.map((b) => b.checked);
    });
    if (range.join() !== "true,true,true,true") fail(`data-table: shift-click range selection (${range})`);

    // A failed swap shows the notice above the rows, a swap that works removes it.
    const notice = await p.evaluate(() => {
      const root = document.getElementById("cat-dt-review")!;
      root.dispatchEvent(new CustomEvent("rapid:error", { bubbles: true, detail: { status: 500, body: "" } }));
      const box = root.querySelector<HTMLElement>(":scope > [data-table-error]");
      const shown = !!box && box.getBoundingClientRect().height > 0 && box.getAttribute("role") === "alert";
      root.dispatchEvent(new CustomEvent("rapid:swapped", { bubbles: true, detail: {} }));
      return { shown, gone: !root.querySelector(":scope > [data-table-error]") };
    });
    if (!notice.shown || !notice.gone) fail(`data-table: the failed swap notice (${JSON.stringify(notice)})`);
    await p.close();
  });

  await block("data table at 375", async () => {
    const p = await open("data-table", 375, { touch: true });
    const r = await p.evaluate(() => {
      const root = document.getElementById("cat-dt-review")!;
      root.scrollIntoView({ block: "start", behavior: "instant" });
      const all = root.querySelector<HTMLElement>("thead .data-table__select-hit");
      const allBox = all?.getBoundingClientRect();
      const hit = root.querySelector<HTMLElement>("tbody .data-table__select-hit")!.getBoundingClientRect();
      const row = root.querySelector<HTMLElement>("tbody tr.data-table__row")!;
      const title = row.querySelector<HTMLElement>("td:not(.data-table__select)")!.getBoundingClientRect();
      const num = row.querySelector<HTMLElement>("td.data-table__num");
      return {
        allWidth: allBox?.width ?? 0,
        allText: all?.textContent?.trim(),
        hit: [hit.width, hit.height],
        numAlign: num ? getComputedStyle(num).textAlign : "",
        titleLeft: Math.round(title.left - row.getBoundingClientRect().left),
      };
    });
    if (r.allWidth < 24 || !r.allText?.includes("Select all")) {
      fail(`data-table@375: a visible select-all (${JSON.stringify(r)})`);
    }
    if (r.hit[0] < 24 || r.hit[1] < 24) fail(`data-table@375: checkbox target under 24px (${r.hit})`);
    if (r.numAlign !== "start") fail(`data-table@375: card values start-aligned (${r.numAlign})`);
    // A table with no selection column: the title starts where the labels do.
    const plain = await p.evaluate(() => {
      const row = document.querySelector<HTMLElement>("#cat-dt-pin-cards-false tbody tr.data-table__row");
      if (!row) return null;
      const first = row.querySelector<HTMLElement>("td:not(.data-table__select):not(:empty)")!;
      return getComputedStyle(first).gridColumnStart;
    });
    if (plain !== null && plain !== "1") fail(`data-table@375: card title column (${plain})`);
    await p.close();
  });

  await block("pagination ids, range, size, cursor, phone status", async () => {
    const p = await open("pagination");
    const r = await p.evaluate(() => {
      const size = document.getElementById("cat-pg-size")!;
      return {
        ids: [...document.querySelectorAll<HTMLElement>("#cat-pg-1 .pagination__link[id]")].map((a) => a.id),
        disabled: document.querySelector(".pagination__link--disabled")?.getAttribute("role"),
        range: size.querySelector(".pagination__range")?.textContent,
        select: !!size.querySelector(".pagination__size .select button[role=combobox]"),
        hidden: [...size.querySelectorAll<HTMLInputElement>(".pagination__size input[type=hidden]")].map((i) =>
          `${i.name}=${i.value}`
        ),
        apply: getComputedStyle(size.querySelector(".pagination__size-apply")!).display,
        cursor: [...document.querySelectorAll("#cat-pg-cursor .pagination__item")].length,
        nextHref: document.querySelector<HTMLAnchorElement>("#cat-pg-cursor-next")?.getAttribute("href"),
      };
    });
    if (!r.ids.includes("cat-pg-1-prev") || !r.ids.includes("cat-pg-1-page-5") || !r.ids.includes("cat-pg-1-next")) {
      fail(`pagination: stable link ids (${r.ids})`);
    }
    if (r.disabled !== "link") fail(`pagination: a disabled arrow says what it is (${r.disabled})`);
    if (r.range !== "21–40 of 1,204") fail(`pagination: range text (${r.range})`);
    if (!r.select || !r.hidden.includes("sort=name") || r.apply !== "none") {
      fail(`pagination: the rows-per-page form (${JSON.stringify(r)})`);
    }
    if (r.cursor !== 2 || r.nextHref !== "?after=c_20") fail(`pagination: cursor mode (${JSON.stringify(r)})`);
    await p.setViewport({ width: 375, height: 800 });
    const status = await p.evaluate(() => {
      const s = document.querySelector<HTMLElement>("#cat-pg-1 .pagination__status")!;
      return { shown: s.offsetParent !== null, hidden: s.getAttribute("aria-hidden") };
    });
    if (!status.shown || status.hidden !== null) fail(`pagination@375: the status is read (${JSON.stringify(status)})`);
    await p.close();
  });

  await block("badge, count, stat, timeline, skeleton, avatar, calendar, chat", async () => {
    const badge = await open("badge");
    const b = await badge.evaluate(() => {
      const counts = [...document.querySelectorAll<HTMLElement>("#cat-count .count")];
      const chip = document.querySelector<HTMLElement>(".chip--removable:has(svg) .chip__remove");
      return {
        counts: counts.map((c) => c.textContent),
        title: counts[2]?.title,
        alert: counts.at(-1)?.classList.contains("count--alert"),
        sizes: [...document.querySelectorAll(".badge--sm, .badge--lg")].length,
        chipName: [...document.querySelectorAll<HTMLElement>(".chip__remove")].map((x) => x.getAttribute("aria-label"))
          .find((n) => n?.includes("Billing")),
        chipIcon: !!chip,
      };
    });
    if (b.counts[1] !== "1,204" || b.title !== "1,204" || !b.alert) fail(`badge: Count (${JSON.stringify(b)})`);
    if (b.sizes < 2) fail("badge: sizes");
    if (b.chipName !== "Remove Billing") fail(`badge: an Html chip's remove button is named (${b.chipName})`);
    await badge.close();

    const stat = await open("stat");
    const st = await stat.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>("#cat-stat-trends .stat__trend-badge")].map((t) => ({
        tone: [...t.classList].find((c) => /^badge--(success|danger|neutral)$/.test(c)),
        said: t.querySelector(".sr-only")?.textContent,
      }))
    );
    if (
      JSON.stringify(st) !==
        JSON.stringify([
          { tone: "badge--danger", said: "Up" },
          { tone: "badge--success", said: "Down" },
          { tone: "badge--neutral", said: "No change" },
          { tone: "badge--neutral", said: "No change" },
        ])
    ) fail(`stat: trend direction and tone are separate (${JSON.stringify(st)})`);
    await stat.close();

    const tl = await open("timeline");
    const t = await tl.evaluate(() => {
      const current = document.querySelector<HTMLElement>(".timeline__item--current");
      return {
        aria: current?.getAttribute("aria-current"),
        said: document.querySelector(".timeline__item--done .timeline__title .sr-only")?.textContent,
      };
    });
    if ((t.aria !== undefined && t.aria !== null && t.aria !== "step") || t.said !== "Done: ") {
      fail(`timeline: status for assistive technology (${JSON.stringify(t)})`);
    }
    await tl.close();

    const sk = await open("skeleton");
    const k = await sk.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>(".skeleton-card, .skeleton-table")].every((el) =>
        el.getAttribute("role") === "status" && !!el.querySelector(".sr-only")?.textContent
      )
    );
    if (!k) fail("skeleton: a table or card placeholder is a status that says it is loading");
    await sk.close();

    const av = await open("avatar");
    const fan = await av.evaluate(async () => {
      const group = document.querySelector<HTMLElement>("#cat-avatar-fan .avatar-group--fanout, #cat-avatar-fan")!;
      const g = group.matches(".avatar-group--fanout")
        ? group
        : group.querySelector<HTMLElement>(".avatar-group--fanout")!;
      const before = g.getBoundingClientRect().width;
      g.classList.add("is-open");
      await new Promise((r) => setTimeout(r, 600));
      return { before, after: g.getBoundingClientRect().width };
    });
    if (Math.abs(fan.after - fan.before) > 1) {
      fail(`avatar: the fan-out must not change the group's width (${JSON.stringify(fan)})`);
    }
    await av.close();

    const cal = await open("calendar", 375);
    const c = await cal.evaluate(() => {
      const day = [...document.querySelectorAll<HTMLElement>(".calendar__day")].find((d) =>
        d.querySelector(".calendar__event--folded")
      );
      return {
        weekday: day?.querySelector<HTMLElement>(".calendar__day-weekday")?.offsetParent !== null,
        folded: day
          ? [...day.querySelectorAll<HTMLElement>(".calendar__event--folded")].every((e) => e.offsetParent !== null)
          : false,
        more: day?.querySelector<HTMLElement>(".calendar__more")?.offsetParent ?? null,
        label: day?.querySelector(".calendar__day-number")?.getAttribute("aria-label"),
      };
    });
    if (!c.weekday || !c.folded || c.more !== null || !/day /.test(c.label ?? "")) {
      fail(`calendar@375: the agenda shows the weekday and every event (${JSON.stringify(c)})`);
    }
    await cal.close();

    const chat = await open("chat");
    const ch = await chat.evaluate(() => {
      const meta = document.querySelector<HTMLElement>(".chat__meta");
      return meta ? parseFloat(getComputedStyle(meta).fontSize) : 99;
    });
    if (ch < 12) fail(`chat: the message meta is ${ch}px (at least the xs step)`);
    await chat.close();
  });
}

/* ---------------------------------------------------------------------------
 * decidedData: tables, the explorer, kanban and sortable: what the owner decided.
 * Decisions round (2026-12-25). Owned by one builder. Nothing outside this function changes with it.
 * ------------------------------------------------------------------------- */
export async function decidedData(group: string): Promise<void> {
  type Said = { decidedSaid: string[]; decidedMoves: unknown[] };
  /** Records what is announced and every `event` from here on; `refuse` cancels the event. */
  const record = (p: Page, event: string, refuse = false) =>
    p.evaluate(
      (event, refuse) => {
        const w = globalThis as unknown as Said & { uiLive: { announce: (text: string, ...rest: unknown[]) => void } };
        w.decidedSaid = [];
        w.decidedMoves = [];
        const say = w.uiLive.announce;
        w.uiLive.announce = (text, ...rest) => {
          w.decidedSaid.push(String(text));
          say(text, ...rest);
        };
        document.addEventListener(event, (e) => {
          w.decidedMoves.push((e as CustomEvent).detail);
          if (refuse) e.preventDefault();
        });
      },
      event,
      refuse,
    );
  const recorded = (p: Page) =>
    p.evaluate(() => {
      const w = globalThis as unknown as Said;
      return { said: w.decidedSaid, moves: w.decidedMoves, focus: document.activeElement?.id ?? "" };
    });
  const centred = async (p: Page, selector: string) => {
    await p.$eval(selector, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await pause(80);
    await p.click(selector);
  };

  /* ------------------------------------------- 1: the Kanban Move menu */
  const cards = (p: Page, board: string) =>
    p.$$eval(
      `#${board} [data-kanban-column]`,
      (cols) =>
        cols.map((c) =>
          [...c.querySelectorAll("[data-kanban-card]")].map((card) => card.getAttribute("data-kanban-card")).join()
        ).join("|"),
    );
  const menuItems = (p: Page, card: string) =>
    p.$$eval(`#${card}-move-panel li:not([hidden]) button`, (els) => els.map((el) => el.textContent!.trim()).join("|"));
  await r3At(group, "kanban", {}, async (p) => {
    const card = "cat-kanban-client-card-c2";
    await record(p, "kanban:move");
    const name = await p.$eval(`#${card}-move-toggle`, (el) => el.textContent!.trim());
    check(name === "Move Audit focus rings in forced colours", `decisions 1: the card's ⋮ is named "${name}"`);
    await centred(p, `#${card}-move-toggle`);
    await pause(250);
    const offered = await menuItems(p, card);
    check(
      offered === "Move to In progress|Move to Done|Move to the top|Move to the bottom",
      `decisions 1: the middle card's Move menu offers "${offered}"`,
    );
    await p.click(`#${card}-move-panel [data-kanban-to="done"]`);
    await pause(400);
    const moved = await recorded(p);
    const order = await cards(p, "cat-kanban-client");
    check(order === "c1,c3|c4,c5|c6,c7,c2", `decisions 1: Move to Done with a click left the board as ${order}`);
    check(
      JSON.stringify(moved.moves) === '[{"id":"c2","from":"todo","to":"done","fromIndex":1,"toIndex":2}]' &&
        moved.focus === `${card}-move-toggle` &&
        moved.said.join() === "Moved Audit focus rings in forced colours to Done, position 3 of 3.",
      `decisions 1: a move from the menu: the event, focus back on the ⋮, what is announced (${JSON.stringify(moved)})`,
    );
    check(
      await p.$eval(`#${card}-move-panel`, (el) => (el as HTMLElement).hidden),
      "decisions 1: the Move menu stayed open after a pick",
    );
    // The keyboard: Enter opens it on the first item, the list follows where the card is now.
    await p.keyboard.press("Enter");
    await pause(250);
    const after = await menuItems(p, card);
    const first = await p.evaluate(() => document.activeElement?.textContent?.trim());
    check(
      after === "Move to To do|Move to In progress|Move to the top" && first === "Move to To do",
      `decisions 1: after the move the menu offers "${after}", focus on "${first}"`,
    );
    await p.keyboard.press("ArrowUp"); // wraps to the last: the top
    await p.keyboard.press("Enter");
    await pause(400);
    check(
      (await cards(p, "cat-kanban-client")) === "c1,c3|c4,c5|c2,c6,c7",
      "decisions 1: Move to the top from the keyboard did not put the card first in its column",
    );
    check(
      (await p.$$("#cat-kanban-drag-only .kanban__move")).length === 0,
      "decisions 1: moveMenu: false still renders a Move menu",
    );
    // The server board posts the same fields a drop does.
    await centred(p, "#cat-kanban-server-card-c1-move-toggle");
    await pause(250);
    await p.click('#cat-kanban-server-card-c1-move-panel [data-kanban-edge="last"]');
    await pause(700);
    const posted = await p.$eval("#cat-kanban-posted", (el) => el.textContent!.replace(/\s+/g, " ").trim());
    check(
      posted === "Posted card=c1 from=todo column=todo index=2",
      `decisions 1: Move to the bottom on the server board posted "${posted}"`,
    );
  });
  await r3At(group, "kanban", {}, async (p) => {
    await record(p, "kanban:move", true);
    await centred(p, "#cat-kanban-client-card-c1-move-toggle");
    await pause(250);
    await p.click('#cat-kanban-client-card-c1-move-panel [data-kanban-to="done"]');
    await pause(300);
    const seen = await recorded(p);
    check(
      (await cards(p, "cat-kanban-client")) === "c1,c2,c3|c4,c5|c6,c7" &&
        seen.focus === "cat-kanban-client-card-c1-move-toggle" && /^Move cancelled/.test(seen.said.join()),
      `decisions 1: a refused move from the menu did not go back (${JSON.stringify(seen)})`,
    );
  });
  await r3At(group, "kanban", { width: 390, touch: true }, async (p) => {
    await p.$eval("#cat-kanban-client", (el) => el.scrollIntoView({ block: "start", behavior: "instant" }));
    await pause(80);
    await p.tap("#cat-kanban-client-card-c1-move-toggle");
    await pause(300);
    const fits = await p.$eval("#cat-kanban-client-card-c1-move-panel", (el) => {
      const r = el.getBoundingClientRect();
      const mid = document.elementFromPoint(r.left + r.width / 2, r.bottom - 12);
      return r.left >= 0 && r.right <= innerWidth && el.contains(mid);
    });
    check(fits, "decisions 1: on a phone the Move menu is cut off or covered");
    await p.tap('#cat-kanban-client-card-c1-move-panel [data-kanban-to="doing"]');
    await pause(300);
    check((await cards(p, "cat-kanban-client")) === "c2,c3|c4,c5,c1|c6,c7", "decisions 1: a tap in the Move menu");
  });
  await r3At(group, "kanban", { js: false }, async (p) => {
    const plain = await p.$eval("#cat-kanban-server-card-c1", (card) => {
      const shown = (s: string) => (card.querySelector(s)?.getClientRects().length ?? 0) > 0;
      const folded = shown(".kanban__move-toggle") && !shown("[data-kanban-to]") && !shown(".dropdown__trigger");
      card.querySelector("details")!.open = true;
      const form = card.querySelector("form")!;
      const top = card.querySelector<HTMLButtonElement>('[data-kanban-edge="last"]')!;
      return { folded, open: shown('[data-kanban-to="done"]'), post: [...new FormData(form, top)].join("&") };
    });
    check(
      plain.folded && plain.open && plain.post === "board,release&card,c1&from,todo&index,end",
      `decisions 1: the Move menu without the script (${JSON.stringify(plain)})`,
    );
    check(
      await p.$eval("#cat-kanban-client .kanban__move", (el) => el.getClientRects().length === 0),
      "decisions 1: a client-only board shows Move buttons that do nothing without the script",
    );
  });

  /* --------------------------------------- 1: Sortable's move buttons */
  const order = (p: Page, list: string) =>
    p.$$eval(`#${list} [data-sortable-item]`, (els) => els.map((el) => el.getAttribute("data-sortable-item")).join());
  const disabled = (p: Page, list: string) =>
    p.$$eval(
      `#${list} [data-sortable-move]`,
      (els) => els.map((el) => ((el as HTMLButtonElement).disabled ? "-" : "x")).join(""),
    );
  await r3At(group, "sortable", {}, async (p) => {
    await record(p, "sortable:change");
    const list = "cat-sortable-lift";
    check((await disabled(p, list)) === "-xxxxxx-", "decisions 1: the ends of a sortable list do not disable a button");
    await centred(p, `#${list}-move-l2-up`);
    await pause(350);
    const seen = await recorded(p);
    check(
      (await order(p, list)) === "l2,l1,l3,l4" && (await disabled(p, list)) === "-xxxxxx-" &&
        JSON.stringify(seen.moves) ===
          `[{"id":"l2","from":"${list}","to":"${list}","fromIndex":1,"toIndex":0,"ids":["l2","l1","l3","l4"]}]` &&
        seen.said.join() === "Run the suites moved to position 1 of 4.",
      `decisions 1: Move up: order, ends, event and announcement (${JSON.stringify(seen)})`,
    );
    // The pressed button is disabled at the top: focus is on the other one, and goes on from there.
    check(seen.focus === `${list}-move-l2-down`, `decisions 1: at the top focus went to "${seen.focus}"`);
    await p.keyboard.press("Enter");
    await pause(350);
    check(
      (await order(p, list)) === "l1,l2,l3,l4" && (await recorded(p)).focus === `${list}-move-l2-down`,
      "decisions 1: Move down from the keyboard did not move the item, or lost focus",
    );
    // A drag's order keeps the ends right too: lift with the handle, End.
    await p.focus(`#${list}-handle-l1`);
    for (const key of ["Space", "End", "Space"] as const) await p.keyboard.press(key);
    await pause(300);
    check(
      (await order(p, list)) === "l2,l3,l4,l1" && (await disabled(p, list)) === "-xxxxxx-",
      "decisions 1: after a keyboard move the end buttons are stale",
    );
    // Table rows, a submit-button list (taken over: nothing posts), a grid's wording, and the opt-out.
    await centred(p, "#cat-sortable-rows-handle-s1-down");
    await centred(p, "#cat-sortable-list-move-brief-down");
    await pause(350);
    const rest = await p.evaluate(() => ({
      url: location.search,
      grid: document.getElementById("cat-sortable-grid-move-tile2-up")?.getAttribute("aria-label"),
      off: document.querySelectorAll("#cat-sortable-drag-only [data-sortable-move]").length,
      locked: [...document.querySelectorAll("#cat-sortable-off [data-sortable-move]")].every((b) =>
        (b as HTMLButtonElement).disabled
      ),
    }));
    check(
      (await order(p, "cat-sortable-rows")) === "s2,s1,s3,s4" &&
        (await order(p, "cat-sortable-list")) === "review,brief,build,launch,retro" && rest.url === "" &&
        rest.grid === "Move Signups back" && rest.off === 0 && rest.locked,
      `decisions 1: rows, a fallback list, a grid, moveButtons: false, a disabled list (${JSON.stringify(rest)})`,
    );
  });
  await r3At(group, "sortable", {}, async (p) => {
    await record(p, "sortable:change", true);
    await centred(p, "#cat-sortable-lift-move-l2-up");
    await pause(350);
    check(
      (await order(p, "cat-sortable-lift")) === "l1,l2,l3,l4" &&
        (await disabled(p, "cat-sortable-lift")) === "-xxxxxx-",
      "decisions 1: a cancelled sortable:change from a button did not put the item back",
    );
  });
  await r3At(group, "sortable", { width: 390, touch: true }, async (p) => {
    const wide = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    await p.$eval("#cat-sortable-grid", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await p.tap("#cat-sortable-grid-move-tile1-down");
    await pause(300);
    check(
      wide <= 0 && (await order(p, "cat-sortable-grid")).startsWith("tile2,tile1,tile3"),
      `decisions 1: a tap on a tile's button, or the buttons widen the phone page by ${wide}px`,
    );
  });

  /* ------------------------------- 2 and 14: Sort by, and Select all */
  const head = (p: Page, table: string) =>
    p.$eval(`#${table}`, (t) => {
      const box = (el: Element | null) => {
        const r = el?.getBoundingClientRect();
        return r && r.width > 1 && r.height > 1 ? r : null;
      };
      const by = t.querySelector(".data-table__sort-by");
      const pick = box(by?.querySelector(".combobox__field") ?? null);
      const label = box(by?.querySelector(".data-table__sort-label") ?? null);
      const all = box(t.querySelector("thead .data-table__select-hit"));
      const first = box(t.querySelector(".data-table__row"));
      const over = (a: DOMRect | null, b: DOMRect | null) =>
        !!a && !!b && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      const links = [...t.querySelectorAll<HTMLElement>("thead .data-table__sort")];
      for (const link of links) link.focus();
      return {
        sort: !!pick,
        value: by?.querySelector("[data-select-text]")?.textContent,
        all: !!all && getComputedStyle(t.querySelector(".data-table__select-all-text")!).position === "static",
        beside: !!pick && !!all && Math.abs((pick.top + pick.bottom) / 2 - (all.top + all.bottom) / 2) < 2,
        clash: over(pick, all) || over(label, all) || over(pick, first) || over(all, first),
        linkFocus: links.includes(document.activeElement as HTMLElement),
        links: links.length,
      };
    });
  for (const [width, view] of [[1280, "list"], [1280, "grid"], [768, "grid"], [390, "list"], [390, "grid"]] as const) {
    await r3At(group, "explorer", { width }, async (p) => {
      await p.$eval("#cat-explorer-files", (el, view) => el.setAttribute("data-view", view), view);
      const s = await head(p, "cat-explorer-files-table");
      const hidden = view === "grid" || width < 768;
      check(
        s.sort === hidden && s.all === hidden && s.linkFocus === !hidden && !s.clash && s.links > 0 &&
          (!hidden || width < 576 || s.beside),
        `decisions 2, 14: the Explorer's ${view} at ${width}: Sort by, Select all, the header's links (${
          JSON.stringify(s)
        })`,
      );
      check(
        await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        `decisions 2: the Explorer's ${view} at ${width} is wider than the page`,
      );
    });
  }
  await r3At(group, "explorer", { rtl: true }, async (p) => {
    await p.$eval("#cat-explorer-files", (el) => el.setAttribute("data-view", "grid"));
    const s = await head(p, "cat-explorer-files-table");
    check(s.sort && s.beside && !s.clash, `decisions 2: tiles right to left (${JSON.stringify(s)})`);
  });
  await r3At(group, "explorer", {}, async (p) => {
    await p.$eval("#cat-explorer-files", (el) => el.setAttribute("data-view", "grid"));
    // Select all above the tiles ticks them.
    await centred(p, "#cat-explorer-files-table thead .data-table__select-hit");
    const ticked = await p.$$eval(
      "#cat-explorer-files-table [data-select-row]",
      (els) => els.every((el) => (el as HTMLInputElement).checked) && els.length,
    );
    check(!!ticked, "decisions 14: Select all above the tiles does not tick them");
    // A pick goes through a link that swaps what the header's links swap.
    const link = p.evaluate(() =>
      new Promise<Record<string, string | null>>((done) =>
        document.addEventListener("click", (e) => {
          const a = (e.target as Element).closest("[data-table-sort-link]");
          if (!a) return;
          e.preventDefault();
          const like = document.querySelector("#cat-explorer-files-table thead .data-table__sort")!;
          done({
            href: a.getAttribute("href"),
            action: a.getAttribute("data-action"),
            same: String(
              ["data-target", "data-swap", "data-push"].every((n) => a.getAttribute(n) === like.getAttribute(n)),
            ),
          });
        }, true)
      )
    ).catch(() => null); // the page may close first
    const name = await p.$eval("#cat-explorer-files-table-sort-by", (el) => {
      const by = el.getAttribute("aria-labelledby");
      return by && document.getElementById(by)?.textContent;
    });
    await centred(p, "#cat-explorer-files-table-sort-by");
    await pause(250);
    const options = await p.$$eval(
      "#cat-explorer-files-table-sort-by-listbox [role=option]",
      (els) => els.map((el) => `${el.textContent!.trim()}${el.getAttribute("aria-selected") === "true" ? "*" : ""}`),
    );
    check(
      name === "Sort by" && options[0] === "Name, ascending*" && options[1] === "Name, descending" &&
        options.length % 2 === 0,
      `decisions 2: Sort by's name and choices (${name}: ${options.join(" | ")})`,
    );
    await p.keyboard.press("ArrowDown");
    await p.keyboard.press("Enter");
    const went = await Promise.race([link, pause(2000).then(() => null)]);
    check(
      went?.href === "?sort=name&dir=desc" && went.action === went.href && went.same === "true",
      `decisions 2: a pick in Sort by went to ${JSON.stringify(went)}`,
    );
  });

  /* ---------------------------------------------- 20g: a row header */
  // Looks exactly like the <td> it replaces, in every layout: swap the element and compare.
  for (const [width, view] of [[1280, "list"], [1280, "grid"], [390, "list"]] as const) {
    await r3At(group, "explorer", { width, still: true }, async (p) => {
      await p.$eval("#cat-explorer-files", (el, view) => el.setAttribute("data-view", view), view);
      const diff = await p.evaluate(() => {
        const th = document.querySelector<HTMLElement>("#cat-explorer-files-table .data-table__row > th")!;
        const scope = th?.getAttribute("scope");
        const read = (el: Element) => {
          const all: Record<string, string> = {};
          for (const node of [el, ...el.querySelectorAll("*")]) {
            const s = getComputedStyle(node);
            for (const k of s) all[`${node.className}:${k}`] = s.getPropertyValue(k);
          }
          return all;
        };
        const before = read(th);
        const td = document.createElement("td");
        for (const a of th.attributes) if (a.name !== "scope") td.setAttribute(a.name, a.value);
        td.classList.remove("data-table__row-header");
        td.append(...th.childNodes);
        th.replaceWith(td);
        const after = read(td);
        // The class the swap took off is in the <th>'s own keys.
        const same = (k: string) => (k in before ? before[k] : before[`data-table__row-header ${k}`]) === after[k];
        return { scope, diff: Object.keys(after).filter((k) => !same(k)).slice(0, 8) };
      });
      check(
        diff.scope === "row" && diff.diff.length === 0,
        `decisions 20g: the name's row header in ${view} at ${width} differs from a cell (${JSON.stringify(diff)})`,
      );
    });
  }
}

/* ---------------------------------------------------------------------------
 * refactorSelection: one selection module for DataTable and CardGrid.
 * Refactor round (2026-12-26). Owned by one builder. Nothing outside this function changes with it.
 * ------------------------------------------------------------------------- */
export async function refactorSelection(group: string): Promise<void> {
  // The contract, on plain markup of its own: a set (.t-set) of six items, item 6 holding a set nested in it.
  await r3At(group, "card-grid", {}, async (p) => {
    const r = await p.evaluate(async () => {
      type Call = (config: Record<string, unknown>) => {
        boxes: (root: Element, all?: boolean) => HTMLInputElement[];
        settle: (root: Element) => void;
      };
      const kit = globalThis as unknown as { uiSelection: Call; uiLive: { announce: (text: string) => void } };
      const said: string[] = [];
      kit.uiLive.announce = (text) => said.push(text);
      const make = (n: number) => {
        const set = document.createElement("div");
        set.className = "t-set";
        const count = document.createElement("p");
        count.setAttribute("data-label-count-other", "{n} picked");
        set.append(count);
        for (let i = 0; i < n; i++) {
          const item = document.createElement("div");
          item.className = "t-item";
          const box = document.createElement("input");
          box.type = "checkbox";
          item.append(box);
          set.append(item);
        }
        return set;
      };
      const root = make(6);
      const inner = make(2);
      root.lastElementChild!.append(inner);
      document.querySelector("main")!.append(root);

      let held = false;
      let changes = 0;
      const calls = kit.uiSelection({
        root: ".t-set",
        box: ".t-item > input",
        row: ".t-item",
        on: "t-on",
        shown: (box: Element) => !box.closest<HTMLElement>(".t-item")!.hidden,
        shift: () => held,
        count: "p",
        one: "One picked",
        other: "unused",
        refresh: () => {},
        said: (set: Element, el: Element) => text(el, calls.boxes(set, true).filter((b) => b.checked).length),
        changed: () => changes++,
      });
      const { text } = calls as unknown as { text: (el: Element, n: number) => string };
      const own = calls.boxes(root, true);
      const items = [...root.querySelectorAll<HTMLElement>(":scope > .t-item")];
      const ticked = () => own.map((b) => +b.checked).join("");
      const quiet = () => new Promise((done) => setTimeout(done, 450));
      const filtered = (on: Element) => on.dispatchEvent(new CustomEvent("filter:applied", { bubbles: true }));

      const out: Record<string, unknown> = { own: own.length };
      own[4].click();
      held = true;
      items[2].hidden = true;
      own[1].click();
      out.range = ticked();
      out.classes = items.map((item) => +item.classList.contains("t-on")).join("");
      out.nested = inner.querySelectorAll(":checked, .t-on").length;
      await quiet();
      out.said = said.splice(0).join("|");
      // The other set has no last box yet, so Shift takes only the one.
      inner.querySelectorAll("input")[1].click();
      out.otherSet = [...inner.querySelectorAll("input")].map((b) => +b.checked).join("");
      await quiet();
      said.length = 0;

      changes = 0;
      filtered(root);
      out.nothingGone = changes;
      items[3].hidden = true;
      filtered(items[0]);
      out.filtered = ticked();
      out.gone = changes;
      await quiet();
      out.saidGone = said.splice(0).join("|");
      out.one = text(root.querySelector("p")!, 1);
      root.remove();
      return out;
    });
    const want = {
      own: 6,
      range: "010110",
      classes: "010110",
      nested: 0,
      said: "3 picked",
      otherSet: "01",
      nothingGone: 0,
      filtered: "010010",
      gone: 1,
      saidGone: "2 picked",
      one: "One picked",
    };
    for (const [key, value] of Object.entries(want)) {
      check(r[key] === value, `uiSelection: ${key} is ${JSON.stringify(r[key])}, expected ${JSON.stringify(value)}`);
    }
  });
}
