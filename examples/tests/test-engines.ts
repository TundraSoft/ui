/// <reference lib="dom" />
/**
 * The two engines Chrome is not: WebKit (Safari's) and Gecko (Firefox's),
 * driven through Playwright. Every other suite runs in Chrome only, so this
 * one is a smoke test, not a second catalogue: it proves the bundle parses
 * and starts in each engine and that the behaviours most likely to differ
 * between engines still work.
 *
 * - Every demo page (demo/pages.json) at 1280 and, except the frames, 390:
 *   no page error, no console error (a script that throws while starting
 *   logs "@tundralibs/ui: … failed to start" through its guard), the `.js`
 *   class present (the bundle ran), no horizontal overflow, and at 1280
 *   the canvas changes under `data-theme="dark"`.
 * - One pass through the behaviours: Select, Combobox, the client date
 *   picker, Otp, Slider, Segmented, form validation, Modal (native dialog,
 *   Escape), Dropdown search, Tabs, Collapsible (`<details>`), Tooltip
 *   (Popover API), Toast, DataTable selection, the command palette,
 *   Popover, the html Editor (`execCommand`), charts drawn, the theme
 *   toggle — and in WebKit a phone context with touch, where a tap must
 *   open a Select without raising the keyboard and must show a tooltip.
 *
 * `ENGINES=webkit,firefox` (default both) picks the engines. Playwright's
 * builds come from `deno task engines:install` (`npm run engines:install`,
 * `bun run engines:install`); they are tied to the playwright-core
 * version, so bump the import and the install tasks together. Playwright's
 * WebKit and Firefox are close to the current releases, not the floor in
 * scripts/minify.ts's BROWSER_TARGET: this suite finds engine differences,
 * not version gaps.
 */
import {
  type Browser,
  type BrowserContext,
  type BrowserContextOptions,
  firefox,
  type Page,
  webkit,
} from "playwright-core";
import { ensureDir, readTextFile, realPath } from "@tundralibs/compat/file";
import { exit, getEnv } from "@tundralibs/compat/runtime";
import { HERMETIC, NAME_SHIM, pool } from "./browser.ts";

const env = getEnv();
const outDir = ".test-output/engines";
await ensureDir(outDir);

const root = await realPath("demo");
const manifest = JSON.parse(await readTextFile("demo/pages.json")) as {
  site: string[];
  frames: string[];
  admin: string[];
};
const frames = new Set(manifest.frames);
const pages = [...manifest.site, ...manifest.frames, ...manifest.admin];
const url = (path: string) => `file://${root}/${path}`;

const ENGINES = { webkit, firefox } as const;
type EngineName = keyof typeof ENGINES;
const wanted = (env.ENGINES ?? "webkit,firefox").split(",").map((s) => s.trim()).filter(Boolean);

type Issue = { engine: string; page: string; kind: string; detail: string };
const issues: Issue[] = [];
const fail = (engine: string, page: string, kind: string, detail: string) =>
  issues.push({ engine, page, kind, detail });
const pause = (ms = 250) => new Promise((r) => setTimeout(r, ms));

/** Hosts a hermetic run may reach: loopback and the CDN under test. */
const REACHABLE = new Set(["127.0.0.1", "localhost", "cdn.jsdelivr.net"]);

/** A context that clears storage on every document and, when hermetic, blocks third-party hosts. */
async function context(browser: Browser, options: BrowserContextOptions): Promise<BrowserContext> {
  const ctx = await browser.newContext({ colorScheme: "light", ...options });
  // Under Node (tsx) evaluate callbacks carry esbuild's __name helper; see browser.ts.
  await ctx.addInitScript(NAME_SHIM);
  await ctx.addInitScript(() => {
    try {
      localStorage.clear();
    } catch { /* storage refused: nothing to clear */ }
  });
  if (HERMETIC) {
    await ctx.route(/^https?:\/\//, (route) => {
      const host = new URL(route.request().url()).hostname;
      return REACHABLE.has(host) ? route.continue() : route.abort("blockedbyclient");
    });
  }
  return ctx;
}

/** Console errors and page errors on `page`, reported against `path`. */
function watch(engine: string, page: Page, path: () => string): void {
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    // The hermetic block at work (an aborted placeholder image), not a page bug.
    if (HERMETIC && /Failed to load resource|blocked|NS_ERROR_ABORT/i.test(msg.text())) return;
    fail(engine, path(), "console.error", msg.text());
  });
  page.on("pageerror", (err) => fail(engine, path(), "pageerror", `${err.message}`));
}

const slug = (path: string) => path.replace(/\//g, "_").replace(".html", "");

/* ------------------------------------------------------- every page */
async function sweep(engine: EngineName, browser: Browser): Promise<void> {
  const jobs = pages.flatMap((path) => [{ path, width: 1280 }, ...(frames.has(path) ? [] : [{ path, width: 390 }])]);
  await pool(jobs, async ({ path, width }) => {
    const ctx = await context(browser, { viewport: { width, height: 900 } });
    const page = await ctx.newPage();
    const where = `${path} @${width}`;
    const before = issues.length;
    watch(engine, page, () => where);
    try {
      await page.goto(url(path), { waitUntil: "load", timeout: 30000 });
      await pause(400);
      const state = await page.evaluate(() => ({
        js: document.documentElement.classList.contains("js"),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        canvas: getComputedStyle(document.body).backgroundColor,
      }));
      if (!state.js) fail(engine, where, "bundle", "no .js class on <html>: the bundle did not run");
      if (state.overflow > 1) fail(engine, where, "overflow", `the page overflows sideways by ${state.overflow}px`);
      if (width === 1280) {
        await page.evaluate(() => {
          document.documentElement.dataset.theme = "dark";
        });
        await pause(300);
        const dark = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
        if (dark === state.canvas) fail(engine, where, "dark", `the canvas did not change in dark mode (${dark})`);
      }
    } catch (e) {
      fail(engine, where, "load", String(e).split("\n")[0]!);
    }
    if (issues.length > before) {
      await page.screenshot({ path: `${outDir}/${engine}-${slug(path)}-${width}.png`, fullPage: true }).catch(() => {});
    }
    await ctx.close();
  });
}

/* ------------------------------------------------------- behaviours */
async function behaviours(engine: EngineName, browser: Browser): Promise<void> {
  const ctx = await context(browser, { viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(5000);
  let at = "";
  watch(engine, page, () => at);
  const go = async (name: string) => {
    at = name.includes("/") || name === "index" ? `${name}.html` : `components/${name}.html`;
    await page.goto(url(at), { waitUntil: "load" });
    await pause(300);
  };
  const check = (ok: unknown, detail: string) => {
    if (!ok) fail(engine, at, "behaviour", detail);
  };
  /** One behaviour: a thrown error (a selector that never appeared) fails it and the run goes on. */
  const step = async (name: string, fn: () => Promise<void>) => {
    try {
      await go(name);
      await fn();
    } catch (e) {
      fail(engine, at, "behaviour", `${name}: ${String(e).split("\n")[0]}`);
      await page.screenshot({ path: `${outDir}/${engine}-behaviour-${name}.png` }).catch(() => {});
    }
  };
  const center = (sel: string) =>
    page.$eval(sel, (el) => el.scrollIntoView({ block: "center", behavior: "instant" as ScrollBehavior }));

  await step("select", async () => {
    await center("#cat-sel");
    await page.click("#cat-sel");
    await pause();
    check(
      await page.$eval("#cat-sel-list", (el) => !el.hasAttribute("hidden")),
      "select: a click did not open the list",
    );
    await page.click('#cat-sel-list [role=option][data-value="b"]');
    await pause();
    const sel = await page.evaluate(() => ({
      native: (document.getElementById("cat-sel-native") as HTMLSelectElement).value,
      shown: document.getElementById("cat-sel")!.textContent!.trim(),
      closed: document.getElementById("cat-sel-list")!.hasAttribute("hidden"),
    }));
    check(
      sel.native === "b" && sel.shown === "Beta" && sel.closed,
      `select: a pick did not sync (${JSON.stringify(sel)})`,
    );
  });

  await step("combobox", async () => {
    await page.$eval("#reviewer-list", (el) => el.setAttribute("hidden", ""));
    await page.click("#reviewer");
    await pause();
    check(
      await page.$eval("#reviewer-list", (el) => !el.hasAttribute("hidden")),
      "combobox: a press did not open the list",
    );
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await pause();
    const picked = await page.$eval("#reviewer", (el) => (el as HTMLInputElement).value);
    check(picked === "Graham Bell", `combobox: ArrowDown, ArrowDown, Enter picked "${picked}"`);
  });

  await step("datepicker", async () => {
    await center("#cat-dp-1");
    await page.click("#cat-dp-1-trigger");
    await pause();
    check(
      await page.$eval("#cat-dp-1-panel", (el) => !el.hasAttribute("hidden")),
      "datepicker: the trigger did not open",
    );
    await page.click('#cat-dp-1-panel [data-day="2026-09-16"]');
    await pause(400);
    const dp = await page.evaluate(() => ({
      value: (document.getElementById("cat-dp-1-value") as HTMLInputElement).value,
      type: (document.getElementById("cat-dp-1-value") as HTMLInputElement).type,
      closed: document.getElementById("cat-dp-1-panel")!.hasAttribute("hidden"),
    }));
    check(
      dp.value === "2026-09-16" && dp.type === "hidden" && dp.closed,
      `datepicker: a day pick did not land (${JSON.stringify(dp)})`,
    );
    // Typed straight through, separators and all.
    await page.click("#cat-dp-1-day");
    await page.keyboard.type("25/12/2026");
    const typed = await page.$eval("#cat-dp-1-value", (el) => (el as HTMLInputElement).value);
    check(typed === "2026-12-25", `datepicker: a typed date did not land (${typed})`);
  });

  await step("timepicker", async () => {
    // A press on a filled hour selects it: the first digit replaces it (Safari leaves a caret).
    const hour = await page.$$eval(
      ".timepicker__part[data-timepicker-part=hour]",
      (els) =>
        (els as HTMLInputElement[]).find((el) =>
          el.value && !el.disabled && !el.readOnly && el.getClientRects().length &&
          !el.closest("[data-timepicker-hour12], [data-timepicker-min], [data-timepicker-max]")
        )!.id,
    );
    await center(`#${hour}`);
    await page.click(`#${hour}`);
    await page.keyboard.type("0");
    const first = await page.$eval(`#${hour}`, (el) => ({
      value: (el as HTMLInputElement).value,
      here: document.activeElement === el,
    }));
    await page.keyboard.type("745");
    const typed = await page.$eval(`#${hour}-value`, (el) => (el as HTMLInputElement).value);
    check(
      first.value === "0" && first.here && typed === "07:45",
      `timepicker: typing over a clicked hour (${JSON.stringify({ first, typed })})`,
    );
  });

  await step("otp", async () => {
    await page.click("#otp-sms-1");
    await page.keyboard.type("12");
    const otp = await page.evaluate(() => ({
      focus: document.activeElement?.id,
      carrier: (document.getElementById("otp-sms-value") as HTMLInputElement).value,
    }));
    check(otp.focus === "otp-sms-3" && otp.carrier === "12", `otp: typing did not advance (${JSON.stringify(otp)})`);
  });

  await step("slider", async () => {
    await page.$eval("#concurrency", (el) => {
      (el as HTMLInputElement).value = "1";
      el.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const out = await page.$eval(
      "#concurrency",
      (el) => el.closest("[data-slider]")!.querySelector("[data-slider-output]")?.textContent?.trim(),
    );
    check(out === "1 worker", `slider: the output did not follow (${out})`);
  });

  await step("segmented", async () => {
    const thumb = () => page.$eval("#cat-seg-md", (el) => (el as HTMLElement).style.getPropertyValue("--segmented-x"));
    const w = await page.$eval("#cat-seg-md", (el) => (el as HTMLElement).style.getPropertyValue("--segmented-w"));
    check(w !== "" && w !== "0px", `segmented: the thumb was not measured (${w})`);
    const x = await thumb();
    await page.$eval("#cat-seg-md-0", (el) => (el as HTMLInputElement).click());
    await pause(400);
    check((await thumb()) !== x, "segmented: the thumb did not move with the choice");
  });

  await step("form", async () => {
    await center("#cat-validate");
    await page.click('#cat-validate button[type="submit"]');
    await pause();
    const email = await page.$eval("#cv-email", (el) => ({
      invalid: el.getAttribute("aria-invalid"),
      message: el.closest(".form-field")?.querySelector(".form-field__error")?.textContent?.trim(),
      focused: document.activeElement === el,
    }));
    check(
      email.invalid === "true" && email.message === "An email address is required." && email.focused,
      `form: an empty required field was not reported (${JSON.stringify(email)})`,
    );
  });

  await step("modal", async () => {
    await center('[data-modal-open="#cat-modal-1"]');
    await page.click('[data-modal-open="#cat-modal-1"]');
    await pause(400);
    check(
      await page.$eval("#cat-modal-1", (d) => (d as HTMLDialogElement).open && d.matches(":modal")),
      "modal: the trigger did not open a modal dialog",
    );
    await page.keyboard.press("Escape");
    await pause(700);
    check(await page.$eval("#cat-modal-1", (d) => !(d as HTMLDialogElement).open), "modal: Escape did not close it");
  });

  await step("dropdown", async () => {
    await center("#cat-dd-long");
    await page.click("#cat-dd-long .dropdown__trigger");
    await pause();
    const open = await page.evaluate(() => ({
      shown: !document.getElementById("cat-dd-long-panel")!.hasAttribute("hidden"),
      focus: document.activeElement?.id,
    }));
    check(open.shown && open.focus === "cat-dd-long-search", `dropdown: open state (${JSON.stringify(open)})`);
    const visible = () =>
      page.$$eval(
        "#cat-dd-long-panel .dropdown__body li",
        (lis) => lis.filter((li) => li.getClientRects().length).length,
      );
    const all = await visible();
    await page.keyboard.type("holm");
    await pause();
    const left = await visible();
    check(left > 0 && left < all, `dropdown: typing did not filter (${all} → ${left})`);
    await page.keyboard.press("Escape");
    await pause(500);
    check(await page.$eval("#cat-dd-long-panel", (el) => el.hasAttribute("hidden")), "dropdown: Escape did not close");
  });

  await step("tabs", async () => {
    await center("#tab-b");
    await page.click("#tab-b");
    await pause(400);
    const tabs = await page.evaluate(() => ({
      selected: document.getElementById("tab-b")!.getAttribute("aria-selected"),
      shown: !document.getElementById("panel-b")!.hidden,
      hidden: document.getElementById("panel-a")!.hidden,
      indicator: (document.getElementById("tab-b")!.closest(".tabs__list") as HTMLElement).style
        .getPropertyValue("--tabs-w"),
    }));
    check(
      tabs.selected === "true" && tabs.shown && tabs.hidden && tabs.indicator !== "",
      `tabs: a click did not switch (${JSON.stringify(tabs)})`,
    );
  });

  await step("collapsible", async () => {
    const open = () => page.$eval("#cat-col-1", (d) => (d as HTMLDetailsElement).open);
    const height = () => page.$eval("#cat-col-1 .collapsible__panel", (p) => p.getBoundingClientRect().height);
    await center("#cat-col-1");
    await page.click("#cat-col-1 > summary");
    await pause(700);
    check((await open()) && (await height()) > 10, "collapsible: a click did not open the row");
    await page.click("#cat-col-1 > summary");
    await pause(700);
    check(!(await open()), "collapsible: a second click did not close the row");
  });

  await step("tooltip", async () => {
    await center('[aria-describedby="cat-tip"]');
    await page.hover('[aria-describedby="cat-tip"]');
    await pause(500);
    const tip = await page.$eval("#cat-tip", (el) => {
      const r = el.getBoundingClientRect();
      return { open: el.classList.contains("is-open"), visible: getComputedStyle(el).visibility, w: r.width };
    });
    check(
      tip.open && tip.visible === "visible" && tip.w > 20,
      `tooltip: hover did not show it (${JSON.stringify(tip)})`,
    );
  });

  await step("toast", async () => {
    await center('[data-toast-open="#cat-toast-template"]');
    await page.click('[data-toast-open="#cat-toast-template"]');
    await pause();
    const toast = await page.evaluate(() => {
      const t = document.querySelector("#toast-region .toast") as HTMLElement | null;
      return { present: !!t, visible: !!t && t.getBoundingClientRect().height > 0 };
    });
    check(toast.present && toast.visible, `toast: Show toast showed nothing (${JSON.stringify(toast)})`);
  });

  await step("data-table", async () => {
    await center("#invoices");
    await page.click("#invoices [data-select-row]");
    await pause();
    const bar = await page.evaluate(() => ({
      shown: !document.querySelector("#invoices [data-bulk-bar]")!.hasAttribute("hidden"),
      count: document.querySelector("#invoices [data-bulk-count]")?.textContent,
    }));
    check(bar.shown && bar.count === "1 row selected", `data-table: selection (${JSON.stringify(bar)})`);
  });

  await step("command", async () => {
    await page.focus("#palette .command__input");
    await page.keyboard.press("ArrowDown");
    const active = await page.$eval("#palette [role=option][data-active]", (el) => el.id).catch(() => null);
    check(active === "palette-item-0", `command: ArrowDown activated ${active}`);
  });

  await step("popover", async () => {
    await center('[data-popover-trigger][aria-controls="gh-card"]');
    await page.click('[data-popover-trigger][aria-controls="gh-card"]');
    await pause();
    check(await page.$eval("#gh-card", (el) => !el.hasAttribute("hidden")), "popover: the trigger did not open it");
    await page.mouse.click(5, 5);
    await pause(500);
    check(
      await page.$eval("#gh-card", (el) => el.hasAttribute("hidden")),
      "popover: an outside click did not close it",
    );
  });

  await step("editor", async () => {
    const surface = "#bio-editor [contenteditable=true]";
    await center(surface);
    await page.click(surface);
    await page.keyboard.press("ControlOrMeta+A");
    await page.keyboard.type("smoke");
    await page.keyboard.press("ControlOrMeta+A");
    await page.click('#bio-editor [data-editor-cmd="bold"]');
    await pause(400);
    const value = await page.$eval("#bio", (el) => (el as HTMLTextAreaElement).value);
    check(
      /<(strong|b)>smoke<\/(strong|b)>/.test(value) && !/style=/.test(value),
      `editor: bold did not reach the textarea as clean markup (${value.slice(0, 120)})`,
    );

    // A tool of the page's own: each engine merges what insertHTML brings in with the text around it in its own way.
    await page.click("#cat-ed-own-html-surface");
    await page.keyboard.press("End");
    await page.click('#cat-ed-own-html-editor [data-editor-tool="tip"]');
    await page.keyboard.type("Bring a coat");
    const own = await page.inputValue("#cat-ed-own-html");
    check(
      /^<p>Opening hours change in spring\.<\/p><blockquote data-kind="tip">Bring a coat<\/blockquote>/.test(own),
      `editor: an own block lost its element or its caret (${own.slice(0, 160)})`,
    );
  });

  await step("chart", async () => {
    const drawn = await page.waitForFunction(
      () => {
        const charts = document.querySelectorAll(".chart[data-chart]");
        return charts.length > 0 && [...charts].every((c) => c.querySelector("svg.apexcharts-svg"));
      },
      undefined,
      { timeout: 15000 },
    ).then(() => true, () => false);
    const counts = await page.evaluate(() => ({
      charts: document.querySelectorAll(".chart[data-chart]").length,
      drawn: document.querySelectorAll(".chart[data-chart] svg.apexcharts-svg").length,
    }));
    check(drawn, `chart: not every chart drew (${counts.drawn} of ${counts.charts})`);
  });

  await step("index", async () => {
    const canvas = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    const before = await canvas();
    await page.click("[data-theme-toggle]");
    await pause(600);
    const after = await canvas();
    const theme = await page.evaluate(() => document.documentElement.dataset.theme);
    check(theme === "dark" && after !== before, `theme toggle: ${theme}, ${before} → ${after}`);
  });

  await ctx.close();
}

/* -------------------------------------------- a phone with a finger */
async function touch(engine: EngineName, browser: Browser): Promise<void> {
  // Firefox has no mobile emulation; WebKit is where Safari's touch differs.
  if (engine !== "webkit") return;
  const ctx = await context(browser, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.setDefaultTimeout(5000);
  let at = "components/select.html";
  watch(engine, page, () => at);
  const check = (ok: unknown, detail: string) => {
    if (!ok) fail(engine, at, "touch", detail);
  };
  try {
    await page.goto(url(at), { waitUntil: "load" });
    await pause(300);
    await page.$eval("#cat-sel", (el) => el.scrollIntoView({ block: "center" }));
    await page.tap("#cat-sel");
    await pause(400);
    const sel = await page.evaluate(() => ({
      open: !document.getElementById("cat-sel-list")!.hasAttribute("hidden"),
      focus: document.activeElement?.id ?? null,
    }));
    check(
      sel.open && sel.focus !== "cat-sel-search",
      `a tap on a Select should open it without focusing the search box (${JSON.stringify(sel)})`,
    );

    at = "components/tooltip.html";
    await page.goto(url(at), { waitUntil: "load" });
    await pause(300);
    await page.$eval('[aria-describedby="cat-tip"]', (el) => el.scrollIntoView({ block: "center" }));
    await page.tap('[aria-describedby="cat-tip"]');
    await pause(500);
    const tip = await page.$eval("#cat-tip", (el) => el.classList.contains("is-open"));
    check(tip, "a tap on a tooltip's trigger did not show the bubble");
  } catch (e) {
    fail(engine, at, "touch", String(e).split("\n")[0]!);
  }
  await ctx.close();
}

/* ------------------------------------------------------------- run */
for (const name of wanted) {
  if (!(name in ENGINES)) {
    fail(name, "-", "engine", `unknown engine (ENGINES takes ${Object.keys(ENGINES).join(", ")})`);
    continue;
  }
  const engine = name as EngineName;
  let browser: Browser;
  try {
    browser = await ENGINES[engine].launch();
  } catch (e) {
    fail(
      engine,
      "-",
      "launch",
      `${String(e).split("\n")[0]} — install the engines with \`deno task engines:install\``,
    );
    continue;
  }
  const started = Date.now();
  await sweep(engine, browser);
  await behaviours(engine, browser);
  await touch(engine, browser);
  console.log(`${engine} ${browser.version()}: ${((Date.now() - started) / 1000).toFixed(0)}s`);
  await browser.close();
}

if (issues.length > 0) console.log(JSON.stringify(issues, null, 2));
console.log(
  `\n${issues.length} issue(s) in ${
    wanted.join(", ")
  } across ${pages.length} pages and the behaviours. Screenshots in ${outDir}/`,
);
if (issues.length > 0) exit(1);
