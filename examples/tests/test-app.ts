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
  await page.evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" }), el);
  await el.click();
}

const browser = await launch();

/** A fresh page that records console/page errors and a navigation marker. */
async function open(path: string, width = 1280, expected: number[] = []): Promise<Page> {
  const page = await browser.newPage();
  await page.setViewport({ width, height: 900 });
  page.on("pageerror", (e) => fail(`${path}: pageerror ${e}`));
  // Chrome logs every 4xx/5xx reply; a status the test provokes on purpose is not an error.
  const wanted = (text: string) => expected.some((status) => text.includes(`status of ${status} `));
  page.on("console", (m) => {
    if (m.type() === "error" && !isNetworkNoise(m) && !wanted(m.text())) fail(`${path}: console.error ${m.text()}`);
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
  // A reply's `notice` (rapid:notice) shows as a toast the page's region draws.
  await click(page, '[data-action="/fragments/notice"]');
  await waitForSwaps(page, before + 3, "home notice");
  const noticed = await page.waitForFunction(
    () =>
      [...document.querySelectorAll("#toast-region > .toast--success")].some((t) =>
        t.textContent?.includes("Settings saved")
      ) && document.querySelector("#home-notice")?.textContent?.trim() === "Saved.",
    { timeout: 3000 },
  ).then(() => true, () => false);
  ok(noticed, "home: a reply's notice did not show as a success toast");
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
  // A click the app cancels before the runtime sees it starts no request,
  // so it must not leave a veil (busy.js used to mark on the click itself).
  const cancelled = await page.evaluate(async () => {
    const link = document.querySelector<HTMLElement>('#projects a.data-table__sort[data-action*="psort=name"]')!;
    const stop = (event: Event) => {
      if (event.target instanceof Element && event.target.closest("#projects a.data-table__sort")) {
        // Cancelled, not stopped: the click still reaches every listener
        // (the old busy.js veiled on the click itself), and the runtime
        // skips a prevented click.
        event.preventDefault();
      }
    };
    globalThis.addEventListener("click", stop, true);
    link.click();
    await new Promise((r) => setTimeout(r, 50));
    globalThis.removeEventListener("click", stop, true);
    return document.querySelectorAll("[data-busy]").length;
  });
  ok(cancelled === 0, `data: a cancelled click left ${cancelled} region(s) veiled`);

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
  await waitForSwaps(page, 3, "data projects back");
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
  // A destructive bulk button asks first.
  await page.waitForSelector("dialog[data-confirm-dialog][open]");
  await page.$eval("[data-confirm-ok]", (b) => (b as HTMLButtonElement).click());
  await waitForSwaps(page, 3, "data invoices bulk delete");
  const rowsLeft = await page.$$eval("#invoices tbody tr", (rows) => rows.map((r) => r.getAttribute("data-row-key")));
  ok(rowsLeft.length === 6 && !rowsLeft.includes("INV-2046"), `data: bulk delete did not remove the row (${rowsLeft})`);
  ok(await stillSamePage(page), "data: a bulk post caused a full navigation");
  await page.screenshot({ path: `${outDir}/components-data.png`, fullPage: true });

  // Without the runtime the same post is Post/Redirect/Get back to the page.
  const prg = await page.evaluate(async () => {
    // The table's own hidden field, as a form post without a script sends it.
    const token = document.querySelector<HTMLInputElement>('#invoices-bulk input[name="_csrf"]')?.value ?? "";
    const res = await fetch("/components/data/invoices?sort=client&dir=asc", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ _csrf: token, selected: "INV-2044", op: "delete" }),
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
    // Three links and the delete, which posts (a form of its own) and asks first.
    return {
      open: !el.hidden,
      visible: !!hit && el.contains(hit),
      items: el.querySelectorAll("a").length,
      posts: el.querySelectorAll("form[method=post] button[data-confirm]").length,
    };
  });
  ok(
    kebab.open && kebab.visible && kebab.items === 3 && kebab.posts === 1,
    `data: invoices row action strip (${JSON.stringify(kebab)})`,
  );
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
  // Wait for the menu rather than a fixed pause: a press that lands during a
  // swap's View Transition is swallowed, so press the toggle once more then.
  const region = '#orders [data-col-toggle="region"]';
  await click(page, "#orders-columns [data-toggle]");
  if (!(await page.waitForSelector(region, { visible: true, timeout: 3000 }).catch(() => null))) {
    await click(page, "#orders-columns [data-toggle]");
    await page.waitForSelector(region, { visible: true, timeout: 5000 });
  }
  // The same for the pick: see the column gone before sorting, so a press that
  // was swallowed is not read as a choice that a sort lost.
  const gone = () =>
    page.waitForSelector('#orders thead th[data-col="region"]', { hidden: true, timeout: 3000 })
      .then(() => true, () => false);
  await click(page, region);
  if (!(await gone())) {
    await click(page, region);
    ok(await gone(), "orders: the column menu did not hide a column");
  }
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
    /<tr class="data-table__detail is-open" id="orders-detail-SO-1042"/.test(opened) &&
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

  // Input.action: the field asks while someone types, and keeps its place; its answer lands beside it.
  const reply = () => page.$eval("#cat-in-ask-reply", (el) => el.textContent!.trim());
  const askedSwap = await swaps(page);
  await retype(page, "#cat-in-ask", "acme");
  await waitForSwaps(page, askedSwap + 1, "forms page Input action");
  ok(await reply() === "acme.test/acme is free.", `forms page: Input action answered "${await reply()}"`);
  await retype(page, "#cat-in-ask", "admin");
  await waitForSwaps(page, askedSwap + 2, "forms page Input action, again");
  ok(
    await reply() === "acme.test/admin is taken." &&
      await page.evaluate(() => document.activeElement?.id) === "cat-in-ask",
    `forms page: Input action answered "${await reply()}" the second time, or took the focus`,
  );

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
  // The html editor's HTML view with a real sanitise route (#124): what
  // comes back into the editing surface is the server's answer. The demo
  // route lets a few bare tags through and escapes everything else, so the
  // <b onclick> the editor's own whitelist would have kept as an element
  // arrives as text.
  {
    const editor = "#cat-ed-source-editor";
    await click(page, `${editor} [data-editor-view="source"]`);
    await page.$eval(`${editor} textarea.editor__source`, (el) => {
      (el as HTMLTextAreaElement).value =
        '<p>Hi <b onclick="window.__owned=1">there</b></p><script>window.__owned=2</' + "script>";
      el.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await click(page, `${editor} [data-editor-view="visual"]`);
    await page.waitForFunction(
      (editor) => !document.querySelector(editor)?.hasAttribute("data-editor-view"),
      { timeout: 4000 },
      editor,
    ).catch(() => fail("forms page: the editor never left the HTML view after the sanitise route answered"));
    const cleaned = await page.$eval(`${editor} [data-editor-surface]`, (el) => ({
      paragraphs: el.querySelectorAll("p").length,
      hostile: el.querySelectorAll("script, b, [onclick]").length,
      text: el.textContent ?? "",
      owned: (window as unknown as { __owned?: number }).__owned ?? null,
    }));
    ok(
      cleaned.paragraphs === 1 && cleaned.hostile === 0 && cleaned.text.includes("<b onclick=") &&
        cleaned.owned === null,
      `forms page: the editor did not take the sanitise route's answer (${JSON.stringify(cleaned)})`,
    );
    ok(await stillSamePage(page), "forms page: the sanitise request caused a navigation");
  }
  // The editor's @ list with a real mention route: what the person types
  // after the @ is sent as `q` and the server's EditorMentionList (the
  // query marked in each name) replaces the rendered people.
  {
    const field = "#cat-ed-suggest-md";
    await click(page, field);
    await page.$eval(field, (el) => {
      const ta = el as HTMLTextAreaElement;
      ta.setSelectionRange(ta.value.length, ta.value.length);
    });
    await page.keyboard.type("Thanks @lov");
    const served = await page.waitForFunction(
      (sel) => {
        const panel = document.querySelector<HTMLElement>(`${sel}-mention`);
        const options = [...(panel?.querySelectorAll("[role=option]:not([hidden])") ?? [])];
        return panel && !panel.hidden && options.length === 1 && options[0].querySelector(".combobox__match")
          ? options[0].textContent
          : null;
      },
      { timeout: 5000 },
      field,
    ).then((h) => h.jsonValue()).catch(() => null);
    ok(
      typeof served === "string" && served.includes("Ada Lovelace"),
      `forms page: the editor's @ list was not filtered by the mention route (${served})`,
    );
    await page.keyboard.press("Enter");
    await pause(200);
    const written = await page.$eval(field, (el) => (el as HTMLTextAreaElement).value);
    ok(
      written.endsWith("Thanks [@Ada Lovelace](mention:ada) "),
      `forms page: picking from the served @ list did not write the mention (${JSON.stringify(written)})`,
    );
    ok(await stillSamePage(page), "forms page: the mention search caused a navigation");
  }
  // The editor ideas against real routes: Split's preview from /fragments/preview, an image
  // uploaded over XMLHttpRequest to /fragments/upload, and an autosave that reaches the server.
  {
    // The mention search above was a swap, and a swap's View Transition
    // swallows a click that lands while it runs: wait it out first (this
    // was the intermittent "Split preview was not rendered" on CI).
    await page.evaluate(async () => {
      const t = (document as unknown as { activeViewTransition?: { finished: Promise<void> } }).activeViewTransition;
      if (t) await t.finished.catch(() => {});
    });
    await pause(150);
    await click(page, '#cat-ed-split-editor [data-editor-view="split"]');
    await page.waitForFunction(
      () => document.querySelectorAll("#cat-ed-split-editor [data-editor-preview-panel] h2").length >= 4,
      { timeout: 5000 },
    ).catch(() => fail("forms page: the editor's Split preview was not rendered by the server"));
    await page.$eval("#cat-ed-split", (el) => {
      const ta = el as HTMLTextAreaElement;
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
    });
    await page.keyboard.type("\n\n## From the server");
    await page.waitForFunction(
      () =>
        [...document.querySelectorAll("#cat-ed-split-editor [data-editor-preview-panel] h2")].some((h) =>
          h.textContent === "From the server"
        ),
      { timeout: 4000 },
    ).catch(() => fail("forms page: typing in Split did not fetch a fresh preview"));

    await page.$eval("#cat-ed-drop-editor", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await page.$eval("#cat-ed-drop-editor [data-editor-surface]", async (el) => {
      (el as HTMLElement).focus();
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 40;
      const blob: Blob = await new Promise((r) => canvas.toBlob((b) => r(b!), "image/png"));
      const dt = new DataTransfer();
      dt.items.add(new File([blob], "poster.png", { type: "image/png" }));
      el.dispatchEvent(new DragEvent("drop", { dataTransfer: dt, bubbles: true, cancelable: true }));
    });
    await page.waitForFunction(
      () =>
        !!document.querySelector(
          '#cat-ed-drop-editor [data-editor-surface] img[src^="/uploads/placeholder.svg?name=poster.png"]',
        ) && !document.querySelector("#cat-ed-drop-editor .editor__upload"),
      { timeout: 5000 },
    ).catch(() => fail("forms page: an image dropped into the editor did not upload in place"));

    await page.$eval("#cat-ed-live-editor", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await page.click("#cat-ed-live-editor [data-editor-surface]");
    await page.keyboard.press("End");
    await page.keyboard.type(" Autosaved by the app suite.");
    await page.waitForFunction(
      () => document.querySelector("#cat-ed-live-editor [data-editor-save]")?.getAttribute("data-state") === "saved",
      { timeout: 6000 },
    ).catch(() => fail("forms page: the editor's autosave never reached Saved"));
    const stored = await page.evaluate(() => fetch("/fragments/autosave?field=doc").then((r) => r.text()));
    ok(
      stored.includes("Autosaved by the app suite."),
      `forms page: the autosaved draft did not reach the server (${stored.slice(-120)})`,
    );
    ok(await stillSamePage(page), "forms page: the editor's requests caused a navigation");
  }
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

  // A stored file's Remove is a submit button inside the upload form. With
  // the runtime its data-action makes a POST swap of the dropzone; the
  // upload form around it is not submitted (no pending rows, same page).
  {
    const n0 = await swaps(page);
    const before = await page.$$eval("#cat-dz-3 .dropzone__file", (els) => els.length);
    await click(page, "#cat-dz-3 .dropzone__remove");
    await waitForSwaps(page, n0 + 1, "forms page dropzone remove");
    const after = await page.evaluate(() => ({
      names: [...document.querySelectorAll("#cat-dz-3 .dropzone__file-name")].map((e) => e.textContent),
      pending: document.querySelectorAll("#cat-dz-3 .dropzone__file--pending").length,
      inForm: document.querySelector("#cat-dz-3")?.closest("form")?.id,
    }));
    ok(
      before === 2 && after.names.join() === "logo.png" && after.pending === 0 && after.inForm === "cat-dz-form-3",
      `forms page: Remove did not swap the dropzone without its file (${JSON.stringify({ before, after })})`,
    );
    ok(await stillSamePage(page), "forms page: Remove caused a full navigation");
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
  // The "No matches." note is an option too (a listbox may hold nothing else); it is rendered hidden while rows match.
  const cmds = await page.$$eval(
    "#palette-list [role=option]:not([hidden])",
    (els) => els.map((e) => e.textContent?.trim() ?? ""),
  );
  ok(
    cmds.length === 1 && cmds[0].includes("CSV"),
    `navigation page: command list not server-filtered for "csv": ${JSON.stringify(cmds)}`,
  );
  // The foot counts what the server sent, for the eye and for a screen reader (a polite status).
  const foot = () =>
    page.$eval("#palette", (root) => ({
      count: root.querySelector(".command__count")!.textContent,
      rows: root.querySelectorAll("#palette-list .command__item:not([hidden])").length,
      none: root.querySelector(".command__empty")?.checkVisibility() ?? false,
    }));
  const one = await foot();
  await retype(page, "#palette input", "zzzz");
  await waitForSwaps(page, 2, "navigation page command, no match");
  const none = await foot();
  await page.keyboard.press("Backspace");
  await page.$eval("#palette input", (el) => (el as HTMLInputElement).select());
  await page.keyboard.press("Backspace");
  await waitForSwaps(page, 3, "navigation page command, cleared");
  await pause(400);
  const all = await foot();
  ok(
    one.count === "1 result" && one.rows === 1 && none.count === "0 results" && none.none &&
      all.rows > 1 && all.count === `${all.rows} results` && !all.none,
    `navigation page: the palette does not count the server's results (${JSON.stringify({ one, none, all })})`,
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

/* ------------------------------------------ an alert closed for good */
{
  // Alert({ dismissAction }): the x posts; a refused post brings the alert back, an accepted one removes it.
  const page = await open("/components/feedback", 1280, [404, 405, 500]);
  const route = await page.$eval("#cat-alert-post form", (form) => {
    const was = form.getAttribute("data-action")!;
    form.setAttribute("data-action", "/no-such-route");
    // How often it was hidden: the reply may be in before the next look.
    const g = globalThis as unknown as { __left: number };
    g.__left = 0;
    new MutationObserver(() => {
      if ((document.querySelector("#cat-alert-post") as HTMLElement | null)?.hidden) g.__left++;
    }).observe(document.querySelector("#cat-alert-post")!, { attributes: true, attributeFilter: ["hidden"] });
    return was;
  });
  await click(page, "#cat-alert-post .alert__close");
  await pause(600);
  const back = await page.evaluate(() => ({
    left: (globalThis as unknown as { __left: number }).__left,
    seen: document.querySelector("#cat-alert-post")?.checkVisibility() ?? false,
  }));
  ok(back.left === 1 && back.seen, `alert dismissAction: a refused post (${JSON.stringify(back)})`);
  await page.$eval("#cat-alert-post form", (form, to) => form.setAttribute("data-action", to), route);
  await click(page, "#cat-alert-post .alert__close");
  await pause(800);
  ok(
    !(await page.$("#cat-alert-post")) && await stillSamePage(page),
    "alert dismissAction: an accepted post does not remove the alert in place",
  );
  await page.close();

  const plain = await browser.newPage();
  await plain.setJavaScriptEnabled(false);
  await plain.goto(`${base}/components/feedback`, { waitUntil: "load" });
  const posted = plain.waitForRequest((r) => r.method() === "POST" && r.url().endsWith(route), { timeout: 5000 });
  await Promise.all([plain.waitForNavigation({ waitUntil: "load" }), plain.click("#cat-alert-post .alert__close")]);
  ok(
    await posted.then(() => true, () => false) && plain.url() === `${base}/components/feedback`,
    `alert dismissAction without a script: did not post and come back (${plain.url()})`,
  );
  await plain.close();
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
  // The app's own csrf cookie is not a tracker's: it stays, and is left out here.
  const left = await page.evaluate(() =>
    document.cookie.split("; ").filter((c) => !c.startsWith("csrf=")).sort().join(" ")
  );
  ok(left === "keep=5", `consent: Reject left these cookies: ${left}`);
  await page.$eval("[data-consent-open]", (el) => (el as HTMLElement).click());
  await page.$eval("#cat-consent-banner [data-consent-accept]", (el) => (el as HTMLElement).click());
  await page.waitForFunction(() => document.documentElement.dataset.consentSample === "1", { timeout: 5000 })
    .catch(() => fail("consent: Accept did not run the app's /consent-sample.js"));
  await page.evaluate(() => localStorage.removeItem("cat-consent"));

  // Two purposes: refusing one expires its cookies and leaves the other's,
  // whose script the app serves and runs.
  await page.evaluate(() => {
    for (const c of ["_ga=1", "cat_seen=4", "_gcl_au=6"]) document.cookie = `${c}; path=/`;
    const sample = document.querySelector<HTMLTemplateElement>("#cat-consent-purposes-template")!;
    document.body.append(sample.content.cloneNode(true));
  });
  await page.waitForSelector("#cat-consent-purposes:not([hidden])");
  await page.$eval("#cat-consent-purposes [data-consent-choose]", (el) => (el as HTMLElement).click());
  await page.$eval("#cat-consent-purposes-analytics", (el) => (el as HTMLElement).click());
  await page.$eval("#cat-consent-purposes [data-consent-save]", (el) => (el as HTMLElement).click());
  const apart = await page.evaluate(() =>
    document.cookie.split("; ").filter((c) => !c.startsWith("csrf=")).sort().join(" ")
  );
  ok(apart === "_ga=1 cat_seen=4 keep=5", `consent: refusing ads alone left these cookies: ${apart}`);
  await page.waitForFunction(() => document.documentElement.dataset.consentSample === "2", { timeout: 5000 })
    .catch(() => fail("consent: a yes to analytics alone did not run its script once"));
  const ran = await page.$$eval('script[src*="consent-sample.js?"]', (all) => all.map((s) => s.getAttribute("src")));
  ok(ran.join() === "/consent-sample.js?analytics", `consent: scripts run after a yes to analytics alone: ${ran}`);
  await page.close();
}

/* -------------------------------- round 5: the unlock sequence and lock screen */
{
  // A sign-in page in AuthLayout({ sequence }): a wrong password is a real
  // 422 swapped in (data-swap-status), the frame refuses with focus on the
  // field; the right one is a 200 with UnlockOpen({ next }), the doors open
  // and the page moves on to the next URL.
  const page = await open("/auth/unlock", 1280, [422]);
  const frame = () =>
    page.evaluate(() => ({
      state: document.getElementById("auth-unlock")?.getAttribute("data-unlock"),
      focus: document.activeElement?.id ?? "",
      error: document.querySelector("#auth-unlock .form-field__error")?.textContent?.trim() ?? "",
    }));
  await page.type("#auth-unlock-form-password", "wrong");
  await page.keyboard.press("Enter");
  await waitForSwaps(page, 1, "unlock 422");
  await pause(900);
  const refused = await frame();
  ok(
    refused.state === "error" && refused.focus === "auth-unlock-form-password" && refused.error !== "" &&
      await stillSamePage(page),
    `unlock: a 422 did not refuse in place with focus on the password (${JSON.stringify(refused)})`,
  );
  // The states the frame passed through, kept across the navigation.
  await page.evaluate(() => {
    for (const t of ["unlock:state", "unlock:open"]) {
      document.addEventListener(t, (e) => {
        const d = (e as CustomEvent).detail;
        const log = sessionStorage.getItem("unlock-log") ?? "";
        sessionStorage.setItem("unlock-log", `${log}${t === "unlock:open" ? `open→${d.next}` : d.state},`);
      });
    }
  });
  await page.type("#auth-unlock-form-password", "letmein");
  await Promise.all([page.waitForNavigation({ timeout: 8000 }).catch(() => null), page.keyboard.press("Enter")]);
  const log = await page.evaluate(() => sessionStorage.getItem("unlock-log"));
  ok(
    new URL(page.url()).pathname === "/auth/welcome" && log === `verifying,open,open→${base}/auth/welcome,`,
    `unlock: a 200 did not open the doors and then load the next page (${log}, at ${page.url()})`,
  );
  await page.close();

  // Without the script the same form posts and the route redirects (PRG).
  const plain = await browser.newPage();
  await plain.setJavaScriptEnabled(false);
  await plain.goto(`${base}/auth/unlock`, { waitUntil: "networkidle0" });
  await plain.type("#auth-unlock-form-password", "letmein");
  await Promise.all([plain.waitForNavigation({ timeout: 8000 }), plain.keyboard.press("Enter")]);
  ok(new URL(plain.url()).pathname === "/auth/welcome", `unlock: the no-JS post did not redirect (${plain.url()})`);
  await plain.close();

  // The catalogue's lock screen over a real rAPId round trip: Lock now tells
  // the server, a 422 keeps it locked, a 200 unlocks, and what was typed on
  // the page is still there.
  const before = Number(await (await fetch(`${base}/fragments/lock`)).text());
  const lp = await open("/components/feedback", 1280, [422]);
  await lp.type("#cat-lock-draft", "unsent words");
  await lp.$eval('[data-lock-now="#cat-lock-idle"]', (b) => (b as HTMLElement).click());
  await pause(500);
  const locked = () =>
    lp.evaluate(() => ({
      modal: document.getElementById("cat-lock-idle")!.matches(":modal"),
      state: document.querySelector("#cat-lock-idle [data-unlock]")!.getAttribute("data-unlock"),
      focus: document.activeElement?.id ?? "",
    }));
  let l = await locked();
  ok(l.modal && l.focus === "cat-lockidle-form-password", `lock screen: Lock now did not lock (${JSON.stringify(l)})`);
  const locks = async () => Number(await (await fetch(`${base}/fragments/lock`)).text());
  let told = await locks();
  for (let i = 0; i < 50 && told === before; i++) {
    await pause(100);
    told = await locks();
  }
  ok(told === before + 1, `lock screen: the server was not told about the lock (${before} → ${told})`);
  const n = await swaps(lp);
  await lp.type("#cat-lockidle-form-password", "wrong");
  await lp.keyboard.press("Enter");
  await waitForSwaps(lp, n + 1, "lock screen 422");
  await pause(900);
  l = await locked();
  ok(
    l.modal && l.state === "error" && l.focus === "cat-lockidle-form-password",
    `lock screen: a 422 did not keep it locked (${JSON.stringify(l)})`,
  );
  await lp.type("#cat-lockidle-form-password", "letmein");
  await lp.keyboard.press("Enter");
  await waitForSwaps(lp, n + 2, "lock screen 200");
  await pause(2200);
  l = await locked();
  const draft = await lp.$eval("#cat-lock-draft", (i) => (i as HTMLInputElement).value);
  ok(
    !l.modal && draft === "unsent words" && await stillSamePage(lp),
    `lock screen: a 200 did not unlock in place with the page's input intact (${JSON.stringify({ ...l, draft })})`,
  );
  await lp.close();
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
  // #162: the core's per-request bodyEnd and a route's own head/bodyEnd (rAPId ≥ 0.20).
  const errs = await (await fetch(`${base}/errors`)).text();
  const head = errs.slice(0, errs.indexOf("</head>"));
  ok(head.includes('<template data-route-head="errors"></template>'), "core: a route's head reaches <head>");
  ok(
    errs.indexOf('data-core-end="/errors"') > 0 &&
      errs.indexOf('data-route-end="/errors"') > errs.indexOf('data-core-end="/errors"') &&
      errs.indexOf('data-route-end="/errors"') < errs.indexOf("</body>"),
    "core: the core's bodyEnd, then the route's, end the body",
  );
  ok(
    !plain.includes("data-core-end") && !plain.includes("data-route-end"),
    "core: per-request slots stay off other pages",
  );
  const swapped = await (await fetch(`${base}/errors`, { headers: { "rapid-swap": "1" } })).text();
  ok(
    !swapped.includes("data-route-head") && !swapped.includes("data-route-end"),
    "core: a swap carries no route slots",
  );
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
      compact: !!broken.querySelector(".empty.empty--inline.empty--danger") && !h1,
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

/* ------------------------- realtime and loading, on the real runtime */
{
  type Probe = {
    __barShown: number;
    __swapTargets: (string | null)[];
    __live: boolean[];
    __flying?: { busy: string | null; spinner: boolean };
    rapid?: { live?: { connect: (channel: string) => void; disconnect: () => void } };
  };
  /** Like open(), with probes in place before any script runs; `allow` lets one expected console error through. */
  const openProbed = async (path: string, allow?: RegExp): Promise<Page> => {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 900 });
    page.on("pageerror", (e) => fail(`${path}: pageerror ${e}`));
    page.on("console", (m) => {
      if (m.type() !== "error" || isNetworkNoise(m) || allow?.test(m.text())) return;
      fail(`${path}: console.error ${m.text()}`);
    });
    await page.evaluateOnNewDocument(() => {
      const g = globalThis as unknown as Probe & { __alive: number };
      g.__alive = 1;
      g.__barShown = 0;
      g.__swapTargets = [];
      g.__live = [];
      document.addEventListener("rapid:live", (e) => g.__live.push((e as CustomEvent).detail.connected));
      document.addEventListener("rapid:swapped", (e) => {
        const target = e.target as Element;
        g.__swapTargets.push(target.getAttribute("data-more-item") ?? target.id ?? null);
      });
      // A LoadMore as its request starts: the runtime has marked it busy.
      document.addEventListener("rapid:request", (e) => {
        const more = e.target as Element;
        const spinner = more.matches("[data-load-more]") ? more.querySelector(".load-more__spinner") : null;
        if (!spinner || g.__flying) return;
        g.__flying = { busy: more.getAttribute("aria-busy"), spinner: getComputedStyle(spinner).display !== "none" };
      });
      // Every time the core's loading bar is shown.
      document.addEventListener("loading-bar:start", (e) => {
        if ((e.target as Element).id === "loading-bar") g.__barShown++;
      });
    });
    const res = await page.goto(`${base}${path}`, { waitUntil: "networkidle0" });
    ok(res?.ok(), `${path}: status ${res?.status()}`);
    return page;
  };
  const probe = (page: Page) =>
    page.evaluate(() => {
      const g = globalThis as unknown as Probe;
      return { barShown: g.__barShown, swapTargets: g.__swapTargets, live: g.__live };
    });
  const settled = async (page: Page) => {
    await page.evaluate(async () => {
      const t = (document as unknown as { activeViewTransition?: { finished: Promise<void> } }).activeViewTransition;
      if (t) await t.finished.catch(() => {});
    });
    await pause(150);
  };
  const items = (page: Page, list: string) =>
    page.$$eval(`#cat-more-${list}-list [data-more-item]`, (els) => els.length);
  const untilItems = async (page: Page, list: string, n: number, label: string) => {
    await page.waitForFunction(
      (list, n) => document.querySelectorAll(`#cat-more-${list}-list [data-more-item]`).length >= n,
      { timeout: 5000 },
      list,
      n,
    ).catch(() => fail(`${label}: expected ${n} items`));
    await settled(page);
  };
  const said = (page: Page) => page.evaluate(() => document.querySelector("[data-ui-announcer]")?.textContent ?? null);
  /** A click that reports a missing control instead of throwing: the checks after it say what did not happen. */
  const press = async (page: Page, selector: string) => {
    const el = await page.$(selector);
    if (!el) {
      fail(`realtime: nothing to click at ${selector}`);
      return;
    }
    await click(page, el).catch((e) => {
      fail(`realtime: could not click ${selector} (${e.message})`);
    });
  };

  /* LoadMore: the link swaps itself (outer) for a reply of several elements. */
  {
    const page = await openProbed("/components/navigation", /status of 500/);
    const shell = await page.evaluate(() => ({
      bar: !!document.querySelector("#loading-bar[role=progressbar][hidden]"),
      scripts: [...document.querySelectorAll("script[src]")].map((s) => s.getAttribute("src") ?? ""),
      live: typeof (globalThis as unknown as Probe).rapid?.live?.connect,
    }));
    ok(shell.bar, "core: loadingBar: true did not render a hidden LoadingBar");
    ok(
      shell.scripts.includes("/__rapid/live.js") && shell.live === "function",
      "core: live: true did not load rAPId's live bridge",
    );

    // From the keyboard, so the question of where focus goes is a real one.
    await page.$eval("#cat-more-click [data-load-more-link]", (el) => {
      el.scrollIntoView({ block: "center", behavior: "instant" });
      (el as HTMLElement).focus({ preventScroll: true });
    });
    await page.keyboard.press("Enter");
    // Read in the page as the request started (see openProbed).
    const flying = await page.evaluate(() => (globalThis as unknown as Probe).__flying);
    ok(
      flying?.busy === "true" && flying.spinner,
      `load-more: no aria-busy / spinner while the route answers (${JSON.stringify(flying)})`,
    );
    await untilItems(page, "click", 6, "load-more click");
    const first = await page.evaluate(() => {
      const box = document.getElementById("cat-more-click-list")!;
      const more = document.getElementById("cat-more-click");
      return {
        order: [...box.children].map((el) => el.getAttribute("data-more-item") ?? el.id).join(),
        href: more?.querySelector("a")?.getAttribute("href") ?? null,
        focus: document.activeElement?.getAttribute("data-more-item") ?? document.activeElement?.tagName,
        path: location.pathname,
      };
    });
    ok(await stillSamePage(page), "load-more: the click navigated instead of swapping");
    ok(
      first.order === "click-1,click-2,click-3,click-4,click-5,click-6,cat-more-click" &&
        first.href === "/fragments/more?list=click&page=3" && first.path === "/components/navigation",
      `load-more: an outer swap did not put the items, then the next LoadMore, in its place (${JSON.stringify(first)})`,
    );
    ok(first.focus === "click-4", `load-more: focus fell to ${first.focus}, expected the first new item`);
    ok((await said(page)) === "3 more loaded", `load-more: the load was not announced (${await said(page)})`);
    const afterFirst = await probe(page);
    // The runtime's own contract: rapid:swapped fires on the FIRST new element.
    ok(
      afterFirst.swapTargets.includes("click-4"),
      `load-more: rapid:swapped did not fire on the first new item (${afterFirst.swapTargets})`,
    );
    // The route takes 350 ms: longer than the bar's 120 ms delay.
    ok(afterFirst.barShown === 1, `loading-bar: shown ${afterFirst.barShown} times during a 350 ms swap, expected 1`);
    await pause(900);
    ok(
      await page.$eval("#loading-bar", (el) => (el as HTMLElement).hidden),
      "loading-bar: still showing after the swap landed",
    );

    // To the end of the list: the last reply carries no LoadMore.
    await press(page, "#cat-more-click [data-load-more-link]");
    await untilItems(page, "click", 9, "load-more page 3");
    await press(page, "#cat-more-click [data-load-more-link]");
    await untilItems(page, "click", 12, "load-more page 4");
    ok(
      !(await page.$("#cat-more-click")) && (await items(page, "click")) === 12,
      "load-more: the last page did not end the list",
    );

    // A table body: rows in, a row out.
    await press(page, "#cat-more-rows [data-load-more-link]");
    await untilItems(page, "rows", 6, "load-more rows");
    const rows = await page.$$eval(
      "#cat-more-rows-list tbody > tr",
      (els) => els.map((el) => el.children.length).join(),
    );
    ok(rows === "2,2,2,2,2,2,1", `load-more: as tr broke the table body (${rows})`);

    // auto: two loads as the box scrolls to it, then it waits for a click.
    await page.$eval(".cat-more-scroll", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await pause(500);
    ok((await items(page, "auto")) === 4, "load-more auto: loaded before it was near the viewport");
    const toEnd = () =>
      page.$eval(".cat-more-scroll", (el) => el.scrollTo({ top: el.scrollHeight, behavior: "instant" }));
    await toEnd();
    await untilItems(page, "auto", 8, "load-more auto, first");
    await toEnd();
    await untilItems(page, "auto", 12, "load-more auto, second");
    await toEnd();
    await pause(1200);
    ok(
      (await items(page, "auto")) === 12 && !!(await page.$("#cat-more-auto")),
      `load-more auto: autoLimit 2 did not stop it (${await items(page, "auto")} items)`,
    );
    await press(page, "#cat-more-auto [data-load-more-link]");
    await untilItems(page, "auto", 16, "load-more auto, clicked");
    await toEnd();
    await untilItems(page, "auto", 20, "load-more auto, resumed");
    ok(!(await page.$("#cat-more-auto")), "load-more auto: a click did not start automatic loading again");

    // A route that fails: the error line, the link still there.
    await press(page, "#cat-more-broken [data-load-more-link]");
    await page.waitForFunction(
      () => document.querySelector<HTMLElement>("#cat-more-broken [data-load-more-error]")?.hidden === false,
      { timeout: 5000 },
    ).catch(() => fail("load-more: a failed load shows no error line"));
    ok(
      (await page.$eval("#cat-more-broken", (el) => el.getAttribute("aria-busy"))) === null &&
        !!(await page.$("#cat-more-broken [data-load-more-link]")),
      "load-more: a failed load leaves it busy or without its link",
    );
    await page.screenshot({ path: `${outDir}/load-more.png` });
    await page.close();
  }

  /* LoadMore without script: the same URL is a page; a swap gets the fragment. */
  {
    const full = await (await fetch(`${base}/fragments/more?list=click&page=2`)).text();
    ok(
      /<html/.test(full) && full.includes('id="cat-more-click-list"') && full.includes('data-more-item="click-4"') &&
        full.includes('href="/fragments/more?list=click&amp;page=3"'),
      "load-more: a plain visit to the next page's URL is not a page with that page's items",
    );
    const fragment = await (await fetch(`${base}/fragments/more?list=click&page=2`, {
      headers: { "rapid-swap": "1" },
    })).text();
    ok(
      !/<html/.test(fragment) && fragment.trim().startsWith('<div class="cat-more__item"') &&
        fragment.includes("data-load-more"),
      `load-more: a swap does not get the items followed by the next LoadMore (${fragment.slice(0, 80)})`,
    );
    const last = await (await fetch(`${base}/fragments/more?list=click&page=4`, {
      headers: { "rapid-swap": "1" },
    })).text();
    ok(
      last.includes('data-more-item="click-12"') && !last.includes("data-load-more"),
      "load-more: the last page's fragment still carries a LoadMore",
    );
  }

  /* LoadingBar: a quick swap shows nothing, a slow one shows the bar until it lands. */
  {
    const page = await openProbed("/components/feedback");
    // (Timed in the page: on a busy machine even this route can take longer
    // than the bar's delay, and then showing it is right.)
    const quick = await page.evaluate(() =>
      new Promise<number>((resolve) => {
        const began = performance.now();
        document.addEventListener("rapid:swapped", () => resolve(performance.now() - began), { once: true });
        document.querySelector<HTMLElement>("[data-action='/fragments/toast']")!.click();
      })
    );
    await settled(page);
    ok(
      quick >= 100 || (await probe(page)).barShown === 0,
      `loading-bar: flashed for a swap that took ${Math.round(quick)} ms, under its 120 ms delay`,
    );

    await press(page, "#cat-lb-slow");
    await pause(450);
    const mid = await page.evaluate(() => {
      const bar = document.getElementById("loading-bar") as HTMLElement;
      const box = bar.getBoundingClientRect();
      return {
        hidden: bar.hidden,
        top: box.top,
        width: box.width,
        progress: Number(bar.style.getPropertyValue("--loading-bar-progress") || "0"),
        second: (document.getElementById("cat-lb") as HTMLElement).hidden,
      };
    });
    ok(
      !mid.hidden && mid.top === 0 && mid.width === 1280 && mid.progress > 0 && mid.progress < 0.9 && !mid.second,
      `loading-bar: not showing across the top during a 900 ms swap (${JSON.stringify(mid)})`,
    );
    await page.waitForSelector("#cat-lb-out .cat-lb-done", { timeout: 5000 }).catch(() =>
      fail("loading-bar: the slow fragment never landed")
    );
    await pause(1000);
    ok(
      await page.$eval("#loading-bar", (el) => (el as HTMLElement).hidden),
      "loading-bar: still showing after the slow swap landed",
    );

    const statusOf = () =>
      page.$eval("#cat-live-bar", (el) => ({
        state: el.getAttribute("data-state"),
        text: el.textContent,
        shown: !el.querySelector<HTMLElement>("[data-live-status-body]")!.hidden,
      }));
    // The catalogue's own event buttons work here too: the app serves the demo harness.
    await press(page, "#cat-live-bar-drop");
    await pause(200);
    ok((await statusOf()).state === "lost", "app: the catalogue's data-demo-event buttons do nothing here");
    await press(page, "#cat-live-bar-back");
    await pause(1900);
    ok(!(await statusOf()).shown, "live-status: did not leave after the catalogue's Reconnect button");

    /* LiveStatus, from the live bridge's own events: connect, disconnect, connect. */
    const live = () => (probe(page)).then((p) => p.live);
    await page.evaluate(() => (globalThis as unknown as Probe).rapid!.live!.connect("cat-feed-auto"));
    await page.waitForFunction(() => (globalThis as unknown as Probe).__live.includes(true), { timeout: 5000 })
      .catch(() => fail("live: the bridge never connected (rapid:live { connected: true })"));
    ok(!(await statusOf()).shown, "live-status: shows on a first connection (nothing was lost)");
    await page.evaluate(() => (globalThis as unknown as Probe).rapid!.live!.disconnect());
    await pause(200);
    const lost = await statusOf();
    ok(
      lost.shown && lost.state === "lost" && lost.text === "Connection lost. Reconnecting…",
      `live-status: rapid:live { connected: false } from the bridge shows nothing (${
        JSON.stringify(lost)
      }, ${await live()})`,
    );
    await page.evaluate(() => (globalThis as unknown as Probe).rapid!.live!.connect("cat-feed-auto"));
    await page.waitForFunction(
      () => document.querySelector("#cat-live-bar")?.getAttribute("data-state") === "restored",
      {
        timeout: 5000,
      },
    ).catch(() => fail('live-status: no "Back online" when the bridge reconnected'));
    await pause(1900);
    ok(!(await statusOf()).shown, "live-status: did not leave after the connection came back");
    await page.$eval("#cat-live-bar", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await page.screenshot({ path: `${outDir}/feedback-live.png` });
    await page.close();
  }

  /* LiveFeed and Presence: the server publishes, the page follows — over the real socket. */
  {
    const page = await openProbed("/components/data");
    await page.waitForFunction(() => (globalThis as unknown as Probe).__live.includes(true), { timeout: 5000 })
      .catch(() =>
        fail("live: /components/data never connected, so LiveFeed / Presence did not ask for their channels")
      );
    await pause(200);
    const titles = (id: string) =>
      page.$$eval(
        `#${id}-list > *`,
        (els) => els.map((el) => el.querySelector(".live-feed__title")?.textContent ?? ""),
      );
    const until = (fn: string, label: string) => page.waitForFunction(fn, { timeout: 5000 }).catch(() => fail(label));

    // template: the push's data fills a clone, as text.
    await app.publish("cat-feed-auto", {
      title: "Published by <b>the server</b>",
      text: "over the websocket",
      time: "now",
      href: "/components/data",
    });
    await until(
      `document.querySelectorAll("#cat-feed-auto-list > *").length === 4`,
      "live-feed: a server publish never became an item",
    );
    const pushed = await page.$eval("#cat-feed-auto-list", (list) => ({
      title: list.firstElementChild?.querySelector(".live-feed__title")?.textContent ?? null,
      markup: list.firstElementChild?.querySelectorAll("b").length ?? -1,
      href: list.firstElementChild?.querySelector("a")?.getAttribute("href") ?? null,
    }));
    ok(
      pushed.title === "Published by <b>the server</b>" && pushed.markup === 0 &&
        pushed.href?.endsWith("/components/data"),
      `live-feed: the pushed item is not the push's data as text (${JSON.stringify(pushed)})`,
    );

    // action: the runtime fetches each item; three at once all land, in order.
    for (const n of ["7", "8", "9"]) await app.publish("cat-feed-action", { n });
    await until(
      `document.querySelectorAll("#cat-feed-action-list > *").length === 4`,
      "live-feed: pushes that arrive together were not all fetched",
    );
    await settled(page);
    const fetched = (await titles("cat-feed-action")).join("|");
    ok(
      fetched === "Build 9 passed|Build 8 passed|Build 7 passed|Build #1 finished",
      `live-feed: fetched items are lost or out of order (${fetched})`,
    );
    ok(
      (await probe(page)).barShown === 0,
      "loading-bar: showed for a LiveFeed's background fetch ([data-loading-bar-ignore])",
    );

    // presence: join, leave, the whole list.
    const here = () =>
      page.$eval("#cat-presence-main", (el) => ({
        ids: [...el.querySelectorAll("[data-presence-user]:not([data-presence-leaving])")].map((n) =>
          n.getAttribute("data-presence-user")
        ).join(),
        summary: el.querySelector("[data-presence-count]")!.textContent,
      }));
    await app.publish("cat-presence-main", { join: { id: "srv", name: "Server Sent" } });
    await until(
      `!!document.querySelector('#cat-presence-main [data-presence-user="srv"]')`,
      "presence: a published join never arrived",
    );
    ok((await here()).summary === "5 people here", `presence: summary after a join is "${(await here()).summary}"`);
    await app.publish("cat-presence-main", { leave: "ada" });
    await until(
      `!document.querySelector('#cat-presence-main [data-presence-user="ada"]:not([data-presence-leaving])')`,
      "presence: a published leave never arrived",
    );
    await app.publish("cat-presence-main", { presence: [{ id: "kat", name: "Katherine Johnson" }] });
    await until(
      `document.querySelector("#cat-presence-main [data-presence-count]").textContent === "1 person here"`,
      "presence: a published list never arrived",
    );
    await pause(300);
    ok((await here()).ids === "kat", `presence: after a whole list the stack holds ${(await here()).ids}`);
    await page.$eval("#cat-presence-main", (el) => el.scrollIntoView({ block: "end", behavior: "instant" }));
    await page.screenshot({ path: `${outDir}/data-live.png` });
    await page.close();
  }

  /* DataTable: a cell saved by its route, rows the server publishes. */
  {
    const page = await openProbed("/components/data");
    await page.waitForFunction(() => (globalThis as unknown as Probe).__live.includes(true), { timeout: 5000 })
      .catch(() => fail("data grid: /components/data never connected, so the live table did not ask for its channel"));
    const until = (fn: string, label: string) => page.waitForFunction(fn, { timeout: 5000 }).catch(() => fail(label));

    // Edit by keyboard: F2, type, Enter — the route saves and answers with the cell.
    const root = "#cat-grid-edit-edit-name-spring";
    await page.$eval(`${root} [data-inline-edit-open]`, (el) => {
      el.scrollIntoView({ block: "center", behavior: "instant" });
      (el as HTMLElement).focus();
    });
    await page.keyboard.press("F2");
    await pause(150);
    await page.$eval(`${root}-input`, (el) => ((el as HTMLInputElement).value = ""));
    await page.keyboard.type("Spring sale");
    await page.keyboard.press("Enter");
    await until(
      `document.querySelector("${root} .inline-edit__value")?.textContent.trim() === "Spring sale" && !document.querySelector("${root}").hasAttribute("data-editing")`,
      "data grid: a cell saved by keyboard never came back from its route",
    );
    await settled(page);
    ok(await stillSamePage(page), "data grid: saving a cell navigated instead of swapping it");
    ok(
      await page.evaluate((sel) => document.activeElement?.closest(sel) !== null, root),
      "data grid: focus left the cell after its save",
    );
    // The server refuses an empty name: the cell comes back open with the message.
    const refused = await page.evaluate(async () => {
      const res = await fetch("/fragments/grid-cell?id=spring", {
        method: "POST",
        headers: {
          "content-type": "application/x-www-form-urlencoded",
          "rapid-swap": "1",
          "x-csrf-token": document.cookie.match(/(?:^|; )csrf=([^;]*)/)?.[1] ?? "",
        },
        body: "name=",
      });
      return await res.text();
    });
    ok(
      refused.includes("data-editing") && refused.includes("A link needs a name.") &&
        refused.includes('id="cat-grid-edit-edit-name-spring"') && !refused.includes("<html"),
      "data grid: an empty name did not come back as the cell's editor with its message",
    );

    // A publish of a new key lands on top and glows; a known key replaces its row.
    await app.publish("cat-grid-live", { key: "n9" });
    await until(
      `document.querySelector("#cat-grid-live tr[data-row-key]")?.dataset.rowKey === "n9"`,
      "data grid: a published row never landed on top of the live table",
    );
    const landed = await page.$eval(
      '#cat-grid-live tr[data-row-key="n9"]',
      (row) => getComputedStyle((row as HTMLTableRowElement).cells[0]).backgroundColor,
    );
    ok(landed !== "rgba(0, 0, 0, 0)", `data grid: the published row does not glow (${landed})`);
    await app.publish("cat-grid-live", { key: "docs" });
    await until(
      `document.querySelector('#cat-grid-live tr[data-row-key="docs"] .data-table__chart-value')?.textContent.trim() === "6,225"`,
      "data grid: a published known key did not replace its row",
    );
    ok(
      (await page.$$eval("#cat-grid-live tr[data-row-key]", (rows) => rows.length)) === 5,
      "data grid: a published known key added a row instead of replacing it",
    );
    await page.close();
    // The save is server state: a fresh page shows it.
    const again = await open("/components/data");
    ok(
      (await again.$eval(`${root} .inline-edit__value`, (el) => el.textContent?.trim())) === "Spring sale",
      "data grid: a saved cell is not what the page renders next time",
    );
    await again.close();
  }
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
      "/components/navigation",
      "/fragments/more?list=rows&page=2",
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

/* ------------------------------- Combobox create form, saved by a route */
{
  const page = await open("/components/forms", 1280, [422]);
  const save = (name: string, kind: string) =>
    page.evaluate(
      async (name, kind) => {
        const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));
        const root = document.querySelector<HTMLElement>("#cat-cb-create")!.closest<HTMLElement>("[data-combobox]")!;
        const panel = document.querySelector<HTMLElement>("#cat-cb-create-create")!;
        root.scrollIntoView({ block: "center", behavior: "instant" });
        if (panel.hidden) root.querySelector<HTMLElement>("[data-combobox-create-open]")!.click();
        await sleep(300);
        const field = panel.querySelector<HTMLInputElement>("[data-combobox-create-text]")!;
        field.value = name;
        const native = panel.querySelector<HTMLSelectElement>("select")!;
        native.value = kind;
        native.dispatchEvent(new Event("select:refresh", { bubbles: true }));
        panel.querySelector<HTMLElement>("[data-combobox-create-save]")!.click();
        await sleep(1200);
        return {
          open: !panel.hidden,
          text: panel.textContent?.replace(/\s+/g, " ") ?? "",
          kept: panel.querySelector<HTMLInputElement>("[data-combobox-create-text]")?.value,
          tokens: [...root.querySelectorAll<HTMLInputElement>(".combobox__token input[type=hidden]")].map((h) =>
            `${h.name}=${h.value}`
          ),
          lead: [...root.querySelectorAll(".combobox__token-lead")].map((l) => l.textContent?.trim()),
        };
      },
      name,
      kind,
    );
  const taken = await save("Maya Chen", "person");
  ok(
    taken.open && taken.text.includes("exists already") && taken.kept === "Maya Chen",
    `combobox create: a 422 keeps the form open with the route's message and the typed name (${JSON.stringify(taken)})`,
  );
  const made = await save("Newsroom", "company");
  ok(
    !made.open && made.tokens.includes("tags=company:newsroom") && made.lead.includes("Company"),
    `combobox create: the route's ComboboxCreated becomes a token with its lead chip (${JSON.stringify(made)})`,
  );
  await page.close();
}

/* ---------------------------------- CSRF: every post carries rAPId's token */
{
  /** What a visitor's browser holds: the csrf cookie, and a page's text. */
  const visit = async (path: string) => {
    const res = await fetch(`${base}${path}`);
    const cookie = res.headers.getSetCookie().find((c) => c.startsWith("csrf="))?.split(";")[0] ?? "";
    return { cookie, text: await res.text() };
  };
  const post = (path: string, headers: Record<string, string>, fields: Record<string, string>) =>
    fetch(`${base}${path}`, {
      method: "POST",
      redirect: "manual",
      headers: { "content-type": "application/x-www-form-urlencoded", accept: "text/html", ...headers },
      body: new URLSearchParams(fields),
    });
  const field = (text: string) => text.match(/name="_csrf" value="([^"]+)"/)?.[1] ?? "";
  const ada = await visit("/forms");
  const eve = await visit("/forms");
  const bare = ada.cookie.slice("csrf=".length);
  const swap = { "rapid-swap": "1" };
  const good = { name: "Ada Lovelace", email: "ada@example.com" };
  ok(ada.cookie && field(ada.text), "csrf: the forms page set no csrf cookie or its form holds no token");
  ok(field(ada.text) !== bare, "csrf: the form holds the bare cookie value instead of view.csrfToken's masked one");

  const refusals: [string, Record<string, string>, Record<string, string>][] = [
    ["a form post with no cookie and no token", {}, good],
    ["a form post with the cookie and no token", { cookie: ada.cookie }, good],
    ["a form post with another visitor's token", { cookie: ada.cookie }, { ...good, _csrf: field(eve.text) }],
    ["a swap with the cookie and no header", { ...swap, cookie: ada.cookie }, good],
  ];
  for (const [what, headers, fields] of refusals) {
    const res = await post("/forms/signup", headers, fields);
    const text = await res.text();
    ok(
      res.status === 403 && !text.includes("Welcome, Ada"),
      `csrf: ${what} was not refused with a 403 (${res.status})`,
    );
  }
  const plain = await post("/forms/signup", { cookie: ada.cookie }, { ...good, _csrf: field(ada.text) });
  ok(
    plain.status >= 300 && plain.status < 400 && plain.headers.get("location")?.startsWith("/forms?welcome=Ada"),
    `csrf: a no-script post with the form's token should redirect (${plain.status})`,
  );
  const swapped = await post("/forms/signup", { ...swap, cookie: ada.cookie, "x-csrf-token": bare }, good);
  ok(
    swapped.status === 200 && (await swapped.text()).includes("Welcome, Ada Lovelace"),
    `csrf: a swap with the token in its header should pass (${swapped.status})`,
  );

  // In the page: a refused save replaces nothing and keeps what was typed.
  const page = await open("/forms", 1280, [403]);
  await page.evaluate(() => {
    document.cookie = "csrf=; path=/; max-age=0";
    document.addEventListener("rapid:error", (e) => {
      document.documentElement.dataset.refused = String((e as CustomEvent).detail.status);
    });
  });
  await page.type("#name", "Ada Lovelace");
  await page.type("#email", "ada@example.com");
  await click(page, '#signup button[type="submit"]');
  await page.waitForFunction(() => document.documentElement.dataset.refused !== undefined, { timeout: 5000 })
    .catch(() => fail("csrf: a refused swap fired no rapid:error"));
  const kept = await page.evaluate(() => ({
    status: document.documentElement.dataset.refused,
    name: document.querySelector<HTMLInputElement>("#signup #name")?.value,
    busy: document.querySelectorAll("[data-busy]").length,
  }));
  ok(
    kept.status === "403" && kept.name === "Ada Lovelace" && kept.busy === 0 && await stillSamePage(page),
    `csrf: a refused swap should leave the form as it was (${JSON.stringify(kept)})`,
  );
  // The refusal issued a fresh cookie, so the same press now goes through.
  if (await page.$('#signup button[type="submit"]')) {
    await click(page, '#signup button[type="submit"]');
    await waitForSwaps(page, 1, "csrf: the retry after a refusal");
  }
  ok(await page.$("#signup .alert--success"), "csrf: the retry after a refusal did not save");
  await page.close();

  // Every form the app renders that posts to a route of its own is accepted
  // as a browser without a script would post it. Last, for it changes the data.
  const paths = [
    "/forms",
    "/auth/unlock",
    ...["forms", "data", "cards", "navigation", "actions", "feedback"].map((g) => `/components/${g}`),
  ];
  let posted = 0;
  for (const path of paths) {
    const { cookie, text } = await visit(path);
    const seen = new Set<string>();
    for (const m of text.matchAll(/<form\b([^>]*\smethod="post"[^>]*)>([\s\S]*?)<\/form>/g)) {
      const action = m[1]!.match(/\saction="(\/[^"]*)"/)?.[1]?.replaceAll("&amp;", "&");
      const route = action?.split("?")[0];
      // `/missing` is the demo's request that fails on purpose.
      if (!action || !route || route.endsWith("/missing") || seen.has(route)) continue;
      seen.add(route);
      posted++;
      const hidden = [...m[2]!.matchAll(/<input type="hidden" name="([^"]+)" value="([^"]*)"/g)];
      const res = await post(action, { cookie }, Object.fromEntries(hidden.map((h) => [h[1]!, h[2]!])));
      await res.body?.cancel();
      ok(
        res.status < 500 && res.status !== 403 && res.status !== 404,
        `csrf: ${path}: the form posting to ${action} got ${res.status}`,
      );
    }
  }
  ok(posted >= 12, `csrf: only ${posted} posting routes were found on the app's pages`);
}

/* ------------------- a row that grows into the page it opens, and back */
{
  type Seen = { on: boolean; parts: string[]; from: number[]; to: number[] };
  const watch = () => {
    // A page kept for Back keeps this global: forget it, so that nobody reads the last visit's answer.
    addEventListener("pagehide", () => (globalThis as unknown as { __grow?: unknown }).__grow = undefined);
    addEventListener("pagereveal", async (event) => {
      const g = globalThis as unknown as { __grow: Seen | false };
      const transition = (event as Event & { viewTransition: ViewTransition | null }).viewTransition;
      g.__grow = false;
      if (!transition) return;
      await transition.ready.catch(() => {});
      const all = document.getAnimations();
      const part = (a: Animation) => (a.effect as KeyframeEffect).pseudoElement ?? "";
      const box = all.find((a) => part(a) === "::view-transition-group(ui-grow-record)");
      const size = () => {
        const s = getComputedStyle(document.documentElement, "::view-transition-group(ui-grow-record)");
        return [parseFloat(s.width), parseFloat(s.height)];
      };
      const seen: Seen = { on: true, parts: [...new Set(all.map(part))], from: [], to: [] };
      if (box) {
        box.currentTime = 0;
        seen.from = size();
        box.currentTime = Number(box.effect!.getComputedTiming().endTime) - 0.01;
        seen.to = size();
      }
      g.__grow = seen;
    });
  };
  const grown = async (page: Page, go: () => Promise<unknown>): Promise<Seen | false> => {
    await Promise.all([page.waitForNavigation(), go()]);
    await page.waitForFunction(() => (globalThis as unknown as { __grow?: unknown }).__grow !== undefined);
    return await page.evaluate(() => (globalThis as unknown as { __grow: Seen | false }).__grow);
  };
  const heightOf = (page: Page, sel: string) => page.$eval(sel, (el) => el.getBoundingClientRect().height);
  const near = (a: number, b: number) => Math.abs(a - b) < 2;
  const names = ["record", "title", "status"].map((n) => `::view-transition-group(ui-grow-${n})`);
  const row = 'tr[data-row-key="INV-2046"]';
  for (const width of [1280, 375]) {
    const page = await browser.newPage();
    await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "no-preference" }]);
    await page.setViewport({ width, height: 900 });
    page.on("pageerror", (e) => fail(`/records: pageerror ${e}`));
    await page.evaluateOnNewDocument(watch);
    await page.goto(`${base}/records`, { waitUntil: "networkidle0" });
    const small = await heightOf(page, row);
    const into = await grown(page, () => page.click(`${row} [data-row-link]`));
    await pause(500);
    const large = await heightOf(page, "#record");
    ok(
      page.url().endsWith("/records/open?id=INV-2046") && into && names.every((n) => into.parts.includes(n)) &&
        near(into.from[1], small) && near(into.to[1], large),
      `grow at ${width}: the row (${small}) did not become the card (${large}) (${JSON.stringify(into)})`,
    );
    const back = await grown(page, () => page.goBack());
    ok(
      page.url().endsWith("/records") && back && names.every((n) => back.parts.includes(n)) &&
        near(back.from[1], large) && near(back.to[1], small),
      `grow at ${width}: Back did not put the card into its row (${JSON.stringify(back)})`,
    );
    // A record's page with such a list of its own: its row grows, not its card too.
    await pause(500);
    await grown(page, () => page.click(`${row} [data-row-link]`));
    await pause(500);
    await page.evaluate(() => {
      const list = document.createElement("div");
      list.setAttribute("data-row-grow", "");
      list.innerHTML = '<table class="data-table__table"><tbody><tr class="data-table__row data-table__row--link">' +
        '<td><a data-row-link href="/records/open?id=INV-2045">INV-2045</a></td></tr></tbody></table>';
      document.getElementById("record")!.append(list);
    });
    const related = await grown(page, () => page.click("#record [data-row-link]"));
    ok(
      related && related.parts.includes(names[0]) && near(related.to[1], await heightOf(page, "#record")),
      `grow at ${width}: a related record's row did not grow into its page (${JSON.stringify(related)})`,
    );
    await pause(500);
    await page.goto(`${base}/records`, { waitUntil: "networkidle0" });
    // Any other way out of the list grows no row.
    await pause(500);
    const other = await grown(page, () => page.evaluate((to) => location.assign(to), "/records/open?id=INV-0"));
    ok(!other || !(near(other.from[1] ?? 0, small)), `grow at ${width}: a page no row links to grew out of one`);
    await page.close();
  }

  // Reduced motion: no part of the page moves.
  const still = await browser.newPage();
  await still.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await still.evaluateOnNewDocument(watch);
  await still.goto(`${base}/records`, { waitUntil: "networkidle0" });
  const calm = await grown(still, () => still.click(`${row} [data-row-link]`));
  ok(!calm || !calm.parts.some((p) => p.includes("ui-grow")), `grow: the row moved under reduced motion`);
  await still.close();

  // A browser without it: the line is not understood, the link opens the page.
  const plain = await browser.newPage();
  const wrong: string[] = [];
  plain.on("pageerror", (e) => wrong.push(String(e)));
  await plain.setRequestInterception(true);
  plain.on(
    "request",
    (r) => r.url().endsWith("/grow.css") ? r.respond({ status: 200, contentType: "text/css", body: "" }) : r.continue(),
  );
  await plain.evaluateOnNewDocument(watch);
  await plain.goto(`${base}/records`, { waitUntil: "networkidle0" });
  const none = await grown(plain, () => plain.click(`${row} [data-row-link]`));
  ok(
    none === false && await plain.$eval("h1", (el) => el.textContent) === "INV-2046" && !wrong.length,
    `grow: without page transitions the link did not just open its page (${JSON.stringify(none)}, ${wrong})`,
  );
  await plain.close();
}

/* ---------------- the guide's Notices example: a notice across a redirect */
{
  const { Application } = await import("@tundralibs/rapid");
  const { html, template } = await import("@tundralibs/rapid/ui");
  const { noticeLayout } = await import("../docs/notices.ts");
  const members = template<Record<never, never>>(() => html`<h1>Members</h1>`, "Members");
  const small = await Application.initialize({
    name: "ui-notices",
    server: { port: 0, hostname: "127.0.0.1" },
    secret: `${crypto.randomUUID()}${crypto.randomUUID()}`,
    ui: { layout: noticeLayout, prefer: "html" },
    logger: { handlers: [] },
  });
  small.get("/members", { template: members }, () => ({ content: {} }));
  small.post("/members/invite", { template: members }, () => ({
    content: {},
    redirect: "/members",
    notice: { text: "Invitation sent", kind: "success" },
  }));
  await small.start();
  const at = `http://127.0.0.1:${small.port}`;
  const sent = await fetch(`${at}/members/invite`, {
    method: "POST",
    redirect: "manual",
    headers: { accept: "text/html" },
  });
  await sent.body?.cancel();
  const flash = sent.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  const next = await (await fetch(`${at}/members`, { headers: { accept: "text/html", cookie: flash } })).text();
  const later = await (await fetch(`${at}/members`, { headers: { accept: "text/html" } })).text();
  ok(
    sent.status >= 300 && sent.status < 400 && next.includes("alert--success") && next.includes("Invitation sent"),
    `notices: the page after a redirect did not show the notice (${sent.status}, ${
      flash ? "cookie set" : "no cookie"
    })`,
  );
  ok(!later.includes("alert"), "notices: a page without a notice drew one");
  await Promise.race([small.stop(), pause(5000)]);
}

// With `ui.live` on, the catalogue's LiveFeed / Presence cases hold a websocket
// on every page that shows them. Close the pages first, so each socket ends
// with a close frame; one that is cut off under the server can keep the
// process alive (and `stop()` waiting) until it times out — seconds to
// minutes, seen once on a loaded machine. Hence the bounded stop here and the
// explicit exit at the end.
for (const tab of await browser.pages()) await tab.close().catch(() => {});
await browser.close();
await Promise.race([app.stop(), pause(5000)]);

console.log(`\n${issues.length} issue(s) in the example app (${assets} assets). Screenshots in ${outDir}/`);
if (issues.length) {
  console.log(issues.map((i) => `  - ${i}`).join("\n"));
  exit(1);
}
// The suite is done: do not wait on a socket that has not timed out yet (see above).
exit(0);
