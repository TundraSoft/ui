/// <reference lib="dom" />
/**
 * Sweeps every demo page listed in demo/pages.json (the site, the layout
 * and error frames, the admin example app): screenshots it, captures
 * console/page errors and failed requests, and asserts the computed
 * background actually changes under data-theme=dark (not just that the
 * attribute flips — see examples/tests/test-admin.ts's own note on why
 * that distinction matters).
 *
 * On the site pages it also holds the navigation rule: the collapsible
 * sidebar and the ⌘K palette, which lists the same pages, are the only
 * navigation. No links in the header (the palette's trigger is a button),
 * no breadcrumb; the current page is marked in the sidebar with every
 * group above it open; every site page is linked from the sidebar exactly
 * once, every sidebar link is in the palette exactly once, and each leads
 * to a page that exists. Once, on the overview, it drives the chrome:
 * collapse to the rail and back (and that it persists), a rail flyout, the
 * theme and density switches, the palette, and the phone drawer.
 *
 * On a component's page it holds the order of the sections (Usage, Props,
 * Examples, Hooks), the "On this page" links, and a props table for each
 * function the committed reference documents. No site page overflows at
 * 375.
 */
import { ensureDir, pathExists, readTextFile, realPath } from "@tundralibs/compat/file";
import { exit } from "@tundralibs/compat/runtime";
import type { Page } from "puppeteer-core";
import { propsByFunction, readReference } from "../pages/site/reference.ts";
import { closeIsolated, isBlockedRequest, isNetworkNoise, isolatedPage, launch, pool } from "./browser.ts";

const outDir = ".test-output/all-pages";
await ensureDir(outDir);

const root = await realPath("demo");
const manifest = JSON.parse(await readTextFile("demo/pages.json")) as {
  site: string[];
  frames: string[];
  admin: string[];
};
const sitePages = new Set(manifest.site);
const pages = [...manifest.site, ...manifest.frames, ...manifest.admin];

type Issue = { page: string; kind: string; detail: string };
const issues: Issue[] = [];
const fail = (page: string, kind: string, detail: string) => issues.push({ page, kind, detail });
const pause = (ms = 250) => new Promise((r) => setTimeout(r, ms));

const browser = await launch();

/** Where every sidebar link points, from every site page: each target must be linked once and exist. */
const linkedFrom: Record<string, string[]> = {};

async function siteChrome(page: Page, path: string): Promise<void> {
  const nav = await page.evaluate(() => {
    const sidebar = document.getElementById("site-sidebar");
    const current = sidebar?.querySelectorAll('.menu__link[aria-current="page"]') ?? [];
    const hrefs = [...(sidebar?.querySelectorAll("a.menu__link") ?? [])].map((a) => a.getAttribute("href"));
    // Every sublist that holds the current link must be open, and its toggle say so.
    const closedAbove = current.length === 1
      ? (() => {
        const bad: string[] = [];
        let sub = current[0]!.closest(".menu__sublist");
        while (sub) {
          const toggle = document.querySelector(`[data-toggle="#${CSS.escape(sub.id)}"]`);
          if (sub.hasAttribute("hidden") || toggle?.getAttribute("aria-expanded") !== "true") bad.push(sub.id);
          sub = sub.parentElement!.closest(".menu__sublist");
        }
        return bad;
      })()
      : [];
    const header = document.querySelector(".layout__header");
    return {
      sidebar: Boolean(sidebar),
      collapsible: Boolean(sidebar?.querySelector("[data-collapse]")),
      current: current.length,
      currentHref: current[0]?.getAttribute("href") ?? null,
      closedAbove,
      hrefs,
      headerLinks: header ? [...header.querySelectorAll("a[href]")].map((a) => a.getAttribute("href")) : [],
      breadcrumbs: document.querySelectorAll(".layout__header .breadcrumb, .site-page > .page-header .breadcrumb")
        .length,
      linkIndex: document.querySelectorAll(".cat-nav").length,
      palettes: document.querySelectorAll("#site-palette[data-command]:not(.command--inline)").length,
      triggers: document.querySelectorAll('.layout__header button[data-command-open="#site-palette"]').length,
      paletteHrefs: [...document.querySelectorAll("#site-palette [role=option]:not(.command__empty)")]
        .map((a) => a.getAttribute("href")),
      depth: Math.max(
        0,
        ...[...(sidebar?.querySelectorAll(".menu__link") ?? [])].map((l) => {
          let n = 0;
          for (let s = l.closest(".menu__sublist"); s; s = s.parentElement!.closest(".menu__sublist")) n++;
          return n;
        }),
      ),
    };
  });
  if (!nav.sidebar) {
    fail(path, "nav", "no #site-sidebar");
    return;
  }
  if (!nav.collapsible) fail(path, "nav", "the sidebar has no collapse toggle");
  if (nav.current !== 1) fail(path, "nav", `${nav.current} sidebar links marked current, expected 1`);
  if (nav.closedAbove.length) {
    fail(path, "nav", `groups above the current page are closed: ${nav.closedAbove.join(", ")}`);
  }
  if (nav.headerLinks.length) {
    fail(
      path,
      "nav",
      `the header carries links (${nav.headerLinks.join(", ")}): the sidebar and the palette are the navigation`,
    );
  }
  if (nav.palettes !== 1) fail(path, "nav", `${nav.palettes} site palettes (#site-palette), expected 1`);
  if (nav.triggers !== 1) fail(path, "nav", `${nav.triggers} buttons in the header open the palette, expected 1`);
  if (nav.breadcrumbs) fail(path, "nav", "a breadcrumb in the page chrome");
  if (nav.linkIndex) fail(path, "nav", "an in-page link index (.cat-nav)");
  if (nav.depth < 2) fail(path, "nav", `the sidebar nests ${nav.depth} level(s) deep, expected sub-groups`);
  // Hrefs are relative to the page; resolve them against the demo root.
  const target = (href: string | null) => new URL(href ?? "", `file:///demo/${path}`).pathname.slice("/demo/".length);
  if (target(nav.currentHref) !== path) fail(path, "nav", `the current link points at ${nav.currentHref}`);
  const seen = new Set<string>();
  for (const href of nav.hrefs) {
    const t = target(href);
    if (seen.has(t)) fail(path, "nav", `the sidebar links ${t} twice`);
    seen.add(t);
    (linkedFrom[t] ??= []).push(path);
  }
  // The palette lists what the sidebar links to: each page once, no other.
  const listed = nav.paletteHrefs.map((href) => (href === null ? "a row without a link" : target(href)));
  const twice = listed.filter((t, i) => listed.indexOf(t) !== i);
  const lost = [...seen].filter((t) => !listed.includes(t));
  const extra = listed.filter((t) => !seen.has(t));
  if (twice.length) fail(path, "palette", `listed twice: ${twice.join(", ")}`);
  if (lost.length) fail(path, "palette", `in the sidebar but not in the palette: ${lost.join(", ")}`);
  if (extra.length) fail(path, "palette", `in the palette but not in the sidebar: ${extra.join(", ")}`);
  const unknown = listed.filter((t) => !pages.includes(t));
  if (unknown.length) fail(path, "palette", `leads to a page demo/pages.json does not list: ${unknown.join(", ")}`);
}

/** A component's page: its sections in order, the links to them, and the props the reference documents. */
async function componentSections(page: Page, path: string): Promise<void> {
  const name = path.slice("components/".length, -".html".length);
  const got = await page.evaluate(() => {
    const root = document.querySelector(".site-page")!;
    return {
      sections: [...root.querySelectorAll(":scope > section")].map((el) => el.id),
      links: [...root.querySelectorAll(".site-toc a")].map((a) => a.getAttribute("href") ?? ""),
      tocFirst: !!root.querySelector(":scope > .site-import + .site-toc + section"),
      reference: document.querySelector("#props > .site-section__intro a")?.getAttribute("href") ?? "",
      deadLinks: [...root.querySelectorAll('.site-toc a, #props a[href^="#"]')]
        .map((a) => a.getAttribute("href")!)
        .filter((href) => !document.getElementById(href.slice(1))),
      functions: [...root.querySelectorAll("#props [data-props-of]")].map((el) => ({
        name: el.getAttribute("data-props-of")!,
        links: [...el.querySelectorAll("a")].map((a) => a.getAttribute("href")),
        tables: Object.fromEntries(
          [...el.querySelectorAll("[id^='props-']")].map((t) => [
            t.id,
            [...t.querySelectorAll("tbody tr")].map((row) => row.querySelector("code")?.textContent ?? "").join(),
          ]),
        ) as Record<string, string>,
      })),
    };
  });
  const want = ["usage", "props", `cat-${name}`, "hooks"];
  // A component with no class, attribute or event of its own has no Hooks.
  const order = got.sections.at(-1) === "hooks" ? want : want.slice(0, -1);
  if (got.sections.join() !== order.join()) {
    fail(path, "sections", `the sections are ${got.sections.join(", ")}, expected ${order.join(", ")}`);
  }
  if (!got.tocFirst) fail(path, "sections", '"On this page" is not between the import line and the first section');
  if (got.links.join() !== got.sections.map((id) => `#${id}`).join()) {
    fail(path, "sections", `"On this page" links ${got.links.join(", ")}, the sections are ${got.sections.join(", ")}`);
  }
  if (got.deadLinks.length) fail(path, "sections", `links to nothing on the page: ${got.deadLinks.join(", ")}`);
  if (!got.reference.endsWith(`/docs/reference/components-${name}.md`)) {
    fail(path, "props", `the intro links ${got.reference || "nothing"}, expected the component's reference page`);
  }
  for (const { fn, tables, elsewhere } of propsByFunction(await readReference(name))) {
    const shown = got.functions.find((f) => f.name === fn.name);
    if (!shown) {
      fail(path, "props", `${fn.name}() is in the reference but not under Props`);
      continue;
    }
    for (const { type, props } of tables) {
      const rows = shown.tables[`props-${type.toLowerCase()}`];
      if (rows !== props.map((prop) => prop.name).join()) {
        fail(
          path,
          "props",
          `${fn.name}(): the ${type} table has ${rows ?? "no"} rows, the reference has ${props.length}`,
        );
      }
    }
    for (const type of elsewhere) {
      if (!shown.links.includes(`#props-${type.toLowerCase()}`)) {
        fail(path, "props", `${fn.name}() neither shows nor links the ${type} table`);
      }
    }
  }
}

// CONCURRENCY pages at a time, each tab in a context of its own (shared
// file:// storage would carry one page's state into another).
await pool(pages, async (path) => {
  const page = await isolatedPage(browser);
  await page.evaluateOnNewDocument(() => localStorage.clear());
  await page.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
  await page.setViewport({ width: 1440, height: 900 });

  page.on("console", (msg) => {
    if ((msg.type() === "error" || msg.type() === "warn") && !isNetworkNoise(msg)) {
      fail(path, `console.${msg.type()}`, msg.text());
    }
  });
  page.on("pageerror", (err) => fail(path, "pageerror", String(err)));
  page.on(
    "requestfailed",
    (req) => !isBlockedRequest(req) && fail(path, "requestfailed", `${req.url()} — ${req.failure()?.errorText}`),
  );

  try {
    await page.goto(`file://${root}/${path}`, { waitUntil: "networkidle0", timeout: 20000 });
  } catch (e) {
    fail(path, "load-failed", String(e));
    await closeIsolated(page);
    return;
  }
  await pause(200);

  const html = await readTextFile(`demo/${path}`);
  if (/ style="/.test(html)) fail(path, "csp", "markup contains an inline style attribute (§9)");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (overflow > 0) fail(path, "overflow", `page overflows horizontally by ${overflow}px`);
  // Every dropdown is the kit's Select: once the bundle has run, a native
  // <select> is only ever the hidden control behind one (or behind a
  // Transfer), never something a person sees and opens.
  const nativeSelects = await page.evaluate(() =>
    [...document.querySelectorAll("select")]
      .filter((el) => el.getClientRects().length > 0)
      .map((el) => el.id || el.getAttribute("name") || el.className || "select")
  );
  if (nativeSelects.length) {
    fail(path, "native-select", `a native <select> is on show: ${nativeSelects.join(", ")}`);
  }
  if (sitePages.has(path)) await siteChrome(page, path);
  if (path.startsWith("components/")) await componentSections(page, path);

  const fileSlug = path.replace(/\//g, "_").replace(".html", "");
  await page.screenshot({ path: `${outDir}/${fileSlug}-light.png` });

  const bgBefore = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.evaluate(() => {
    document.documentElement.dataset.theme = "dark";
  });
  await pause();
  const bgAfter = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.screenshot({ path: `${outDir}/${fileSlug}-dark.png` });
  if (bgAfter === bgBefore) {
    fail(path, "dark-mode-no-op", `body background-color unchanged after data-theme=dark (${bgBefore})`);
  }
  if (sitePages.has(path)) {
    await page.setViewport({ width: 375, height: 740 });
    // Charts redraw at the new width a moment after the resize: wait for the page to fit.
    await page.waitForFunction(() => document.documentElement.scrollWidth <= innerWidth, {
      polling: 50,
      timeout: 10000,
    }).catch(() => {});
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (wide > 0) fail(path, "overflow", `page overflows horizontally by ${wide}px at 375`);
  }
  await closeIsolated(page);
});

/* Every site page is in the sidebar once; every sidebar link exists. */
for (const path of manifest.site) {
  if (!linkedFrom[path]) fail(path, "nav", "not linked from the sidebar");
}
for (const target of Object.keys(linkedFrom)) {
  if (!(await pathExists(`demo/${target}`))) {
    fail(target, "nav", `sidebar link to a missing page (from ${linkedFrom[target]![0]})`);
  }
}

/* ------------------------------------------------- the chrome, driven */
{
  const path = "index.html";
  const page = await browser.newPage();
  await page.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
  await page.setViewport({ width: 1440, height: 900 });
  page.on("pageerror", (err) => fail(path, "pageerror", String(err)));
  // Clear storage once, then load clean: the reload below must keep what
  // the page stores (sessionStorage is not a reliable flag on file:// —
  // CI's Chrome dropped it across the reload, so a guarded clear wiped
  // the collapsed state it was meant to keep).
  await page.goto(`file://${root}/${path}`, { waitUntil: "networkidle0" });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: "networkidle0" });

  // Collapse to the rail: narrower, labels hidden, persisted across a reload.
  const width = () => page.$eval("#site-sidebar", (el) => el.getBoundingClientRect().width);
  /** The sidebar's width once its width transition has finished (two equal reads in a row). */
  const settledWidth = async () => {
    let last = await width();
    for (let i = 0; i < 40; i++) {
      await pause(100);
      const now = await width();
      if (now === last) return now;
      last = now;
    }
    return last;
  };
  const full = await settledWidth();
  await page.click("#site-sidebar [data-collapse]");
  const rail = await settledWidth();
  if (!(rail < full / 2)) fail(path, "chrome", `collapse did not shrink the sidebar (${full} → ${rail})`);
  // A rail parent opens its group as a flyout.
  await page.hover("#site-sidebar .menu__link[data-toggle]");
  await pause(300);
  const flyout = await page.$eval("#site-sidebar", (el) => {
    const f = el.querySelector(".menu__sublist--flyout") as HTMLElement | null;
    return f ? { shown: !f.hidden, width: f.getBoundingClientRect().width } : null;
  });
  if (!flyout?.shown || flyout.width < 120) fail(path, "chrome", `no rail flyout on hover (${JSON.stringify(flyout)})`);
  await page.mouse.move(900, 500);
  await page.reload({ waitUntil: "networkidle0" });
  const restored = await settledWidth();
  if (!(restored < full / 2)) {
    fail(path, "chrome", `the collapsed rail did not persist across a reload (${full} → ${restored})`);
  }
  await page.click("#site-sidebar [data-collapse]");
  const expanded = await settledWidth();
  if (Math.abs(expanded - full) > 2) {
    fail(path, "chrome", `expanding the rail did not restore the sidebar (${expanded}, expected ${full})`);
  }

  // Theme: the header switch loads one stylesheet after the bundle and repaints.
  const canvas = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const before = await canvas();
  await page.select("#site-theme-native", "console");
  await pause(600);
  const themed = await page.evaluate(() => ({
    href: document.getElementById("theme-css")?.getAttribute("href"),
    shown: document.getElementById("site-theme")?.textContent?.trim(),
  }));
  if (!themed.href?.endsWith("examples/themes/console.css")) fail(path, "chrome", `theme href ${themed.href}`);
  if (themed.shown !== "Console") fail(path, "chrome", `the theme select shows "${themed.shown}"`);
  if ((await canvas()) === before) fail(path, "chrome", "the Console theme did not change the canvas");
  await page.select("#site-theme-native", "base");
  await pause(300);
  if (await page.$eval("#theme-css", (el) => el.hasAttribute("href"))) fail(path, "chrome", "Base kept a theme sheet");

  // Density: data-density on <html> rescales every control.
  const control = () => page.$eval("#site-theme", (el) => el.getBoundingClientRect().height);
  const h = await control();
  await page.select("#site-density-native", "compact");
  await pause(300);
  const compact = await control();
  const density = await page.evaluate(() => document.documentElement.dataset.density);
  if (density !== "compact" || !(compact < h)) {
    fail(path, "chrome", `compact density did not apply (${density}, ${h} → ${compact})`);
  }
  await page.select("#site-density-native", "default");

  // The palette: the header's button or ⌘K opens it, typing narrows it, Enter goes there.
  const trigger = '.layout__header [data-command-open="#site-palette"]';
  const palette = () =>
    page.evaluate((sel) => {
      const root = document.getElementById("site-palette")!;
      const rows = [...root.querySelectorAll<HTMLElement>("[role=option]:not(.command__empty)")];
      return {
        open: !root.hidden,
        typing: document.activeElement === root.querySelector(".command__input"),
        onTrigger: document.activeElement === document.querySelector(sel),
        total: rows.length,
        shown: rows.filter((row) => !row.hidden).map((row) => row.getAttribute("href")),
      };
    }, trigger);
  await page.click(trigger);
  const opened = await palette();
  if (!opened.open || !opened.typing || opened.shown.length !== opened.total) {
    fail(path, "palette", `the header's button did not open the whole list (${JSON.stringify(opened)})`);
  }
  await page.keyboard.press("Escape");
  await pause();
  const shut = await palette();
  if (shut.open || !shut.onTrigger) {
    fail(path, "palette", `Escape did not close the palette and return focus to its button (${JSON.stringify(shut)})`);
  }
  await page.keyboard.down("Control");
  await page.keyboard.press("k");
  await page.keyboard.up("Control");
  if (!(await palette()).open) fail(path, "palette", "Ctrl+K did not open the palette");
  await page.keyboard.type("date");
  const dates = (await palette()).shown.join();
  if (dates !== "components/datepicker.html,components/datetimepicker.html") {
    fail(path, "palette", `"date" lists ${dates || "nothing"}, expected the two date pickers`);
  }
  // Another name for a component finds it too.
  for (let i = 0; i < 4; i++) await page.keyboard.press("Backspace");
  await page.keyboard.type("drawer");
  const drawer = (await palette()).shown.join();
  if (drawer !== "components/sheet.html") {
    fail(path, "palette", `"drawer" lists ${drawer || "nothing"}, expected Sheet`);
  }
  await Promise.all([
    page.waitForNavigation({ waitUntil: "load", timeout: 10000 }).catch(() => {}),
    page.keyboard.press("Enter"),
  ]);
  if (!page.url().endsWith("/components/sheet.html")) {
    fail(
      path,
      "palette",
      `Enter on the match went to ${page.url().split("/demo/")[1]}, expected components/sheet.html`,
    );
  }
  await page.close();

  // Phone: the sidebar is a drawer behind the header's toggle.
  const phone = await browser.newPage();
  await phone.evaluateOnNewDocument(() => localStorage.clear());
  await phone.setViewport({ width: 375, height: 740 });
  await phone.goto(`file://${root}/components/select.html`, { waitUntil: "networkidle0" });
  const onScreen = () =>
    phone.$eval("#site-sidebar", (el) => {
      const r = el.getBoundingClientRect();
      return r.right > 0 && r.left < innerWidth && getComputedStyle(el).visibility !== "hidden";
    });
  if (await onScreen()) fail("components/select.html", "chrome", "the phone drawer starts open");
  await phone.click(".layout__drawer-toggle");
  await pause(500);
  if (!(await onScreen())) fail("components/select.html", "chrome", "the drawer toggle did not open the sidebar");
  const current = await phone.$eval(
    '#site-sidebar .menu__link[aria-current="page"]',
    (el) => el.getBoundingClientRect().height > 0,
  );
  if (!current) fail("components/select.html", "chrome", "the current page is not visible in the open drawer");
  await phone.keyboard.press("Escape");
  await pause(500);
  if (await onScreen()) fail("components/select.html", "chrome", "Escape did not close the drawer");

  // The palette's button is an icon in a header that still fits.
  const bar = await phone.evaluate(() => {
    const header = document.querySelector(".layout__header")!;
    const button = header.querySelector("[data-command-open]")!;
    const r = button.getBoundingClientRect();
    return {
      reachable: button.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)),
      size: Math.min(r.width, r.height),
      over: Math.max(...[...header.querySelectorAll("button")].map((b) => b.getBoundingClientRect().right)) -
        innerWidth,
    };
  });
  if (!bar.reachable || bar.size < 24 || bar.over > 0) {
    fail(
      "components/select.html",
      "palette",
      `at 375 the header's palette button does not fit (${JSON.stringify(bar)})`,
    );
  }
  await phone.click(".layout__header [data-command-open]");
  await pause();
  if (await phone.$eval("#site-palette", (el) => (el as HTMLElement).hidden)) {
    fail("components/select.html", "palette", "at 375 the header's button did not open the palette");
  }
  await phone.close();
}

await browser.close();

// Pages finish in any order; report them in the manifest's.
const order = (page: string) => (pages.indexOf(page) + 1 || pages.length + 1);
issues.sort((a, b) => order(a.page) - order(b.page));
if (issues.length > 0) console.log(JSON.stringify(issues, null, 2));
console.log(`\n${issues.length} issue(s) found across ${pages.length} pages. Screenshots in ${outDir}/`);
if (issues.length > 0) exit(1);
