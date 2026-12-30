/// <reference lib="dom" />
/**
 * The catalogue suite's shared state and helpers: what a check reports to, the browser and its tabs, axe, and the ways
 * to open a demo page. One module, so one copy of the state. It opens the browser and replaces `browser.newPage` when
 * it loads, which is before any block does. Nothing else under catalogue/ starts a browser when it loads.
 */
import { AsyncLocalStorage } from "node:async_hooks";
import { ensureDir, readTextFile, realPath } from "@tundralibs/compat/file";
import { getEnv } from "@tundralibs/compat/runtime";
import type { Browser, Page } from "puppeteer-core";
import { type Html, render } from "@tundralibs/rapid/ui";
import { ChartScript } from "../../../components/chart/chart.ts";
import { catalogue } from "../../shared/catalogue.ts";
import { closeIsolated, isBlockedRequest, isNetworkNoise, isolatedPage as contextPage, launch } from "../browser.ts";

/**
 * One run of a named block. Blocks run side by side, so what a block reports
 * and the tabs it opens are kept with its run (`running` follows the awaits),
 * and the issues are printed in block order whichever lane ended first.
 */
export type BlockRun = { issues: string[]; checks: number; tabs: Set<Page>; browser: Browser };
export const running = new AsyncLocalStorage<BlockRun>();
export const issues: string[] = [];
/** Every check that ran, passed or not: the last line prints it, so a dropped check shows. */
export let checksRun = 0;
const count = () => {
  checksRun++;
  const run = running.getStore();
  if (run) run.checks++;
};
const report = (s: string) => (running.getStore()?.issues ?? issues).push(s);
export const fail = (s: string) => {
  count();
  report(s);
};
export const check = (cond: unknown, s: string) => {
  count();
  if (!cond) report(s);
};
// 260ms: longer than an exit animation (--duration-exit 150ms), so a
// "closed" check after a close never races the panel on its way out.
export const pause = (ms = 260) => new Promise((r) => setTimeout(r, ms));
/**
 * Two painted frames: a scroll the page has made has sent its event by then. Before opening something that closes on
 * a scroll (a ContextMenu), or on a busy machine the event comes late and closes it at once.
 */
export const scrolled = (page: Page) =>
  page.evaluate(() =>
    new Promise<void>((r) => {
      requestAnimationFrame(() => requestAnimationFrame(() => r()));
      setTimeout(r, 1000);
    })
  );
/**
 * A real click on an element that is where it will stay: a smooth scroll still running puts the click on a
 * neighbour, or takes the element under the sticky header after it was centred. Three looks in a row, each after a
 * painted frame, must find it in one place and on top there; until then it is centred again.
 */
export async function steadyClick(page: Page, selector: string): Promise<void> {
  await page.$eval(selector, async (el) => {
    const centre = () => el.scrollIntoView({ block: "center", behavior: "instant" });
    centre();
    const frame = () =>
      new Promise((r) => {
        requestAnimationFrame(() => requestAnimationFrame(r));
        setTimeout(r, 250);
      });
    let last = "";
    for (let same = 0, looks = 0; same < 3 && looks < 60; looks++) {
      await frame();
      const box = el.getBoundingClientRect();
      const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      const now = `${box.x},${box.y}`;
      const onTop = !!hit && el.contains(hit);
      if (!onTop) centre();
      same = now === last && onTop ? same + 1 : 0;
      last = now;
    }
  });
  await page.click(selector);
}
/**
 * Keeps every state `read` (a function that runs in the page) passes through, from now on. For a state that lasts
 * a moment: read after a fixed wait from here, it is over on a busy machine before the question arrives. `until`
 * hands back the first state that `wanted` accepts, or else the last one, for the check and its message.
 */
export async function record<T>(
  page: Page,
  read: () => T,
): Promise<{ until: (wanted: (s: T) => boolean) => Promise<T> }> {
  const id = await page.evaluate(`(() => {
    const read = ${read};
    const all = globalThis.suiteRecords ??= [];
    const states = [];
    let last;
    const take = () => {
      const now = JSON.stringify(read());
      if (now !== last) states.push(JSON.parse(last = now));
    };
    take();
    setInterval(take, 15);
    new MutationObserver(take).observe(document, {
      subtree: true, childList: true, attributes: true, characterData: true,
    });
    return all.push(states) - 1;
  })()`) as number;
  const states = () =>
    page.evaluate((id) => (globalThis as unknown as { suiteRecords: unknown[][] }).suiteRecords[id], id) as Promise<
      T[]
    >;
  return {
    until: async (wanted) => {
      for (const end = Date.now() + 5000;; await pause(50)) {
        const seen = await states();
        const match = seen.find(wanted);
        if (match || Date.now() > end) return match ?? seen.at(-1)!;
      }
    },
  };
}
/**
 * A flick of the mouse along `points`, one frame apart, its events sent without waiting for each answer. The page
 * itself times them: when they arrived too slowly to be a flick (a busy machine), or as one, the gesture is made
 * again, since what follows is about a flick. Only for a drag that a slow hand undoes, as a spring-back does.
 */
export async function flick(page: Page, points: [number, number][]): Promise<void> {
  const cdp = await page.createCDPSession();
  const send = (type: "mouseMoved" | "mousePressed" | "mouseReleased", [x, y]: [number, number]) =>
    cdp.send("Input.dispatchMouseEvent", {
      type,
      x,
      y,
      button: "left",
      buttons: type === "mouseReleased" ? 0 : 1,
      clickCount: type === "mouseMoved" ? 0 : 1,
    });
  for (let tries = 0; tries < 10; tries++) {
    // Pixels moved in the last 80ms before the release, on the page's own clock.
    const arrived = await page.evaluateHandle(() => {
      const moves: { x: number; y: number; t: number }[] = [];
      const seen = { reach: -1 };
      const move = (e: PointerEvent) => moves.push({ x: e.clientX, y: e.clientY, t: performance.now() });
      addEventListener("pointermove", move, true);
      addEventListener("pointerup", () => {
        const now = performance.now();
        const late = moves.filter((m) => now - m.t <= 80);
        const [first, last] = [late[0], late.at(-1)];
        seen.reach = first && last ? Math.hypot(last.x - first.x, last.y - first.y) : 0;
        removeEventListener("pointermove", move, true);
      }, { capture: true, once: true });
      return seen;
    });
    const sent = [send("mousePressed", points[0])];
    for (const point of points.slice(1)) {
      sent.push(send("mouseMoved", point));
      await pause(17);
    }
    sent.push(send("mouseReleased", points.at(-1)!));
    await Promise.all(sent);
    if ((await arrived.jsonValue()).reach >= 15) break;
    await pause(500);
  }
  await cdp.detach();
}
/** Waits until an element has stopped: nothing on it still animates, and it is in one place for three frames. */
export async function atRest(page: Page, selector: string): Promise<void> {
  await page.$eval(selector, async (el) => {
    let last = "";
    for (let same = 0, looks = 0; same < 3 && looks < 100; looks++) {
      await new Promise((r) => {
        requestAnimationFrame(r);
        setTimeout(r, 250);
      });
      const { x, y, width, height } = el.getBoundingClientRect();
      const now = [x, y, width, height].join();
      same = now === last && el.getAnimations().every((a) => a.playState !== "running") ? same + 1 : 0;
      last = now;
    }
  });
}
export const entries = catalogue();

/* ------------------------------------------------------------ render */
export const outDir = ".test-output/catalogue";
await ensureDir(outDir);
export const root = await realPath("demo");
export const browser = await launch();

/**
 * Every tab of this suite is in a browser context of its own: `file://` pages
 * of one context share a `localStorage`, and a theme or a sidebar one block
 * stored would reach the block beside it. `browser.newPage()` is replaced
 * below, so a block opens and closes its tabs as usual; `page.close()` drops
 * the context too.
 *
 * A tab opened inside a named block belongs to that block's run: it opens in
 * the browser of the lane the block runs on (`laneBrowser`), what its
 * listeners report is the block's, and it counts as focused although it is in
 * the background: a tab brought to the front would take the focus from the
 * others, and a panel that closes when focus leaves it would close. Set on
 * the page itself; a second DevTools session for it would undo
 * `emulateMediaType("print")` at the next load.
 */
export async function isolatedPage(from: Browser): Promise<Page> {
  const run = running.getStore();
  const page = await contextPage(run?.browser ?? from);
  page.close = () => closeIsolated(page);
  if (!run) return page;
  run.tabs.add(page);
  // A listener runs in the socket's own async context, not the block's.
  const on = page.on.bind(page);
  const reporting = new Set<unknown>(["console", "pageerror", "requestfailed", "dialog"]);
  page.on = (type, listener) => on(type, reporting.has(type) ? AsyncLocalStorage.bind(listener) : listener);
  await page.emulateFocusedPage(true);
  return page;
}
browser.newPage = () => isolatedPage(browser);

/* ------------------------------------------------------------- axe */
// axe-core runs once per catalogue page, on the untouched light render,
// WCAG 2.0/2.1 A + AA. serious and critical violations fail the suite
// unless examples/tests/axe-allowlist.json names the rule + a selector
// pattern with a reason — an allowlist entry is a known gap with an owner,
// never a way to make the suite quiet.
const axeSource = await readTextFile(decodeURIComponent(new URL(import.meta.resolve("axe-core/axe.min.js")).pathname));
type AxeAllow = { rule: string; target: string; reason: string };
const axeAllow: AxeAllow[] = JSON.parse(await readTextFile("examples/tests/axe-allowlist.json"));
export const axeAllowed = (rule: string, target: string) =>
  axeAllow.find((a) => a.rule === rule && new RegExp(a.target).test(target));
export type AxeViolation = { id: string; impact: string; help: string; nodes: { target: string[] }[] };
/**
 * axe, with the scroll shadows off for as long as it runs. axe does not judge the contrast of text over a gradient,
 * and says nothing about it: a scroll box that hints at more content (`scroll-shadow-*` in styles/mixins.css, known by
 * its `local` layers) would hide all its text from the scan. Only the picture goes; the ground colour stays.
 */
export async function addAxe(page: Page): Promise<void> {
  await page.addScriptTag({ content: axeSource });
  await page.evaluate(() => {
    // deno-lint-ignore no-explicit-any
    const axe = (globalThis as any).axe;
    const run = axe.run.bind(axe);
    axe.run = async (...args: unknown[]) => {
      const boxes = [...document.querySelectorAll<HTMLElement>("body, body *")].filter((el) =>
        getComputedStyle(el).backgroundAttachment.includes("local")
      ).map((el) => ({ el, was: el.style.backgroundImage }));
      boxes.forEach(({ el }) => el.style.setProperty("background-image", "none", "important"));
      try {
        return await run(...args);
      } finally {
        boxes.forEach(({ el, was }) => el.style.backgroundImage = was);
      }
    };
  });
}

export async function axePass(page: Page, file: string): Promise<void> {
  await addAxe(page);
  const violations = await page.evaluate(async () => {
    // deno-lint-ignore no-explicit-any
    const axe = (globalThis as any).axe;
    const result = await axe.run(document, {
      // preload fetches every stylesheet over XHR, which file:// forbids (CORS noise, no value here)
      preload: false,
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
      rules: { "color-contrast": { enabled: true } },
      resultTypes: ["violations"],
    });
    return (result.violations as AxeViolation[]).map((v) => ({
      id: v.id,
      impact: v.impact,
      help: v.help,
      nodes: v.nodes.map((n) => ({ target: n.target.map(String) })),
    }));
  });
  axeReport[file] = violations;
  for (const v of violations) {
    if (v.impact !== "serious" && v.impact !== "critical") continue;
    const open = v.nodes.filter((n) => !axeAllowed(v.id, n.target.join(" ")));
    if (!open.length) continue;
    const targets = open.slice(0, 3).map((n) => n.target.join(" ")).join(" | ");
    fail(`${file}: axe ${v.id} (${v.impact}) — ${v.help}: ${open.length} node(s), e.g. ${targets}`);
  }
}
// Every violation (allowlisted ones included, moderate and minor too) lands
// in .test-output/catalogue/axe.json for anyone working the allowlist down.
export const axeReport: Record<string, AxeViolation[]> = {};

/** A component's page, from the demo root: every component has one (demo/components/<name>.html). */
export const fileOf = (name: string) => `components/${name}.html`;

/** A tab the suite drives; listeners report against whichever page it is on. */
export async function openPage(): Promise<Page> {
  const page = await browser.newPage();
  const here = () => page.url().replace(`file://${root}/`, "");
  await page.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
  await page.setViewport({ width: 1280, height: 900 });
  page.on("console", (m) => {
    if ((m.type() === "error" || m.type() === "warn") && !isNetworkNoise(m)) {
      fail(`${here()}: console.${m.type()}: ${m.text()}`);
    }
  });
  page.on("pageerror", (e) => fail(`${here()}: pageerror: ${e}`));
  page.on(
    "requestfailed",
    (r) => !isBlockedRequest(r) && fail(`${here()}: requestfailed: ${r.url()} — ${r.failure()?.errorText}`),
  );
  // A guarded form left dirty asks before the tab moves on (beforeunload).
  page.on("dialog", (d) => d.accept());
  // file:// pages share one origin, so a persisted theme toggle (or the
  // collapsed sidebar) from the previous page would leak into the next —
  // clear before every page runs (about:blank between groups has no storage).
  await page.evaluateOnNewDocument(() => {
    try {
      localStorage.clear();
    } catch { /* about:blank */ }
  });
  return page;
}

/**
 * Moves the tab to a component's page, unless it is already there — then
 * nothing reloads, so a step can build on the state the previous one left.
 */
export async function go(page: Page, name: string): Promise<void> {
  const url = `file://${root}/${fileOf(name)}`;
  if (page.url() === url) return;
  await page.goto(url, { waitUntil: "networkidle0", timeout: 30000 });
}

/* ============================================================================
 * Review round 3 (2026-12-25). One block per area, each in a region of its
 * own. `r3At` opens a component's page in a tab of its own and closes it,
 * so a media emulation (touch, print, reduced motion, scripting off) never
 * leaks into the next check; `r3Page` does the same for any other demo
 * page. CATALOGUE_BLOCK=review3A runs one block alone (no render pass).
 * ========================================================================== */
type R3Open = {
  width?: number;
  height?: number;
  rtl?: boolean;
  reduced?: boolean;
  js?: boolean;
  print?: boolean;
  touch?: boolean;
  scheme?: "light" | "dark";
  /** No transitions: the state under test, not a frame of the way to it. */
  still?: boolean;
};
async function r3Open(path: string, opts: R3Open, measure: (p: Page) => Promise<void>, where: string): Promise<void> {
  const p = await browser.newPage();
  await p.emulateMediaFeatures([
    { name: "prefers-reduced-motion", value: opts.reduced ? "reduce" : "no-preference" },
    { name: "prefers-color-scheme", value: opts.scheme ?? "light" },
  ]);
  await p.setViewport({ width: opts.width ?? 1280, height: opts.height ?? 900, hasTouch: !!opts.touch });
  if (opts.js === false) await p.setJavaScriptEnabled(false);
  if (opts.print) await p.emulateMediaType("print");
  p.on("pageerror", (e) => fail(`${path} (${where}): pageerror: ${e}`));
  p.on("dialog", (d) => d.accept().catch(() => {}));
  // file:// pages share one localStorage: start from the defaults.
  await p.evaluateOnNewDocument(() => {
    try {
      localStorage.clear();
    } catch { /* about:blank */ }
  });
  await p.goto(`file://${root}/${path}`, { waitUntil: "networkidle0", timeout: 30000 });
  await p.bringToFront();
  if (opts.still) await p.addStyleTag({ content: "*, *::before, *::after { transition: none !important; }" });
  if (opts.rtl) await p.evaluate(() => document.documentElement.setAttribute("dir", "rtl"));
  await measure(p).catch((e) => fail(`${where}: ${path} threw: ${e}`));
  await p.close();
}
/** A component's page (`demo/components/<name>.html`). Runs only in that component's own group. */
export async function r3At(
  group: string,
  name: string,
  opts: R3Open,
  measure: (p: Page) => Promise<void>,
): Promise<void> {
  if (entries.find((e) => e.name === name)?.group !== group) return;
  await r3Open(fileOf(name), opts, measure, `${group}, review round 3`);
}
/** Any other demo page (`admin/tables.html`, `frames/sidebar.html`). Runs when the loop is on `when`. */
export async function r3Page(
  group: string,
  when: string,
  path: string,
  opts: R3Open,
  measure: (p: Page) => Promise<void>,
): Promise<void> {
  if (group !== when) return;
  await r3Open(path, opts, measure, `${group}, review round 3`);
}
/** `TEST_TIMINGS=1`: one `TIME <group> <block> <ms>` line per block, with the checks it ran. */
export const timing = (group: string, block: string, since: number, checks: number) => {
  if (getEnv().TEST_TIMINGS === "1") console.log(`TIME ${group} ${block} ${Date.now() - since} (${checks} checks)`);
};
/**
 * A Chrome for each lane. The tabs of one Chrome share the process that draws them and hands out their input, so a
 * heavy page in one lane held up every other by a second and more, with cores to spare: a hover or a flick came late,
 * and what lasts a moment was over before it was read.
 */
export const laneBrowsers: Browser[] = [browser];
export const laneBrowser = async (lane: number): Promise<Browser> => laneBrowsers[lane] ??= await launch();
/**
 * CATALOGUE_BLOCK=review3A (or any block's name: tokenFields, issueAsks, …) runs that block alone, for
 * every wanted group. The steps of inline.ts have no name to run by.
 */
export const onlyBlock = (getEnv().CATALOGUE_BLOCK ?? "").trim();
// CATALOGUE_GROUPS=forms,data runs only those groups (a debugging aid; CI runs all).
const onlyGroups = (getEnv().CATALOGUE_GROUPS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
export const wanted = (group: string) => !onlyGroups.length || onlyGroups.includes(group);

/** `root`: attributes for `<html>`, as the server would render them. `page`: a tab to use again, with what it stored. */
export type At = { width?: number; height?: number; touch?: boolean; engine?: boolean; root?: string; page?: Page };

/** A page of its own holding only `body`, with the built bundle. */
export async function bare(body: Html, at: At = {}): Promise<Page> {
  const p = at.page ?? await browser.newPage();
  await p.emulateMediaFeatures([
    { name: "prefers-color-scheme", value: "light" },
    { name: "prefers-reduced-motion", value: "no-preference" },
  ]);
  const { width = 1280, height = 800, touch = false } = at;
  await p.setViewport({ width, height, hasTouch: touch, isMobile: touch });
  if (!at.page) p.on("pageerror", (e) => fail(`a page of its own: pageerror: ${e}`));
  // A page of the demo gives the document its file:// address; its own content goes.
  await p.goto(`file://${root}/components/separator.html`, { waitUntil: "domcontentloaded" });
  await p.setContent(
    `<!doctype html><html lang="en" ${at.root ?? ""}><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <link rel="stylesheet" href="../../dist/ui.css">${at.engine ? render(ChartScript()) : ""}
    <script defer src="../../dist/ui.js"></script></head><body>${render(body)}</body></html>`,
    { waitUntil: "load" },
  );
  await p.waitForFunction(() => document.documentElement.classList.contains("js"));
  await pause(100);
  return p;
}
