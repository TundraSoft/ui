/// <reference lib="dom" />
/**
 * End-to-end: boots the example rAPId app (examples/app/) on an OS-assigned
 * port and drives it with a real Chrome — asserting that every
 * server-driven piece swaps IN PLACE (no navigation), that every layout
 * page stands at phone and desktop widths, that the form round-trips
 * rAPId's error shape, and that the error templates answer 404/500.
 * `UI_ASSETS=cdn` runs the same suite against the published CDN bundle.
 */
import { ensureDir, writeTextFile } from "@tundralibs/compat/file";
import { exit, getEnv } from "@tundralibs/compat/runtime";
import type { ElementHandle, Page } from "puppeteer-core";
import { createApp } from "../app/app.ts";
import { layoutNames } from "../shared/layout-samples.ts";
import { chartTypes } from "../../components/chart/chart.ts";
import { isNetworkNoise, launch } from "./browser.ts";

const env = getEnv();
const assets = env.UI_ASSETS === "cdn" ? "cdn" : "/ui";
const outDir = ".test-output/app";
await ensureDir(outDir);

const app = await createApp({ port: 0, assets, quiet: true });
await app.start();
const base = `http://127.0.0.1:${app.port}`;

const issues: string[] = [];
const fail = (s: string) => issues.push(s);
const ok = (cond: unknown, s: string) => {
  if (!cond) fail(s);
};
const pause = (ms = 300) => new Promise((r) => setTimeout(r, ms));
/** Replace an input's value by typing (select-all, then keystrokes). */
async function retype(page: Page, selector: string, text: string) {
  await click(page, selector);
  await page.$eval(selector, (el) => (el as HTMLInputElement).select());
  await page.keyboard.type(text);
}
/** Centre the element first — Puppeteer's own scroll can park it under the sticky header. */
async function click(page: Page, target: string | ElementHandle<Element>) {
  const el = typeof target === "string" ? await page.$(target) : target;
  if (!el) throw new Error(`No element for ${target}`);
  await page.evaluate((e) => e.scrollIntoView({ block: "center" }), el);
  await el.click();
}

const browser = await launch();

/** A fresh page that records console/page errors and a navigation marker. */
async function open(path: string, width = 1280): Promise<Page> {
  const page = await browser.newPage();
  await page.setViewport({ width, height: 900 });
  page.on("pageerror", (e) => fail(`${path}: pageerror ${e}`));
  page.on("console", (m) => {
    if (m.type() === "error" && !isNetworkNoise(m)) fail(`${path}: console.error ${m.text()}`);
  });
  const res = await page.goto(`${base}${path}`, { waitUntil: "networkidle0" });
  ok(res?.ok(), `${path}: status ${res?.status()}`);
  // Survives only while no full navigation happens.
  await page.evaluate(() => {
    (globalThis as unknown as { __alive: number }).__alive = 1;
    document.addEventListener("rapid:swapped", () => {
      const g = globalThis as unknown as { __swaps: number };
      g.__swaps = (g.__swaps ?? 0) + 1;
    });
    // Count regions that wore the busy veil (busy.js) while a swap was in flight.
    const g = globalThis as unknown as { __busy: number };
    g.__busy = 0;
    new MutationObserver((ms) => {
      for (const m of ms) if ((m.target as Element).hasAttribute("data-busy")) g.__busy++;
    }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-busy"], subtree: true });
  });
  return page;
}
const stillSamePage = (page: Page) =>
  page.evaluate(() => (globalThis as unknown as { __alive?: number }).__alive === 1);
const swaps = (page: Page) => page.evaluate(() => (globalThis as unknown as { __swaps?: number }).__swaps ?? 0);
async function waitForSwaps(page: Page, n: number, label: string) {
  try {
    await page.waitForFunction((n) => ((globalThis as unknown as { __swaps?: number }).__swaps ?? 0) >= n, {
      timeout: 5000,
    }, n);
  } catch {
    fail(`${label}: expected ${n} rapid:swapped event(s), got ${await swaps(page)}`);
  }
  // Every swap rides a View Transition; while it animates the page is
  // covered by the transition pseudo-elements and a click lands nowhere.
  await page.evaluate(async () => {
    const t = (document as unknown as { activeViewTransition?: { finished: Promise<void> } }).activeViewTransition;
    if (t) await t.finished.catch(() => {});
  });
  await pause(150);
}

/* --------------------------------------------------------------- home */
{
  const page = await open("/");
  const head = await page.evaluate(() => ({
    css: document.querySelector('link[rel="stylesheet"]')?.getAttribute("href") ?? "",
    integrity: document.querySelector('link[rel="stylesheet"]')?.getAttribute("integrity") ?? "",
    scripts: [...document.querySelectorAll("script[src]")].map((s) => s.getAttribute("src") ?? ""),
    rapid: typeof (globalThis as unknown as { rapid?: unknown }).rapid,
    history: typeof (globalThis as unknown as { rapid?: { history?: unknown } }).rapid?.history,
    js: document.documentElement.classList.contains("js"),
    skip: !!document.querySelector('.skip-link[href="#main-content"]') && !!document.getElementById("main-content"),
    toastRegion: !!document.getElementById("toast-region"),
    bodyBg: getComputedStyle(document.body).backgroundColor,
  }));
  if (assets === "cdn") {
    ok(
      head.css.startsWith("https://cdn.jsdelivr.net/npm/@tundralibs/ui@"),
      `home: CDN stylesheet expected, got ${head.css}`,
    );
    ok(head.integrity.startsWith("sha384-"), "home: CDN stylesheet has no integrity attribute");
    ok(
      head.scripts.some((s) => s.startsWith("https://cdn.jsdelivr.net/") && s.endsWith("/ui.js")),
      "home: CDN script missing",
    );
  } else {
    ok(
      /^\/ui\/ui\.css\?v=[0-9a-f]+$/.test(head.css),
      `home: self-hosted stylesheet should be fingerprinted, got ${head.css}`,
    );
    ok(
      head.scripts.some((s) => /^\/ui\/ui\.js\?v=[0-9a-f]+$/.test(s)),
      `home: self-hosted script should be fingerprinted, got ${head.scripts}`,
    );
  }
  ok(head.scripts.includes("/__rapid/ui.js"), "home: rAPId runtime script missing");
  ok(head.scripts.includes("/__rapid/history.js"), "home: history module script missing");
  ok(head.rapid === "object", "home: window.rapid not defined — runtime did not load");
  ok(head.history === "object", "home: rapid.history not defined");
  ok(head.js, "home: enhance.js did not add html.js — ui.js not loaded");
  ok(head.skip, "home: skip link / #main-content missing");
  ok(head.toastRegion, "home: core did not render the toast region");
  ok(head.bodyBg !== "rgba(0, 0, 0, 0)", "home: ui.css did not apply (body has no canvas colour)");

  // Lazy region replaced its skeleton with server stats.
  const lazy = await page.waitForSelector("#stats .stat", { timeout: 5000 }).catch(() => null);
  ok(lazy, "home: data-load region never received the stats fragment");
  ok(!(await page.$("#stats .skeleton")), "home: skeleton still present after lazy load");

  // Toast appended from the server, page intact.
  const before = await swaps(page);
  await click(page, '[data-action="/fragments/toast"]');
  await waitForSwaps(page, before + 1, "home toast");
  await click(page, '[data-action="/fragments/toast"]');
  await waitForSwaps(page, before + 2, "home toast");
  const toasts = await page.$$eval("#toast-region .toast", (els) => els.map((e) => e.textContent?.trim() ?? ""));
  ok(
    toasts.length === 2 && toasts[1].includes("from the server"),
    `home: expected 2 server toasts, got ${JSON.stringify(toasts)}`,
  );
  ok(await stillSamePage(page), "home: toast click caused a full navigation");
  await page.screenshot({ path: `${outDir}/home.png`, fullPage: true });
  await page.close();
}

/* ------------------------------------------------------------ layouts */
for (const name of layoutNames) {
  for (const width of [375, 1440]) {
    const page = await open(`/layouts/${name}`, width);
    await pause(200);
    const r = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - innerWidth,
      main: !!document.getElementById("main-content"),
      frame: document.querySelector(".layout")?.className ?? "",
    }));
    ok(r.overflow <= 0, `layouts/${name}@${width}: page overflows by ${r.overflow}px`);
    ok(r.main, `layouts/${name}@${width}: no #main-content`);
    ok(r.frame.includes(`layout--${name}`), `layouts/${name}@${width}: frame class missing (${r.frame})`);
    if (width === 1440) await page.screenshot({ path: `${outDir}/layout-${name}.png` });
    await page.close();
  }
}
{
  const page = await open("/layouts");
  const links = await page.$$eval(
    "#main-content a.card, #main-content .card a, #main-content a[href^='/layouts/']",
    (els) => els.length,
  );
  ok(links >= layoutNames.length, `layouts index: expected ${layoutNames.length} layout links, found ${links}`);
  await page.close();
}

/* -------------------------------------------------- components index */
{
  const page = await open("/components");
  const groups = await page.$$eval("#main-content a[href^='/components/']", (els) => els.length);
  ok(groups >= 7, `components: expected 7 group cards, found ${groups}`);
  await page.close();
}

/* --------------------------------------------- components: data page */
{
  let page = await open("/components/data");
  ok(await page.$("[data-catalogue='data-table']"), "data: data-table section not rendered");

  // Sort the projects table: the page route answers the swap with just that table.
  await click(page, '#projects a.data-table__sort[data-action*="psort=name"]');
  await waitForSwaps(page, 1, "data projects sort");
  const sorted = await page.evaluate(() => ({
    aria: document.querySelector("#projects th[aria-sort]")?.getAttribute("aria-sort"),
    first: document.querySelector("#projects tbody tr td")?.textContent?.trim(),
    url: location.search,
    sections: document.querySelectorAll("[data-catalogue]").length,
    tables: document.querySelectorAll("#projects").length,
  }));
  ok(sorted.aria === "ascending", `data: projects sort did not apply (aria-sort=${sorted.aria})`);
  ok(sorted.first === "Project 1", `data: first row after name asc should be Project 1, got ${sorted.first}`);
  ok(sorted.url.includes("psort=name"), `data: sort was not pushed to history (${sorted.url})`);
  ok(
    sorted.sections > 5 && sorted.tables === 1,
    `data: swap replaced more than the table (${sorted.sections} sections, ${sorted.tables} tables)`,
  );
  ok(await stillSamePage(page), "data: sort caused a full navigation");
  const busy = await page.evaluate(() => ({
    seen: (globalThis as unknown as { __busy: number }).__busy,
    left: document.querySelectorAll("[data-busy]").length,
  }));
  ok(busy.seen > 0, "data: the table never wore the busy veil while its swap was in flight");
  ok(busy.left === 0, `data: ${busy.left} region(s) still marked busy after the swap`);

  // Page 2 via pagination — outer-swaps the same table.
  await click(page, '#projects .pagination a[aria-label="Page 2"]');
  await waitForSwaps(page, 2, "data projects page");
  const paged = await page.evaluate(() => ({
    current: document.querySelector("#projects .pagination [aria-current=page]")?.textContent?.trim(),
    url: location.search,
    rows: document.querySelectorAll("#projects tbody tr").length,
  }));
  ok(paged.current === "2", `data: pagination did not move to page 2 (${paged.current})`);
  ok(paged.rows === 5, `data: expected 5 rows on page 2, got ${paged.rows}`);
  ok(paged.url.includes("page=2"), `data: page was not pushed to history (${paged.url})`);

  // Back button re-fetches the previous region state (no DOM cache).
  await page.goBack({ waitUntil: "networkidle0" }).catch(() => {});
  await pause(400);
  const back = await page.evaluate(() =>
    document.querySelector("#projects .pagination [aria-current=page]")?.textContent?.trim()
  );
  ok(back === "1", `data: back navigation did not restore page 1 (${back})`);

  // A pushed URL is a page route: a full reload renders the whole page, sorted.
  await page.goto(`${base}/components/data?psort=name&pdir=desc&page=1`, { waitUntil: "networkidle0" });
  const reloaded = await page.evaluate(() => ({
    sections: document.querySelectorAll("[data-catalogue]").length,
    aria: document.querySelector("#projects th[aria-sort]")?.getAttribute("aria-sort"),
    first: document.querySelector("#projects tbody tr td")?.textContent?.trim(),
  }));
  ok(
    reloaded.sections > 5 && reloaded.aria === "descending" && reloaded.first === "Project 9",
    `data: reload of a pushed URL wrong (${JSON.stringify(reloaded)})`,
  );
  await page.close();

  // Invoices sort — only that table is replaced; the projects table stays,
  // and so does the selection (data-table.js remembers it across GET swaps).
  page = await open("/components/data");
  await click(page, '#invoices [data-select-row][value="INV-2047"]');
  await click(page, '#invoices [data-select-row][value="INV-2045"]');
  // While rows are selected the bulk bar overlays the header row (by
  // design — clear the selection to sort by pointer), so activate the sort
  // link the way the keyboard would rather than clicking at its position.
  await page.$eval('#invoices a.data-table__sort[data-action*="sort=client"]', (a) => (a as HTMLElement).click());
  await waitForSwaps(page, 1, "data invoices sort");
  const inv = await page.evaluate(() => ({
    aria: document.querySelector("#invoices th[aria-sort]")?.getAttribute("aria-sort"),
    first: document.querySelector("#invoices tbody tr td:nth-child(3)")?.textContent?.trim(),
    projects: !!document.querySelector("#projects"),
    checked: [...document.querySelectorAll("#invoices [data-select-row]:checked")].map((c) =>
      (c as HTMLInputElement).value
    ).sort(),
    count: document.querySelector("#invoices [data-bulk-count]")?.textContent,
    bulkHidden: document.querySelector("#invoices [data-bulk-bar]")?.hasAttribute("hidden"),
  }));
  ok(inv.aria === "ascending", `data: invoices sort did not apply (${inv.aria})`);
  ok(inv.first === "Adventure Works", `data: invoices not sorted by client (${inv.first})`);
  ok(inv.projects, "data: invoices swap wiped the projects table");
  ok(await stillSamePage(page), "data: a swap caused a full navigation");
  ok(
    inv.checked.join() === "INV-2045,INV-2047" && inv.count === "2 rows selected" && !inv.bulkHidden,
    `data: selection lost across the sort swap (${JSON.stringify(inv)})`,
  );

  // Bulk actions post the selection through the table's own form; the
  // reply replaces the table (the server's own selection: none).
  // The bar is sticky at the scroll box's top edge, so Puppeteer's own
  // scroll-into-view can leave it above the viewport; a DOM click on the
  // submit button still submits the form with it as the submitter.
  await page.$eval('#invoices [data-bulk-bar] button[value="assign"]', (b) => (b as HTMLButtonElement).click());
  await waitForSwaps(page, 2, "data invoices bulk assign");
  const assigned = await page.evaluate(() => ({
    badges: [...document.querySelectorAll("#invoices tbody tr")].filter((r) =>
      r.textContent?.includes("Assigned to you")
    )
      .map((r) => r.getAttribute("data-row-key")).sort(),
    checked: document.querySelectorAll("#invoices [data-select-row]:checked").length,
    bulkHidden: document.querySelector("#invoices [data-bulk-bar]")?.hasAttribute("hidden"),
    sorted: document.querySelector("#invoices th[aria-sort]")?.getAttribute("aria-sort"),
    veiled: (globalThis as unknown as { __busy: number }).__busy,
  }));
  ok(
    assigned.badges.join() === "INV-2045,INV-2047",
    `data: bulk assign did not mark both rows (${JSON.stringify(assigned)})`,
  );
  ok(
    assigned.checked === 0 && assigned.bulkHidden,
    `data: bulk reply should render no selection (${JSON.stringify(assigned)})`,
  );
  ok(assigned.sorted === "ascending", `data: bulk reply lost the table's sort (${assigned.sorted})`);
  ok(assigned.veiled > 0, "data: the table did not wear the busy veil during the bulk post");
  await click(page, '#invoices [data-select-row][value="INV-2046"]');
  // The bar is sticky at the scroll box's top edge, so Puppeteer's own
  // scroll-into-view can leave it above the viewport; a DOM click on the
  // submit button still submits the form with it as the submitter.
  await page.$eval('#invoices [data-bulk-bar] button[value="delete"]', (b) => (b as HTMLButtonElement).click());
  await waitForSwaps(page, 3, "data invoices bulk delete");
  const rowsLeft = await page.$$eval("#invoices tbody tr", (rows) => rows.map((r) => r.getAttribute("data-row-key")));
  ok(rowsLeft.length === 6 && !rowsLeft.includes("INV-2046"), `data: bulk delete did not remove the row (${rowsLeft})`);
  ok(await stillSamePage(page), "data: a bulk post caused a full navigation");
  await page.screenshot({ path: `${outDir}/components-data.png`, fullPage: true });

  // Without the runtime the same post is Post/Redirect/Get back to the page.
  const prg = await page.evaluate(async () => {
    const res = await fetch("/components/data/invoices?sort=client&dir=asc", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: "selected=INV-2044&op=delete",
      redirect: "manual",
    });
    return { type: res.type, status: res.status };
  });
  ok(prg.type === "opaqueredirect", `data: no-JS bulk post should redirect (${JSON.stringify(prg)})`);
  await page.reload({ waitUntil: "networkidle0" });
  const afterReload = await page.$$eval(
    "#invoices tbody tr",
    (rows) => rows.map((r) => r.getAttribute("data-row-key")),
  );
  ok(
    afterReload.length === 5 && !afterReload.includes("INV-2044"),
    `data: reload after the no-JS delete (${afterReload})`,
  );

  // A row kebab opens the row's action strip, in the app too.
  await click(page, '#invoices [data-row-actions="#inv-row-INV-2048-strip"]');
  await page.waitForFunction(
    () => {
      const el = document.querySelector("#inv-row-INV-2048-strip") as HTMLElement | null;
      return !!el && !el.hidden && el.getAnimations().length === 0;
    },
    { timeout: 2000 },
  ).catch(() => fail("data: invoices row strip never opened"));
  const kebab = await page.evaluate(() => {
    const el = document.querySelector("#inv-row-INV-2048-strip") as HTMLElement;
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { open: !el.hidden, visible: !!hit && el.contains(hit), items: el.querySelectorAll("a").length };
  });
  ok(kebab.open && kebab.visible && kebab.items === 4, `data: invoices row action strip (${JSON.stringify(kebab)})`);
  await page.close();
}

/* ---- components: the orders table (filters, lazy details, columns), server-driven */
{
  const page = await open("/components/data");
  const orders = () =>
    page.$eval("#orders", (table) => {
      const shown = (el: Element | null) => !!el && el.getClientRects().length > 0;
      return {
        rows: [...table.querySelectorAll("tr[data-row-key]")].filter(shown).map((r) => r.getAttribute("data-row-key"))
          .join(),
        open: [...table.querySelectorAll("tr[data-detail-for]")].filter(shown).map((r) =>
          r.getAttribute("data-detail-for")
        ).join(),
        loaded: [...table.querySelectorAll("[data-order-detail]")].filter(shown).map((el) =>
          el.getAttribute("data-order-detail")
        ).join(),
        columns: [...table.querySelectorAll("thead th[data-col]")].filter(shown).map((th) =>
          th.getAttribute("data-col")
        ).join(),
        count: table.querySelector("[data-orders-count]")?.textContent ?? "",
        customer: (table.querySelector("#orders-filter-customer") as HTMLInputElement | null)?.value,
        status: (table.querySelector("#orders-filter-status-native") as HTMLSelectElement | null)?.value,
        sort: table.querySelector("th[aria-sort]")?.getAttribute("aria-sort") ?? null,
        empty: table.querySelector(".data-table__empty")?.textContent?.trim() ?? null,
        url: location.pathname + location.search,
        focus: document.activeElement?.id ?? "",
        others: !!document.querySelector("#projects") && !!document.querySelector("#invoices"),
        nested: document.querySelectorAll("form form").length,
      };
    });
  /** The detail fragments the page asked the server for. */
  const fetched: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/fragments/order")) fetched.push(new URL(r.url()).searchParams.get("id") ?? "");
  });
  let n = await swaps(page);
  let state = await orders();
  ok(
    state.rows.split(",").length === 8 && state.open === "" && state.count === "8 of 8 orders" && state.nested === 0 &&
      fetched.length === 0,
    `orders: as first rendered (${JSON.stringify(state)}, fetched ${fetched})`,
  );

  // A text filter: Enter submits the filter form as a swap of the table,
  // the URL is pushed, the field keeps its text and the focus.
  await click(page, "#orders-filter-customer");
  await page.keyboard.type("north");
  await page.keyboard.press("Enter");
  await waitForSwaps(page, ++n, "orders text filter");
  state = await orders();
  ok(
    state.rows === "SO-1041,SO-1045" && state.count === "2 of 8 orders" && state.customer === "north" &&
      state.url.includes("ocustomer=north") && state.focus === "orders-filter-customer" && state.others,
    `orders: the text filter did not filter on the server (${JSON.stringify(state)})`,
  );
  ok(await stillSamePage(page), "orders: a filter caused a full navigation");

  // A select filter: a pick submits. "Shipped" is not "Unshipped".
  await page.$eval("#orders-filter-customer", (el) => {
    (el as HTMLInputElement).value = "";
  });
  await click(page, "#orders-filter-status");
  await pause(300);
  await click(page, '#orders-filter-status-listbox [role="option"][data-value="Shipped"]');
  await waitForSwaps(page, ++n, "orders select filter");
  state = await orders();
  ok(
    state.rows === "SO-1041,SO-1045,SO-1047" && state.status === "Shipped" && state.url.includes("ostatus=Shipped") &&
      state.count === "3 of 8 orders",
    `orders: the select filter (${JSON.stringify(state)})`,
  );

  // A sort link carries the filter along.
  await click(page, '#orders a.data-table__sort[data-action*="osort=total"]');
  await waitForSwaps(page, ++n, "orders sort");
  state = await orders();
  ok(
    state.rows === "SO-1045,SO-1041,SO-1047" && state.sort === "ascending" && state.status === "Shipped" &&
      state.url.includes("osort=total") && state.url.includes("ostatus=Shipped"),
    `orders: a sort lost the filter (${JSON.stringify(state)})`,
  );

  // A detail is fetched from the server the first time its row opens, once.
  await click(page, '#orders [data-row-key="SO-1041"] [data-row-expand]');
  // The fragment is a swap like any other: wait out its View Transition
  // before the next click (a click during one lands on its overlay).
  await waitForSwaps(page, ++n, "orders lazy detail");
  ok(
    await page.$('#orders-detail-SO-1041 [data-order-detail="SO-1041"]'),
    "orders: a lazy detail never arrived",
  );
  await click(page, '#orders [data-row-key="SO-1041"] [data-row-expand]');
  await pause(400);
  await click(page, '#orders [data-row-key="SO-1041"] [data-row-expand]');
  await pause(400);
  state = await orders();
  ok(
    state.open === "SO-1041" && state.loaded === "SO-1041" && fetched.join() === "SO-1041" &&
      !(await page.$("#orders-detail-SO-1041 .skeleton")),
    `orders: a lazy detail (${JSON.stringify(state)}, fetched ${fetched})`,
  );

  // Hide a column, then sort: the new table arrives with every column,
  // and the choice is applied to it; the open detail is opened (and
  // fetched) again.
  await click(page, "#orders-columns [data-toggle]");
  await pause(300);
  await click(page, '#orders [data-col-toggle="region"]');
  await page.keyboard.press("Escape");
  await pause(300);
  await page.$eval('#orders a.data-table__sort[data-action*="osort=id"]', (a) => (a as HTMLElement).click());
  // Two swaps: the table, then the detail it opened again.
  n += 2;
  await waitForSwaps(page, n, "orders sort with a detail open");
  ok(
    await page.$('#orders-detail-SO-1041 [data-order-detail="SO-1041"]'),
    "orders: an open detail was not opened again after a sort",
  );
  state = await orders();
  ok(
    state.columns === "id,customer,status,total" && state.rows === "SO-1041,SO-1045,SO-1047" &&
      state.open === "SO-1041" && fetched.join() === "SO-1041,SO-1041" && state.nested === 0,
    `orders: the column choice or the open detail did not survive a sort (${
      JSON.stringify(state)
    }, fetched ${fetched})`,
  );
  ok(await stillSamePage(page), "orders: something caused a full navigation");

  // No match: the server's empty message.
  await click(page, "#orders-filter-customer");
  await page.keyboard.type("zzz");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => !!document.querySelector("#orders .data-table__empty"), { timeout: 5000 }).catch(
    () => fail("orders: the empty state never arrived"),
  );
  state = await orders();
  ok(
    state.rows === "" && state.empty === "No order matches these filters." && state.count === "0 of 8 orders",
    `orders: no match (${JSON.stringify(state)})`,
  );

  // A pushed URL is a page: a reload renders the whole page, filtered.
  await page.goto(`${base}/components/data?ocustomer=north&ostatus=&osort=total&odir=desc`, {
    waitUntil: "networkidle0",
  });
  const reloaded = await page.evaluate(() => ({
    sections: document.querySelectorAll("[data-catalogue]").length,
    rows: [...document.querySelectorAll("#orders tr[data-row-key]")].map((r) => r.getAttribute("data-row-key")).join(),
    customer: (document.querySelector("#orders-filter-customer") as HTMLInputElement).value,
    sort: document.querySelector("#orders th[aria-sort]")?.getAttribute("aria-sort"),
  }));
  ok(
    reloaded.sections > 5 && reloaded.rows === "SO-1041,SO-1045" && reloaded.customer === "north" &&
      reloaded.sort === "descending",
    `orders: reload of a pushed filter URL (${JSON.stringify(reloaded)})`,
  );
  await page.screenshot({ path: `${outDir}/components-data-orders.png`, fullPage: true });

  // A row the server renders open with a lazy detail carries `data-load`:
  // the runtime fetches it as the page mounts, once, with no click.
  fetched.length = 0;
  await page.goto(`${base}/components/data?oload=SO-1046`, { waitUntil: "networkidle0" });
  await page.waitForSelector('#orders-detail-SO-1046 [data-order-detail="SO-1046"]', { timeout: 5000 }).catch(() =>
    fail("orders: a detail rendered open (data-load) never loaded")
  );
  const mounted = await page.$eval("#orders", (table) => ({
    expanded: table.querySelector('[data-row-key="SO-1046"] [data-row-expand]')?.getAttribute("aria-expanded"),
    shown: (table.querySelector("#orders-detail-SO-1046")?.getClientRects().length ?? 0) > 0,
    skeletons: table.querySelectorAll("#orders-detail-SO-1046 .skeleton").length,
  }));
  ok(
    mounted.expanded === "true" && mounted.shown && mounted.skeletons === 0 && fetched.join() === "SO-1046",
    `orders: a detail rendered open (${JSON.stringify(mounted)}, fetched ${fetched})`,
  );
  await page.close();

  // Without the script: the Columns form's query hides columns on the
  // server, and a lazy detail's link comes back as the page with that
  // detail rendered open.
  const columns = await (await fetch(`${base}/components/data?ocols=&ocols=status&ocols=total`)).text();
  const hiddenOnServer = (key: string) =>
    new RegExp(`<th[^>]*data-col="${key}"[^>]*hidden`).test(columns.replace(/\s+/g, " "));
  ok(
    hiddenOnServer("customer") && hiddenOnServer("region") && !hiddenOnServer("status") && !hiddenOnServer("total") &&
      !hiddenOnServer("id") && columns.includes("data-columns-chosen"),
    "orders: the Columns form's query did not hide columns on the server",
  );
  const link = await fetch(`${base}/fragments/order?id=SO-1042`, { redirect: "manual" });
  ok(
    link.status >= 300 && link.status < 400 && (link.headers.get("location") ?? "").includes("oopen=SO-1042"),
    `orders: a lazy detail's link without the script should redirect to the page (${link.status} ${
      link.headers.get("location")
    })`,
  );
  await link.body?.cancel();
  const opened = (await (await fetch(`${base}/components/data?oopen=SO-1042`)).text()).replace(/\s+/g, " ");
  ok(
    /<tr class="data-table__detail" id="orders-detail-SO-1042"[^>]*data-open/.test(opened) &&
      opened.includes('data-order-detail="SO-1042"') && !opened.includes('data-order-detail="SO-1041"'),
    "orders: the page a no-script detail link lands on does not show that detail",
  );
  // The swap of one detail is that detail alone.
  const fragment = await (await fetch(`${base}/fragments/order?id=SO-1043`, { headers: { "rapid-swap": "1" } })).text();
  ok(
    fragment.includes('data-order-detail="SO-1043"') && !fragment.includes("<html") && !fragment.includes("data-table"),
    `orders: the detail fragment is not a bare fragment (${fragment.slice(0, 120)})`,
  );
}

/* -------------------------------------------- components: forms page */
{
  const page = await open("/components/forms");
  for (
    const sel of ["#reviewer", "#period", "#otp-sms-value", "#concurrency", "#cat-dz-1", "#invite-date, #cat-fl-1"]
  ) {
    ok(await page.$(sel), `forms page: ${sel} missing`);
  }

  // Combobox: typing asks the server for a new list.
  await retype(page, "#reviewer", "ada");
  await waitForSwaps(page, 1, "forms page combobox");
  await pause(200);
  const options = await page.$$eval(
    "#reviewer-list [role=option]",
    (els) => els.map((e) => e.textContent?.trim() ?? ""),
  );
  if (
    !(options.some((o) => o.includes("Ada Grant")) && options.some((o) => o.includes("Ada Lovelace")) &&
      !options.some((o) => o.includes("Grace")))
  ) {
    fail(`forms page: combobox list not server-filtered for "ada": ${JSON.stringify(options)}`);
  }

  // Date picker: month navigation and a day pick re-render the picker from the server.
  const n2 = await swaps(page);
  const monthBefore = await page.$eval("#period .datepicker__month", (e) => e.textContent?.trim() ?? "").catch(() =>
    ""
  );
  const navs = await page.$$("#period a.datepicker__nav");
  ok(navs.length === 4, `forms page: expected 4 datepicker nav links (year/month), found ${navs.length}`);
  const nextMonth = await page.$('#period a.datepicker__nav[data-nav="next"]');
  if (nextMonth) {
    await click(page, nextMonth);
    await waitForSwaps(page, n2 + 1, "forms page month nav");
    await pause(200);
    const monthAfter = await page.$eval("#period .datepicker__month", (e) => e.textContent?.trim() ?? "").catch(() =>
      ""
    );
    ok(monthAfter && monthAfter !== monthBefore, `forms page: month did not change (${monthBefore} → ${monthAfter})`);
    const day = await page.$('#period a[data-day="2026-10-05"]');
    ok(day, "forms page: October 5 day link missing after month nav");
    if (day) {
      await click(page, day);
      await waitForSwaps(page, n2 + 2, "forms page day pick");
      await pause(200);
      const picked = await page.evaluate(() => ({
        start: (document.querySelector("#period [data-datepicker-start]") as HTMLInputElement | null)?.value,
        url: location.search,
      }));
      ok(picked.start === "2026-10-05", `forms page: day pick did not set the start date (${picked.start})`);
      ok(picked.url.includes("day=2026-10-05"), `forms page: day pick was not pushed (${picked.url})`);
    }
  }
  // Editor preview: the server renders the Markdown and the runtime swaps it in.
  const n3 = await swaps(page);
  await page.$eval("#note", (el) => {
    (el as HTMLTextAreaElement).value =
      "# Title\n\nSome **bold** text and `code`.\nSecond line.\n\n- one\n- two\n\n---";
  });
  await click(page, '#note-editor [data-editor-view="preview"]');
  await waitForSwaps(page, n3 + 1, "forms page editor preview");
  const preview = await page.$eval("#note-editor [data-editor-preview-panel]", (el) => el.innerHTML);
  ok(
    preview.includes("<h1>Title</h1>") && preview.includes("<strong>bold</strong>") &&
      preview.includes("<li>two</li>") &&
      preview.includes("<br>Second line.") && preview.includes("<hr>"),
    `forms page: preview was not rendered by the server (${preview.slice(0, 120)})`,
  );
  ok(await stillSamePage(page), "forms page: a swap caused a full navigation");
  // A real multipart upload: pending row on submit, then the server's row.
  {
    const samplePath = `${outDir}/sample-upload.txt`;
    await writeTextFile(samplePath, "hello, dropzone\n");
    const picker = await page.$("#cat-dz-1 input[type=file]");
    await picker!.uploadFile(samplePath);
    const n0 = await swaps(page); // last in this section: the earlier waits use absolute counts
    await click(page, "#cat-dz-form button[type=submit]");
    await waitForSwaps(page, n0 + 1, "forms page upload");
    const uploaded = await page.evaluate(() => ({
      done: [...document.querySelectorAll("#cat-dz-1 .dropzone__file--done .dropzone__file-name")].map((e) =>
        e.textContent
      ),
      pending: document.querySelectorAll("#cat-dz-1 .dropzone__file--pending").length,
    }));
    ok(
      uploaded.done.join() === "sample-upload.txt" && uploaded.pending === 0,
      `forms page: upload did not come back as a done row (${JSON.stringify(uploaded)})`,
    );
  }

  // Input.validateAction: the server says "taken" on blur, inline.
  {
    await click(page, "#cv-handle");
    await page.keyboard.type("admin");
    await page.$eval("#cv-handle", (el) => (el as HTMLInputElement).blur());
    await page.waitForFunction(
      () => !!document.querySelector("#cv-handle")?.closest(".form-field")?.querySelector(".form-field__error"),
      { timeout: 4000 },
    ).catch(() => fail("forms page: async handle check never answered"));
    const taken = await page.$eval(
      "#cv-handle",
      (el) => el.closest(".form-field")!.querySelector(".form-field__error")?.textContent ?? null,
    );
    ok(taken === '"admin" is taken — try another.', `forms page: validateAction message (${taken})`);
    await click(page, "#cv-handle");
    await page.keyboard.type("x");
    await pause();
    const released = await page.$eval(
      "#cv-handle",
      (el) => el.closest(".form-field")!.querySelector(".form-field__error")?.textContent ?? null,
    );
    ok(released === null, `forms page: editing the value clears the server message (${released})`);
  }

  // The invite form: composite fields post parts, the server joins them.
  {
    const n0 = await swaps(page);
    await click(page, "#inv-email");
    await page.keyboard.type("grace");
    await page.$eval('#cat-invite select[name="email-domain"]', (s) => {
      (s as HTMLSelectElement).value = "acme.io";
      s.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await page.$eval('#cat-invite select[name="phone-country"]', (s) => {
      (s as HTMLSelectElement).value = "+44";
      s.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await click(page, "#inv-phone");
    await page.keyboard.type("20 7946 0958");
    await click(page, "#inv-website");
    await page.keyboard.type("acme.com/team");
    await page.$eval("#cat-invite button[type=submit]", (b) => (b as HTMLButtonElement).click());
    await waitForSwaps(page, n0 + 1, "forms page invite");
    const joined = await page.$eval("#cat-invite-result", (el) => el.textContent?.replace(/\s+/g, " ").trim()).catch(
      () => null,
    );
    ok(
      joined?.includes("grace@acme.io") && joined?.includes("+44 20 7946 0958") &&
        joined?.includes("https://acme.com/team"),
      `forms page: the server joined the composite parts (${joined})`,
    );
    ok(
      await page.$eval("#cat-invite", (f) => !f.hasAttribute("data-dirty")),
      "forms page: a valid submit clears the unsaved-changes guard",
    );
  }
  await page.close();
}

/* --------------------------------------- components: navigation page */
{
  const page = await open("/components/navigation");
  await retype(page, "#palette input", "csv");
  await waitForSwaps(page, 1, "navigation page command");
  await pause(200);
  const cmds = await page.$$eval("#palette-list [role=option]", (els) => els.map((e) => e.textContent?.trim() ?? ""));
  ok(
    cmds.length === 1 && cmds[0].includes("CSV"),
    `navigation page: command list not server-filtered for "csv": ${JSON.stringify(cmds)}`,
  );
  await page.close();
}

/* ------------------------------------------- components: charts page */
{
  const page = await open("/components/charts");
  await page.waitForFunction(
    (n) => document.querySelectorAll("[data-chart] .apexcharts-canvas").length >= n,
    { timeout: 10000 },
    chartTypes.length,
  ).catch(() => {});
  const charts = await page.evaluate((types: string[]) => ({
    missing: types.filter((t) => !document.querySelector(`#cat-chart-${t} .apexcharts-canvas`)),
    fill: (document.querySelector("#cat-chart-line .apexcharts-text") as SVGElement | null)?.getAttribute("fill"),
  }), [...chartTypes]);
  ok(charts.missing.length === 0, `charts page: chart types not rendered: ${charts.missing.join(", ")}`);
  ok(
    charts.fill && charts.fill !== "#373d3f" && charts.fill !== "#000000",
    `charts page: chart text is not on the library's tokens (fill ${charts.fill})`,
  );
  await click(page, "[data-theme-toggle]");
  await page.waitForFunction(
    (before) =>
      (document.querySelector("#cat-chart-line .apexcharts-text") as SVGElement | null)?.getAttribute("fill") !==
        before,
    { timeout: 5000 },
    charts.fill,
  ).catch(() => {});
  const rethemed = await page.evaluate(() => ({
    fill: (document.querySelector("#cat-chart-line .apexcharts-text") as SVGElement | null)?.getAttribute("fill"),
    drawn: document.querySelectorAll("[data-chart] .apexcharts-canvas").length,
    total: document.querySelectorAll("[data-chart]").length,
  }));
  ok(
    rethemed.fill !== charts.fill,
    `charts page: charts did not re-render on the theme switch (fill ${charts.fill} → ${rethemed.fill})`,
  );
  ok(
    rethemed.drawn === rethemed.total,
    `charts page: ${rethemed.total - rethemed.drawn} chart(s) lost on the theme switch`,
  );
  await page.close();
}

/* ---------------------------------- components: cards, actions, feedback */
for (
  const [path, sel] of [["/components/cards", "#cat-tabs-1"], ["/components/actions", "#gh-card"], [
    "/components/feedback",
    "#cat-modal-1",
  ]] as const
) {
  const page = await open(path);
  ok(await page.$(sel), `${path}: ${sel} missing`);
  ok(await page.$("[data-catalogue]"), `${path}: no catalogue sections`);
  await page.close();
}

/* --------------------------------------------- consent: cookies (#63) */
{
  // Cookies need an http origin, which the file:// catalogue suite lacks.
  // Reject expires the banner's cookie list on the host (and would on its
  // parent domains); a cookie outside the list stays. Accept loads the
  // loader the app serves.
  const page = await open("/components/feedback");
  await page.evaluate(() => {
    for (const c of ["_ga=1", "_ga_ABC123=2", "_gid=3", "cat_seen=4", "keep=5"]) document.cookie = `${c}; path=/`;
  });
  await page.$eval("[data-consent-open]", (el) => (el as HTMLElement).click());
  await page.$eval("#cat-consent-banner [data-consent-reject]", (el) => (el as HTMLElement).click());
  const left = await page.evaluate(() => document.cookie.split("; ").sort().join(" "));
  ok(left === "keep=5", `consent: Reject left these cookies: ${left}`);
  await page.$eval("[data-consent-open]", (el) => (el as HTMLElement).click());
  await page.$eval("#cat-consent-banner [data-consent-accept]", (el) => (el as HTMLElement).click());
  await page.waitForFunction(() => document.documentElement.dataset.consentSample === "1", { timeout: 5000 })
    .catch(() => fail("consent: Accept did not run the app's /consent-sample.js"));
  await page.evaluate(() => localStorage.removeItem("cat-consent"));
  await page.close();
}

/* --------------------------------------------------------------- forms */
{
  const page = await open("/forms");
  ok(await page.$("#signup"), "forms: form missing");
  // Submit with mistakes: the server's RapidFormError comes back as the form, in place.
  await page.type("#name", "A");
  await page.type("#email", "ada@example"); // passes the browser's own check, fails the server's
  await click(page, '#signup button[type="submit"]');
  await waitForSwaps(page, 1, "forms invalid submit");
  await pause(200);
  const err = await page.evaluate(() => ({
    alert: document.querySelector("#signup .alert--danger .alert__title")?.textContent?.trim(),
    fieldErrors: [...document.querySelectorAll("#signup .form-field__error, #signup [role=alert].form-field__error")]
      .map((e) => e.textContent?.trim()),
    name: (document.getElementById("name") as HTMLInputElement | null)?.value,
    invalid: document.getElementById("email")?.getAttribute("aria-invalid"),
    page: !!document.querySelector("#app-navbar"),
  }));
  ok(err.alert === "Please fix the highlighted fields.", `forms: form-level error missing (${err.alert})`);
  ok(
    err.fieldErrors.some((e) => e?.includes("valid email")),
    `forms: per-field email error missing (${JSON.stringify(err.fieldErrors)})`,
  );
  ok(err.name === "A", `forms: submitted value not re-filled (${err.name})`);
  ok(err.invalid === "true", `forms: email not marked aria-invalid (${err.invalid})`);
  ok(err.page && await stillSamePage(page), "forms: invalid submit caused a navigation");

  // Fix it: success state swaps in.
  await page.click("#name", { count: 3 });
  await page.type("#name", "Ada Lovelace");
  await page.click("#email", { count: 3 });
  await page.type("#email", "ada@example.com");
  await click(page, '#signup button[type="submit"]');
  await waitForSwaps(page, 2, "forms valid submit");
  await pause(200);
  const done = await page.$eval("#signup .alert--success .alert__title", (e) => e.textContent?.trim()).catch(() =>
    null
  );
  ok(done?.includes("Welcome, Ada Lovelace"), `forms: success state missing (${done})`);
  ok(await stillSamePage(page), "forms: valid submit caused a navigation");
  await page.screenshot({ path: `${outDir}/forms.png`, fullPage: true });
  await page.close();

  // Without JavaScript the same route redirects (PRG) to a rendered success page.
  const noJs = await browser.newPage();
  await noJs.setJavaScriptEnabled(false);
  await noJs.goto(`${base}/forms`, { waitUntil: "load" });
  await noJs.type("#name", "Grace Hopper");
  await noJs.type("#email", "grace@example.com");
  await Promise.all([noJs.waitForNavigation({ waitUntil: "load" }), noJs.click('#signup button[type="submit"]')]);
  const prg = await noJs.evaluate(() => ({
    url: location.pathname + location.search,
    title: document.querySelector("#signup .alert--success .alert__title")?.textContent?.trim(),
  }));
  ok(prg.url.startsWith("/forms?welcome=Grace"), `forms (no-js): expected PRG redirect, landed on ${prg.url}`);
  ok(prg.title?.includes("Welcome, Grace Hopper"), `forms (no-js): success page missing (${prg.title})`);
  await noJs.close();
}

/* -------------------------------------------------------------- errors */
for (
  const [path, status, heading] of [["/this-page-does-not-exist", 404, "Not found"], [
    "/errors/boom",
    500,
    "Something went wrong",
  ]] as const
) {
  const page = await browser.newPage();
  const res = await page.goto(`${base}${path}`, { waitUntil: "networkidle0" });
  ok(res?.status() === status, `${path}: expected ${status}, got ${res?.status()}`);
  const e = await page.evaluate(() => ({
    page: !!document.querySelector(".error-page"),
    h1: document.querySelector(".error-page h1")?.textContent?.trim(),
    inline: document.querySelectorAll("[style]").length,
    css: !!document.querySelector('link[rel="stylesheet"]'),
    title: document.title,
  }));
  ok(e.page && e.h1 === heading, `${path}: library error page not rendered (${JSON.stringify(e)})`);
  ok(e.inline === 0, `${path}: error page has ${e.inline} inline style attribute(s) — CSP §9`);
  ok(e.css, `${path}: error page rendered outside the core (no stylesheet)`);
  ok(e.title.startsWith(String(status)), `${path}: title should carry the status (${e.title})`);
  await page.screenshot({ path: `${outDir}/error-${status}.png` });
  await page.close();
}

/* ------------------------------------------------------ document shell */
{
  // createCoreTemplate's own document: <html>/<body> attributes, one
  // viewport, the page meta rAPId's htmlDocument would write, the confirm dialog.
  const text = await (await fetch(`${base}/?theme=dark`)).text();
  const plain = await (await fetch(`${base}/`)).text();
  ok(
    text.startsWith('<!doctype html><html lang="en" data-theme="dark">'),
    `core: <html> attributes (${text.slice(0, 60)})`,
  );
  ok(plain.startsWith('<!doctype html><html lang="en">'), `core: no stray <html> attributes (${plain.slice(0, 60)})`);
  ok((text.match(/<meta name="viewport"/g) ?? []).length === 1, "core: exactly one viewport meta");
  ok(text.includes('content="width=device-width, initial-scale=1, viewport-fit=cover"'), "core: viewport option");
  ok(text.includes('<meta charset="utf-8">'), "core: charset");
  ok(/<body data-swap-header="rapid-swap">/.test(text), "core: <body> attributes");
  ok((text.match(/data-confirm-dialog/g) ?? []).length === 1, "core: one ConfirmModal per page");
  // The server's data-theme beats a choice stored in this browser, and is stored in its place.
  const page = await open("/?theme=dark");
  await page.evaluate(() => localStorage.setItem("ui-theme", "light"));
  await page.reload({ waitUntil: "networkidle0" });
  const shell = await page.evaluate(() => ({
    theme: document.documentElement.dataset.theme,
    stored: localStorage.getItem("ui-theme"),
    title: document.title,
    dialog: !!document.querySelector("dialog[data-confirm-dialog]"),
  }));
  ok(
    shell.theme === "dark" && shell.stored === "dark" && shell.title !== "" && shell.dialog,
    `core: in the browser (${JSON.stringify(shell)})`,
  );
  // A toggle announces the choice, for the app to save.
  const announced = await page.evaluate(() =>
    new Promise<string>((resolve) => {
      document.addEventListener("theme:change", (e) => resolve((e as CustomEvent).detail.theme), { once: true });
      (document.querySelector("[data-theme-toggle]") as HTMLElement).click();
    })
  );
  ok(announced === "light", `core: theme:change carried ${announced}`);
  await page.evaluate(() => localStorage.removeItem("ui-theme"));
  await page.close();
}

/* --------------------------------------------- layoutData → the frame */
{
  // rAPId ≥ 0.9 hands a route's layoutData to the module layout as `page`;
  // asRapidLayout passes it to the frame and PageCrumbs draws page.crumbs.
  const crumbsOf = (text: string) =>
    [...text.matchAll(/<div class="layout__crumbs">([\s\S]*?)<\/div>/g)].map((m) =>
      m[1].replace(/<[^>]+>/g, "|").split("|").map((t) => t.trim()).filter((t) => t && t !== "…" && !/^\s*$/.test(t))
    );
  const forms = crumbsOf(await (await fetch(`${base}/forms`)).text());
  const data = crumbsOf(await (await fetch(`${base}/components/data`)).text());
  const none = crumbsOf(await (await fetch(`${base}/components`)).text());
  const swap = await (await fetch(`${base}/components/data`, { headers: { "rapid-swap": "1" } })).text();
  ok(forms.length === 1 && forms[0].join(">") === "Home>Forms", `layoutData record: ${JSON.stringify(forms)}`);
  ok(
    data.length === 1 && data[0].slice(0, 2).join(">") === "Home>Components" && data[0].at(-1) === "Data",
    `layoutData function: ${JSON.stringify(data)}`,
  );
  ok(none.length === 0, `a route without layoutData draws no crumbs (${JSON.stringify(none)})`);
  ok(!swap.includes("layout__crumbs"), "a swap never renders the layout, so no crumbs");
  const page = await open("/components/data");
  const current = await page.$eval(".layout__crumbs [aria-current=page]", (el) => el.textContent?.trim());
  ok(current === "Data", `layoutData: current crumb in the browser (${current})`);
  await page.close();
}

/* ------------------------------------------------- compose → the kit */
{
  // rAPId compose (examples/app/parts.ts): `stats` renders with the page,
  // `activity` is deferred (a skeleton placeholder, then ONE ?parts= fetch),
  // `broken` fails and is drawn as a compact error inside its tile.
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });
  page.on("pageerror", (e) => fail(`/composed: pageerror ${e}`));
  const partFetches: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("?parts=")) partFetches.push(r.url());
  });
  await page.goto(`${base}/composed`, { waitUntil: "domcontentloaded" });
  const before = await page.evaluate(() => {
    const ph = document.querySelector('[data-part="activity"]') as HTMLElement;
    return {
      placeholder: !!ph && ph.hasAttribute("data-compose") && ph.getAttribute("aria-busy") === "true" &&
        ph.childElementCount === 0,
      minHeight: ph ? parseFloat(getComputedStyle(ph).minHeight) : 0,
      shimmer: ph ? getComputedStyle(ph, "::after").animationName : "",
      stats: !!document.querySelector('[data-part="stats"][data-status="200"] .stat'),
    };
  });
  ok(
    before.placeholder && before.minHeight >= 48 && before.shimmer === "skeleton-shimmer" && before.stats,
    `compose: first paint (${JSON.stringify(before)})`,
  );
  await page.waitForFunction(() => !!document.querySelector('[data-part="activity"][data-status="200"] .timeline'), {
    timeout: 10000,
  });
  const after = await page.evaluate(() => {
    const broken = document.querySelector('[data-part="broken"]')!;
    const h1 = broken.querySelector("h1");
    const actions = broken.querySelector(".error-page__actions");
    return {
      // rAPId ≥ 0.11 names the part in the error data: ErrorTemplate draws a
      // compact inline Empty; before, the page-shaped template is compacted by CSS.
      compact: !!broken.querySelector(".empty.empty--inline.empty--error") && !h1,
      busy: document.querySelectorAll("[data-part][aria-busy=true]").length,
      brokenStatus: broken.getAttribute("data-status"),
      h1Size: h1 ? parseFloat(getComputedStyle(h1).fontSize) : 0,
      bodySize: parseFloat(getComputedStyle(document.body).fontSize),
      actions: actions ? getComputedStyle(actions).display : "absent",
      overflow: document.documentElement.scrollWidth - innerWidth,
    };
  });
  ok(
    after.busy === 0 && after.brokenStatus === "500" && after.overflow <= 0 &&
      (after.compact || (after.h1Size <= after.bodySize + 1 && after.actions === "none")),
    `compose: settled (${JSON.stringify(after)})`,
  );
  ok(partFetches.length === 1, `compose: deferred parts arrive in one request (${partFetches.length})`);
  // Every swap rides a View Transition; let the cross-fade finish before the picture.
  await page.evaluate(() =>
    (document as unknown as { activeViewTransition?: { finished: Promise<void> } }).activeViewTransition?.finished
      .catch(() => {})
  );
  await page.screenshot({ path: `${outDir}/composed.png` });
  await page.close();
}

/* ---------------------------------------------------------- inline CSP */
{
  // Every page: no inline style/script anywhere (the app must run under a strict CSP).
  for (
    const path of [
      "/",
      "/layouts/sidebar",
      "/components",
      "/components/data",
      "/components/forms",
      "/components/charts",
      "/forms",
      "/composed",
    ]
  ) {
    const res = await fetch(`${base}${path}`);
    const text = await res.text();
    ok(!/ style="/.test(text), `${path}: inline style attribute in markup`);
    ok(
      !/<script>|<script [^>]*>[^<]/.test(text.replace(/<script [^>]*src=[^>]*><\/script>/g, "")),
      `${path}: inline <script> block in markup`,
    );
    ok(!/<style/.test(text), `${path}: inline <style> block in markup`);
  }
}

await browser.close();
await app.stop();

console.log(`\n${issues.length} issue(s) in the example app (${assets} assets). Screenshots in ${outDir}/`);
if (issues.length) {
  console.log(issues.map((i) => `  - ${i}`).join("\n"));
  exit(1);
}
