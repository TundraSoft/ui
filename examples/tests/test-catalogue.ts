/// <reference lib="dom" />
/**
 * The catalogue — one demo page per component (demo/components/<name>.html,
 * built by examples/pages/build-demo.ts) — three ways:
 *
 * 1. Coverage, statically: every `export function` in components/ and
 *    every literal of every declared variant/size/tone/status union is
 *    referenced by examples/shared/catalogue.ts (+ charts.ts / data.ts).
 *    Add a component or a variant without cataloguing it and this fails.
 * 2. Every component page renders: its catalogued cases are all present and
 *    non-empty, every chart drew, no console/page errors, no inline
 *    styles, no horizontal overflow, and the dark toggle changes the
 *    canvas.
 * 3. Behaviour, per group (each step moves to the page it drives): slider sync, combobox keyboard, inline date
 *    picker, OTP, dropzone (forms); data-table selection + bulk bar +
 *    sticky header (data); command palette (navigation); popover
 *    (actions); and the theme switcher — each theme's computed body
 *    background, light and dark, through the site header's theme switch.
 */
import { ensureDir, readDir, readTextFile, realPath, writeFile, writeTextFile } from "@tundralibs/compat/file";
import { exit, getEnv } from "@tundralibs/compat/runtime";
import type { KeyInput, Page } from "puppeteer-core";
import { catalogue, catalogueGroups } from "../shared/catalogue.ts";
import { applyRowOp, rowOpFrom, rowsFrom } from "../../shared/compose.ts";
import { iconNames } from "../../shared/icons.ts";
import { closeIsolated, isBlockedRequest, isNetworkNoise, isolatedPage, launch, pool } from "./browser.ts";

const issues: string[] = [];
const fail = (s: string) => issues.push(s);
const check = (cond: unknown, s: string) => {
  if (!cond) fail(s);
};
// 260ms: longer than an exit animation (--duration-exit 150ms), so a
// "closed" check after a close never races the panel on its way out.
const pause = (ms = 260) => new Promise((r) => setTimeout(r, ms));

/* ---------------------------------------------------------- coverage */
const splitSources = await Promise.all(
  (await Array.fromAsync(readDir("examples/shared/catalogue", { includeDirs: false, exts: [".ts"] })))
    .map((e) => `examples/shared/catalogue/${e.name}`).sort().map((path) => readTextFile(path)),
);
const source = (await readTextFile("examples/shared/catalogue.ts")) +
  (await readTextFile("examples/shared/charts.ts")) +
  (await readTextFile("examples/shared/data.ts")) + splitSources.join("\n");
const entries = catalogue();
const catalogued = new Set(entries.map((e) => e.name));
const unionNames =
  /^export type ([A-Za-z]+(?:Variant|Size|Tone|Status|Orientation|Tag|Ratio|Type|Width|Mode|Span))\s*=\s*([^;]+);/gm;

for await (const dir of readDir("components", { includeFiles: false })) {
  const path = `components/${dir.name}/${dir.name}.ts`;
  let src: string;
  try {
    src = await readTextFile(path);
  } catch {
    continue; // css-only component (error-page)
  }
  if (!catalogued.has(dir.name)) fail(`coverage: components/${dir.name} has no catalogue entry`);
  for (const fn of src.matchAll(/^export function ([A-Z][A-Za-z]*)\(/gm)) {
    if (fn[1] === "ChartScript") continue; // the engine loader, not a component
    if (!new RegExp(`\\b${fn[1]}\\(`).test(source)) {
      fail(`coverage: ${dir.name}/${fn[1]}() is never rendered by the catalogue`);
    }
  }
  for (const u of src.matchAll(unionNames)) {
    for (const lit of [...u[2].matchAll(/"([a-zA-Z0-9-]+)"/g)].map((m) => m[1])) {
      // As a string literal, or as an object key (`chartSamples` keys types).
      if (!new RegExp(`"${lit}"|\\b${lit}\\s*:`).test(source)) {
        fail(`coverage: ${dir.name}.${u[1]} value "${lit}" is never used by the catalogue`);
      }
    }
  }
}

/* ------------------------------------------------- inline whitespace */
{
  // Inline components sit in running text and in rows of their own kind:
  // whitespace around their markup renders as a gap (shared/inline.ts).
  const { render } = await import("@tundralibs/rapid/ui");
  const { Avatar, AvatarGroup } = await import("../../components/avatar/avatar.ts");
  const { Badge, Chip } = await import("../../components/badge/badge.ts");
  const { Button, ButtonGroup, CopyButton } = await import("../../components/button/button.ts");
  const { InfoTip, Tooltip } = await import("../../components/tooltip/tooltip.ts");
  const { Meter, Progress, ProgressRing, Spinner } = await import("../../components/progress/progress.ts");
  const { Switch } = await import("../../components/switch/switch.ts");
  const { LiveStatus } = await import("../../components/live-status/live-status.ts");
  const { RollingNumber } = await import("../../components/rolling-number/rolling-number.ts");
  const { NotificationBell } = await import("../../components/notification-bell/notification-bell.ts");
  const { LikeButton } = await import("../../components/like-button/like-button.ts");
  const { Icon } = await import("../../shared/icons.ts");
  const inlines = {
    Avatar: Avatar({ initials: "AB" }),
    AvatarGroup: AvatarGroup({ avatars: [] }),
    Badge: Badge({ label: "x" }),
    Chip: Chip({ label: "x" }),
    Button: Button({ label: "x" }),
    ButtonLink: Button({ label: "x", href: "#" }),
    ButtonGroup: ButtonGroup({ buttons: [] }),
    CopyButton: CopyButton({ value: "x" }),
    Tooltip: Tooltip({ id: "t", trigger: "x", content: "y" }),
    Progress: Progress({ value: 1 }),
    ProgressField: Progress({ value: 1, label: "x", showValue: true }),
    ProgressInline: Progress({ value: 1, showValue: true, inline: true }),
    ProgressRing: ProgressRing({ value: 1, label: "x", showValue: true }),
    Meter: Meter({ value: 1 }),
    MeterField: Meter({ value: 1, label: "x", showValue: true }),
    Spinner: Spinner(),
    Switch: Switch({ label: "x" }),
    RollingNumber: RollingNumber({ value: 1 }),
    NotificationBell: NotificationBell({ count: 1 }),
    NotificationBellBare: NotificationBell({ count: 1, bare: true }),
    LikeButton: LikeButton({ id: "l", count: 1 }),
    InfoTip: InfoTip({ id: "i", content: "x" }),
    LiveStatus: LiveStatus({ variant: "inline" }),
    LiveStatusBar: LiveStatus(),
    Icon: Icon("x"),
  };
  for (const [name, markup] of Object.entries(inlines)) {
    const text = render(markup);
    if (text !== text.trim()) fail(`inline: ${name}() emits whitespace around its markup`);
  }
  const tip = render(Tooltip({ id: "t2", trigger: "x", content: "y", attrs: { class: "own" } }));
  if (!/^<span class="tooltip own"/.test(tip)) fail(`inline: Tooltip does not merge attrs.class (${tip.slice(0, 40)})`);
}

/* --------------------------------------------- chart: JSON-only options */
{
  // A function in Chart options cannot reach the page (JSON); Chart says so
  // on the server, naming the path, instead of the chart silently losing it.
  const { render } = await import("@tundralibs/rapid/ui");
  const { Chart } = await import("../../components/chart/chart.ts");
  const warns: string[] = [];
  const warn = console.warn;
  console.warn = (...args: unknown[]) => void warns.push(args.join(" "));
  const out = render(
    Chart({
      id: "fn-probe",
      type: "line",
      series: [{ data: [1, 2] }],
      format: "currency:EUR",
      options: { yaxis: { labels: { formatter: (v: number) => `$${v}` } } },
    }),
  );
  console.warn = warn;
  check(
    warns.some((w) => w.includes("fn-probe options.yaxis.labels.formatter")),
    `chart: a function in options is not reported (${warns})`,
  );
  check(/data-chart-format="[^"]*currency:EUR/.test(out), "chart: format does not reach data-chart-format");
}

/* ------------------------------------------------------------ sprite */
{
  const sprite = await readTextFile("dist/icons.svg");
  const missing = iconNames.filter((n) => !sprite.includes(`<symbol id="icon-${n}"`));
  check(missing.length === 0, `sprite: dist/icons.svg lacks ${missing.join(", ")}`);
}

/* ------------------------------------------------------------ render */
const outDir = ".test-output/catalogue";
await ensureDir(outDir);
const root = await realPath("demo");
const browser = await launch();

/* ------------------------------------------------------------- axe */
// axe-core runs once per catalogue page, on the untouched light render,
// WCAG 2.0/2.1 A + AA. serious and critical violations fail the suite
// unless examples/tests/axe-allowlist.json names the rule + a selector
// pattern with a reason — an allowlist entry is a known gap with an owner,
// never a way to make the suite quiet.
const axeSource = await readTextFile(decodeURIComponent(new URL(import.meta.resolve("axe-core/axe.min.js")).pathname));
type AxeAllow = { rule: string; target: string; reason: string };
const axeAllow: AxeAllow[] = JSON.parse(await readTextFile("examples/tests/axe-allowlist.json"));
const axeAllowed = (rule: string, target: string) =>
  axeAllow.find((a) => a.rule === rule && new RegExp(a.target).test(target));
type AxeViolation = { id: string; impact: string; help: string; nodes: { target: string[] }[] };

async function axePass(page: Page, file: string): Promise<void> {
  await page.addScriptTag({ content: axeSource });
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
const axeReport: Record<string, AxeViolation[]> = {};

/** A component's page, from the demo root: every component has one (demo/components/<name>.html). */
const fileOf = (name: string) => `components/${name}.html`;

/**
 * A tab the suite drives; listeners report against whichever page it is on.
 * `isolated` gives it a browser context of its own (the render loop runs
 * several at once, and file:// pages otherwise share one localStorage).
 */
async function openPage(isolated = false): Promise<Page> {
  const page = isolated ? await isolatedPage(browser) : await browser.newPage();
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
async function go(page: Page, name: string): Promise<void> {
  const url = `file://${root}/${fileOf(name)}`;
  if (page.url() === url) return;
  await page.goto(url, { waitUntil: "networkidle0", timeout: 30000 });
}

/**
 * The fixes from the Outsmart Markets rebuild and the Brevily asks
 * (issues #63–#72, 2026-10-19): page rules a host cannot override,
 * data-theme-default, the search InputIcon, a Segmented that scrolls
 * inside itself, the accordion's type, chart number formats, Slider
 * showValue, Navbar menuActions, Switch state words and the consent
 * banner. One block per page.
 */
async function outsmartFixes(page: Page, group: string): Promise<void> {
  /** A new tab on a component's page, its storage holding exactly `seed`. */
  const fresh = async (name: string, seed?: Record<string, string>, width = 1280) => {
    const file = fileOf(name);
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width, height: 800 });
    p.on("pageerror", (e) => fail(`${file} (fresh): pageerror: ${e}`));
    await p.evaluateOnNewDocument((seed) => {
      localStorage.clear();
      for (const [k, v] of Object.entries(seed ?? {})) localStorage.setItem(k, v);
    }, seed ?? {});
    await p.goto(`file://${root}/${file}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };

  if (group === "forms") {
    await go(page, "input");
    // #66: the glyph paints above the search control's .input-clear wrapper.
    // Hit-testing follows paint order, so let the glyph take the hit for a
    // moment and ask what is on top at its centre.
    const glyph = await page.$eval("#cat-input-icon-search", (host) => {
      host.scrollIntoView({ block: "center", behavior: "instant" });
      const g = host.querySelector(".input-icon__glyph") as HTMLElement;
      g.style.pointerEvents = "auto";
      const r = g.getBoundingClientRect();
      const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      g.style.pointerEvents = "";
      const clear = host.querySelector(".input-clear")!.getBoundingClientRect();
      return {
        onTop: !!at && g.contains(at),
        cls: host.className,
        fill: clear.width / host.getBoundingClientRect().width,
      };
    });
    check(glyph.onTop, "forms: the search InputIcon's glyph is painted under the clear-button wrapper");
    check(glyph.fill > 0.99, `forms: the search InputIcon's control does not fill the row (${glyph.fill.toFixed(2)})`);
    check(glyph.cls === "input-icon cat-own-class", `forms: InputIcon does not merge attrs.class (${glyph.cls})`);

    await go(page, "segmented");
    // #67: as wide as its options inside a FormField, not the field.
    const segWide = await page.$eval("#cat-seg-long", (el) => {
      const seg = el.closest(".segmented")!;
      return {
        seg: seg.getBoundingClientRect().width,
        field: seg.closest(".form-field")!.getBoundingClientRect().width,
      };
    });
    check(segWide.seg < segWide.field - 1, `forms: Segmented stretches to its FormField (${JSON.stringify(segWide)})`);

    await go(page, "slider");
    // #72: Slider showValue — a value without a label of its own.
    const slider = await page.$eval("#cat-sl-field", (input) => {
      const root = input.closest(".slider")!;
      const out = root.querySelector(".slider__value")!;
      const before = out.textContent;
      (input as HTMLInputElement).value = "250";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      const head = out.parentElement!.getBoundingClientRect();
      const o = out.getBoundingClientRect();
      return {
        label: !!root.querySelector(".slider__label"),
        before,
        after: out.textContent,
        end: head.right - o.right,
      };
    });
    check(!slider.label, "forms: Slider showValue renders a label of its own");
    check(
      slider.before === "150 shares" && slider.after === "250 shares",
      `forms: Slider showValue output (${slider.before} → ${slider.after})`,
    );
    check(Math.abs(slider.end) < 1, `forms: Slider showValue output is not at the row's end (${slider.end}px)`);

    await go(page, "switch");
    // #64: the state word follows the checkbox, with no script.
    const word = (id: string) => page.$eval(`#${id}`, (el) => (el.closest("label") as HTMLElement).innerText.trim());
    const wordBefore = await word("cat-sw-state");
    await page.$eval("#cat-sw-state", (el) => (el as HTMLInputElement).click());
    const wordAfter = await word("cat-sw-state");
    check(
      wordBefore === "Off" && wordAfter === "On",
      `forms: Switch labels did not follow (${wordBefore} → ${wordAfter})`,
    );
    const labelled = await page.$eval("#cat-sw-state-label", (el) => {
      const label = el.closest("label")!;
      return {
        name: label.querySelector(".switch__label")!.firstChild?.textContent,
        text: (label.querySelector(".switch__states") as HTMLElement).innerText.trim(),
        hidden: label.querySelector(".switch__states")!.getAttribute("aria-hidden"),
      };
    });
    check(
      labelled.name === "Profile" && labelled.text === "Shown" && labelled.hidden === "true",
      `forms: Switch label + labels (${JSON.stringify(labelled)})`,
    );

    // #67 on a phone: scrolls inside, never widens the page; the thumb
    // stays on the checked option however far the control is scrolled.
    const phone = await fresh("segmented", undefined, 375);
    const thumb = () =>
      phone.$eval("#cat-seg-long", (el) => {
        const seg = el.closest(".segmented") as HTMLElement;
        const label = seg.querySelector(".segmented__input:checked + .segmented__label")!.getBoundingClientRect();
        const r = seg.getBoundingClientRect();
        const x = parseFloat(getComputedStyle(seg).getPropertyValue("--segmented-x"));
        const left = r.left + seg.clientLeft + 3 + x - seg.scrollLeft;
        return {
          scrolls: seg.scrollWidth > seg.clientWidth,
          off: Math.abs(left - label.left),
          shown: label.left >= r.left - 1 && label.right <= r.right + 1,
          page: document.documentElement.scrollWidth - innerWidth,
        };
      });
    const atLoad = await thumb();
    check(atLoad.page <= 0, `forms@375: a long Segmented widens the page by ${atLoad.page}px`);
    check(atLoad.scrolls, "forms@375: the long Segmented does not scroll inside itself");
    check(
      atLoad.shown && atLoad.off < 1,
      `forms@375: Segmented thumb/checked option at load (${JSON.stringify(atLoad)})`,
    );
    for (const value of ["conservative", "custom"]) {
      await phone.$eval(`#cat-seg-long input[value="${value}"]`, (el) => (el as HTMLInputElement).click());
      await pause(350);
      const after = await thumb();
      check(
        after.shown && after.off < 1,
        `forms@375: Segmented thumb after picking ${value} (${JSON.stringify(after)})`,
      );
    }
    await phone.close();
  }

  if (group === "cards") {
    await go(page, "collapsible");
    // #70: an accordion row reads at body size, not h3 size.
    const acc = await page.$eval("#cat-acc .collapsible__trigger", (t) => {
      const cs = getComputedStyle(t);
      const body = getComputedStyle(t.closest(".collapsible")!);
      return { size: cs.fontSize, body: body.fontSize, family: cs.fontFamily === body.fontFamily };
    });
    check(
      acc.size === acc.body && acc.family,
      `cards: accordion trigger type is not the body's (${JSON.stringify(acc)})`,
    );

    // #65: a host's unlayered page defaults (an embedding frame's) placed
    // ahead of the bundle must not beat the library's page rules.
    const host = await fresh("card");
    const page65 = await host.evaluate(() => {
      const style = document.createElement("style");
      style.textContent =
        'body{margin:0;padding:0;font:14px "Host Sans",serif;background:#fff;color:#000}:root{color-scheme:light}';
      document.head.prepend(style);
      document.documentElement.dataset.theme = "dark";
      const root = getComputedStyle(document.documentElement);
      const probe = document.createElement("span");
      probe.style.color = "var(--color-text)";
      probe.style.backgroundColor = "var(--color-canvas)";
      document.body.append(probe);
      const want = getComputedStyle(probe);
      const body = getComputedStyle(document.body);
      const title = getComputedStyle(document.querySelector(".card__title")!);
      const out = {
        color: body.color === want.color,
        bg: body.backgroundColor === want.backgroundColor,
        font: body.fontFamily === root.fontFamily && !/Host Sans/.test(body.fontFamily),
        size: body.fontSize !== "14px",
        title: title.color !== "rgb(0, 0, 0)",
        scheme: root.colorScheme,
      };
      probe.remove();
      return out;
    });
    check(
      page65.color && page65.bg && page65.font && page65.size && page65.title && page65.scheme === "dark",
      `cards: a host's unlayered page defaults beat the library's page rules (${JSON.stringify(page65)})`,
    );
    await host.close();

    // #72: data-theme-default — the site's default replaces the system's,
    // in CSS (no script needed) and for the toggle's first click.
    const def = await fresh("card");
    const bgs = await def.evaluate(() => {
      const root = document.documentElement;
      const bg = () => getComputedStyle(document.body).backgroundColor;
      const light = bg();
      root.dataset.theme = "dark";
      const dark = bg();
      delete root.dataset.theme;
      root.dataset.themeDefault = "dark";
      return { light, dark, byDefault: bg(), scheme: getComputedStyle(root).colorScheme };
    });
    check(
      bgs.byDefault === bgs.dark && bgs.dark !== bgs.light && bgs.scheme === "dark",
      `cards: data-theme-default="dark" does not paint dark (${JSON.stringify(bgs)})`,
    );
    await def.click("[data-theme-toggle]");
    await pause(300);
    const flipped = await def.evaluate(() => ({
      theme: document.documentElement.dataset.theme,
      stored: localStorage.getItem("ui-theme"),
    }));
    check(
      flipped.theme === "light" && flipped.stored === "light",
      `cards: the toggle's first click under data-theme-default="dark" (${JSON.stringify(flipped)})`,
    );
    await def.close();
  }

  if (group === "charts") {
    await go(page, "chart");
    // #71: number formats as data. Labels carry a <title> twin, so read the
    // first text node's tspan.
    const labels = (sel: string) =>
      page.$$eval(sel, (els) => els.map((e) => e.querySelector("tspan")?.textContent ?? e.textContent ?? ""));
    const y = await labels("#cat-chart-format .apexcharts-yaxis-label");
    check(
      y.length > 0 && y.every((t) => /^\$\d{1,3}(,\d{3})*\.\d{2}$/.test(t)),
      `charts: currency:USD y labels (${y})`,
    );
    const x = await page.$$eval("#cat-chart-format .apexcharts-xaxis-label", (els) => ({
      n: els.filter((e) => e.textContent).length,
      rotated: els.some((e) => /rotate\(-/.test(e.getAttribute("transform") ?? "")),
    }));
    check(
      x.n > 1 && x.n < 30 && !x.rotated,
      `charts: a long category axis is not thinned and level (${JSON.stringify(x)})`,
    );
    const h = await labels("#cat-chart-hformat .apexcharts-xaxis-label");
    check(h.length > 0 && h.every((t) => / ms$/.test(t)), `charts: horizontal bar value axis unit:millisecond (${h})`);
    const sx = await labels("#cat-chart-xformat .apexcharts-xaxis-label");
    check(sx.some((t) => /K$/.test(t)), `charts: scatter xFormat compact (${sx})`);
    const sy = await labels("#cat-chart-xformat .apexcharts-yaxis-label");
    check(sy.length > 0 && sy.every((t) => / sh$/.test(t)), `charts: object format with suffix (${sy})`);
    const iy = await labels("#cat-chart-iformat .apexcharts-yaxis-label");
    check(iy.length > 0 && iy.every((t) => /^\d{1,3}(,\d{3})*$/.test(t)), `charts: integer y labels (${iy})`);
    const cy = await labels("#cat-chart-cformat .apexcharts-yaxis-label");
    check(cy.some((t) => /M$/.test(t)), `charts: compact y labels (${cy})`);
    const pie = await labels(
      "#cat-chart-pformat .apexcharts-datalabel-value, #cat-chart-pformat .apexcharts-datalabels text",
    );
    check(pie.some((t) => /%$/.test(t)), `charts: donut percent (${pie})`);
    // The default value format: no axis on the page prints a float tail.
    const tails = await page.$$eval(
      ".apexcharts-yaxis-label, .apexcharts-xaxis-label",
      (els) => els.map((e) => e.textContent ?? "").filter((t) => /\.\d{4,}/.test(t)),
    );
    check(tails.length === 0, `charts: axis labels with float tails (${tails.slice(0, 3)})`);
  }

  if (group === "navigation") {
    await go(page, "navbar");
    // #72: Navbar menuActions — the phone menu carries what the bar drops.
    const bar = await page.$eval("#cat-nav-menu", (n) => ({
      menu: getComputedStyle(n.querySelector(".navbar__menu-actions")!).display,
      twin: getComputedStyle(n.querySelector(".navbar__actions .hide-md")!).display,
      wrap: getComputedStyle(n.querySelector(".navbar__link")!).whiteSpace,
    }));
    check(
      bar.menu === "none" && bar.twin !== "none" && bar.wrap === "nowrap",
      `navigation@1280: menuActions / hide-md / nowrap links (${JSON.stringify(bar)})`,
    );
    const phone = await fresh("navbar", undefined, 375);
    const state = () =>
      phone.$eval("#cat-nav-menu", (n) => ({
        menu: (n.querySelector(".navbar__menu-actions") as HTMLElement).offsetParent !== null,
        twin: getComputedStyle(n.querySelector(".navbar__actions .hide-md")!).display,
        page: document.documentElement.scrollWidth - innerWidth,
      }));
    const closed = await state();
    await phone.$eval("#cat-nav-menu .navbar__toggle", (el) => (el as HTMLElement).click());
    await pause();
    const open = await state();
    check(
      !closed.menu && open.menu && open.twin === "none" && open.page <= 0,
      `navigation@375: menuActions in the phone menu (${JSON.stringify({ closed, open })})`,
    );
    await phone.close();
  }

  if (group === "feedback") {
    // #63: the consent banner. Every check starts from a page whose
    // storage holds exactly the seed.
    type Consent = { hidden: boolean; sample: number; stored: string | null; focus: string; events: string[] };
    const consent = (p: Page) =>
      p.evaluate(() => {
        const w = globalThis as unknown as { consentSample?: number; __consent?: string[] };
        return {
          hidden: (document.getElementById("cat-consent-banner") as HTMLElement).hidden,
          sample: w.consentSample ?? 0,
          stored: localStorage.getItem("cat-consent"),
          focus: (document.activeElement as HTMLElement | null)?.textContent?.trim() ?? "",
          events: w.__consent ?? [],
        };
      }) as Promise<Consent>;
    const listen = (p: Page) =>
      p.evaluate(() => {
        const w = globalThis as unknown as { __consent: string[]; gtag: unknown; clarity: unknown };
        w.__consent = [];
        document.addEventListener("consent:change", (e) => w.__consent.push((e as CustomEvent).detail.state));
        w.gtag = (...a: unknown[]) => w.__consent.push(`gtag:${JSON.stringify(a)}`);
        w.clarity = (...a: unknown[]) => w.__consent.push(`clarity:${JSON.stringify(a)}`);
      });

    const first = await fresh("consent");
    await listen(first);
    const asked = await consent(first);
    check(
      !asked.hidden && asked.sample === 0,
      `feedback: a first visit is asked, nothing loads (${JSON.stringify(asked)})`,
    );
    await first.$eval("#cat-consent-banner [data-consent-accept]", (el) => (el as HTMLElement).click());
    await pause();
    const accepted = await consent(first);
    check(
      accepted.hidden && accepted.sample === 1 && accepted.stored === "granted" && accepted.events.includes("granted"),
      `feedback: Accept stores granted, loads the loader once, fires consent:change (${JSON.stringify(accepted)})`,
    );
    const loader = await first.$eval('script[src$="consent-sample.js"]', (s) => s.getAttribute("data-id"));
    check(loader === "sample", `feedback: the loader carries its attrs (${loader})`);
    await first.$eval("[data-consent-open]", (el) => (el as HTMLElement).click());
    await pause();
    const reopened = await consent(first);
    check(
      !reopened.hidden && reopened.focus === "Accept",
      `feedback: data-consent-open shows the banner with focus on its first button (${JSON.stringify(reopened)})`,
    );
    await first.$eval("#cat-consent-banner [data-consent-reject]", (el) => (el as HTMLElement).click());
    await pause();
    const rejected = await consent(first);
    check(
      rejected.hidden && rejected.stored === "denied" && rejected.focus === "Cookie settings" &&
        rejected.events.includes('gtag:["consent","update",{"analytics_storage":"denied"}]') &&
        rejected.events.includes('clarity:["consent",false]') && rejected.events.at(-1) === "denied",
      `feedback: Reject stores denied, withdraws, returns focus (${JSON.stringify(rejected)})`,
    );
    await first.close();

    const granted = await fresh("consent", { "cat-consent": "granted" });
    const later = await consent(granted);
    check(
      later.hidden && later.sample === 1,
      `feedback: a later visit after Accept loads without asking (${JSON.stringify(later)})`,
    );
    await granted.close();
    const denied = await fresh("consent", { "cat-consent": "denied" });
    const no = await consent(denied);
    check(
      no.hidden && no.sample === 0,
      `feedback: a later visit after Reject neither asks nor loads (${JSON.stringify(no)})`,
    );
    await denied.close();
  }
}

/**
 * Found designing Brevily's website and console on 0.25.0: a sideways
 * ScrollArea must not trap a vertical wheel, ScrollSpy must read the
 * resolved scroll padding (a theme's calc() token parsed to 0), and an
 * end/start Sheet must be a bottom sheet on a phone.
 */
async function brevilyDesignFixes(group: string): Promise<void> {
  const open = async (name: string, width: number) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width, height: 800 });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (brevily): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };

  if (group === "data") {
    // DataTable pinEnd: the last column stays at the box's end, on an opaque
    // ground in every row state and both themes, and the keyboard gets there.
    const t = await open("data-table", 1280);
    const pinnedState = (tableId: string) =>
      t.$eval(`#${tableId}`, (table) => {
        const box = table.querySelector<HTMLElement>(".data-table__scroll")!;
        box.scrollLeft = 300;
        const boxRight = box.getBoundingClientRect().left + box.clientWidth;
        const cells = [
          table.querySelector("thead th:last-child")!,
          table.querySelector(".data-table__row > td:last-child")!,
        ];
        return {
          overflow: box.scrollWidth > box.clientWidth,
          scrolled: box.scrollLeft,
          tabindex: box.getAttribute("tabindex"),
          name: box.getAttribute("aria-label"),
          cells: cells.map((cell) => {
            const rect = cell.getBoundingClientRect();
            const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
            // A selection's bulk bar covers the header row by design.
            return {
              right: Math.round(rect.right - boxRight),
              own: !!hit?.closest(".data-table__bulk") || cell.contains(hit),
            };
          }),
        };
      });
    await t.$eval("#cat-dt-pin", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    for (const id of ["cat-dt-pin", "cat-dt-pin-last"]) {
      await t.$eval(`#${id}`, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      const state = await pinnedState(id);
      check(state.overflow && state.scrolled > 0, `data: #${id} does not scroll sideways (${JSON.stringify(state)})`);
      check(state.tabindex === "0" && !!state.name, `data: #${id}'s scroll box is not a named tab stop`);
      for (const cell of state.cells) {
        check(cell.right === 0 && cell.own, `data: #${id}'s last column is not pinned (${JSON.stringify(cell)})`);
      }
    }
    // Row states, both themes: opaque, and the edge differs from the ground.
    const ground = (selector: string) =>
      t.$eval(selector, (cell) => {
        const style = getComputedStyle(cell);
        return {
          bg: style.backgroundColor,
          edge: style.borderInlineStartColor,
          width: parseFloat(style.borderInlineStartWidth),
        };
      });
    const opaque = (colour: string) => colour !== "transparent" && !/\/ 0|, 0\)$|\/ 0\.\d+\)$/.test(colour);
    const lastIn = (key: string) => `#cat-dt-pin [data-row-key="${key}"] > td:last-child`;
    for (const theme of ["light", "dark"]) {
      await t.evaluate((name) => {
        document.documentElement.dataset.theme = name;
      }, theme);
      await pause(350);
      await t.mouse.move(0, 0);
      const states: Record<string, { bg: string; edge: string; width: number }> = {
        header: await ground("#cat-dt-pin thead th:last-child"),
        plain: await ground(lastIn("1")),
        selected: await ground(lastIn("2")),
      };
      await t.hover(`#cat-dt-pin [data-row-key="1"] > td:nth-child(3)`);
      await pause(100);
      states.hover = await ground(lastIn("1"));
      for (const [name, value] of Object.entries(states)) {
        check(opaque(value.bg), `data: pinned ${name} cell is see-through in ${theme}: ${value.bg}`);
        check(value.width > 0 && value.edge !== value.bg, `data: pinned ${name} cell has no edge in ${theme}`);
      }
      check(states.plain.bg !== states.selected.bg, `data: a selected row's pinned cell ignores the tint in ${theme}`);
      check(states.plain.bg !== states.hover.bg, `data: a hovered row's pinned cell ignores the hover in ${theme}`);
    }
    await t.evaluate(() => {
      delete document.documentElement.dataset.theme;
    });
    // Keyboard: Tab into the box, arrows scroll it, a link scrolled under the
    // pinned cell comes clear on focus, the row's actions are in the order.
    await t.$eval("#cat-dt-pin .data-table__scroll", (box) => {
      box.scrollLeft = 0;
      const before = box.closest(".data-table")!.querySelector<HTMLElement>(".data-table__title");
      before?.setAttribute("tabindex", "-1");
      before?.focus();
    });
    await t.keyboard.press("Tab");
    const stop = await t.evaluate(() => document.activeElement?.classList.contains("data-table__scroll"));
    check(!!stop, "data: Tab does not reach the pinEnd scroll box");
    const outline = await t.$eval("#cat-dt-pin .data-table__scroll", (el) => getComputedStyle(el).outlineStyle);
    check(outline === "solid", `data: the focused scroll box has no ring (${outline})`);
    await t.keyboard.press("ArrowRight");
    await pause(300);
    const arrowed = await t.$eval("#cat-dt-pin .data-table__scroll", (el) => el.scrollLeft);
    check(arrowed > 0, "data: arrow keys do not scroll the pinEnd box");
    const walk: string[] = [];
    for (let i = 0; i < 12; i++) {
      await t.keyboard.press("Tab");
      await pause(250);
      const at = await t.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        const row = el.closest("[data-row-key]");
        if (!row) return { kind: "outside", clear: true };
        const pin = row.querySelector("td:last-child")!;
        const rect = el.getBoundingClientRect();
        const pinned = pin.contains(el);
        return {
          kind: pinned ? "action" : el.tagName,
          clear: pinned || rect.right <= pin.getBoundingClientRect().left + 1,
        };
      });
      walk.push(at.kind);
      check(at.clear, `data: Tab left a ${at.kind} under the pinned cell`);
      if (at.kind === "action") break;
    }
    check(walk.includes("A") && walk.includes("action"), `data: Tab did not walk a row to its actions: ${walk}`);
    // The strip still opens from a pinned kebab, inside the box.
    await t.keyboard.press("Enter");
    await pause(400);
    const strip = await t.evaluate(() => {
      const open = document.querySelector<HTMLElement>("#cat-dt-pin .data-table__row-actions:not([hidden])");
      if (!open) return null;
      const box = open.closest(".data-table__scroll")!.getBoundingClientRect();
      const rect = open.getBoundingClientRect();
      return rect.right <= box.right + 1 && rect.left >= box.left - 1;
    });
    check(strip === true, `data: a pinned row's action strip did not open inside the box (${strip})`);
    await t.keyboard.press("Escape");
    await pause(400);
    // Axe on the pinned tables, with the box scrolled.
    await t.addScriptTag({ content: axeSource });
    const pinAxe = await t.evaluate(async () => {
      // deno-lint-ignore no-explicit-any
      const axe = (globalThis as any).axe;
      const found: string[] = [];
      for (const id of ["cat-dt-pin", "cat-dt-pin-last", "cat-dt-pin-fits"]) {
        const result = await axe.run(`#${id}`, {
          preload: false,
          runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
        });
        // deno-lint-ignore no-explicit-any
        found.push(...result.violations.map((v: any) => `${v.id}: ${v.nodes[0].target}`));
      }
      return found;
    });
    check(pinAxe.length === 0, `data: axe on a pinEnd table: ${pinAxe}`);
    // A table that fits holds no tab stop; a table without the option has none of this.
    const others = await t.evaluate(() => {
      const fits = document.querySelector("#cat-dt-pin-fits .data-table__scroll")!;
      const plain = document.getElementById("cat-dt-1")!;
      return {
        fits: fits.getAttribute("tabindex"),
        plainTab: plain.querySelector(".data-table__scroll")!.getAttribute("tabindex"),
        plainHead: getComputedStyle(plain.querySelector("thead th:last-child")!).insetInlineEnd,
        plainEdge: getComputedStyle(plain.querySelector(".data-table__row > td:last-child")!).borderInlineStartWidth,
      };
    });
    check(others.fits === null, "data: a pinEnd table that fits keeps a dead tab stop");
    check(
      others.plainTab === null && others.plainHead === "auto" && others.plainEdge === "0px",
      `data: a table without pinEnd changed (${JSON.stringify(others)})`,
    );
    // A table that fits draws no edge; rows poking past an uncapped box are not
    // a reason for a tab stop; growing wide brings both back; a capped box that
    // overflows downwards is a tab stop with no edge.
    const fit = await t.evaluate(async () => {
      const box = document.querySelector<HTMLElement>("#cat-dt-pin-fits .data-table__scroll")!;
      const edge = () =>
        getComputedStyle(box.querySelector(".data-table__row > td:last-child")!).borderInlineStartWidth;
      const head = () => getComputedStyle(box.querySelector("thead th:last-child")!).borderInlineStartWidth;
      const settle = () => new Promise((res) => setTimeout(res, 100));
      const state = () => ({ tab: box.getAttribute("tabindex"), edge: edge(), head: head() });
      const fits = state();
      const row = box.querySelector<HTMLElement>(".data-table__row:last-child")!;
      row.style.transform = "translateY(12px)";
      const poked = box.scrollHeight > box.clientHeight + 1;
      document.dispatchEvent(new CustomEvent("rapid:swapped", { detail: { method: "get" } }));
      await settle();
      const rising = state();
      row.style.transform = "";
      const cell = box.querySelector<HTMLElement>(".data-table__row > td:first-child")!;
      const text = cell.textContent;
      cell.textContent = "wide ".repeat(400);
      await settle();
      const grown = state();
      cell.textContent = text;
      await settle();
      const shrunk = state();
      box.style.maxHeight = "40px";
      await settle();
      const capped = state();
      box.style.maxHeight = "";
      return { fits, poked, rising, grown, shrunk, capped };
    });
    check(
      fit.fits.edge === "0px" && fit.fits.head === "0px",
      `data: a pinEnd table that fits draws an edge (${JSON.stringify(fit.fits)})`,
    );
    check(
      fit.poked && fit.rising.tab === null,
      `data: rows rising in gave a fitting table a tab stop (${JSON.stringify(fit)})`,
    );
    check(
      fit.grown.tab === "0" && fit.grown.edge !== "0px",
      `data: a pinEnd table that grew wide has no stop or edge (${JSON.stringify(fit.grown)})`,
    );
    check(
      fit.shrunk.tab === null && fit.shrunk.edge === "0px",
      `data: a pinEnd table that shrank back kept its stop or edge (${JSON.stringify(fit.shrunk)})`,
    );
    check(
      fit.capped.tab === "0" && fit.capped.edge === "0px",
      `data: a capped pinEnd box is wrong (${JSON.stringify(fit.capped)})`,
    );
    await t.close();
    // Without the script nothing is measured: the edge stays, the box stays a stop.
    const plainPage = await browser.newPage();
    await plainPage.setJavaScriptEnabled(false);
    await plainPage.setViewport({ width: 1280, height: 800 });
    await plainPage.goto(`file://${root}/${fileOf("data-table")}`, { waitUntil: "load", timeout: 30000 });
    const noScript = await plainPage.$eval(
      "#cat-dt-pin-fits .data-table__row > td:last-child",
      (cell) => getComputedStyle(cell).borderInlineStartWidth,
    );
    check(noScript !== "0px", "data: without the script a pinEnd table loses its edge");
    await plainPage.close();
    // Floating panels in a sticky cell paint above the header and the next rows.
    const floats = await open("data-table", 1280);
    const painted = (selector: string) =>
      floats.$eval(selector, (el) => {
        const panel = el as HTMLElement;
        const prior = panel.style.pointerEvents;
        panel.style.pointerEvents = "auto"; // a tooltip is pointer-events: none
        const r = panel.getBoundingClientRect();
        let inside = 0;
        let total = 0;
        for (let i = 1; i < 6; i++) {
          for (let j = 1; j < 6; j++) {
            total++;
            const hit = document.elementFromPoint(r.left + r.width * i / 6, r.top + r.height * j / 6);
            if (hit && panel.contains(hit)) inside++;
          }
        }
        panel.style.pointerEvents = prior;
        return `${inside}/${total}`;
      });
    const place = (key: string, where: "middle" | "bottom") =>
      floats.$eval(`#cat-dt-float [data-row-key="${key}"] > td:last-child`, (cell, at) => {
        const r = cell.getBoundingClientRect();
        const target = at === "bottom" ? innerHeight - r.height - 4 : innerHeight / 2;
        scrollBy({ top: r.top - target, behavior: "instant" });
      }, where);
    for (const key of ["1", "3"]) {
      await place(key, "middle");
      await pause(100);
      await floats.hover(`#cat-dt-float [data-row-key="${key}"] .tooltip`);
      await pause(400);
      const bubble = `#cat-dt-float-tip-${key}`;
      const tip = await painted(bubble);
      check(tip === "25/25", `data: a table tooltip on row ${key} is painted over (${tip} of the bubble shows)`);
      const arrow = await floats.$eval(bubble, (el) => getComputedStyle(el).overflow);
      check(arrow === "visible", `data: the tooltip's popover default clips its arrow (overflow ${arrow})`);
      await floats.mouse.move(0, 0);
      await pause(300);
      const gone = await floats.$eval(bubble, (el) => (el as HTMLElement).matches(":popover-open"));
      check(!gone, `data: a table tooltip on row ${key} stayed in the top layer after it left`);
    }
    for (const [key, where] of [["1", "middle"], ["1", "bottom"], ["3", "middle"], ["3", "bottom"]] as const) {
      await place(key, where);
      await pause(100);
      await floats.click(`#cat-dt-float [data-row-key="${key}"] [data-toggle]`);
      await pause(350);
      const menu = `#cat-dt-float-menu-${key} .dropdown__panel`;
      const shown = await painted(menu);
      check(shown === "25/25", `data: a Dropdown on row ${key} (${where}) is painted over (${shown})`);
      const up = await floats.$eval(menu, (el, k) => {
        const row = document.querySelector(`#cat-dt-float [data-row-key="${k}"]`)!;
        return el.getBoundingClientRect().bottom <= row.getBoundingClientRect().top + 1;
      }, key);
      if (where === "bottom") check(up, `data: a Dropdown at the viewport's foot on row ${key} did not open upward`);
      await floats.keyboard.press("Escape");
      await pause(250);
    }
    await floats.close();
    // Every other floating panel in a cell leaves the scroll box while open,
    // follows its trigger, works, and goes back to its own rule when closed.
    const cells = await open("data-table", 1280);
    const panelParts: Record<string, [string, string]> = {
      select: ["[role=combobox]", ".combobox__list"],
      combobox: ["input[role=combobox]", ".combobox__list"],
      datepicker: ["[data-datepicker-trigger]", ".datepicker__panel"],
      timepicker: ["[data-timepicker-toggle]", ".timepicker__list"],
      popover: ["[data-popover-trigger]", ".popover__panel"],
    };
    for (const [kind, [trigger, panel]] of Object.entries(panelParts)) {
      const row = `#cat-dt-panels [data-row-key="${kind}"]`;
      for (const where of ["middle", "bottom"] as const) {
        await cells.$eval(`${row} > td:last-child`, (cell, at) => {
          const r = cell.getBoundingClientRect();
          scrollBy({
            top: r.top - (at === "bottom" ? innerHeight - r.height - 4 : innerHeight / 2),
            behavior: "instant",
          });
        }, where);
        await pause(100);
        await cells.click(`${row} ${trigger}`);
        await pause(400);
        const state = await cells.$eval(`${row} ${panel}`, (el) => {
          const box = el as HTMLElement;
          const r = box.getBoundingClientRect();
          let inside = 0;
          for (let i = 1; i < 6; i++) {
            for (let j = 1; j < 6; j++) {
              const hit = document.elementFromPoint(r.left + r.width * i / 6, r.top + r.height * j / 6);
              if (hit && box.contains(hit)) inside++;
            }
          }
          return {
            hidden: box.hidden,
            position: getComputedStyle(box).position,
            shown: inside,
            inView: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth,
            top: r.top,
          };
        });
        check(
          !state.hidden && state.position === "fixed",
          `data: ${kind} (${where}) did not leave the box (${JSON.stringify(state)})`,
        );
        check(state.shown === 25, `data: ${kind} (${where}) in a cell is covered or clipped (${state.shown}/25)`);
        check(state.inView, `data: ${kind} (${where}) in a cell runs off the viewport`);
        if (where === "middle") {
          await cells.evaluate(() => scrollBy({ top: 40, behavior: "instant" }));
          await pause(150);
          const moved = await cells.$eval(`${row} ${panel}`, (el) => el.getBoundingClientRect().top);
          check(Math.abs(state.top - moved - 40) <= 2, `data: ${kind} in a cell does not follow its trigger on scroll`);
        }
        await cells.keyboard.press("Escape");
        if (kind === "popover" || kind === "datepicker") await cells.evaluate(() => document.body.click());
        await pause(350);
        const after = await cells.$eval(`${row} ${panel}`, (el) => ({
          hidden: (el as HTMLElement).hidden,
          escaped: el.classList.contains("float-escaped"),
          top: (el as HTMLElement).style.top,
        }));
        check(
          after.hidden && !after.escaped && !after.top,
          `data: ${kind} in a cell kept its escape after closing (${JSON.stringify(after)})`,
        );
      }
    }
    // They still work from there: a Select pick and a day pick land.
    await cells.$eval(
      '#cat-dt-panels [data-row-key="select"]',
      (el) => el.scrollIntoView({ block: "center", behavior: "instant" }),
    );
    await pause(100);
    await cells.click('#cat-dt-panels [data-row-key="select"] [role=combobox]');
    await pause(350);
    await cells.evaluate(() => {
      const options = document.querySelectorAll<HTMLElement>('#cat-dt-panels [data-row-key="select"] [role=option]');
      options[2].click();
    });
    await pause(300);
    const picked = await cells.$eval(
      '#cat-dt-panels [data-row-key="select"] select',
      (el) => (el as HTMLSelectElement).value,
    );
    check(picked === "Three", `data: a Select pick in a cell did not land (${picked})`);
    await cells.close();
    // The same panels outside a table are untouched.
    const plainSelect = await open("select", 1280);
    await plainSelect.$eval(
      "[data-catalogue] [role=combobox]",
      (el) => el.scrollIntoView({ block: "center", behavior: "instant" }),
    );
    await pause(100);
    await plainSelect.click("[data-catalogue] [role=combobox]");
    await pause(350);
    const plainList = await plainSelect.$eval(
      "[data-catalogue] .combobox__list:not([hidden])",
      (el) => getComputedStyle(el).position,
    );
    check(plainList === "absolute", `data: a Select outside a table changed (${plainList})`);
    await plainSelect.close();
    // A strip with more actions than fit: Close in view, fades only where there
    // is more, every action reachable by mouse and by Tab; a short strip unchanged.
    for (
      const [width, table, kebab] of [
        [1280, "cat-dt-strip", "cat-dt-strip-row-1"],
        [900, "cat-dt-strip", "cat-dt-strip-row-1"],
        [375, "cat-dt-strip", "cat-dt-strip-row-1"],
        [375, "cat-dt-strip-cards", "cat-dt-strip-card-1"],
      ] as const
    ) {
      const w = await open("data-table", width);
      const stripId = `#${kebab}-strip`;
      const where = `${table} at ${width}`;
      await w.$eval(
        `[data-row-actions="${stripId}"]`,
        (el) => el.scrollIntoView({ block: "center", behavior: "instant" }),
      );
      await pause(100);
      await w.click(`[data-row-actions="${stripId}"]`);
      await pause(350);
      const look = () =>
        w.$eval(stripId, (strip) => {
          const items = strip.querySelector<HTMLElement>(".data-table__row-actions-items")!;
          const view = items.parentElement!;
          const close = strip.querySelector<HTMLElement>("[data-row-actions-close]")!;
          const box = strip.closest(".data-table__scroll")!.getBoundingClientRect();
          const c = close.getBoundingClientRect();
          const hit = document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2);
          const fade = (end: string) =>
            getComputedStyle(view.querySelector(`[data-row-actions-more="${end}"]`)!).display;
          return {
            start: fade("start"),
            end: fade("end"),
            at: items.scrollLeft,
            room: items.scrollWidth - items.clientWidth,
            closeInView: c.right <= box.right + 1 && c.left >= box.left - 1 && c.right <= innerWidth + 1 &&
              !!hit && close.contains(hit),
          };
        });
      const first = await look();
      check(first.room > 0, `data: ${where}: the long strip's items do not overflow, so this checks nothing`);
      check(first.closeInView, `data: ${where}: Close is out of view`);
      const inRow = await w.$eval(stripId, (strip) => {
        const r = strip.getBoundingClientRect();
        const row = strip.closest("tr")!.getBoundingClientRect();
        return r.left >= row.left - 1 && r.right <= row.right + 1;
      });
      check(inRow, `data: ${where}: the strip runs past its row`);
      check(
        first.start === "none" && first.end === "flex",
        `data: ${where}: fades at the start ${JSON.stringify(first)}`,
      );
      // By mouse: chevrons alone bring every action under the pointer.
      const labels = await w.$eval(
        stripId,
        (strip) =>
          [...strip.querySelectorAll<HTMLElement>(".data-table__row-actions-items a")].map((a) =>
            a.textContent!.trim()
          ),
      );
      const reached = new Set<string>();
      for (let step = 0; step < 14; step++) {
        const clickable = await w.$eval(
          stripId,
          (strip) =>
            [...strip.querySelectorAll<HTMLElement>(".data-table__row-actions-items a")].filter((a) => {
              const r = a.getBoundingClientRect();
              const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
              return !!hit && a.contains(hit);
            }).map((a) => a.textContent!.trim()),
        );
        clickable.forEach((label) => reached.add(label));
        if ((await look()).end === "none") break;
        await w.click(`${stripId} [data-row-actions-more="end"]`);
        await pause(350);
      }
      const missed = labels.filter((label) => !reached.has(label));
      check(missed.length === 0, `data: ${where}: chevrons never bring ${missed} under the pointer`);
      const last = await look();
      check(
        last.end === "none" && last.start === "flex",
        `data: ${where}: fades at the far end ${JSON.stringify(last)}`,
      );
      check(last.closeInView, `data: ${where}: Close left the view at the far end`);
      await w.click(`${stripId} [data-row-actions-more="start"]`);
      await pause(350);
      check((await look()).at < last.at, `data: ${where}: the start chevron does not scroll back`);
      // By keyboard: Tab walks every action, each comes clear of the fades, then Close.
      // (Blur first: focusing what already has focus fires nothing.)
      await w.$eval(stripId, (strip) => {
        (document.activeElement as HTMLElement).blur();
        strip.querySelector<HTMLElement>(".data-table__row-actions-items a")!.focus();
      });
      await pause(250);
      const walked: string[] = [];
      for (let i = 0; i < labels.length + 2; i++) {
        const at = await w.evaluate(() => {
          const el = document.activeElement as HTMLElement;
          const r = el.getBoundingClientRect();
          const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return { text: el.textContent!.trim() || el.getAttribute("aria-label")!, clear: !!hit && el.contains(hit) };
        });
        walked.push(at.text);
        check(at.clear, `data: ${where}: ${at.text} is covered when Tab reaches it`);
        if (at.text === "Close actions") break;
        await w.keyboard.press("Tab");
        await pause(250);
      }
      check(
        walked.join() === [...labels, "Close actions"].join(),
        `data: ${where}: Tab walked ${walked}, not every action then Close`,
      );
      await w.close();
    }
    // A short strip neither scrolls nor fades.
    const short = await open("data-table", 1280);
    await short.$eval(
      '[data-row-actions="#cat-dt-pin-row-1-strip"]',
      (el) => el.scrollIntoView({ block: "center", behavior: "instant" }),
    );
    await short.evaluate(() =>
      document.querySelector<HTMLElement>('[data-row-actions="#cat-dt-pin-row-1-strip"]')!.click()
    );
    await pause(350);
    const fits = await short.$eval("#cat-dt-pin-row-1-strip", (strip) => {
      const items = strip.querySelector<HTMLElement>(".data-table__row-actions-items")!;
      return {
        room: items.scrollWidth - items.clientWidth,
        fades: [...strip.querySelectorAll("[data-row-actions-more]")].map((m) => getComputedStyle(m).display).join(),
      };
    });
    check(
      fits.room <= 1 && fits.fades === "none,none",
      `data: a short strip scrolls or fades (${JSON.stringify(fits)})`,
    );
    await short.close();
    // Below 768 the option does nothing: the same cards, and nothing pinned.
    const phone = await open("data-table", 375);
    const cards = await phone.evaluate(() => {
      const shape = (id: string) => {
        const table = document.getElementById(id)!;
        return [...table.querySelectorAll(".data-table__row, .data-table__row > td")].map((el) => {
          const style = getComputedStyle(el);
          const rect = el.getBoundingClientRect();
          return [
            Math.round(rect.width),
            Math.round(rect.height),
            style.position,
            style.display,
            style.borderInlineStartWidth,
            style.backgroundColor,
          ].join(" ");
        }).join("|");
      };
      const last = document.querySelector("#cat-dt-pin-last .data-table__row > td:last-child")!;
      return {
        on: shape("cat-dt-pin-cards-true"),
        off: shape("cat-dt-pin-cards-false"),
        tab: document.querySelector("#cat-dt-pin-cards-true .data-table__scroll")!.getAttribute("tabindex"),
        last: getComputedStyle(last).position,
        pageWide: document.documentElement.scrollWidth > innerWidth,
      };
    });
    check(cards.on === cards.off, "data: pinEnd changed the card layout below 768");
    check(cards.tab === null, "data: a card layout keeps a dead tab stop from pinEnd");
    check(cards.last === "static", `data: pinEnd pinned a column below 768 (${cards.last})`);
    check(!cards.pageWide, "data: the pinEnd cases widen the page at 375");
    await phone.close();

    // Stat href: the label is the link; inside a Card its hit area is the
    // whole card (a point in the card's padding resolves to the link), a
    // bare stat's is the tile. The note sits under the value.
    const p = await open("stat", 1280);
    const stat = await p.evaluate(() => {
      const hit = (el: Element, dx: number, dy: number) => {
        el.scrollIntoView({ block: "center", behavior: "instant" });
        const r = el.getBoundingClientRect();
        const at = document.elementFromPoint(r.left + dx, r.top + dy);
        return at?.closest("a")?.getAttribute("href") ?? null;
      };
      const linked = document.getElementById("cat-stat-link")!;
      const card = linked.closest(".card")!;
      const bare = document.getElementById("cat-stat-bare")!;
      const note = linked.querySelector(".stat__note")!.getBoundingClientRect();
      const val = linked.querySelector(".stat__value")!.getBoundingClientRect();
      return {
        name: linked.querySelector("a.stat__link")?.textContent?.trim(),
        cardCorner: hit(card, 4, 4),
        cardBottom: hit(card, card.getBoundingClientRect().width - 4, card.getBoundingClientRect().height - 4),
        bareValue: hit(bare.querySelector(".stat__value")!, 4, 4),
        noteBelow: note.top >= val.bottom - 1,
        unlinked: document.querySelector("#cat-stat .stat:not(.stat--link) a") === null,
      };
    });
    check(
      stat.name === "Suspended" && stat.cardCorner === "#cat-stat-suspended" &&
        stat.cardBottom === "#cat-stat-suspended" && stat.bareValue === "#cat-stat-review" && stat.noteBelow &&
        stat.unlinked,
      `data: Stat href / note (${JSON.stringify(stat)})`,
    );
    await p.close();
  }

  if (group === "forms") {
    // Combobox without a visible label: ariaLabel names the input and the
    // listbox; labelledBy points both at the caption; a visible label
    // names the listbox through its id.
    const p = await open("combobox", 1280);
    const names = await p.evaluate(() => {
      const of = (id: string) => {
        const input = document.getElementById(id)!;
        const list = document.getElementById(`${id}-list`)!;
        return {
          input: [input.getAttribute("aria-label"), input.getAttribute("aria-labelledby")],
          list: [list.getAttribute("aria-label"), list.getAttribute("aria-labelledby")],
        };
      };
      return { scope: of("cat-cb-scope"), caption: of("cat-cb-caption"), labelled: of("cat-req-cb-one") };
    });
    const label = await p.$eval("#cat-req-cb-one-label", (el) => el.getAttribute("for")).catch(() => null);
    check(
      JSON.stringify(names.scope) === JSON.stringify({ input: ["Organisation", null], list: ["Organisation", null] }) &&
        JSON.stringify(names.caption) ===
          JSON.stringify({ input: [null, "cat-cb-caption-text"], list: [null, "cat-cb-caption-text"] }) &&
        JSON.stringify(names.labelled) ===
          JSON.stringify({ input: [null, null], list: [null, "cat-req-cb-one-label"] }) &&
        label === "cat-req-cb-one",
      `forms: Combobox ariaLabel / labelledBy (${JSON.stringify({ names, label })})`,
    );
    await p.close();
  }

  if (group === "cards") {
    const p = await open("scroll-area", 1280);
    const axes = await p.$eval("#cat-scroll-wide", (el) => {
      const cs = getComputedStyle(el);
      return { x: cs.overscrollBehaviorX, y: cs.overscrollBehaviorY };
    });
    check(
      axes.x === "contain" && axes.y === "auto",
      `cards: ScrollArea axis x contains the wrong axes (${JSON.stringify(axes)})`,
    );
    // A real wheel over the table, scrolled to its end so no other box
    // could take the wheel: the page itself must move.
    const at = await p.$eval("#cat-scroll-wide", (el) => {
      el.scrollIntoView({ block: "center", behavior: "instant" });
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, before: scrollY };
    });
    await p.mouse.move(at.x, at.y);
    await p.mouse.wheel({ deltaY: 400 });
    await pause(400);
    const after = await p.evaluate(() => scrollY);
    check(
      after > at.before + 50,
      `cards: a vertical wheel over an axis-x ScrollArea did not scroll the page (${at.before} → ${after})`,
    );
    await p.close();
  }

  if (group === "cards") {
    // Collapsible is a native <details>: an accordion row is a deep-link
    // target — open on arrival (already at DOMContentLoaded, no
    // transition), the rest of the accordion closed, a target inside the
    // row scrolled under scroll-padding-top.
    const p = await browser.newPage();
    await p.setViewport({ width: 1280, height: 800 });
    p.on("pageerror", (e) => fail(`${fileOf("collapsible")} (deep link): pageerror: ${e}`));
    await p.evaluateOnNewDocument(() => {
      document.addEventListener("DOMContentLoaded", () => {
        const row = document.getElementById("cat-faq-cancel") as HTMLDetailsElement | null;
        (globalThis as { atReady?: unknown }).atReady = row && {
          open: row.open,
          animating: !!row.querySelector(".is-animating, .is-collapsed"),
        };
      });
    });
    await p.goto(`file://${root}/${fileOf("collapsible")}#cat-faq-cancel-note`, {
      waitUntil: "networkidle0",
      timeout: 30000,
    });
    await pause();
    const rows = () =>
      p.evaluate(() =>
        Object.fromEntries(
          ["refunds", "plans", "cancel"].map((k) => {
            const row = document.getElementById(`cat-faq-${k}`) as HTMLDetailsElement;
            return [k, row.matches("details.collapsible") && row.open];
          }),
        )
      );
    const land = await p.evaluate(() => ({
      ready: (globalThis as { atReady?: unknown }).atReady,
      top: document.getElementById("cat-faq-cancel-note")!.getBoundingClientRect().top,
      pad: parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0,
    }));
    const onLoad = await rows();
    check(
      onLoad.cancel && !onLoad.refunds && !onLoad.plans,
      `cards: a hash inside an accordion row did not open only that row (${JSON.stringify(onLoad)})`,
    );
    check(
      JSON.stringify(land.ready) === JSON.stringify({ open: true, animating: false }),
      `cards: the deep-linked row was not open, without a transition, by DOMContentLoaded (${
        JSON.stringify(land.ready)
      })`,
    );
    check(
      Math.abs(land.top - land.pad) < 4,
      `cards: the deep-linked target is not under scroll-padding-top (${land.top} vs ${land.pad})`,
    );
    await p.evaluate(() => (location.hash = "#cat-faq-plans"));
    await pause();
    const onChange = await rows();
    check(
      onChange.plans && !onChange.cancel && !onChange.refunds,
      `cards: hashchange to an accordion row did not open it alone (${JSON.stringify(onChange)})`,
    );

    // A click animates: the row opens at once and grows; a closing row keeps
    // `open` (and loses the turned icon) until its panel has shut; the row
    // it replaces in the accordion closes the same way.
    const click = await p.evaluate(async () => {
      const row = (id: string) => document.getElementById(id) as HTMLDetailsElement;
      const named = !!document.querySelector("details.collapsible[name]");
      const adopted = row("cat-faq-refunds").getAttribute("data-collapsible-name");
      (row("cat-faq-refunds").querySelector("summary") as HTMLElement).click();
      const during = {
        refunds: row("cat-faq-refunds").open,
        plans: row("cat-faq-plans").open,
        plansClosing: row("cat-faq-plans").classList.contains("is-closing"),
      };
      await new Promise((r) => setTimeout(r, 700));
      const after = { refunds: row("cat-faq-refunds").open, plans: row("cat-faq-plans").open };
      (row("cat-faq-refunds").querySelector("summary") as HTMLElement).click();
      const closing = row("cat-faq-refunds").open && row("cat-faq-refunds").classList.contains("is-closing");
      await new Promise((r) => setTimeout(r, 700));
      return { named, adopted, during, after, closing, shut: !row("cat-faq-refunds").open };
    });
    check(
      !click.named && click.adopted === "cat-faq",
      `cards: the accordion's native name was not adopted (${JSON.stringify(click)})`,
    );
    check(
      click.during.refunds && click.during.plans && click.during.plansClosing && click.after.refunds &&
        !click.after.plans && click.closing && click.shut,
      `cards: an accordion click did not animate open/closed (${JSON.stringify(click)})`,
    );
    await p.close();

    // Without JS the rows still open and close: <details>, natively exclusive by name.
    const nojs = await browser.newPage();
    await nojs.setJavaScriptEnabled(false);
    await nojs.setViewport({ width: 1280, height: 800 });
    await nojs.goto(`file://${root}/${fileOf("collapsible")}`, { waitUntil: "load", timeout: 30000 });
    const opened = async (id: string) => await nojs.$eval(`#${id}`, (el) => (el as HTMLDetailsElement).open);
    const names = await nojs.$$eval(
      "#cat-faq > details.collapsible",
      (rows) => rows.map((r) => r.getAttribute("name")),
    );
    await nojs.$eval("#cat-faq-plans > summary", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await nojs.click("#cat-faq-plans > summary");
    const plansOpen = await opened("cat-faq-plans");
    const refundsOpen = await opened("cat-faq-refunds");
    await nojs.click("#cat-faq-plans > summary");
    const plansShut = !(await opened("cat-faq-plans"));
    check(
      names.every((n) => n === "cat-faq") && plansOpen && !refundsOpen && plansShut,
      `cards: without JS an accordion row does not open/close natively (${
        JSON.stringify({ names, plansOpen, refundsOpen, plansShut })
      })`,
    );
    await nojs.close();
  }

  if (group === "navigation") {
    const p = await open("scrollspy", 1280);
    // A theme's calc() token: 80px. The Usage heading sits just under it.
    const current = await p.evaluate(async () => {
      document.documentElement.style.setProperty("--scroll-padding-top", "calc(64px + 1rem)");
      const h = document.getElementById("cat-spy-usage")!;
      scrollTo({ top: h.getBoundingClientRect().top + scrollY - 82, behavior: "instant" });
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      dispatchEvent(new Event("scroll"));
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      return document.querySelector('#cat-spy-1 a[aria-current="true"]')?.getAttribute("href");
    });
    check(current === "#cat-spy-usage", `navigation: ScrollSpy ignored a calc() --scroll-padding-top (${current})`);
    await p.close();
  }

  if (group === "navigation") {
    // Sidebar head/sections/foot/navLabel and the edge collapse toggle (the
    // Brevily console's hand-written sidebar, as props).
    const p = await open("sidebar", 1280);
    const read = () =>
      p.evaluate(() => {
        const sb = document.getElementById("cat-sb-full")!;
        // On the rail a label is hidden from sight but still names its control.
        const shown = (sel: string) => {
          const el = sb.querySelector(sel) as HTMLElement | null;
          return !!el && el.getClientRects().length > 0 && el.getBoundingClientRect().width > 1;
        };
        const t = sb.querySelector(".sidebar__collapse-toggle")!.getBoundingClientRect();
        const r = sb.getBoundingClientRect();
        const groups = [...sb.querySelectorAll(".sidebar__section")].map((g) =>
          document.getElementById(g.getAttribute("aria-labelledby") ?? "")?.textContent?.trim()
        );
        return {
          nav: sb.querySelector(".sidebar__nav")!.getAttribute("aria-label"),
          groups,
          order: [...sb.children].map((c) => c.className.split(" ")[0]),
          edge: Math.round((t.left + t.width / 2 - r.right) * 10) / 10,
          top: Math.round(t.top - r.top),
          foot: shown(".sidebar__foot"),
          label: shown(".sidebar__label"),
          sectionLabel: shown(".sidebar__section-label"),
          // The rail shows a folded control's label as the kit tooltip, not a title.
          title: document.getElementById("cat-sb-full-create")!.getAttribute("data-tip"),
          width: Math.round(r.width),
        };
      });
    const wide = await read();
    check(
      wide.nav === "Console" && JSON.stringify(wide.groups) === JSON.stringify(["Workspace", "Help"]),
      `navigation: Sidebar navLabel/sections are not named (${JSON.stringify(wide)})`,
    );
    check(
      JSON.stringify(wide.order) ===
        JSON.stringify([
          "sidebar__brand",
          "sidebar__close",
          "sidebar__collapse-toggle",
          "sidebar__head",
          "sidebar__nav",
          "sidebar__foot",
        ]),
      `navigation: Sidebar parts are out of order (${JSON.stringify(wide.order)})`,
    );
    check(
      Math.abs(wide.edge) <= 1.5 && wide.top < 40 && wide.foot && wide.label && wide.sectionLabel && !wide.title,
      `navigation: the expanded Sidebar with an edge toggle is wrong (${JSON.stringify(wide)})`,
    );
    // The organisation switcher in the head floats free of the sidebar's scroll box.
    await p.click("#cat-sb-full-org .dropdown__trigger");
    await pause();
    const panel = await p.$eval("#cat-sb-full-org .dropdown__panel", (el) => ({
      open: !(el as HTMLElement).hidden,
      fixed: getComputedStyle(el).position,
    }));
    check(
      panel.open && panel.fixed === "fixed",
      `navigation: the Sidebar head's dropdown is clipped (${JSON.stringify(panel)})`,
    );
    await p.keyboard.press("Escape");
    await p.click("#cat-sb-full .sidebar__collapse-toggle");
    await pause(500);
    const rail = await read();
    check(
      Math.abs(rail.edge) <= 1.5 && !rail.foot && !rail.label && !rail.sectionLabel && rail.title === "Create link" &&
        rail.width < 90,
      `navigation: the collapsed rail does not fold head/foot/sections (${JSON.stringify(rail)})`,
    );
    await p.click("#cat-sb-full .sidebar__collapse-toggle");
    await pause(500);
    const back = await read();
    check(
      !back.title && back.foot,
      `navigation: expanding the Sidebar again left the rail state (${JSON.stringify(back)})`,
    );
    // A theme's layout tokens size the sidebar and its rail; the toggle draws an icon.
    const sized = await p.evaluate(async () => {
      const root = document.documentElement.style;
      const sb = document.getElementById("cat-sb-full")!;
      root.setProperty("--layout-sidebar-width", "20rem");
      root.setProperty("--layout-rail-width", "5rem");
      sb.classList.add("sidebar--collapsed");
      await new Promise((r) => setTimeout(r, 400));
      const rail = Math.round(sb.getBoundingClientRect().width);
      sb.classList.remove("sidebar--collapsed");
      await new Promise((r) => setTimeout(r, 400));
      const full = Math.round(sb.getBoundingClientRect().width);
      root.removeProperty("--layout-sidebar-width");
      root.removeProperty("--layout-rail-width");
      return { full, rail, svg: !!sb.querySelector(".sidebar__collapse-icon > svg") };
    });
    check(
      sized.full === 320 && sized.rail === 80 && sized.svg,
      `navigation: Sidebar ignores --layout-sidebar-width/--layout-rail-width or draws no chevron (${
        JSON.stringify(sized)
      })`,
    );
    await p.close();
  }

  if (group === "feedback") {
    const p = await open("sheet", 375);
    for (const side of ["end", "start"]) {
      await p.$eval(`#cat-sheet-${side}-open`, (el) => (el as HTMLElement).click());
      await pause(600);
      const r = await p.$eval(`#cat-sheet-${side} .sheet__panel`, (el) => {
        const b = el.getBoundingClientRect();
        return { left: b.left, right: b.right, top: b.top, bottom: b.bottom, vw: innerWidth, vh: innerHeight };
      });
      check(
        Math.abs(r.left) < 1 && Math.abs(r.right - r.vw) < 1 && Math.abs(r.bottom - r.vh) < 1 &&
          r.top > r.vh * 0.15 - 1,
        `feedback: the ${side} Sheet at 375 is not a bottom sheet (${JSON.stringify(r)})`,
      );
      await p.$eval(`#cat-sheet-${side} [data-sheet-close]`, (el) => (el as HTMLElement).click());
      await pause(400);
    }
    await p.close();
  }
}

/**
 * Round 4 (2026-12-18): the Navbar and the Sidebar. Six bugs — the phone
 * menu's links gone on desktop after it was closed, no Escape or outside
 * press, no aria-current on a current top-level link, a restored rail
 * with an "expanded" toggle, the rail snapping in after the first paint,
 * a menu or drawer left open over the page after a link pick, the flyout
 * on the wrong side in RTL — and the polish: scroll shadow / hide, the
 * current-link indicator, the animated menu and its menu/x toggle, rail
 * tips, swipe to close the drawer, a collapse shortcut, a resizable
 * sidebar and links folding into More.
 */
async function navSidebarRound4(group: string): Promise<void> {
  if (group !== "navigation") return;
  type Options = { width?: number; height?: number; js?: boolean; reduce?: boolean };
  const open = async (name: string, o: Options = {}) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([
      { name: "prefers-color-scheme", value: "light" },
      { name: "prefers-reduced-motion", value: o.reduce ? "reduce" : "no-preference" },
    ]);
    await p.setViewport({ width: o.width ?? 1280, height: o.height ?? 800 });
    if (o.js === false) await p.setJavaScriptEnabled(false);
    else p.on("pageerror", (e) => fail(`${fileOf(name)} (round 4): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };
  const centre = (p: Page, selector: string) =>
    p.$eval(selector, (el) => {
      el.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
  const press = async (p: Page, selector: string) => {
    const at = await centre(p, selector);
    await p.mouse.click(at.x, at.y);
  };

  /* ---------------------------------------------------------- the navbar */
  {
    const p = await open("navbar", { width: 375 });
    const menu = () =>
      p.evaluate(() => {
        const nav = document.getElementById("cat-nav-1-nav")!;
        const toggle = document.querySelector<HTMLElement>("#cat-nav-1 .navbar__toggle")!;
        const icons = [...toggle.querySelectorAll("svg")].map((svg) => getComputedStyle(svg).opacity);
        return {
          open: nav.classList.contains("is-open"),
          display: getComputedStyle(nav).display,
          hiddenAttr: nav.hidden,
          expanded: toggle.getAttribute("aria-expanded"),
          focus: document.activeElement === toggle,
          animations: nav.getAnimations().map((a) => (a as CSSAnimation).animationName ?? ""),
          icons,
          links: [...nav.querySelectorAll<HTMLElement>(".navbar__link")].map((a) => a.getBoundingClientRect().width),
        };
      });
    // Bug 1: open, close, widen — the links are on the bar.
    await press(p, "#cat-nav-1 .navbar__toggle");
    const opened = await menu();
    await pause(300);
    const iconOpen = (await menu()).icons;
    await press(p, "#cat-nav-1 .navbar__toggle");
    const closing = await menu();
    await pause(400);
    await p.setViewport({ width: 1280, height: 800 });
    await pause(300);
    const wide = await menu();
    check(
      opened.open && opened.display === "flex" && opened.animations.includes("ui-drop-in") &&
        iconOpen.join() === "0,1" && closing.animations.includes("ui-drop-out") && !wide.hiddenAttr &&
        wide.display === "flex" && wide.links.every((w) => w > 0) && !wide.open,
      `navigation: the phone menu (open, animated, menu → x, close, widen to 1280) ${
        JSON.stringify({ opened, iconOpen, closing, wide })
      }`,
    );
    // Bug 2: Escape closes it and returns focus; an outside press closes it;
    // an Escape that closed nothing is not claimed.
    await p.setViewport({ width: 375, height: 800 });
    await pause(200);
    await press(p, "#cat-nav-1 .navbar__toggle");
    await p.focus("#cat-nav-1-nav .navbar__link");
    await p.keyboard.press("Escape");
    await pause(300);
    const escaped = await menu();
    await press(p, "#cat-nav-1 .navbar__toggle");
    await pause(250);
    await p.mouse.click(5, 790);
    await pause(300);
    const outside = await menu();
    const claimed = await p.evaluate(() => {
      const event = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
      document.body.dispatchEvent(event);
      return event.defaultPrevented;
    });
    // Bug 6: a link picked in the open menu closes it.
    await press(p, "#cat-nav-1 .navbar__toggle");
    await pause(250);
    await press(p, "#cat-nav-1-nav .navbar__link:last-child");
    await pause(300);
    const picked = await menu();
    check(
      !escaped.open && escaped.expanded === "false" && escaped.focus && !outside.open &&
        outside.expanded === "false" && !claimed && !picked.open,
      `navigation: the phone menu does not close on Escape / outside / a link pick ${
        JSON.stringify({ escaped, outside, claimed, picked })
      }`,
    );
    await p.close();
  }

  {
    // Bug 3: a current top-level link says so; a current section too.
    const p = await open("navbar");
    const current = await p.evaluate(() => ({
      home: document.querySelector("#cat-nav-1 .navbar__link--active")?.getAttribute("aria-current"),
      products: document.querySelector('#cat-nav-dd [aria-controls="cat-nav-dd-nav-panel-0"]')?.textContent?.trim(),
    }));
    check(
      current.home === "page" && current.products === "Products, current section",
      `navigation: a current link or section is not announced (${JSON.stringify(current)})`,
    );

    // (a) scroll: a shadow once scrolled; hide on the way down, back on the way up, kept while focused.
    const scrolled = async (y: number) => {
      await p.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), y);
      await pause(250);
      return p.evaluate(() => ({
        shadow: getComputedStyle(document.getElementById("cat-nav-scroll")!).boxShadow,
        hidden: document.getElementById("cat-nav-hide")!.hasAttribute("data-navbar-hidden"),
        moved: getComputedStyle(document.getElementById("cat-nav-hide")!).translate,
      }));
    };
    const top = await scrolled(0);
    const down = await scrolled(700);
    const up = await scrolled(650);
    await p.focus("#cat-nav-hide .navbar__link");
    await scrolled(300);
    const focused = await scrolled(900);
    await p.evaluate(() => (document.activeElement as HTMLElement).blur());
    // A shadow is drawn when any of its colours is not transparent.
    const flat = (shadow: string) => shadow === "none" || !/rgba?\(/.test(shadow.replace(/rgba\(0, 0, 0, 0\)/g, ""));
    check(
      flat(top.shadow) && !flat(down.shadow) && !top.hidden && down.hidden && down.moved !== "none" && !up.hidden &&
        !focused.hidden,
      `navigation: Navbar scroll shadow / hide ${JSON.stringify({ top, down, up, focused })}`,
    );
    await scrolled(0);

    // (b) the indicator: under the current link, gliding after the pointer,
    // jumping for keyboard focus, back on leaving.
    const bar = async () =>
      await p.evaluate(() => {
        const nav = document.getElementById("cat-nav-indicator-nav")!;
        const after = getComputedStyle(nav, "::after");
        const x = new DOMMatrix(after.transform).m41;
        const n = nav.getBoundingClientRect();
        const links = [
          ...nav.querySelectorAll<HTMLElement>(":scope > .navbar__link, :scope > .navbar__item > .navbar__link"),
        ]
          .map((a) => Math.round(a.getBoundingClientRect().left - n.left));
        return {
          x: Math.round(x),
          width: parseFloat(after.width),
          opacity: after.opacity,
          links,
          background: after.backgroundColor,
        };
      });
    await centre(p, "#cat-nav-indicator");
    const rest = await bar();
    const first = await centre(p, "#cat-nav-indicator-nav > .navbar__link");
    await p.mouse.move(first.x, first.y);
    await pause(60);
    const gliding = await bar();
    await pause(400);
    const hovered = await bar();
    await p.mouse.move(first.x, first.y + 300);
    await pause(400);
    const back = await bar();
    // Focus the last top-level link from the keyboard and read at once.
    const keyboard = await p.evaluate(async () => {
      const nav = document.getElementById("cat-nav-indicator-nav")!;
      const last = [...nav.querySelectorAll<HTMLElement>(":scope > .navbar__link")].pop()!;
      last.focus({ focusVisible: true } as FocusOptions);
      await new Promise((r) => requestAnimationFrame(r));
      const x = new DOMMatrix(getComputedStyle(nav, "::after").transform).m41;
      return {
        x: Math.round(x),
        want: Math.round(last.getBoundingClientRect().left - nav.getBoundingClientRect().left),
        visible: last.matches(":focus-visible"),
      };
    });
    const ix = rest.links[1];
    check(
      rest.x === ix && rest.width > 0 && rest.opacity === "1" && gliding.x > hovered.x && gliding.x < ix &&
        hovered.x === rest.links[0] && back.x === ix && (!keyboard.visible || keyboard.x === keyboard.want),
      `navigation: the Navbar indicator ${JSON.stringify({ rest, gliding, hovered, back, keyboard })}`,
    );
    await p.close();

    // Forced colours: the bar is still drawn.
    const f = await open("navbar");
    const cdp = await f.createCDPSession();
    await cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "forced-colors", value: "active" }] });
    await pause(200);
    const forced = await f.evaluate(() => {
      const after = getComputedStyle(document.getElementById("cat-nav-indicator-nav")!, "::after");
      return { background: after.backgroundColor, width: parseFloat(after.width) };
    });
    check(
      forced.width > 0 && forced.background !== "rgba(0, 0, 0, 0)",
      `navigation: the indicator vanishes in forced colours (${JSON.stringify(forced)})`,
    );
    await f.close();

    // Reduced motion: no glide.
    const r = await open("navbar", { reduce: true });
    const still = await r.evaluate(() =>
      getComputedStyle(document.getElementById("cat-nav-indicator-nav")!, "::after").transitionProperty
    );
    check(still === "none" || still === "all", `navigation: the indicator glides under reduced motion (${still})`);
    await r.close();
  }

  {
    // (h) overflow: "more" — links fold into More as the bar narrows and come back.
    const p = await open("navbar");
    const read = () =>
      p.evaluate(() => {
        const bar = document.getElementById("cat-nav-more")!;
        const folded = [...bar.querySelectorAll("[data-navbar-folded]")];
        const more = bar.querySelector<HTMLElement>("[data-navbar-more]")!;
        const copies = [...more.querySelectorAll<HTMLElement>("[data-navbar-more-for]")].filter((li) => !li.hidden);
        const brand = bar.querySelector<HTMLElement>(".navbar__brand")!;
        return {
          folded: folded.length,
          copies: copies.map((li) => li.getAttribute("data-navbar-more-for")).join(),
          want: folded.map((el) => el.getAttribute("data-navbar-index")).join(),
          more: !more.hidden,
          overflow: bar.scrollWidth - bar.clientWidth,
          brandCut: brand.scrollWidth - brand.clientWidth,
          moreCurrent: more.querySelector(".navbar__link")!.classList.contains("navbar__link--active"),
          changelogFolded: folded.some((el) => el.textContent?.includes("Changelog")),
        };
      });
    const at: Record<number, Awaited<ReturnType<typeof read>>> = {};
    for (const width of [1280, 900, 768, 1280]) {
      await p.setViewport({ width, height: 800 });
      await pause(300);
      at[width] = await read();
      const r = at[width];
      check(
        r.overflow <= 1 && r.brandCut <= 1 && r.copies === r.want && r.more === r.folded > 0 &&
          r.moreCurrent === r.changelogFolded,
        `navigation@${width}: Navbar overflow "more" ${JSON.stringify(r)}`,
      );
    }
    check(at[768].folded > at[1280].folded, `navigation: nothing folded at 768 (${JSON.stringify(at)})`);
    // The More panel opens with the folded links in it.
    await p.setViewport({ width: 900, height: 800 });
    await pause(300);
    await press(p, "#cat-nav-more [data-navbar-more] .navbar__link");
    await pause(300);
    const panel = await p.evaluate(() => {
      const panel = document.getElementById("cat-nav-more-nav-panel-more")!;
      return {
        shown: !panel.hidden && panel.getBoundingClientRect().height > 0,
        links: [...panel.querySelectorAll<HTMLElement>("a[href]")].filter((a) => a.getClientRects().length).length,
        right: panel.getBoundingClientRect().right - innerWidth,
      };
    });
    check(panel.shown && panel.links > 0 && panel.right <= 0, `navigation: the More panel (${JSON.stringify(panel)})`);
    await p.close();
  }

  /* --------------------------------------------------------- the sidebar */
  {
    const p = await open("sidebar");
    await p.evaluate(() => localStorage.clear());
    const toggleOf = (id: string) =>
      p.evaluate((id) => {
        const sb = document.getElementById(id)!;
        const t = sb.querySelector("[data-collapse]")!;
        return {
          collapsed: sb.classList.contains("sidebar--collapsed"),
          expanded: t.getAttribute("aria-expanded"),
          name: t.getAttribute("aria-label"),
          width: Math.round(sb.getBoundingClientRect().width),
        };
      }, id);
    // Bug 4: collapse, reload — state and name follow.
    await p.evaluate(() => {
      (globalThis as unknown as { events: unknown[] }).events = [];
      document.addEventListener(
        "sidebar:collapse",
        (e) => (globalThis as unknown as { events: unknown[] }).events.push((e as CustomEvent).detail.collapsed),
      );
    });
    await press(p, "#cat-sb-2 [data-collapse]");
    await pause(300);
    const events = await p.evaluate(() => (globalThis as unknown as { events: unknown[] }).events);
    await p.reload({ waitUntil: "networkidle0" });
    const restored = await toggleOf("cat-sb-2");
    await press(p, "#cat-sb-2 [data-collapse]");
    await pause(300);
    const expandedAgain = await toggleOf("cat-sb-2");
    check(
      events.join() === "true" && restored.collapsed && restored.expanded === "false" &&
        restored.name === "Expand sidebar" && !expandedAgain.collapsed && expandedAgain.expanded === "true" &&
        expandedAgain.name === "Collapse sidebar",
      `navigation: the collapse toggle out of step with a restored rail ${
        JSON.stringify({ events, restored, expandedAgain })
      }`,
    );
    // Bug 5: the server's choice is the first paint and wins over storage.
    const server = await toggleOf("cat-sb-collapsed");
    const stored = await p.evaluate(() => localStorage.getItem("ui-sidebar-collapsed:cat-sb-collapsed"));
    await p.evaluate(() => localStorage.setItem("ui-sidebar-collapsed:cat-sb-collapsed", "0"));
    await p.reload({ waitUntil: "networkidle0" });
    const wins = await toggleOf("cat-sb-collapsed");
    check(
      server.collapsed && server.expanded === "false" && server.name === "Expand sidebar" && stored === "1" &&
        wins.collapsed && server.width < 90,
      `navigation: Sidebar({ collapsed }) ${JSON.stringify({ server, stored, wins })}`,
    );

    // (d) rail tips: the kit tooltip on keyboard focus, the name kept, no title.
    await press(p, "#cat-sb-2 [data-collapse]");
    await pause(400);
    const tip = await p.evaluate(async () => {
      const link = document.querySelector<HTMLElement>("#cat-sb-2 .menu__list > li > a.menu__link")!;
      link.focus({ focusVisible: true } as FocusOptions);
      await new Promise((r) => setTimeout(r, 300));
      const bubble = document.getElementById("ui-tip");
      const label = link.querySelector(".menu__link-label")!;
      return {
        tip: link.getAttribute("data-tip"),
        title: link.getAttribute("title"),
        bubble: bubble?.textContent?.trim(),
        shown: bubble ? getComputedStyle(bubble).opacity !== "0" && bubble.getClientRects().length > 0 : false,
        labelWidth: label.getBoundingClientRect().width,
        name: label.textContent?.trim(),
      };
    });
    check(
      tip.tip === tip.name && !tip.title && tip.bubble === tip.name && tip.shown && tip.labelWidth <= 1,
      `navigation: rail labels are not kit tooltips (${JSON.stringify(tip)})`,
    );

    // Bug 6: in a right-to-left page the flyout opens on the rail's left.
    await p.evaluate(() => {
      document.documentElement.dir = "rtl";
      (document.activeElement as HTMLElement)?.blur();
    });
    await pause(200);
    const parent = await centre(p, "#cat-sb-2 .menu__link[data-toggle]");
    // Any scroll closes a flyout: let the scroll that centred it be dispatched first.
    await pause(150);
    await p.mouse.move(parent.x, parent.y);
    await pause(400);
    const flyout = await p.evaluate(() => {
      const sb = document.getElementById("cat-sb-2")!.getBoundingClientRect();
      const f = document.querySelector("#cat-sb-2 .menu__sublist--flyout")?.getBoundingClientRect();
      return { sidebarLeft: sb.left, flyoutRight: f?.right, flyoutLeft: f?.left };
    });
    check(
      flyout.flyoutRight !== undefined && flyout.flyoutRight <= flyout.sidebarLeft && (flyout.flyoutLeft ?? -1) >= 0,
      `navigation: the rail flyout in RTL (${JSON.stringify(flyout)})`,
    );
    await p.mouse.move(5, 5);
    await p.evaluate(() => document.documentElement.removeAttribute("dir"));
    await press(p, "#cat-sb-2 [data-collapse]");
    await pause(300);

    // (f) the shortcut: "[" toggles, not while typing.
    const collapsedNow = () =>
      p.evaluate(() => document.getElementById("cat-sb-resize")!.classList.contains("sidebar--collapsed"));
    await p.evaluate(() => (document.activeElement as HTMLElement)?.blur());
    await p.keyboard.press("[");
    const shortcutOn = await collapsedNow();
    await p.keyboard.press("[");
    const shortcutOff = await collapsedNow();
    await p.evaluate(() => {
      const input = document.createElement("input");
      input.id = "r4-typing";
      document.body.append(input);
      input.focus();
    });
    await p.keyboard.press("[");
    const typing = await collapsedNow();
    await p.evaluate(() => document.getElementById("r4-typing")!.remove());
    check(
      shortcutOn && !shortcutOff && !typing,
      `navigation: the collapse shortcut (${JSON.stringify({ shortcutOn, shortcutOff, typing })})`,
    );

    // (g) resizing: drag, keys, limits, storage, event; gone on the rail.
    const size = () =>
      p.evaluate(() => {
        const sb = document.getElementById("cat-sb-resize")!;
        const h = sb.querySelector<HTMLElement>(".sidebar__resize")!;
        return {
          width: Math.round(sb.getBoundingClientRect().width),
          now: Number(h.getAttribute("aria-valuenow")),
          min: Number(h.getAttribute("aria-valuemin")),
          max: Number(h.getAttribute("aria-valuemax")),
          stored: localStorage.getItem("ui-sidebar-width:cat-sb-resize"),
          shown: h.getClientRects().length > 0,
        };
      });
    await p.evaluate(() => {
      (globalThis as unknown as { sizes: number[] }).sizes = [];
      document.addEventListener(
        "sidebar:resize",
        (e) => (globalThis as unknown as { sizes: number[] }).sizes.push((e as CustomEvent).detail.width),
      );
    });
    const before = await size();
    const handle = await centre(p, "#cat-sb-resize .sidebar__resize");
    await p.mouse.move(handle.x, handle.y);
    await p.mouse.down();
    await p.mouse.move(handle.x + 60, handle.y, { steps: 6 });
    await p.mouse.up();
    await pause(300);
    const dragged = await size();
    await p.focus("#cat-sb-resize .sidebar__resize");
    await p.keyboard.press("ArrowRight");
    const keyed = await size(); // at once: a key press is not animated
    await p.keyboard.press("Home");
    await pause(50);
    const home = await size();
    await p.keyboard.press("End");
    await pause(50);
    const end = await size();
    const sizes = await p.evaluate(() => (globalThis as unknown as { sizes: number[] }).sizes);
    await press(p, "#cat-sb-resize [data-collapse]");
    await pause(300);
    const rail = await size();
    await press(p, "#cat-sb-resize [data-collapse]");
    check(
      before.shown && Math.abs(dragged.width - before.width - 60) <= 2 && dragged.now === dragged.width &&
        dragged.stored === String(dragged.width) && keyed.width === dragged.width + 16 && home.width === home.min &&
        end.width === end.max && home.min < before.width && end.max > dragged.width && sizes.length >= 4 && !rail.shown,
      `navigation: the resizable sidebar ${JSON.stringify({ before, dragged, keyed, home, end, sizes, rail })}`,
    );
    await p.evaluate(() => localStorage.clear());
    await p.close();
  }

  {
    // Without script the server-rendered rail is already the rail.
    const p = await open("sidebar", { js: false });
    const width = await p.$eval("#cat-sb-collapsed", (el) => Math.round(el.getBoundingClientRect().width));
    check(width < 90, `navigation: Sidebar({ collapsed }) is not the rail before any script (${width})`);
    await p.close();
  }

  {
    // (e) the drawer: follows a drag, springs back, closes past a third or on
    // a flick; bug 6: a link picked in it closes it.
    const p = await open("sidebar", { width: 375 });
    const state = () =>
      p.evaluate(() => {
        const sb = document.getElementById("cat-sb-1")!;
        return { open: sb.classList.contains("is-open"), left: Math.round(sb.getBoundingClientRect().left) };
      });
    const openDrawer = async () => {
      await p.$eval(".navbar__toggle--sidebar[aria-controls='cat-sb-1']", (el) => (el as HTMLElement).click());
      await pause(400);
    };
    await openDrawer();
    const ease = await p.$eval("#cat-sb-1", (el) => getComputedStyle(el).transitionTimingFunction);
    await p.mouse.move(150, 400);
    await p.mouse.down();
    await p.mouse.move(110, 400, { steps: 8 });
    const following = await state();
    await pause(200);
    await p.mouse.up();
    await pause(400);
    const sprang = await state();
    await p.mouse.move(200, 400);
    await p.mouse.down();
    await p.mouse.move(60, 400, { steps: 10 });
    await pause(150);
    await p.mouse.up();
    await pause(400);
    const far = await state();
    await openDrawer();
    await p.mouse.move(200, 400);
    await p.mouse.down();
    await p.mouse.move(185, 400);
    await p.mouse.move(160, 400);
    await p.mouse.up();
    await pause(400);
    const flicked = await state();
    await openDrawer();
    await p.$eval("#cat-sb-1 a.menu__link", (a) => (a as HTMLElement).click());
    await pause(400);
    const picked = await state();
    check(
      ease.includes("0.32, 0.72, 0, 1") && following.open && following.left === -40 && sprang.open &&
        sprang.left === 0 && !far.open && !flicked.open && !picked.open,
      `navigation: the sidebar drawer swipe / link pick ${
        JSON.stringify({ ease, following, sprang, far, flicked, picked })
      }`,
    );
    await p.close();
  }
}

/**
 * brevily-design's asks moving to 0.27.0 (2026-10-30): a MenuItem badge
 * that stays out of the rail's tooltip and flyout title, a chart box that
 * is its height before the engine draws, Select sizes, Input inputmode.
 */
async function designAsks(group: string): Promise<void> {
  const open = async (name: string, width: number, js = true) => {
    const p = await browser.newPage();
    await p.setJavaScriptEnabled(js);
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width, height: 800 });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (design asks): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };

  if (group === "navigation") {
    const m = await open("menu", 1280);
    const menu = await m.evaluate(() => {
      const list = document.getElementById("cat-menu-badges")!;
      const links = [...list.querySelectorAll(":scope > li > .menu__link")];
      const parent = links[2];
      const badge = parent.querySelector(".menu__badge")!.getBoundingClientRect();
      const caret = parent.querySelector(".menu__caret")!.getBoundingClientRect();
      return {
        labels: links.map((l) => l.querySelector(".menu__link-label")!.textContent!.trim()),
        badges: links.map((l) => l.querySelector(".menu__badge")?.textContent?.trim() ?? ""),
        inLabel: list.querySelector(".menu__link-label .badge") !== null,
        danger: links[1].classList.contains("menu__link--alert") &&
          !!links[1].querySelector(".badge--danger") && !links[0].classList.contains("menu__link--alert"),
        beforeCaret: badge.right <= caret.left + 1,
      };
    });
    check(
      menu.labels.join("|") === "Inbox|Incidents|Link setup|Settings" &&
        menu.badges.join("|") === "6|2 open|3|" && !menu.inLabel && menu.danger && menu.beforeCaret,
      `navigation: MenuItem badge (${JSON.stringify(menu)})`,
    );
    await m.close();

    const p = await open("sidebar", 1280);
    await p.$eval("#cat-sb-badges", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await p.click("#cat-sb-badges .sidebar__collapse-toggle");
    await pause(500);
    const rail = await p.evaluate(() => {
      const sb = document.getElementById("cat-sb-badges")!;
      const links = [...sb.querySelectorAll(".menu__list > li > .menu__link")];
      const dot = (l: Element) => getComputedStyle(l.querySelector(".menu__icon")!, "::after").content;
      return {
        collapsed: sb.classList.contains("sidebar--collapsed"),
        // Rail tips (data-tip); a parent has none, its flyout is titled instead.
        titles: links.map((l) => l.getAttribute("data-tip") ?? ""),
        badgeShown: [...sb.querySelectorAll(".menu__list > li > .menu__link > .menu__badge")].some((b) =>
          getComputedStyle(b).display !== "none"
        ),
        dots: links.map((l) => dot(l) !== "none"),
      };
    });
    await p.click("#cat-sb-badges .menu__list > li:nth-child(3) > .menu__link");
    await pause(400);
    const flyout = await p.evaluate(() => {
      const sub = document.querySelector("#cat-sb-badges .menu__sublist--flyout");
      return {
        title: sub?.querySelector(".menu__flyout-title")?.textContent?.trim(),
        badges: [...(sub?.querySelectorAll(".menu__badge") ?? [])].map((b) =>
          getComputedStyle(b).display !== "none" ? b.textContent!.trim() : ""
        ),
      };
    });
    await p.keyboard.press("Escape");
    await p.click("#cat-sb-badges .sidebar__collapse-toggle");
    await pause(400);
    check(
      rail.collapsed && rail.titles.join("|") === "Inbox|Incidents||Settings" && !rail.badgeShown &&
        rail.dots.join() === "false,true,false,false" && flyout.title === "Link setup" &&
        flyout.badges.join("|") === "2|1",
      `navigation: badges on the collapsed rail (${JSON.stringify({ rail, flyout })})`,
    );
    await p.close();
  }

  if (group === "forms") {
    const p = await open("select", 1280);
    const sizes = await p.evaluate(() =>
      ["sm", "md", "lg"].map((size) => {
        const sel = document.getElementById(`cat-sel-size-${size}`)!.closest(".select")!;
        const input = sel.parentElement!.querySelector("input.input")!;
        return {
          size,
          input: Math.round(input.getBoundingClientRect().height),
          select: Math.round(sel.querySelector(".combobox__field")!.getBoundingClientRect().height),
          font: getComputedStyle(sel.querySelector(".select__button")!).fontSize ===
            getComputedStyle(input).fontSize,
        };
      })
    );
    check(
      sizes.every((s) => s.input === s.select && s.font) && sizes[0].select < sizes[1].select &&
        sizes[1].select < sizes[2].select,
      `forms: Select size does not match Input size (${JSON.stringify(sizes)})`,
    );
    await p.close();
    const i = await open("input", 1280);
    const mode = await i.$eval("#cat-inputmode", (el) => el.getAttribute("inputmode"));
    check(mode === "numeric", `forms: Input inputmode not rendered (${mode})`);
    await i.close();
  }

  if (group === "charts") {
    // Without script the engine never draws: the box is already the 300px
    // chart plus ApexCharts' 15px parentHeightOffset, what it ends at.
    const bare = await open("chart", 1280, false);
    const before = await bare.$eval("#cat-chart-reserve", (el) => Math.round(el.getBoundingClientRect().height));
    await bare.close();
    const p = await open("chart", 1280);
    await p.waitForFunction(() => !!document.querySelector("#cat-chart-reserve .apexcharts-canvas"), {
      timeout: 15000,
    });
    await pause(300);
    const after = await p.$eval("#cat-chart-reserve", (el) => ({
      box: Math.round(el.getBoundingClientRect().height),
      canvas: Math.round(el.querySelector(".apexcharts-canvas")!.getBoundingClientRect().height),
    }));
    check(
      before === 315 && after.box === before && after.canvas === 300,
      `charts: the chart box does not reserve its height (${JSON.stringify({ before, after })})`,
    );
    await p.close();
  }
}

/**
 * The playbook review of the Brevily website (2026-10-30): titles that
 * read as titles in prose and on plan cards, Reveal never hiding text by
 * default, ScrollSteps' stage agreeing with the text on screen, and a
 * Hero that fills the first screen.
 */
async function playbookAsks(group: string): Promise<void> {
  const open = async (name: string, width: number, height = 800) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width, height });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (playbook): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };

  if (group === "cards") {
    {
      const p = await open("code", 1440);
      const rows = await p.$$eval("#cat-code-blank .code", (blocks) =>
        blocks.map((block) => {
          const lines = [...block.querySelectorAll(".code__line")];
          return {
            count: lines.length,
            heights: lines.map((l) => l.getBoundingClientRect().height),
            numbers: lines.map((l) => getComputedStyle(l, "::before").content),
            copied: lines.map((l) => l.textContent).join("\n"),
          };
        }));
      check(rows.length === 4, `cards: expected 4 blank-line code samples, found ${rows.length}`);
      for (const [i, row] of rows.entries()) {
        check(
          row.count === 3 && row.heights[1] > 0 && Math.abs(row.heights[1] - row.heights[0]) < 1,
          `cards: a blank code line collapsed in sample ${i} (${JSON.stringify(row.heights)})`,
        );
        check(!row.copied.includes("\u200b"), `cards: the blank-line filler reached the text of sample ${i}`);
      }
      check(
        rows[1]?.numbers.every((n) => n.startsWith("counter(")),
        `cards: a numbered code block lost its line numbers (${JSON.stringify(rows[1]?.numbers)})`,
      );

      const langs = await p.$$eval("#cat-code-langs .code", (blocks) =>
        blocks.map((block) => {
          const toks = (cls: string) => [...block.querySelectorAll(`.tok-${cls}`)].map((t) => t.textContent ?? "");
          const line = (text: string) =>
            [...block.querySelectorAll(".code__line")].find((l) => l.textContent?.includes(text));
          return {
            kw: toks("kw"),
            str: toks("str"),
            com: toks("com"),
            variable: toks("var"),
            fn: toks("fn"),
            attr: toks("attr"),
            tag: toks("tag"),
            type: toks("type"),
            comment2: line("never ===")?.firstElementChild?.className,
            docEnd: line('Never with ==."""')?.firstElementChild?.className,
            afterDoc: line("expected =")?.querySelector(".tok-fn")?.textContent,
            textBlock: line("multi-line text")?.firstElementChild?.className,
          };
        }));
      const [py, php, java] = langs;
      check(
        py.kw.includes("def") && py.kw.includes("return") && py.fn.includes("@webhook") && py.fn.includes("verify") &&
          py.com.some((c) => c.startsWith("# hex")) && py.variable.includes("self") && py.docEnd === "tok-str" &&
          py.afterDoc === "new" && py.str.includes('"sha256"'),
        `cards: python tokens wrong (${JSON.stringify(py)})`,
      );
      check(
        php.tag.includes("<?php") && php.kw.includes("function") && php.variable.includes("$body") &&
          php.str.includes("'sha256'") && php.comment2 === "tok-com" && php.com.some((c) => c.startsWith("// true")),
        `cards: php tokens wrong (${JSON.stringify(php)})`,
      );
      check(
        java.attr.includes("@Override") && java.kw.includes("public") && java.type.includes("MessageDigest") &&
          java.str.includes('"HmacSHA256"') && java.com.includes("// constant time") && java.textBlock === "tok-str",
        `cards: java tokens wrong (${JSON.stringify(java)})`,
      );

      const aside = await p.$eval("#cat-code-aside", (block) => {
        const header = block.querySelector(".code__header")!;
        const order = [...header.children].map((c) => c.className.split(" ")[0]);
        const style = (sel: string) => getComputedStyle(block.querySelector(sel)!);
        const copy = block.querySelector(".code__copy")!.getBoundingClientRect();
        const badge = block.querySelector(".code__aside")!.getBoundingClientRect();
        return {
          order,
          rightAligned: Math.abs(copy.right - header.getBoundingClientRect().right) < 12 && badge.right <= copy.left,
          mark: style(".tok-mark").fontWeight,
          plainWeight: style(".code__line").fontWeight,
          quiet: style(".tok-quiet").color,
          text: style(".code__line").color,
          copied: block.querySelector("[data-copy]")!.getAttribute("data-copy") ?? "",
        };
      });
      check(
        aside.order.join() === "code__title,code__aside,code__copy" && aside.rightAligned,
        `cards: code aside is not between the title and the copy button (${JSON.stringify(aside)})`,
      );
      check(
        Number(aside.mark) > Number(aside.plainWeight) && aside.quiet !== aside.text,
        `cards: tok-mark / tok-quiet draw nothing (${JSON.stringify(aside)})`,
      );
      check(
        aside.copied.includes('"id": "lnk_8Hq2"') && !aside.copied.includes("tok-"),
        `cards: marked runs reached the copied source (${aside.copied})`,
      );
      await p.close();
    }

    for (const width of [1440, 375]) {
      const p = await open("prose", width);
      const sizes = await p.$eval("#cat-prose-article", (el) => {
        const px = (sel: string) => parseFloat(getComputedStyle(el.querySelector(sel)!).fontSize);
        return { p: px("p"), h2: px("h2"), h3: px("h3"), li: px("li"), td: px("td") };
      });
      const [h2, h3] = width < 576 ? [1.5, 1.25] : [1.75, 1.35];
      check(
        Math.abs(sizes.h2 - sizes.p * h2) < 0.5 && Math.abs(sizes.h3 - sizes.p * h3) < 0.5 && sizes.li === sizes.p &&
          sizes.td === sizes.p,
        `cards: prose headings do not scale from the body, or lists/tables are smaller at ${width} (${
          JSON.stringify(sizes)
        })`,
      );
      await p.close();
    }
  }

  if (group === "marketing") {
    const pr = await open("pricing", 1440);
    const name = await pr.$eval(".pricing__name", (el) => parseFloat(getComputedStyle(el).fontSize));
    check(name >= 24, `marketing: a plan's name is not a title (${name}px)`);
    await pr.close();

    const r = await open("reveal", 1440);
    const reveal = await r.evaluate(() => {
      const start = (id: string) => {
        const el = document.getElementById(id)!;
        el.style.transition = "none";
        el.classList.remove("is-revealed");
        const o = getComputedStyle(el).opacity;
        el.classList.add("is-revealed");
        el.style.transition = "";
        return o;
      };
      return { rise: start("cat-reveal-rise"), hide: start("cat-reveal-hide"), fade: start("cat-reveal-fade") };
    });
    check(
      reveal.rise === "1" && reveal.hide === "0" && reveal.fade === "0",
      `marketing: Reveal hides text by default (${JSON.stringify(reveal)})`,
    );
    // Walk the steps 20px at a time: the current step — and its media — is
    // the one whose text is nearest the middle of the viewport (the band
    // trigger lagged ~40px behind it, a picture of the step before beside
    // text that was wholly on screen). Near-ties (< 24px apart) are skipped.
    const disagree = await r.evaluate(async () => {
      const section = document.getElementById("cat-scroll-steps")!;
      const frame = () => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
      const top = section.getBoundingClientRect().top + scrollY - innerHeight / 2;
      const end = top + section.offsetHeight;
      const bad: string[] = [];
      let sampled = 0;
      for (let y = top; y < end; y += 20) {
        scrollTo({ top: y, behavior: "instant" });
        await frame();
        const middle = innerHeight / 2;
        const ranked = [...section.querySelectorAll<HTMLElement>("[data-scroll-step]")].map((s) => {
          const b = s.querySelector(".scroll-steps__text")!.getBoundingClientRect();
          return {
            id: s.dataset.scrollStep,
            d: b.bottom < middle ? middle - b.bottom : b.top > middle ? b.top - middle : 0,
          };
        }).sort((a, b) => a.d - b.d);
        if (ranked.length > 1 && ranked[1].d - ranked[0].d < 24) continue;
        sampled++;
        const want = ranked[0].id;
        const step = section.querySelector<HTMLElement>("[data-scroll-step].is-active")?.dataset.scrollStep;
        const media = section.querySelector<HTMLElement>("[data-scroll-step-media].is-active")?.dataset
          .scrollStepMedia;
        if (step !== want || media !== want) bad.push(`${Math.round(y)}: text ${want}, step ${step}, media ${media}`);
      }
      if (sampled < 20) bad.push(`only ${sampled} positions sampled`);
      return bad;
    });
    check(disagree.length === 0, `marketing: ScrollSteps' stage disagrees with the text (${disagree.slice(0, 4)})`);
    const title = await r.$eval(
      "#cat-scroll-steps .scroll-steps__text > h3",
      (el) => parseFloat(getComputedStyle(el).fontSize),
    );
    check(title >= 28, `marketing: a ScrollSteps title is body-sized (${title}px)`);
    // ScrollSteps dim: false — a step that is not current keeps the text colour.
    const dim = await r.$eval("#cat-scroll-steps-md", (el) => {
      const [a, b] = [...el.querySelectorAll(".scroll-steps__step")];
      return getComputedStyle(a).color === getComputedStyle(b).color;
    });
    check(dim, "marketing: ScrollSteps dim: false still mutes the steps that are not current");
    await r.close();

    // ScrollSteps renders media twice: unique ids, each copy wired to itself,
    // nothing focusable that is not on screen — phone and desktop.
    for (const width of [375, 1280]) {
      const d = await open("reveal", width, 800);
      await d.$eval("#cat-scroll-steps-ids", (el) => el.scrollIntoView({ block: "start", behavior: "instant" }));
      await pause(300);
      const wiring = await d.evaluate(() => {
        const section = document.getElementById("cat-scroll-steps-ids")!;
        const ids = [...document.querySelectorAll("[id]")].map((el) => el.id);
        const stage = section.querySelector(".scroll-steps__stage")!;
        const inStage = (el: Element | null) => !!el && stage.contains(el);
        const visible = (el: Element) => {
          const box = el.getBoundingClientRect();
          return box.width > 0 && getComputedStyle(el).visibility === "visible";
        };
        const focusable = [...section.querySelectorAll<HTMLElement>("a[href],button,input,[tabindex]")]
          .filter(visible);
        return {
          dupes: [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))],
          ariaHidden: section.querySelectorAll("[aria-hidden='true'] :is(a[href],button,input,[tabindex])").length,
          label: inStage(document.getElementById(stage.querySelector("label")!.htmlFor)),
          help: inStage(document.getElementById(stage.querySelector("input")!.getAttribute("aria-describedby")!)),
          link: inStage(document.querySelector(stage.querySelector("a")!.getAttribute("href")!)),
          outside: stage.querySelectorAll("a[href='#elsewhere']").length,
          focusable: focusable.length,
          stray: focusable.filter((el) => !el.closest(".scroll-steps__media.is-active, .scroll-steps__inline-media"))
            .map((el) => el.outerHTML.slice(0, 60)),
        };
      });
      check(wiring.dupes.length === 0, `marketing: duplicate ids on the reveal page at ${width}: ${wiring.dupes}`);
      check(wiring.ariaHidden === 0, `marketing: ScrollSteps has focusable controls under aria-hidden at ${width}`);
      check(wiring.label && wiring.help && wiring.link, "marketing: a stage copy's references left the copy");
      check(wiring.outside === 2, "marketing: a reference outside the media was rewritten");
      check(wiring.focusable > 0, `marketing: ScrollSteps media has no reachable control at ${width}`);
      check(wiring.stray.length === 0, `marketing: hidden media takes focus at ${width}: ${wiring.stray}`);
      // Keyboard: Tab through the section lands only on what is on screen.
      await d.$eval("#cat-scroll-steps-ids .scroll-steps__list", (el) => {
        el.setAttribute("tabindex", "-1");
        (el as HTMLElement).focus();
      });
      const visited: boolean[] = [];
      for (let i = 0; i < 12; i++) {
        await d.keyboard.press("Tab");
        const step = await d.evaluate(() => {
          const el = document.activeElement!;
          if (!el.closest("#cat-scroll-steps-ids")) return null;
          const box = el.getBoundingClientRect();
          return box.width > 0 && box.height > 0 && getComputedStyle(el).visibility === "visible";
        });
        if (step === null) break;
        visited.push(step);
      }
      check(
        visited.length > 0 && visited.every(Boolean),
        `marketing: Tab reached something off screen in ScrollSteps at ${width}: ${visited}`,
      );
      // axe on this section at this width (aria-hidden-focus is a wcag2a rule).
      await d.addScriptTag({ content: axeSource });
      const axeIds = await d.evaluate(async () => {
        // deno-lint-ignore no-explicit-any
        const result = await (globalThis as any).axe.run("#cat-scroll-steps-ids", {
          preload: false,
          runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
        });
        // deno-lint-ignore no-explicit-any
        return result.violations.map((v: any) => `${v.id}: ${v.nodes[0].target}`);
      });
      check(axeIds.length === 0, `marketing: axe on ScrollSteps at ${width}: ${axeIds}`);
      await d.close();
    }

    // SiteFooter tag: a div in a layout's footer, styled the same, no nested footer.
    const foot = await open("site-footer", 1280);
    const feet = await foot.evaluate(() => {
      const div = document.getElementById("cat-footer-div")!;
      const plain = document.getElementById("cat-footer-tag")!;
      return {
        div: div.tagName,
        plain: plain.tagName,
        nested: document.querySelectorAll("footer footer").length,
        sameLook: getComputedStyle(div).borderTopWidth === getComputedStyle(plain).borderTopWidth &&
          getComputedStyle(div).backgroundColor === getComputedStyle(plain).backgroundColor,
      };
    });
    check(feet.div === "DIV" && feet.plain === "FOOTER", `marketing: SiteFooter tag ignored (${JSON.stringify(feet)})`);
    check(feet.nested === 0, "marketing: SiteFooter nests a footer in a footer");
    check(feet.sameLook, "marketing: SiteFooter looks different as a div");
    await foot.close();

    // Focus inside a fading picture moves with the step, without scrolling,
    // and comes back to the same control on the way back.
    const f = await open("reveal", 1280, 800);
    const toStep = async (step: string) => {
      await f.evaluate((want) => {
        const text = document.querySelector(`#cat-scroll-steps-ids [data-scroll-step="${want}"] .scroll-steps__text`)!;
        const box = text.getBoundingClientRect();
        scrollTo({ top: scrollY + box.top + box.height / 2 - innerHeight / 2, behavior: "instant" });
      }, step);
      await pause(150);
    };
    const focusState = () =>
      f.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        const media = el.closest<HTMLElement>("[data-scroll-step-media]");
        const active = document.querySelector<HTMLElement>("#cat-scroll-steps-ids [data-scroll-step-media].is-active")!;
        return {
          tag: el.tagName,
          class: el.className,
          media: media?.dataset.scrollStepMedia,
          step: el.dataset.scrollStep,
          current: active.dataset.scrollStepMedia,
          y: Math.round(scrollY),
        };
      });
    await toStep("0");
    const dot = '#cat-scroll-steps-ids [data-scroll-step-media="0"] .carousel__dot';
    await f.$eval(dot, (el) => (el as HTMLElement).focus({ preventScroll: true }));
    const start = await focusState();
    await toStep("1");
    const moved1 = await focusState();
    check(
      moved1.media === "1" && moved1.current === "1" && moved1.class === start.class,
      `marketing: focus did not move to the new ScrollSteps picture (${JSON.stringify(moved1)})`,
    );
    await pause(200);
    const settled = await focusState();
    check(settled.y === moved1.y, `marketing: carrying focus scrolled the page (${moved1.y} → ${settled.y})`);
    await toStep("2");
    const onStep = await focusState();
    check(
      onStep.step === "2",
      `marketing: a picture with no controls did not hand focus to its step (${JSON.stringify(onStep)})`,
    );
    await toStep("1");
    await toStep("0");
    const back = await f.evaluate((selector) => document.activeElement === document.querySelector(selector), dot);
    check(back, "marketing: scrolling back does not restore the focused ScrollSteps control");
    // Focus elsewhere stays where it is.
    await f.$eval("#cat-scroll-steps-ids h3", (el) => {
      el.setAttribute("tabindex", "-1");
      (el as HTMLElement).focus({ preventScroll: true });
    });
    await toStep("1");
    const stayed = await f.evaluate(() => document.activeElement?.tagName);
    check(stayed === "H3", `marketing: a step change moved focus that was not in a picture (${stayed})`);
    await f.close();

    // Carousel, Console v4's asks: side arrows, the stacked fallback, page scroll.
    const c = await open("carousel", 1440, 900);
    const noId = await c.$eval("#cat-carousel-no-id", (el) => {
      const inner = el.querySelector<HTMLElement>("[data-carousel]")!;
      const before = inner.querySelector("[data-carousel-slide]")!.getBoundingClientRect().left;
      inner.querySelector<HTMLElement>("[data-carousel-next]")!.click();
      return { id: inner.id, before, dots: inner.querySelectorAll(".carousel__dot").length };
    });
    check(
      noId.id === "" && noId.dots === 2,
      `marketing: a Carousel without an id is not wired (${JSON.stringify(noId)})`,
    );
    await pause(500);
    const noIdMoved = await c.$eval("#cat-carousel-no-id [data-carousel-track]", (el) => el.scrollLeft);
    check(noIdMoved > 0, "marketing: Next does nothing on a Carousel without an id");
    await c.$eval("#cat-carousel-sides", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await pause(300);
    const sides = await c.evaluate(() => {
      const root = document.getElementById("cat-carousel-sides")!;
      const track = root.querySelector(".carousel__track")!.getBoundingClientRect();
      const prev = root.querySelector(".carousel__side--prev")!.getBoundingClientRect();
      const next = root.querySelector(".carousel__side--next")!.getBoundingClientRect();
      const mid = track.top + track.height / 2;
      return {
        size: Math.round(prev.width),
        centred: Math.abs(prev.top + prev.height / 2 - mid) <= 1 && Math.abs(next.top + next.height / 2 - mid) <= 1,
        // Fully outside the slides where the viewport has the room (size +
        // gap + edge), as far out as fits otherwise, never off screen.
        outside: (track.left >= 64 ? prev.right <= track.left : prev.left >= 7) &&
          (document.documentElement.clientWidth - track.right >= 64
            ? next.left >= track.right
            : next.right <= document.documentElement.clientWidth - 7),
        grid: getComputedStyle(root.querySelector(".carousel__track")!).display,
      };
    });
    await c.click("#cat-carousel-sides .carousel__side--next");
    await pause(800);
    const moved = await c.$eval(
      "#cat-carousel-sides",
      (el) => el.querySelector('[data-carousel-to][aria-current="true"]')?.getAttribute("data-carousel-to"),
    );
    check(
      sides.size >= 44 && sides.centred && sides.outside && sides.grid !== "grid" && moved === "1",
      `marketing: Carousel controls "sides" (${JSON.stringify({ sides, moved })})`,
    );

    // Page scroll: the track follows the page; each slide holds for 80% of
    // its screen (40% each side), the outgoing slide fades while it moves;
    // the band is the pin plus one screen per later slide; slides fill the
    // frame; next and dot 1 (from above) scroll the page.
    const page = await c.evaluate(async () => {
      const root = document.getElementById("cat-carousel-page")!;
      const track = root.querySelector<HTMLElement>(".carousel__track")!;
      const slides = [...root.querySelectorAll<HTMLElement>("[data-carousel-slide]")];
      const pin = root.querySelector<HTMLElement>("[data-carousel-pin]")!;
      const frame = () => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
      const top = parseFloat(getComputedStyle(pin).top);
      const start = root.getBoundingClientRect().top + scrollY - top;
      const length = root.offsetHeight - pin.offsetHeight;
      const n = slides.length;
      const seg = length / (n - 1);
      const target = (i: number) =>
        slides[i].offsetLeft - track.offsetLeft - parseFloat(getComputedStyle(track).paddingInlineStart);
      const at = async (y: number) => {
        scrollTo({ top: y, behavior: "instant" });
        await frame();
        return {
          left: Math.round(track.scrollLeft),
          dot: root.querySelector('[data-carousel-to][aria-current="true"]')?.getAttribute("data-carousel-to"),
          pinTop: Math.round(pin.getBoundingClientRect().top),
          fade: [slides[1].style.opacity, slides[2].style.opacity],
        };
      };
      const one = await at(start + seg);
      const hold = await at(start + seg * 1.35);
      const mid = await at(start + seg * 1.5);
      const next = await at(start + seg * 1.65);
      const past = await at(start + length + 2);
      const fill = Math.abs(
        slides[0].offsetHeight - (track.clientHeight - parseFloat(getComputedStyle(track).paddingBlockStart) * 2),
      ) <= 1;
      return {
        pinned: root.hasAttribute("data-carousel-pinned"),
        band: Math.round(root.offsetHeight - (innerHeight - top) - (n - 1) * innerHeight),
        one,
        hold,
        mid,
        next,
        past: past.pinTop < Math.round(top),
        fill,
        t1: Math.round(target(1)),
        t2: Math.round(target(2)),
        top: Math.round(top),
        start: Math.round(start),
      };
    });
    await c.evaluate(() =>
      scrollTo({
        top: document.getElementById("cat-carousel-page")!.getBoundingClientRect().top + scrollY - innerHeight * 2 + 1,
        behavior: "instant",
      })
    );
    await pause(100);
    const y0 = await c.evaluate(() => scrollY);
    await c.$eval("#cat-carousel-page .carousel__side--next", (el) => (el as HTMLElement).click());
    await pause(1200);
    const afterNext = await c.evaluate(() => ({ y: Math.round(scrollY) }));
    await c.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await pause(100);
    await c.$eval('#cat-carousel-page [data-carousel-to="0"]', (el) => (el as HTMLElement).click());
    await pause(1500);
    const dot1 = await c.evaluate(() => Math.round(scrollY));
    check(
      page.pinned && Math.abs(page.band) <= 1 && Math.abs(page.one.left - page.t1) <= 1 && page.one.dot === "1" &&
        Math.abs(page.hold.left - page.t1) <= 1 && page.mid.left > page.t1 && page.mid.left < page.t2 &&
        Math.abs(Number(page.mid.fade[0]) - 0.5) < 0.1 && page.mid.fade[1] === "" &&
        Math.abs(page.next.left - page.t2) <= 1 && page.next.dot === "2" && page.one.pinTop === page.top &&
        page.past && page.fill && afterNext.y > y0 + 100 && Math.abs(dot1 - page.start) <= 2,
      `marketing: Carousel scroll "page" (${JSON.stringify({ page, y0, afterNext, dot1 })})`,
    );
    // Too short a screen for the tallest slide: a list, not a clipped pin.
    await c.setViewport({ width: 1440, height: 520 });
    await pause(400);
    const unfit = await c.$eval("#cat-carousel-page", (el) => ({
      pinned: el.hasAttribute("data-carousel-pinned"),
      grid: getComputedStyle(el.querySelector(".carousel__track")!).display,
    }));
    await c.setViewport({ width: 1440, height: 900 });
    await pause(400);
    const refit = await c.$eval("#cat-carousel-page", (el) => el.hasAttribute("data-carousel-pinned"));
    check(
      !unfit.pinned && unfit.grid === "grid" && refit,
      `marketing: Carousel scroll "page" pins a slide taller than the frame (${JSON.stringify({ unfit, refit })})`,
    );
    await c.close();

    // Stacked: below 768, under reduced motion, and without the script.
    const stackedAt = async (label: string, width: number, opts: { reduced?: boolean; js?: boolean }) => {
      const sp = await browser.newPage();
      await sp.setJavaScriptEnabled(opts.js !== false);
      if (opts.reduced) await sp.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
      await sp.setViewport({ width, height: 800 });
      await sp.goto(`file://${root}/${fileOf("carousel")}`, { waitUntil: "networkidle0", timeout: 30000 });
      const st = await sp.$eval("#cat-carousel-sides", (el) => ({
        grid: getComputedStyle(el.querySelector(".carousel__track")!).display,
        bar: getComputedStyle(el.querySelector(".carousel__bar")!).display,
        arrow: el.querySelector(".carousel__side")!.getClientRects().length === 0 ? "none" : "shown",
      }));
      const pageMode = opts.js === false ? null : await sp.$eval(
        "#cat-carousel-page",
        (el) => el.hasAttribute("data-carousel-pinned"),
      );
      check(
        st.grid === "grid" && st.bar === "none" && st.arrow === "none" && !pageMode,
        `marketing: Carousel does not stack ${label} (${JSON.stringify({ st, pageMode })})`,
      );
      await sp.close();
    };
    await stackedAt("below 768", 375, {});
    await stackedAt("under reduced motion", 1440, { reduced: true });
    await stackedAt("without the script", 1440, { js: false });

    for (const [width, height] of [[1440, 900], [375, 740]]) {
      const h = await open("hero", width, height);
      const fill = await h.evaluate(() => {
        const hero = document.getElementById("cat-hero-fill")!;
        const b = hero.getBoundingClientRect();
        const foot = hero.querySelector(".hero__footer")!.getBoundingClientRect();
        const offset = parseFloat(getComputedStyle(hero).getPropertyValue("--hero-fill-offset")) * 16;
        return {
          height: Math.round(b.height),
          want: Math.round(innerHeight - offset),
          footIn: foot.bottom <= b.bottom,
        };
      });
      check(
        Math.abs(fill.height - fill.want) <= 1 && fill.footIn,
        `marketing: Hero fill is not the first screen at ${width} (${JSON.stringify(fill)})`,
      );
      await h.close();
    }
  }
}

/**
 * The Brevily UI audit (psionic-ventures/brevily#314, 2026-11-30): ScrollSteps
 * `transition: "fade-in"`, Reveal after a jump, Figure `clip: false`,
 * RowActions `display: "menu"`, chart legend names and integer ticks, the
 * sidebar drawer's resize and close button. One block per page.
 */
async function auditAsks(group: string): Promise<void> {
  const open = async (name: string, width: number, height = 900, hash = "") => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width, height });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (audit): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf(name)}${hash}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };
  const frames = (p: Page, n = 2) =>
    p.evaluate((n) =>
      new Promise<void>((done) => {
        const step = (left: number) => (left ? requestAnimationFrame(() => step(left - 1)) : done());
        step(n);
      }), n);

  if (group === "marketing") {
    // Reveal: a jump straight past blocks reveals them (no observer
    // callback ever fires for a block that never intersects).
    const p = await open("reveal", 1440);
    const below = await p.$$eval(
      "[data-reveal]:not([data-reveal-repeat])",
      (els) =>
        els.filter((el) => el.getBoundingClientRect().top > innerHeight && !el.classList.contains("is-revealed"))
          .length,
    );
    await p.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
    await pause(900);
    const passed = await p.$$eval(
      "[data-reveal]:not([data-reveal-repeat])",
      (els) =>
        els.filter((el) => el.getBoundingClientRect().bottom < 0).map((el) => ({
          revealed: el.classList.contains("is-revealed"),
          opacity: getComputedStyle(el).opacity,
          transform: getComputedStyle(el).transform,
        })),
    );
    check(
      below > 0 && passed.length >= below &&
        passed.every((b) => b.revealed && b.opacity === "1" && b.transform === "none"),
      `marketing: Reveal leaves blocks a jump passed unrevealed (${JSON.stringify({ below, passed })})`,
    );
    await p.close();

    // Opened at an anchor below the blocks: they are revealed too.
    const a = await open("reveal", 1440, 900, "#cat-scroll-steps-lg");
    await pause(900);
    const above = await a.$$eval(
      "[data-reveal]:not([data-reveal-repeat])",
      (els) =>
        els.filter((el) => el.getBoundingClientRect().bottom < 0).map((el) => el.classList.contains("is-revealed")),
    );
    check(
      above.length > 0 && above.every(Boolean),
      `marketing: Reveal leaves blocks above an anchor unrevealed (${JSON.stringify(above)})`,
    );
    await a.close();

    // ScrollSteps: fade-in hides the outgoing picture at once; the default
    // crossfade still fades it out.
    const s = await open("reveal", 1440);
    const swap = async (id: string) => {
      await s.$eval(`#${id} [data-scroll-step="1"] .scroll-steps__text`, (el) => {
        const r = el.getBoundingClientRect();
        scrollBy({ top: r.top + r.height / 2 - innerHeight / 2, behavior: "instant" });
      });
      await frames(s, 3);
      return s.$eval(`#${id}`, (el) => {
        const media = [...el.querySelectorAll<HTMLElement>("[data-scroll-step-media]")];
        const style = media.map((m) => getComputedStyle(m));
        return {
          current: el.querySelector("[aria-current=step]")?.getAttribute("data-scroll-step"),
          outgoing: { opacity: Number(style[0].opacity), visibility: style[0].visibility },
          incoming: { opacity: Number(style[1].opacity), visibility: style[1].visibility },
        };
      });
    };
    // Each stage needs its section in view first, so the step observer runs.
    await s.$eval("#cat-scroll-steps-fade", (el) => el.scrollIntoView({ behavior: "instant" }));
    await pause(300);
    const fade = await swap("cat-scroll-steps-fade");
    check(
      fade.current === "1" && fade.outgoing.opacity === 0 && fade.outgoing.visibility === "hidden" &&
        fade.incoming.visibility === "visible" && fade.incoming.opacity < 1,
      `marketing: ScrollSteps fade-in still blends the outgoing picture (${JSON.stringify(fade)})`,
    );
    await s.$eval("#cat-scroll-steps", (el) => el.scrollIntoView({ behavior: "instant" }));
    await pause(300);
    const cross = await swap("cat-scroll-steps");
    check(
      cross.current === "1" && cross.outgoing.opacity > 0 && cross.outgoing.visibility === "visible",
      `marketing: ScrollSteps crossfade no longer fades the outgoing picture (${JSON.stringify(cross)})`,
    );
    await s.close();
  }

  if (group === "cards") {
    const p = await open("figure", 1440);
    const media = await p.$$eval(
      "#cat-figure-unclipped .figure__media, #cat-figure-clipped .figure__media",
      (els) =>
        els.map((el) => {
          const st = getComputedStyle(el);
          return { overflow: st.overflow, radius: st.borderTopLeftRadius, ground: st.backgroundColor };
        }),
    );
    const [bare, clipped] = media;
    check(
      bare?.overflow === "visible" && bare.radius === "0px" && bare.ground === "rgba(0, 0, 0, 0)" &&
        clipped?.overflow === "hidden" && clipped.radius !== "0px",
      `cards: Figure clip: false still clips its media (${JSON.stringify(media)})`,
    );
    await p.close();
  }

  if (group === "data") {
    const p = await open("data-table", 1440);
    await p.$eval("#cat-dt-menu", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    const kebab = "#cat-dt-menu tbody tr:first-child [data-row-actions]";
    await p.click(kebab);
    await pause(300);
    const menu = await p.$eval(kebab, (k) => {
      const panel = document.querySelector<HTMLElement>(k.getAttribute("data-row-actions")!)!;
      const kr = k.getBoundingClientRect();
      const pr = panel.getBoundingClientRect();
      const items = [...panel.querySelectorAll<HTMLElement>("a, button")];
      const danger = panel.querySelector(".data-table__row-menu-item--danger")!;
      return {
        open: !panel.hidden && k.getAttribute("aria-expanded") === "true",
        isDropdown: panel.classList.contains("dropdown__panel") && panel.hasAttribute("data-row-actions-menu"),
        role: panel.getAttribute("role"),
        label: panel.getAttribute("aria-label"),
        items: items.map((i) => i.textContent!.trim()),
        anchored: pr.top >= kr.bottom - 1 && pr.top - kr.bottom < 12 && Math.abs(pr.right - kr.right) < 12,
        inView: pr.left >= 0 && pr.right <= innerWidth,
        strips: document.querySelectorAll("#cat-dt-menu .data-table__row-actions").length,
        dangerGround: getComputedStyle(danger).backgroundColor,
      };
    });
    check(
      menu.open && menu.isDropdown && menu.role === "group" && !!menu.label?.startsWith("Actions for") &&
        menu.items.join("|") === "Edit|Duplicate|Pause|Delete" && menu.anchored && menu.inView && menu.strips === 0 &&
        menu.dangerGround === "rgba(0, 0, 0, 0)",
      `data: RowActions display "menu" is not an anchored dropdown of the items (${JSON.stringify(menu)})`,
    );
    await p.keyboard.press("Escape");
    await pause(300);
    const closed = await p.$eval(kebab, (k) => ({
      hidden: document.querySelector<HTMLElement>(k.getAttribute("data-row-actions")!)!.hidden,
      focus: document.activeElement === k,
    }));
    check(closed.hidden && closed.focus, `data: RowActions menu Escape (${JSON.stringify(closed)})`);
    // From the keyboard, focus lands on the first item.
    await p.focus(kebab);
    await p.keyboard.press("Enter");
    await pause(300);
    const first = await p.evaluate(() => document.activeElement?.textContent?.trim());
    check(first === "Edit", `data: RowActions menu opened from the keyboard focuses "${first}", not the first item`);
    await p.keyboard.press("Escape");
    await p.close();
  }

  if (group === "charts") {
    const p = await open("chart", 1440);
    await pause(1500);
    const ticks = await p.evaluate(() => {
      const scale = (id: string) => {
        // deno-lint-ignore no-explicit-any
        const el = document.getElementById(id) as any;
        const result: number[] = el?.chart?.w?.globals?.yAxisScale?.[0]?.result ?? [];
        return result;
      };
      return { counts: scale("cat-chart-counts"), visits: scale("cat-chart-iformat") };
    });
    check(
      ticks.counts.length > 1 && ticks.counts[0] === 0 && ticks.counts.every(Number.isInteger) &&
        ticks.visits.length > 1 && ticks.visits.every(Number.isInteger),
      `charts: format "integer" left fractional ticks (${JSON.stringify(ticks)})`,
    );
    const names = () =>
      p.$$eval("#cat-chart-counts .apexcharts-legend-series", (items) =>
        items.map((i) => ({
          text: i.querySelector(".apexcharts-legend-text")?.textContent,
          label: i.getAttribute("aria-label"),
        })));
    const before = await names();
    check(
      before.length === 2 &&
        before.every((n) => n.label === `${n.text} — visible. Press Enter or Space to toggle.`),
      `charts: legend toggles are not named by their series (${JSON.stringify(before)})`,
    );
    await p.click("#cat-chart-counts .apexcharts-legend-series");
    await pause(600);
    const after = await names();
    check(
      after[0]?.label === `${after[0]?.text} — hidden. Press Enter or Space to toggle.` &&
        after[1]?.label === `${after[1]?.text} — visible. Press Enter or Space to toggle.`,
      `charts: a toggled legend item lost its name (${JSON.stringify(after)})`,
    );
    await p.close();
  }

  if (group === "navigation") {
    // A desktop window narrowed past the breakpoint: the sidebar is off at
    // once, no slide over the content.
    const p = await open("sidebar", 1280);
    const desk = await p.$eval("#site-sidebar .sidebar__close", (el) => getComputedStyle(el).display);
    await p.setViewport({ width: 375, height: 800 });
    await frames(p, 2);
    const narrowed = await p.$eval("#site-sidebar", (el) => ({
      running: el.getAnimations().length,
      visibility: getComputedStyle(el).visibility,
    }));
    check(
      desk === "none" && narrowed.running === 0 && narrowed.visibility === "hidden",
      `navigation: sidebar animates across the breakpoint (${JSON.stringify({ desk, narrowed })})`,
    );
    // Opening and closing still slide; the drawer's × closes it from the
    // keyboard and hands focus back to the toggle.
    await p.click(".layout__drawer-toggle");
    await frames(p, 2);
    const opening = await p.$eval("#site-sidebar", (el) => ({
      open: el.classList.contains("is-open"),
      running: el.getAnimations().length,
    }));
    await pause(400);
    const close = await p.$eval("#site-sidebar .sidebar__close", (el) => {
      const r = el.getBoundingClientRect();
      return { shown: r.width > 0 && r.right <= innerWidth, label: el.getAttribute("aria-label") };
    });
    await p.focus("#site-sidebar .sidebar__close");
    await p.keyboard.press("Enter");
    await frames(p, 2);
    const closing = await p.$eval("#site-sidebar", (el) => ({
      open: el.classList.contains("is-open"),
      closing: el.classList.contains("is-closing"),
      running: el.getAnimations().length,
      focus: document.activeElement?.classList.contains("layout__drawer-toggle"),
    }));
    await pause(500);
    const shut = await p.$eval("#site-sidebar", (el) => ({
      closing: el.classList.contains("is-closing"),
      visibility: getComputedStyle(el).visibility,
      expanded: document.querySelector(".layout__drawer-toggle")?.getAttribute("aria-expanded"),
    }));
    check(
      opening.open && opening.running > 0 && close.shown && close.label === "Close navigation" && !closing.open &&
        closing.closing && closing.running > 0 && closing.focus && !shut.closing && shut.visibility === "hidden" &&
        shut.expanded === "false",
      `navigation: sidebar drawer open/close (${JSON.stringify({ opening, close, closing, shut })})`,
    );
    await p.close();
  }
}

/**
 * Navbar dropdowns and the mega panel (disclosure navigation: pointer,
 * keyboard, hover, the phone menu, scripting off) and Tabs vertical /
 * pills / disabled (arrow keys in both orientations, the indicator against
 * the selected tab's box, a strip that scrolls itself and never the page).
 * 2026-12-02. Every block opens a page of its own.
 */
async function navTabs(group: string): Promise<void> {
  type Options = { width?: number; height?: number; js?: boolean; hash?: string };
  const open = async (name: string, o: Options = {}) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width: o.width ?? 1280, height: o.height ?? 900 });
    if (o.js === false) await p.setJavaScriptEnabled(false);
    else p.on("pageerror", (e) => fail(`${fileOf(name)} (nav/tabs): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf(name)}${o.hash ?? ""}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };
  /** Where a real pointer would land: the element's centre, first brought to the middle of the viewport. */
  const centre = async (p: Page, selector: string) => {
    const at = await p.$eval(selector, (el) => {
      el.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
      const r = el.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      const hit = document.elementFromPoint(x, y);
      return { x, y, clear: !!hit && (el === hit || el.contains(hit)) };
    });
    if (!at.clear) fail(`${p.url().split("/").pop()}: ${selector} is covered where a pointer would press it`);
    return at;
  };
  /** A press where a person would press, not a synthetic click on the node. */
  const click = async (p: Page, selector: string) => {
    const at = await centre(p, selector);
    await p.mouse.click(at.x, at.y);
  };
  const near = (a: number, b: number, by = 1.5) => Math.abs(a - b) <= by;

  if (group === "navigation") {
    /** A trigger (by the id of the panel it controls) and that panel. */
    const state = (p: Page, panelId: string) =>
      p.evaluate((panelId) => {
        const panel = document.getElementById(panelId)!;
        const trigger = document.querySelector<HTMLElement>(`[aria-controls="${panelId}"]`)!;
        const style = getComputedStyle(panel);
        const r = panel.getBoundingClientRect();
        const t = trigger.getBoundingClientRect();
        return {
          expanded: trigger.getAttribute("aria-expanded"),
          shown: style.display !== "none" && r.height > 0,
          position: style.position,
          left: r.left,
          right: r.right,
          top: r.top,
          bottom: r.bottom,
          triggerBottom: t.bottom,
          focus: document.activeElement === trigger,
          chevron: getComputedStyle(trigger.querySelector(".navbar__chevron")!).transform,
          overflow: document.documentElement.scrollWidth - innerWidth,
          vw: innerWidth,
          vh: innerHeight,
        };
      }, panelId);
    /** The label of whatever has focus (a panel link's label, without its description). */
    const focusText = (p: Page) =>
      p.evaluate(() => {
        const el = document.activeElement;
        return (el?.querySelector(".navbar__sublink-label") ?? el)?.textContent?.trim() ?? "";
      });

    /* ---- pointer: click opens and closes, one at a time, outside closes */
    const nav = await open("navbar");
    const products = "cat-nav-dd-nav-panel-0";
    const docs = "cat-nav-dd-nav-panel-1";
    const company = "cat-nav-dd-nav-panel-2";
    const resting = await state(nav, products);
    check(
      !resting.shown && resting.expanded === "false" && resting.chevron === "none",
      `navigation: a navbar panel is open before anyone asked (${JSON.stringify(resting)})`,
    );
    await click(nav, `[aria-controls="${products}"]`);
    await pause(400);
    let opened = await state(nav, products);
    check(
      opened.shown && opened.expanded === "true" && opened.position === "absolute" &&
        opened.top >= opened.triggerBottom - 1 && opened.left >= 0 && opened.right <= opened.vw &&
        opened.bottom <= opened.vh && opened.chevron !== "none",
      `navigation: a click does not open the dropdown under its button, inside the viewport (${
        JSON.stringify(opened)
      })`,
    );
    await click(nav, `[aria-controls="${company}"]`);
    await pause(400);
    check(
      !(await state(nav, products)).shown && (await state(nav, company)).shown,
      "navigation: opening one navbar panel leaves another open",
    );
    await click(nav, `[aria-controls="${company}"]`);
    await pause(400);
    check(!(await state(nav, company)).shown, "navigation: a second click on the button does not close its panel");
    await click(nav, `[aria-controls="${products}"]`);
    await pause(400);
    await click(nav, "h1");
    await pause(400);
    check(!(await state(nav, products)).shown, "navigation: a press outside the navbar leaves the panel open");

    // The parent that is also a link: a real link, and a named button beside it.
    const split = await nav.$eval(`[aria-controls="${docs}"]`, (button) => {
      const link = button.previousElementSibling as HTMLAnchorElement;
      return {
        link: link.tagName === "A" && link.hasAttribute("href") && link.textContent?.trim(),
        button: button.tagName,
        name: button.getAttribute("aria-label"),
        shown: getComputedStyle(button).display !== "none",
        size: Math.min(button.getBoundingClientRect().width, button.getBoundingClientRect().height),
      };
    });
    check(
      split.link === "Docs" && split.button === "BUTTON" && split.name === "Docs submenu" && split.shown &&
        split.size >= 24,
      `navigation: a parent with href is not a link plus a 24px disclosure button (${JSON.stringify(split)})`,
    );
    await click(nav, `[aria-controls="${docs}"]`);
    await pause(400);
    check((await state(nav, docs)).shown, "navigation: the disclosure button beside a parent link opens nothing");
    // Picking a link in a panel closes it (the page may stay: a fragment, a swap).
    await click(nav, `#${docs} a[href]`);
    await pause(400);
    check(!(await state(nav, docs)).shown, "navigation: picking a link leaves its panel open");

    // The active child marks its parent as the current section.
    const colours = await nav.evaluate((ids) => {
      const colour = (el: Element | null) => (el ? getComputedStyle(el).color : "");
      return {
        current: colour(document.querySelector(`[aria-controls="${ids[0]}"]`)),
        other: colour(document.querySelector(`[aria-controls="${ids[1]}"]`)),
        active: colour(document.querySelector("#cat-nav-1 .navbar__link--active")),
        child: document.querySelector(`#${ids[0]} [aria-current="page"] .navbar__sublink-label`)?.textContent?.trim(),
      };
    }, [products, company]);
    check(
      colours.current === colours.active && colours.current !== colours.other && colours.child === "Link pages",
      `navigation: an active child does not mark its parent current (${JSON.stringify(colours)})`,
    );

    /* ---- keyboard: Enter / Space, Tab through the links, Escape */
    await nav.focus(`[aria-controls="${products}"]`);
    await nav.keyboard.press("Enter");
    await pause(400);
    opened = await state(nav, products);
    check(opened.shown && opened.focus, `navigation: Enter on the button does not open (${JSON.stringify(opened)})`);
    const walked: string[] = [];
    for (let i = 0; i < 3; i++) {
      await nav.keyboard.press("Tab");
      walked.push(await focusText(nav));
    }
    check(
      walked.join() === "Analytics,Link pages,API" && (await state(nav, products)).shown,
      `navigation: Tab does not walk the panel's links in order (${walked})`,
    );
    await nav.keyboard.press("Tab");
    await pause(400);
    const left = { focus: await focusText(nav), panel: await state(nav, products) };
    check(
      left.focus === "Docs" && !left.panel.shown && left.panel.expanded === "false",
      `navigation: focus leaving the item does not close its panel (${JSON.stringify(left)})`,
    );
    // Space opens too; ↓ moves into the panel, ↓ ↑ Home End walk it.
    await nav.focus(`[aria-controls="${products}"]`);
    await nav.keyboard.press("Space");
    await pause(400);
    const arrows: string[] = [];
    for (const key of ["ArrowDown", "ArrowDown", "End", "ArrowUp", "Home"] as KeyInput[]) {
      await nav.keyboard.press(key);
      arrows.push(await focusText(nav));
    }
    check(
      arrows.join() === "Analytics,Link pages,API,Link pages,Analytics",
      `navigation: arrow keys in an open panel (${arrows})`,
    );
    // Escape closes, returns focus to the button, and claims the key only then.
    await nav.evaluate(() => {
      const w = window as unknown as { escapes: boolean[] };
      w.escapes = [];
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") setTimeout(() => w.escapes.push(e.defaultPrevented));
      }, true);
    });
    await nav.keyboard.press("Escape");
    await pause(400);
    const escaped = await state(nav, products);
    await nav.keyboard.press("Escape");
    await pause(100);
    const claims = await nav.evaluate(() => (window as unknown as { escapes: boolean[] }).escapes);
    check(
      !escaped.shown && escaped.focus && claims.join() === "true,false",
      `navigation: Escape must close, return focus and claim the key only when it closed something (${
        JSON.stringify({ shown: escaped.shown, focus: escaped.focus, claims })
      })`,
    );

    /* ---- a panel wider than the room beside it is shifted into the viewport */
    await nav.$eval(
      "#cat-nav-dd",
      (bar) => (bar as HTMLElement).style.setProperty("--navbar-panel-min-width", "70rem"),
    );
    await click(nav, `[aria-controls="${company}"]`);
    await pause(400);
    const wide = await state(nav, company);
    check(
      wide.shown && wide.right - wide.left > 1000 && wide.left >= 0 && wide.right <= wide.vw && wide.overflow <= 0,
      `navigation: a wide navbar panel leaves the viewport (${JSON.stringify(wide)})`,
    );
    await nav.keyboard.press("Escape");
    await nav.$eval("#cat-nav-dd", (bar) => (bar as HTMLElement).style.removeProperty("--navbar-panel-min-width"));
    await pause(400);

    /* ---- hover: an option, with intent and grace, and a click pins */
    const hoverPanel = "cat-nav-hover-nav-panel-0";
    const overPlain = await centre(nav, `[aria-controls="${products}"]`);
    await nav.mouse.move(overPlain.x, overPlain.y);
    await pause(500);
    check(!(await state(nav, products)).shown, "navigation: a navbar without `hover` opens under a resting mouse");
    // Off the bar altogether: the bottom corner of the viewport, over the site's sidebar.
    const away = () => nav.mouse.move(8, 880);
    let over = await centre(nav, `[aria-controls="${hoverPanel}"]`);
    await nav.mouse.move(over.x - 3, over.y);
    await nav.mouse.move(over.x, over.y);
    await pause(40);
    const tooSoon = (await state(nav, hoverPanel)).shown;
    await pause(500);
    const hovered = await state(nav, hoverPanel);
    await away();
    await pause(120);
    const grace = (await state(nav, hoverPanel)).shown;
    await pause(600);
    const gone = await state(nav, hoverPanel);
    check(
      !tooSoon && hovered.shown && hovered.expanded === "true" && grace && !gone.shown,
      `navigation: hover must open after a short rest and close shortly after leaving (${
        JSON.stringify({ tooSoon, hovered: hovered.shown, grace, gone: gone.shown })
      })`,
    );
    // A click right after the hover-open keeps the panel (and pins it).
    over = await centre(nav, `[aria-controls="${hoverPanel}"]`);
    await nav.mouse.move(over.x - 3, over.y);
    await nav.mouse.move(over.x, over.y);
    await pause(250);
    await nav.mouse.click(over.x, over.y);
    await pause(150);
    const pinned = (await state(nav, hoverPanel)).shown;
    await away();
    await pause(600);
    const stillPinned = (await state(nav, hoverPanel)).shown;
    await nav.keyboard.press("Escape");
    await pause(400);
    check(
      pinned && stillPinned && !(await state(nav, hoverPanel)).shown,
      `navigation: a click after a hover-open must keep and pin the panel (${JSON.stringify({ pinned, stillPinned })})`,
    );
    // The reworded labels reach the markup.
    const worded = await nav.$eval("#cat-nav-hover", (bar) => ({
      toggle: bar.querySelector(".navbar__toggle")?.getAttribute("aria-label"),
      submenu: bar.querySelector(".navbar__disclosure")?.getAttribute("aria-label"),
    }));
    check(
      worded.toggle === "Menu" && worded.submenu === "More in Docs",
      `navigation: Navbar labels (${JSON.stringify(worded)})`,
    );

    /* ---- right to left: the panel hangs from the button's right edge */
    await click(nav, '[aria-controls="cat-nav-rtl-nav-panel-0"]');
    await pause(400);
    const rtl = await nav.evaluate(() => {
      const panel = document.getElementById("cat-nav-rtl-nav-panel-0")!.getBoundingClientRect();
      const item = document.querySelector('[aria-controls="cat-nav-rtl-nav-panel-0"]')!.getBoundingClientRect();
      return { panelRight: panel.right, itemRight: item.right, left: panel.left, width: panel.width };
    });
    check(
      near(rtl.panelRight, rtl.itemRight) && rtl.left >= 0 && rtl.width > 0,
      `navigation: a right-to-left navbar panel does not hang from the inline start (${JSON.stringify(rtl)})`,
    );
    await nav.close();

    /* ---- the mega panel: as wide as the bar, inside the viewport */
    for (const width of [1280, 768]) {
      const mega = await open("navbar", { width, height: 620 });
      await click(mega, '[aria-controls="cat-nav-mega-nav-panel-0"]');
      await pause(400);
      const box = await mega.evaluate(() => {
        const panel = document.getElementById("cat-nav-mega-nav-panel-0")!;
        const bar = document.getElementById("cat-nav-mega")!;
        const r = panel.getBoundingClientRect();
        const b = bar.getBoundingClientRect();
        const pad = parseFloat(getComputedStyle(bar).paddingLeft);
        const columns = [...panel.querySelectorAll(".navbar__mega-column")].map((c) => c.getBoundingClientRect());
        const featured = panel.querySelector(".navbar__mega-featured")!.getBoundingClientRect();
        return {
          shown: getComputedStyle(panel).display !== "none",
          left: r.left,
          right: r.right,
          top: r.top,
          bottom: r.bottom,
          barLeft: b.left + pad,
          barRight: b.right - pad,
          barBottom: b.bottom,
          vw: innerWidth,
          vh: innerHeight,
          scrolls: panel.scrollHeight > panel.clientHeight,
          columns: columns.length,
          sameRow: columns.every((c) => Math.abs(c.top - columns[0].top) < 1),
          spread: columns.every((c, i) => i === 0 || c.left > columns[i - 1].right - 1),
          featuredBeside: featured.left >= columns[columns.length - 1].right - 1 &&
            Math.abs(featured.top - columns[0].top) < 40,
          featuredBelow: featured.top >= Math.max(...columns.map((c) => c.bottom)) - 1,
          overflow: document.documentElement.scrollWidth - innerWidth,
        };
      });
      check(
        box.shown && near(box.left, box.barLeft) && near(box.right, box.barRight) && near(box.top, box.barBottom, 2) &&
          box.left >= 0 && box.right <= box.vw && box.bottom <= box.vh && box.overflow <= 0,
        `navigation@${width}: the mega panel does not span the bar inside the viewport (${JSON.stringify(box)})`,
      );
      check(
        box.columns === 3 && box.sameRow && box.spread && (width >= 992 ? box.featuredBeside : box.featuredBelow),
        `navigation@${width}: mega columns / featured slot layout (${JSON.stringify(box)})`,
      );
      // 620px of viewport is less than the panel needs under a bar in the
      // middle of the screen: it is capped to the room and scrolls inside.
      check(box.scrolls, `navigation@${width}: a mega panel taller than the room below is not capped (${box.bottom})`);
      // The custom-markup mega panel spans the bar too.
      await mega.keyboard.press("Escape");
      await pause(400);
      await click(mega, '[aria-controls="cat-nav-mega-html-nav-panel-0"]');
      await pause(400);
      const own = await mega.evaluate(() => {
        const r = document.getElementById("cat-nav-mega-html-nav-panel-0")!.getBoundingClientRect();
        const bar = document.getElementById("cat-nav-mega-html")!;
        const b = bar.getBoundingClientRect();
        const pad = parseFloat(getComputedStyle(bar).paddingLeft);
        return { left: r.left, right: r.right, barLeft: b.left + pad, barRight: b.right - pad, height: r.height };
      });
      check(
        near(own.left, own.barLeft) && near(own.right, own.barRight) && own.height > 0,
        `navigation@${width}: a mega panel of custom markup (${JSON.stringify(own)})`,
      );
      await mega.close();
    }

    /* ---- the phone menu: panels are collapsible sections in flow */
    const phone = await open("navbar", { width: 375, height: 800 });
    await click(phone, "#cat-nav-dd .navbar__toggle");
    await pause(400);
    await click(phone, `[aria-controls="${products}"]`);
    await pause(400);
    const section = await phone.evaluate((ids) => {
      const panel = document.getElementById(ids[0])!;
      const menu = document.getElementById("cat-nav-dd-nav")!;
      const r = panel.getBoundingClientRect();
      const m = menu.getBoundingClientRect();
      const next = document.querySelector(`[aria-controls="${ids[1]}"]`)!.getBoundingClientRect();
      const trigger = document.querySelector(`[aria-controls="${ids[0]}"]`)!.getBoundingClientRect();
      return {
        position: getComputedStyle(panel).position,
        shown: r.height > 0,
        inMenu: menu.contains(panel) && r.left >= m.left - 1 && r.right <= m.right + 1,
        under: r.top >= trigger.bottom - 1,
        pushes: next.top >= r.bottom - 1,
        row: trigger.width,
        menu: m.width,
        overflow: document.documentElement.scrollWidth - innerWidth,
      };
    }, [products, docs]);
    check(
      section.position === "static" && section.shown && section.inMenu && section.under && section.pushes &&
        section.row > section.menu * 0.8 && section.overflow <= 0,
      `navigation@375: a dropdown is not an in-flow section of the phone menu (${JSON.stringify(section)})`,
    );
    // Sections are independent: a second one opens beside the first, and a
    // press elsewhere closes neither.
    await click(phone, `[aria-controls="${company}"]`);
    await pause(400);
    await click(phone, "#cat-nav-dd .navbar__brand");
    await pause(400);
    const both = [(await state(phone, products)).shown, (await state(phone, company)).shown];
    await phone.focus(`#${company} a[href]`);
    await phone.keyboard.press("Escape");
    await pause(400);
    const afterEscape = await state(phone, company);
    check(
      both.join() === "true,true" && !afterEscape.shown && afterEscape.focus && (await state(phone, products)).shown,
      `navigation@375: phone-menu sections (${
        JSON.stringify({ both, company: afterEscape.shown, focus: afterEscape.focus })
      })`,
    );
    await click(phone, `[aria-controls="${products}"]`);
    await click(phone, "#cat-nav-dd .navbar__toggle");
    await pause(400);
    // The mega panel in the phone menu: its columns stack, nothing overflows.
    await click(phone, "#cat-nav-mega .navbar__toggle");
    await pause(400);
    await click(phone, '[aria-controls="cat-nav-mega-nav-panel-0"]');
    await pause(400);
    const stacked = await phone.evaluate(() => {
      const panel = document.getElementById("cat-nav-mega-nav-panel-0")!;
      const columns = [...panel.querySelectorAll(".navbar__mega-column")].map((c) => c.getBoundingClientRect());
      return {
        position: getComputedStyle(panel).position,
        stacked: columns.every((c, i) =>
          i === 0 || (c.top >= columns[i - 1].bottom - 1 && Math.abs(c.left - columns[0].left) < 1.5)
        ),
        overflow: document.documentElement.scrollWidth - innerWidth,
        menuScrolls: getComputedStyle(document.getElementById("cat-nav-mega-nav")!).overflowY,
      };
    });
    check(
      stacked.position === "static" && stacked.stacked && stacked.overflow <= 0 && stacked.menuScrolls === "auto",
      `navigation@375: the mega panel in the phone menu (${JSON.stringify(stacked)})`,
    );
    await phone.close();

    /* ---- scripting off: every panel sits in flow, every link reachable */
    // At 1280 on the catalogue page. At 375 on a page holding only the bars:
    // the demo site's own sidebar cannot fold into a drawer without script,
    // and what it leaves of a phone's width is no test of a navbar.
    const { render } = await import("@tundralibs/rapid/ui");
    const bars = entries.find((e) => e.name === "navbar")!.cases.filter((k) => /cat-nav-(dd|mega)\)/.test(k.label));
    check(bars.length === 2, `navigation: the dropdown and mega cases were not found (${bars.length})`);
    for (const width of [1280, 375]) {
      const plain = await open("navbar", { width, js: false });
      if (width === 375) {
        // document.write keeps the page's URL, so the relative stylesheet link resolves as it does in the page.
        await plain.setContent(
          `<!doctype html><html lang="en"><head><meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1">
          <link rel="stylesheet" href="../../dist/ui.css"></head>
          <body>${bars.map((k) => render(k.html)).join("")}</body></html>`,
          { waitUntil: "load" },
        );
      }
      const flow = await plain.evaluate(() => {
        // A More panel (overflow: "more") stays shut without script: nothing
        // folds, so its links are all in the bar itself.
        const panels = [...document.querySelectorAll<HTMLElement>("[data-navbar-panel]:not([data-navbar-more] *)")];
        const links = [
          ...document.querySelectorAll<HTMLElement>("[data-navbar-panel]:not([data-navbar-more] *) a[href]"),
        ];
        const first = links[0];
        first.scrollIntoView({ block: "center" });
        const r = first.getBoundingClientRect();
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return {
          panels: panels.length,
          open: panels.filter((p) => {
            const s = getComputedStyle(p);
            return s.display === "block" && s.position === "static" && p.getBoundingClientRect().height > 0;
          }).length,
          links: links.length,
          visible: links.filter((a) => a.getBoundingClientRect().height > 0).length,
          reachable: !!hit && (hit === first || first.contains(hit)),
          disclosures: [...document.querySelectorAll(".navbar__disclosure")].filter((b) =>
            getComputedStyle(b).display !== "none"
          ).length,
          // The links are part of the page, not a layer over what follows the bar.
          menus: [...document.querySelectorAll("[data-navbar] .navbar__nav")].map((n) => getComputedStyle(n).position)
            .join(),
          styled: getComputedStyle(document.querySelector(".navbar")!).display,
          overflow: document.documentElement.scrollWidth - innerWidth,
        };
      });
      check(
        flow.panels > 0 && flow.open === flow.panels && flow.visible === flow.links && flow.reachable &&
          flow.disclosures === 0 && flow.overflow <= 0 && flow.styled === "flex" && !/absolute|fixed/.test(flow.menus),
        `navigation@${width}: with scripting off the navbar's panels are not all in flow and reachable (${
          JSON.stringify(flow)
        })`,
      );
      await plain.close();
    }

    // Scripting on, the bundle not there yet (every page load, until the
    // deferred script runs): the panels stay shut and the bar stays a bar. A
    // fallback hung off `html:not(.js)` would flash them all open here.
    const early = await browser.newPage();
    await early.setViewport({ width: 1280, height: 900 });
    await early.setRequestInterception(true);
    early.on("request", (request) => (/\/dist\/ui\.js/.test(request.url()) ? request.abort() : request.continue()));
    await early.goto(`file://${root}/${fileOf("navbar")}`, { waitUntil: "load", timeout: 30000 });
    const unscripted = await early.evaluate(() => ({
      js: document.documentElement.classList.contains("js"),
      panels: document.querySelectorAll("[data-navbar-panel]").length,
      open: [...document.querySelectorAll("[data-navbar-panel]")].filter((p) => getComputedStyle(p).display !== "none")
        .length,
      bar: getComputedStyle(document.getElementById("cat-nav-dd")!).position,
    }));
    check(
      !unscripted.js && unscripted.panels > 0 && unscripted.open === 0 && unscripted.bar === "sticky",
      `navigation: navbar panels show before the script has loaded (${JSON.stringify(unscripted)})`,
    );
    await early.close();
  }

  if (group === "cards") {
    type Box = { left: number; top: number; width: number; height: number };
    type Mark = {
      drawn: boolean;
      mark: Box;
      tab: Box;
      list: { left: number; right: number; top: number; bottom: number };
      id: string;
    };
    /**
     * The indicator (the list's ::after) or the pill thumb (::before) as it
     * is painted, in viewport coordinates, beside the selected tab's box.
     */
    const marker = (p: Page, rootId: string, pseudo: "::after" | "::before"): Promise<Mark> =>
      p.$eval(`#${rootId} > .tabs__list`, (el, pseudo) => {
        const list = el as HTMLElement;
        const tab = list.querySelector<HTMLElement>(':scope > [aria-selected="true"], :scope > [aria-current="page"]')!;
        const style = getComputedStyle(list, pseudo);
        const matrix = new DOMMatrixReadOnly(style.transform === "none" ? undefined : style.transform);
        const l = list.getBoundingClientRect();
        const t = tab.getBoundingClientRect();
        return {
          drawn: style.content !== "none" && style.display !== "none",
          mark: {
            left: l.left + list.clientLeft + parseFloat(style.left) + matrix.e - list.scrollLeft,
            top: l.top + list.clientTop + parseFloat(style.top) + matrix.f - list.scrollTop,
            width: parseFloat(style.width),
            height: parseFloat(style.height),
          },
          tab: { left: t.left, top: t.top, width: t.width, height: t.height },
          list: { left: l.left, right: l.right, top: l.top, bottom: l.bottom },
          id: tab.id,
        };
      }, pseudo);
    const selected = (p: Page, rootId: string) =>
      p.$eval(`#${rootId}`, (rootEl) => {
        const tab = rootEl.querySelector(':scope > .tabs__list > [aria-selected="true"]');
        const panels = [...rootEl.querySelectorAll<HTMLElement>(":scope > .tabs__panel")].filter((x) => !x.hidden);
        return {
          tab: tab?.id ?? "",
          panel: panels.map((x) => x.id).join(),
          focus: document.activeElement?.id ?? "",
          tabindex: [...rootEl.querySelectorAll(':scope > .tabs__list > [tabindex="0"]')].map((x) => x.id).join(),
        };
      });
    const press = async (p: Page, keys: KeyInput[], rootId: string) => {
      const seen: string[] = [];
      for (const key of keys) {
        await p.keyboard.press(key);
        seen.push((await selected(p, rootId)).tab.replace(/^tab-\w+?-/, ""));
      }
      return seen.join();
    };
    const focusTab = (p: Page, id: string) =>
      p.$eval(`#${id}`, (el) => (el as HTMLElement).focus({ preventScroll: true }));

    const tabs = await open("tabs");
    await pause(400);

    /* ---- vertical: the list beside the panels, ↑ ↓, the bar on the end edge */
    const beside = await tabs.$eval("#cat-tabs-v", (rootEl) => {
      const list = rootEl.querySelector(".tabs__list")!;
      const panel = rootEl.querySelector<HTMLElement>(".tabs__panel:not([hidden])")!;
      return {
        orientation: list.getAttribute("aria-orientation"),
        name: list.getAttribute("aria-label"),
        listRight: list.getBoundingClientRect().right,
        panelLeft: panel.getBoundingClientRect().left,
        sameTop: Math.abs(list.getBoundingClientRect().top - panel.getBoundingClientRect().top) < 2,
      };
    });
    check(
      beside.orientation === "vertical" && beside.name === "Workspace settings" &&
        beside.listRight <= beside.panelLeft && beside.sameTop,
      `cards: a vertical tab list is not beside its panel (${JSON.stringify(beside)})`,
    );
    const railAligned = (m: Mark, edge: "right" | "left") =>
      m.drawn && near(m.mark.top, m.tab.top) && near(m.mark.height, m.tab.height) && m.mark.width <= 3 &&
      (edge === "right" ? near(m.mark.left + m.mark.width, m.list.right) : near(m.mark.left, m.list.left));
    let mark = await marker(tabs, "cat-tabs-v", "::after");
    check(
      mark.id === "tab-v-billing" && railAligned(mark, "right"),
      `cards: the vertical indicator is not on the list's end edge beside the selected tab (${JSON.stringify(mark)})`,
    );
    await focusTab(tabs, "tab-v-billing");
    const vertical = await press(tabs, [
      "ArrowDown",
      "ArrowDown",
      "ArrowDown",
      "ArrowUp",
      "ArrowRight",
      "ArrowLeft",
      "Home",
      "ArrowUp",
      "End",
      "Home",
    ], "cat-tabs-v");
    check(
      vertical === "team,audit,general,audit,audit,audit,general,audit,audit,general",
      `cards: arrow keys in a vertical tab list (${vertical})`,
    );
    await tabs.keyboard.press("ArrowDown");
    await pause(450);
    const moved = await selected(tabs, "cat-tabs-v");
    mark = await marker(tabs, "cat-tabs-v", "::after");
    check(
      moved.tab === "tab-v-billing" && moved.panel === "panel-v-billing" && moved.focus === "tab-v-billing" &&
        moved.tabindex === "tab-v-billing" && railAligned(mark, "right"),
      `cards: ↓ in a vertical list must select, show, focus and move the indicator (${
        JSON.stringify({ moved, mark })
      })`,
    );

    /* ---- horizontal (the default): ← →, and the bar under the tab */
    await focusTab(tabs, "tab-a");
    const horizontal = {
      seen: await press(
        tabs,
        ["ArrowRight", "ArrowDown", "ArrowUp", "ArrowRight", "ArrowRight", "ArrowLeft"],
        "cat-tabs-1",
      ),
      orientation: await tabs.$eval("#cat-tabs-1 > .tabs__list", (list) => list.hasAttribute("aria-orientation")),
    };
    await pause(450);
    check(
      horizontal.seen === "tab-b,tab-b,tab-b,tab-c,tab-a,tab-c" && !horizontal.orientation,
      `cards: arrow keys in a horizontal tab list (${JSON.stringify(horizontal)})`,
    );
    mark = await marker(tabs, "cat-tabs-1", "::after");
    check(
      mark.drawn && near(mark.mark.left, mark.tab.left) && near(mark.mark.width, mark.tab.width) &&
        near(mark.mark.top + mark.mark.height, mark.list.bottom) && mark.mark.height <= 3,
      `cards: the horizontal indicator is not under the selected tab (${JSON.stringify(mark)})`,
    );

    /* ---- pills: the thumb is the selected tab's box, in both orientations */
    const thumbAligned = (m: Mark) =>
      m.drawn && near(m.mark.left, m.tab.left) && near(m.mark.top, m.tab.top) && near(m.mark.width, m.tab.width) &&
      near(m.mark.height, m.tab.height);
    for (const [id, next] of [["cat-tabs-pills", "tab-p-team"], ["cat-tabs-vp", "tab-vp-team"]]) {
      const before = await marker(tabs, id, "::before");
      await click(tabs, `#${next}`);
      await pause(450);
      const after = await marker(tabs, id, "::before");
      const paint = await tabs.$eval(`#${id} > .tabs__list`, (list) => {
        const tab = list.querySelector('[aria-selected="true"]')!;
        const other = list.querySelector('[aria-selected="false"]')!;
        return {
          thumb: getComputedStyle(list, "::before").backgroundColor,
          bar: getComputedStyle(list, "::after").display,
          tab: getComputedStyle(tab).backgroundColor,
          colour: getComputedStyle(tab).color,
          other: getComputedStyle(other).color,
        };
      });
      check(
        thumbAligned(before) && after.id === next && thumbAligned(after) && before.id !== after.id,
        `cards: the pill thumb of #${id} is not the selected tab's box (${JSON.stringify({ before, after })})`,
      );
      check(
        paint.thumb !== "rgba(0, 0, 0, 0)" && paint.tab === "rgba(0, 0, 0, 0)" && paint.colour !== paint.other &&
          paint.bar === "none",
        `cards: the pill thumb of #${id} is not what paints the selected tab (${JSON.stringify(paint)})`,
      );
    }
    await focusTab(tabs, "tab-vp-team");
    const pillKeys = await press(tabs, ["ArrowDown", "ArrowRight", "ArrowUp"], "cat-tabs-vp");
    check(pillKeys === "audit,audit,team", `cards: arrow keys in a vertical pill list (${pillKeys})`);

    /* ---- disabled tabs: not by click, not by the keys */
    const disabledLook = await tabs.$eval("#tab-d-billing", (el) => ({
      aria: el.getAttribute("aria-disabled"),
      tabindex: el.getAttribute("tabindex"),
      cursor: getComputedStyle(el).cursor,
      opacity: Number(getComputedStyle(el).opacity),
    }));
    check(
      disabledLook.aria === "true" && disabledLook.tabindex === "-1" && disabledLook.cursor === "not-allowed" &&
        disabledLook.opacity < 1,
      `cards: a disabled tab (${JSON.stringify(disabledLook)})`,
    );
    await click(tabs, "#tab-d-billing");
    await pause();
    const refused = await selected(tabs, "cat-tabs-dis");
    check(
      refused.tab === "tab-d-general" && refused.panel === "panel-d-general",
      `cards: a click activates a disabled tab (${JSON.stringify(refused)})`,
    );
    await focusTab(tabs, "tab-d-general");
    const skipped = await press(tabs, ["ArrowRight", "ArrowRight", "ArrowLeft", "End", "Home"], "cat-tabs-dis");
    check(skipped === "team,general,team,team,general", `cards: arrow keys must skip disabled tabs (${skipped})`);

    /* ---- a strip longer than its box: no scrollbar, the selected tab in view, the page left alone */
    const strip = () =>
      tabs.$eval("#cat-tabs-long > .tabs__list", (el) => {
        const list = el as HTMLElement;
        const tab = list.querySelector<HTMLElement>('[aria-selected="true"]')!;
        const l = list.getBoundingClientRect();
        const t = tab.getBoundingClientRect();
        return {
          id: tab.id,
          longer: list.scrollWidth > list.clientWidth + 40,
          scrollbar: getComputedStyle(list).scrollbarWidth,
          bar: list.offsetHeight - list.clientHeight,
          scrollLeft: Math.round(list.scrollLeft),
          inView: t.left >= l.left - 0.5 && t.right <= l.right + 0.5,
          pageY: scrollY,
          pageOverflow: document.documentElement.scrollWidth - innerWidth,
        };
      });
    await tabs.evaluate(() => {
      const w = window as unknown as { changes: string[] };
      w.changes = [];
      document.addEventListener("tabs:change", (e) => w.changes.push((e as CustomEvent).detail.tab.id));
    });
    const loaded = await strip();
    check(
      loaded.id === "tab-m-august" && loaded.longer && loaded.scrollbar === "none" && loaded.bar === 0 &&
        loaded.scrollLeft > 0 && loaded.inView && loaded.pageOverflow <= 0,
      `cards: a long tab strip must scroll, without a scrollbar, to its selected tab (${JSON.stringify(loaded)})`,
    );
    mark = await marker(tabs, "cat-tabs-long", "::after");
    check(
      near(mark.mark.left, mark.tab.left) && near(mark.mark.width, mark.tab.width),
      `cards: the indicator of a scrolled strip is off its tab (${JSON.stringify(mark)})`,
    );
    // Keys walk the strip from a page scrolled somewhere else entirely: the
    // strip scrolls, the page does not move.
    await tabs.evaluate(() => scrollTo({ top: 120, behavior: "instant" }));
    await focusTab(tabs, "tab-m-august");
    await tabs.keyboard.press("Home");
    await pause(450);
    const home = await strip();
    await tabs.keyboard.press("End");
    await pause(450);
    const end = await strip();
    mark = await marker(tabs, "cat-tabs-long", "::after");
    const changes = await tabs.evaluate(() => (window as unknown as { changes: string[] }).changes);
    check(
      home.id === "tab-m-january" && home.scrollLeft === 0 && home.inView && home.pageY === 120 &&
        end.id === "tab-m-october" && end.scrollLeft > loaded.scrollLeft && end.inView && end.pageY === 120 &&
        near(mark.mark.left, mark.tab.left),
      `cards: keys along a long strip must scroll the strip and never the page (${
        JSON.stringify({ home, end, mark })
      })`,
    );
    check(
      changes.join() === "tab-m-january,tab-m-october",
      `cards: tabs:change must fire once per change (${changes})`,
    );
    // A swap elsewhere leaves a strip the person scrolled where it is; a
    // swap that brings the tabs shows their selected tab again.
    const swaps = await tabs.evaluate(() => {
      const list = document.querySelector<HTMLElement>("#cat-tabs-long > .tabs__list")!;
      list.scrollLeft = 0;
      document.getElementById("cat-tabs-1")!.dispatchEvent(
        new CustomEvent("rapid:swapped", { bubbles: true, detail: {} }),
      );
      const elsewhere = list.scrollLeft;
      list.closest(".tabs")!.dispatchEvent(new CustomEvent("rapid:swapped", { bubbles: true, detail: {} }));
      return { elsewhere, own: list.scrollLeft };
    });
    check(
      swaps.elsewhere === 0 && swaps.own > 0,
      `cards: a swap elsewhere re-scrolls a tab strip, or its own swap does not (${JSON.stringify(swaps)})`,
    );

    /* ---- right to left: the rail on the left, the thumb from the right */
    const rtlBeside = await tabs.$eval("#cat-tabs-rtl", (rootEl) => ({
      listLeft: rootEl.querySelector(".tabs__list")!.getBoundingClientRect().left,
      panelRight: rootEl.querySelector<HTMLElement>(".tabs__panel:not([hidden])")!.getBoundingClientRect().right,
    }));
    mark = await marker(tabs, "cat-tabs-rtl", "::after");
    check(
      rtlBeside.listLeft >= rtlBeside.panelRight && mark.id === "tab-r-team" && railAligned(mark, "left"),
      `cards: a right-to-left vertical list (${JSON.stringify({ rtlBeside, mark })})`,
    );
    await click(tabs, "#tab-rp-audit");
    await pause(450);
    mark = await marker(tabs, "cat-tabs-rtl-pills", "::before");
    check(
      mark.id === "tab-rp-audit" && thumbAligned(mark),
      `cards: the pill thumb in a right-to-left list is off its tab (${JSON.stringify(mark)})`,
    );

    /* ---- TabLinks take the same variant and orientation */
    mark = await marker(tabs, "cat-tablinks-pills", "::before");
    const linkPill = await tabs.$eval("#cat-tablinks-pills [aria-current=page]", (el) => ({
      text: el.textContent?.replace(/\s+/g, " ").trim(),
      tag: el.tagName,
    }));
    check(
      thumbAligned(mark) && linkPill.tag === "A" && linkPill.text === "Clicks 12",
      `cards: TabLinks pills (${JSON.stringify({ mark, linkPill })})`,
    );
    mark = await marker(tabs, "cat-tablinks-v", "::after");
    const linkColumn = await tabs.$$eval(
      "#cat-tablinks-v .tabs__tab",
      (links) =>
        links.map((a) => a.getBoundingClientRect()).map((r) => ({ left: r.left, top: r.top, bottom: r.bottom })),
    );
    check(
      railAligned(mark, "right") &&
        linkColumn.every((r, i) =>
          i === 0 || (r.top >= linkColumn[i - 1].bottom - 1 && near(r.left, linkColumn[0].left))
        ),
      `cards: TabLinks vertical (${JSON.stringify({ mark, linkColumn })})`,
    );
    await tabs.close();

    /* ---- a #tab- deep link: not to a disabled tab */
    const toDisabled = await open("tabs", { hash: "#tab-d-billing" });
    await pause(400);
    const stayed = await selected(toDisabled, "cat-tabs-dis");
    await toDisabled.close();
    const toEnabled = await open("tabs", { hash: "#tab-d-team" });
    await pause(400);
    const went = await selected(toEnabled, "cat-tabs-dis");
    await toEnabled.close();
    check(
      stayed.tab === "tab-d-general" && stayed.panel === "panel-d-general" && went.tab === "tab-d-team" &&
        went.panel === "panel-d-team",
      `cards: a deep link must not activate a disabled tab (${JSON.stringify({ stayed, went })})`,
    );

    /* ---- below 768px a vertical list is the horizontal strip, keys and all */
    const phone = await open("tabs", { width: 375, height: 800 });
    await pause(400);
    const strip375 = await phone.$eval("#cat-tabs-v", (rootEl) => {
      const list = rootEl.querySelector(".tabs__list")!;
      const panel = rootEl.querySelector<HTMLElement>(".tabs__panel:not([hidden])")!;
      return {
        orientation: list.getAttribute("aria-orientation"),
        direction: getComputedStyle(list).flexDirection,
        above: list.getBoundingClientRect().bottom <= panel.getBoundingClientRect().top + 1,
        overflow: document.documentElement.scrollWidth - innerWidth,
      };
    });
    await focusTab(phone, "tab-v-billing");
    const keys375 = await press(phone, ["ArrowDown", "ArrowRight", "ArrowLeft", "ArrowUp"], "cat-tabs-v");
    await pause(450);
    mark = await marker(phone, "cat-tabs-v", "::after");
    check(
      strip375.orientation === "horizontal" && strip375.direction === "row" && strip375.above &&
        strip375.overflow <= 0 && keys375 === "billing,team,billing,billing" &&
        near(mark.mark.left, mark.tab.left) && near(mark.mark.width, mark.tab.width) && mark.mark.height <= 3,
      `cards@375: a vertical tab list must be a horizontal strip (${JSON.stringify({ strip375, keys375, mark })})`,
    );
    const pills375 = await marker(phone, "cat-tabs-vp", "::before");
    check(thumbAligned(pills375), `cards@375: the pill thumb of a vertical list (${JSON.stringify(pills375)})`);
    await phone.close();

    /* ---- scripting off: the selected tab carries its own marker */
    const plain = await open("tabs", { js: false });
    const own = await plain.evaluate(() => {
      const clear = "rgba(0, 0, 0, 0)";
      const pick = (id: string) =>
        document.querySelector<HTMLElement>(`#${id} > .tabs__list > [aria-selected="true"]`)!;
      const v = getComputedStyle(pick("cat-tabs-v"));
      const rootEl = document.getElementById("cat-tabs-v")!;
      return {
        rail: v.borderRightColor !== clear && parseFloat(v.borderRightWidth) >= 2 &&
          parseFloat(v.borderBottomWidth) === 0,
        pill: getComputedStyle(pick("cat-tabs-pills")).backgroundColor !== clear,
        pillV: getComputedStyle(pick("cat-tabs-vp")).backgroundColor !== clear,
        underline: getComputedStyle(pick("cat-tabs-1")).borderBottomColor !== clear,
        beside: rootEl.querySelector(".tabs__list")!.getBoundingClientRect().right <=
          rootEl.querySelector<HTMLElement>(".tabs__panel:not([hidden])")!.getBoundingClientRect().left,
        panels: rootEl.querySelectorAll(".tabs__panel:not([hidden])").length,
      };
    });
    check(
      own.rail && own.pill && own.pillV && own.underline && own.beside && own.panels === 1,
      `cards: with scripting off the selected tab has no marker of its own (${JSON.stringify(own)})`,
    );
    await plain.close();
  }
}

/**
 * DataTable detail rows through a page that shrinks to nothing and back
 * (2026-12-02). Chrome makes the page 1×1 while it takes a full-page
 * screenshot; data-table.js measured the scroll box then and wrote a 0px
 * detail width, and a frame painted before the observer caught up showed
 * every open detail one word per line — the visual suite's intermittent
 * data-table failure on CI. Read in the first frame after the restore,
 * before any ResizeObserver has run, the detail must already be whole.
 */
async function detailWidthAfterShrink(group: string): Promise<void> {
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

/**
 * Section 3 of the library review (2026-12-02). A floating panel re-placed
 * on every scroll event restarted its fade-in, so a tooltip read opacity 0
 * while the page scrolled; every list option carried an SVG tick of its
 * own; and a revealed block kept `will-change`, which made it the
 * containing block of every fixed descendant.
 */
async function perfFixes(group: string): Promise<void> {
  const open = async (name: string) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width: 1280, height: 900 });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (perf): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };
  const frame = (p: Page) => p.evaluate(() => new Promise((r) => requestAnimationFrame(() => r(null))));

  if (group === "actions") {
    const p = await open("tooltip");
    // A trigger large enough that 15px of scroll keeps the pointer on it.
    const trigger = (await p.$(".tooltip:not(.info-tip)"))!;
    await trigger.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await trigger.hover();
    await pause(500);
    const seen: string[] = [];
    for (let i = 0; i < 5; i++) {
      await p.evaluate(() => scrollBy({ top: 3, behavior: "instant" }));
      await frame(p);
      seen.push(
        await p.evaluate(() => {
          const bubble = document.querySelector(".tooltip__content.is-open");
          return bubble ? getComputedStyle(bubble).opacity : "closed";
        }),
      );
    }
    check(
      seen.every((o) => Number(o) >= 0.95),
      `actions: an open tooltip stays visible while the page scrolls (opacity one frame after each 3px: ${
        seen.join(" ")
      })`,
    );
    await p.close();

    // uiFloat.fit on a panel that is still fading in neither restarts nor ends its animation. The test is the
    // animation object itself: the old fit cancelled it and a new one began, which event counts cannot tell apart.
    const q = await open("popover");
    const fit = await q.evaluate(async () => {
      const panel = document.getElementById("gh-card")!;
      const ends: EventTarget[] = [];
      panel.addEventListener("animationend", (e) => ends.push(e.target!));
      document.querySelector<HTMLElement>('[data-popover-trigger][aria-controls="gh-card"]')!.click();
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const anim = document.getAnimations().find((a) => {
        const target = (a.effect as KeyframeEffect | null)?.target;
        return target instanceof Element && (target === panel || panel.contains(target));
      });
      if (!anim) return "no enter animation ran";
      const target = (anim.effect as KeyframeEffect).target as HTMLElement;
      // Pending until the compositor takes it (currentTime stays 0 until then): wait for it to tick.
      await anim.ready;
      await new Promise((r) => requestAnimationFrame(r));
      const before = anim.currentTime as number;
      if (!(before > 0)) return `the animation had not started (${before})`;
      (globalThis as unknown as { uiFloat: { fit: (el: Element) => unknown } }).uiFloat.fit(target);
      const same = target.getAnimations()[0] === anim;
      const state = `${same ? "same animation" : "replaced"}, ${anim.playState}, ${
        anim.currentTime === before ? "same time" : `${Math.round(before)} → ${anim.currentTime} ms`
      }`;
      await new Promise((r) => setTimeout(r, 800));
      return `${state}, ${ends.filter((el) => el === target).length} end`;
    });
    check(
      fit === "same animation, running, same time, 1 end",
      `actions: uiFloat.fit mid-fade leaves the animation alone (${fit})`,
    );
    await q.close();
  }

  if (group === "forms") {
    for (const name of ["select", "combobox", "timepicker"]) {
      const p = await open(name);
      const r = await p.evaluate(() => {
        const ticks = [...document.querySelectorAll(".combobox__check, .timepicker__check")];
        const picked = ticks.find((t) => t.closest('[aria-selected="true"]'));
        const mark = picked ? getComputedStyle(picked, "::before") : undefined;
        return {
          ticks: ticks.length,
          drawn: ticks.filter((t) => t.childElementCount > 0).length,
          shown: mark ? `${getComputedStyle(picked!).visibility} ${mark.borderRightWidth} ${mark.height}` : "none",
        };
      });
      check(
        r.ticks > 0 && r.drawn === 0 && /^visible 2px [1-9]/.test(r.shown),
        `forms: ${name} options draw their tick in CSS, not one element tree each (${JSON.stringify(r)})`,
      );
      await p.close();
    }
  }

  if (group === "marketing") {
    const p = await open("reveal");
    for (let i = 0; i < 24; i++) {
      await p.evaluate(() => scrollBy({ top: 600, behavior: "instant" }));
      await pause(100);
    }
    await pause(1200);
    const r = await p.evaluate(() => {
      const revealed = [...document.querySelectorAll<HTMLElement>(".reveal.is-revealed")];
      const holding = revealed.filter((el) => getComputedStyle(el).willChange !== "auto").length;
      const probe = document.createElement("div");
      probe.style.position = "fixed";
      probe.style.top = "0";
      probe.style.left = "0";
      probe.style.width = "1px";
      probe.style.height = "1px";
      revealed[0]?.append(probe);
      const at = probe.getBoundingClientRect();
      probe.remove();
      return { revealed: revealed.length, holding, fixedAt: `${Math.round(at.left)},${Math.round(at.top)}` };
    });
    check(
      r.revealed > 0 && r.holding === 0 && r.fixedAt === "0,0",
      `marketing: a revealed block lets go of will-change and of its fixed descendants (${JSON.stringify(r)})`,
    );
    await p.close();
  }
}

/**
 * Issues #121–#125 (2026-12-02): the chart engine's style hashes for a
 * strict CSP, a confirm dialog heading per trigger, Modal resetOnClose
 * (and every kit control following a form reset), the html editor's
 * Visual / HTML source view with its sanitise step, and Select's
 * `searchable` threshold.
 */
/** Explorer: the client switch, search on the page, right-click / Shift+F10 opening the row's menu, tiles on a phone. */
async function explorerChecks(group: string): Promise<void> {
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
    head: el.querySelector("thead")!.getBoundingClientRect().height,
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
  const box = await row!.boundingBox();
  await p.mouse.click(box!.x + 300, box!.y + box!.height / 2, { button: "right" });
  await pause(300);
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

async function issueAsks(group: string): Promise<void> {
  const open = async (name: string) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width: 1280, height: 900 });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (issues): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };

  if (group === "charts") {
    // #121 — every <style> ApexCharts injects is covered by APEXCHARTS.styleHashes, and nothing listed is stale.
    const { APEXCHARTS } = await import("../../components/chart/chart.ts");
    const p = await open("chart");
    await pause(2500);
    const sheets = await p.$$eval("style", (els) => els.map((el) => el.textContent ?? ""));
    const seen = new Set<string>();
    for (const text of sheets) {
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
      seen.add(`'sha256-${btoa(String.fromCharCode(...new Uint8Array(digest)))}'`);
    }
    const listed = new Set(APEXCHARTS.styleHashes);
    const unlisted = [...seen].filter((h) => !listed.has(h));
    const stale = [...listed].filter((h) => !seen.has(h));
    check(
      sheets.length > 0 && unlisted.length === 0 && stale.length === 0,
      `charts: APEXCHARTS.styleHashes is out of date for ApexCharts ${APEXCHARTS.version} (${
        JSON.stringify({ styles: sheets.length, unlisted, stale })
      })`,
    );
    await p.close();
  }

  if (group === "feedback") {
    const p = await open("modal");
    // #122 — data-confirm-title names the heading for one trigger; the next trigger gets the dialog's own back.
    const asked = async (trigger: string) => {
      await p.click(trigger);
      await pause(400);
      const state = await p.$eval("#confirm-dialog", (d) => ({
        open: (d as HTMLDialogElement).open,
        title: d.querySelector(".modal__title")?.textContent,
        text: d.querySelector("[data-confirm-text]")?.textContent,
        ok: d.querySelector("[data-confirm-ok-text]")?.textContent,
      }));
      await p.click("#confirm-dialog .modal__footer [data-modal-close]");
      await pause(500);
      return state;
    };
    const own = await asked("#cat-confirm-title");
    const plain = await asked("#cat-confirm-plain");
    check(
      own.open && own.title === "Delete this invoice?" && own.ok === "Delete" && plain.open &&
        plain.title === "Are you sure?" && plain.text === "Archive INV-2048?",
      `feedback: data-confirm-title (${JSON.stringify({ own, plain })})`,
    );

    // #123 — resetOnClose: values, the validator's state and every kit control go back to what was rendered.
    const read = () =>
      p.evaluate(() => {
        const form = document.querySelector<HTMLFormElement>("#cat-modal-reset-form")!;
        const name = form.querySelector<HTMLInputElement>("#cat-mr-name")!;
        const text = (sel: string) => form.querySelector(sel)?.textContent?.trim() ?? null;
        return {
          name: name.value,
          invalid: name.getAttribute("aria-invalid"),
          errors: form.querySelectorAll(".form-field__error").length,
          touched: form.querySelectorAll("[data-touched]").length,
          counter: text("[data-counter-for='cat-mr-name']"),
          plan: form.querySelector<HTMLSelectElement>("#cat-mr-plan-native")!.value,
          planShown: text("#cat-mr-plan [data-select-text]"),
          date: form.querySelector<HTMLInputElement>("#cat-mr-start [data-datepicker-start]")!.value,
          dateShown: text("#cat-mr-start [data-datepicker-label]"),
          time: form.querySelector<HTMLInputElement>("#cat-mr-at-value")!.value,
          hour: form.querySelector<HTMLInputElement>("#cat-mr-at")!.value,
        };
      });
    await p.click("#cat-modal-reset-open");
    await pause(500);
    const rendered = await read();
    await p.type("#cat-mr-name", "Apollo");
    await p.$eval("#cat-mr-plan-native", (el) => {
      (el as HTMLSelectElement).value = "org";
      el.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await p.click("#cat-mr-start [data-datepicker-trigger]");
    await pause(400);
    await p.$eval('#cat-mr-start button[data-day="2026-09-20"]', (el) => (el as HTMLElement).click());
    await pause(400);
    await p.click("#cat-mr-at");
    await p.keyboard.type("1145");
    await p.$eval("#cat-mr-name", (el) => {
      (el as HTMLInputElement).value = "";
      el.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await p.click("#cat-modal-reset-form button[type=submit]");
    await pause(300);
    const edited = await read();
    check(
      edited.plan === "org" && edited.planShown === "Organisation" && edited.date === "2026-09-20" &&
        edited.time === "11:45" && edited.invalid === "true" && edited.errors === 1,
      `feedback: the form in the dialog did not take the edits this check makes (${JSON.stringify(edited)})`,
    );
    await p.click("#cat-modal-reset-form [data-modal-close]");
    await pause(700);
    await p.click("#cat-modal-reset-open");
    await pause(500);
    const again = await read();
    check(
      JSON.stringify(again) === JSON.stringify(rendered) && again.errors === 0 && again.invalid === null &&
        again.touched === 0 && again.planShown === "Team" && again.date === "2026-09-14" && again.time === "09:30" &&
        again.hour === "09",
      `feedback: Modal resetOnClose left state behind (${JSON.stringify({ rendered, again })})`,
    );
    await p.close();
  }

  if (group === "forms") {
    // #142 — uiFloat places a fixed panel against its containing block (a transformed bar makes itself
    // one), and follow() re-places it when the panel's own size changes or the bar comes to rest.
    const fl = await open("combobox");
    const floated = await fl.evaluate(async () => {
      const float = (globalThis as unknown as {
        uiFloat: {
          place: (a: Element, p: Element, o: object) => string;
          follow: (a: Element, p: Element, o: object) => () => void;
        };
      }).uiFloat;
      const settle = () => new Promise((done) => setTimeout(done, 150));
      const bar = document.createElement("div");
      bar.setAttribute("data-dropdown-clip", "");
      for (
        const [k, v] of [["position", "fixed"], ["left", "200px"], ["top", "300px"], ["width", "400px"], [
          "transform",
          "translate(30px, 40px)",
        ]]
      ) bar.style.setProperty(k, v);
      const anchor = document.createElement("button");
      anchor.textContent = "Anchor";
      const panel = document.createElement("div");
      for (const [k, v] of [["position", "fixed"], ["width", "120px"], ["height", "80px"]]) {
        panel.style.setProperty(k, v);
      }
      bar.append(anchor, panel);
      document.body.append(bar);
      const gap = (side: string) => {
        const a = anchor.getBoundingClientRect();
        const r = panel.getBoundingClientRect();
        return side === "top"
          ? { x: Math.round(r.left - a.left), y: Math.round(a.top - r.bottom) }
          : { x: Math.round(r.left - a.left), y: Math.round(r.top - a.bottom) };
      };
      float.place(anchor, panel, { side: "bottom", align: "start", offset: 4 });
      const placed = gap("bottom");
      const stop = float.follow(anchor, panel, { side: "top", align: "start", offset: 4 });
      const above = gap("top");
      panel.style.setProperty("height", "30px"); // results narrowed the list
      await settle();
      const shrunk = gap("top");
      bar.style.setProperty("transform", "none"); // the bar came to rest without one
      bar.dispatchEvent(new Event("transitionend", { bubbles: true }));
      await settle();
      const rested = gap("top");
      stop();
      bar.remove();
      return { placed, above, shrunk, rested };
    });
    const at = (g: { x: number; y: number }) => Math.abs(g.x) <= 1 && Math.abs(g.y - 4) <= 1;
    check(
      at(floated.placed) && at(floated.above) && at(floated.shrunk) && at(floated.rested),
      `forms: uiFloat under a transformed bar, and follow() on a size change (#142) (${JSON.stringify(floated)})`,
    );
    await fl.close();

    // #125 — searchable as a threshold.
    const sel = await open("select");
    const boxes = await sel.evaluate(() => ({
      few: !!document.querySelector("#cat-sel-few-list [data-combobox-search]"),
      many: !!document.querySelector("#cat-sel-many-list [data-combobox-search]"),
    }));
    check(!boxes.few && boxes.many, `forms: Select searchable threshold (${JSON.stringify(boxes)})`);
    await sel.close();

    // #124 — the html editor's HTML view, and what comes back from it.
    const ed = await open("editor");
    const view = () =>
      ed.$eval("#cat-ed-source-editor", (rootEl) => {
        const ta = rootEl.querySelector<HTMLTextAreaElement>("textarea.editor__source")!;
        const surface = rootEl.querySelector<HTMLElement>("[data-editor-surface]")!;
        const pressed = (v: string) => rootEl.querySelector(`[data-editor-view="${v}"]`)?.getAttribute("aria-pressed");
        return {
          view: rootEl.getAttribute("data-editor-view"),
          source: getComputedStyle(ta).display,
          surface: getComputedStyle(surface).display,
          visual: pressed("visual"),
          html: pressed("source"),
          tools: [...rootEl.querySelectorAll<HTMLButtonElement>(".editor__toolbar [data-editor-cmd]")].filter((b) =>
            !b.disabled
          ).length,
          text: ta.value,
          live: surface.innerHTML,
          message: rootEl.querySelector("[data-editor-message]")?.textContent ?? "",
        };
      });
    const resting = await view();
    await ed.click('#cat-ed-source-editor [data-editor-view="source"]');
    await pause();
    const inSource = await view();
    check(
      resting.view === null && resting.source === "none" && resting.visual === "true" && resting.tools > 0 &&
        inSource.view === "source" && inSource.source === "block" && inSource.surface === "none" &&
        inSource.html === "true" && inSource.tools === 0 && inSource.text.includes("<h2>Welcome</h2>"),
      `forms: the editor's HTML view (${JSON.stringify({ resting, inSource }).slice(0, 600)})`,
    );
    // Hand-written source with everything a whitelist must stop.
    const hostile = '<p>Hi <b onclick="window.__owned=1">there</b></p><script>window.__owned=2<\/script>' +
      '<img src="x" onerror="window.__owned=3"><a href="javascript:window.__owned=4">link</a>';
    await ed.$eval("#cat-ed-source-editor textarea.editor__source", (el, hostile) => {
      (el as HTMLTextAreaElement).value = hostile;
      el.dispatchEvent(new Event("input", { bubbles: true }));
      (el as HTMLTextAreaElement).focus();
    }, hostile);
    // Ctrl+B is a Markdown shortcut in markdown mode: it must leave HTML source alone.
    await ed.keyboard.down("Control");
    await ed.keyboard.press("b");
    await ed.keyboard.up("Control");
    const afterKey = (await view()).text;
    await ed.click('#cat-ed-source-editor [data-editor-view="visual"]');
    await pause(400);
    const back = await view();
    const owned = await ed.evaluate(() => (window as unknown as { __owned?: number }).__owned ?? null);
    check(
      afterKey === hostile && back.view === null && back.surface !== "none" && back.tools > 0 &&
        back.live.includes("there") && !/<script|onerror|onclick|javascript:/i.test(back.live) &&
        !/<script|onerror|onclick|javascript:/i.test(back.text) && owned === null,
      `forms: hand-written HTML came back into the editor uncleaned (${
        JSON.stringify({ afterKey: afterKey === hostile, back, owned }).slice(0, 700)
      })`,
    );

    // With a sanitise route the server's answer is what comes back; a failed request keeps the HTML view.
    type Sent = { url: string; method?: string; body?: string; swap?: string | null };
    await ed.evaluate(() => {
      const w = window as unknown as { sent: unknown[]; failNext: boolean };
      w.sent = [];
      w.failNext = false;
      document.querySelector("#cat-ed-source-editor")!.setAttribute("data-editor-sanitize", "/clean");
      globalThis.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
        const headers = new Headers(init?.headers);
        w.sent.push({
          url: String(input),
          method: init?.method,
          body: String(init?.body),
          swap: headers.get("rapid-swap"),
        });
        return w.failNext
          ? Promise.reject(new Error("offline"))
          : Promise.resolve(new Response("<p>Cleaned by the <em>server</em></p>", { status: 200 }));
      };
    });
    const typeSource = async (text: string) => {
      await ed.click('#cat-ed-source-editor [data-editor-view="source"]');
      await pause();
      await ed.$eval("#cat-ed-source-editor textarea.editor__source", (el, text) => {
        (el as HTMLTextAreaElement).value = text;
        el.dispatchEvent(new Event("input", { bubbles: true }));
      }, text);
      await ed.click('#cat-ed-source-editor [data-editor-view="visual"]');
      await pause(400);
    };
    await typeSource("<p>raw <font>text</font></p>");
    const served = await view();
    const sent = await ed.evaluate(() => (window as unknown as { sent: Sent[] }).sent);
    await ed.evaluate(() => {
      (window as unknown as { failNext: boolean }).failNext = true;
    });
    await typeSource("<p>not checked</p>");
    const refused = await view();
    check(
      sent.length === 1 && sent[0].url === "/clean" && sent[0].method === "POST" && sent[0].swap === "1" &&
        new URLSearchParams(sent[0].body).get("html") === "<p>raw <font>text</font></p>" &&
        served.view === null && served.live === "<p>Cleaned by the <em>server</em></p>" &&
        refused.view === "source" && refused.text === "<p>not checked</p>" && refused.message !== "" &&
        refused.live === served.live,
      `forms: the editor's sanitise route (${JSON.stringify({ sent, served, refused }).slice(0, 800)})`,
    );

    // Paste: formatting kept through the whitelist, Ctrl/Cmd+Shift+V plain,
    // and that shortcut's mark gone once no paste followed it.
    const pasteInto = (shift: boolean, wait: number) =>
      ed.$eval(
        "#cat-ed-rich-editor",
        async (rootEl, shift, wait) => {
          const surface = rootEl.querySelector<HTMLElement>("[data-editor-surface]")!;
          surface.focus();
          surface.innerHTML = "<p><br></p>";
          const range = document.createRange();
          range.selectNodeContents(surface.firstElementChild!);
          getSelection()!.removeAllRanges();
          getSelection()!.addRange(range);
          if (shift) {
            surface.dispatchEvent(
              new KeyboardEvent("keydown", { key: "V", ctrlKey: true, shiftKey: true, bubbles: true }),
            );
          }
          await new Promise((r) => setTimeout(r, wait));
          const data = new DataTransfer();
          data.setData(
            "text/html",
            '<b>bold</b><script>alert(1)</script><span style="color:red" onclick="x()">t</span>',
          );
          data.setData("text/plain", "bold t");
          surface.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
          return surface.innerHTML;
        },
        shift,
        wait,
      );
    const rich = await pasteInto(false, 0);
    const plain = await pasteInto(true, 0);
    const stale = await pasteInto(true, 1200);
    check(
      /<(b|strong)>bold<\/(b|strong)>/.test(rich) && !/script|style=|onclick/.test(rich) &&
        !/<(b|strong)>/.test(plain) && plain.includes("bold t") && /<(b|strong)>bold/.test(stale),
      `forms: editor paste (rich ${rich}, plain ${plain}, after a stale Shift+V ${stale})`,
    );
    await ed.close();

    // #140 — Form({ layout: false }) leaves the <form> to its own class: a filter bar stays a row, a
    // one-button form sits inline and its button keeps its own width (a .form column stretched it).
    const fm = await open("form");
    const bare = await fm.evaluate(() => {
      const bar = document.querySelector<HTMLFormElement>("#cat-form-bare-bar")!;
      const out = document.querySelector<HTMLFormElement>("#cat-form-bare-out")!;
      const plain = document.querySelector<HTMLFormElement>("#cat-form-1")!;
      const button = out.querySelector<HTMLElement>("button")!;
      return {
        barClass: bar.className,
        barDirection: getComputedStyle(bar).flexDirection,
        barTall: bar.getBoundingClientRect().height,
        controlHeight: bar.querySelector<HTMLElement>("input")!.getBoundingClientRect().height,
        // One row: the bar's three controls (search, select, button) side by side, tops level.
        tops: [...bar.children].filter((el) => el.getClientRects().length > 0)
          .map((el) => Math.round(el.getBoundingClientRect().top)),
        outClass: out.className,
        outDisplay: getComputedStyle(out).display,
        buttonWidth: button.getBoundingClientRect().width,
        parentWidth: out.parentElement!.getBoundingClientRect().width,
        csrf: !!out.querySelector('input[type="hidden"][name="_csrf"]'),
        plainClass: plain.className,
      };
    });
    check(
      bare.barClass === "d-flex gap-2 align-items-center" && bare.barDirection === "row" &&
        bare.barTall < bare.controlHeight * 2 && bare.tops.length === 3 &&
        bare.tops.every((top) => Math.abs(top - bare.tops[0]) <= 2) &&
        bare.outClass === "d-inline" && bare.outDisplay === "inline" && bare.buttonWidth < bare.parentWidth / 2 &&
        bare.csrf && bare.plainClass === "form",
      `forms: Form({ layout: false }) (${JSON.stringify(bare)})`,
    );
    await fm.close();
  }
}

/**
 * The bugs the 2026-12 review of the library found, each reproduced in
 * Chrome before it was fixed: a code already in an OTP submitting itself,
 * `Input({ type: "date" })` dropping `required`, forms inside forms
 * (DataTable row actions, Dropzone Remove), a tab deep link overriding a
 * later choice, a filter value matching inside another word, disabled
 * buttons answering hover, the Menubar's no-script fallback, the RTL
 * drawer, and taps in a browser whose click carries no pointerType
 * (simulated: a touch pointerdown, then a bare MouseEvent click).
 */
async function reviewFixes(group: string): Promise<void> {
  type Options = { width?: number; js?: boolean; hash?: string; before?: () => void; path?: string };
  const open = async (name: string, o: Options = {}) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width: o.width ?? 1280, height: 900 });
    if (o.js === false) await p.setJavaScriptEnabled(false);
    else p.on("pageerror", (e) => fail(`${fileOf(name)} (review): pageerror: ${e}`));
    if (o.before) await p.evaluateOnNewDocument(o.before);
    await p.goto(`file://${root}/${o.path ?? fileOf(name)}${o.hash ?? ""}`, {
      waitUntil: "networkidle0",
      timeout: 30000,
    });
    return p;
  };
  // A click as Safari sends it: the pointer events say "touch" (or
  // "mouse"), the click itself is a MouseEvent with no pointerType.
  const bareClick = (p: Page, selector: string, pointerType: string) =>
    p.$eval(selector, (el, pointerType) => {
      const at = { bubbles: true, cancelable: true, pointerType, isPrimary: true };
      el.dispatchEvent(new PointerEvent("pointerdown", at));
      el.dispatchEvent(new PointerEvent("pointerup", at));
      el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 }));
    }, pointerType);

  if (group === "forms") {
    // OTP: the wrong code the server re-rendered is not submitted again —
    // not on load, not after a swap elsewhere — and a changed digit is.
    const otp = await open("otp", {
      before: () => {
        const w = window as unknown as { submits: number; completes: string[] };
        w.submits = 0;
        w.completes = [];
        document.addEventListener("submit", (e) => {
          w.submits++;
          e.preventDefault();
        }, true);
        document.addEventListener("otp:complete", (e) => w.completes.push((e as CustomEvent).detail.value));
      },
    });
    const otpState = () =>
      otp.evaluate(() => {
        const w = window as unknown as { submits: number; completes: string[] };
        const rootEl = document.querySelector("#cat-otp-refill-value")!.closest("[data-otp]")!;
        return {
          submits: w.submits,
          completes: w.completes,
          cells: [...rootEl.querySelectorAll<HTMLInputElement>(".otp__cell")].map((c) => c.value).join(""),
          carrier: rootEl.querySelector<HTMLInputElement>(".otp__value")!.value,
        };
      });
    await pause();
    let state = await otpState();
    check(
      state.submits === 0 && state.completes.length === 0 && state.cells === "4821",
      `forms: a code already in an OTP is submitted on load (${JSON.stringify(state)})`,
    );
    await otp.evaluate(() =>
      document.body.dispatchEvent(new CustomEvent("rapid:swapped", { bubbles: true, detail: {} }))
    );
    await pause();
    state = await otpState();
    check(state.submits === 0, `forms: a swap elsewhere re-submits the OTP's code (${JSON.stringify(state)})`);
    const cells = await otp.$$("#cat-otp-form .otp__cell");
    await cells[3].focus();
    await otp.keyboard.type("7");
    await pause();
    state = await otpState();
    check(
      state.submits === 1 && state.completes.join() === "4827" && state.carrier === "4827",
      `forms: a changed digit of a full OTP code does not submit once (${JSON.stringify(state)})`,
    );
    await otp.close();

    // A required date picker. In a validated form: Save with no date shows
    // the message on the picker and keeps the page; a pick clears it.
    const dp = await open("datepicker");
    const picker = (id: string) =>
      dp.$eval(`#${id}`, (el) => {
        const trigger = el.querySelector<HTMLElement>("[data-datepicker-trigger]")!;
        const field = el.closest(".form-field")!;
        const input = el.querySelector<HTMLInputElement>("[data-datepicker-start]")!;
        return {
          invalid: trigger.getAttribute("aria-invalid"),
          border: getComputedStyle(trigger).borderTopColor,
          error: field.querySelector(".form-field__error")?.textContent ?? null,
          describedBy: trigger.getAttribute("aria-describedby"),
          focused: document.activeElement === trigger,
          type: input.type,
          shown: getComputedStyle(input).display,
          value: input.value,
        };
      });
    const resting = await picker("cat-dp-req");
    check(
      resting.type === "date" && resting.shown === "none" && resting.invalid === null,
      `forms: a required picker's field must stay a (hidden) date input (${JSON.stringify(resting)})`,
    );
    const urlBefore = dp.url();
    await dp.click("#cat-dp-form button[type=submit]");
    await pause();
    const refused = await picker("cat-dp-req");
    check(
      dp.url() === urlBefore && refused.invalid === "true" && refused.error === "Pick a start date." &&
        refused.focused && refused.border !== resting.border && (refused.describedBy ?? "").includes("-error"),
      `forms: a required date picker lets an empty form through (${JSON.stringify(refused)})`,
    );
    await dp.click("#cat-dp-req [data-datepicker-trigger]");
    await pause(400);
    await dp.$eval("#cat-dp-req button[data-day]:not([disabled])", (el) => (el as HTMLElement).click());
    await pause(400);
    const picked = await picker("cat-dp-req");
    check(
      picked.invalid === null && picked.error === null && /^\d{4}-\d{2}-\d{2}$/.test(picked.value),
      `forms: picking a date leaves the required error up (${JSON.stringify(picked)})`,
    );

    // In a plain form the browser's own check is taken over: same message
    // slot, the submit stays blocked; a start without an end is not enough.
    await dp.click("#cat-dp-plain button[type=submit]");
    await pause();
    const plain = await picker("cat-dp-req-range");
    check(
      dp.url() === urlBefore && plain.invalid === "true" && plain.error === "Pick the dates of the stay.",
      `forms: a required range in a plain form is not reported on the picker (${JSON.stringify(plain)})`,
    );
    await dp.click("#cat-dp-req-range [data-datepicker-trigger]");
    await pause(400);
    const dayButtons = "#cat-dp-req-range button[data-day]:not([disabled])";
    await dp.$$eval(dayButtons, (els) => (els[9] as HTMLElement).click());
    await pause();
    const half = await dp.$eval(
      "#cat-dp-req-range [data-datepicker-start]",
      (el) => (el as HTMLInputElement).validationMessage,
    );
    check(half === "Pick an end date.", `forms: a required range with no end counts as answered ("${half}")`);
    await dp.$$eval(dayButtons, (els) => (els[12] as HTMLElement).click());
    await pause(400);
    const whole = await picker("cat-dp-req-range");
    check(
      whole.invalid === null && whole.error === null,
      `forms: a complete required range still shows its error (${JSON.stringify(whole)})`,
    );
    await dp.close();

    // Dropzone with stored files in an upload form: no form inside the
    // form, Remove and Upload both belong to it, Remove posts to its own
    // route without validating or uploading.
    const dz = await open("dropzone");
    const owners = await dz.evaluate(() => {
      const form = document.querySelector<HTMLFormElement>("#cat-dz-form-3")!;
      const removes = [...form.querySelectorAll<HTMLButtonElement>(".dropzone__remove")];
      const upload = form.querySelector<HTMLButtonElement>(".form-actions button[type=submit]")!;
      return {
        inner: form.querySelectorAll("form").length,
        removes: removes.length,
        owned: removes.every((b) => b.form === form),
        upload: upload.form === form,
        actions: removes.map((b) => new URL(b.formAction).search),
        post: removes.every((b) =>
          b.formMethod === "post" && b.formNoValidate && b.formEnctype === "application/x-www-form-urlencoded" &&
          b.dataset.method === "post" && b.dataset.target === "#cat-dz-3"
        ),
      };
    });
    check(
      owners.inner === 0 && owners.removes === 2 && owners.owned && owners.upload && owners.post &&
        owners.actions.join() === "?remove=contract.pdf,?remove=logo.png",
      `forms: Dropzone Remove inside an upload form (${JSON.stringify(owners)})`,
    );
    await dz.close();

    // A tap on a Select where the click has no pointerType (Safari): the
    // list opens and the search box is left alone, so no keyboard covers it.
    const sel = await open("select");
    const tapped = async (pointerType: string) => {
      await bareClick(sel, "#cat-sel-size-sm", pointerType);
      await pause(400);
      const result = await sel.evaluate(() => ({
        open: document.querySelector("#cat-sel-size-sm")!.getAttribute("aria-expanded"),
        inSearch: document.activeElement?.matches("[data-combobox-search]") ?? false,
      }));
      // Close it again with a click elsewhere (focus never moved in, so
      // Escape would go to the page).
      await sel.evaluate(() => document.body.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 })));
      await pause(400);
      return result;
    };
    const byFinger = await tapped("touch");
    const byMouse = await tapped("mouse");
    check(
      byFinger.open === "true" && !byFinger.inSearch && byMouse.open === "true" && byMouse.inSearch,
      `forms: a tap whose click has no pointerType focuses the Select's search box (${
        JSON.stringify({ byFinger, byMouse })
      })`,
    );
    await sel.close();
  }

  if (group === "data") {
    // DataTable: a row action that posts keeps its own form, the bulk form
    // holds only the bar, and the row checkboxes still post with it.
    const dt = await open("data-table");
    const forms = await dt.evaluate(() => {
      const table = document.querySelector("#cat-dt-adv")!;
      const bulk = table.querySelector<HTMLFormElement>("form.data-table__form")!;
      const rowButtons = [...table.querySelectorAll<HTMLButtonElement>("tbody button[type=submit]")];
      const boxes = [...table.querySelectorAll<HTMLInputElement>("[data-select-row]")];
      boxes[0].checked = true;
      const keys = [...new FormData(bulk).keys()];
      const bar = table.querySelector<HTMLElement>("[data-bulk-bar]")!;
      return {
        rowButtons: rowButtons.length,
        rowForms: table.querySelectorAll("tbody form.data-table__row-action-form").length,
        own: rowButtons.every((b) => b.form?.classList.contains("data-table__row-action-form")),
        stray: [...bulk.elements].filter((el) => el.closest("tbody") && !el.matches("[data-select-row]")).length,
        boxes: boxes.length > 0 && boxes.every((b) => b.form === bulk),
        posted: keys.includes(boxes[0].name),
        barInForm: bar.closest("form") === bulk,
        formBox: getComputedStyle(bulk).display,
      };
    });
    check(
      forms.rowButtons > 0 && forms.rowForms === forms.rowButtons && forms.own && forms.stray === 0 && forms.boxes &&
        forms.posted && forms.barInForm && forms.formBox === "contents",
      `data: DataTable row actions and the bulk form (${JSON.stringify(forms)})`,
    );

    // filter.js: a filter value matches whole words, in one element.
    const kept = await dt.evaluate(() => {
      const scope = document.createElement("div");
      scope.setAttribute("data-filter-scope", "");
      const select = document.createElement("select");
      select.setAttribute("data-table-filter", "");
      for (const value of ["", "Active"]) select.add(new Option(value || "All", value));
      const search = document.createElement("input");
      search.setAttribute("data-table-search", "");
      const table = document.createElement("table");
      const body = table.createTBody();
      for (const [name, status] of [["Acme Co", "Active"], ["Beta", "Inactive"], ["Coactive Ltd", "Paused"]]) {
        const tr = body.insertRow();
        tr.insertCell().textContent = name;
        tr.insertCell().textContent = status;
      }
      scope.append(select, search, table);
      document.body.append(scope);
      const visible = () => [...body.rows].filter((r) => !r.hidden).map((r) => r.cells[0].textContent);
      select.value = "Active";
      select.dispatchEvent(new Event("change", { bubbles: true }));
      const filtered = visible();
      select.value = "";
      select.dispatchEvent(new Event("change", { bubbles: true }));
      search.value = "active";
      search.dispatchEvent(new Event("input", { bubbles: true }));
      const searched = visible();
      scope.remove();
      return { filtered, searched };
    });
    check(
      kept.filtered.join() === "Acme Co" && kept.searched.length === 3,
      `data: a filter value matches inside other words, or the search stopped matching anywhere (${
        JSON.stringify(kept)
      })`,
    );
    await dt.close();
  }

  if (group === "cards") {
    // Tabs: a #tab deep link picks the tab once. A later swap elsewhere
    // must not undo the tab the person chose since; a swap that brings the
    // tabs themselves follows the hash again.
    const probe = await open("tabs");
    const ids = await probe.$$eval(".tabs", (all) => {
      const tabs = all.find((t) => t.querySelectorAll(":scope > .tabs__list > button.tabs__tab[id]").length > 1)!;
      return [...tabs.querySelectorAll(":scope > .tabs__list > button.tabs__tab")].map((t) => t.id);
    });
    await probe.close();
    const tabs = await open("tabs", { hash: `#${ids[1]}` });
    await pause(400);
    // Within the one Tabs the ids came from: other cases on the page reuse
    // "tab-a" / "tab-b", and the deep link (so this check) is about the first.
    const selected = () =>
      tabs.evaluate((id) => {
        const tabsRoot = document.querySelector(`.tabs__tab#${id}`)!.closest(".tabs")!;
        return tabsRoot.querySelector(':scope > .tabs__list > .tabs__tab[aria-selected="true"]')?.id ?? null;
      }, ids[1]);
    const linked = await selected();
    await tabs.evaluate((id) => (document.querySelector(`.tabs__tab#${id}`) as HTMLElement).click(), ids[0]);
    // "Elsewhere" is a node that does not hold the tabs (rAPId dispatches on
    // the swap target; <body> would mean the tabs themselves had arrived).
    await tabs.$eval("h1", (el) => el.dispatchEvent(new CustomEvent("rapid:swapped", { bubbles: true, detail: {} })));
    await pause();
    const afterSwap = await selected();
    await tabs.evaluate(
      (id) =>
        document.querySelector(`.tabs__tab#${id}`)!.closest(".tabs")!.dispatchEvent(
          new CustomEvent("rapid:swapped", { bubbles: true, detail: {} }),
        ),
      ids[0],
    );
    await pause();
    const afterOwnSwap = await selected();
    check(
      linked === ids[1] && afterSwap === ids[0] && afterOwnSwap === ids[1],
      `cards: a tab deep link after swaps (${JSON.stringify({ linked, afterSwap, afterOwnSwap, ids })})`,
    );
    await tabs.close();
  }

  if (group === "navigation") {
    // Menubar with scripting off: the menus sit in flow under their buttons.
    const bar = await open("menubar", { js: false });
    const panels = await bar.$$eval(".menubar__panel", (els) =>
      els.map((el) => {
        const style = getComputedStyle(el);
        return { display: style.display, position: style.position, height: el.getBoundingClientRect().height };
      }));
    check(
      panels.length > 0 && panels.every((p) => p.display === "block" && p.position === "static" && p.height > 0),
      `navigation: the Menubar's menus are unreachable with scripting off (${JSON.stringify(panels.slice(0, 2))})`,
    );
    await bar.close();
    // ...and scripted, they are closed until asked for.
    const live = await open("menubar");
    const closed = await live.$$eval(
      ".menubar__panel",
      (els) => els.every((el) => getComputedStyle(el).display === "none"),
    );
    check(closed, "navigation: the Menubar's menus are open on a scripted page");
    await live.close();

    // The drawer in a right-to-left page waits off the right edge, not
    // across the content.
    const rtl = await open("sidebar", { width: 375, path: "frames/sidebar.html" });
    const drawer = await rtl.evaluate(() => {
      document.documentElement.setAttribute("dir", "rtl");
      const el = document.querySelector<HTMLElement>(".sidebar")!;
      const r = el.getBoundingClientRect();
      return { left: Math.round(r.left), width: Math.round(r.width), viewport: innerWidth };
    });
    check(
      drawer.width > 0 && drawer.left >= drawer.viewport,
      `navigation: the closed drawer covers a right-to-left page (${JSON.stringify(drawer)})`,
    );
    await rtl.close();
  }

  if (group === "actions") {
    // A disabled button does not answer the pointer, whatever its variant.
    const btn = await open("button");
    await btn.evaluate(() => {
      const row = document.createElement("p");
      row.id = "review-disabled";
      for (const variant of ["", "outline", "subtle", "ghost", "accent", "danger", "secondary"]) {
        const b = document.createElement("button");
        b.className = variant ? `btn btn--${variant}` : "btn";
        b.disabled = true;
        b.textContent = variant || "default";
        row.append(b);
      }
      document.querySelector("main")!.prepend(row);
    });
    const paint = (p: Page, i: number) =>
      p.$eval(`#review-disabled button:nth-child(${i})`, (el) => {
        const s = getComputedStyle(el);
        return [s.color, s.backgroundColor, s.borderTopColor, s.filter].join(" | ");
      });
    const moved: string[] = [];
    for (let i = 1; i <= 7; i++) {
      await btn.mouse.move(0, 0);
      await pause(200);
      const before = await paint(btn, i);
      await btn.hover(`#review-disabled button:nth-child(${i})`);
      await pause(200);
      const after = await paint(btn, i);
      if (before !== after) moved.push(`${i}: ${before} → ${after}`);
    }
    check(moved.length === 0, `actions: disabled buttons change on hover (${moved.join("; ")})`);
    await btn.close();

    // Tooltip: a tap whose click has no pointerType shows the bubble; a
    // click from the keyboard does not toggle it.
    const tip = await open("tooltip");
    const first = await tip.$eval("[data-tooltip]", (el) => {
      el.id ||= "review-tip";
      return el.id;
    });
    const openNow = () => tip.$eval(`#${first} > .tooltip__content`, (el) => el.classList.contains("is-open"));
    await bareClick(tip, `#${first}`, "touch");
    await pause(300);
    const afterTap = await openNow();
    await tip.$eval(`#${first}`, (el) => el.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 0 })));
    await pause(300);
    const afterKey = await openNow();
    check(
      afterTap && afterKey,
      `actions: tooltip on a tap without pointerType (${JSON.stringify({ afterTap, afterKey })})`,
    );
    await tip.close();

    // A real tap. Chrome focuses a button on press, so focusin showed the
    // bubble before the click, and the click's toggle hid it again: a first
    // tap showed nothing (WebKit on Linux the same; the engine suite found it).
    const finger = await open("tooltip");
    await finger.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true });
    await finger.reload({ waitUntil: "networkidle0" });
    const trigger = '[aria-describedby="cat-tip"]';
    const shown = () => finger.$eval("#cat-tip", (el) => el.classList.contains("is-open"));
    await finger.$eval(trigger, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await finger.tap(trigger);
    await pause(400);
    const firstTap = await shown();
    await finger.tap(trigger);
    await pause(500);
    const secondTap = await shown();
    check(
      firstTap && !secondTap,
      `actions: a first tap shows a tooltip, a second hides it (${JSON.stringify({ firstTap, secondTap })})`,
    );
    await finger.close();
  }

  if (group === "marketing") {
    // Lightbox: a caption passed as Html shows its markup; a text caption stays text.
    const lb = await open("lightbox");
    await lb.$eval("#cat-lb-thumb-0", (el) => (el as HTMLElement).click());
    await pause(500);
    const first = await lb.$eval("#cat-lb [data-lightbox-caption]", (el) => ({
      strong: el.querySelector("strong")?.textContent ?? null,
      text: el.textContent,
    }));
    await lb.keyboard.press("ArrowRight");
    await pause(400);
    const second = await lb.$eval("#cat-lb [data-lightbox-caption]", (el) => ({
      children: el.children.length,
      text: el.textContent,
    }));
    check(
      first.strong === "Figure 1." && !first.text?.includes("[object") && second.children === 0 &&
        second.text === "Caption for photograph 2",
      `marketing: Lightbox captions (${JSON.stringify({ first, second })})`,
    );
    await lb.close();
  }
}

/**
 * The range Slider and the Progress family (2026-12-02). Slider `range`:
 * two native inputs on one track — both values and the span painted
 * between them, thumbs that meet and never cross (not even for a listener
 * of the page), thumbs stacked mid-track and at either end, the keyboard,
 * a press on the track, a unit, a scale, RTL, disabled, a form reset,
 * 375px, and a page without the script. Progress: the fill each tone
 * paints (read off the screen: the engines' pseudo-elements have no
 * computed style to ask), sizes, label and value, indeterminate with and
 * without reduced motion, stripes, RTL, forced colours; ProgressRing's
 * arc; Meter's three readings.
 */
async function rangeAndProgress(group: string): Promise<void> {
  const open = async (name: string, width = 1280, js = true) => {
    const p = await browser.newPage();
    await p.setJavaScriptEnabled(js);
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width, height: 900 });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (range and progress): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };

  if (group === "forms") {
    const p = await open("slider");
    const state = (id: string, on: Page = p) =>
      on.$eval(`#${id}`, (from) => {
        const root = from.closest<HTMLElement>("[data-slider]")!;
        const to = root.querySelector<HTMLInputElement>("[data-slider-to]")!;
        return {
          from: Number((from as HTMLInputElement).value),
          to: Number(to.value),
          span: `${root.style.getPropertyValue("--slider-from")} ${root.style.getPropertyValue("--slider-to")}`,
          out: root.querySelector("[data-slider-output]")?.textContent ?? "",
          pinned: root.getAttribute("data-slider-pinned") ?? "",
          spoken: [from, to].map((input) => input.getAttribute("aria-valuetext") ?? ""),
        };
      });
    /** The viewport point of a value on a slider's track. */
    const pointAt = (id: string, value: number, on: Page = p) =>
      on.$eval(`#${id}`, async (from, value) => {
        const input = from as HTMLInputElement;
        const track = input.parentElement!;
        // Measure once the page has stopped moving. A focus() earlier in the
        // block starts a smooth scroll (the reset's html:focus-within), and an
        // instant scrollIntoView does not stop it: the press then landed where
        // the thumb had been (Chrome 159 on Linux, every run). Timers, not
        // frames: a page behind another tab gets no frames.
        for (let i = 0, last = NaN; i < 60; i++) {
          track.scrollIntoView({ block: "center", behavior: "instant" });
          await new Promise((done) => setTimeout(done, 32));
          if (scrollY === last) break;
          last = scrollY;
        }
        const box = track.getBoundingClientRect();
        let part = (value - Number(input.min)) / (Number(input.max) - Number(input.min));
        if (getComputedStyle(input).direction === "rtl") part = 1 - part;
        return { x: box.left + part * box.width, y: box.top + box.height / 2 };
      }, value);
    const under = (id: string, value: number, on: Page = p) =>
      pointAt(id, value, on).then(({ x, y }) => on.evaluate((x, y) => document.elementFromPoint(x, y)?.id ?? "", x, y));
    /** A real drag: press at one value, move in steps, let go at another. */
    const drag = async (id: string, start: number, end: number, on: Page = p) => {
      const a = await pointAt(id, start, on);
      const b = await pointAt(id, end, on);
      await on.mouse.move(a.x, a.y);
      await on.mouse.down();
      for (let i = 1; i <= 10; i++) await on.mouse.move(a.x + ((b.x - a.x) * i) / 10, a.y);
      await on.mouse.up();
    };

    // On load: both values, the span painted between them, two named fields.
    const load = await state("cat-sl-range");
    const painted = await p.$eval("#cat-sl-range", (from) => {
      const root = from.closest<HTMLElement>("[data-slider]")!;
      const track = from.parentElement!.getBoundingClientRect();
      const centre = (selector: string) => {
        const box = root.querySelector(selector)!.getBoundingClientRect();
        return ((box.left + box.width / 2 - track.left) / track.width) * 100;
      };
      const fill = root.querySelector(".slider__fill")!.getBoundingClientRect();
      const to = root.querySelector<HTMLInputElement>("[data-slider-to]")!;
      return {
        thumbs: [centre(".slider__thumb--from"), centre(".slider__thumb--to")].map(Math.round),
        fill: [fill.left - track.left, fill.right - track.left].map((x) => Math.round((x / track.width) * 100)),
        names: [(from as HTMLInputElement).name, to.name].join(),
        ids: [from.id, to.id].join(),
        types: [(from as HTMLInputElement).type, to.type].join(),
        opacity: [from, to].map((input) => getComputedStyle(input).opacity).join(),
        single: root.style.getPropertyValue("--slider-pct"),
        group: `${from.parentElement!.getAttribute("role")}:${from.parentElement!.getAttribute("aria-labelledby")}`,
        labelled: [from, to].map((input) =>
          (input.getAttribute("aria-labelledby") ?? "").split(" ").map((id) => document.getElementById(id)?.textContent)
            .join(" ")
        ).join("|"),
      };
    });
    check(
      load.from === 20 && load.to === 80 && load.span === "20.00% 80.00%" && load.out === "20 – 80" &&
        painted.thumbs.join() === "20,80" && painted.fill.join() === "20,80" && painted.names === "price,price_end" &&
        painted.ids === "cat-sl-range,cat-sl-range-end" && painted.types === "range,range" &&
        painted.opacity === "0,0" && painted.single === "" && painted.group === "group:cat-sl-range-label" &&
        painted.labelled === "Price From|Price To",
      `forms: range Slider on load (${JSON.stringify({ load, painted })})`,
    );
    // Each painted thumb has its own native thumb under it, and nothing but the thumbs takes a press.
    const hit = [await under("cat-sl-range", 20), await under("cat-sl-range", 80), await under("cat-sl-range", 50)];
    check(
      hit.join() === "cat-sl-range,cat-sl-range-end,",
      `forms: range Slider thumbs do not take the pointer where they are painted (${hit})`,
    );

    // What a listener of the page sees: never crossed values, and slider:change with both.
    await p.evaluate(() => {
      const seen = { crossed: 0, detail: "" };
      Object.assign(window, { rangeSeen: seen });
      document.querySelectorAll("[data-slider-range]").forEach((root) => {
        root.addEventListener("input", () => {
          const [a, b] = ["[data-slider-from]", "[data-slider-to]"].map((s) =>
            Number(root.querySelector<HTMLInputElement>(s)!.value)
          );
          if (a > b) seen.crossed++;
        });
      });
      document.addEventListener("slider:change", (event) => {
        seen.detail = JSON.stringify((event as CustomEvent).detail);
      });
    });
    const seen = () =>
      p.evaluate(() => (window as unknown as { rangeSeen: { crossed: number; detail: string } }).rangeSeen);

    // A drag moves one thumb and the span with it.
    await drag("cat-sl-range", 20, 50);
    const moved = await state("cat-sl-range");
    check(
      moved.from === 50 && moved.to === 80 && moved.span === "50.00% 80.00%" && moved.out === "50 – 80" &&
        (await seen()).detail === '{"value":50,"valueEnd":80}',
      `forms: range Slider drag (${JSON.stringify({ moved, seen: await seen() })})`,
    );
    // Dragged past the other thumb it stops on it; letting go over the track beyond moves nothing else.
    await drag("cat-sl-range", 50, 95);
    const met = await state("cat-sl-range");
    check(
      met.from === 80 && met.to === 80 && met.span === "80.00% 80.00%" && (await seen()).crossed === 0,
      `forms: range Slider thumbs cross, or one jumps (${JSON.stringify({ met, seen: await seen() })})`,
    );
    // Stacked mid-track, the press cannot choose a thumb: the direction does.
    await drag("cat-sl-range", 80, 40);
    const pulledDown = await state("cat-sl-range");
    await drag("cat-sl-range", 80, 20); // the upper thumb, down onto the lower one
    const metAgain = await state("cat-sl-range");
    await drag("cat-sl-range", 40, 70);
    const pulledUp = await state("cat-sl-range");
    check(
      pulledDown.from === 40 && pulledDown.to === 80 && metAgain.from === 40 && metAgain.to === 40 &&
        pulledUp.from === 40 && pulledUp.to === 70 && (await seen()).crossed === 0,
      `forms: range Slider stacked thumbs (${JSON.stringify({ pulledDown, metAgain, pulledUp, seen: await seen() })})`,
    );

    // Met at an end of the track: the thumb that can still move is the one under the pointer.
    const top = { state: await state("cat-sl-top"), under: await under("cat-sl-top", 100) };
    await drag("cat-sl-top", 100, 60);
    const topAfter = await state("cat-sl-top");
    const bottom = { state: await state("cat-sl-bottom"), under: await under("cat-sl-bottom", 0) };
    await drag("cat-sl-bottom", 0, 35);
    const bottomAfter = await state("cat-sl-bottom");
    check(
      top.state.pinned === "to" && top.under === "cat-sl-top" && topAfter.from === 60 && topAfter.to === 100 &&
        topAfter.pinned === "" && bottom.state.pinned === "from" && bottom.under === "cat-sl-bottom-end" &&
        bottomAfter.from === 0 && bottomAfter.to === 35,
      `forms: range Slider thumbs met at an end (${JSON.stringify({ top, topAfter, bottom, bottomAfter })})`,
    );

    // The keyboard is the browser's; the stop is ours. The ring is on the focused thumb only.
    await p.focus("#cat-sl-range");
    await p.keyboard.press("ArrowRight");
    await p.keyboard.press("ArrowRight");
    const stepped = await state("cat-sl-range");
    await p.keyboard.press("End");
    const ended = await state("cat-sl-range");
    const rings = await p.$eval("#cat-sl-range", (from) => {
      const root = from.closest("[data-slider]")!;
      return [".slider__thumb--from", ".slider__thumb--to"].map((s) =>
        getComputedStyle(root.querySelector(s)!).outlineStyle
      ).join();
    });
    await p.keyboard.press("Tab");
    const tabbed = await p.evaluate(() => document.activeElement?.id);
    await p.keyboard.press("Home");
    const homed = await state("cat-sl-range");
    await p.keyboard.press("ArrowRight");
    const nudged = await state("cat-sl-range");
    check(
      stepped.from === 42 && stepped.to === 70 && ended.from === 70 && ended.to === 70 && rings === "solid,none" &&
        tabbed === "cat-sl-range-end" && homed.from === 70 && homed.to === 70 && nudged.to === 71 &&
        nudged.span === "70.00% 71.00%",
      `forms: range Slider keyboard (${JSON.stringify({ stepped, ended, rings, tabbed, homed, nudged })})`,
    );

    // minGap, a unit, and the thumbs' own names.
    const gapLoad = await state("cat-sl-gap");
    await drag("cat-sl-gap", 6, 40);
    const gapHeld = await state("cat-sl-gap");
    await p.focus("#cat-sl-gap-end");
    await p.keyboard.press("Home");
    const gapKey = await state("cat-sl-gap");
    check(
      gapLoad.out === "6 people to 21 people" && gapLoad.spoken.join() === "6 people,21 people" &&
        gapHeld.from === 16 &&
        gapHeld.to === 21 && gapHeld.out === "16 people to 21 people" && gapHeld.spoken[0] === "16 people" &&
        gapKey.from === 16 && gapKey.to === 21,
      `forms: range Slider minGap and unit (${JSON.stringify({ gapLoad, gapHeld, gapKey })})`,
    );

    // format() ran on the server: its words are there until a thumb moves, then the number is.
    const formatted = await state("cat-sl-format");
    const far = await pointAt("cat-sl-format", 900);
    await p.mouse.click(far.x, far.y);
    const clickedHigh = await state("cat-sl-format");
    const near = await pointAt("cat-sl-format", 50);
    await p.mouse.click(near.x, near.y);
    const clickedLow = await state("cat-sl-format");
    const focused = await p.evaluate(() => document.activeElement?.id);
    check(
      formatted.out === "$200 – $650" && formatted.spoken.join() === "$200,$650" && clickedHigh.from === 200 &&
        clickedHigh.to === 900 && clickedHigh.out === "200 – 900" && clickedHigh.spoken.join() === "," &&
        clickedLow.from === 50 && clickedLow.to === 900 && focused === "cat-sl-format",
      `forms: range Slider format and a press on the track (${
        JSON.stringify({ formatted, clickedHigh, clickedLow, focused })
      })`,
    );

    // A scale: a notch on every step (the track's ends stand for the first and the last), both labels in the
    // output, both marked under the track.
    const scale = () =>
      p.$eval("#cat-sl-steps", (from) => {
        const root = from.closest("[data-slider]")!;
        const track = from.parentElement!.getBoundingClientRect();
        const ticks = [...root.querySelectorAll(".slider__tick")];
        return {
          ticks: ticks.map((tick) => {
            const box = tick.getBoundingClientRect();
            return Math.round(((box.left + box.width / 2 - track.left) / track.width) * 100);
          }).join(),
          drawn: ticks.filter((tick) => {
            const box = tick.getBoundingClientRect();
            return box.width > 0 && box.height > 0 && getComputedStyle(tick).visibility === "visible";
          }).length,
          active: [...root.querySelectorAll(".slider__scale-item--active")].map((item) => item.textContent).join(),
        };
      });
    const scaleLoad = { ...(await state("cat-sl-steps")), ...(await scale()) };
    await drag("cat-sl-steps", 3, 4);
    const scaleMoved = { ...(await state("cat-sl-steps")), ...(await scale()) };
    check(
      scaleLoad.ticks === "0,25,50,75,100" && scaleLoad.drawn === 3 && scaleLoad.out === "S – L" &&
        scaleLoad.active === "S,L" &&
        scaleLoad.spoken.join() === "S,L" && scaleMoved.to === 4 && scaleMoved.out === "S – XL" &&
        scaleMoved.active === "S,XL" && scaleMoved.spoken.join() === "S,XL" && scaleMoved.span === "25.00% 100.00%",
      `forms: range Slider with a scale (${JSON.stringify({ scaleLoad, scaleMoved })})`,
    );

    // RTL: the lower thumb is on the right, a drag to the left raises it, the span stays between the two.
    const rtlBox = await p.$eval("#cat-sl-rtl", (from) => {
      const root = from.closest("[data-slider]")!;
      const left = (s: string) => Math.round(root.querySelector(s)!.getBoundingClientRect().left);
      const fill = root.querySelector(".slider__fill")!.getBoundingClientRect();
      const mid = (s: string) => {
        const box = root.querySelector(s)!.getBoundingClientRect();
        return box.left + box.width / 2;
      };
      return {
        fromRight: left(".slider__thumb--from") > left(".slider__thumb--to"),
        between: Math.abs(fill.left - mid(".slider__thumb--to")) < 1 &&
          Math.abs(fill.right - mid(".slider__thumb--from")) < 1,
      };
    });
    const rtlUnder = await under("cat-sl-rtl", 20);
    const before = await pointAt("cat-sl-rtl", 20);
    const after = await pointAt("cat-sl-rtl", 40);
    await drag("cat-sl-rtl", 20, 40);
    const rtlDragged = await state("cat-sl-rtl");
    const high = await pointAt("cat-sl-rtl", 90);
    await p.mouse.click(high.x, high.y);
    const rtlClicked = await state("cat-sl-rtl");
    check(
      rtlBox.fromRight && rtlBox.between && rtlUnder === "cat-sl-rtl" && after.x < before.x && rtlDragged.from === 40 &&
        rtlDragged.to === 60 && rtlClicked.to === 90 && rtlClicked.span === "40.00% 90.00%",
      `forms: range Slider in RTL (${JSON.stringify({ rtlBox, rtlUnder, rtlDragged, rtlClicked })})`,
    );

    // Disabled: nothing moves it, and it does not look live.
    await drag("cat-sl-off", 30, 50);
    const off = await pointAt("cat-sl-off", 90);
    await p.mouse.click(off.x, off.y);
    const locked = {
      ...(await state("cat-sl-off")),
      fill: await p.$eval(
        "#cat-sl-off",
        (from) => getComputedStyle(from.closest("[data-slider]")!.querySelector(".slider__fill")!).backgroundColor,
      ),
      live: await p.$eval(
        "#cat-sl-range",
        (from) => getComputedStyle(from.closest("[data-slider]")!.querySelector(".slider__fill")!).backgroundColor,
      ),
    };
    check(
      locked.from === 30 && locked.to === 70 && locked.fill !== locked.live,
      `forms: a disabled range Slider (${JSON.stringify(locked)})`,
    );

    // In a FormField: the pair is named, the value sits on the label's line, and a reset puts everything back.
    const field = await p.$eval("#cat-sl-window", (from) => {
      const root = from.closest("[data-slider]")!;
      const label = root.parentElement!.querySelector(".form-field__label")!.getBoundingClientRect();
      const out = root.querySelector("[data-slider-output]")!.getBoundingClientRect();
      return {
        group: `${from.parentElement!.getAttribute("role")}:${from.parentElement!.getAttribute("aria-label")}`,
        sameLine: Math.abs((out.top + out.bottom) / 2 - (label.top + label.bottom) / 2) < 4,
        posted: [...new FormData(from.closest("form")!).entries()].map((pair) => pair.join("=")).join("&"),
      };
    });
    await drag("cat-sl-window", 10, 12);
    const changedField = await state("cat-sl-window");
    await p.click("#cat-sl-form button[type=reset]");
    await pause(100);
    const resetField = await state("cat-sl-window");
    check(
      field.group === "group:Delivery window" && field.sameLine && field.posted === "window=10&window_end=14" &&
        changedField.from === 12 && changedField.out === "12 h – 14 h" && resetField.from === 10 &&
        resetField.to === 14 && resetField.span === "16.67% 50.00%" && resetField.out === "10 h – 14 h",
      `forms: range Slider in a form (${JSON.stringify({ field, changedField, resetField })})`,
    );
    await p.close();

    // 375px: nothing overflows, and a thumb still drags.
    const phone = await open("slider", 375);
    const phoneOverflow = await phone.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    await drag("cat-sl-range", 20, 50, phone);
    const phoneMoved = await state("cat-sl-range", phone);
    check(
      phoneOverflow <= 0 && phoneMoved.from === 50 && phoneMoved.to === 80,
      `forms: range Slider at 375px (${JSON.stringify({ phoneOverflow, phoneMoved })})`,
    );
    await phone.close();

    // No script: two plain native ranges, stacked and labelled; nothing painted claims a value.
    const plain = await open("slider", 1280, false);
    const bare = await plain.$eval("#cat-sl-gap", (from) => {
      const root = from.closest("[data-slider]")!;
      const to = root.querySelector<HTMLInputElement>("[data-slider-to]")!;
      const labels = [...root.querySelectorAll<HTMLLabelElement>(".slider__thumb-label")];
      const shown = (el: Element) => {
        const box = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        return box.width > 0 && box.height > 0 && style.visibility === "visible" && style.opacity === "1";
      };
      const row = (a: Element, b: Element) => {
        const [x, y] = [a.getBoundingClientRect(), b.getBoundingClientRect()];
        return x.right <= y.left && x.top < y.bottom && y.top < x.bottom;
      };
      return {
        inputs: [from, to].map(shown).join(),
        position: getComputedStyle(from).position,
        appearance: getComputedStyle(from).appearance,
        stacked: to.getBoundingClientRect().top >= from.getBoundingClientRect().bottom - 1,
        labels: labels.map((label) => (shown(label) ? `${label.textContent}>${label.htmlFor}` : "hidden")).join(),
        beside: row(labels[0], from) && row(labels[1], to),
        painted: [".slider__track", ".slider__fill", ".slider__thumb--from", ".slider__thumb--to"].map((s) =>
          getComputedStyle(root.querySelector(s)!).display
        ).join(),
        output: getComputedStyle(root.querySelector("[data-slider-output]")!).display,
        overflow: document.documentElement.scrollWidth - innerWidth,
      };
    });
    // Still a control: the browser's own keys move it.
    await plain.focus("#cat-sl-gap");
    await plain.keyboard.press("ArrowRight");
    const bareValue = await plain.$eval("#cat-sl-gap", (from) => (from as HTMLInputElement).value);
    const bareField = await plain.$eval("#cat-sl-window", (from) => {
      const root = from.closest("[data-slider]")!;
      const label = root.parentElement!.querySelector(".form-field__label")!.getBoundingClientRect();
      return from.parentElement!.getBoundingClientRect().top >= label.bottom - 1;
    });
    check(
      bare.inputs === "true,true" && bare.position === "static" && bare.appearance === "auto" && bare.stacked &&
        bare.labels === "Smallest team>cat-sl-gap,Largest team>cat-sl-gap-end" && bare.beside &&
        bare.painted === "none,none,none,none" && bare.output === "none" && bare.overflow <= 0 && bareValue === "7" &&
        bareField,
      `forms: range Slider without the script (${JSON.stringify({ bare, bareValue, bareField })})`,
    );
    await plain.close();
  }

  if (group === "data") {
    const p = await open("progress");
    /** Colours painted inside an element, at fractions of its box, read from a screenshot of it. */
    const paintedAt = async (selector: string, points: [number, number][], on: Page = p): Promise<number[][]> => {
      const el = (await on.$(selector))!;
      await el.evaluate((node) => node.scrollIntoView({ block: "center", behavior: "instant" }));
      const png = await el.screenshot({ encoding: "base64" });
      return on.evaluate(
        async (png, points) => {
          const img = new Image();
          img.src = `data:image/png;base64,${png}`;
          await img.decode();
          const canvas = document.createElement("canvas");
          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;
          const ctx = canvas.getContext("2d")!;
          ctx.drawImage(img, 0, 0);
          return points.map(([x, y]) =>
            [
              ...ctx.getImageData(
                Math.min(canvas.width - 1, Math.floor(canvas.width * x)),
                Math.min(canvas.height - 1, Math.floor(canvas.height * y)),
                1,
                1,
              ).data,
            ].slice(0, 3)
          );
        },
        png,
        points,
      );
    };
    /** A colour (a token, or a system colour) as the browser resolves it. */
    const colour = (value: string, on: Page = p) =>
      on.evaluate((value) => {
        const probe = document.createElement("span");
        probe.style.setProperty("color", value);
        document.body.append(probe);
        const rgb = (getComputedStyle(probe).color.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
        probe.remove();
        return rgb;
      }, value);
    const same = (a: number[], b: number[]) => a.length === 3 && a.every((v, i) => Math.abs(v - b[i]) <= 6);
    const track = await colour("var(--color-border)");

    // Tones: the fill is the tone's colour, the rest of the track is not.
    const tones: Record<string, string> = {
      neutral: "--color-secondary",
      success: "--color-success",
      warning: "--color-warning",
      danger: "--color-danger",
      info: "--color-info",
      accent: "--color-accent",
    };
    for (const [tone, token] of Object.entries(tones)) {
      const want = await colour(`var(${token})`);
      const [fill, rest] = await paintedAt(`#cat-pg-${tone}`, [[0.3, 0.5], [0.8, 0.5]]);
      check(
        same(fill, want) && same(rest, track) && !same(fill, track),
        `data: Progress tone ${tone} paints ${fill} on ${rest}, expected ${want} on ${track}`,
      );
    }
    const [plainFill] = await paintedAt("#cat-pg-label", [[0.1, 0.5]]);
    check(
      same(plainFill, await colour("var(--color-primary)")),
      `data: Progress without a tone paints ${plainFill}, expected the primary colour`,
    );

    // Sizes, label and value, the bare element.
    const bars = await p.evaluate(() => {
      const bar = (id: string) => document.getElementById(id) as HTMLProgressElement;
      const box = (el: Element) => el.getBoundingClientRect();
      const wrap = (id: string) => bar(id).closest(".progress-field")!;
      const value = (id: string) => wrap(id).querySelector(".progress-field__value")!;
      const label = (id: string) => wrap(id).querySelector(".progress-field__label")!;
      const oneLine = (...els: Element[]) =>
        els.every((el, i) =>
          i === 0 || (box(els[i - 1]).right <= box(el).left + 1 && box(el).top < box(els[0]).bottom)
        );
      return {
        heights: ["sm", "md", "lg"].map((size) => box(bar(`cat-pg-${size}`)).height).join(),
        named: [bar("cat-pg-label").labels.length, wrap("cat-pg-label").tagName, label("cat-pg-label").textContent]
          .join(),
        above: box(label("cat-pg-label")).bottom <= box(bar("cat-pg-label")).top,
        value: `${value("cat-pg-label").textContent}|${value("cat-pg-label").getAttribute("aria-hidden")}`,
        format: `${value("cat-pg-format").textContent}|${bar("cat-pg-format").getAttribute("aria-valuetext")}`,
        inline: oneLine(label("cat-pg-inline"), bar("cat-pg-inline"), value("cat-pg-inline")),
        valueOnly: `${wrap("cat-pg-value").tagName}|${oneLine(bar("cat-pg-value"), value("cat-pg-value"))}|${
          bar("cat-pg-value").getAttribute("aria-label")
        }`,
        bare: `${bar("cat-pg-bare").parentElement!.classList.contains("progress-field")}|${
          bar("cat-pg-bare").getAttribute("aria-label")
        }|${bar("cat-pg-bare").value}/${bar("cat-pg-bare").max}`,
        overflow: document.documentElement.scrollWidth - innerWidth,
      };
    });
    check(
      bars.heights === "4,8,12" && bars.named === "1,LABEL,Uploading" && bars.above && bars.value === "32%|true" &&
        bars.format === "7.2 of 10 GB|7.2 of 10 GB" && bars.inline && bars.valueOnly === "SPAN|true|Battery" &&
        bars.bare === "false|Import progress|55/100" && bars.overflow <= 0,
      `data: Progress sizes, label and value (${JSON.stringify(bars)})`,
    );

    // Stripes: two colours along the fill. RTL: the fill grows from the right.
    const stripes = await paintedAt(
      "#cat-pg-striped",
      Array.from({ length: 24 }, (_, i): [number, number] => [0.05 + i * 0.025, 0.5]),
    );
    const bands = new Set(stripes.map((rgb) => rgb.map((v) => Math.round(v / 24)).join()));
    const [rtlStart, rtlEnd] = await paintedAt("#cat-pg-rtl", [[0.1, 0.5], [0.9, 0.5]]);
    const primary = await colour("var(--color-primary)");
    check(bands.size >= 2, `data: a striped Progress paints one colour (${[...bands]})`);
    check(
      same(rtlEnd, primary) && same(rtlStart, track),
      `data: Progress in RTL fills from the left (${rtlStart} … ${rtlEnd})`,
    );

    // Indeterminate: no value, and it is moving. Under reduced motion it still is, more slowly.
    const busy = () =>
      p.evaluate(async () => {
        const read = () =>
          ["cat-pg-busy", "cat-ring-busy"].map((id) => {
            const el = document.getElementById(id)!;
            const mover = el.matches("progress") ? el : el.querySelector(".progress-ring__svg")!;
            const animation = mover.getAnimations()[0] as CSSAnimation | undefined;
            const timing = animation?.effect?.getComputedTiming();
            return {
              name: animation?.animationName ?? "",
              running: animation?.playState === "running",
              ms: Number(timing?.duration ?? 0),
              endless: timing?.iterations === Infinity,
              at: getComputedStyle(mover).backgroundPositionX + getComputedStyle(mover).transform,
              valueless: !el.hasAttribute("value") && !el.hasAttribute("aria-valuenow"),
              indeterminate: el.matches("progress") ? el.matches(":indeterminate") : true,
            };
          });
        const first = read();
        await new Promise((done) => setTimeout(done, 250));
        return read().map((now, i) => ({ ...now, moved: now.at !== first[i].at, at: undefined }));
      });
    const moving = await busy();
    await p.emulateMediaFeatures([
      { name: "prefers-color-scheme", value: "light" },
      { name: "prefers-reduced-motion", value: "reduce" },
    ]);
    const reduced = await busy();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    check(
      moving.map((m) => m.name).join() === "progress-travel,progress-ring-turn" &&
        moving.every((m) => m.running && m.endless && m.moved && m.valueless && m.indeterminate && m.ms > 0) &&
        reduced.every((r, i) => r.running && r.endless && r.moved && r.ms > moving[i].ms),
      `data: indeterminate Progress and ProgressRing (${JSON.stringify({ moving, reduced })})`,
    );

    // ProgressRing: the arc is an attribute against pathLength, the ring says so in ARIA, and it is painted that long.
    const ring = await p.evaluate(() => {
      const el = (id: string) => document.getElementById(id)!;
      const arc = (id: string) => el(id).querySelector<SVGCircleElement>(".progress-ring__arc");
      const md = el("cat-ring-md");
      return {
        aria: ["role", "aria-valuemin", "aria-valuemax", "aria-valuenow", "aria-label"].map((name) =>
          md.getAttribute(name)
        ).join(),
        arc: ["pathLength", "stroke-dasharray", "r", "stroke-width"].map((name) =>
          arc("cat-ring-md")!.getAttribute(name)
        )
          .join("|"),
        drawn: getComputedStyle(arc("cat-ring-md")!).strokeDasharray,
        centre: md.querySelector(".progress-ring__value")!.textContent,
        sizes: ["sm", "md", "lg"].map((size) =>
          el(`cat-ring-${size}`).querySelector(".progress-ring__dial")!.getBoundingClientRect().width
        ).join(),
        empty: arc("cat-ring-empty") === null,
        full: arc("cat-ring-full")!.getAttribute("stroke-dasharray"),
        words: `${el("cat-ring-format").getAttribute("aria-valuetext")}|${
          el("cat-ring-format").querySelector(".progress-ring__value")!.textContent
        }|${el("cat-ring-format").getAttribute("aria-label")}`,
        thin: arc("cat-ring-thin")!.getAttribute("stroke-width"),
        inlineStyle: document.querySelectorAll(".progress-ring [style], .progress-ring[style]").length,
      };
    });
    // 62% from twelve o'clock, clockwise: three and six o'clock are on the arc, nine is bare track.
    const [three, six, nine] = await paintedAt("#cat-ring-lg .progress-ring__dial", [[0.96, 0.5], [0.5, 0.96], [
      0.04,
      0.5,
    ]]);
    const success = await colour("var(--color-success)");
    const [toneArc] = await paintedAt("#cat-ring-success .progress-ring__dial", [[0.96, 0.5]]);
    check(
      ring.aria === "progressbar,0,100,62,Storage, md" && ring.arc === "100|62 100|46|8" &&
        ring.drawn.replace(/px/g, "") === "62, 100" && ring.centre === "62%" && ring.sizes === "40,64,96" &&
        ring.empty && ring.full === "100 100" && ring.words === "3/5|3/5|Steps done" && ring.thin === "4" &&
        ring.inlineStyle === 0 && same(three, primary) && same(six, primary) && same(nine, track) &&
        same(toneArc, success),
      `data: ProgressRing (${JSON.stringify({ ring, three, six, nine, toneArc })})`,
    );

    // Meter: a native meter, and the fill is the colour of the part of the range the value is in.
    const meters = await p.evaluate(() => {
      const meter = document.getElementById("cat-meter-good") as HTMLMeterElement;
      return {
        tag: meter.tagName,
        range: [meter.min, meter.low, meter.high, meter.optimum, meter.max, meter.value].join(),
        named: `${meter.labels.length}|${
          meter.closest(".progress-field")!.querySelector(".progress-field__value")!.textContent
        }`,
        heights: ["sm", "md", "lg"].map((size) =>
          document.getElementById(`cat-meter-${size}`)!.getBoundingClientRect().height
        ).join(),
        words: document.getElementById("cat-meter-disk")!.getAttribute("aria-valuetext"),
      };
    });
    check(
      meters.tag === "METER" && meters.range === "0,30,70,90,100,85" && meters.named === "1|85" &&
        meters.heights === "4,8,12" && meters.words === "91 of 100 GB, nearly full",
      `data: Meter (${JSON.stringify(meters)})`,
    );
    for (
      const [id, token] of [
        ["cat-meter-good", "--color-success"],
        ["cat-meter-mid", "--color-warning"],
        ["cat-meter-poor", "--color-danger"],
        ["cat-meter-disk", "--color-danger"],
      ]
    ) {
      const want = await colour(`var(${token})`);
      // The second point is a pixel under the top edge: Chromium draws the fill in the middle half
      // of the box unless its inner grid is given one row.
      const [fill, edge, rest] = await paintedAt(`#${id}`, [[0.05, 0.5], [0.05, 0.2], [0.97, 0.5]]);
      check(
        same(fill, want) && same(edge, want) && same(rest, track),
        `data: Meter #${id} paints ${fill} (${edge} at its top edge) on ${rest}, expected ${want} on ${track}`,
      );
    }

    // Forced colours: an edge round the track, and one system colour for every fill (a tone is not a
    // system colour), still told apart from the track it runs on.
    await p.emulateMediaFeatures([
      { name: "prefers-color-scheme", value: "light" },
      { name: "forced-colors", value: "active" },
    ]);
    const forced = {
      edge: await p.$eval("#cat-pg-success", (el) => getComputedStyle(el).borderTopWidth),
      success: await paintedAt("#cat-pg-success", [[0.3, 0.5], [0.8, 0.5]]),
      danger: await paintedAt("#cat-pg-danger", [[0.3, 0.5]]),
      meter: await paintedAt("#cat-meter-poor", [[0.05, 0.5], [0.9, 0.5]]),
      good: await paintedAt("#cat-meter-good", [[0.05, 0.5]]),
      ring: await paintedAt("#cat-ring-lg .progress-ring__dial", [[0.96, 0.5], [0.04, 0.5]]),
    };
    check(
      forced.edge === "1px" && same(forced.success[0], forced.danger[0]) &&
        !same(forced.success[0], forced.success[1]) && same(forced.meter[0], forced.success[0]) &&
        same(forced.good[0], forced.meter[0]) && !same(forced.meter[0], forced.meter[1]) &&
        !same(forced.ring[0], forced.ring[1]),
      `data: Progress under forced colours (${JSON.stringify(forced)})`,
    );
    await p.close();

    const phone = await open("progress", 375);
    const phoneOverflow = await phone.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check(phoneOverflow <= 0, `data: the progress page overflows by ${phoneOverflow}px at 375px`);
    await phone.close();
  }
}

/**
 * Creatable Combobox and TagInput (2026-12-02): a "Create …" row for text
 * that names nothing yet — on the page and from the route —, what is
 * posted for a created value, tokens from Enter, a separator, a paste, an
 * IME, a blur and a submit, the rules a tag is refused by and where the
 * reason shows, the keyboard between tokens, reset, right-to-left, a
 * phone's width, the page without its script and what a screen reader is
 * told.
 */
async function tokenFields(group: string): Promise<void> {
  if (group !== "forms") return;
  const { render } = await import("@tundralibs/rapid/ui");
  const { ComboboxList, TagInput } = await import("../../components/combobox/combobox.ts");
  const file = fileOf("combobox");

  /** What the page records: the component's events and every submit that got through. */
  const record = () => {
    const w = window as unknown as { __ev: string[]; __subs: string[] };
    w.__ev = [];
    w.__subs = [];
    for (const type of ["combobox:create", "combobox:change", "combobox:pick"]) {
      document.addEventListener(type, (e) => {
        const d = (e as CustomEvent).detail;
        const id = (e.target as HTMLElement).querySelector("input[id]")?.id;
        w.__ev.push(
          `${type.slice(9)}@${id}:${type === "combobox:change" ? d.values.join("|") : d.value}${d.created ? "*" : ""}`,
        );
      });
    }
    // Bubbling, on the document: reached only by a submit nothing stopped.
    document.addEventListener("submit", (e) => {
      const form = e.target as HTMLFormElement;
      e.preventDefault();
      const data = new FormData(form) as unknown as Iterable<[string, string]>;
      w.__subs.push(`${form.id}?${[...data].map(([k, v]) => `${k}=${v}`).join("&")}`);
    });
  };
  type Options = { width?: number; js?: boolean; fragments?: Record<string, string> };
  const open = async (o: Options = {}) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width: o.width ?? 1280, height: 900 });
    if (o.js === false) await p.setJavaScriptEnabled(false);
    else {
      p.on("pageerror", (e) => fail(`${file} (tokens): pageerror: ${e}`));
      await p.evaluateOnNewDocument(record);
    }
    // A stand-in for the runtime: the fragment the route would send for ?q=.
    if (o.fragments) {
      await p.evaluateOnNewDocument((fragments: Record<string, string>) => {
        const w = window as unknown as { rapid: unknown; __swaps: string[] };
        w.__swaps = [];
        w.rapid = {
          swap: (url: string, target: string) =>
            new Promise((done) => {
              const q = new URL(url, location.href).searchParams.get("q") ?? "";
              w.__swaps.push(q);
              setTimeout(() => {
                const el = document.querySelector(target);
                if (!el || !(q in fragments)) return done(false);
                el.innerHTML = fragments[q];
                done(true);
              }, 20);
            }),
        };
      }, o.fragments);
    }
    await p.goto(`file://${root}/${file}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };
  const events = (p: Page) =>
    p.evaluate(() => {
      const w = window as unknown as { __ev: string[] };
      return w.__ev.splice(0);
    });
  const submits = (p: Page) =>
    p.evaluate(() => {
      const w = window as unknown as { __subs: string[] };
      return w.__subs.splice(0);
    });
  /** Everything a step can change, read off the field whose text box is `#id`. */
  const state = (p: Page, id: string) =>
    p.evaluate((id) => {
      const input = document.getElementById(id) as HTMLInputElement;
      const box = input.closest("[data-combobox]")!;
      const list = document.getElementById(`${id}-list`);
      const seen = (el: Element | null) => !!el && (el as HTMLElement).offsetParent !== null;
      const at = document.activeElement;
      return {
        tokens: [...box.querySelectorAll(".combobox__token")].map((t) => t.textContent!.trim()),
        posted: [...box.querySelectorAll<HTMLInputElement>("input[name]")].filter((i) => !i.disabled).map((i) =>
          `${i.name}=${i.value}`
        ),
        text: input.value,
        open: !!list && !list.hidden,
        rows: list
          ? [...list.querySelectorAll('[role="option"]:not(.combobox__empty)')].filter(seen).map((r) =>
            r.hasAttribute("data-combobox-create")
              ? `+${r.querySelector(".combobox__option-label")!.textContent}`
              : r.getAttribute("data-value")
          )
          : [],
        active: list?.querySelector("[data-active]")?.getAttribute("data-value") ?? null,
        notes: list ? [...list.querySelectorAll(".combobox__empty")].filter(seen).map((n) => n.textContent) : [],
        focus: at === input
          ? "box"
          : at?.hasAttribute("data-combobox-remove")
          ? `x:${at.getAttribute("data-combobox-remove")}`
          : at?.tagName,
        error: box.querySelector(".form-field__error")?.textContent ?? null,
        invalid: input.getAttribute("aria-invalid"),
        message: input.validationMessage,
        status: box.querySelector("[data-combobox-status]")?.textContent ?? null,
        summary: box.querySelector("[data-combobox-selected]")?.textContent ?? null,
      };
    }, id);
  /** Focus the text box (centred, so nothing sticky covers it) and optionally type. */
  const into = async (p: Page, id: string, text = "") => {
    await p.$eval(`#${id}`, (el) => {
      el.scrollIntoView({ block: "center", behavior: "instant" });
      (el as HTMLElement).focus();
    });
    if (text) await p.keyboard.type(text);
  };
  const clear = (p: Page, id: string) =>
    p.$eval(`#${id}`, (el) => {
      (el as HTMLInputElement).value = "";
      el.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "deleteContentBackward" }));
    });
  const clickIn = (p: Page, selector: string) => p.$eval(selector, (el) => (el as HTMLElement).click());
  const paste = (p: Page, id: string, text: string) =>
    p.$eval(`#${id}`, (el, text) => {
      const data = new DataTransfer();
      data.setData("text/plain", text);
      const event = new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true });
      el.dispatchEvent(event);
      return event.defaultPrevented;
    }, text);
  const j = JSON.stringify;

  /* ------------------------------------------------------- TagInput */
  const p = await open();
  // The text box held the list; the script made tokens of it and posts them.
  const start = await state(p, "cat-tags");
  check(
    start.tokens.join() === "design,ops" && start.posted.join() === "tags=design,tags=ops" && start.text === "" &&
      start.summary === "2 added: design, ops." && !start.open,
    `forms: TagInput does not turn its list into tokens (${j(start)})`,
  );
  // Enter and a typed comma each end a token; the page hears of both.
  await into(p, "cat-tags", "urgent");
  await p.keyboard.press("Enter");
  await p.keyboard.type("Q4 launch, ");
  await pause(120);
  const typed = await state(p, "cat-tags");
  const typedEvents = await events(p);
  check(
    typed.tokens.join() === "design,ops,urgent,Q4 launch" && typed.text === "" && typed.focus === "box" &&
      typed.status === "Q4 launch added." && typed.summary === "4 added: design, ops, urgent, Q4 launch." &&
      typedEvents.join() ===
        "create@cat-tags:urgent,change@cat-tags:design|ops|urgent,create@cat-tags:Q4 launch,change@cat-tags:design|ops|urgent|Q4 launch",
    `forms: TagInput Enter / separator (${j({ typed, typedEvents })})`,
  );
  // A duplicate, however it is cased, adds nothing: its token is outlined and named.
  await p.keyboard.type("  DESIGN");
  await p.keyboard.press("Enter");
  await pause(120);
  const dup = await state(p, "cat-tags");
  const dupOutline = await p.$eval(
    "#cat-tags",
    (el) => getComputedStyle(el.closest("[data-combobox]")!.querySelector(".combobox__token")!).outlineStyle,
  );
  check(
    dup.tokens.length === 4 && dup.text === "" && dup.status === "design is already added." &&
      dupOutline === "solid" && (await events(p)).length === 0,
    `forms: TagInput takes a duplicate (${j({ dup, dupOutline })})`,
  );
  // A pasted list: split on the separator and on line breaks, trimmed,
  // de-duplicated against itself and against the tokens. One word is the browser's paste.
  const single = await paste(p, "cat-tags", "plain");
  const listed = await paste(p, "cat-tags", "alpha,  beta\nALPHA, ops,\tgamma ,");
  await pause(120);
  const pasted = await state(p, "cat-tags");
  check(
    !single && listed && pasted.tokens.slice(4).join() === "alpha,beta,gamma" && pasted.text === "" &&
      pasted.status === "3 added.",
    `forms: TagInput paste (${j({ single, listed, pasted })})`,
  );
  await events(p);
  // Backspace in the empty box selects the last token (its button has
  // focus, the token wears the ring); a second one removes it, politely.
  await p.keyboard.press("Backspace");
  const selected = await state(p, "cat-tags");
  const ring = await p.$eval("#cat-tags", (el) => {
    const tokens = el.closest("[data-combobox]")!.querySelectorAll(".combobox__token");
    return getComputedStyle(tokens[tokens.length - 1]).outlineStyle;
  });
  await p.keyboard.press("Backspace");
  await pause(120);
  const removed = await state(p, "cat-tags");
  check(
    selected.tokens.length === 7 && selected.focus === "x:gamma" && ring === "solid" &&
      removed.tokens.length === 6 && !removed.tokens.includes("gamma") && removed.focus === "box" &&
      removed.status === "gamma removed." && (await events(p)).join() ===
        "change@cat-tags:design|ops|urgent|Q4 launch|alpha|beta",
    `forms: TagInput Backspace selects, then removes (${j({ selected, ring, removed })})`,
  );
  // The arrows walk from the start of the box onto the tokens and back;
  // Delete on a token removes it. A click on a token's × leaves focus in the box.
  await p.keyboard.press("ArrowLeft");
  const onLast = (await state(p, "cat-tags")).focus;
  await p.keyboard.press("ArrowLeft");
  const onPrev = (await state(p, "cat-tags")).focus;
  await p.keyboard.press("ArrowRight");
  await p.keyboard.press("ArrowRight");
  const backInBox = (await state(p, "cat-tags")).focus;
  await p.keyboard.press("ArrowLeft");
  await p.keyboard.press("Delete");
  const deleted = await state(p, "cat-tags");
  await p.click('#cat-tags-label ~ .combobox__anchor [data-combobox-remove="urgent"]');
  await pause(120);
  const clicked = await state(p, "cat-tags");
  check(
    onLast === "x:beta" && onPrev === "x:alpha" && backInBox === "box" && deleted.focus === "box" &&
      !deleted.tokens.includes("beta") && clicked.tokens.join() === "design,ops,Q4 launch,alpha" &&
      clicked.focus === "box" && clicked.status === "urgent removed.",
    `forms: TagInput keyboard between tokens (${j({ onLast, onPrev, backInBox, deleted, clicked })})`,
  );
  // A finger tap on × (as Safari sends it: the click carries no
  // pointerType): focus goes to a neighbouring token, not into the box —
  // that would raise the keyboard over the field.
  await p.$eval('#cat-tags-label ~ .combobox__anchor [data-combobox-remove="alpha"]', (el) => {
    (el as HTMLElement).focus();
    const at = { bubbles: true, cancelable: true, pointerType: "touch", isPrimary: true };
    el.dispatchEvent(new PointerEvent("pointerdown", at));
    el.dispatchEvent(new PointerEvent("pointerup", at));
    el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 }));
  });
  const tapped = await state(p, "cat-tags");
  check(
    tapped.tokens.join() === "design,ops,Q4 launch" && tapped.focus === "x:Q4 launch",
    `forms: TagInput, a tap on a token's × moves focus into the box (${j(tapped)})`,
  );
  await pause(1100); // the pointer type is remembered for a second
  // An IME: nothing becomes a token while it composes — not on its comma,
  // not on the Enter that confirms a candidate — and the text it commits does.
  await into(p, "cat-tags");
  const cdp = await p.createCDPSession();
  await cdp.send("Input.imeSetComposition", { text: "にほん,", selectionStart: 4, selectionEnd: 4 });
  await p.$eval("#cat-tags", (el) =>
    el.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Enter", keyCode: 229, isComposing: true, bubbles: true, cancelable: true }),
    ));
  await pause(120);
  const composing = await state(p, "cat-tags");
  await cdp.send("Input.insertText", { text: "日本," });
  await pause(200);
  const composed = await state(p, "cat-tags");
  await cdp.detach();
  check(
    composing.tokens.length === 3 && composing.text === "にほん," &&
      composed.tokens.join() === "design,ops,Q4 launch,日本" &&
      composed.text === "",
    `forms: TagInput during an IME composition (${j({ composing, composed })})`,
  );
  // Text left in the box is a tag when focus moves on.
  await into(p, "cat-tags", "left behind");
  await p.keyboard.press("Tab");
  await pause(120);
  const blurred = await state(p, "cat-tags");
  check(
    blurred.tokens[blurred.tokens.length - 1] === "left behind" && blurred.text === "",
    `forms: TagInput does not keep text on blur (${j(blurred)})`,
  );

  // The rules, in a validated form: a refused tag stays in the box and the
  // reason is the field's error (form.js), in the danger colour.
  const resting = await p.$eval(
    "#cat-tags-rules",
    (el) => getComputedStyle(el.closest(".combobox__field")!).borderTopColor,
  );
  await into(p, "cat-tags-rules", "Not Valid");
  await p.keyboard.press("Enter");
  await pause(120);
  const badPattern = await state(p, "cat-tags-rules");
  const refusedBorder = await p.$eval(
    "#cat-tags-rules",
    (el) => getComputedStyle(el.closest(".combobox__field")!).borderTopColor,
  );
  await clear(p, "cat-tags-rules");
  await p.keyboard.type("a-very-long-label,");
  await pause(120);
  const tooLong = await state(p, "cat-tags-rules");
  await clear(p, "cat-tags-rules");
  const edited = await state(p, "cat-tags-rules");
  await paste(p, "cat-tags-rules", "one, two, Three!, four, five");
  await pause(120);
  const overMax = await state(p, "cat-tags-rules");
  check(
    badPattern.tokens.join() === "bug" && badPattern.text === "Not Valid" &&
      badPattern.error === "“Not Valid” is not a valid tag." && badPattern.invalid === "true" &&
      badPattern.focus === "box" && refusedBorder !== resting &&
      tooLong.tokens.join() === "bug" && tooLong.text === "a-very-long-label" &&
      tooLong.error === "A tag can be at most 12 characters long." &&
      edited.error === null && edited.invalid === null &&
      overMax.tokens.join() === "bug,one,two,four" && overMax.text === "Three!, five" &&
      overMax.error === "“Three!” is not a valid tag.",
    `forms: TagInput refusals in Form({ validate }) (${
      j({ badPattern, refusedBorder, resting, tooLong, edited, overMax })
    })`,
  );
  await clear(p, "cat-tags-rules");
  await p.keyboard.type("five");
  await p.keyboard.press("Enter");
  await pause(120);
  const full = await state(p, "cat-tags-rules");
  // Submitting with a refused tag in the box is stopped; with a good one
  // it is added on the way out and every token is posted.
  await clickIn(p, "#cat-tags-form-go");
  await pause(120);
  const stopped = await submits(p);
  await clickIn(p, '#cat-tags-form [data-combobox-remove="four"]');
  await clickIn(p, "#cat-tags-form-go");
  await pause(120);
  const sent = await submits(p);
  check(
    full.error === "No more than 4 tags." && full.text === "five" && stopped.length === 0 &&
      sent.join() === "cat-tags-form?labels=bug&labels=one&labels=two&labels=five",
    `forms: TagInput max, and text committed at submit (${j({ full, stopped, sent })})`,
  );
  // Required: no token, no submit — and the reason. Reset: what the page came with.
  for (const tag of ["bug", "one", "two", "five"]) await clickIn(p, `#cat-tags-form [data-combobox-remove="${tag}"]`);
  await clickIn(p, "#cat-tags-form-go");
  await pause(120);
  const needed = { ...(await state(p, "cat-tags-rules")), subs: await submits(p) };
  await clickIn(p, "#cat-tags-form-reset");
  await pause(120);
  const reset = await state(p, "cat-tags-rules");
  check(
    needed.subs.length === 0 && needed.error === "Add at least one tag." && needed.focus === "box" &&
      reset.tokens.join() === "bug" && reset.posted.join() === "labels=bug" && reset.text === "" &&
      reset.error === null && reset.message === "",
    `forms: TagInput required and reset (${j({ needed, reset })})`,
  );

  // A plain form: the reason is the box's validity (the browser reports
  // it), nothing invalid gets out, and a fixed tag does.
  await clickIn(p, "#cat-tags-plain-go");
  await pause(120);
  const plainEmpty = { ...(await state(p, "cat-tags-plain-rules")), subs: await submits(p) };
  await into(p, "cat-tags-plain-rules", "Nope!");
  await p.keyboard.press("Enter");
  await pause(120);
  const plainRefused = await state(p, "cat-tags-plain-rules");
  const plainInvalid = await p.$eval("#cat-tags-plain-rules", (el) => el.matches(":invalid"));
  await clear(p, "cat-tags-plain-rules");
  await p.keyboard.type("Still no!");
  await clickIn(p, "#cat-tags-plain-go");
  await pause(120);
  const plainStopped = { ...(await state(p, "cat-tags-plain-rules")), subs: await submits(p) };
  await clear(p, "cat-tags-plain-rules");
  await p.keyboard.type("fixed");
  await clickIn(p, "#cat-tags-plain-go");
  await pause(120);
  const plainSent = await submits(p);
  check(
    plainEmpty.subs.length === 0 && plainEmpty.message === "Add at least one tag." &&
      plainRefused.tokens.length === 0 && plainRefused.text === "Nope!" &&
      plainRefused.message === "“Nope!” is not a valid tag." && plainInvalid && plainRefused.error === null &&
      plainStopped.subs.length === 0 && plainStopped.text === "Still no!" &&
      plainStopped.message === "“Still no!” is not a valid tag." &&
      plainSent.join() === "cat-tags-plain?labels=fixed",
    `forms: TagInput in a plain form (${j({ plainEmpty, plainRefused, plainInvalid, plainStopped, plainSent })})`,
  );

  // Suggestions: shut until something is typed; picked ones are left out;
  // the list ends with a row that adds the text, highlighted when alone.
  await events(p);
  await into(p, "cat-tags-suggest");
  const sugShut = await state(p, "cat-tags-suggest");
  await p.keyboard.type("de");
  await pause();
  const sugOpen = await state(p, "cat-tags-suggest");
  await p.keyboard.press("ArrowDown");
  await p.keyboard.press("Enter");
  await pause();
  const sugPicked = await state(p, "cat-tags-suggest");
  await p.keyboard.type("typescript");
  await pause();
  const sugTaken = await state(p, "cat-tags-suggest");
  await clear(p, "cat-tags-suggest");
  await p.keyboard.type("Rust");
  await pause();
  const sugNew = await state(p, "cat-tags-suggest");
  await p.keyboard.press("Enter");
  await pause();
  const sugAdded = await state(p, "cat-tags-suggest");
  const sugEvents = await events(p);
  check(
    !sugShut.open && sugOpen.open && sugOpen.rows.join() === 'Deno,Design systems,+Add "de"' &&
      sugOpen.active === null && sugPicked.tokens.join() === "TypeScript,Deno" && !sugPicked.open &&
      sugPicked.text === "" && sugTaken.rows.length === 0 && sugTaken.notes.join() === "Already selected." &&
      sugNew.rows.join() === '+Add "Rust"' && sugNew.active === "Rust" && sugNew.notes.length === 0 &&
      sugAdded.tokens.join() === "TypeScript,Deno,Rust" &&
      sugAdded.posted.join() === "skills=TypeScript,skills=Deno,skills=Rust" &&
      sugEvents.filter((e) => e.startsWith("create")).join() === "create@cat-tags-suggest:Rust",
    `forms: TagInput suggestions (${j({ sugShut, sugOpen, sugPicked, sugTaken, sugNew, sugAdded, sugEvents })})`,
  );

  // Other separators, other words, no token on blur.
  await into(p, "cat-tags-sep");
  const sepFocus = await state(p, "cat-tags-sep");
  await p.keyboard.type("grace@acme.io;a,b ");
  await pause(120);
  const sep = await state(p, "cat-tags-sep");
  const sepName = await p.$eval(
    "#cat-tags-sep-list",
    (el) => el.closest("[data-combobox]")!.querySelector('[data-combobox-remove="a,b"]')!.getAttribute("aria-label"),
  );
  await p.keyboard.type("later");
  await p.keyboard.press("Tab");
  await pause();
  const sepBlur = await state(p, "cat-tags-sep");
  check(
    sepFocus.open && sepFocus.rows.join() === "grace@acme.io,alan@acme.io" &&
      sep.tokens.join() === "ada@acme.io,grace@acme.io,a,b" && sep.status === "a,b is in." &&
      sep.summary === "3 recipients: ada@acme.io, grace@acme.io, a,b." && sepName === "Drop a,b" &&
      sepBlur.tokens.length === 3 && sepBlur.text === "later" && !sepBlur.open,
    `forms: TagInput separators / labels / addOnBlur: false (${j({ sepFocus, sep, sepName, sepBlur })})`,
  );

  // Disabled: tokens to read, nothing to post, nothing to remove. A
  // server-rendered error shows on the tokens it was sent.
  const off = await p.evaluate(() => {
    const input = document.getElementById("cat-tags-off") as HTMLInputElement;
    const box = input.closest("[data-combobox]")!;
    (box.querySelector("[data-combobox-remove]") as HTMLElement).click();
    return {
      disabled: input.disabled,
      tokens: box.querySelectorAll(".combobox__token").length,
      live: [...box.querySelectorAll<HTMLInputElement | HTMLButtonElement>("input, button")].filter((e) => !e.disabled)
        .length,
      cursor: getComputedStyle(input).cursor,
    };
  });
  const err = await state(p, "cat-tags-err");
  check(
    off.disabled && off.tokens === 2 && off.live === 0 && off.cursor === "not-allowed" &&
      err.tokens.join() === "ok,Not Valid!" && err.error === "“Not Valid!” is not a valid tag." &&
      err.invalid === "true",
    `forms: TagInput disabled / server error (${j({ off, err })})`,
  );

  // Right to left: tokens run from the right, the text sits at the inline
  // start of a token, and the arrow towards the tokens is the right one.
  const rtl = await p.evaluate(() => {
    const input = document.getElementById("cat-tags-rtl") as HTMLInputElement;
    const field = input.closest(".combobox__field")!;
    const tokens = [...field.querySelectorAll<HTMLElement>(".combobox__token")];
    const xs = tokens.map((t) => t.getBoundingClientRect().left);
    const style = getComputedStyle(tokens[0]);
    return {
      descending: xs.every((x, i) => i === 0 || x < xs[i - 1]),
      startsRight: field.getBoundingClientRect().right - tokens[0].getBoundingClientRect().right < 16,
      boxLeftOfTokens: input.getBoundingClientRect().right <= xs[xs.length - 1],
      pad: parseFloat(style.paddingRight) > parseFloat(style.paddingLeft),
      buttonLeftOfText: tokens[0].querySelector("button")!.getBoundingClientRect().left - xs[0] < 8,
    };
  });
  await into(p, "cat-tags-rtl");
  await p.keyboard.press("ArrowLeft");
  const rtlStay = (await state(p, "cat-tags-rtl")).focus;
  await p.keyboard.press("ArrowRight");
  const rtlLast = (await state(p, "cat-tags-rtl")).focus;
  await p.keyboard.press("ArrowRight");
  const rtlPrev = (await state(p, "cat-tags-rtl")).focus;
  await p.keyboard.press("ArrowLeft");
  await p.keyboard.press("ArrowLeft");
  const rtlBack = (await state(p, "cat-tags-rtl")).focus;
  check(
    rtl.descending && rtl.startsRight && rtl.boxLeftOfTokens && rtl.pad && rtl.buttonLeftOfText &&
      rtlStay === "box" && rtlLast === "x:urgent" && rtlPrev === "x:ops" && rtlBack === "box",
    `forms: TagInput right to left (${j({ rtl, rtlStay, rtlLast, rtlPrev, rtlBack })})`,
  );

  // What a screen reader is given: the box named and described by what it
  // holds, every token's button named for its token, a polite status.
  const ax = async (selector: string) => {
    const handle = await p.$(selector);
    const node = await p.accessibility.snapshot({ root: handle!, interestingOnly: false });
    return { role: node?.role, name: node?.name, description: node?.description };
  };
  const axBox = await ax("#cat-tags");
  const axCombo = await ax("#cat-tags-suggest");
  const axChip = await ax('#cat-tags-label ~ .combobox__anchor [data-combobox-remove="design"]');
  const axStatus = await p.$eval("#cat-tags", (el) => {
    const status = el.closest("[data-combobox]")!.querySelector("[data-combobox-status]")!;
    return {
      role: status.getAttribute("role"),
      tag: status.tagName,
      hiddenFromAT: status.closest("[aria-hidden], [hidden]") !== null,
    };
  });
  check(
    axBox.role === "textbox" && axBox.name === "Tags" && /^\d+ added: design, ops, /.test(axBox.description ?? "") &&
      axCombo.role === "combobox" && axCombo.name === "Skills" &&
      axCombo.description === "3 added: TypeScript, Deno, Rust." &&
      axChip.role === "button" && axChip.name === "Remove design" &&
      axStatus.role === "status" && !axStatus.hiddenFromAT,
    `forms: TagInput in the accessibility tree (${j({ axBox, axCombo, axChip, axStatus })})`,
  );

  // A field that arrives after load without a swap (cloned, inserted by
  // a script) is set up as it arrives (uiInit's observer): its text box
  // gives up the name the picks now carry.
  await p.evaluate((markup) => {
    document.getElementById("cat-tags")!.closest(".cat-case__body")!.insertAdjacentHTML("beforeend", markup);
  }, render(TagInput({ id: "cat-tags-late", name: "late", label: "Arrived late", value: ["one", "two"] })));
  const lateBefore = await p.$eval(
    "#cat-tags-late",
    (el) => `${(el as HTMLInputElement).name}=${(el as HTMLInputElement).value}`,
  );
  await into(p, "cat-tags-late", "three,");
  await pause(120);
  const late = await state(p, "cat-tags-late");
  check(
    lateBefore === "=" && late.tokens.join() === "one,two,three" &&
      late.posted.join() === "late=one,late=two,late=three" && late.text === "",
    `forms: a TagInput inserted after load is not set up as it arrives (${j({ lateBefore, late })})`,
  );

  /* ------------------------------- #143: Enter takes the match typing left */
  // Typing highlights a match (the APG's automatic selection), so Enter
  // picks it — it used to pick nothing and let a form around submit. The
  // arrows still move the highlight; an emptied text highlights nothing.
  await into(p, "cat-req-cb-one", "Add");
  await pause();
  const oneMatch = await state(p, "cat-req-cb-one");
  await p.keyboard.press("Enter");
  await pause();
  const onePicked = await state(p, "cat-req-cb-one");
  await clear(p, "cat-req-cb-one");
  await p.keyboard.type("an");
  await pause();
  const twoMatches = await state(p, "cat-req-cb-one");
  await p.keyboard.press("ArrowDown");
  const moved = await state(p, "cat-req-cb-one");
  await p.keyboard.press("Enter");
  await pause();
  const secondPicked = await state(p, "cat-req-cb-one");
  await clear(p, "cat-req-cb-one");
  await pause();
  const emptied = await state(p, "cat-req-cb-one");
  await p.keyboard.press("Escape");
  check(
    oneMatch.rows.join() === "addis-ababa" && oneMatch.active === "addis-ababa" &&
      onePicked.posted.includes("owner=addis-ababa") && onePicked.text === "Addis Ababa" && !onePicked.open &&
      twoMatches.rows.join() === "anchorage,auckland" && twoMatches.active === "anchorage" &&
      moved.active === "auckland" && secondPicked.posted.includes("owner=auckland") &&
      emptied.active === null,
    `forms: Combobox Enter on the match typing leaves (#143) (${
      j({ oneMatch, onePicked, twoMatches, moved, secondPicked, emptied })
    })`,
  );

  /* ------------------------------------------------ creatable Combobox */
  // Single. Text no option has is offered as the last row — highlighted
  // when it is the only one —, an option's own label is not, and taking
  // the row makes the text the value, marked as new.
  await events(p);
  await into(p, "cat-cb-new");
  await pause();
  const newFocus = await state(p, "cat-cb-new");
  await p.keyboard.type("Acc");
  await pause();
  const newPartial = await state(p, "cat-cb-new");
  await p.keyboard.type("ra");
  await pause();
  const newExact = await state(p, "cat-cb-new");
  await clear(p, "cat-cb-new");
  await p.keyboard.type(" Zanzibar ");
  await pause();
  const newOffer = await state(p, "cat-cb-new");
  const createRow = await p.$eval("#cat-cb-new-list [data-combobox-create]", (el) => ({
    role: el.getAttribute("role"),
    id: el.id,
    owner: document.getElementById("cat-cb-new")!.getAttribute("aria-activedescendant"),
    ground: getComputedStyle(el).backgroundColor,
    plain: getComputedStyle(el.parentElement!).backgroundColor,
  }));
  await p.keyboard.press("Enter");
  await pause();
  const newMade = await state(p, "cat-cb-new");
  const newEvents = await events(p);
  check(
    newFocus.open && newFocus.rows.length === 6 && newPartial.rows.join() === 'accra,+Create "Acc"' &&
      newPartial.active === null && newExact.rows.join() === "accra" && newExact.active === "accra" &&
      newOffer.rows.join() === '+Create "Zanzibar"' && newOffer.active === "Zanzibar" && newOffer.notes.length === 0 &&
      createRow.role === "option" && createRow.owner === createRow.id && createRow.ground !== createRow.plain &&
      !newMade.open && newMade.text === "Zanzibar" && newMade.posted.join() === "city=Zanzibar,city-new=Zanzibar" &&
      newEvents.join() === "create@cat-cb-new:Zanzibar,pick@cat-cb-new:Zanzibar*",
    `forms: creatable Combobox, single (${
      j({ newFocus, newPartial, newExact, newOffer, createRow, newMade, newEvents })
    })`,
  );
  // The arrows reach the row past the options; a click takes it; an
  // option picked afterwards is no longer "new".
  await clear(p, "cat-cb-new");
  await p.keyboard.type("Ath");
  await pause();
  await p.keyboard.press("ArrowDown");
  await p.keyboard.press("ArrowDown");
  const newArrow = await state(p, "cat-cb-new");
  await clickIn(p, "#cat-cb-new-list [data-combobox-create]");
  await pause();
  const newClicked = await state(p, "cat-cb-new");
  await clear(p, "cat-cb-new");
  await p.keyboard.type("Athens");
  await pause();
  await p.keyboard.press("ArrowDown");
  await p.keyboard.press("Enter");
  await pause();
  const newOption = await state(p, "cat-cb-new");
  check(
    newArrow.active === "Ath" && newClicked.posted.join() === "city=Ath,city-new=Ath" &&
      newOption.posted.join() === "city=athens,city-new=" && newOption.text === "Athens",
    `forms: creatable Combobox, the row by arrow and click (${j({ newArrow, newClicked, newOption })})`,
  );
  await events(p);

  // Multi. A created value is a token posted twice (the value, and again
  // as new); text that is a token already is not offered again.
  const manyStart = await state(p, "cat-cb-new-many");
  await into(p, "cat-cb-new-many", "zanzibar");
  await pause();
  const manyTaken = await state(p, "cat-cb-new-many");
  await clear(p, "cat-cb-new-many");
  await p.keyboard.type("Lagos");
  await pause();
  await p.keyboard.press("Enter");
  await pause();
  const manyMade = await state(p, "cat-cb-new-many");
  const manyEvents = await events(p);
  check(
    manyStart.tokens.join() === "Accra,Zanzibar" &&
      manyStart.posted.join() === "stops=accra,stops=Zanzibar,stops-new=Zanzibar" &&
      manyStart.summary === "2 selected: Accra, Zanzibar." && manyTaken.rows.length === 0 &&
      manyMade.tokens.join() === "Accra,Zanzibar,Lagos" &&
      manyMade.posted.slice(3).join() === "stops=Lagos,stops-new=Lagos" && manyMade.text === "" &&
      manyMade.status === "Lagos added." &&
      manyEvents.join() === "create@cat-cb-new-many:Lagos,change@cat-cb-new-many:accra|Zanzibar|Lagos",
    `forms: creatable Combobox, multi (${j({ manyStart, manyTaken, manyMade, manyEvents })})`,
  );
  await p.keyboard.press("Escape");

  // Required, in a validated form: typed text is not a value until the row
  // is taken. openOn "type": shut until typed. Reset: the rendered picks.
  await into(p, "cat-cb-new-owner");
  await clear(p, "cat-cb-new-owner");
  await p.keyboard.type("Someone new");
  await pause();
  await p.keyboard.press("Escape");
  await clickIn(p, "#cat-cb-new-form-go");
  await pause();
  const reqBlocked = { ...(await state(p, "cat-cb-new-owner")), subs: await submits(p) };
  await into(p, "cat-cb-new-owner");
  await p.keyboard.press("ArrowDown");
  await p.keyboard.press("Enter");
  await pause();
  const reqMade = await state(p, "cat-cb-new-owner");
  await into(p, "cat-cb-new-teams");
  const teamsShut = await state(p, "cat-cb-new-teams");
  await p.keyboard.type("Platform");
  await pause();
  const teamsOpen = await state(p, "cat-cb-new-teams");
  await p.keyboard.press("Enter");
  await pause();
  const teamsMade = await state(p, "cat-cb-new-teams");
  await clickIn(p, "#cat-cb-new-form-go");
  await pause();
  const reqSent = await submits(p);
  await clickIn(p, "#cat-cb-new-form-reset");
  await pause();
  const resetOwner = await state(p, "cat-cb-new-owner");
  const resetTeams = await state(p, "cat-cb-new-teams");
  check(
    reqBlocked.subs.length === 0 && reqBlocked.error === "Please select an item in the list." &&
      reqBlocked.posted.join() === "owner=,owner-new=" && reqMade.error === null &&
      reqMade.posted.join() === "owner=Someone new,owner-new=Someone new" &&
      !teamsShut.open && teamsOpen.open && teamsOpen.rows.join() === '+Create "Platform"' &&
      teamsMade.tokens.join() === "Platform" && !teamsMade.open &&
      reqSent.join() ===
        "cat-cb-new-form?owner=Someone new&owner-new=Someone new&teams=Platform&teams-new=Platform" &&
      resetOwner.text === "Accra" && resetOwner.posted.join() === "owner=accra,owner-new=" &&
      resetTeams.tokens.length === 0 && resetTeams.message === "Add at least one team.",
    `forms: creatable Combobox required / openOn type / reset (${
      j({ reqBlocked, reqMade, teamsShut, teamsOpen, teamsMade, reqSent, resetOwner, resetTeams })
    })`,
  );

  // Disabled: nothing posted, nothing to click. A server-rendered error
  // and the help text it stands in for.
  const cbOff = await p.evaluate(() => {
    const input = document.getElementById("cat-cb-new-off") as HTMLInputElement;
    const box = input.closest("[data-combobox]")!;
    (box.querySelector("[data-combobox-remove]") as HTMLElement).click();
    box.querySelector<HTMLElement>(".combobox__field")!.click();
    const err = document.getElementById("cat-cb-new-err") as HTMLInputElement;
    const errBox = err.closest("[data-combobox]")!;
    return {
      disabled: input.disabled,
      tokens: box.querySelectorAll(".combobox__token").length,
      posted: [...box.querySelectorAll<HTMLInputElement>("input[name]")].filter((i) => !i.disabled).length,
      open: !document.getElementById("cat-cb-new-off-list")!.hidden,
      error: errBox.querySelector(".form-field__error")?.textContent,
      describedBy: err.getAttribute("aria-describedby"),
      helpShown: (errBox.querySelector(".form-field__help") as HTMLElement).offsetParent !== null,
      value: err.value,
    };
  });
  check(
    cbOff.disabled && cbOff.tokens === 2 && cbOff.posted === 0 && !cbOff.open &&
      cbOff.error === "We do not deliver to Atlantis." && cbOff.describedBy === "cat-cb-new-err-error" &&
      !cbOff.helpShown && cbOff.value === "Atlantis",
    `forms: Combobox disabled / error (${j(cbOff)})`,
  );
  // Where colours are forced the highlighted row and a token lose their
  // ground: an outline marks them instead.
  await into(p, "cat-cb-new", " or somewhere new");
  await pause();
  const media = await p.createCDPSession();
  await media.send("Emulation.setEmulatedMedia", { features: [{ name: "forced-colors", value: "active" }] });
  const forced = await p.evaluate(() => {
    const outline = (el: Element) => getComputedStyle(el).outlineStyle;
    const tokens = document.getElementById("cat-cb-new-many")!.closest("[data-combobox]")!;
    return {
      on: matchMedia("(forced-colors: active)").matches,
      row: outline(document.querySelector("#cat-cb-new-list [data-active]")!),
      token: outline(tokens.querySelector(".combobox__token")!),
    };
  });
  await media.detach();
  check(
    forced.on && forced.row === "solid" && forced.token === "solid",
    `forms: Combobox under forced colours (${j(forced)})`,
  );
  await p.close();

  /* ---------------------------------------------- a server-swapped list */
  // The route renders the row (it knows what exists). The tokens are the
  // page's: they survive every swap, tick the rows that came back, and a
  // row for text that is a token already is not shown.
  const city = (label: string) => ({ value: label.toLowerCase(), label });
  const frag = (query: string, labels: string[], create?: string) =>
    render(ComboboxList({ id: "cat-cb-new-many", query, options: labels.map(city), create }));
  const s = await open({
    fragments: {
      "": frag("", ["Accra", "Amsterdam", "Athens"]),
      a: frag("a", ["Accra", "Amsterdam", "Athens"]),
      Zanzibar: frag("Zanzibar", [], "Zanzibar"),
      Lag: frag("Lag", [], "Lag"),
      Lagos: frag("Lagos", [], "Lagos"),
    },
  });
  await s.$eval("#cat-cb-new-many", (el) => {
    el.setAttribute("data-combobox-action", "/stops");
    el.setAttribute("data-combobox-target", "#cat-cb-new-many-list");
  });
  await into(s, "cat-cb-new-many", "a");
  await pause(400);
  const swapped = await state(s, "cat-cb-new-many");
  const ticked = await s.$eval(
    "#cat-cb-new-many-list [data-value=accra]",
    (el) => `${el.getAttribute("aria-selected")}/${el.hasAttribute("data-combobox-tucked")}`,
  );
  await clear(s, "cat-cb-new-many");
  await s.keyboard.type("Zanzibar");
  await pause(400);
  const swappedTaken = await state(s, "cat-cb-new-many");
  await clear(s, "cat-cb-new-many");
  await s.keyboard.type("Lag");
  await pause(400);
  const swappedOffer = await state(s, "cat-cb-new-many");
  // The next keystroke: the row on show answers the old text, and goes at once.
  await s.keyboard.type("o");
  const stale = await state(s, "cat-cb-new-many");
  await s.keyboard.type("s");
  await pause(400);
  await s.keyboard.press("Enter");
  await pause(400);
  const swappedMade = await state(s, "cat-cb-new-many");
  const swaps = await s.evaluate(() => (window as unknown as { __swaps: string[] }).__swaps);
  check(
    swapped.tokens.join() === "Accra,Zanzibar" && swapped.rows.join() === "amsterdam,athens" &&
      ticked === "true/true" &&
      swappedTaken.tokens.length === 2 && swappedTaken.rows.length === 0 &&
      swappedTaken.notes.join() === "No matches." &&
      swappedOffer.rows.join() === '+Create "Lag"' && swappedOffer.active === "Lag" &&
      stale.rows.length === 0 && stale.active === null &&
      swappedMade.tokens.join() === "Accra,Zanzibar,Lagos" &&
      swappedMade.posted.join() === "stops=accra,stops=Zanzibar,stops-new=Zanzibar,stops=Lagos,stops-new=Lagos" &&
      swaps.includes("Lagos") && !swaps.includes("La"),
    `forms: creatable Combobox with a server-swapped list (${
      j({ swapped, ticked, swappedTaken, swappedOffer, stale, swappedMade, swaps })
    })`,
  );
  await s.close();

  /* --------------------------------------------------------- 375px */
  // Tokens wrap inside the field; a token longer than the field breaks
  // inside itself; adding more never widens the page.
  const m = await open({ width: 375 });
  await into(m, "cat-tags-narrow", "one more, and another one, third");
  await m.keyboard.press("Enter");
  await pause(120);
  const narrow = await m.evaluate(() => {
    const input = document.getElementById("cat-tags-narrow") as HTMLInputElement;
    const field = input.closest<HTMLElement>(".combobox__field")!;
    const box = field.getBoundingClientRect();
    const tokens = [...field.querySelectorAll<HTMLElement>(".combobox__token")].map((t) => t.getBoundingClientRect());
    return {
      page: document.documentElement.scrollWidth - innerWidth,
      field: field.scrollWidth - field.clientWidth,
      tokens: tokens.length,
      inside: tokens.every((t) => t.left >= box.left - 0.5 && t.right <= box.right + 0.5),
      lines: new Set(tokens.map((t) => Math.round(t.top))).size,
      wrappedToken: tokens[0].height > tokens[1].height * 1.5,
      boxWidth: Math.round(input.getBoundingClientRect().width),
      target: Math.round(field.querySelector("button")!.getBoundingClientRect().width),
    };
  });
  check(
    narrow.page <= 0 && narrow.field <= 0 && narrow.tokens === 7 && narrow.inside && narrow.lines >= 3 &&
      narrow.wrappedToken && narrow.boxWidth >= 96 && narrow.target >= 24,
    `forms: TagInput at 375px (${j(narrow)})`,
  );
  await m.close();

  /* ----------------------------------------------------- without JS */
  // One text box holding the separated list, named for the field: that is
  // what posts. A creatable Combobox posts its text box as <name>-new and
  // keeps its value inputs out of it.
  const n = await open({ js: false });
  const bare = await n.evaluate(() => {
    const posts = (form: string) =>
      [...(new FormData(document.getElementById(form) as HTMLFormElement) as unknown as Iterable<[string, string]>)]
        .map(([k, v]) => `${k}=${v}`).join("&");
    const tags = document.getElementById("cat-tags") as HTMLInputElement;
    const rules = document.getElementById("cat-tags-rules") as HTMLInputElement;
    const single = document.getElementById("cat-cb-new") as HTMLInputElement;
    return {
      tags: `${tags.name}=${tags.value}`,
      tokens: document.querySelectorAll("#cat-tags-label ~ .combobox__anchor .combobox__token").length,
      shown: tags.offsetParent !== null && tags.getBoundingClientRect().width > 120,
      required: rules.required,
      sep: (document.getElementById("cat-tags-sep") as HTMLInputElement).value,
      listShut: document.getElementById("cat-tags-suggest-list")!.hidden,
      form: posts("cat-tags-form"),
      single: single.name,
      creatableForm: posts("cat-cb-new-form"),
    };
  });
  check(
    bare.tags === "tags=design, ops" && bare.tokens === 0 && bare.shown && bare.required &&
      bare.sep === "ada@acme.io" &&
      bare.listShut && bare.form === "labels=bug" && bare.single === "city-new" &&
      bare.creatableForm === "owner-new=Accra&teams-new=",
    `forms: TagInput / creatable Combobox without JS (${j(bare)})`,
  );
  await n.close();
}

/**
 * Section, CompareTable, LogoCloud and Chat (2026-12-02): the inverse
 * section's re-mapped tokens (contrast of what sits inside it, light and
 * dark), the title scale and where an anchor lands; the compare table's
 * phone switcher with and without script, its pinned tabs and its
 * sideways-scroll mode; the marquee moving, held under the pointer, a
 * plain row on focus and a static one under reduced motion; chat's keys,
 * its pinned list, the "New messages" button and a send through a
 * stand-in runtime. One block per page.
 */
async function sectionCompareLogoChat(group: string): Promise<void> {
  type Opts = {
    width?: number;
    height?: number;
    js?: boolean;
    reduced?: boolean;
    dark?: boolean;
    before?: (p: Page) => Promise<unknown>;
  };
  const open = async (name: string, opts: Opts = {}) => {
    const p = await browser.newPage();
    await p.setJavaScriptEnabled(opts.js !== false);
    await p.emulateMediaFeatures([
      { name: "prefers-color-scheme", value: opts.dark ? "dark" : "light" },
      { name: "prefers-reduced-motion", value: opts.reduced ? "reduce" : "no-preference" },
    ]);
    await p.setViewport({ width: opts.width ?? 1280, height: opts.height ?? 900 });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (new components): pageerror: ${e}`));
    await p.evaluateOnNewDocument(() => {
      try {
        localStorage.clear();
      } catch { /* about:blank */ }
    });
    if (opts.before) await opts.before(p);
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    // The demo site's own drawer needs its script: without it the sidebar
    // sits in the flow and leaves a phone 120px for the page. Take the
    // site's chrome out, so the component is what gets the phone's width.
    if (opts.js === false) {
      await p.addStyleTag({ content: "#site-sidebar { display: none !important; }" });
    }
    return p;
  };
  const overflowAt = async (name: string, width: number) => {
    const p = await open(name, { width });
    const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check(over <= 0, `${name}: overflows a ${width}px viewport by ${over}px`);
    await p.close();
  };
  /** Colours as the browser paints them (any syntax, color-mix() included), and WCAG contrast. */
  const probes = (p: Page) =>
    p.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 1;
      const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
      const rgba = (color: string): number[] => {
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = "#000";
        ctx.fillStyle = color.trim();
        ctx.fillRect(0, 0, 1, 1);
        return [...ctx.getImageData(0, 0, 1, 1).data];
      };
      const channel = (v: number) => {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      };
      const lum = (c: number[]) => 0.2126 * channel(c[0]) + 0.7152 * channel(c[1]) + 0.0722 * channel(c[2]);
      const ratio = (a: number[], b: number[]) => {
        const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
        return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
      };
      /** The first opaque ground at or above an element. */
      const ground = (el: Element): number[] => {
        for (let n: Element | null = el; n; n = n.parentElement) {
          const c = rgba(getComputedStyle(n).backgroundColor);
          if (c[3] > 250) return c;
        }
        return [255, 255, 255, 255];
      };
      // deno-lint-ignore no-explicit-any
      (globalThis as any).uiProbe = {
        rgba,
        ratio,
        ground,
        /** An element's text against the ground it is painted on. */
        text: (el: Element) => ratio(rgba(getComputedStyle(el).color), ground(el)),
      };
    });
  type Probe = {
    rgba: (color: string) => number[];
    ratio: (a: number[], b: number[]) => number;
    ground: (el: Element) => number[];
    text: (el: Element) => number;
  };

  if (group === "marketing") {
    /* ------------------------------------------------------- section */
    for (const dark of [false, true]) {
      const mode = dark ? "dark" : "light";
      const p = await open("section", { dark });
      await probes(p);
      const inv = await p.$eval("#cat-section-inverse", (el) => {
        // deno-lint-ignore no-explicit-any
        const probe = (globalThis as any).uiProbe as Probe;
        const q = (sel: string) => el.querySelector(sel)!;
        const root = getComputedStyle(document.documentElement);
        const button = (cls: string) =>
          [...el.querySelectorAll(".section__actions .btn")].find((b) =>
            cls ? b.classList.contains(cls) : b.classList.length === 1
          )!;
        const own = (node: Element) =>
          probe.ratio(probe.rgba(getComputedStyle(node).color), probe.rgba(getComputedStyle(node).backgroundColor));
        const input = q("#cat-section-email");
        return {
          ground: probe.rgba(getComputedStyle(el).backgroundColor).join(),
          inverse: probe.rgba(root.getPropertyValue("--color-surface-inverse")).join(),
          page: probe.rgba(getComputedStyle(document.body).backgroundColor).join(),
          ring: probe.rgba(getComputedStyle(button("")).getPropertyValue("--ring-color")).join(),
          accentInverse: probe.rgba(root.getPropertyValue("--color-accent-inverse")).join(),
          text: {
            title: probe.text(q(".section__title")),
            eyebrow: probe.text(q(".section__eyebrow")),
            lead: probe.text(q(".section__lead")),
            link: probe.text(q(".section__lead a")),
            primaryButton: own(button("")),
            outlineButton: own(button("btn--outline")),
            accentButton: own(button("btn--accent")),
            ghostButton: probe.text(button("btn--ghost")),
            cardTitle: probe.text(q(".card__title")),
            cardSubtitle: probe.text(q(".card__subtitle")),
            cardLink: probe.text(q(".card__body a")),
            inputText: own(input),
            placeholder: probe.ratio(
              probe.rgba(getComputedStyle(input, "::placeholder").color),
              probe.rgba(getComputedStyle(input).backgroundColor),
            ),
          },
          // A control's outline is its only boundary: 3:1 against the band (WCAG 1.4.11).
          inputBorder: probe.ratio(probe.rgba(getComputedStyle(input).borderTopColor), probe.ground(el)),
        };
      });
      check(
        inv.ground === inv.inverse && inv.ground !== inv.page,
        `section (${mode}): the inverse ground is not the inverse surface (${JSON.stringify(inv)})`,
      );
      const low = Object.entries(inv.text).filter(([, ratio]) => ratio < 4.5);
      check(
        low.length === 0,
        `section (${mode}): text inside an inverse section falls under 4.5:1 — ${JSON.stringify(low)}`,
      );
      check(
        inv.inputBorder >= 3,
        `section (${mode}): an input's outline in an inverse section is ${inv.inputBorder}:1`,
      );
      check(
        inv.ring === inv.accentInverse,
        `section (${mode}): the focus ring inside an inverse section is not the inverse accent (${inv.ring})`,
      );
      // The other grounds paint, and differ from the page's.
      const grounds = await p.evaluate(() => {
        // deno-lint-ignore no-explicit-any
        const probe = (globalThis as any).uiProbe as Probe;
        const bg = (sel: string) => probe.rgba(getComputedStyle(document.querySelector(sel)!).backgroundColor);
        return {
          page: probe.rgba(getComputedStyle(document.body).backgroundColor).join(),
          plain: bg("#cat-section-default")[3],
          sunken: bg("#cat-section-sunken").join(),
          accent: bg("#cat-section-accent").join(),
          accentTitle: probe.text(document.querySelector("#cat-section-accent .section__title")!),
        };
      });
      check(
        grounds.plain === 0 && grounds.sunken !== grounds.page && grounds.accent !== grounds.page &&
          grounds.accent !== grounds.sunken && grounds.accentTitle >= 7,
        `section (${mode}): grounds — ${JSON.stringify(grounds)}`,
      );
      await p.close();
    }

    // The title scale: each level above the next, a level-2 title above a
    // component title set inside it, at a phone, a tablet and a desktop.
    for (const width of [375, 800, 1440]) {
      const p = await open("section", { width });
      const t = await p.evaluate(() => {
        const el = (sel: string) => document.querySelector(sel)!;
        const px = (sel: string) => parseFloat(getComputedStyle(el(sel)).fontSize);
        return {
          sizes: [
            px("#cat-section-page-title"),
            px("#cat-section-default-title"),
            px("#cat-section-accent-title"),
            px("#cat-section-small-title"),
          ],
          tags: [
            el("#cat-section-page-title").tagName,
            el("#cat-section-default-title").tagName,
            el("#cat-section-accent-title").tagName,
            el("#cat-section-small-title").tagName,
          ].join(),
          nested: px("#cat-section-default .feature-grid__title"),
          card: px("#cat-section-inverse .card__title"),
          labelled: [...document.querySelectorAll("[data-catalogue] section.section")].map((s) => {
            const title = s.querySelector(".section__title");
            return Boolean(title?.id) && s.getAttribute("aria-labelledby") === title?.id;
          }),
          over: document.documentElement.scrollWidth - innerWidth,
        };
      });
      const [l1, l2, l3, l4] = t.sizes;
      check(
        l1 > l2 && l2 > l3 && l3 > l4 && l2 > t.nested && l2 > t.card && l2 >= 24 && l1 <= 60 &&
          t.tags === "H1,H2,H3,H4",
        `section: the title scale is out of order at ${width}px (${JSON.stringify(t)})`,
      );
      check(
        t.labelled.length === 7 && t.labelled.every(Boolean),
        `section: a titled section is not labelled by its title (${JSON.stringify(t.labelled)})`,
      );
      check(t.over <= 0, `section: overflows a ${width}px viewport by ${t.over}px`);
      await p.close();
    }

    {
      // Container, spacing, divider — and an anchor that lands right under
      // the sticky header (the page's scroll-padding), not a header lower.
      const p = await open("section", { width: 1440 });
      const box = await p.evaluate(() => {
        const rect = (sel: string) => document.querySelector(sel)!.getBoundingClientRect();
        const style = (sel: string) => getComputedStyle(document.querySelector(sel)!);
        return {
          plain: rect("#cat-section-default .section__inner").width,
          narrowText: rect("#cat-section-accent .section__content").width,
          bleed: rect("#cat-section-bleed").width,
          bleedContent: rect("#cat-section-bleed .section__content").width,
          bleedHeaderInset: rect("#cat-section-bleed .section__heading").left - rect("#cat-section-bleed").left,
          sm: parseFloat(style("#cat-section-sunken").paddingTop),
          md: parseFloat(style("#cat-section-default").paddingTop),
          lg: parseFloat(style("#cat-section-inverse").paddingTop),
          divider: parseFloat(style("#cat-section-sunken").borderTopWidth),
          centred: style("#cat-section-sunken .section__header").textAlign,
        };
      });
      check(
        box.narrowText < box.plain && box.narrowText < 760 && Math.abs(box.bleedContent - box.bleed) < 1 &&
          box.bleedHeaderInset >= 16 && box.sm < box.md && box.md < box.lg && box.divider >= 1 &&
          box.centred === "center",
        `section: width / spacing / divider — ${JSON.stringify(box)}`,
      );
      await p.evaluate(() => {
        location.hash = "#cat-section-accent";
      });
      await pause(500);
      const land = await p.evaluate(() => ({
        top: document.querySelector("#cat-section-accent")!.getBoundingClientRect().top,
        pad: parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop),
      }));
      check(
        land.pad > 0 && Math.abs(land.top - land.pad) <= 2,
        `section: an anchor lands ${land.top}px down, the page's scroll-padding is ${land.pad}px`,
      );
      await p.close();

      const phone = await open("section", { width: 375 });
      const fluid = await phone.$eval("#cat-section-inverse", (el) => parseFloat(getComputedStyle(el).paddingTop));
      check(fluid < box.lg, `section: lg spacing is not fluid (${fluid}px at 375, ${box.lg}px at 1440)`);
      await phone.close();
    }

    /* ------------------------------------------------- compare table */
    const table = (p: Page, id: string) =>
      p.$eval(`#${id}`, (el) => {
        const shown = (row: Element) => [...row.children].filter((c) => c.getClientRects().length > 0);
        const rows = [...el.querySelectorAll("tr")];
        const tabs = [...el.querySelectorAll<HTMLElement>(".compare-table__tab")].filter((t) =>
          t.getClientRects().length > 0
        );
        const feature = el.querySelector(".compare-table__feature")!;
        return {
          columns: [...new Set(rows.map((r) => shown(r).length))].join(),
          plans: [...new Set(rows.flatMap((r) => shown(r).map((c) => c.getAttribute("data-plan") ?? "f")))].join(),
          tabs: tabs.map((t) => ({
            width: Math.round(t.getBoundingClientRect().width),
            height: Math.round(t.getBoundingClientRect().height),
            top: Math.round(t.getBoundingClientRect().top),
          })),
          picks: [...el.querySelectorAll(".compare-table__pick")].filter((i) => getComputedStyle(i).display !== "none")
            .length,
          checked: [...el.querySelectorAll<HTMLInputElement>(".compare-table__pick")].findIndex((i) => i.checked) + 1,
          // A feature and its value share a line.
          oneLine: Math.abs(
                feature.getBoundingClientRect().top -
                  feature.parentElement!.lastElementChild!.getBoundingClientRect().top,
              ) < 1 || feature.parentElement!.lastElementChild!.getClientRects().length === 0,
          fits: el.querySelector("table")!.getBoundingClientRect().right <= el.getBoundingClientRect().right + 1,
          over: document.documentElement.scrollWidth - innerWidth,
        };
      });
    const tap = async (p: Page, selector: string) => {
      const at = await p.$eval(selector, (el) => {
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      });
      await p.mouse.click(at.x, at.y);
      await pause(150);
    };

    for (const js of [true, false]) {
      const how = js ? "with script" : "no script";
      const p = await open("compare-table", { width: 375, height: 720, js });
      let t = await table(p, "cat-compare");
      check(
        t.columns === "2" && t.plans === "f,3" && t.checked === 3 && t.tabs.length === 4 && t.picks === 4 &&
          t.tabs.every((tab) => tab.height >= 44 && tab.width >= 60) && t.fits && t.oneLine && t.over <= 0,
        `compare-table (375, ${how}): the switcher does not start on the recommended plan alone (${JSON.stringify(t)})`,
      );
      // Deep in the table the tabs are pinned under the page header; a tap
      // on one flips the plan and leaves the page where it is.
      await p.$eval("#cat-compare", (el) => {
        const r = el.getBoundingClientRect();
        scrollBy({ top: r.top + r.height - 460, behavior: "instant" });
      });
      await pause(100);
      const where = () =>
        p.evaluate(() => {
          const root = document.querySelector("#cat-compare")!;
          const rows = root.querySelectorAll(".compare-table__row");
          return {
            tab: Math.round(root.querySelector(".compare-table__tab")!.getBoundingClientRect().top),
            pad: parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop),
            // How far the table's start is above the viewport, and where its last row is.
            start: Math.round(root.getBoundingClientRect().top),
            lastRow: Math.round(rows[rows.length - 1].getBoundingClientRect().top),
            height: innerHeight,
          };
        });
      const pinned = await where();
      check(
        Math.abs(pinned.tab - pinned.pad) <= 1 && pinned.start < -200,
        `compare-table (375, ${how}): the plan tabs are not pinned under the header (${JSON.stringify(pinned)})`,
      );
      await tap(p, '#cat-compare label[for="cat-compare-plan-4"]');
      t = await table(p, "cat-compare");
      const after = await where();
      check(
        t.columns === "2" && t.plans === "f,4" && t.checked === 4 && t.over <= 0,
        `compare-table (375, ${how}): a tap on a plan tab does not show that plan (${JSON.stringify(t)})`,
      );
      // Focusing an off-screen radio would take the page back to the table's
      // start; the reader stays on the rows they were reading.
      check(
        Math.abs(after.tab - after.pad) <= 1 && after.start < -200 && after.lastRow > after.pad &&
          after.lastRow < after.height && Math.abs(after.lastRow - pinned.lastRow) < 60,
        `compare-table (375, ${how}): a tap on a pinned plan tab moves the page (${JSON.stringify({ pinned, after })})`,
      );
      // The radios are a keyboard's way in: arrows move between plans.
      await p.focus("#cat-compare-plan-4");
      await p.keyboard.press("ArrowLeft");
      await pause(100);
      t = await table(p, "cat-compare");
      const ring = await p.$eval(
        '#cat-compare label[for="cat-compare-plan-3"] .compare-table__tab-label',
        (el) => getComputedStyle(el).outlineStyle,
      );
      check(
        t.plans === "f,3" && ring !== "none",
        `compare-table (375, ${how}): arrow keys do not move between plans, or the focused tab has no ring (${t.plans}, ${ring})`,
      );

      // Sideways scroll: every column, inside a box that scrolls, the feature column pinned.
      const scroll = await p.$eval("#cat-compare-scroll", (el) => {
        const box = el.querySelector<HTMLElement>(".compare-table__scroll")!;
        box.scrollLeft = 240;
        const cell = el.querySelector(".compare-table__feature")!.getBoundingClientRect();
        return {
          scrolls: box.scrollWidth - box.clientWidth,
          moved: box.scrollLeft,
          pinned: Math.round(cell.left - box.getBoundingClientRect().left),
          plans: el.querySelectorAll("thead [data-plan]").length,
          hidden: [...el.querySelectorAll("[data-plan]")].filter((c) => c.getClientRects().length === 0).length,
          tabs: el.querySelectorAll(".compare-table__tab").length,
          role: box.getAttribute("role"),
          name: box.getAttribute("aria-label"),
          tabIndex: box.tabIndex,
          over: document.documentElement.scrollWidth - innerWidth,
        };
      });
      check(
        scroll.scrolls > 100 && scroll.moved > 0 && scroll.pinned === 0 && scroll.plans === 4 && scroll.hidden === 0 &&
          scroll.tabs === 0 && scroll.role === "region" && Boolean(scroll.name) && scroll.tabIndex === 0 &&
          scroll.over <= 0,
        `compare-table (375, ${how}): narrow "scroll" — ${JSON.stringify(scroll)}`,
      );

      // Two plans fit as they are; five start on `selected`.
      const two = await table(p, "cat-compare-two");
      check(
        two.columns === "3" && two.tabs.length === 0 && two.picks === 0 && two.fits && two.over <= 0,
        `compare-table (375, ${how}): a two-plan table does not simply fit (${JSON.stringify(two)})`,
      );
      const many = await table(p, "cat-compare-many");
      check(
        many.columns === "2" && many.plans === "f,1" && many.tabs.length === 5,
        `compare-table (375, ${how}): five plans do not start on the selected one (${JSON.stringify(many)})`,
      );
      await p.close();
    }

    {
      // A tablet: four plans side by side, five still switched.
      const p = await open("compare-table", { width: 820 });
      const four = await table(p, "cat-compare");
      const five = await table(p, "cat-compare-many");
      const ribbons = await p.$$eval(
        ".compare-table__badge",
        (els) =>
          els.filter((el) => el.getClientRects().length > 0).map((el) => ({
            text: el.textContent,
            cut: el.scrollWidth > el.clientWidth,
            lines: Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)),
          })),
      );
      check(
        four.columns === "5" && four.tabs.length === 0 && four.fits && five.columns === "2" && five.tabs.length === 5 &&
          four.over <= 0,
        `compare-table (820): ${JSON.stringify({ four, five })}`,
      );
      check(
        ribbons.length >= 3 && ribbons.every((r) => !r.cut && r.lines <= 2 && r.text),
        `compare-table (820): a recommended ribbon is cut or wraps (${JSON.stringify(ribbons)})`,
      );
      await p.close();
    }

    {
      const p = await open("compare-table", { width: 1280 });
      const sem = await p.$eval("#cat-compare", (el) => {
        const all = (sel: string) => [...el.querySelectorAll(sel)];
        const marks = all(".compare-table__mark");
        return {
          caption: el.querySelector("caption")?.textContent,
          cols: all("thead th").every((th) => th.getAttribute("scope") === "col"),
          rows: all(".compare-table__feature").length > 0 &&
            all(".compare-table__feature").every((th) => th.tagName === "TH" && th.getAttribute("scope") === "row"),
          groups: all(".compare-table__group-title").map((th) =>
            th.tagName === "TH" && th.getAttribute("scope") === "rowgroup" && th.closest("tbody")?.firstElementChild ===
              th.parentElement
          ),
          bodies: all("tbody").length,
          // Every row has every column: no colspan to add or lose one.
          cells: [...new Set(all("tr").map((tr) => tr.children.length))].join(),
          spans: all("[colspan]").length,
          ticks: marks.filter((m) => m.classList.contains("compare-table__mark--yes")).map((m) =>
            `${m.querySelector("svg") ? "icon" : ""}:${m.textContent}`
          ),
          crosses: marks.filter((m) => m.classList.contains("compare-table__mark--no")).map((m) =>
            `${m.querySelector("svg") ? "icon" : ""}:${m.textContent}`
          ),
          ribbon: el.querySelector(".compare-table__plan--recommended .compare-table__badge")?.textContent,
          tint: getComputedStyle(el.querySelector(".compare-table__cell--recommended")!).backgroundColor !==
            getComputedStyle(el.querySelector(".compare-table__cell:not(.compare-table__cell--recommended)")!)
              .backgroundColor,
          action: el.querySelectorAll("thead .compare-table__action a").length,
        };
      });
      check(
        sem.caption === "What each plan includes" && sem.cols && sem.rows && sem.groups.length === 3 &&
          sem.groups.every(Boolean) && sem.bodies === 3 && sem.cells === "5" && sem.spans === 0 &&
          sem.ticks.length > 0 && new Set(sem.ticks).size === 1 && sem.ticks[0] === "icon:Included" &&
          sem.crosses.length > 0 && new Set(sem.crosses).size === 1 && sem.crosses[0] === "icon:Not included" &&
          sem.ribbon === "Recommended" && sem.tint && sem.action === 4,
        `compare-table: semantics — ${JSON.stringify(sem)}`,
      );
      // The plan header pins under the page header while the rows scroll.
      await p.$eval("#cat-compare", (el) => {
        const r = el.getBoundingClientRect();
        scrollBy({ top: r.top + r.height - 420, behavior: "instant" });
      });
      await pause(100);
      const head = await p.evaluate(() => {
        const th = [...document.querySelectorAll("#cat-compare thead th")].map((el) => el.getBoundingClientRect().top);
        return {
          tops: [...new Set(th.map(Math.round))],
          pad: parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop),
          flat: document.querySelector("#cat-compare-two thead th")!.getBoundingClientRect().top,
        };
      });
      check(
        head.tops.length === 1 && Math.abs(head.tops[0] - head.pad) <= 1,
        `compare-table: the plan header does not pin under the page header (${JSON.stringify(head)})`,
      );
      // A hint: the help button is named after its feature and describes itself with the tooltip.
      const hint = await p.$eval("#cat-compare .compare-table__hint", (el) => ({
        name: el.getAttribute("aria-label"),
        tip: document.getElementById(el.getAttribute("aria-describedby") ?? "")?.textContent,
        size: Math.round(el.getBoundingClientRect().width),
      }));
      check(
        hint.name === "About Custom domains" && Boolean(hint.tip?.startsWith("Your own domain")) && hint.size >= 24,
        `compare-table: a feature's hint — ${JSON.stringify(hint)}`,
      );
      await p.focus("#cat-compare .compare-table__hint");
      await pause(300);
      const tipShown = await p.$eval("#cat-compare-hint-1-2", (el) => el.getClientRects().length > 0);
      check(tipShown, "compare-table: focusing a feature's help button does not show its hint");
      await p.close();

      // stickyHeader: false leaves it in the flow.
      const s = await open("compare-table", { width: 1280 });
      await s.$eval("#cat-compare-two", (el) => {
        const r = el.getBoundingClientRect();
        scrollBy({ top: r.top + r.height - 300, behavior: "instant" });
      });
      await pause(100);
      const flat = await s.$eval("#cat-compare-two thead th", (el) => el.getBoundingClientRect().top);
      check(flat < 0, `compare-table: stickyHeader false still pins the header (top ${flat})`);
      await s.close();
    }

    /* ---------------------------------------------------- logo cloud */
    await overflowAt("logo-cloud", 375);
    for (const dark of [false, true]) {
      const mode = dark ? "dark" : "light";
      const p = await open("logo-cloud", { dark });
      await probes(p);
      if (!dark) {
        const marquee = () =>
          p.$eval("#cat-logos-marquee", (el) => {
            const track = el.querySelector<HTMLElement>(".logo-cloud__track")!;
            const view = el.querySelector<HTMLElement>(".logo-cloud__viewport")!;
            const lists = [...el.querySelectorAll(".logo-cloud__list")];
            const copies = lists.filter((l) => l.classList.contains("logo-cloud__list--copy"));
            const real = lists.filter((l) => !l.classList.contains("logo-cloud__list--copy"));
            const style = getComputedStyle(track);
            const box = view.getBoundingClientRect();
            const rail = track.getBoundingClientRect();
            return {
              animation: style.animationName,
              state: style.animationPlayState,
              x: rail.x,
              // The row covers the viewport from edge to edge: no blank stretch.
              covers: rail.left <= box.left + 1 && rail.right >= box.right - 1,
              order: lists.map((l) => (l.classList.contains("logo-cloud__list--copy") ? "copy" : "list")).join(),
              named: real[0]?.getAttribute("aria-labelledby") ?? "",
              copies: {
                hidden: copies.every((l) => l.getAttribute("aria-hidden") === "true"),
                tabbable: copies.flatMap((l) => [...l.querySelectorAll("a")]).filter((a) => a.tabIndex >= 0).length,
                alts: copies.flatMap((l) => [...l.querySelectorAll("img")]).filter((i) => i.alt !== "").length,
                same: copies.every((l) => l.children.length === real[0]?.children.length),
              },
              links: real[0]?.querySelectorAll("a").length ?? 0,
              scrolled: view.scrollLeft,
              view: [box.left, box.right],
              focus: (() => {
                const r = document.activeElement?.getBoundingClientRect();
                return r ? [r.left, r.right] : null;
              })(),
              images: [...(real[0]?.querySelectorAll("img") ?? [])].every((i) =>
                i.loading === "lazy" && i.decoding === "async" && Number(i.getAttribute("width")) > 0 &&
                Number(i.getAttribute("height")) > 0 && i.alt !== ""
              ),
              over: document.documentElement.scrollWidth - innerWidth,
            };
          });
        await p.$eval("#cat-logos-marquee", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
        await p.mouse.move(2, 2);
        const a = await marquee();
        await pause(500);
        const b = await marquee();
        check(
          a.animation === "logo-cloud-marquee" && a.state === "running" && b.x < a.x - 2 && a.covers && b.covers &&
            a.order === "copy,list,copy" && a.named === "cat-logos-marquee-title" && a.copies.hidden &&
            a.copies.tabbable === 0 && a.copies.alts === 0 && a.copies.same && a.links === 6 && a.images && a.over <= 0,
          `logo-cloud: the marquee is not a moving row between two hidden copies (${JSON.stringify({ a, x: b.x })})`,
        );
        // Under the pointer it holds still.
        await p.mouse.move(
          (a.view[0] + a.view[1]) / 2,
          await p.$eval(
            "#cat-logos-marquee .logo-cloud__viewport",
            (el) => el.getBoundingClientRect().top + el.getBoundingClientRect().height / 2,
          ),
        );
        await pause(100);
        const held = await marquee();
        await pause(400);
        const still = await marquee();
        check(
          held.state === "paused" && Math.abs(still.x - held.x) < 0.5,
          `logo-cloud: the marquee does not pause under the pointer (${held.state}, ${held.x} → ${still.x})`,
        );
        await p.mouse.move(2, 2);
        // Keyboard focus: it holds still and the browser brings the focused
        // logo into view — the last one, then the first — whatever the loop's phase.
        for (const which of ["last", "first"] as const) {
          await p.$$eval(
            "#cat-logos-marquee .logo-cloud__list:not(.logo-cloud__list--copy) a",
            (links, which) => (links[which === "last" ? links.length - 1 : 0] as HTMLElement).focus(),
            which,
          );
          await pause(150);
          const focused = await marquee();
          await pause(300);
          const later = await marquee();
          check(
            focused.state === "paused" && Math.abs(later.x - focused.x) < 0.5 && Boolean(focused.focus) &&
              focused.focus![0] >= focused.view[0] - 1 && focused.focus![1] <= focused.view[1] + 1 && focused.covers,
            `logo-cloud: the ${which} logo, focused, is not held still in view (${JSON.stringify(focused)})`,
          );
        }
        // Focus leaves: the loop carries on from wherever the viewport was
        // left scrolled, with no gap at any point of a pass.
        await p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
        await pause(100);
        const back = await marquee();
        const gaps = await p.$eval("#cat-logos-marquee", async (el) => {
          const track = el.querySelector<HTMLElement>(".logo-cloud__track")!;
          const view = el.querySelector<HTMLElement>(".logo-cloud__viewport")!.getBoundingClientRect();
          const run = track.getAnimations()[0];
          const total = Number(run.effect!.getComputedTiming().duration);
          let gaps = 0;
          run.pause();
          for (let i = 0; i <= 20; i++) {
            run.currentTime = (total * i) / 20;
            await new Promise((done) => requestAnimationFrame(done));
            const rail = track.getBoundingClientRect();
            if (rail.left > view.left + 1 || rail.right < view.right - 1) gaps++;
          }
          run.play();
          return gaps;
        });
        check(
          back.state === "running" && gaps === 0,
          `logo-cloud: after focus leaves, the marquee shows a gap at ${gaps} of 21 points of a pass (${
            JSON.stringify(back)
          })`,
        );
        const grid = await p.evaluate(() => {
          const cols = (sel: string) =>
            getComputedStyle(document.querySelector(sel)!).gridTemplateColumns.split(" ").length;
          const svg = document.querySelector("#cat-logos-svg .logo-cloud__image--svg")!;
          return {
            five: cols("#cat-logos-grid .logo-cloud__list"),
            six: cols("#cat-logos-muted .logo-cloud__list"),
            three: cols("#cat-logos-svg .logo-cloud__list"),
            labelled: document.querySelector("#cat-logos-grid .logo-cloud__list")!.getAttribute("aria-labelledby"),
            title: document.querySelector("#cat-logos-grid .logo-cloud__title")!.id,
            svgRole: svg.getAttribute("role"),
            svgName: svg.getAttribute("aria-label"),
            heights: [
              ...new Set(
                [...document.querySelectorAll("#cat-logos-grid .logo-cloud__image")].map((i) =>
                  Math.round(i.getBoundingClientRect().height)
                ),
              ),
            ],
          };
        });
        check(
          grid.five === 5 && grid.six === 6 && grid.three === 3 && grid.labelled === grid.title &&
            Boolean(grid.title) && grid.svgRole === "img" && grid.svgName === "Northwind" && grid.heights.length === 1,
          `logo-cloud: the grid — ${JSON.stringify(grid)}`,
        );
      }
      // Muted: one grey that reads on this palette's ground, the artwork's own colours on hover.
      const muted = await p.$eval("#cat-logos-muted img", async (img) => {
        // deno-lint-ignore no-explicit-any
        const probe = (globalThis as any).uiProbe as Probe;
        const image = img as HTMLImageElement;
        await image.decode();
        const filter = getComputedStyle(image).filter;
        const canvas = document.createElement("canvas");
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const ctx = canvas.getContext("2d")!;
        ctx.filter = filter;
        ctx.drawImage(image, 0, 0);
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        let solid: number[] | null = null;
        for (let i = 0; i < data.length && !solid; i += 4) {
          if (data[i + 3] === 255) solid = [data[i], data[i + 1], data[i + 2], 255];
        }
        return { filter, solid, ratio: solid ? probe.ratio(solid, probe.ground(image)) : 0 };
      });
      check(
        muted.filter !== "none" && muted.ratio >= 3 && muted.solid !== null &&
          Math.abs(muted.solid[0] - muted.solid[1]) <= 2 && Math.abs(muted.solid[1] - muted.solid[2]) <= 2,
        `logo-cloud (${mode}): a muted logo is not a grey that reads on the ground (${JSON.stringify(muted)})`,
      );
      await p.hover("#cat-logos-muted .logo-cloud__item");
      await pause(350);
      const lit = await p.$eval("#cat-logos-muted img", (img) => getComputedStyle(img).filter);
      check(lit === "none", `logo-cloud (${mode}): a hovered muted logo keeps its filter (${lit})`);
      await p.close();
    }
    for (const width of [1280, 375]) {
      // Reduced motion: nothing moves, nothing is clipped — one wrapped row.
      const p = await open("logo-cloud", { width, reduced: true });
      const calm = await p.$eval("#cat-logos-marquee", (el) => {
        const track = el.querySelector<HTMLElement>(".logo-cloud__track")!;
        const view = el.querySelector<HTMLElement>(".logo-cloud__viewport")!.getBoundingClientRect();
        const items = [...el.querySelectorAll(".logo-cloud__list:not(.logo-cloud__list--copy) .logo-cloud__item")].map(
          (i) => i.getBoundingClientRect(),
        );
        return {
          animation: getComputedStyle(track).animationName,
          copy: [...el.querySelectorAll(".logo-cloud__list--copy")].filter((l) => l.getClientRects().length > 0).length,
          inside: items.every((r) => r.left >= view.left - 1 && r.right <= view.right + 1),
          rows: new Set(items.map((r) => Math.round(r.top))).size,
          count: items.length,
          over: document.documentElement.scrollWidth - innerWidth,
        };
      });
      const x1 = await p.$eval("#cat-logos-marquee .logo-cloud__track", (el) => el.getBoundingClientRect().x);
      await pause(300);
      const x2 = await p.$eval("#cat-logos-marquee .logo-cloud__track", (el) => el.getBoundingClientRect().x);
      check(
        calm.animation === "none" && calm.copy === 0 && calm.inside && calm.count === 6 && calm.over <= 0 &&
          x1 === x2 && (width > 400 || calm.rows > 1),
        `logo-cloud (${width}, reduced motion): the marquee is not a static wrapped row (${JSON.stringify(calm)})`,
      );
      await p.close();
    }
  }

  if (group === "data") {
    /* ---------------------------------------------------------- chat */
    const log = (p: Page, id = "cat-chat-support") =>
      p.evaluate((id) => {
        const list = document.getElementById(`${id}-log`)!;
        const jump = document.getElementById(`${id}-log-jump`)!;
        const input = document.getElementById(`${id}-composer-input`) as HTMLTextAreaElement;
        const messages = [...list.children].filter((c) => c.matches("[data-chat-message]"));
        const last = messages[messages.length - 1];
        return {
          count: messages.length,
          fromBottom: Math.round(list.scrollHeight - list.clientHeight - list.scrollTop),
          top: Math.round(list.scrollTop),
          scrolls: list.scrollHeight > list.clientHeight,
          jump: !jump.hidden && jump.getClientRects().length > 0,
          value: input.value,
          focus: document.activeElement?.id ?? "",
          last: last?.querySelector("[data-chat-text]")?.textContent ?? "",
          lastIs: last?.getAttribute("data-chat-message") ?? "",
          error: !document.getElementById(`${id}-composer-error`)!.hidden,
        };
      }, id);
    const INPUT = "#cat-chat-support-composer-input";
    const LIST = "#cat-chat-support-log";

    const p = await open("chat");
    await p.evaluate(() => {
      // deno-lint-ignore no-explicit-any
      const w = globalThis as any;
      w.sent = [];
      document.addEventListener("chat:send", (e) => w.sent.push((e as CustomEvent).detail.text));
    });
    const sem = await p.$eval(LIST, (list) => ({
      role: list.getAttribute("role"),
      live: list.getAttribute("aria-live"),
      name: list.getAttribute("aria-label"),
      tab: (list as HTMLElement).tabIndex,
      times: [...list.querySelectorAll("time")].every((t) => /^\d{4}-\d\d-\d\d/.test(t.dateTime)),
      days: list.querySelectorAll(".chat__day time").length,
      note: list.querySelector(".chat__note")?.textContent,
      // Ana's second message in a row: no name, the avatar's place kept, a tighter gap.
      grouped: [...list.querySelectorAll(".chat__message--continued")].map((m) => ({
        author: m.querySelector(".chat__author") === null,
        slot: m.querySelector(".chat__avatar")?.children.length ?? -1,
        gap: Math.round(
          m.getBoundingClientRect().top - m.previousElementSibling!.getBoundingClientRect().bottom,
        ),
      })),
      firstGap: Math.round(
        list.querySelector(".chat__note + .chat__day + .chat__message")!.getBoundingClientRect().top -
          list.querySelector(".chat__note + .chat__day")!.getBoundingClientRect().bottom,
      ),
      you: [...list.querySelectorAll('[data-chat-message="out"]')].every((m) =>
        m.classList.contains("chat__message--continued") || m.querySelector(".sr-only")?.textContent === "You"
      ),
      picture: list.querySelector<HTMLImageElement>(".chat__attachments img")?.alt,
    }));
    check(
      sem.role === "log" && sem.live === "polite" && Boolean(sem.name) && sem.tab === 0 && sem.times &&
        sem.days === 2 &&
        Boolean(sem.note) && sem.grouped.length === 2 &&
        sem.grouped.every((g) => g.author && g.gap <= 6) && sem.grouped.some((g) => g.slot === 0) && sem.you &&
        Boolean(sem.picture),
      `chat: the list's semantics and grouping — ${JSON.stringify(sem)}`,
    );
    let s = await log(p);
    const start = s.count;
    check(
      s.scrolls && s.fromBottom <= 1 && s.top > 0 && !s.jump,
      `chat: the list does not start at its newest message (${JSON.stringify(s)})`,
    );

    // Enter sends: the echo carries the text, the field empties and keeps focus.
    await p.focus(INPUT);
    await p.keyboard.type("Hello there");
    await p.keyboard.press("Enter");
    await pause(120);
    s = await log(p);
    let sent = await p.evaluate(() => (globalThis as unknown as { sent: string[] }).sent);
    check(
      s.count === start + 1 && s.last === "Hello there" && s.lastIs === "out" && s.value === "" &&
        s.focus === "cat-chat-support-composer-input" && s.fromBottom <= 1 && sent.join("|") === "Hello there",
      `chat: Enter does not send (${JSON.stringify({ s, sent })})`,
    );
    // Shift+Enter breaks a line.
    await p.keyboard.type("Line one");
    await p.keyboard.down("Shift");
    await p.keyboard.press("Enter");
    await p.keyboard.up("Shift");
    await p.keyboard.type("Line two");
    s = await log(p);
    check(
      s.count === start + 1 && s.value === "Line one\nLine two",
      `chat: Shift+Enter does not break a line (${JSON.stringify(s)})`,
    );
    // An Enter that confirms an IME composition is the IME's.
    const ime = await p.$eval(INPUT, (el) => {
      const composing = new KeyboardEvent("keydown", {
        key: "Enter",
        bubbles: true,
        cancelable: true,
        isComposing: true,
      });
      el.dispatchEvent(composing);
      const safari = new KeyboardEvent("keydown", { key: "Enter", keyCode: 229, bubbles: true, cancelable: true });
      el.dispatchEvent(safari);
      return [composing.defaultPrevented, safari.defaultPrevented, safari.keyCode];
    });
    s = await log(p);
    check(
      ime[0] === false && ime[1] === false && ime[2] === 229 && s.count === start + 1 &&
        s.value === "Line one\nLine two",
      `chat: Enter during an IME composition sends (${JSON.stringify({ ime, count: s.count })})`,
    );
    // …and the same synthetic key without a composition does send, both lines kept.
    const plain = await p.$eval(INPUT, (el) => {
      const key = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
      el.dispatchEvent(key);
      return key.defaultPrevented;
    });
    await pause(120);
    s = await log(p);
    const tall = await p.$eval(LIST, (list) => {
      const texts = [...list.querySelectorAll("[data-chat-text]")];
      const two = texts[texts.length - 1].getBoundingClientRect().height;
      const one = texts[texts.length - 2].getBoundingClientRect().height;
      return two > one * 1.6;
    });
    check(
      plain && s.count === start + 2 && s.last === "Line one\nLine two" && tall,
      `chat: a two-line message is not sent with its line break (${JSON.stringify({ plain, s, tall })})`,
    );
    // Nothing but spaces is not a message; markup is text.
    await p.keyboard.type("   ");
    await p.keyboard.press("Enter");
    await pause(80);
    s = await log(p);
    check(s.count === start + 2, `chat: an empty message was sent (${JSON.stringify(s)})`);
    await p.$eval(INPUT, (el) => {
      (el as HTMLTextAreaElement).value = "";
    });
    await p.keyboard.type("<img src=x onerror=alert(1)>");
    await p.keyboard.press("Enter");
    await pause(120);
    s = await log(p);
    const injected = await p.$eval(LIST, (list) => list.querySelectorAll("img[src='x']").length);
    check(
      s.count === start + 3 && s.last === "<img src=x onerror=alert(1)>" && injected === 0,
      `chat: typed markup is not echoed as text (${JSON.stringify({ s, injected })})`,
    );
    sent = await p.evaluate(() => (globalThis as unknown as { sent: string[] }).sent);
    check(sent.length === 3, `chat: chat:send fired ${sent.length} times for 3 sends`);

    // At the bottom, a message that arrives keeps the list pinned to it.
    await p.click("#cat-chat-receive");
    await pause(150);
    s = await log(p);
    check(
      s.count === start + 4 && s.lastIs === "in" && s.fromBottom <= 1 && !s.jump,
      `chat: the list does not stay pinned to a new message (${JSON.stringify(s)})`,
    );
    // Scrolled up, it is left alone and "New messages" appears.
    await p.$eval(LIST, (list) => {
      list.scrollTop = 0;
    });
    await pause(120);
    await p.click("#cat-chat-receive");
    await pause(350);
    s = await log(p);
    check(
      s.count === start + 5 && s.top === 0 && s.jump,
      `chat: a reader scrolled up is moved, or not told about new messages (${JSON.stringify(s)})`,
    );
    // The button jumps down, goes, and hands focus to the list. (Focused and
    // clicked in the page: a pointer click on a button that never appeared
    // would throw instead of failing the checks below.)
    await p.$eval("#cat-chat-support-log-jump", (el) => {
      (el as HTMLElement).focus();
      (el as HTMLElement).click();
    });
    await pause(400);
    s = await log(p);
    check(
      s.fromBottom <= 1 && !s.jump && s.focus === "cat-chat-support-log",
      `chat: "New messages" does not jump down and hand focus to the list (${JSON.stringify(s)})`,
    );
    // Scrolling down by hand hides it too.
    await p.$eval(LIST, (list) => {
      list.scrollTop = 0;
    });
    await pause(120);
    await p.click("#cat-chat-receive");
    await pause(350);
    await p.$eval(LIST, (list) => {
      list.scrollTop = list.scrollHeight;
    });
    await pause(400);
    s = await log(p);
    check(
      !s.jump && s.fromBottom <= 1,
      `chat: "New messages" stays after the reader scrolls down (${JSON.stringify(s)})`,
    );
    // Older messages put in above, and a typing indicator, are not new messages.
    await p.$eval(LIST, (list) => {
      list.scrollTop = 0;
    });
    await pause(120);
    await p.$eval(LIST, (list) => {
      list.prepend(list.querySelector("[data-chat-message]")!.cloneNode(true));
      const typing = document.querySelector("#cat-chat-typing")!.cloneNode(true) as HTMLElement;
      typing.removeAttribute("id");
      list.append(typing);
    });
    await pause(350);
    s = await log(p);
    check(!s.jump, `chat: history put in above, or a typing indicator, raised "New messages" (${JSON.stringify(s)})`);
    // The reader's own message always takes them to it — and goes in above the typing indicator.
    await p.focus(INPUT);
    await p.keyboard.type("Mine");
    await p.keyboard.press("Enter");
    await pause(200);
    s = await log(p);
    const order = await p.$eval(LIST, (list) => list.lastElementChild!.matches("[data-chat-typing]"));
    check(
      s.last === "Mine" && s.fromBottom <= 1 && !s.jump && order,
      `chat: the reader's own message does not bring them to the bottom (${JSON.stringify({ s, order })})`,
    );
    // The field grows with its text, up to its cap.
    const grow = await p.$eval(INPUT, (el) => {
      const input = el as HTMLTextAreaElement;
      const one = input.offsetHeight;
      input.value = "a\nb\nc\nd";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      const four = input.offsetHeight;
      input.value = Array.from({ length: 40 }, () => "line").join("\n");
      input.dispatchEvent(new Event("input", { bubbles: true }));
      const capped = input.offsetHeight;
      const send = document.querySelector<HTMLElement>("#cat-chat-support-composer [data-chat-send]")!;
      input.value = "";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      return { one, four, capped, max: parseFloat(getComputedStyle(input).maxHeight), button: send.offsetHeight };
    });
    check(
      grow.one === grow.button && grow.four > grow.one * 2 && grow.capped <= grow.max + 1 && grow.capped > grow.four,
      `chat: the field does not grow with its text (${JSON.stringify(grow)})`,
    );
    // Statuses: an icon and a word each; only the failed one offers a retry.
    const statuses = await p.$$eval(
      "#cat-chat-statuses .chat__status",
      (els) => els.map((el) => `${el.querySelector("svg") ? "icon" : "none"}:${el.textContent?.trim()}`),
    );
    const retries = await p.$$eval(
      "#cat-chat-statuses .chat__retry",
      (els) => els.map((el) => el.closest(".chat__message--failed") !== null && el.querySelector("a") !== null),
    );
    check(
      statuses.join("|") === "icon:Sending…|icon:Sent|icon:Delivered|icon:Read|icon:Not sent" &&
        retries.length === 1 && retries[0],
      `chat: delivery statuses — ${JSON.stringify({ statuses, retries })}`,
    );
    // Typing: moving dots, the words for a screen reader only.
    const typing = await p.$eval("#cat-chat-typing", (el) => ({
      dots: getComputedStyle(el.querySelector(".chat__typing-dots span")!).animationName,
      label: el.querySelector(".chat__typing-label")!.textContent,
      labelWidth: el.querySelector(".chat__typing-label")!.getBoundingClientRect().width,
    }));
    check(
      typing.dots === "chat-typing" && typing.label === "Typing…" && typing.labelWidth <= 1,
      `chat: the typing indicator — ${JSON.stringify(typing)}`,
    );
    // Sides: incoming from the start edge, outgoing from the end; mirrored under dir="rtl".
    const sides = await p.evaluate(() => {
      const edge = (root: string, kind: string) => {
        const list = document.querySelector(root)!.getBoundingClientRect();
        const bubble = document.querySelector(`${root} [data-chat-message="${kind}"] .chat__bubble`)!
          .getBoundingClientRect();
        return [Math.round(bubble.left - list.left), Math.round(list.right - bubble.right)];
      };
      return {
        ltrIn: edge("#cat-chat-wrap", "in"),
        ltrOut: edge("#cat-chat-wrap", "out"),
        rtlIn: edge("#cat-chat-rtl", "in"),
        rtlOut: edge("#cat-chat-rtl", "out"),
      };
    });
    check(
      sides.ltrIn[0] < sides.ltrIn[1] && sides.ltrOut[1] < sides.ltrOut[0] && sides.rtlIn[1] < sides.rtlIn[0] &&
        sides.rtlOut[0] < sides.rtlOut[1] && sides.ltrOut[1] === sides.rtlOut[0],
      `chat: bubbles are on the wrong side, or dir="rtl" does not mirror them (${JSON.stringify(sides)})`,
    );
    await p.close();

    {
      // A send through rAPId, with a stand-in for the runtime registered
      // before the bundle, as the core template orders them: it takes the
      // submit, reads the form and marks the target busy.
      const r = await open("chat", {
        before: (pg) =>
          pg.evaluateOnNewDocument(() => {
            // deno-lint-ignore no-explicit-any
            const w = globalThis as any;
            w.rapid = { swap: () => Promise.resolve(false) };
            w.posted = [];
            document.addEventListener("submit", (event) => {
              const form = event.target as HTMLFormElement;
              if (event.defaultPrevented || !form.dataset?.action) return;
              event.preventDefault();
              w.posted.push(String(new FormData(form).get("message")));
              document.querySelector(form.dataset.target ?? "")?.setAttribute("aria-busy", "true");
            });
          }),
      });
      const posted = () => r.evaluate(() => (globalThis as unknown as { posted: string[] }).posted.join("|"));
      const wired = await r.$eval("#cat-chat-form-composer", (form) => ({
        action: form.getAttribute("data-action"),
        target: form.getAttribute("data-target"),
        swap: form.getAttribute("data-swap"),
        method: form.getAttribute("method"),
      }));
      check(
        wired.action === "?chat" && wired.target === "#cat-chat-form-log" && wired.swap === "append" &&
          wired.method === "post",
        `chat: the composer is not wired for rAPId (${JSON.stringify(wired)})`,
      );
      const FORM_INPUT = "#cat-chat-form-composer-input";
      await r.focus(FORM_INPUT);
      await r.keyboard.type("First");
      await r.keyboard.press("Enter");
      await pause(100);
      let f = await log(r, "cat-chat-form");
      check(
        (await posted()) === "First" && f.value === "" && f.focus === "cat-chat-form-composer-input",
        `chat: a send through the runtime does not post the text and empty the field (${await posted()}, ${
          JSON.stringify(f)
        })`,
      );
      // A second send while the first is in flight waits: the runtime would drop it.
      await r.keyboard.type("Second");
      await r.keyboard.press("Enter");
      await pause(100);
      f = await log(r, "cat-chat-form");
      check(
        (await posted()) === "First" && f.value === "Second",
        `chat: a send while one is in flight is not held (${await posted()}, ${JSON.stringify(f)})`,
      );
      // The reply lands: the held one goes.
      await r.$eval("#cat-chat-form-log", (list) => {
        list.removeAttribute("aria-busy");
        list.append(list.querySelector('[data-chat-message="out"]')!.cloneNode(true));
        list.dispatchEvent(
          new CustomEvent("rapid:swapped", { bubbles: true, detail: { status: 200, method: "POST", swap: "append" } }),
        );
      });
      await pause(150);
      f = await log(r, "cat-chat-form");
      check(
        (await posted()) === "First|Second" && f.value === "",
        `chat: the held send does not go when the first lands (${await posted()}, ${JSON.stringify(f)})`,
      );
      // It fails: the text is back, with the error line; typing clears the line.
      await r.$eval("#cat-chat-form-log", (list) => {
        list.removeAttribute("aria-busy");
        list.dispatchEvent(new CustomEvent("rapid:error", { bubbles: true, detail: { status: 500, body: "" } }));
      });
      await pause(100);
      f = await log(r, "cat-chat-form");
      check(
        f.value === "Second" && f.error && f.focus === "cat-chat-form-composer-input",
        `chat: a failed send does not give the text back with an error (${JSON.stringify(f)})`,
      );
      await r.keyboard.type("!");
      f = await log(r, "cat-chat-form");
      check(
        f.value === "Second!" && !f.error,
        `chat: the error line stays while the reader types (${JSON.stringify(f)})`,
      );
      // No veil over the conversation while a send is in flight.
      const veil = await r.$eval("#cat-chat-form-log", (list) => {
        (list as HTMLElement).dataset.busy = "";
        const out = {
          after: getComputedStyle(list, "::after").content,
          before: getComputedStyle(list, "::before").content,
          pointer: getComputedStyle(list).pointerEvents,
        };
        delete (list as HTMLElement).dataset.busy;
        return out;
      });
      check(
        veil.after === "none" && veil.before === "none" && veil.pointer === "auto",
        `chat: a busy list wears the swap veil (${JSON.stringify(veil)})`,
      );
      // The frame fills its parent, and the list takes what the composer leaves.
      const fill = await r.$eval("#cat-chat-form", (el) => ({
        frame: Math.round(el.getBoundingClientRect().height),
        parent: Math.round(el.parentElement!.getBoundingClientRect().height),
        composer:
          el.querySelector(".chat__composer")!.getBoundingClientRect().bottom <= el.getBoundingClientRect().bottom,
      }));
      check(
        fill.frame === fill.parent && fill.composer,
        `chat: a fill frame is not its parent's height (${JSON.stringify(fill)})`,
      );
      await r.close();
    }

    {
      // Without `field-sizing: content` the script sizes the field, through a custom property.
      const o = await open("chat", {
        before: (pg) =>
          pg.evaluateOnNewDocument(() => {
            const real = CSS.supports.bind(CSS);
            CSS.supports = ((...args: [string, string?]) =>
              args[0] === "field-sizing" ? false : real(...(args as [string, string]))) as typeof CSS.supports;
          }),
      });
      const sized = await o.$eval(INPUT, (el) => {
        const input = el as HTMLTextAreaElement;
        input.value = "a\nb\nc";
        input.dispatchEvent(new Event("input", { bubbles: true }));
        return {
          height: input.style.getPropertyValue("--chat-input-height"),
          inline: input.getAttribute("style") ?? "",
          fits: input.scrollHeight <= input.clientHeight + 1,
        };
      });
      check(
        /^\d+(\.\d+)?px$/.test(sized.height) && parseFloat(sized.height) > 60 && sized.fits &&
          /^\s*--chat-input-height:[^;]+;?\s*$/.test(sized.inline),
        `chat: the field-sizing fallback does not size the field (${JSON.stringify(sized)})`,
      );
      await o.close();
    }

    {
      // Without script: a form that posts, a list that scrolls, no script-only parts.
      const n = await open("chat", { js: false });
      const plain = await n.evaluate(() => {
        const form = document.querySelector("#cat-chat-form-composer") as HTMLFormElement;
        const field = form.querySelector("textarea")!;
        const shown = (sel: string) => (document.querySelector(sel)?.getClientRects().length ?? 0) > 0;
        return {
          method: form.method,
          field: `${field.name}:${field.required}`,
          send: form.querySelector<HTMLButtonElement>("button[data-chat-send]")!.type,
          keysHint: shown("#cat-chat-support-composer .chat__hint"),
          ownHint: shown("#cat-chat-form-composer .chat__hint"),
          jump: shown("#cat-chat-support-log-jump"),
          error: shown("#cat-chat-support-composer-error"),
          shownError: shown("#cat-chat-closed-error"),
          scrolls: getComputedStyle(document.querySelector("#cat-chat-support-log")!).overflowY,
          echo: document.querySelector("#cat-chat-support-composer template[data-chat-echo]") !== null,
          disabled: document.querySelector<HTMLTextAreaElement>("#cat-chat-closed-input")!.disabled &&
            document.querySelector<HTMLTextAreaElement>("#cat-chat-closed-input")!.value === "Is anyone there?",
        };
      });
      check(
        plain.method === "post" && plain.field === "message:true" && plain.send === "submit" && !plain.keysHint &&
          plain.ownHint && !plain.jump && !plain.error && plain.shownError && plain.scrolls === "auto" && plain.echo &&
          plain.disabled,
        `chat (no script): ${JSON.stringify(plain)}`,
      );
      await n.close();
    }

    {
      // Reduced motion: the dots give way to the words.
      const m = await open("chat", { reduced: true });
      const calm = await m.$eval("#cat-chat-typing", (el) => ({
        dots: el.querySelector(".chat__typing-dots")!.getClientRects().length,
        label: el.querySelector(".chat__typing-label")!.getBoundingClientRect().width,
      }));
      check(
        calm.dots === 0 && calm.label > 30,
        `chat (reduced motion): the typing indicator — ${JSON.stringify(calm)}`,
      );
      await m.close();
    }

    for (const js of [true, false]) {
      // A phone: long words and URLs wrap inside their bubbles.
      const ph = await open("chat", { width: 375, js });
      const wrap = await ph.evaluate(() => {
        const list = document.querySelector("#cat-chat-wrap")!;
        const box = list.getBoundingClientRect();
        const bubbles = [...list.querySelectorAll(".chat__bubble")];
        return {
          bubbles: bubbles.length,
          inside: bubbles.every((b) => {
            const r = b.getBoundingClientRect();
            return r.left >= box.left - 1 && r.right <= box.right + 1 && b.scrollWidth <= b.clientWidth + 1;
          }),
          list: list.scrollWidth - list.clientWidth,
          over: document.documentElement.scrollWidth - innerWidth,
          send: Math.round(
            document.querySelector("#cat-chat-support-composer [data-chat-send]")!.getBoundingClientRect().width,
          ),
          sendName: document.querySelector("#cat-chat-support-composer [data-chat-send]")!.textContent?.trim(),
        };
      });
      check(
        wrap.bubbles === 3 && wrap.inside && wrap.list <= 0 && wrap.over <= 0 && wrap.send >= 24 && wrap.send <= 44 &&
          wrap.sendName === "Send",
        `chat (375${js ? "" : ", no script"}): long words do not wrap inside the bubbles (${JSON.stringify(wrap)})`,
      );
      await ph.close();
    }
  }
}

/**
 * Month, year and week pickers (2026-12-02): `MonthPicker` / `YearPicker`
 * (components/monthpicker) and `DatePicker({ week: true })`. Pointer and
 * keyboard picks, the grid keys with their wrap into the next page,
 * min/max, a range of months, `required` in a validated and in a plain
 * form, names in the page's language, right-to-left, 375px, forced
 * colours, a pass without JavaScript, and the ISO week-numbering year at
 * New Year (2026-12-28…2027-01-03 is 2026-W53, 2024-12-30 is 2025-W01).
 * Throughout: focus stays inside the picker.
 */
async function pickerAsks(group: string): Promise<void> {
  if (group !== "forms") return;
  type Options = { width?: number; js?: boolean; before?: () => void };
  const open = async (name: string, o: Options = {}) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width: o.width ?? 1280, height: 900 });
    if (o.js === false) await p.setJavaScriptEnabled(false);
    else p.on("pageerror", (e) => fail(`${fileOf(name)} (pickers): pageerror: ${e}`));
    if (o.before) await p.evaluateOnNewDocument(o.before);
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };
  // A real pointer press, on an element brought into view at once (the
  // page's smooth scroll would otherwise still be moving it). A press
  // that cannot land (the element is gone, or under a panel an earlier
  // step should have closed) is an issue to report, not a crash.
  const tap = async (p: Page, selector: string) => {
    try {
      await p.$eval(selector, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      await p.click(selector);
    } catch (error) {
      fail(`forms: pickers — could not press ${selector} (${String(error).split("\n")[0]})`);
    }
  };
  const keys = async (p: Page, ...names: string[]) => {
    for (const name of names) await p.keyboard.press(name as Parameters<Page["keyboard"]["press"]>[0]);
  };
  const say = (value: unknown) => JSON.stringify(value);

  /* ------------------------------------------- MonthPicker, YearPicker */
  const read = (p: Page, id: string) =>
    p.$eval(`#${id}`, (el) => {
      const trigger = el.querySelector<HTMLButtonElement>("[data-monthpicker-trigger]")!;
      const panel = el.querySelector<HTMLElement>("[data-monthpicker-panel]")!;
      const input = el.querySelector<HTMLInputElement>("[data-monthpicker-value]")!;
      const cells = [...el.querySelectorAll<HTMLButtonElement>("[role=gridcell]")];
      const active = document.activeElement as HTMLElement | null;
      const values = (list: HTMLButtonElement[]) => list.map((c) => c.getAttribute("data-value"));
      return {
        label: el.querySelector("[data-monthpicker-label]")!.textContent,
        value: input.value,
        end: el.querySelector<HTMLInputElement>("[data-monthpicker-end]")?.value ?? null,
        type: input.type,
        shown: getComputedStyle(input).display,
        open: !panel.hidden,
        expanded: trigger.getAttribute("aria-expanded"),
        heading: el.querySelector("[data-monthpicker-heading]")!.textContent,
        focus: !active || active === document.body
          ? "body"
          : active === trigger
          ? "trigger"
          : active.getAttribute("data-value") ?? active.getAttribute("data-monthpicker-nav") ?? active.tagName,
        inside: el.contains(active),
        selected: values(cells.filter((c) => c.getAttribute("aria-selected") === "true")),
        current: values(cells.filter((c) => c.hasAttribute("aria-current"))),
        disabled: values(cells.filter((c) => c.disabled)),
        stops: cells.filter((c) => c.tabIndex === 0).length,
        texts: cells.map((c) => c.textContent),
        names: cells.map((c) => c.getAttribute("aria-label")),
        navOff: [...el.querySelectorAll("[data-monthpicker-nav][aria-disabled=true]")].map((n) =>
          n.getAttribute("data-monthpicker-nav")
        ),
      };
    });
  /** How a picker in a FormField reports: the trigger's state and the field's error text. */
  const report = (p: Page, id: string) =>
    p.$eval(`#${id}`, (el) => {
      const trigger = el.querySelector<HTMLElement>("[aria-controls]")!;
      const input = el.querySelector<HTMLInputElement>("input")!;
      return {
        invalid: trigger.getAttribute("aria-invalid"),
        border: getComputedStyle(trigger).borderTopColor,
        error: el.closest(".form-field")!.querySelector(".form-field__error")?.textContent ?? null,
        describedBy: trigger.getAttribute("aria-describedby"),
        focused: document.activeElement === trigger,
        type: input.type,
        shown: getComputedStyle(input).display,
        message: input.validationMessage,
        value: input.value,
      };
    });

  const mp = await open("monthpicker", {
    before: () => {
      const w = window as unknown as { picks: string[] };
      w.picks = [];
      document.addEventListener("monthpicker:change", (e) => {
        const d = (e as CustomEvent).detail;
        w.picks.push(`picker ${(e.target as HTMLElement).id} ${d.value}${d.end ? `..${d.end}` : ""}`);
      });
      document.addEventListener("change", (e) => {
        const t = e.target as HTMLInputElement;
        if (t.matches?.("[data-monthpicker-value]")) w.picks.push(`field ${t.name} ${t.value}`);
      });
    },
  });
  const picks = () => mp.evaluate(() => (window as unknown as { picks: string[] }).picks.splice(0));

  // Enhanced: the native field is a hidden input, the trigger words the value.
  let m = await read(mp, "cat-mp-1");
  check(
    m.type === "hidden" && m.label === "September 2026" && !m.open && m.expanded === "false" && m.stops === 1,
    `forms: MonthPicker at rest (${say({ type: m.type, label: m.label, open: m.open, stops: m.stops })})`,
  );

  // The trigger opens the pick's year with focus on the pick; a pointer
  // pick writes the field, relabels, fires both events, closes, and
  // leaves focus on the trigger.
  await tap(mp, "#cat-mp-1 [data-monthpicker-trigger]");
  await pause();
  m = await read(mp, "cat-mp-1");
  check(
    m.open && m.expanded === "true" && m.heading === "2026" && m.focus === "2026-09" &&
      m.selected.join() === "2026-09" && m.current.join() === "2026-09" && m.texts[0] === "Jan" &&
      m.names[8] === "September 2026",
    `forms: MonthPicker opens on the pick with focus in the grid (${say(m)})`,
  );
  // While focus is in the picker a press must not take it out (Safari
  // gives a pressed button no focus): the press's default is cancelled.
  const guarded = await mp.evaluate(() => {
    const press = (el: Element) => !el.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }));
    const inside = press(document.querySelector('#cat-mp-1 [data-value="2026-05"]')!);
    const outside = press(document.querySelector("#cat-mp-bounds [data-monthpicker-trigger]")!);
    return { inside, outside };
  });
  check(
    guarded.inside && !guarded.outside,
    `forms: a press on a cell while focus is in the picker must keep focus there (${say(guarded)})`,
  );
  await tap(mp, '#cat-mp-1 [data-value="2026-03"]');
  await pause();
  m = await read(mp, "cat-mp-1");
  let fired = await picks();
  check(
    m.value === "2026-03" && m.label === "March 2026" && !m.open && m.focus === "trigger" &&
      fired.join("|") === "field m1 2026-03|picker cat-mp-1 2026-03",
    `forms: a MonthPicker pointer pick (${
      say({ value: m.value, label: m.label, open: m.open, focus: m.focus, fired })
    })`,
  );

  // Keyboard: Enter opens; the arrows move a cell and carry on into the
  // next and the previous year; PageDown/PageUp turn the year; Home/End
  // are the row's ends and Ctrl+Home the year's start; Space picks.
  const walk: [string[], string, string][] = [
    [["Enter"], "2026-03", "2026"],
    [["ArrowRight"], "2026-04", "2026"],
    [["ArrowDown"], "2026-07", "2026"],
    [["ArrowDown", "ArrowDown"], "2027-01", "2027"],
    [["ArrowLeft"], "2026-12", "2026"],
    [["ArrowUp"], "2026-09", "2026"],
    [["PageDown"], "2027-09", "2027"],
    [["Home"], "2027-07", "2027"],
    [["End"], "2027-09", "2027"],
    [["Control+Home"], "2027-01", "2027"],
    [["Control+End"], "2027-12", "2027"],
    [["PageUp", "PageUp"], "2025-12", "2025"],
    [["ArrowRight"], "2026-01", "2026"],
  ];
  for (const [press, at, heading] of walk) {
    for (const key of press) {
      if (key.startsWith("Control+")) {
        await mp.keyboard.down("Control");
        await keys(mp, key.slice(8));
        await mp.keyboard.up("Control");
      } else await keys(mp, key);
    }
    m = await read(mp, "cat-mp-1");
    check(
      m.focus === at && m.heading === heading && m.inside && m.stops === 1,
      `forms: MonthPicker ${press.join("+")} → ${at} (${say({ focus: m.focus, heading: m.heading, stops: m.stops })})`,
    );
  }
  await keys(mp, "Space");
  await pause();
  m = await read(mp, "cat-mp-1");
  fired = await picks();
  check(
    m.value === "2026-01" && m.label === "January 2026" && !m.open && m.focus === "trigger" && fired.length === 2,
    `forms: a MonthPicker keyboard pick (${
      say({ value: m.value, label: m.label, open: m.open, focus: m.focus, fired })
    })`,
  );
  // ArrowDown on the trigger opens too; Escape closes, keeps the value
  // and returns focus to the trigger.
  await keys(mp, "ArrowDown");
  await pause();
  const reopened = await read(mp, "cat-mp-1");
  await keys(mp, "ArrowRight", "Escape");
  await pause();
  m = await read(mp, "cat-mp-1");
  check(
    reopened.open && reopened.focus === "2026-01" && !m.open && m.focus === "trigger" && m.value === "2026-01",
    `forms: MonthPicker ArrowDown opens, Escape closes with focus on the trigger (${
      say({ reopened: reopened.focus, open: m.open, focus: m.focus, value: m.value })
    })`,
  );
  // Focus moving to another control closes a floating panel.
  await keys(mp, "Enter");
  await pause();
  await mp.focus("#cat-mp-bounds [data-monthpicker-trigger]");
  await pause();
  check(!(await read(mp, "cat-mp-1")).open, "forms: MonthPicker must close when focus moves to another control");

  // min/max (March 2026 to June 2027, nothing picked): focus opens on the
  // current month, cells outside are disabled, the keys stop at the
  // bounds, and a page with nothing to pick cannot be turned to — its
  // button stays focusable.
  await keys(mp, "Enter");
  await pause();
  m = await read(mp, "cat-mp-bounds");
  check(
    m.open && m.focus === "2026-09" && m.disabled.join() === "2026-01,2026-02" && m.navOff.join() === "prev",
    `forms: MonthPicker min/max on opening (${say({ focus: m.focus, disabled: m.disabled, navOff: m.navOff })})`,
  );
  await keys(mp, "ArrowUp", "ArrowUp", "ArrowUp", "PageUp", "ArrowLeft");
  m = await read(mp, "cat-mp-bounds");
  check(m.focus === "2026-03" && m.heading === "2026", `forms: MonthPicker keys stop at min (${m.focus})`);
  await keys(mp, "PageDown", "PageDown", "End");
  m = await read(mp, "cat-mp-bounds");
  check(
    m.focus === "2027-06" && m.heading === "2027" && m.navOff.join() === "next" &&
      m.disabled.join() === "2027-07,2027-08,2027-09,2027-10,2027-11,2027-12",
    `forms: MonthPicker keys stop at max (${say({ focus: m.focus, navOff: m.navOff, disabled: m.disabled })})`,
  );
  await tap(mp, '#cat-mp-bounds [data-monthpicker-nav="next"]');
  await tap(mp, '#cat-mp-bounds [data-monthpicker-nav="prev"]');
  m = await read(mp, "cat-mp-bounds");
  check(
    m.heading === "2026" && m.focus === "prev" && m.inside && m.navOff.join() === "prev" && m.open,
    `forms: MonthPicker year buttons — the off one does nothing, focus stays on the pressed one (${
      say({ heading: m.heading, focus: m.focus, navOff: m.navOff })
    })`,
  );
  await mp.$eval('#cat-mp-bounds [data-value="2026-02"]', (el) => (el as HTMLElement).click());
  m = await read(mp, "cat-mp-bounds");
  check(m.value === "" && m.label === "Pick a month", `forms: a month before min must not be picked (${m.value})`);
  await keys(mp, "Escape");
  await pause();

  // A range, inline: the first pick is the start, the next one on or
  // after it the end; the months between are marked; an inline panel
  // stays open and focus stays on the picked cell.
  const between = () =>
    mp.$$eval("#cat-mp-range .monthpicker__cell--in-range", (els) => ({
      values: els.map((e) => e.getAttribute("data-value")),
      painted: els.every((e) =>
        getComputedStyle(e).backgroundColor !==
          getComputedStyle(document.querySelector('#cat-mp-range [data-value="2026-12"]')!).backgroundColor
      ),
    }));
  m = await read(mp, "cat-mp-range");
  let mid = await between();
  check(
    m.label === "Mar 2026 – Jun 2026" && m.value === "2026-03" && m.end === "2026-06" &&
      m.selected.join() === "2026-03,2026-06" && mid.values.join() === "2026-04,2026-05" && mid.painted,
    `forms: MonthPicker range as rendered (${say({ label: m.label, selected: m.selected, mid })})`,
  );
  await tap(mp, '#cat-mp-range [data-value="2026-08"]');
  m = await read(mp, "cat-mp-range");
  check(
    m.value === "2026-08" && m.end === "" && m.label === "Aug 2026 – End month" && m.open && m.focus === "2026-08",
    `forms: a range's first pick (${say({ value: m.value, end: m.end, label: m.label, focus: m.focus })})`,
  );
  await tap(mp, '#cat-mp-range [data-value="2026-02"]');
  m = await read(mp, "cat-mp-range");
  check(m.value === "2026-02" && m.end === "", `forms: a pick before the start restarts the range (${m.value})`);
  await tap(mp, '#cat-mp-range [data-value="2026-05"]');
  m = await read(mp, "cat-mp-range");
  mid = await between();
  fired = await picks();
  check(
    m.value === "2026-02" && m.end === "2026-05" && m.label === "Feb 2026 – May 2026" && m.open &&
      m.focus === "2026-05" && mid.values.join() === "2026-03,2026-04" &&
      fired[fired.length - 1] === "picker cat-mp-range 2026-02..2026-05",
    `forms: a range's second pick (${say({ value: m.value, end: m.end, label: m.label, focus: m.focus, mid, fired })})`,
  );
  // An inline picker is page content: a click elsewhere leaves it open.
  await mp.click("h1");
  await pause();
  check((await read(mp, "cat-mp-range")).open, "forms: an inline MonthPicker must stay open on an outside click");

  // Required, in a validated form: Save with nothing picked keeps the
  // page and reports on each trigger; a pick clears its own message.
  let r = await report(mp, "cat-mp-req");
  check(
    r.type === "month" && r.shown === "none" && r.invalid === null,
    `forms: a required MonthPicker's field must stay a (hidden) month input (${say(r)})`,
  );
  const restingBorder = r.border;
  const urlBefore = mp.url();
  await tap(mp, "#cat-mp-form button[type=submit]");
  await pause();
  r = await report(mp, "cat-mp-req");
  const y = await report(mp, "cat-yp-req");
  check(
    mp.url() === urlBefore && r.invalid === "true" && r.error === "Pick a billing month." && r.focused &&
      r.border !== restingBorder && (r.describedBy ?? "").includes("cat-mp-req-value-error") &&
      y.invalid === "true" && y.error === "Pick a tax year." && y.type === "number",
    `forms: required Month/YearPicker let an empty form through (${say({ r, y })})`,
  );
  await keys(mp, "Enter");
  await pause();
  await keys(mp, "ArrowLeft", "Enter");
  await pause();
  r = await report(mp, "cat-mp-req");
  check(
    r.invalid === null && r.error === null && r.value === "2026-08" && r.focused &&
      r.describedBy === "cat-mp-req-help",
    `forms: picking a month leaves the required error up (${say(r)})`,
  );
  await tap(mp, "#cat-yp-req [data-monthpicker-trigger]");
  await pause();
  let yp = await read(mp, "cat-yp-req");
  check(
    yp.open && yp.heading === "2016 – 2027" && yp.focus === "2026" && yp.disabled.join() === "2027",
    `forms: YearPicker with max 2026 (${say({ heading: yp.heading, focus: yp.focus, disabled: yp.disabled })})`,
  );
  await tap(mp, '#cat-yp-req [data-value="2024"]');
  await pause();
  const yAfter = await report(mp, "cat-yp-req");
  const formValid = await mp.$eval("#cat-mp-form", (f) => (f as HTMLFormElement).checkValidity());
  check(
    yAfter.invalid === null && yAfter.error === null && yAfter.value === "2024" && formValid,
    `forms: picking a year leaves the required error up (${say({ yAfter, formValid })})`,
  );

  // Required range in a plain form: the browser's own check is reported
  // on the picker, and a start without an end is not an answer.
  await tap(mp, "#cat-mp-plain button[type=submit]");
  await pause();
  r = await report(mp, "cat-mp-req-range");
  check(
    mp.url() === urlBefore && r.invalid === "true" && r.error === "Pick the months the report covers.",
    `forms: a required month range in a plain form is not reported on the picker (${say(r)})`,
  );
  await tap(mp, "#cat-mp-req-range [data-monthpicker-trigger]");
  await pause();
  await tap(mp, '#cat-mp-req-range [data-value="2026-04"]');
  await pause();
  r = await report(mp, "cat-mp-req-range");
  const stillOpen = (await read(mp, "cat-mp-req-range")).open;
  check(
    r.message === "Pick the last month too." && r.error === "Pick the last month too." && stillOpen,
    `forms: a required month range with no end counts as answered (${say({ r, stillOpen })})`,
  );
  await tap(mp, '#cat-mp-req-range [data-value="2026-06"]');
  await pause();
  r = await report(mp, "cat-mp-req-range");
  check(
    r.invalid === null && r.error === null && r.message === "" && r.focused,
    `forms: a complete required month range still shows its error (${say(r)})`,
  );

  // Server-side error, disabled, and the toolbar filter's name.
  const states = await mp.evaluate(() => {
    const q = (s: string) => document.querySelector<HTMLElement>(s)!;
    const bad = q("#cat-mp-invalid-trigger");
    const off = q("#cat-mp-disabled-trigger") as HTMLButtonElement;
    off.click();
    return {
      invalid: bad.getAttribute("aria-invalid"),
      describedBy: bad.getAttribute("aria-describedby"),
      differs: getComputedStyle(bad).borderTopColor !== getComputedStyle(q("#cat-mp-end-trigger")).borderTopColor,
      disabled: off.disabled && q("#cat-mp-disabled-panel").hidden,
      group: `${q("#cat-mp-end").getAttribute("role")}:${q("#cat-mp-end").getAttribute("aria-label")}`,
    };
  });
  check(
    states.invalid === "true" && states.describedBy === "cat-mp-invalid-error" && states.differs && states.disabled &&
      states.group === "group:Statement month",
    `forms: MonthPicker invalid / disabled / ariaLabel (${say(states)})`,
  );

  // Right to left: the grid runs from the right, and ← is "next".
  await mp.focus('#cat-mp-rtl [data-value="2026-02"]');
  const mirrored = await mp.evaluate(() => {
    const x = (v: string) => document.querySelector(`#cat-mp-rtl [data-value="${v}"]`)!.getBoundingClientRect().left;
    return x("2026-01") > x("2026-02") && x("2026-02") > x("2026-03");
  });
  await keys(mp, "ArrowLeft");
  const rtlNext = (await read(mp, "cat-mp-rtl")).focus;
  await keys(mp, "ArrowRight", "ArrowRight");
  const rtlPrev = (await read(mp, "cat-mp-rtl")).focus;
  check(
    mirrored && rtlNext === "2026-03" && rtlPrev === "2026-01",
    `forms: MonthPicker right-to-left (${say({ mirrored, rtlNext, rtlPrev })})`,
  );

  // YearPicker: twelve years to a page, the same keys, min/max.
  await tap(mp, "#cat-yp-1 [data-monthpicker-trigger]");
  await pause();
  yp = await read(mp, "cat-yp-1");
  check(
    yp.open && yp.heading === "2016 – 2027" && yp.focus === "2026" && yp.texts.join() ===
        "2016,2017,2018,2019,2020,2021,2022,2023,2024,2025,2026,2027" &&
      yp.current.join() === "2026" &&
      yp.type === "hidden",
    `forms: YearPicker opens on the pick's page (${say(yp)})`,
  );
  await keys(mp, "ArrowRight", "ArrowRight");
  const nextPage = await read(mp, "cat-yp-1");
  await keys(mp, "PageUp", "ArrowUp");
  const back = await read(mp, "cat-yp-1");
  await keys(mp, "Enter");
  await pause();
  yp = await read(mp, "cat-yp-1");
  check(
    nextPage.focus === "2028" && nextPage.heading === "2028 – 2039" && back.focus === "2013" &&
      back.heading === "2004 – 2015" && yp.value === "2013" && yp.label === "2013" && !yp.open &&
      yp.focus === "trigger",
    `forms: YearPicker keys and pick (${
      say({
        next: [nextPage.focus, nextPage.heading],
        back: [back.focus, back.heading],
        value: yp.value,
        focus: yp.focus,
      })
    })`,
  );
  yp = await read(mp, "cat-yp-inline");
  check(
    yp.disabled.join() === "2016,2017,2018,2019" && yp.navOff.join() === "prev" && yp.open,
    `forms: YearPicker min 2020 (${say({ disabled: yp.disabled, navOff: yp.navOff })})`,
  );
  await tap(mp, '#cat-yp-inline [data-monthpicker-nav="next"]');
  const turned = await read(mp, "cat-yp-inline");
  await tap(mp, '#cat-yp-inline [data-value="2029"]');
  yp = await read(mp, "cat-yp-inline");
  check(
    turned.heading === "2028 – 2039" && turned.focus === "next" && turned.navOff.join() === "next" &&
      turned.disabled.length === 9 && yp.value === "2029" && yp.open && yp.focus === "2029" &&
      yp.selected.join() === "2029",
    `forms: YearPicker page turn and inline pick (${
      say({ heading: turned.heading, focus: turned.focus, navOff: turned.navOff, value: yp.value, after: yp.focus })
    })`,
  );
  check(
    (await mp.$eval("#cat-yp-labels", (el) =>
      [
        el.querySelector("[data-monthpicker-label]")!.textContent,
        el.querySelector("[data-monthpicker-panel]")!.getAttribute("aria-label"),
        el.querySelector('[data-monthpicker-nav="prev"]')!.getAttribute("aria-label"),
      ].join("|"))) === "Any vintage|Vintages|Earlier",
    "forms: YearPicker labels are not all rendered",
  );

  // A swap elsewhere re-runs init: nothing a person did is undone.
  await mp.evaluate(() => document.body.dispatchEvent(new CustomEvent("rapid:swapped", { bubbles: true, detail: {} })));
  yp = await read(mp, "cat-yp-inline");
  m = await read(mp, "cat-mp-range");
  check(
    yp.heading === "2028 – 2039" && yp.value === "2029" && yp.focus === "2029" && m.value === "2026-02" &&
      m.label === "Feb 2026 – May 2026",
    `forms: a swap elsewhere must not reset a picker (${
      say({ heading: yp.heading, focus: yp.focus, range: m.label })
    })`,
  );

  // Names: the page's language through Intl; names set on the template
  // stay whatever the language.
  const frenchBefore = await read(mp, "cat-mp-fr");
  const expected = await mp.evaluate(() => {
    document.documentElement.lang = "fr";
    for (const id of ["cat-mp-1", "cat-mp-fr"]) {
      document.getElementById(id)!.dispatchEvent(new CustomEvent("monthpicker:refresh", { bubbles: true }));
    }
    const at = Date.UTC(2026, 0, 15);
    const format = (options: Intl.DateTimeFormatOptions) =>
      new Intl.DateTimeFormat("fr", { timeZone: "UTC", ...options }).format(at);
    return { text: format({ month: "short" }), long: format({ month: "long", year: "numeric" }) };
  });
  m = await read(mp, "cat-mp-1");
  const frenchAfter = await read(mp, "cat-mp-fr");
  check(
    expected.text !== "Jan" && m.texts[0] === expected.text && m.names[0] === expected.long &&
      m.label === expected.long,
    `forms: MonthPicker names must follow the page's language (${say({ expected, text: m.texts[0], label: m.label })})`,
  );
  check(
    frenchBefore.texts[0] === "janv." && frenchBefore.label === "août 2026" && frenchBefore.names[7] === "août 2026" &&
      frenchAfter.texts.join() === frenchBefore.texts.join() && frenchAfter.label === "août 2026",
    `forms: names set on the template must be kept (${say({ before: frenchBefore.texts, after: frenchAfter.texts })})`,
  );
  await mp.close();

  // Without Intl the names the server rendered are what a later page of
  // the grid, and the trigger, are written with.
  const plainNames = await open("monthpicker", {
    before: () => {
      (Intl as unknown as { DateTimeFormat: unknown }).DateTimeFormat = function () {
        throw new Error("no Intl here");
      };
    },
  });
  await tap(plainNames, "#cat-mp-1 [data-monthpicker-trigger]");
  await pause();
  await keys(plainNames, "PageDown", "ArrowLeft", "Enter");
  await pause();
  m = await read(plainNames, "cat-mp-1");
  check(
    m.value === "2027-08" && m.label === "August 2027" && m.texts[11] === "Dec" && m.names[11] === "December 2027",
    `forms: MonthPicker without Intl (${say({ value: m.value, label: m.label, last: m.names[11] })})`,
  );
  await plainNames.close();

  // Forced colours replace every background (the pick's fill would be the
  // page's own ground): the pick takes the system's highlight, a month
  // inside a range its border, and the current month an underline.
  const forced = await open("monthpicker");
  await forced.emulateMediaFeatures([{ name: "forced-colors", value: "active" }]);
  const contrast = await forced.evaluate(() => {
    const of = (v: string) => getComputedStyle(document.querySelector(`#cat-mp-range [data-value="${v}"]`)!);
    const probe = document.body.appendChild(document.createElement("span"));
    probe.style.color = "Highlight";
    const highlight = getComputedStyle(probe).color;
    probe.remove();
    return {
      active: matchMedia("(forced-colors: active)").matches,
      highlight,
      picked: of("2026-03").backgroundColor,
      plain: of("2026-12").backgroundColor,
      between: of("2026-04").borderTopColor,
      plainBorder: of("2026-12").borderTopColor,
      current: of("2026-09").textDecorationLine,
    };
  });
  check(
    contrast.active && contrast.picked === contrast.highlight && contrast.plain !== contrast.highlight &&
      contrast.between === contrast.highlight && contrast.plainBorder !== contrast.highlight &&
      contrast.current === "underline",
    `forms: MonthPicker's pick, range and current month must show in forced colours (${say(contrast)})`,
  );
  await forced.close();

  // 375px: a floating panel stays inside the viewport, at either edge.
  const phone = await open("monthpicker", { width: 375 });
  for (const id of ["cat-mp-1", "cat-mp-bounds", "cat-mp-end", "cat-yp-1"]) {
    await tap(phone, `#${id} [data-monthpicker-trigger]`);
    await pause(400);
    const fit = await phone.$eval(`#${id}-panel`, (el) => {
      const box = el.getBoundingClientRect();
      return {
        left: Math.round(box.left),
        right: Math.round(box.right),
        width: innerWidth,
        overflow: document.documentElement.scrollWidth - innerWidth,
        hidden: (el as HTMLElement).hidden,
      };
    });
    check(
      !fit.hidden && fit.left >= 0 && fit.right <= fit.width && fit.overflow <= 0,
      `forms: #${id} panel at 375px runs off the viewport (${say(fit)})`,
    );
    await keys(phone, "Escape");
    await pause();
  }
  await phone.close();

  // Without JavaScript the native fields are the controls: a month field
  // (a text box where the browser has none — the pattern covers that),
  // and a number field for the year; the trigger and the panel are gone.
  const bare = await open("monthpicker", { js: false });
  const native = await bare.evaluate(() => {
    const field = (id: string) => {
      const input = document.getElementById(`${id}-value`) as HTMLInputElement;
      const root = document.getElementById(id)!;
      const shown = (el: Element | null) => !!el && getComputedStyle(el).display !== "none";
      return {
        type: input.getAttribute("type"),
        name: input.name,
        value: input.value,
        min: input.min,
        max: input.max,
        step: input.step,
        pattern: input.pattern,
        placeholder: input.placeholder,
        required: input.required,
        input: shown(input),
        trigger: shown(root.querySelector("[data-monthpicker-trigger]")),
        panel: shown(root.querySelector("[data-monthpicker-panel]")),
      };
    };
    // What Firefox and desktop Safari make of type="month": a text box.
    const typed = (value: string) => {
      const input = document.getElementById("cat-mp-bounds-value") as HTMLInputElement;
      input.type = "text";
      input.value = value;
      return input.validity.patternMismatch;
    };
    const end = document.getElementById("cat-mp-range-value-end") as HTMLInputElement;
    return {
      month: field("cat-mp-1"),
      bounds: field("cat-mp-bounds"),
      required: field("cat-mp-req"),
      inline: field("cat-mp-range"),
      end: `${end.type}:${end.name}:${end.value}`,
      year: field("cat-yp-inline"),
      typed: { good: typed("2026-09"), month13: typed("2026-13"), loose: typed("2026-9"), word: typed("Sept 2026") },
    };
  });
  check(
    native.month.type === "month" && native.month.name === "m1" && native.month.value === "2026-09" &&
      native.month.input && !native.month.trigger && !native.month.panel && native.month.placeholder === "YYYY-MM" &&
      native.bounds.min === "2026-03" && native.bounds.max === "2027-06" && native.required.required &&
      native.inline.input && !native.inline.panel && native.end === "month:span_end:2026-06",
    `forms: MonthPicker without JavaScript (${say(native)})`,
  );
  check(
    !native.typed.good && native.typed.month13 && native.typed.loose && native.typed.word,
    `forms: the month field's pattern must accept YYYY-MM and nothing else (${say(native.typed)})`,
  );
  check(
    native.year.type === "number" && native.year.min === "2020" && native.year.max === "2030" &&
      native.year.step === "1" && native.year.input && !native.year.trigger && !native.year.panel,
    `forms: YearPicker without JavaScript (${say(native.year)})`,
  );
  await bare.close();

  /* ------------------------------------------------ DatePicker, by week */
  const week = (p: Page, id: string) =>
    p.$eval(`#${id}`, (el) => {
      const trigger = el.querySelector<HTMLElement>("[data-datepicker-trigger]")!;
      const input = el.querySelector<HTMLInputElement>("[data-datepicker-start]")!;
      const rows = [...el.querySelectorAll<HTMLElement>("[data-week]")];
      const active = document.activeElement as HTMLElement | null;
      return {
        label: el.querySelector("[data-datepicker-label]")!.textContent,
        value: input.value,
        type: input.type,
        open: !el.querySelector<HTMLElement>(".datepicker__panel")!.hidden,
        month: el.querySelector(".datepicker__month")!.textContent,
        head: el.querySelector(".datepicker__weekdays")!.firstElementChild!.textContent,
        rows: rows.map((row) => row.getAttribute("data-week")),
        numbers: rows.map((row) => row.querySelector(".datepicker__weeknumber")!.textContent).join(),
        pressed: [...el.querySelectorAll("button[data-day][aria-pressed=true]")].map((b) => b.getAttribute("data-day")),
        off: rows.filter((row) => [...row.querySelectorAll("button")].every((b) => b.disabled)).map((row) =>
          row.getAttribute("data-week")
        ),
        focus: !active || active === document.body
          ? "body"
          : active === trigger
          ? "trigger"
          : active.getAttribute("data-day") ?? active.tagName,
      };
    });
  const dp = await open("datepicker");
  let w = await week(dp, "cat-dp-week");
  check(
    w.type === "hidden" && w.value === "2026-W49" && w.label === "Week 49, 2026",
    `forms: week mode at rest (${say({ type: w.type, value: w.value, label: w.label })})`,
  );
  await tap(dp, "#cat-dp-week [data-datepicker-trigger]");
  await pause(400);
  w = await week(dp, "cat-dp-week");
  check(
    w.open && w.month === "December 2026" && w.head === "Wk" && w.numbers === "49,50,51,52,53" &&
      w.rows.join() === "2026-W49,2026-W50,2026-W51,2026-W52,2026-W53" &&
      w.pressed.join() === "2026-11-30,2026-12-01,2026-12-02,2026-12-03,2026-12-04,2026-12-05,2026-12-06",
    `forms: week mode shows a week-number column and the picked week (${say(w)})`,
  );
  // A day under the pointer, or holding focus, lights up its whole row.
  const rowGround = (day: string) =>
    dp.$eval(
      `#cat-dp-week button[data-day="${day}"]`,
      (el) => getComputedStyle(el.closest("[data-week]")!).backgroundColor,
    );
  const restGround = await rowGround("2026-12-23");
  await dp.hover('#cat-dp-week button[data-day="2026-12-17"]');
  const hoverGround = await rowGround("2026-12-17");
  await dp.focus('#cat-dp-week button[data-day="2026-12-23"]');
  const focusGround = await rowGround("2026-12-23");
  check(
    hoverGround !== restGround && focusGround === hoverGround,
    `forms: week mode must light up the row of a hovered or focused day (${
      say({ restGround, hoverGround, focusGround })
    })`,
  );
  // The arrows walk days and weeks, and turn the month when they run out.
  await dp.focus('#cat-dp-week button[data-day="2026-12-02"]');
  await keys(dp, "ArrowDown", "ArrowRight");
  const walked = (await week(dp, "cat-dp-week")).focus;
  await keys(dp, "ArrowUp", "ArrowUp", "ArrowUp");
  w = await week(dp, "cat-dp-week");
  check(
    walked === "2026-12-10" && w.focus === "2026-11-19" && w.month === "November 2026" && w.open,
    `forms: week mode arrow keys (${say({ walked, focus: w.focus, month: w.month })})`,
  );
  await keys(dp, "Enter");
  await pause(400);
  w = await week(dp, "cat-dp-week");
  check(
    w.value === "2026-W47" && w.label === "Week 47, 2026" && !w.open && w.focus === "trigger",
    `forms: a week picked from the keyboard (${say({ value: w.value, label: w.label, open: w.open, focus: w.focus })})`,
  );
  // The week number takes its row's week too.
  await tap(dp, "#cat-dp-week [data-datepicker-trigger]");
  await pause(400);
  await tap(dp, '#cat-dp-week [data-week="2026-W45"] .datepicker__weeknumber');
  await pause(400);
  w = await week(dp, "cat-dp-week");
  check(w.value === "2026-W45" && w.label === "Week 45, 2026", `forms: a press on the week number (${w.value})`);

  // min/max are weeks: whole rows are off, and neither the pointer nor
  // the keys get into them.
  await tap(dp, "#cat-dp-week-bounds [data-datepicker-trigger]");
  await pause(400);
  w = await week(dp, "cat-dp-week-bounds");
  await dp.$eval('#cat-dp-week-bounds button[data-day="2026-12-16"]', (el) => (el as HTMLElement).click());
  await dp.focus('#cat-dp-week-bounds button[data-day="2026-12-09"]');
  await keys(dp, "ArrowDown");
  const held = await week(dp, "cat-dp-week-bounds");
  check(
    w.off.join() === "2026-W51,2026-W52,2026-W53" && held.value === "" && held.label === "Pick a week" &&
      held.focus === "2026-12-09" && held.open,
    `forms: week mode min/max (${say({ off: w.off, value: held.value, focus: held.focus })})`,
  );
  // The same once the script has drawn the rows: November starts with
  // week 44, which is before min, and December is as the server drew it.
  await tap(dp, '#cat-dp-week-bounds [data-nav="prev"]');
  const november = await week(dp, "cat-dp-week-bounds");
  await tap(dp, '#cat-dp-week-bounds [data-nav="next"]');
  const december = await week(dp, "cat-dp-week-bounds");
  check(
    november.month === "November 2026" && november.off.join() === "2026-W44" &&
      november.numbers === "44,45,46,47,48,49" &&
      december.off.join() === "2026-W51,2026-W52,2026-W53",
    `forms: week mode min/max after a month change (${say({ november: november.off, december: december.off })})`,
  );
  await keys(dp, "Escape");
  await pause(400);

  // New Year. 28 December 2026 to 3 January 2027 is week 53 of 2026 — the
  // year is the week's, not the calendar's — and 30 December 2024 is
  // already week 1 of 2025.
  const pickDay = async (day: string) => {
    if (!(await week(dp, "cat-dp-week-ny")).open) {
      await tap(dp, "#cat-dp-week-ny [data-datepicker-trigger]");
      await pause(400);
    }
    await tap(dp, `#cat-dp-week-ny button[data-day="${day}"]`);
    await pause(400);
    return week(dp, "cat-dp-week-ny");
  };
  for (const day of ["2026-12-28", "2026-12-31", "2027-01-01", "2027-01-03"]) {
    w = await pickDay(day);
    check(
      w.value === "2026-W53" && w.label === "Week 53, 2026",
      `forms: ${day} must be picked as 2026-W53 (${w.value}, "${w.label}")`,
    );
  }
  await tap(dp, "#cat-dp-week-ny [data-datepicker-trigger]");
  await pause(400);
  w = await week(dp, "cat-dp-week-ny");
  check(
    w.month === "December 2026" &&
      w.pressed.join() === "2026-12-28,2026-12-29,2026-12-30,2026-12-31,2027-01-01,2027-01-02,2027-01-03",
    `forms: week 53 of 2026 must be shown in December 2026, across New Year (${
      say({ month: w.month, pressed: w.pressed })
    })`,
  );
  await tap(dp, '#cat-dp-week-ny [data-nav="next"]');
  w = await pickDay("2027-01-04");
  check(w.value === "2027-W01", `forms: 2027-01-04 must be picked as 2027-W01 (${w.value})`);
  await tap(dp, "#cat-dp-week-ny [data-datepicker-trigger]");
  await pause(400);
  await tap(dp, '#cat-dp-week-ny [data-nav="prev-year"]');
  await tap(dp, '#cat-dp-week-ny [data-nav="prev-year"]');
  await tap(dp, '#cat-dp-week-ny [data-nav="prev"]');
  w = await week(dp, "cat-dp-week-ny");
  check(
    w.month === "December 2024" && w.rows[w.rows.length - 1] === "2025-W01" && w.numbers === "48,49,50,51,52,1",
    `forms: December 2024 must end with week 1 of 2025 (${say({ month: w.month, rows: w.rows })})`,
  );
  w = await pickDay("2024-12-30");
  check(
    w.value === "2025-W01" && w.label === "Week 1, 2025",
    `forms: 2024-12-30 must be picked as 2025-W01 (${w.value}, "${w.label}")`,
  );
  // A week set from outside is shown in the month its Thursday is in.
  await dp.$eval(
    "#cat-dp-week",
    (el) => el.dispatchEvent(new CustomEvent("datepicker:refresh", { bubbles: true, detail: { value: "2025-W01" } })),
  );
  await tap(dp, "#cat-dp-week [data-datepicker-trigger]");
  await pause(400);
  w = await week(dp, "cat-dp-week");
  check(
    w.label === "Week 1, 2025" && w.month === "January 2025" && w.pressed[0] === "2024-12-30" &&
      w.pressed.length === 7,
    `forms: week 1 of 2025 must be shown in January 2025 (${
      say({ label: w.label, month: w.month, pressed: w.pressed })
    })`,
  );
  await keys(dp, "Escape");
  await pause(400);

  // Required, in a validated form; and the template's own wording.
  r = await report(dp, "cat-dp-week-req");
  check(
    r.type === "week" && r.shown === "none" && r.invalid === null,
    `forms: a required week picker's field must stay a (hidden) week input (${say(r)})`,
  );
  const dpUrl = dp.url();
  await tap(dp, "#cat-dp-week-form button[type=submit]");
  await pause();
  r = await report(dp, "cat-dp-week-req");
  check(
    dp.url() === dpUrl && r.invalid === "true" && r.error === "Pick a week." && r.focused,
    `forms: a required week picker lets an empty form through (${say(r)})`,
  );
  await keys(dp, "Enter");
  await pause(400);
  await tap(dp, '#cat-dp-week-req button[data-day="2026-12-02"]');
  await pause(400);
  r = await report(dp, "cat-dp-week-req");
  w = await week(dp, "cat-dp-week-req");
  check(
    r.invalid === null && r.error === null && r.value === "2026-W49" && w.label === "Wk 49 · 2026",
    `forms: picking a week leaves the required error up (${say({ r, label: w.label })})`,
  );

  // A repaint replaces the day buttons: a range's first pick must leave
  // focus on the day that was picked, not on nothing.
  await tap(dp, '#cat-dp-2 button[data-day="2026-09-10"]');
  const kept = await dp.evaluate(() => (document.activeElement as HTMLElement | null)?.getAttribute("data-day"));
  check(kept === "2026-09-10", `forms: a range's first pick drops focus (on ${kept ?? "nothing"})`);
  await dp.close();

  // Without JavaScript: a native week field, with a pattern for the
  // browsers that show a text box there.
  const bareWeek = await open("datepicker", { js: false });
  const nativeWeek = await bareWeek.evaluate(() => {
    const input = document.getElementById("cat-dp-week-value") as HTMLInputElement;
    const bounds = document.getElementById("cat-dp-week-bounds-value") as HTMLInputElement;
    const root = document.getElementById("cat-dp-week")!;
    const shown = (el: Element | null) => !!el && getComputedStyle(el).display !== "none";
    const before = {
      type: input.getAttribute("type"),
      name: input.name,
      value: input.value,
      placeholder: input.placeholder,
      min: bounds.min,
      max: bounds.max,
      input: shown(input),
      trigger: shown(root.querySelector("[data-datepicker-trigger]")),
      panel: shown(root.querySelector(".datepicker__panel")),
      date: (document.querySelector("#cat-dp-1 [data-datepicker-start]") as HTMLInputElement).getAttribute("type"),
    };
    const typed = (value: string) => {
      input.type = "text";
      input.value = value;
      return input.validity.patternMismatch;
    };
    return {
      ...before,
      typed: { good: typed("2026-W53"), week54: typed("2026-W54"), week0: typed("2026-W00"), loose: typed("2026-W5") },
    };
  });
  check(
    nativeWeek.type === "week" && nativeWeek.name === "wk" && nativeWeek.value === "2026-W49" &&
      nativeWeek.placeholder === "YYYY-Www" && nativeWeek.min === "2026-W45" && nativeWeek.max === "2026-W50" &&
      nativeWeek.input && !nativeWeek.trigger && !nativeWeek.panel && nativeWeek.date === "date",
    `forms: week mode without JavaScript (${say(nativeWeek)})`,
  );
  check(
    !nativeWeek.typed.good && nativeWeek.typed.week54 && nativeWeek.typed.week0 && nativeWeek.typed.loose,
    `forms: the week field's pattern must accept YYYY-Www and nothing else (${say(nativeWeek.typed)})`,
  );
  await bareWeek.close();
}

/**
 * Section 5 of the review (2026-12-03): the shared script cores and the
 * script-review points fixed with them. Each check failed before its fix.
 */
async function sectionFiveFixes(group: string): Promise<void> {
  const { html, render } = await import("@tundralibs/rapid/ui");
  const groupOf = (name: string) => entries.find((e) => e.name === name)?.group;
  const open = async (name: string) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width: 1280, height: 900 });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (section 5): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };
  const frames = (p: Page, n = 2) =>
    p.evaluate((n) =>
      new Promise<void>((done) => {
        const step = (left: number) => left ? requestAnimationFrame(() => step(left - 1)) : done();
        step(n);
      }), n);

  if (group === groupOf("dropdown")) {
    // A dropdown closed by its own trigger (toggle.js, not dropdown.js's
    // close) reopened with the old search still filtering it.
    const p = await open("dropdown");
    const trigger = '[data-toggle="#cat-dd-long-panel"]';
    await p.$eval(trigger, (el) => (el as HTMLElement).scrollIntoView({ block: "center", behavior: "instant" }));
    await p.click(trigger);
    await pause(200);
    await p.type("#cat-dd-long-panel [data-dropdown-search]", "osl");
    await pause(80);
    const filtered = await p.$$eval("#cat-dd-long-panel .dropdown__body li:not([hidden])", (l) => l.length);
    await p.click(trigger);
    await pause(400);
    await p.click(trigger);
    await pause(300);
    const again = await p.$eval("#cat-dd-long-panel", (panel) => ({
      search: (panel.querySelector("[data-dropdown-search]") as HTMLInputElement).value,
      hidden: panel.querySelectorAll(".dropdown__body li[hidden]").length,
      open: panel.classList.contains("is-open"),
    }));
    check(
      filtered > 0 && filtered < 10 && again.open && again.search === "" && again.hidden === 0,
      `section 5: a dropdown reopened after its trigger closed it keeps the old search (${
        JSON.stringify({ filtered, again })
      })`,
    );
    // An empty or malformed selector in markup finds nothing; it does not throw.
    await p.evaluate(() => {
      for (const [attr, value] of [["data-modal-open", ""], ["data-toggle", "[bad"], ["data-sheet-open", ""]]) {
        const b = document.createElement("button");
        b.setAttribute(attr, value);
        document.body.append(b);
        b.click();
        b.remove();
      }
    });
    await p.close();
  }

  if (group === groupOf("color-picker")) {
    // A drag fires `input` per move and one `change` at the release.
    const p = await open("color-picker");
    await p.evaluate(() => {
      const w = window as unknown as { seen: string[] };
      w.seen = [];
      const native = document.querySelector("#cat-cp-inline")!.closest("[data-color-picker]")!
        .querySelector(".color-picker__native")!;
      for (const type of ["input", "change"]) native.addEventListener(type, () => w.seen.push(type));
    });
    const area = await p.$eval("#cat-cp-inline", (el) => {
      const a = el.closest("[data-color-picker]")!.querySelector("[data-color-picker-area]")!;
      a.scrollIntoView({ block: "center", behavior: "instant" });
      const r = a.getBoundingClientRect();
      return { x: r.left, y: r.top, w: r.width, h: r.height };
    });
    await p.mouse.move(area.x + area.w * 0.2, area.y + area.h * 0.2);
    await p.mouse.down();
    for (let i = 1; i <= 5; i++) await p.mouse.move(area.x + area.w * (0.2 + i * 0.1), area.y + area.h * 0.3);
    const during = await p.evaluate(() => (window as unknown as { seen: string[] }).seen.slice());
    await p.mouse.up();
    await pause(50);
    const after = await p.evaluate(() => (window as unknown as { seen: string[] }).seen.slice());
    check(
      during.length >= 5 && !during.includes("change") && after.filter((t) => t === "change").length === 1 &&
        after.at(-1) === "change",
      `section 5: a colour picker drag fires change per move, or none at the release (${
        JSON.stringify({ during, after })
      })`,
    );
    await p.close();
  }

  if (group === groupOf("datepicker")) {
    // An autosubmit form follows a date pick (its value sits in a hidden
    // input, which autosubmit used to skip).
    const { Form } = await import("../../components/form/form.ts");
    const { Input } = await import("../../components/input/input.ts");
    const p = await open("datepicker");
    await p.evaluate((markup) => {
      const w = window as unknown as { submits: number };
      w.submits = 0;
      document.addEventListener("submit", (e) => {
        w.submits++;
        e.preventDefault();
      });
      document.querySelector("main")!.insertAdjacentHTML("afterbegin", markup);
    }, render(Form({ id: "s5-auto", autosubmit: true, content: Input({ type: "date", id: "s5-date", name: "day" }) })));
    await pause(50);
    await p.$eval("#s5-auto", (el) => el.scrollIntoView({ block: "start", behavior: "instant" }));
    await p.click("#s5-auto .datepicker__trigger");
    await pause(300);
    await p.click("#s5-auto .datepicker__panel button[data-day]:not([disabled])");
    await pause(100);
    const submits = await p.evaluate(() => (window as unknown as { submits: number }).submits);
    check(submits === 1, `section 5: an autosubmit form did not submit once on a date pick (${submits})`);
    // A floating picker rendered open (or swapped back in open by a
    // server-mode month link) closes on an outside click like one opened
    // by its trigger.
    const { DatePicker } = await import("../../components/datepicker/datepicker.ts");
    await p.evaluate((markup) => {
      document.querySelector("main")!.insertAdjacentHTML("afterbegin", `<div class="cat-room--lg">${markup}</div>`);
    }, render(DatePicker({ id: "s5-open", name: "when", open: true, today: "2026-12-03" })));
    await pause(100);
    await p.$eval("#s5-open", (el) => el.scrollIntoView({ block: "start", behavior: "instant" }));
    const before = await p.$eval("#s5-open .datepicker__panel", (el) => !(el as HTMLElement).hidden);
    await p.mouse.click(1250, 880);
    await pause(400);
    const after = await p.$eval("#s5-open .datepicker__panel", (el) => !(el as HTMLElement).hidden);
    check(before && !after, `section 5: a date picker rendered open ignores an outside click (${before}, ${after})`);
    await p.close();
  }

  if (group === groupOf("form")) {
    const { Form } = await import("../../components/form/form.ts");
    const { Input } = await import("../../components/input/input.ts");
    // A refusal the server renders starts unsaved.
    const refused = render(
      Form({ guard: true, error: { message: "No.", fields: {} }, content: Input({ name: "x" }) }),
    );
    check(/data-dirty/.test(refused), "section 5: a guarded Form rendered with an error is not marked unsaved");
    // A swapped save that fails puts the unsaved mark back.
    const p = await open("form");
    await p.evaluate(
      (markup) => {
        document.querySelector("main")!.insertAdjacentHTML("afterbegin", `<div id="s5-region">${markup}</div>`);
        document.addEventListener("submit", (e) => e.preventDefault());
      },
      render(Form({
        id: "s5-guard",
        guard: true,
        attrs: { "data-action": "?save", "data-target": "#s5-region" },
        content: Input({ id: "s5-name", name: "name" }),
      })),
    );
    await p.$eval("#s5-name", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await p.type("#s5-name", "Ada");
    const states = await p.evaluate(() => {
      const form = document.getElementById("s5-guard") as HTMLFormElement;
      const typed = form.hasAttribute("data-dirty");
      form.requestSubmit();
      const sent = form.hasAttribute("data-dirty");
      document.getElementById("s5-region")!.dispatchEvent(
        new CustomEvent("rapid:error", { bubbles: true, detail: { status: 500, body: "" } }),
      );
      return { typed, sent, failed: form.hasAttribute("data-dirty") };
    });
    check(
      states.typed && !states.sent && states.failed,
      `section 5: a guarded form is not unsaved again after its swap failed (${JSON.stringify(states)})`,
    );
    // A save the runtime never sent (it drops a second POST to a target
    // still busy, or the app cancelled it) leaves the edits unsaved; one it
    // started (`rapid:request` on the target, same task) does not.
    const dropped = await p.evaluate(async () => {
      const form = document.getElementById("s5-guard") as HTMLFormElement;
      const region = document.getElementById("s5-region")!;
      const g = globalThis as unknown as { rapid?: unknown };
      const had = "rapid" in g;
      if (!had) g.rapid = {};
      const wait = () => new Promise((r) => setTimeout(r, 30));
      form.dataset.dirty = "";
      form.requestSubmit();
      await wait();
      const notSent = form.hasAttribute("data-dirty");
      form.dataset.dirty = "";
      const start = () => region.dispatchEvent(new CustomEvent("rapid:request", { bubbles: true }));
      document.addEventListener("submit", start, { once: true });
      form.requestSubmit();
      await wait();
      const sent = !form.hasAttribute("data-dirty");
      if (!had) delete g.rapid;
      return { notSent, sent };
    });
    check(
      dropped.notSent && dropped.sent,
      `section 5: a guarded save the runtime dropped or started is marked wrongly (${JSON.stringify(dropped)})`,
    );
    // Anything that marks a guarded form unsaved (a Repeater's row change)
    // arms the leave prompt, and clearing the mark disarms it.
    const prompt = await p.evaluate(async () => {
      const form = document.getElementById("s5-guard") as HTMLFormElement;
      const ask = () => {
        const event = new Event("beforeunload", { cancelable: true });
        dispatchEvent(event);
        return event.defaultPrevented;
      };
      const tick = () => new Promise((r) => setTimeout(r, 0));
      form.removeAttribute("data-dirty");
      await tick();
      const clean = ask();
      form.setAttribute("data-dirty", "");
      await tick();
      const dirty = ask();
      form.removeAttribute("data-dirty");
      await tick();
      return { clean, dirty, after: ask() };
    });
    check(
      !prompt.clean && prompt.dirty && !prompt.after,
      `section 5: a guarded form marked unsaved from outside form.js does not arm the prompt (${
        JSON.stringify(prompt)
      })`,
    );
    // An exit animation is not ended by a transition that happens to end
    // on the element (a hover colour), nor stood in for by one.
    const exit = await p.evaluate(async () => {
      const style = document.createElement("style");
      style.textContent = `.s5-box { transition: color 40ms linear; }
        .s5-box.is-closing { animation: s5-out 400ms linear forwards; }
        @keyframes s5-out { to { opacity: 0; } }
        .s5-plain { transition: color 300ms linear; }`;
      document.head.append(style);
      const ui = (window as unknown as {
        uiMotion: { exit: (el: Element, done: () => void) => void };
      }).uiMotion;
      const box = document.createElement("div");
      box.className = "s5-box";
      box.textContent = "x";
      document.body.append(box);
      let doneAt = 0;
      const start = performance.now();
      ui.exit(box, () => (doneAt = performance.now() - start));
      box.style.color = "red";
      await new Promise((r) => setTimeout(r, 150));
      const early = doneAt;
      await new Promise((r) => setTimeout(r, 450));
      const plain = document.createElement("div");
      plain.className = "s5-plain";
      document.body.append(plain);
      let plainDone = false;
      ui.exit(plain, () => (plainDone = true));
      return { early, doneAt, plainDone };
    });
    check(
      exit.early === 0 && exit.doneAt >= 380 && exit.plainDone,
      `section 5: uiMotion.exit followed a transition instead of the exit animation (${JSON.stringify(exit)})`,
    );
    // Firefox's Space keyup click is swallowed after a keydown that acted.
    const keys = await p.evaluate(() => {
      const fire = () => {
        const ev = new KeyboardEvent("keyup", { key: " ", bubbles: true, cancelable: true });
        document.body.dispatchEvent(ev);
        return ev.defaultPrevented;
      };
      (window as unknown as { uiKeys: { swallowSpaceUp: () => void } }).uiKeys.swallowSpaceUp();
      return [fire(), fire()];
    });
    check(
      keys[0] === true && keys[1] === false,
      `section 5: uiKeys does not swallow exactly one Space keyup (${keys})`,
    );
    await p.close();
  }

  if (group === groupOf("popover")) {
    // Two popovers rendered open are not nested: Escape closes the one
    // holding focus, not whichever registered last.
    const { Popover, PopoverTrigger } = await import("../../components/popover/popover.ts");
    const p = await open("popover");
    const pop = (n: number) =>
      Popover({
        id: `s5-pop-${n}`,
        open: true,
        trigger: PopoverTrigger({ controls: `s5-pop-${n}`, label: `Pop ${n}`, open: true }),
        content: html`<button type="button" id="s5-pop-btn-${n}">Inside ${n}</button>`,
      });
    await p.evaluate((markup) => {
      document.querySelector("main")!.insertAdjacentHTML("afterbegin", `<div class="cat-room--lg">${markup}</div>`);
    }, render(html`${pop(1)}${pop(2)}`));
    await pause(100);
    await p.$eval("#s5-pop-btn-1", (el) => (el as HTMLElement).focus());
    await p.keyboard.press("Escape");
    await pause(400);
    const shown = await p.evaluate(() => [1, 2].map((n) => !document.getElementById(`s5-pop-${n}`)!.hidden));
    check(
      !shown[0] && shown[1],
      `section 5: Escape in one open popover closed the wrong one (open: ${JSON.stringify(shown)})`,
    );
    await p.close();
  }

  if (group === groupOf("popover")) {
    // A modal dialog over a layer left open behind it: the page behind is
    // inert, so Escape and clicks in the dialog belong to the dialog and to
    // the layers inside it, never to the one behind.
    const { Popover, PopoverTrigger } = await import("../../components/popover/popover.ts");
    const p = await open("popover");
    const pop = (id: string) =>
      Popover({
        id,
        open: true,
        trigger: PopoverTrigger({ controls: id, label: id, open: true }),
        content: html`<button type="button" id="${id}-btn">Inside</button>`,
      });
    await p.evaluate(
      (outer, inner) => {
        document.querySelector("main")!.insertAdjacentHTML(
          "afterbegin",
          `<div class="cat-room--lg">${outer}</div><dialog id="lm-dialog"><input id="lm-field" aria-label="Field"><div class="cat-room--lg">${inner}</div></dialog>`,
        );
      },
      render(pop("lm-outer")),
      render(pop("lm-inner")),
    );
    await pause(100);
    const state = () =>
      p.evaluate(() => ({
        dialog: (document.getElementById("lm-dialog") as HTMLDialogElement).open,
        outer: !document.getElementById("lm-outer")!.hidden,
        inner: !document.getElementById("lm-inner")!.hidden,
      }));
    await p.evaluate(() => {
      (document.getElementById("lm-dialog") as HTMLDialogElement).showModal();
      document.getElementById("lm-inner-btn")!.focus();
    });
    await p.keyboard.press("Escape");
    await pause(400);
    const first = await state();
    await p.click("#lm-field");
    await pause(100);
    const clicked = await state();
    await p.keyboard.press("Escape");
    await pause(400);
    const second = await state();
    await p.keyboard.press("Escape");
    await pause(400);
    const third = await state();
    check(
      first.dialog && !first.inner && first.outer && clicked.outer && !second.dialog && second.outer &&
        !third.outer,
      `layers: a modal over an open layer — Escape closes the layer inside the dialog, then the dialog, then the layer behind it; a click in the dialog keeps the layer behind (${
        JSON.stringify({ first, clicked, second, third })
      })`,
    );
    await p.close();
  }

  if (group === groupOf("select")) {
    // A Select's frame shows focus only when its button shows it: none after
    // a mouse click, the ring after Tab.
    const p = await open("select");
    const button = await p.$(".select .combobox__field [role=combobox]");
    await button!.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    const box = await button!.boundingBox();
    await p.mouse.click(box!.x + 8, box!.y + box!.height / 2);
    await pause(150);
    const frame = (el: Element) => getComputedStyle(el.closest(".combobox__field")!).outlineStyle;
    const mouse = await button!.evaluate(frame);
    await p.keyboard.press("Escape");
    await pause(300);
    await button!.evaluate((el) => (el as HTMLElement).blur());
    await button!.evaluate((el) => {
      const all = [...document.querySelectorAll<HTMLElement>("a[href], button, input, select, textarea, [tabindex]")]
        .filter((e) => e.tabIndex >= 0 && e.getClientRects().length > 0);
      all[all.indexOf(el as HTMLElement) - 1]?.focus();
    });
    await p.keyboard.press("Tab");
    await pause(150);
    const tab = await button!.evaluate(frame);
    check(
      mouse === "none" && tab !== "none",
      `focus: a Select's frame rings after Tab, not after a mouse click (mouse: ${mouse}, tab: ${tab})`,
    );
    await p.close();
  }

  if (group === groupOf("sheet")) {
    // A sheet plays its exit (on its panel, not the dialog) before closing.
    const p = await open("sheet");
    const opener = await p.$eval("[data-sheet-open]", (el) => {
      el.scrollIntoView({ block: "center", behavior: "instant" });
      return el.getAttribute("data-sheet-open")!;
    });
    await p.click(`[data-sheet-open="${opener}"]`);
    await pause(500);
    await p.keyboard.press("Escape");
    const during = await p.$eval(opener, (d) => (d as HTMLDialogElement).open);
    await pause(800);
    const after = await p.$eval(opener, (d) => (d as HTMLDialogElement).open);
    check(during && !after, `section 5: a sheet closes without its exit, or never (${during}, ${after})`);
    await p.close();
  }

  if (group === groupOf("textarea")) {
    // An autosize box rendered hidden is sized when it shows, not clipped.
    const p = await open("textarea");
    const heights = await p.evaluate(async () => {
      const wrap = document.createElement("div");
      wrap.hidden = true;
      wrap.innerHTML = `<textarea class="textarea" data-autosize rows="2">${"line\n".repeat(12)}</textarea>`;
      document.querySelector("main")!.prepend(wrap);
      await new Promise((r) => setTimeout(r, 50));
      const ta = wrap.querySelector("textarea")!;
      const hidden = ta.style.height;
      wrap.hidden = false;
      // The resize lands a frame after the observer saw the box (a write
      // inside the observer's own callback is the "loop" error WebKit reports).
      await new Promise((r) => setTimeout(r, 150));
      return { hidden, shown: ta.offsetHeight, content: ta.scrollHeight };
    });
    check(
      heights.hidden !== "0px" && heights.shown >= heights.content - 2,
      `section 5: an autosize textarea that was hidden stays clipped (${JSON.stringify(heights)})`,
    );
    await p.close();
  }

  if (group === groupOf("card-fields")) {
    // A digit typed mid-number keeps the caret where it was typed.
    const p = await open("card-fields");
    const sel = 'input[name="card-number"]';
    await p.$eval(sel, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await p.type(sel, "4242424242424242");
    await p.$eval(sel, (el) => (el as HTMLInputElement).setSelectionRange(5, 5));
    await p.keyboard.type("9");
    const caret = await p.$eval(sel, (el) => {
      const i = el as HTMLInputElement;
      return { value: i.value, at: i.selectionStart };
    });
    check(
      caret.at === 6 && caret.value.startsWith("4242 9"),
      `section 5: a card number edited mid-way throws the caret to the end (${JSON.stringify(caret)})`,
    );
    await p.close();
  }

  if (group === groupOf("timepicker")) {
    // Safari focuses no clicked button: a press on the picker's own toggle
    // that leaves focus nowhere is not leaving the picker.
    const p = await open("timepicker");
    await p.$eval("#tp-basic", (el) => (el as HTMLElement).scrollIntoView({ block: "center", behavior: "instant" }));
    await p.focus("#tp-basic");
    await p.keyboard.down("Alt");
    await p.keyboard.press("ArrowDown");
    await p.keyboard.up("Alt");
    await pause(200);
    const stays = await p.$eval("#tp-basic", (hour) => {
      const root = hour.closest("[data-timepicker]")!;
      const toggle = root.querySelector("[data-timepicker-toggle]")!;
      const was = root.classList.contains("timepicker--open");
      toggle.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "mouse" }));
      (document.activeElement as HTMLElement).blur();
      return { was, now: root.classList.contains("timepicker--open") };
    });
    check(
      stays.was && stays.now,
      `section 5: a press on a time picker's toggle that leaves focus nowhere closes it (${JSON.stringify(stays)})`,
    );
    // An autosubmit form does not submit per keystroke of a typed time
    // ("1" on the way to "14"), but once focus leaves the picker.
    const { Form } = await import("../../components/form/form.ts");
    const { TimePicker } = await import("../../components/timepicker/timepicker.ts");
    const { Input } = await import("../../components/input/input.ts");
    await p.evaluate(
      (markup) => {
        document.querySelector("main")!.insertAdjacentHTML("afterbegin", markup);
        (globalThis as unknown as { s5Sent: number }).s5Sent = 0;
        document.getElementById("s5-auto")!.addEventListener("submit", (e) => {
          e.preventDefault();
          (globalThis as unknown as { s5Sent: number }).s5Sent++;
        });
      },
      render(Form({
        id: "s5-auto",
        autosubmit: true,
        content: html`${TimePicker({ id: "s5-time", name: "at" })}${Input({ id: "s5-after", name: "after" })}`,
      })),
    );
    await p.$eval("#s5-time", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await p.click("#s5-time");
    await p.keyboard.type("1430");
    await pause(100);
    const typed = await p.evaluate(() => (globalThis as unknown as { s5Sent: number }).s5Sent);
    await p.click("#s5-after");
    await pause(100);
    const left = await p.evaluate(() => ({
      sent: (globalThis as unknown as { s5Sent: number }).s5Sent,
      value: (document.querySelector("#s5-auto [data-timepicker-value]") as HTMLInputElement).value,
    }));
    check(
      typed === 0 && left.sent === 1 && left.value === "14:30",
      `section 5: a typed time autosubmits per keystroke, or not on leaving (${typed}, ${JSON.stringify(left)})`,
    );
    await p.close();
  }

  if (group === groupOf("reveal")) {
    // Parallax measures the block without the offset it wrote last frame:
    // repeated paints with no scroll in between keep the same offset.
    const p = await open("reveal");
    await p.$eval("#cat-parallax-medium", (el) => el.scrollIntoView({ block: "start", behavior: "instant" }));
    await frames(p, 4);
    const offsets: string[] = [];
    for (let i = 0; i < 3; i++) {
      await p.evaluate(() => dispatchEvent(new Event("scroll")));
      await frames(p, 2);
      offsets.push(await p.$eval("#cat-parallax-medium", (el) => (el as HTMLElement).style.transform));
    }
    check(
      offsets[0] !== "" && offsets.every((o) => o === offsets[0]),
      `section 5: a parallax block drifts with no scroll (${JSON.stringify(offsets)})`,
    );
    await p.close();
  }
}

/**
 * Built-in text as labels, and markup that is drawn once (2026-12-02).
 * What a script writes it words from the markup: a date picker's month
 * names, word order and placeholders, a combobox's token wording and
 * match count, a counter. A day cell and a token are clones of the empty
 * one the template rendered into a `<template>`. Month names follow the
 * page's language only while they are the untouched English ones on a
 * page that declares another language.
 */
async function labelsAndTemplates(group: string): Promise<void> {
  if (group !== "forms") return;
  const open = async (name: string, before?: () => void) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width: 1280, height: 900 });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (labels): pageerror: ${e}`));
    if (before) await p.evaluateOnNewDocument(before);
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };
  const say = (value: unknown) => JSON.stringify(value);

  /* ------------------------------------------------------ DatePicker */
  const dp = await open("datepicker");
  // A month the script draws is made of clones of the template's cell.
  const drawn = await dp.evaluate(() => {
    const picker = document.getElementById("cat-dp-1")!;
    const blank = picker.querySelector<HTMLTemplateElement>("template[data-datepicker-day]")?.content
      .querySelector("[data-day]");
    blank?.setAttribute("data-probe", "");
    picker.querySelector<HTMLElement>('[data-nav="next"]')!.click();
    const cells = [...picker.querySelectorAll<HTMLButtonElement>(".datepicker__days > [data-day]")];
    return {
      template: !!blank,
      cells: cells.length,
      cloned: cells.filter((c) => c.hasAttribute("data-probe") && c.type === "button" && c.matches(".datepicker__day"))
        .length,
      heading: picker.querySelector(".datepicker__month")!.textContent,
      first: picker.querySelector('[data-day="2026-10-01"]')?.getAttribute("aria-label"),
      outside: picker.querySelectorAll(".datepicker__day--outside").length,
    };
  });
  check(
    drawn.template && drawn.cells === 35 && drawn.cloned === 35 && drawn.heading === "October 2026" &&
      drawn.first === "1 October 2026" && drawn.outside === 4,
    `forms: DatePicker must draw a month from the template's day cell (${say(drawn)})`,
  );
  // The names, the word order and the placeholder are the root's labels.
  const worded = await dp.evaluate(() => {
    const picker = document.getElementById("cat-dp-1")!;
    const list = (prefix: string) => Array.from({ length: 12 }, (_, i) => `${prefix}${i + 1}`).join("|");
    picker.setAttribute("data-datepicker-fixed-names", "");
    picker.setAttribute("data-label-months", list("M"));
    picker.setAttribute("data-label-months-short", list("m"));
    picker.setAttribute("data-label-day", "{month}/{day}/{year}");
    picker.setAttribute("data-label-date", "{year} {month} {day}");
    picker.setAttribute("data-label-heading", "{year}: {month}");
    picker.setAttribute("data-label-placeholder", "Choisir");
    picker.querySelector<HTMLElement>('[data-nav="next"]')!.click();
    const heading = picker.querySelector(".datepicker__month")!.textContent;
    const day = picker.querySelector<HTMLElement>('[data-day="2026-11-05"]')!;
    const name = day.getAttribute("aria-label");
    day.click();
    const trigger = picker.querySelector<HTMLElement>("[data-datepicker-trigger]")!;
    const text = () => picker.querySelector("[data-datepicker-label]")!.textContent;
    const picked = { text: text(), name: trigger.getAttribute("aria-label") };
    picker.dispatchEvent(new CustomEvent("datepicker:refresh", { bubbles: true, detail: { value: "" } }));
    return { heading, name, picked, cleared: { text: text(), name: trigger.getAttribute("aria-label") } };
  });
  check(
    worded.heading === "2026: M11" && worded.name === "M11/5/2026" && worded.picked.text === "2026 m11 5" &&
      worded.picked.name === null && worded.cleared.text === "Choisir" && worded.cleared.name === "Choisir",
    `forms: DatePicker must word what it writes from its data-label-* (${say(worded)})`,
  );
  const ranged = await dp.evaluate(() => {
    const picker = document.getElementById("cat-dp-2")!;
    picker.setAttribute("data-label-end", "Fin");
    picker.querySelector<HTMLElement>('[data-day="2026-09-10"]')!.click();
    return picker.querySelector("[data-datepicker-label]")!.textContent;
  });
  check(ranged === "10 Sep 2026 – Fin", `forms: a range's trigger must use data-label-end (${ranged})`);
  // Week mode: the row is a clone too, its number cell first.
  const weekly = await dp.evaluate(() => {
    const picker = document.getElementById("cat-dp-week")!;
    picker.querySelector<HTMLTemplateElement>("template[data-datepicker-week]")?.content.querySelector("[data-week]")
      ?.setAttribute("data-probe", "");
    picker.querySelector<HTMLElement>('[data-nav="next"]')!.click();
    const rows = [...picker.querySelectorAll<HTMLElement>(".datepicker__days > [data-week]")];
    return {
      rows: rows.length,
      cloned: rows.filter((r) => r.hasAttribute("data-probe")).length,
      shape: rows.every((r) =>
        r.firstElementChild?.matches(".datepicker__weeknumber[aria-hidden]") &&
        r.querySelectorAll("button[data-day]").length === 7 && /^\d+$/.test(r.firstElementChild.textContent ?? "")
      ),
      name: picker.querySelector('[data-day="2027-01-01"]')?.getAttribute("aria-label"),
    };
  });
  check(
    weekly.rows === 5 && weekly.cloned === 5 && weekly.shape && weekly.name === "1 January 2027, Week 53, 2026",
    `forms: week mode must draw its rows from the template's row (${say(weekly)})`,
  );
  await dp.close();

  // A page in another language: the untouched names follow it (Intl), on
  // load and from then on; names that were set stay. An English page keeps
  // the template's names whatever Intl would say ("Sep", not en-GB's "Sept").
  const asFrench = () => {
    new MutationObserver((_, observer) => {
      if (!document.documentElement) return;
      document.documentElement.lang = "fr";
      observer.disconnect();
    }).observe(document, { childList: true });
  };
  const fr = await open("datepicker", asFrench);
  const french = await fr.evaluate(() => {
    const format = (options: Intl.DateTimeFormatOptions, at: number) =>
      new Intl.DateTimeFormat("fr", { timeZone: "UTC", ...options }).format(at);
    const picker = document.getElementById("cat-dp-1")!;
    const read = () => ({
      heading: picker.querySelector(".datepicker__month")!.textContent,
      trigger: picker.querySelector("[data-datepicker-label]")!.textContent,
      day: picker.querySelector('[data-day="2026-09-14"]')?.getAttribute("aria-label"),
      weekdays: [...picker.querySelectorAll(".datepicker__weekday")].map((el) => el.textContent).join(""),
    });
    const loaded = read();
    // Names set by the template are kept whatever the language.
    picker.setAttribute("data-datepicker-fixed-names", "");
    picker.querySelector<HTMLElement>('[data-nav="next"]')!.click();
    const fixed = picker.querySelector(".datepicker__month")!.textContent;
    return {
      lang: document.documentElement.lang,
      loaded,
      fixed,
      expected: {
        heading: format({ month: "long", year: "numeric" }, Date.UTC(2026, 8, 15)),
        trigger: format({ day: "numeric", month: "short", year: "numeric" }, Date.UTC(2026, 8, 14)),
        day: format({ day: "numeric", month: "long", year: "numeric" }, Date.UTC(2026, 8, 14)),
        weekdays: Array.from({ length: 7 }, (_, i) => format({ weekday: "narrow" }, Date.UTC(2001, 0, 1 + i))).join(""),
      },
    };
  });
  check(
    french.lang === "fr" && french.expected.heading !== "September 2026" &&
      say(french.loaded) === say(french.expected) && french.fixed === "October 2026",
    `forms: DatePicker names must follow the page's language until they are set (${say(french)})`,
  );
  await fr.close();
  const gb = await open("datepicker", () => {
    new MutationObserver((_, observer) => {
      if (!document.documentElement) return;
      document.documentElement.lang = "en-GB";
      observer.disconnect();
    }).observe(document, { childList: true });
  });
  const british = await gb.evaluate(() => {
    const picker = document.getElementById("cat-dp-1")!;
    const before = picker.querySelector("[data-datepicker-label]")!.textContent;
    picker.querySelector<HTMLElement>('[data-day="2026-09-20"]')!.click();
    return {
      lang: document.documentElement.lang,
      before,
      after: picker.querySelector("[data-datepicker-label]")!.textContent,
      heading: picker.querySelector(".datepicker__month")!.textContent,
    };
  });
  check(
    british.lang === "en-GB" && british.before === "14 Sep 2026" && british.after === "20 Sep 2026" &&
      british.heading === "September 2026",
    `forms: an English page keeps the template's month names (${say(british)})`,
  );
  await gb.close();

  /* ------------------------------------------------ Combobox, TagInput */
  const cb = await open("combobox");
  const token = await cb.evaluate(async () => {
    const field = document.getElementById("cat-cb-3")!.closest<HTMLElement>("[data-combobox]")!;
    const input = field.querySelector<HTMLInputElement>("[role=combobox]")!;
    const blank = field.querySelector<HTMLTemplateElement>("template[data-combobox-token]")?.content
      .querySelector(".combobox__token");
    blank?.setAttribute("data-probe", "");
    const before = field.querySelectorAll(".combobox__field .combobox__token").length;
    const rendered = field.querySelector(".combobox__field .combobox__token");
    field.setAttribute("data-label-remove", "Retirer {label}");
    input.focus();
    await new Promise((r) => setTimeout(r, 300));
    const option = [...field.querySelectorAll<HTMLElement>('[role="option"]')].find((o) =>
      o.getAttribute("aria-selected") === "false" && !o.hidden && o.getAttribute("aria-disabled") !== "true"
    )!;
    const label = option.querySelector(".combobox__option-label")!.textContent!.trim();
    const value = option.getAttribute("data-value");
    option.click();
    const tokens = [...field.querySelectorAll<HTMLElement>(".combobox__field .combobox__token")];
    const made = tokens[tokens.length - 1];
    const shape = (el: Element | null | undefined) =>
      el ? [...el.children].map((c) => `${c.tagName}.${c.className}:${c.getAttribute("type") ?? ""}`).join(" ") : "";
    return {
      template: !!blank,
      added: tokens.length - before,
      cloned: made.hasAttribute("data-probe"),
      text: made.textContent!.trim() === label,
      remove: made.querySelector("button")?.getAttribute("aria-label") === `Retirer ${label}`,
      icon: !!made.querySelector("button > svg"),
      posts: made.querySelector<HTMLInputElement>("input[type=hidden]")?.value === value &&
        made.querySelector<HTMLInputElement>("input[type=hidden]")?.name === "three",
      twin: made.querySelectorAll("input").length,
      same: shape(made) === shape(rendered),
    };
  });
  check(
    token.template && token.added === 1 && token.cloned && token.text && token.remove && token.icon && token.posts &&
      token.twin === 1 && token.same,
    `forms: a picked token must be a clone of the template's, worded by data-label-remove (${say(token)})`,
  );
  // The hint bar's count is worded by the count's own labels.
  const counted = await cb.evaluate(async () => {
    const field = document.getElementById("cat-cb-1")!.closest<HTMLElement>("[data-combobox]")!;
    const input = field.querySelector<HTMLInputElement>("[role=combobox]")!;
    const count = field.querySelector<HTMLElement>(".combobox__count")!;
    const first = field.querySelector('[role="option"] .combobox__option-label')!.textContent!.trim();
    count.setAttribute("data-label-match-one", "{n} résultat");
    count.setAttribute("data-label-match-other", "{n} résultats");
    const type = async (text: string) => {
      input.focus();
      input.value = text;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      await new Promise((r) => setTimeout(r, 400));
      return count.textContent;
    };
    return { none: await type("zzzz"), one: await type(first) };
  });
  check(
    counted.none === "0 résultats" && counted.one === "1 résultat",
    `forms: the combobox count must use data-label-match-one / -other (${say(counted)})`,
  );
  const tag = await cb.evaluate(async () => {
    const field = document.getElementById("cat-tags")!.closest<HTMLElement>("[data-combobox]")!;
    const input = field.querySelector<HTMLInputElement>("[data-combobox-entry]")!;
    const blank = field.querySelector<HTMLTemplateElement>("template[data-combobox-token]")?.content
      .querySelector(".combobox__token");
    blank?.setAttribute("data-probe", "");
    const before = field.querySelectorAll(".combobox__field .combobox__token").length;
    input.focus();
    input.value = "labelled";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    await new Promise((r) => setTimeout(r, 200));
    const tokens = [...field.querySelectorAll<HTMLElement>(".combobox__field .combobox__token")];
    const made = tokens[tokens.length - 1];
    return {
      template: !!blank,
      added: tokens.length - before,
      cloned: !!made?.hasAttribute("data-probe"),
      text: made?.textContent?.trim(),
      remove: made?.querySelector("button")?.getAttribute("aria-label"),
      inputs: made?.querySelectorAll("input").length,
      value: made?.querySelector<HTMLInputElement>("input[type=hidden]")?.value,
    };
  });
  check(
    tag.template && tag.added === 1 && tag.cloned && tag.text === "labelled" && tag.remove === "Remove labelled" &&
      tag.inputs === 1 && tag.value === "labelled",
    `forms: a typed tag must be a clone of the template's token (${say(tag)})`,
  );
  await cb.close();

  /* ----------------------------------------------------------- Input */
  const field = await open("input");
  const counter = await field.evaluate(() => {
    const control = document.getElementById("cat-cnt-1") as HTMLInputElement;
    const live = document.querySelector<HTMLElement>('[data-counter-for="cat-cnt-1"]')!;
    const type = (text: string) => {
      control.value = text;
      control.dispatchEvent(new Event("input", { bubbles: true }));
      return live.textContent;
    };
    const plain = type("abc");
    live.setAttribute("data-label-counter", "{n} sur {max}");
    return { plain, worded: type("abcd") };
  });
  check(
    counter.plain === "3 / 40" && counter.worded === "4 sur 40",
    `forms: the counter must be worded by data-label-counter (${say(counter)})`,
  );
  await field.close();
}

/**
 * DataTable's opt-in features (2026-12-02): expandable detail rows, the
 * Columns menu and the filter row — each alone, together with selection,
 * the bulk bar and row actions, at 375px, and with scripting off.
 */
async function tableFeatures(group: string): Promise<void> {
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
 * The pieces added for the Brevily console (2026-10-04): column and cell
 * attributes, per-row selection, select-all, POST row actions, the
 * confirmation dialog, an open-on-arrival modal, a Select that never
 * blocks implicit submission, autosubmit, copy, counts, link tabs, the
 * collapsing breadcrumb and a clearable date-time. One block per page.
 */
async function consoleGaps(page: Page, group: string): Promise<void> {
  /** Record the form's submits instead of letting them navigate. */
  const trapSubmits = (selector: string) =>
    page.$eval(selector, (form) => {
      const w = globalThis as unknown as { __subs: string[] };
      w.__subs = [];
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const ev = e as SubmitEvent;
        w.__subs.push(
          `${(ev.submitter as HTMLButtonElement | null)?.textContent?.trim() ?? ""}|${
            new URLSearchParams(new FormData(form as HTMLFormElement) as unknown as Record<string, string>).toString()
          }`,
        );
      });
    });
  const submits = () => page.evaluate(() => (globalThis as unknown as { __subs: string[] }).__subs);
  const confirmOpen = () =>
    page.evaluate(() => {
      const d = document.querySelector("dialog[data-confirm-dialog]") as HTMLDialogElement;
      return {
        open: d.open,
        text: d.querySelector("[data-confirm-text]")!.textContent,
        ok: d.querySelector("[data-confirm-ok-text]")!.textContent,
        danger: d.querySelector("[data-confirm-ok]")!.classList.contains("btn--danger"),
      };
    });
  const clickIn = (selector: string) => page.$eval(selector, (el) => (el as HTMLElement).click());

  if (group === "forms") {
    // Required, nothing picked. A plain form: the browser's check reaches the
    // hidden native <select> it cannot focus — form.js takes the report over
    // and shows it on the visible field (it used to block with no message).
    const reqState = (id: string) =>
      page.evaluate((id) => {
        const ctl = document.getElementById(id)!;
        const host = ctl.closest(".form-field") ?? ctl.closest("[data-combobox]")!;
        return {
          error: host.querySelector(".form-field__error")?.textContent ?? null,
          invalid: ctl.getAttribute("aria-invalid"),
          red: ctl.closest("[data-combobox]")!.classList.contains("combobox--invalid"),
          focus: document.activeElement?.id,
          message: (ctl as HTMLInputElement).validationMessage ?? "",
        };
      }, id);
    await go(page, "select");
    await trapSubmits("#cat-req-plain");
    await page.$eval("#cat-req-plain", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await clickIn("#cat-req-plain-go");
    await pause();
    const plainBlocked = { subs: (await submits()).length, ...(await reqState("cat-req-plain-sel")) };
    await page.click("#cat-req-plain-sel");
    await pause();
    await clickIn("#cat-req-plain-sel-list [data-value=accra]");
    await pause();
    const plainFixed = await reqState("cat-req-plain-sel");
    await clickIn("#cat-req-plain-go");
    await pause();
    const plainSent = await submits();
    check(
      plainBlocked.subs === 0 && plainBlocked.error === "Please select an item in the list." &&
        plainBlocked.invalid === "true" && plainBlocked.red && plainBlocked.focus === "cat-req-plain-sel" &&
        plainFixed.error === null && plainFixed.invalid === null && !plainFixed.red &&
        plainSent.length === 1 && plainSent[0].endsWith("|city=accra"),
      `forms: required Select in a plain form (${JSON.stringify({ plainBlocked, plainFixed, plainSent })})`,
    );
    // Form({ validate }): reported with requiredMessage, cleared live by a search pick.
    await trapSubmits("#cat-req-val");
    await clickIn("#cat-req-val-go");
    await pause();
    const valBlocked = { subs: (await submits()).length, ...(await reqState("cat-req-val-sel")) };
    await page.keyboard.press("Space");
    await pause();
    await page.keyboard.type("ath");
    await page.keyboard.press("Enter");
    await pause();
    const valFixed = await reqState("cat-req-val-sel");
    await clickIn("#cat-req-val-go");
    await pause();
    const valSent = await submits();
    check(
      valBlocked.subs === 0 && valBlocked.error === "Choose the city you are based in." &&
        valBlocked.focus === "cat-req-val-sel" && valBlocked.red && valFixed.error === null &&
        valFixed.focus === "cat-req-val-sel" && valSent.length === 1 && valSent[0].endsWith("|city=athens"),
      `forms: required Select in Form({ validate }) (${JSON.stringify({ valBlocked, valFixed, valSent })})`,
    );

    await go(page, "combobox");
    // Required Combobox, single and multi: typed text is not a pick; removing
    // the last token makes the multi invalid again.
    await trapSubmits("#cat-req-cb");
    await page.$eval("#cat-req-cb", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await page.focus("#cat-req-cb-one");
    await page.keyboard.type("Acc");
    await page.keyboard.press("Escape");
    await clickIn("#cat-req-cb-go");
    await pause();
    const cbBlocked = {
      subs: (await submits()).length,
      one: await reqState("cat-req-cb-one"),
      many: await reqState("cat-req-cb-many"),
    };
    await clickIn("#cat-req-cb-one-list [data-value=accra]");
    await clickIn("#cat-req-cb-many-list [data-value=amsterdam]");
    await pause();
    const cbFixed = { one: await reqState("cat-req-cb-one"), many: await reqState("cat-req-cb-many") };
    await clickIn("#cat-req-cb [data-combobox-remove=amsterdam]");
    await pause();
    const cbEmptied = await reqState("cat-req-cb-many");
    await clickIn("#cat-req-cb-many-list [data-value=athens]");
    await page.keyboard.press("Escape");
    await clickIn("#cat-req-cb-go");
    await pause();
    const cbSent = await submits();
    check(
      cbBlocked.subs === 0 && cbBlocked.one.error === "Please select an item in the list." &&
        cbBlocked.one.focus === "cat-req-cb-one" && cbBlocked.one.red &&
        cbBlocked.many.error === "Add at least one region." && cbBlocked.many.invalid === "true" &&
        cbFixed.one.error === null && cbFixed.many.error === null && !cbFixed.many.red &&
        cbEmptied.error === "Add at least one region." && cbSent.length === 1 &&
        cbSent[0].endsWith("|owner=accra&regions=athens"),
      `forms: required Combobox single + multi (${JSON.stringify({ cbBlocked, cbFixed, cbEmptied, cbSent })})`,
    );
    // A plain form: the browser's own bubble, on the visible input.
    await trapSubmits("#cat-req-cb-plain");
    await clickIn("#cat-req-cb-plain-go");
    await pause();
    const cbPlain = { subs: (await submits()).length, ...(await reqState("cat-req-cb-plain-many")) };
    await clickIn("#cat-req-cb-plain-many-list [data-value=auckland]");
    await page.keyboard.press("Escape");
    await clickIn("#cat-req-cb-plain-go");
    await pause();
    const cbPlainSent = await submits();
    check(
      cbPlain.subs === 0 && cbPlain.message === "Please select at least one item." &&
        cbPlain.focus === "cat-req-cb-plain-many" && cbPlainSent.length === 1 &&
        cbPlainSent[0].endsWith("|regions=auckland"),
      `forms: required multi Combobox in a plain form (${JSON.stringify({ cbPlain, cbPlainSent })})`,
    );
    // A multi list says so to a screen reader; a single one does not.
    const multiselectable = await page.evaluate(() => ({
      many: document.getElementById("cat-req-cb-many-list")?.getAttribute("aria-multiselectable"),
      one: document.getElementById("cat-req-cb-one-list")?.getAttribute("aria-multiselectable"),
    }));
    check(
      multiselectable.many === "true" && multiselectable.one === null,
      `forms: multi Combobox listbox is aria-multiselectable (${JSON.stringify(multiselectable)})`,
    );

    // hideSelected: a pick keeps its row while the list is open, leaves it on
    // the next open; a search that finds only picks says so; removing a
    // token brings the option back.
    const cbList = (id: string) =>
      page.evaluate((id) => {
        const root = document.getElementById(id)!.closest("[data-combobox]")!;
        const list = document.getElementById(`${id}-list`)!;
        const seen = (el: Element | null) => !!el && (el as HTMLElement).offsetParent !== null;
        return {
          open: !list.hidden,
          rows: Array.from(list.querySelectorAll('[role="option"]:not(.combobox__empty)')).filter(seen).map((o) =>
            o.getAttribute("data-value")
          ),
          empty: seen(list.querySelector(".combobox__empty:not([data-combobox-note])")),
          note: seen(list.querySelector("[data-combobox-note]"))
            ? list.querySelector("[data-combobox-note]")!.textContent
            : null,
          tokens: Array.from(root.querySelectorAll(".combobox__token")).map((t) => t.textContent!.trim()),
          caret: !!root.querySelector(".combobox__caret"),
          value: (document.getElementById(id) as HTMLInputElement).value,
        };
      }, id);
    await page.$eval("#cat-cb-hide", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await page.focus("#cat-cb-hide");
    await pause();
    const hideFirst = await cbList("cat-cb-hide");
    await clickIn("#cat-cb-hide-list [data-value=amsterdam]");
    await pause();
    const hidePicked = await cbList("cat-cb-hide");
    await page.keyboard.press("Escape");
    await clickIn("#cat-cb-hide");
    await pause();
    const hideReopen = await cbList("cat-cb-hide");
    await page.keyboard.type("acc");
    await pause();
    const hideOnlyPicks = await cbList("cat-cb-hide");
    await page.$eval("#cat-cb-hide", (el) => {
      (el as HTMLInputElement).value = "";
    });
    await page.keyboard.type("zzz");
    await pause();
    const hideNone = await cbList("cat-cb-hide");
    await page.$eval("#cat-cb-hide", (el) => {
      (el as HTMLInputElement).value = "";
    });
    await page.keyboard.type("a");
    await page.$eval(
      "#cat-cb-hide-list",
      (list) => (list.closest("[data-combobox]")!.querySelector("[data-combobox-remove=accra]") as HTMLElement).click(),
    );
    await pause();
    const hideRemoved = await cbList("cat-cb-hide");
    await page.keyboard.press("Escape");
    check(
      hideFirst.open && !hideFirst.rows.includes("accra") && hideFirst.rows.length === 5 &&
        hidePicked.rows.includes("amsterdam") && hidePicked.rows.length === 5 &&
        hidePicked.tokens.join() === "Accra,Amsterdam" &&
        hideReopen.open && !hideReopen.rows.includes("amsterdam") && hideReopen.rows.length === 4 &&
        hideOnlyPicks.rows.length === 0 && hideOnlyPicks.note === "Already selected." && !hideOnlyPicks.empty &&
        hideNone.rows.length === 0 && hideNone.note === null && hideNone.empty &&
        hideRemoved.rows.includes("accra") && hideRemoved.tokens.join() === "Amsterdam",
      `forms: multi Combobox hides picks on reopen (${
        JSON.stringify({ hideFirst, hidePicked, hideReopen, hideOnlyPicks, hideNone, hideRemoved })
      })`,
    );

    // openOn: "type" + minChars: 2 — shut on focus, click and ArrowDown;
    // opens from two characters, shuts below them; a pick clears and shuts.
    await page.$eval("#cat-cb-type", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await page.focus("#cat-cb-type");
    await clickIn("#cat-cb-type");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.type("a");
    await pause();
    const typeShort = await cbList("cat-cb-type");
    await page.keyboard.type("m");
    await pause();
    const typeOpen = await cbList("cat-cb-type");
    await page.keyboard.press("Backspace");
    await pause();
    const typeBack = await cbList("cat-cb-type");
    await page.keyboard.type("ms");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await pause();
    const typePicked = await cbList("cat-cb-type");
    const typeFocus = await page.evaluate(() => document.activeElement?.id);
    check(
      !typeShort.open && !typeShort.caret && typeOpen.open && typeOpen.rows.join() === "amsterdam" && !typeBack.open &&
        !typePicked.open && typePicked.tokens.join() === "Amsterdam" && typePicked.value === "" &&
        typeFocus === "cat-cb-type",
      `forms: Combobox openOn "type" (${JSON.stringify({ typeShort, typeOpen, typeBack, typePicked, typeFocus })})`,
    );

    // caret: false, total, selectedOptions.
    const cbExtras = await page.evaluate(() => ({
      caretHide: !!document.querySelector("#cat-cb-hide-list")?.closest("[data-combobox]")?.querySelector(
        ".combobox__caret",
      ),
      caretOff: !!document.querySelector("#cat-cb-nocaret-list")?.closest("[data-combobox]")?.querySelector(
        ".combobox__caret",
      ),
      more: document.querySelector("#cat-cb-total-list .combobox__more")?.textContent,
      count: document.querySelector("#cat-cb-total-list .combobox__count")?.textContent,
      tokens: Array.from(
        document.querySelector("#cat-cb-selopts-list")!.closest("[data-combobox]")!.querySelectorAll(
          ".combobox__token",
        ),
      ).map((t) => t.textContent!.trim()),
    }));
    check(
      cbExtras.caretHide && !cbExtras.caretOff && cbExtras.more === "Showing 5 of 9,812. Keep typing to narrow." &&
        cbExtras.count === "9,812 matches" && cbExtras.tokens.join() === "Grace Hopper,Accra",
      `forms: Combobox caret / total / selectedOptions (${JSON.stringify(cbExtras)})`,
    );

    await go(page, "form");
    // A Select's control is a button: Enter in the search box beside it submits.
    await trapSubmits("#cat-autosubmit");
    await page.$eval("#cat-autosubmit input[type=search]", (el) => el.scrollIntoView({ block: "center" }));
    await page.click("#cat-autosubmit input[type=search]");
    await page.keyboard.type("north");
    await pause();
    const typed = (await submits()).length;
    await page.keyboard.press("Enter");
    await pause();
    const afterEnter = (await submits()).length;
    check(
      typed === 0 && afterEnter === 1,
      `forms: autosubmit fired on typing (${typed}) or Enter did not submit beside a Select (${afterEnter})`,
    );
    // A pick and a radio each submit once.
    await page.click("#cat-autosubmit-status");
    await pause();
    await page.click('#cat-autosubmit-status-list [data-value="active"]');
    await pause();
    await clickIn("#cat-autosubmit-range-1");
    await pause();
    const subs = await submits();
    check(
      subs.length === 3 && subs[1].includes("status=active") && subs[2].includes("range=30d"),
      `forms: autosubmit on a Select pick / Segmented change (${JSON.stringify(subs)})`,
    );

    await go(page, "select");
    // The Select button: Space opens, arrows move, Enter picks and keeps focus.
    await page.$eval("#cat-sel", (el) => el.scrollIntoView({ block: "center" }));
    await page.focus("#cat-sel");
    await page.keyboard.press("Space");
    await pause();
    const opened = await page.$eval("#cat-sel-list", (el) => !el.hasAttribute("hidden"));
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await pause();
    const keyed = await page.evaluate(() => ({
      text: document.getElementById("cat-sel")!.textContent!.trim(),
      native: (document.getElementById("cat-sel-native") as HTMLSelectElement).value,
      closed: document.getElementById("cat-sel-list")!.hasAttribute("hidden"),
      focus: document.activeElement?.id,
      tag: document.getElementById("cat-sel")!.tagName,
    }));
    check(
      opened && keyed.tag === "BUTTON" && keyed.closed && keyed.focus === "cat-sel" && keyed.native !== "",
      `forms: select button keyboard (opened ${opened}, ${JSON.stringify(keyed)})`,
    );

    await go(page, "combobox");
    // Combobox({ hints: false })
    await page.$eval("#cat-cb-nohints", (el) => el.scrollIntoView({ block: "center" }));
    await page.click("#cat-cb-nohints");
    await pause();
    const hints = await page.$eval(
      "#cat-cb-nohints-list",
      (el) => ({
        open: !el.hasAttribute("hidden"),
        hints: getComputedStyle(el.querySelector(".combobox__hints")!).display,
      }),
    );
    check(
      hints.open && hints.hints === "none",
      `forms: combobox hints: false still shows the bar (${JSON.stringify(hints)})`,
    );
    await page.keyboard.press("Escape");

    await go(page, "datetimepicker");
    // DateTimePicker({ clearable })
    const clearBefore = await page.$eval(
      "#dtp-clear [data-datetime-clear]",
      (el) => (el as HTMLElement).offsetParent !== null,
    );
    await clickIn("#dtp-clear [data-datetime-clear]");
    await pause();
    const cleared = await page.$eval("#dtp-clear", (el) => ({
      whole: (el.querySelector("[data-datetime-value]") as HTMLInputElement).value,
      date: (el.querySelector("[data-datepicker-start]") as HTMLInputElement).value,
      button: (el.querySelector("[data-datetime-clear]") as HTMLElement).hidden,
    }));
    check(
      clearBefore && cleared.whole === "" && cleared.date === "" && cleared.button,
      `forms: datetimepicker Clear (${clearBefore}, ${JSON.stringify(cleared)})`,
    );

    await go(page, "segmented");
    // A Segmented in a dialog that was closed at load is placed when it opens.
    await page.$eval('[data-modal-open="#cat-seg-dialog"]', (el) => (el as HTMLElement).click());
    await pause(400);
    const segWidth = await page.$eval(
      "#cat-seg-in-dialog",
      (el) => parseFloat((el as HTMLElement).style.getPropertyValue("--segmented-w") || "0"),
    );
    check(segWidth > 20, `forms: segmented in a dialog not measured when opened (--segmented-w ${segWidth})`);
    await page.$eval("#cat-seg-dialog [data-modal-close]", (el) => (el as HTMLElement).click());
    await pause();

    await go(page, "combobox");
    // Combobox({ loadOnFocus }): the first focus fetches once.
    await page.$eval("#cat-cb-focus", (el) => el.scrollIntoView({ block: "center" }));
    await page.focus("#cat-cb-focus");
    await pause();
    const focusLoad = await page.$eval("#cat-cb-focus", (el) => ({
      attr: el.hasAttribute("data-combobox-load-on-focus"),
      loaded: el.hasAttribute("data-combobox-loaded"),
      open: !document.getElementById("cat-cb-focus-list")!.hasAttribute("hidden"),
    }));
    check(
      focusLoad.attr && focusLoad.loaded && focusLoad.open,
      `forms: combobox loadOnFocus (${JSON.stringify(focusLoad)})`,
    );
    await page.keyboard.press("Escape");

    await go(page, "segmented");
    // Segmented counts
    const counts = await page.$$eval(
      "#cat-seg-count .segmented__count",
      (els) =>
        els.map((e) => `${e.textContent?.trim()}${e.classList.contains("segmented__count--alert") ? "!" : ""}`).join(),
    );
    check(counts === "48.2k,120,3!,0!", `forms: segmented counts (${counts})`);
    const countTitle = await page.$eval("#cat-seg-count .segmented__count", (e) => e.getAttribute("title"));
    check(countTitle === "48,213", `forms: segmented countTitle (${countTitle})`);
  }

  if (group === "data") {
    await go(page, "data-table");
    // A phone: responsive "cards" lays each row out as a labelled card, the
    // eight-page pagination folds to prev · "Page 2 of 8" · next, and the
    // page never scrolls sideways.
    {
      const phone = await browser.newPage();
      await phone.setViewport({ width: 375, height: 800 });
      await phone.goto(page.url(), { waitUntil: "networkidle0", timeout: 30000 });
      const cards = await phone.evaluate(() => {
        const t = document.getElementById("cat-dt-cards")!;
        const row = t.querySelector("tbody tr.data-table__row") as HTMLElement;
        const status = row.querySelector("td[data-label='Status']") as HTMLElement;
        // Chrome reports `attr(data-label)` as the computed content; "none" means no label drawn.
        const label = getComputedStyle(status, "::before").content;
        const thead = t.querySelector("thead")!.getBoundingClientRect();
        const pag = t.querySelector(".pagination")!;
        const visiblePages = [...pag.querySelectorAll(".pagination__item--page")].filter((li) =>
          (li as HTMLElement).offsetParent !== null
        ).length;
        const statusText = pag.querySelector(".pagination__status") as HTMLElement | null;
        return {
          rowHeight: row.getBoundingClientRect().height,
          display: getComputedStyle(row).display,
          label,
          theadHidden: thead.width <= 1,
          visiblePages,
          status: statusText && statusText.offsetParent !== null ? statusText.textContent : "",
          overflow: document.documentElement.scrollWidth - innerWidth,
        };
      });
      check(
        cards.rowHeight > 60 && cards.display === "grid" && cards.label !== "none" && cards.label !== "" &&
          cards.theadHidden,
        `data@375: responsive cards (${JSON.stringify(cards)})`,
      );
      check(
        cards.visiblePages === 0 && cards.status === "Page 2 of 8",
        `data@375: pagination folds to a status (${JSON.stringify(cards)})`,
      );
      check(cards.overflow <= 0, `data@375: page is ${cards.overflow}px wider than the viewport`);
      await phone.close();
    }

    const adv = await page.evaluate(() => {
      const t = document.getElementById("cat-dt-adv")!;
      return {
        head: !!t.querySelector('th[data-col="name"]'),
        cell: !!t.querySelector('td[data-card="primary"][title="Account Northwind"]'),
        merged: !!t.querySelector("td.cat-dt-status[data-card=badge]"),
        boxes: [...t.querySelectorAll("tbody tr")].map((r) => !!r.querySelector("[data-select-row]")).join(),
        lock: !!t.querySelector(
          'form[method=post][action="?lock"][data-action="?lock"][data-target="#cat-dt-adv"] input[name=_csrf][value=demo-token]',
        ),
        del: !!t.querySelector('form[action="?delete"]:not([data-action]) button[data-confirm="Delete Northwind?"]'),
        // data-confirm given through attrs, with no confirm prop, is kept.
        viaAttrs: !!t.querySelector('form[action="?archive"] button[data-confirm="Archive Northwind?"]'),
        none: !document.querySelector("#cat-dt-none .data-table__select, #cat-dt-none [data-bulk-bar]"),
      };
    });
    check(
      adv.head && adv.cell && adv.merged && adv.boxes === "true,false,true" && adv.lock && adv.del && adv.viaAttrs &&
        adv.none,
      `data: column attrs / rowSelectable / POST row actions (${JSON.stringify(adv)})`,
    );

    // Select all N
    await page.$eval("#cat-dt-adv", (el) => el.scrollIntoView({ block: "center" }));
    await clickIn("#cat-dt-adv [data-select-all]");
    await pause();
    const bar = () =>
      page.$eval("#cat-dt-adv", (t) => ({
        count: t.querySelector("[data-bulk-count]")!.textContent,
        offer: (t.querySelector("[data-bulk-select-all]") as HTMLElement).hidden
          ? ""
          : t.querySelector("[data-bulk-select-all]")!.textContent,
        all: (t.querySelector("[data-bulk-all]") as HTMLInputElement).value,
      }));
    const ticked = await bar();
    await clickIn("#cat-dt-adv [data-bulk-select-all]");
    await pause();
    const taken = await bar();
    await clickIn("#cat-dt-adv [data-select-row][value='1']");
    await pause();
    const dropped = await bar();
    check(
      ticked.count === "2 accounts selected" && ticked.offer === "Select all 240" && ticked.all === "" &&
        taken.count === "All 240 selected" && taken.offer === "Clear selection" && taken.all === "1" &&
        dropped.count === "1 account selected" && dropped.offer === "" && dropped.all === "",
      `data: select all (${JSON.stringify({ ticked, taken, dropped })})`,
    );
    await clickIn("#cat-dt-adv [data-select-row][value='3']");

    // A confirmed row action: Cancel drops it, Confirm submits with the same button.
    await trapSubmits("#cat-dt-adv-1-strip form[action='?delete']");
    await clickIn("[data-row-actions='#cat-dt-adv-1-strip']");
    await pause(400);
    await clickIn("#cat-dt-adv-1-strip form[action='?delete'] button");
    await pause();
    const asked = await confirmOpen();
    await clickIn("dialog[data-confirm-dialog] [data-modal-close]");
    await pause();
    const afterCancel = (await submits()).length;
    await clickIn("#cat-dt-adv-1-strip form[action='?delete'] button");
    await pause();
    await clickIn("dialog[data-confirm-dialog] [data-confirm-ok]");
    await pause();
    const sent = await submits();
    check(
      asked.open && asked.text === "Delete Northwind?" && asked.danger && afterCancel === 0 &&
        sent.length === 1 && sent[0].startsWith("Delete|") && sent[0].includes("_csrf=demo-token") &&
        sent[0].includes("id=1"),
      `data: confirmed POST row action (${JSON.stringify({ asked, afterCancel, sent })})`,
    );
    await page.keyboard.press("Escape");

    // Lists in a DataTable toolbar open over the sticky header, unclipped.
    for (const id of ["cat-dt-tools-status", "cat-dt-tools-owner"]) {
      await page.$eval(`#${id}`, (el) => el.scrollIntoView({ block: "center" }));
      await page.click(`#${id}`);
      await pause();
      const over = await page.$eval(`#${id}-list`, (list) => {
        const head = list.closest(".data-table")!.querySelector("thead")!.getBoundingClientRect();
        const r = list.getBoundingClientRect();
        const y = Math.max(r.top + 4, head.top + 4);
        const hit = document.elementFromPoint(r.left + 12, y);
        return { open: !list.hasAttribute("hidden"), over: r.bottom > head.top, top: !!hit && list.contains(hit) };
      });
      check(over.open && over.over && over.top, `data: ${id} list hidden under the table (${JSON.stringify(over)})`);
      await page.keyboard.press("Escape");
      await page.click("h1");
    }

    const grouped = await page.$eval("#cat-dt-groups", (t) => ({
      headings: [...t.querySelectorAll("tr.data-table__group > th")].map((th) =>
        `${th.textContent}:${th.getAttribute("colspan")}:${getComputedStyle(th).position}`
      ).join(),
      muted: t.querySelectorAll("tr.data-table__row.cat-row-muted[data-status=Paused][data-row-key='2']").length,
      rows: t.querySelectorAll("tr.data-table__row").length,
    }));
    check(
      grouped.headings === "Active:3:static,Paused:3:static,Active:3:static" && grouped.muted === 1 &&
        grouped.rows === 3,
      `data: rowGroup / rowAttrs (${JSON.stringify(grouped)})`,
    );
    await go(page, "avatar");
    const avatar = await page.evaluate(() => ({
      icon: !!document.querySelector("#cat-avatar-icon.avatar.avatar--sm.cat-av > svg"),
      group: !!document.querySelector(".avatar-group.cat-avg"),
    }));
    check(avatar.icon && avatar.group, `data: avatar markup initials / class merge (${JSON.stringify(avatar)})`);

    await go(page, "timeline");
    const tl = await page.evaluate(() => ({
      tones: document.querySelectorAll("#cat-tl-tones .timeline__item--danger .timeline__marker svg").length,
      text: !!document.querySelector("#cat-tl-tones .timeline__text"),
      tlAttrs: !!document.querySelector(
        "ol#cat-tl-tones.timeline.cat-tl[data-kind=tones] > li.timeline__item.cat-tl-danger",
      ),
    }));
    await go(page, "empty");
    const misc = {
      ...tl,
      ...(await page.evaluate(() => ({
        ownIcon: !!document.querySelector(".empty__icon > .cat-own-icon"),
        emptyHtml: !!document.querySelector("#cat-empty-details .empty__text strong"),
        details: !!document.querySelector("#cat-empty-details .empty__text + .empty__details .badge"),
      }))),
    };
    check(
      misc.tones === 1 && misc.text && misc.ownIcon && misc.tlAttrs && misc.emptyHtml && misc.details,
      `data: timeline tones+attrs / empty Html icon, text, details (${JSON.stringify(misc)})`,
    );
  }

  if (group === "feedback") {
    await go(page, "alert");
    const roles = await page.$$eval(
      "#cat-alert-roles > .alert",
      (els) => els.map((e) => e.getAttribute("role")).join(),
    );
    check(roles === "status,alert,alert,,note", `feedback: alert roles by variant / override / none / note (${roles})`);
    const slots = await page.$eval("#cat-alert-slots", (box) => {
      const [deadline, billing, prose] = [...box.querySelectorAll(":scope > .alert")];
      const body = deadline.querySelector(".alert__body")!.getBoundingClientRect();
      const aside = deadline.querySelector(".alert__aside")!.getBoundingClientRect();
      return {
        beside: aside.left >= body.right - 1 && aside.top < body.bottom,
        badge: !!deadline.querySelector(".alert__aside > .badge"),
        link: !!billing.querySelector(".alert__aside > a"),
        bodyAttrs: !!billing.querySelector(".alert__body.cat-alert-body[data-kind=billing]"),
        prose: prose.querySelector(".alert__text")?.tagName,
      };
    });
    check(
      slots.beside && slots.badge && slots.link && slots.bodyAttrs && slots.prose === "P",
      `feedback: alert aside / bodyAttrs / textTag (${JSON.stringify(slots)})`,
    );
    // On a phone an aside holding an action wraps under the text; a badge stays beside it.
    await page.setViewport({ width: 375, height: 800 });
    await pause(200);
    const phone = await page.$eval("#cat-alert-slots", (box) => {
      const [deadline, billing] = [...box.querySelectorAll(":scope > .alert")];
      const pos = (alert: Element) => {
        const body = alert.querySelector(".alert__body")!.getBoundingClientRect();
        const aside = alert.querySelector(".alert__aside")!.getBoundingClientRect();
        const icon = alert.querySelector(".alert__icon")?.getBoundingClientRect();
        return {
          under: aside.top >= body.bottom - 1,
          beside: aside.left >= body.right - 1,
          // A long body stays beside the icon (it used to wrap under it) and the
          // wrapped action lines up with the text.
          bodyBesideIcon: !icon || (body.left >= icon.right - 1 && body.top < icon.bottom),
          alignedWithText: Math.abs(aside.left - body.left) <= 2,
        };
      };
      // icon: false + a theme ::before icon: the token alone lines the action up with the text.
      const before = box.querySelector(".cat-alert-before-icon")!;
      const beforeBody = before.querySelector(".alert__body")!.getBoundingClientRect();
      const beforeAside = before.querySelector(".alert__aside")!.getBoundingClientRect();
      const beforeIcon = {
        under: beforeAside.top >= beforeBody.bottom - 1,
        alignedWithText: Math.abs(beforeAside.left - beforeBody.left) <= 2,
      };
      return {
        link: pos(billing),
        badge: pos(deadline),
        beforeIcon,
        overflow: document.documentElement.scrollWidth - innerWidth,
      };
    });
    await page.setViewport({ width: 1280, height: 900 });
    await pause(200);
    check(
      phone.link.under && phone.link.bodyBesideIcon && phone.link.alignedWithText && phone.badge.beside &&
        phone.badge.bodyBesideIcon && phone.beforeIcon.under && phone.beforeIcon.alignedWithText &&
        phone.overflow <= 0,
      `feedback: alert aside on a phone (${JSON.stringify(phone)})`,
    );

    await go(page, "modal");
    // A modal rendered with `open` opens when a swap brings it in.
    await clickIn("#cat-modal-open-trigger");
    await pause();
    const auto = await page.$eval("#cat-modal-open", (d) => (d as HTMLDialogElement).open && d.matches(":modal"));
    check(auto, "feedback: Modal({ open }) did not open when swapped in");
    await clickIn("#cat-modal-open [data-modal-close]");
    await pause();

    // data-confirm on a link: Cancel stays, Confirm follows it.
    await clickIn("#cat-confirm a[data-confirm]");
    await pause();
    const link = await confirmOpen();
    await page.keyboard.press("Escape");
    await pause();
    const stayed = await page.evaluate(() => location.hash);
    await clickIn("#cat-confirm a[data-confirm]");
    await pause();
    await clickIn("dialog[data-confirm-dialog] [data-confirm-ok]");
    await pause();
    const went = await page.evaluate(() => location.hash);
    // A danger button names its own OK.
    await clickIn("#cat-confirm-del");
    await pause();
    const del = await confirmOpen();
    await clickIn("dialog[data-confirm-dialog] [data-modal-close]");
    await pause();
    // A submit button: the replay carries the same submitter.
    await trapSubmits("#cat-confirm-form");
    await clickIn("#cat-confirm-form button");
    await pause();
    await clickIn("dialog[data-confirm-dialog] [data-confirm-ok]");
    await pause();
    const sent = await submits();
    check(
      // OK repeats the trigger's own words unless data-confirm-label words it.
      link.open && link.text === "Leave this page?" && !link.danger && link.ok === "Leave (link)" &&
        stayed !== "#cat-confirmed" && went === "#cat-confirmed" &&
        del.text === "Delete it for good?" && del.ok === "Delete" && del.danger &&
        sent.length === 1 && sent[0].startsWith("Send (submit)|"),
      `feedback: data-confirm (${JSON.stringify({ link, stayed, went, del, sent })})`,
    );
    await page.evaluate(() => history.replaceState(null, "", location.pathname));
  }

  if (group === "actions") {
    await go(page, "dropdown");
    // A long Dropdown: capped and scrolling, search focused on open, a parent
    // kept (and its sublist opened) for a matching child, restored on close.
    await page.$eval("#cat-dd-long", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await page.click("#cat-dd-long .dropdown__trigger");
    await pause();
    const ddOpen = await page.evaluate(() => {
      const panel = document.getElementById("cat-dd-long-panel")!;
      const body = panel.querySelector(".dropdown__body")!;
      const cap = parseFloat(getComputedStyle(panel).maxHeight);
      const search = document.getElementById("cat-dd-long-search") as HTMLInputElement;
      return {
        capped: cap > 0 && panel.getBoundingClientRect().height <= cap + 1,
        scrolls: body.scrollHeight > body.clientHeight,
        focus: document.activeElement?.id,
        formless: search.form === null && !search.name,
      };
    });
    await page.keyboard.type("holm");
    await pause();
    const ddFiltered = await page.evaluate(() => {
      const panel = document.getElementById("cat-dd-long-panel")!;
      const shown = [...panel.querySelectorAll(".dropdown__body li")].filter((li) => li.getClientRects().length)
        .map((li) =>
          li.querySelector(":scope > a .menu__link-label, :scope > button .menu__link-label")!.textContent!.trim()
        );
      const parent = panel.querySelector("[data-toggle='#cat-dd-long-menu-sub-0']")!;
      return { shown: shown.join(), expanded: parent.getAttribute("aria-expanded") };
    });
    await page.keyboard.press("ArrowDown");
    const firstItem = await page.evaluate(() =>
      document.activeElement?.querySelector(".menu__link-label")?.textContent?.trim()
    );
    await page.focus("#cat-dd-long-search");
    await page.$eval("#cat-dd-long-search", (el) => ((el as HTMLInputElement).value = ""));
    await page.keyboard.type("xyz");
    await pause();
    const ddEmpty = await page.$eval(
      "#cat-dd-long-panel [data-dropdown-empty]",
      (el) => (el as HTMLElement).hidden ? null : el.textContent,
    );
    await page.keyboard.press("Escape");
    await pause();
    const ddClosed = await page.evaluate(() => ({
      closed: document.getElementById("cat-dd-long-panel")!.hidden,
      focus: document.activeElement?.closest(".dropdown")?.id,
      search: (document.getElementById("cat-dd-long-search") as HTMLInputElement).value,
      sublist: (document.getElementById("cat-dd-long-menu-sub-0") as HTMLElement).hidden,
      allBack: [...document.querySelectorAll("#cat-dd-long-panel li")].every((li) => !(li as HTMLElement).hidden),
    }));
    check(
      ddOpen.capped && ddOpen.scrolls && ddOpen.focus === "cat-dd-long-search" && ddOpen.formless &&
        ddFiltered.shown === "Nordics,Stockholm,Stockholm" && ddFiltered.expanded === "true" &&
        firstItem === "Nordics" && ddEmpty === "No city matches." && ddClosed.closed &&
        ddClosed.focus === "cat-dd-long" && ddClosed.search === "" && ddClosed.sublist && ddClosed.allBack,
      `actions: long searchable dropdown (${JSON.stringify({ ddOpen, ddFiltered, firstItem, ddEmpty, ddClosed })})`,
    );
    const noSearch = await page.$eval("#cat-dd-plain", (el) => !el.querySelector("[data-dropdown-search]"));
    check(noSearch, "actions: Dropdown({ searchable: false }) still renders a search box");

    await go(page, "button");
    await page.evaluate(() => {
      const w = globalThis as unknown as { __copied?: string };
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText: (t: string) => ((w.__copied = t), Promise.resolve()) },
      });
    });
    await clickIn("#cat-copy");
    await pause();
    const copy = await page.evaluate(() => ({
      text: (globalThis as unknown as { __copied?: string }).__copied,
      marked: document.getElementById("cat-copy")!.hasAttribute("data-copied"),
      shows: getComputedStyle(document.querySelector("#cat-copy .btn__copy-done")!).visibility === "visible",
    }));
    check(
      copy.text === "https://go.acme.com/spring" && copy.marked && copy.shows,
      `actions: CopyButton (${JSON.stringify(copy)})`,
    );
    await clickIn("#cat-copy-icon");
    await pause();
    const iconOnly = await page.evaluate(() => {
      const b = document.getElementById("cat-copy-icon")!;
      return {
        text: (globalThis as unknown as { __copied?: string }).__copied,
        name: b.getAttribute("aria-label"),
        visibleText: b.textContent!.trim(),
        icon: b.classList.contains("btn--icon"),
        check: getComputedStyle(b.querySelector(".btn__tick")!).display !== "none",
      };
    });
    check(
      iconOnly.text === "brv_ak_7f2c" && iconOnly.name === "Copy key id" && iconOnly.visibleText === "" &&
        iconOnly.icon && iconOnly.check,
      `actions: icon-only CopyButton (${JSON.stringify(iconOnly)})`,
    );
  }

  if (group === "cards") {
    await go(page, "tabs");
    await clickIn("#cat-tablinks a:nth-child(2)");
    await pause();
    const tabs = await page.evaluate(() => ({
      current: document.querySelector("#cat-tablinks [aria-current=page]")?.textContent?.trim(),
      selected: document.querySelectorAll("#cat-tablinks [aria-selected]").length,
      tabTitle: document.querySelector("#cat-tablinks .tabs__count")?.getAttribute("title"),
      tabList: !!document.querySelector("#cat-tablinks > .tabs__list.cat-tablinks-list[data-kind=links]"),
    }));
    await go(page, "wizard");
    const wizard = await page.evaluate(() => ({
      stepsOnly: !document.querySelector("#cat-wz-steps .wizard__content") &&
        document.querySelector("#cat-wz-steps")!.classList.contains("wizard--steps-only"),
      wizard: (() => {
        const ol = document.querySelector("#cat-wz-steps ol")!;
        return `${ol.getAttribute("aria-label")}|${ol.classList.contains("cat-wz-list")}|${
          ol.querySelector("[aria-current=step] .wizard__step-label")?.textContent?.trim()
        }|${ol.querySelector(".wizard__step--done .sr-only")?.textContent}`;
      })(),
    }));
    // The page's own header is level 1; the catalogued level-2 one sits in a case.
    await go(page, "page-header");
    const header = await page.evaluate(() => ({
      sub: !!document.querySelector(".cat-case .page-header--sub h2.page-header__title"),
      badge: !!document.querySelector(".cat-case .page-header--sub .page-header__title-row .badge"),
    }));
    const cards = { ...tabs, ...wizard, ...header };
    check(
      cards.current === "Clicks" && cards.selected === 0 && cards.stepsOnly && cards.sub && cards.badge &&
        cards.tabTitle === "1,204" && cards.tabList && cards.wizard === "Import steps|true|Columns|Done: ",
      `cards: TabLinks / Wizard steps-only / PageHeader level 2 (${JSON.stringify(cards)})`,
    );
  }

  if (group === "navigation") {
    await go(page, "breadcrumb");
    const folded = await page.$eval("#cat-bc-fold", (box) => ({
      more: getComputedStyle(box.querySelector(".breadcrumb__more")!).display,
      mids: [...box.querySelectorAll(".breadcrumb__item--mid")].map((e) => getComputedStyle(e).display).join(),
      overflow: box.scrollWidth - box.clientWidth,
    }));
    await page.$eval("#cat-bc-fold", (el) => el.scrollIntoView({ block: "center" }));
    await page.click("#cat-bc-fold summary");
    await pause();
    const menu = await page.$$eval(
      "#cat-bc-fold .breadcrumb__menu-link",
      (els) => els.filter((e) => (e as HTMLElement).offsetParent !== null).map((e) => e.textContent).join("|"),
    );
    check(
      folded.more === "flex" && folded.mids === "none,none" && folded.overflow <= 0 &&
        menu === "Settings|Groups & permissions",
      `navigation: breadcrumb collapse (${JSON.stringify({ ...folded, menu })})`,
    );
  }
}

/**
 * The forms batch: Repeater, FileInput, ChoiceCard and Choice's hint /
 * error / indeterminate / select-all. Each on its own page, with script
 * and without, at 1280 and 375, and inside `Form({ validate })`.
 */
async function formsBatch(group: string): Promise<void> {
  if (group !== "forms") return;
  const open = async (name: string, width = 1280, js = true) => {
    const p = await browser.newPage();
    await p.setJavaScriptEnabled(js);
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width, height: 900 });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (forms batch): pageerror: ${e}`));
    p.on("console", (m) => {
      if (m.type() === "error" && !isNetworkNoise(m)) fail(`${fileOf(name)} (forms batch): console: ${m.text()}`);
    });
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };
  const show = (p: Page, selector: string) =>
    p.$eval(selector, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  const overflow = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  const json = JSON.stringify;
  // A step that cannot run (a row that never appeared, a button that never
  // showed) is reported like any failed check, and the other sections go on.
  const section = async (name: string, run: () => Promise<void>) => {
    try {
      await run();
    } catch (error) {
      fail(`${name}: the forms batch could not finish: ${error instanceof Error ? error.message : error}`);
    }
  };

  /* ---------------------------------------------- the handler's helpers */
  {
    // What a no-script post looks like to a handler, and what it renders next.
    const body = {
      "lines-count": "3",
      "lines-0-desc": "Design",
      "lines-0-qty": "2",
      "lines-2-desc": "Print",
      "lines-op": "remove:1",
      "lines-9-desc": "past the count",
      "lines-x-desc": "not a row",
      lines: ["a", "b"],
      "phones-0": "111",
      "phones-4": "222",
    };
    const rows = rowsFrom(body, "lines");
    check(
      json(rows) === json([{ desc: "Design", qty: "2" }, {}, { desc: "Print" }]),
      `repeater: rowsFrom does not read flat indexed names (${json(rows)})`,
    );
    check(
      json(rowsFrom(body, "phones")) === json([{ value: "111" }, { value: "222" }]),
      `repeater: rowsFrom without a count does not close the rows up (${json(rowsFrom(body, "phones"))})`,
    );
    check(
      rowsFrom({ "lines-count": "999999999" }, "lines", { max: 5 }).length === 5,
      "repeater: rowsFrom trusts a posted count past its max",
    );
    const op = rowOpFrom(body, "lines");
    check(json(op) === json({ type: "remove", index: 1 }), `repeater: rowOpFrom (${json(op)})`);
    check(rowOpFrom({ "lines-op": "drop:1" }, "lines") === undefined, "repeater: rowOpFrom accepts an unknown op");
    const blank = {};
    check(
      json(applyRowOp(rows, op, { blank })) === json([{ desc: "Design", qty: "2" }, { desc: "Print" }]),
      "repeater: applyRowOp remove",
    );
    check(applyRowOp(rows, { type: "add" }, { blank, max: 3 }).length === 3, "repeater: applyRowOp add ignores max");
    check(
      applyRowOp([blank], { type: "remove", index: 0 }, { blank, min: 1 }).length === 1,
      "repeater: applyRowOp remove ignores min",
    );
    check(
      json(applyRowOp(["a", "b", "c"], { type: "up", index: 2 }, { blank: "" })) === json(["a", "c", "b"]) &&
        json(applyRowOp(["a", "b", "c"], { type: "down", index: 0 }, { blank: "" })) === json(["b", "a", "c"]) &&
        json(applyRowOp(["a", "b"], { type: "up", index: 0 }, { blank: "" })) === json(["a", "b"]),
      "repeater: applyRowOp up / down",
    );
  }

  /* ------------------------------------------------------------ Repeater */
  await section("repeater", async () => {
    const p = await open("repeater");
    await p.evaluate(() => {
      // deno-lint-ignore no-explicit-any
      const w = globalThis as any;
      w.__rp = [];
      document.addEventListener("repeater:change", (e) => {
        const d = (e as CustomEvent).detail;
        w.__rp.push(`${d.type}:${d.index}:${d.count}`);
      });
    });
    const state = (id: string) =>
      p.$eval(`#${id}`, (root) => {
        const rows = [...root.querySelectorAll<HTMLElement>(":scope > [data-repeater-rows] > [data-repeater-row]")];
        const add = root.querySelector<HTMLElement>("[data-repeater-add]")!;
        const note = root.querySelector<HTMLElement>('[data-repeater-note="max"]');
        const active = document.activeElement as HTMLElement | null;
        return {
          count: (root.querySelector("[data-repeater-count]") as HTMLInputElement).value,
          indices: rows.map((r) => r.getAttribute("data-repeater-index")).join(","),
          labels: rows.map((r) => r.getAttribute("aria-label")).join("|"),
          names: rows.map((r) =>
            [...r.querySelectorAll<HTMLInputElement>("input[name], select[name]")].map((f) => f.name).join("+")
          ).join("|"),
          values: rows.map((r) => r.querySelector<HTMLInputElement>("input:not([type=hidden])")?.value ?? "").join("|"),
          // Every label still points at a field of its own row.
          wired: rows.every((r) =>
            [...r.querySelectorAll("label[for]")].every((l) =>
              r.querySelector(`#${CSS.escape(l.getAttribute("for")!)}`)
            )
          ),
          removeValues: rows.map((r) => r.querySelector<HTMLButtonElement>("[data-repeater-remove]")!.value).join(","),
          removeLabels: rows.map((r) => r.querySelector("[data-repeater-remove]")!.getAttribute("aria-label")).join(
            "|",
          ),
          removeOff: rows.map((r) => r.querySelector("[data-repeater-remove]")!.getAttribute("aria-disabled") ?? "")
            .join(","),
          numbers: rows.map((r) => r.querySelector("[data-repeater-number]")?.textContent ?? "").join(","),
          addOff: add.getAttribute("aria-disabled"),
          addWhy: add.getAttribute("aria-describedby"),
          noteShown: note ? !note.hidden && note.getBoundingClientRect().height > 0 : false,
          focus: active?.id || active?.getAttribute("aria-label") || active?.textContent?.trim() || "",
          status: root.querySelector("[data-repeater-status]")!.textContent,
          // deno-lint-ignore no-explicit-any
          events: ((globalThis as any).__rp as string[]).join(" "),
        };
      });
    const url = p.url();

    // Add: a clone of the template row, numbered, focused; nothing is posted.
    await show(p, "#cat-rp-lines");
    await p.click("#cat-rp-lines [data-repeater-add]");
    await pause();
    let s = await state("cat-rp-lines");
    check(
      s.count === "3" && s.indices === "0,1,2" && s.labels === "Line 1|Line 2|Line 3" &&
        s.names.endsWith("lines-2-desc+lines-2-qty+lines-2-price") && s.wired &&
        s.removeValues === "remove:0,remove:1,remove:2" &&
        s.focus === "lines-2-desc" && s.events === "add:2:3" && p.url() === url,
      `repeater: Add does not clone, number and focus a row (${json(s)})`,
    );
    // max: the button stays focusable, says it is unavailable and why.
    await p.click("#cat-rp-lines [data-repeater-add]");
    await pause();
    await p.click("#cat-rp-lines [data-repeater-add]");
    await pause();
    s = await state("cat-rp-lines");
    const maxNote = await p.$eval("#cat-rp-lines-max", (el) => el.textContent!.trim());
    check(
      s.count === "4" && s.addOff === "true" && s.addWhy === "cat-rp-lines-max" && s.noteShown &&
        maxNote === "An invoice holds 4 lines at most." &&
        (await p.$eval(
          "#cat-rp-lines [data-repeater-add]",
          (el) => !(el as HTMLButtonElement).disabled && (el as HTMLButtonElement).tabIndex === 0,
        )),
      `repeater: Add at max is not aria-disabled with its reason (${json(s)}, ${maxNote})`,
    );

    // Remove: the row leaves, the rest close up, focus lands in the next row.
    await p.type("#lines-2-desc", "Third");
    await p.type("#lines-3-desc", "Fourth");
    await p.click('#cat-rp-lines [data-repeater-row][data-repeater-index="1"] [data-repeater-remove]');
    await pause(400);
    s = await state("cat-rp-lines");
    check(
      s.count === "3" && s.indices === "0,1,2" && s.values === "Design sprint|Third|Fourth" &&
        s.names ===
          "lines-0-desc+lines-0-qty+lines-0-price|lines-1-desc+lines-1-qty+lines-1-price|lines-2-desc+lines-2-qty+lines-2-price" &&
        s.wired && s.removeLabels === "Remove line 1|Remove line 2|Remove line 3" && s.focus === "lines-1-desc" &&
        s.status === "Line 2 removed" && s.addOff === null && !s.noteShown && s.events.endsWith("remove:1:3"),
      `repeater: Remove does not renumber, refocus and announce (${json(s)})`,
    );
    // The last row's Remove sends focus to Add.
    await p.click('#cat-rp-lines [data-repeater-row][data-repeater-index="2"] [data-repeater-remove]');
    await pause(400);
    s = await state("cat-rp-lines");
    check(s.count === "2" && s.focus === "Add line", `repeater: removing the last row does not focus Add (${json(s)})`);
    // min: Remove turns unavailable, with the reason, and does nothing.
    await p.click('#cat-rp-lines [data-repeater-row][data-repeater-index="1"] [data-repeater-remove]');
    await pause(400);
    const lastRemove = '#cat-rp-lines [data-repeater-row][data-repeater-index="0"] [data-repeater-remove]';
    const minWhy = await p.$eval(lastRemove, (el) => {
      const why = document.getElementById(el.getAttribute("aria-describedby") ?? "");
      return `${el.getAttribute("aria-disabled")}|${why?.textContent?.trim()}`;
    });
    await p.click(lastRemove);
    await pause(400);
    s = await state("cat-rp-lines");
    check(
      s.count === "1" && s.removeOff === "true" && minWhy === "true|An invoice needs at least 1 line.",
      `repeater: Remove at min is not held with its reason (${json(s)}, ${minWhy})`,
    );

    // Reorder: the rows swap, the indices follow the new order, the pressed button keeps focus.
    await show(p, "#cat-rp-steps");
    await p.focus('#cat-rp-steps [data-repeater-row][data-repeater-index="1"] [data-repeater-up]');
    await p.keyboard.press("Enter");
    await pause();
    s = await state("cat-rp-steps");
    const upOff = await p.$eval(
      "#cat-rp-steps",
      (root) =>
        [...root.querySelectorAll("[data-repeater-up], [data-repeater-down]")].map((b) =>
          b.getAttribute("aria-disabled") ?? "-"
        ).join(","),
    );
    check(
      s.values === "Review|Draft|Publish" && s.names === "steps-0|steps-1|steps-2" && s.numbers === "1,2,3" &&
        s.wired &&
        s.focus === "Move step 1 up" && upOff === "true,-,-,-,-,true" &&
        s.status === "Step 2 moved to position 1" && s.events.endsWith("move:0:3"),
      `repeater: move up does not swap, renumber and keep focus (${json(s)}, ${upOff})`,
    );
    await p.click('#cat-rp-steps [data-repeater-row][data-repeater-index="0"] [data-repeater-down]');
    await pause();
    s = await state("cat-rp-steps");
    check(s.values === "Draft|Review|Publish", `repeater: move down does not swap back (${json(s)})`);

    // A delegated component in a cloned row works: the Select's ids were rewritten with the row's.
    await show(p, "#cat-rp-invites");
    await p.click("#cat-rp-invites [data-repeater-add]");
    await pause();
    await p.click("#invites-0-role");
    await pause();
    await p.click('#invites-0-role-list [role="option"][data-value="admin"]');
    await pause();
    const picked = await p.evaluate(() => ({
      native: (document.getElementById("invites-0-role-native") as HTMLSelectElement | null)?.value,
      name: (document.getElementById("invites-0-role-native") as HTMLSelectElement | null)?.name,
      shown: document.querySelector("#invites-0-role [data-select-text]")?.textContent?.trim(),
      leftover: document.querySelector("#cat-rp-invites [data-repeater-rows]")!.innerHTML.includes("__i__"),
    }));
    check(
      picked.native === "admin" && picked.name === "invites-0-role" && picked.shown === "Admin" && !picked.leftover,
      `repeater: a Select in a cloned row does not work (${json(picked)})`,
    );

    // In a validated form: Add posts nothing and validates nothing; a row's fields are checked on submit.
    await show(p, "#cat-rp-form");
    await p.click("#cat-rp-items [data-repeater-add]");
    await pause();
    const quiet = await p.$$eval("#cat-rp-form .form-field__error", (els) => els.length);
    // From the keyboard: the new row's field has focus, and its blur message
    // would move the button between a pointer's press and release.
    await p.focus('#cat-rp-form button[type="submit"]:not([name]):not([tabindex])');
    await p.keyboard.press("Enter");
    await pause();
    const invalid = await p.evaluate(() => {
      const field = (id: string) => {
        const el = document.getElementById(id) as HTMLInputElement;
        const error = document.getElementById(`${id}-error`);
        return `${el.getAttribute("aria-invalid")}:${error?.textContent}:${el.getAttribute("aria-describedby")}`;
      };
      return { first: field("items-0-name"), second: field("items-1-name"), focus: document.activeElement?.id };
    });
    check(
      quiet === 0 && p.url() === url && invalid.focus === "items-0-name" &&
        invalid.first === "true:Name the item.:items-0-name-error" &&
        invalid.second === "true:Name the item.:items-1-name-error",
      `repeater: rows in a validated form are not checked like fields (${json({ quiet, ...invalid })})`,
    );
    // Removing a row carries the next row's state with it: value, error slot and wiring renumbered together.
    await p.type("#items-1-name", "Tent");
    await p.click('#cat-rp-items [data-repeater-row][data-repeater-index="0"] [data-repeater-remove]');
    await pause(400);
    const carried = await p.evaluate(() => {
      const el = document.getElementById("items-0-name") as HTMLInputElement;
      return {
        value: el.value,
        invalid: el.getAttribute("aria-invalid"),
        rows: document.querySelectorAll("#cat-rp-items [data-repeater-rows] > [data-repeater-row]").length,
        strays: document.querySelectorAll('#cat-rp-items [id^="items-1-"]').length,
      };
    });
    check(
      carried.value === "Tent" && carried.invalid === null && carried.rows === 1 && carried.strays === 0,
      `repeater: a removal in a validated form leaves stale ids or state (${json(carried)})`,
    );
    // Enter in a row's field submits the form itself: not Add, not a row's Remove.
    await p.focus("#items-0-name");
    await Promise.all([p.waitForNavigation({ waitUntil: "load" }), p.keyboard.press("Enter")]);
    const sent = new URL(p.url()).searchParams;
    check(
      sent.get("items-count") === "1" && sent.get("items-0-name") === "Tent" && !sent.has("items-op"),
      `repeater: Enter in a row does not submit the form as a whole (${p.url()})`,
    );
    await p.close();

    // Without script: the buttons are real submits that carry the op, past the browser's own validation.
    const n = await open("repeater", 1280, false);
    await show(n, "#cat-rp-form");
    await Promise.all([n.waitForNavigation({ waitUntil: "load" }), n.click("#cat-rp-items [data-repeater-add]")]);
    const posted = Object.fromEntries(new URL(n.url()).searchParams);
    const next = applyRowOp(rowsFrom(posted, "items"), rowOpFrom(posted, "items"), { blank: {}, max: 5 });
    check(
      posted["items-op"] === "add" && posted["items-count"] === "1" && posted["items-0-qty"] === "1" &&
        json(next) === json([{ name: "", qty: "1" }, {}]),
      `repeater: without script Add does not post the rows and the op (${n.url()})`,
    );
    await show(n, "#cat-rp-steps");
    const plain = await n.$eval("#cat-rp-steps", (root) => {
      const buttons = [...root.querySelectorAll<HTMLButtonElement>("[data-repeater-rows] button")];
      return {
        submits: buttons.every((b) => b.type === "submit" && b.name === "steps-op" && b.formNoValidate),
        values: buttons.slice(0, 3).map((b) => b.value).join(","),
        rows: root.querySelectorAll("[data-repeater-rows] > [data-repeater-row]").length,
        // The template row is inert: none of its fields are in the document.
        templated: document.querySelectorAll('[name*="__i__"]').length,
      };
    });
    check(
      plain.submits && plain.values === "up:0,down:0,remove:0" && plain.rows === 3 && plain.templated === 0,
      `repeater: the no-script markup is not plain submit buttons (${json(plain)})`,
    );
    // Enter without script: the hidden default button submits the form, no op.
    await show(n, "#cat-rp-form");
    await n.type("#items-0-name", "Stove");
    await Promise.all([n.waitForNavigation({ waitUntil: "load" }), n.keyboard.press("Enter")]);
    const entered = new URL(n.url()).searchParams;
    check(
      entered.get("items-0-name") === "Stove" && !entered.has("items-op"),
      `repeater: without script Enter presses a row button (${n.url()})`,
    );
    await n.close();

    // A phone: a row is a card with its buttons under the fields; nothing runs off the side.
    const m = await open("repeater", 375);
    await show(m, "#cat-rp-steps");
    const card = await m.$eval("#cat-rp-steps [data-repeater-row]", (row) => {
      const fields = row.querySelector("[data-repeater-fields]")!.getBoundingClientRect();
      const actions = row.querySelector("[data-repeater-actions]")!.getBoundingClientRect();
      const button = row.querySelector("[data-repeater-remove]")!.getBoundingClientRect();
      return {
        stacked: actions.top >= fields.bottom - 1,
        framed: getComputedStyle(row).borderTopWidth !== "0px",
        target: Math.min(button.width, button.height),
      };
    });
    check(
      card.stacked && card.framed && card.target >= 24 && (await overflow(m)) <= 0,
      `repeater: the phone layout (${json(card)}, overflow ${await overflow(m)})`,
    );
    await m.close();

    // uiInit: a row cloned in the browser sets up its date picker, time
    // picker and slider like the rendered row (they used to stay inert).
    const sp = await open("repeater");
    const shifts = () =>
      sp.evaluate(() =>
        [...document.querySelectorAll("#cat-rp-shifts [data-repeater-row]")].map((row) => ({
          day: (row.querySelector("input.datepicker__native") as HTMLInputElement | null)?.type ?? "missing",
          dayInitial: row.querySelector("[data-datepicker-start]")?.hasAttribute("data-initial") ?? false,
          time: (row.querySelector("[data-timepicker] input[name]") as HTMLInputElement | null)?.type ?? "missing",
          slider: (row.querySelector("[data-slider]") as HTMLElement | null)?.style.getPropertyValue("--slider-pct") ??
            "missing",
        }))
      );
    const before = await shifts();
    await sp.evaluate(() => (document.querySelector("#cat-rp-shifts [data-repeater-add]") as HTMLElement).click());
    const after = await shifts();
    const focus = await sp.evaluate(() => {
      const a = document.activeElement as HTMLElement | null;
      return a && a !== document.body && a.closest("#cat-rp-shifts [data-repeater-row]:last-of-type")
        ? getComputedStyle(a).display !== "none" && (a as HTMLInputElement).type !== "hidden"
        : false;
    });
    check(
      after.length === 2 && after.every((r) => r.day === "hidden" && r.dayInitial && r.time === "hidden" && r.slider),
      `repeater: a new row's pickers and slider set themselves up (before ${json(before)}, after ${json(after)})`,
    );
    check(focus, "repeater: focus lands on a visible field of the new row");
    // A FormField label names, and focuses, the date picker's trigger (it
    // points at the picker's root, which a label cannot reach by itself).
    const labelled = await sp.evaluate(() =>
      ["shifts-0-day", "shifts-1-day"].map((id) => {
        const label = document.querySelector<HTMLLabelElement>(`label[for="${id}"]`)!;
        const trigger = document.getElementById(`${id}-trigger`)!;
        label.click();
        return {
          by: trigger.getAttribute("aria-labelledby"),
          labelId: label.id,
          focused: document.activeElement === trigger,
        };
      })
    );
    check(
      labelled.every((l) =>
        l.labelId && l.by === `${l.labelId} ${l.labelId.replace(/-label$/, "")}-trigger` && l.focused
      ),
      `label-control: a FormField label names and focuses a date picker's trigger (${json(labelled)})`,
    );
    // Markup any script inserts is set up too, not only a Repeater's rows.
    const inserted = await sp.evaluate(async () => {
      const box = document.createElement("div");
      box.innerHTML = '<input type="checkbox" data-indeterminate id="uiinit-probe">';
      document.body.append(box);
      await new Promise((r) => setTimeout(r, 0));
      const ok = (document.getElementById("uiinit-probe") as HTMLInputElement).indeterminate;
      box.remove();
      return ok;
    });
    check(inserted, "uiInit: a checkbox a script inserts gets its indeterminate state");
    await sp.close();
  });

  /* ----------------------------------------------------------- FileInput */
  await section("file-input", async () => {
    const dir = `${outDir}/files`;
    await ensureDir(dir);
    const png = Uint8Array.from(
      atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="),
      (c) => c.charCodeAt(0),
    );
    await writeFile(`${dir}/photo.png`, png);
    await writeTextFile(`${dir}/note.txt`, "a note\n");
    await writeTextFile(`${dir}/second.txt`, "another\n");
    await writeTextFile(`${dir}/form.pdf`, "%PDF-1.4 small\n");
    await writeTextFile(`${dir}/big.pdf`, "%PDF-1.4\n" + "x".repeat(20 * 1024));
    const pick = async (p: Page, id: string, ...names: string[]) => {
      const input = await p.$(`#${id}`);
      // deno-lint-ignore no-explicit-any
      await (input as any).uploadFile(...names.map((name) => `${dir}/${name}`));
      await pause(120);
    };

    const p = await open("file-input");
    await p.evaluate(() => {
      // deno-lint-ignore no-explicit-any
      const w = globalThis as any;
      w.__fi = [];
      w.__revoked = [];
      const revoke = URL.revokeObjectURL.bind(URL);
      URL.revokeObjectURL = (url: string) => {
        w.__revoked.push(url);
        revoke(url);
      };
      document.addEventListener("file-input:change", (e) => {
        const d = (e as CustomEvent).detail;
        w.__fi.push(`${d.files.map((f: { name: string }) => f.name).join("+")}:${d.removed}`);
      });
    });
    const face = (id: string) =>
      p.$eval(`#${id}`, (el) => {
        const input = el as HTMLInputElement;
        const root = input.closest<HTMLElement>("[data-file-input]")!;
        const shown = (sel: string) => {
          const node = root.querySelector<HTMLElement>(sel);
          return !!node && getComputedStyle(node).display !== "none" && node.getBoundingClientRect().width > 0;
        };
        const faceBox = root.querySelector(".file-input__face")!.getBoundingClientRect();
        const box = input.getBoundingClientRect();
        const img = root.querySelector<HTMLImageElement>("[data-file-preview] img");
        return {
          name: root.querySelector("[data-file-name]")?.textContent ?? "",
          filled: root.hasAttribute("data-filled"),
          choose: shown(".file-input__choose"),
          change: shown(".file-input__change"),
          clear: shown("[data-file-clear]"),
          files: input.files!.length,
          // The real control lies over the face, invisible, and is what a click hits.
          over: Math.abs(box.left - faceBox.left) < 2 && Math.abs(box.width - faceBox.width) < 2 &&
            Math.abs(box.height - faceBox.height) < 2 && getComputedStyle(input).opacity === "0",
          hit: document.elementFromPoint(faceBox.left + faceBox.width / 2, faceBox.top + faceBox.height / 2) === input,
          message: input.validationMessage,
          invalid: input.getAttribute("aria-invalid"),
          required: input.required,
          flag: root.querySelector<HTMLInputElement>("[data-file-remove]")?.checked ?? null,
          img: img && !img.hidden ? img.getAttribute("src")!.slice(0, 5) : "",
          placeholder: shown(".file-input__placeholder"),
          focus: document.activeElement === input,
          // deno-lint-ignore no-explicit-any
          events: ((globalThis as any).__fi as string[]).join(" "),
        };
      });

    await show(p, "#cat-fi-md");
    let f = await face("cat-fi-md");
    check(
      f.name === "No file chosen" && !f.filled && f.choose && !f.change && !f.clear && f.over && f.hit,
      `file-input: the face is not a cover over the native input (${json(f)})`,
    );
    await pick(p, "cat-fi-md", "note.txt");
    f = await face("cat-fi-md");
    check(
      f.name === "note.txt" && f.filled && !f.choose && f.change && f.clear && f.files === 1 &&
        f.events === "note.txt:false",
      `file-input: a pick does not reach the face (${json(f)})`,
    );
    await p.click("#cat-fi-md-field [data-file-clear]");
    await pause(120);
    f = await face("cat-fi-md");
    check(
      f.name === "No file chosen" && !f.filled && !f.clear && f.files === 0 && f.focus && f.events.endsWith(":false") &&
        f.events.split(" ").length === 2,
      `file-input: clear does not empty the input and keep focus (${json(f)})`,
    );

    // Several files read as a count; a wrong type and an over-size file become custom validities.
    await show(p, "#cat-fi-docs");
    await pick(p, "cat-fi-docs", "note.txt", "second.txt");
    f = await face("cat-fi-docs");
    check(f.name === "2 files" && f.files === 2 && f.message === "", `file-input: several files (${json(f)})`);
    await pick(p, "cat-fi-docs", "note.txt", "photo.png");
    f = await face("cat-fi-docs");
    check(
      f.message === "photo.png is not an accepted file type.",
      `file-input: a file outside accept is not refused (${json(f)})`,
    );

    // preview: the picked picture from an object URL, revoked when it goes.
    for (const kind of ["image", "avatar"]) {
      const id = `cat-fi-${kind}`;
      await show(p, `#${id}`);
      await pick(p, id, "photo.png");
      f = await face(id);
      const drawn = await p.$eval(`#${id}-field [data-file-preview] img`, async (el) => {
        const img = el as HTMLImageElement;
        if (!img.complete) await new Promise((done) => img.addEventListener("load", done, { once: true }));
        const frame = img.parentElement!;
        return {
          src: img.src,
          loaded: img.naturalWidth > 0,
          round: parseFloat(getComputedStyle(frame).borderTopLeftRadius) >= frame.getBoundingClientRect().width / 2,
        };
      });
      check(
        f.img === "blob:" && !f.placeholder && drawn.loaded && drawn.round === (kind === "avatar"),
        `file-input: preview ${kind} does not show the picked image (${json({ ...f, ...drawn })})`,
      );
      await p.click(`#${id}-field [data-file-clear]`);
      await pause(120);
      f = await face(id);
      // deno-lint-ignore no-explicit-any
      const revoked = await p.evaluate((src) => ((globalThis as any).__revoked as string[]).includes(src), drawn.src);
      check(
        f.img === "" && f.placeholder && revoked,
        `file-input: preview ${kind} keeps the picture or its object URL after a clear (${json({ ...f, revoked })})`,
      );
    }

    // A stored file: shown, not required again, removable through the <name>-remove flag.
    await show(p, "#cat-fi-stored");
    f = await face("cat-fi-stored");
    check(
      f.name === "contract-2026.pdf" && f.filled && f.clear && f.change && !f.required && f.flag === false,
      `file-input: a stored file is not shown as the field's value (${json(f)})`,
    );
    await p.click("#cat-fi-stored-field [data-file-clear]");
    await pause(120);
    f = await face("cat-fi-stored");
    check(
      f.name === "No file chosen" && !f.filled && f.flag === true && f.required && f.events.endsWith(":true"),
      `file-input: Remove does not flag the stored file (${json(f)})`,
    );
    await pick(p, "cat-fi-stored", "form.pdf");
    f = await face("cat-fi-stored");
    check(f.name === "form.pdf" && f.flag === false, `file-input: a new pick keeps the remove flag (${json(f)})`);
    await show(p, "#cat-fi-stored-avatar");
    f = await face("cat-fi-stored-avatar");
    const before = f.img;
    await p.click("#cat-fi-stored-avatar-field [data-file-clear]");
    await pause(120);
    f = await face("cat-fi-stored-avatar");
    check(
      before === "data:" && f.img === "" && f.placeholder && f.flag === true && !f.clear,
      `file-input: an avatar's Remove does not drop the stored picture (${json({ before, ...f })})`,
    );

    // In a validated form: missing, wrong type, too large, then fine.
    await show(p, "#cat-fi-form");
    const url = p.url();
    await p.click('#cat-fi-form button[type="submit"]');
    await pause();
    const slot = () =>
      p.$eval("#cat-fi-form .form-field", (field) => {
        const input = field.querySelector<HTMLInputElement>("input[type=file]")!;
        const faceEl = field.querySelector<HTMLElement>(".file-input__face")!;
        const error = field.querySelector<HTMLElement>(":scope > .form-field__error");
        return {
          error: error?.textContent ?? "",
          invalid: input.getAttribute("aria-invalid"),
          described: input.getAttribute("aria-describedby"),
          framed: !!error && getComputedStyle(faceEl).borderTopColor === getComputedStyle(error).color,
          help: field.querySelector<HTMLElement>(".form-field__help")?.hidden,
        };
      });
    let v = await slot();
    check(
      p.url() === url && v.error.length > 0 && v.invalid === "true" && v.framed && v.help === true &&
        !!v.described?.includes("cat-fi-req-error"),
      `file-input: a missing required file is not reported in the field (${json(v)})`,
    );
    await pick(p, "cat-fi-req", "photo.png");
    v = await slot();
    check(
      v.error === "photo.png is not a PDF." && v.invalid === "true",
      `file-input: wrong type in a form (${json(v)})`,
    );
    await pick(p, "cat-fi-req", "big.pdf");
    v = await slot();
    check(
      v.error === "big.pdf is 20 KB; the limit is 10 KB." && v.invalid === "true",
      `file-input: too large in a form (${json(v)})`,
    );
    await p.click('#cat-fi-form button[type="submit"]');
    await pause();
    check(p.url() === url, "file-input: a form submits a file over maxSize");
    await pick(p, "cat-fi-req", "form.pdf");
    v = await slot();
    check(
      v.error === "" && v.invalid === null && !v.framed && v.help === false,
      `file-input: a good file does not clear the error (${json(v)})`,
    );
    await p.close();

    // Without script: the native control, plainly; a checkbox removes the stored file.
    const n = await open("file-input", 1280, false);
    const bare = await n.evaluate(() => {
      const input = document.getElementById("cat-fi-md") as HTMLInputElement;
      const root = input.closest("[data-file-input]")!;
      const flag = document.querySelector<HTMLInputElement>('#cat-fi-stored-field input[name="contract-remove"]')!;
      const box = input.getBoundingClientRect();
      return {
        native: getComputedStyle(input).opacity === "1" && box.width > 40 && box.height > 10,
        face: getComputedStyle(root.querySelector(".file-input__face")!).display,
        clear: getComputedStyle(document.querySelector("#cat-fi-stored-field [data-file-clear]")!).display,
        flag: flag.type === "checkbox" && flag.value === "1" && flag.getBoundingClientRect().width > 0,
        flagText: flag.closest("label")!.textContent!.trim(),
      };
    });
    await (await n.$("#cat-fi-md") as unknown as { uploadFile(path: string): Promise<void> }).uploadFile(
      `${dir}/note.txt`,
    );
    const kept = await n.$eval("#cat-fi-md", (el) => (el as HTMLInputElement).files!.length);
    check(
      bare.native && bare.face === "none" && bare.clear === "none" && bare.flag &&
        bare.flagText === "Remove contract-2026.pdf" && kept === 1,
      `file-input: without script it is not the plain native control (${json({ ...bare, kept })})`,
    );
    await n.close();

    const m = await open("file-input", 375);
    const fits = await m.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>("#cat-file-input [data-file-input]")].every((root) => {
        const box = root.getBoundingClientRect();
        return box.right <= innerWidth + 1 && box.left >= 0;
      })
    );
    check(fits && (await overflow(m)) <= 0, `file-input: runs off a 375px page (overflow ${await overflow(m)})`);
    await m.close();
  });

  /* ---------------------------------------------------------- ChoiceCard */
  await section("choice-card", async () => {
    const p = await open("choice-card");
    const card = (id: string) =>
      p.$eval(`#${id}`, (el) => {
        const input = el as HTMLInputElement;
        const box = input.nextElementSibling as HTMLElement;
        const mark = box.querySelector<HTMLElement>(".choice-card__mark > *")!;
        const style = getComputedStyle(box);
        const label = input.closest("label")!.getBoundingClientRect();
        const own = input.getBoundingClientRect();
        return {
          checked: input.checked,
          border: style.borderTopColor,
          outline: `${style.outlineStyle} ${style.outlineWidth}`,
          mark: getComputedStyle(mark).opacity,
          // The input covers its card: real, focusable, the thing a click lands on.
          covers: Math.abs(own.width - label.width) < 1 && Math.abs(own.height - label.height) < 1 &&
            getComputedStyle(input).opacity === "0" && input.tabIndex === 0,
          focused: document.activeElement === input,
          name: input.labels?.[0] === input.closest("label") &&
            document.getElementById(input.getAttribute("aria-labelledby") ?? "")?.textContent,
          described: (input.getAttribute("aria-describedby") ?? "").split(" ").map((id) =>
            document.getElementById(id)?.textContent ?? "?"
          ).join("|"),
        };
      });
    const danger = await p.$eval("#cat-cc-error-error", (el) => getComputedStyle(el).color);

    // One card: the whole card is the label; checked is drawn by shape as well as colour.
    await show(p, "#cat-cc-plan");
    let off = await card("cat-cc-plan-0");
    let on = await card("cat-cc-plan-1");
    check(
      off.covers && !off.checked && on.checked && off.border !== on.border && off.mark === "0" && on.mark === "1" &&
        on.name === "Team" && on.described === "Unlimited workspaces and roles.|$12 / seat",
      `choice-card: checked is not drawn off the input, or the card is not its label (${json({ off, on })})`,
    );
    const starter = await p.$("#cat-cc-plan-0 + .choice-card__box .choice-card__description");
    await starter!.click();
    await pause(160);
    off = await card("cat-cc-plan-1");
    on = await card("cat-cc-plan-0");
    check(
      on.checked && !off.checked && on.mark === "1",
      `choice-card: a click on the card's text does not pick it (${json(on)})`,
    );
    // Radios: the arrow keys move the choice natively, and focus shows on the card.
    await p.focus("#cat-cc-plan-0");
    await p.keyboard.press("ArrowRight");
    await pause(160);
    on = await card("cat-cc-plan-1");
    check(
      on.checked && on.focused && on.outline.startsWith("solid") && parseFloat(on.outline.split(" ")[1]) >= 2,
      `choice-card: an arrow key does not move the choice, or focus is not drawn (${json(on)})`,
    );
    // Checkboxes: Space toggles; a disabled card takes no click.
    await show(p, "#cat-cc-addons");
    await p.focus("#cat-cc-addons-3");
    await p.keyboard.press("Space");
    await p.$eval("#cat-cc-addons-2", (el) => (el.nextElementSibling as HTMLElement).click());
    const boxes = await p.$$eval(
      "#cat-cc-addons input",
      (els) => els.map((el) => (el as HTMLInputElement).checked).join(","),
    );
    check(boxes === "true,true,false,true", `choice-card: checkbox cards (${boxes})`);

    // The group: a fieldset named by its legend, described by its hint or error; an error frames every card.
    const group = await p.evaluate(() => {
      const plan = document.getElementById("cat-cc-plan") as HTMLFieldSetElement;
      const bad = document.getElementById("cat-cc-error")!;
      const tops = [...plan.querySelectorAll(".choice-card")].map((c) => Math.round(c.getBoundingClientRect().top));
      const error = document.getElementById("cat-cc-error-error")!;
      const cards = bad.querySelector(".choice-card-group__cards")!;
      return {
        tag: plan.tagName,
        role: plan.getAttribute("role"),
        legend: plan.querySelector("legend")!.textContent,
        described: document.getElementById(plan.getAttribute("aria-describedby")!)?.textContent,
        row: new Set(tops).size,
        errorDescribed: bad.getAttribute("aria-describedby"),
        frames: [...bad.querySelectorAll(".choice-card__box")].map((b) => getComputedStyle(b).borderTopColor),
        // Drawn under the cards though it comes first in the markup.
        under: error.getBoundingClientRect().top >= cards.getBoundingClientRect().bottom - 1,
        hint: document.getElementById("cat-cc-error-hint")!.hidden,
        required: bad.getAttribute("aria-required"),
      };
    });
    check(
      group.tag === "FIELDSET" && group.role === "radiogroup" && group.legend === "Plan" &&
        group.described === "You can change plans at any time." && group.row === 1 &&
        group.errorDescribed === "cat-cc-error-error cat-cc-error-hint" && group.frames.length === 4 &&
        group.frames.every((c) => c === danger) && group.under && group.hint && group.required === "true",
      `choice-card: the group is not a described fieldset, or its error does not frame the cards (${json(group)})`,
    );

    // A required radio set in a validated form: one message for the set, gone with the first pick.
    await show(p, "#cat-cc-form");
    const url = p.url();
    await p.click('#cat-cc-form button[type="submit"]');
    await pause();
    const report = () =>
      p.$eval("#cat-cc-req", (set) => {
        const errors = [...set.querySelectorAll<HTMLElement>(".form-field__error")];
        const cards = set.querySelector(".choice-card-group__cards")!;
        return {
          errors: errors.length,
          text: errors[0]?.textContent ?? "",
          under: errors[0] ? errors[0].getBoundingClientRect().top >= cards.getBoundingClientRect().bottom - 1 : false,
          frames: [...set.querySelectorAll(".choice-card__box")].map((b) => getComputedStyle(b).borderTopColor),
          hint: set.querySelector<HTMLElement>(".form-field__help")!.hidden,
          focus: document.activeElement?.id,
        };
      });
    let r = await report();
    check(
      p.url() === url && r.errors === 1 && r.text.length > 0 && r.under && r.frames.every((c) => c === danger) &&
        r.hint && r.focus === "cat-cc-req-0",
      `choice-card: a required set is not reported once, under the cards (${json(r)})`,
    );
    await p.keyboard.press("ArrowRight");
    await pause();
    r = await report();
    check(
      r.errors === 0 && !r.hint && r.frames.every((c) => c !== danger) && r.focus === "cat-cc-req-1",
      `choice-card: a pick leaves the set's error or a card's danger frame behind (${json(r)})`,
    );
    await p.close();

    // A phone stacks the cards; from 576 two to a row; nothing runs off the side.
    const m = await open("choice-card", 375);
    const stacked = await m.$eval("#cat-cc-plan", (set) => {
      const boxes = [...set.querySelectorAll(".choice-card")].map((c) => c.getBoundingClientRect());
      return new Set(boxes.map((b) => Math.round(b.top))).size === boxes.length &&
        boxes.every((b) => b.right <= innerWidth && b.height >= 24);
    });
    check(
      stacked && (await overflow(m)) <= 0,
      `choice-card: cards do not stack at 375 (overflow ${await overflow(m)})`,
    );
    await m.close();
  });

  /* -------------------------------------------------------------- Choice */
  await section("choice", async () => {
    const p = await open("choice");
    // hint / error: under the label, in its column; the label alone is the name.
    const described = await p.evaluate(() => {
      const read = (id: string) => {
        const input = document.getElementById(id) as HTMLInputElement;
        const label = document.getElementById(`${id}-label`)!;
        const texts = (input.getAttribute("aria-describedby") ?? "").split(" ").filter(Boolean).map((ref) =>
          document.getElementById(ref)!
        );
        const shown = texts.filter((t) => !t.hidden);
        return {
          name: document.getElementById(input.getAttribute("aria-labelledby")!)?.textContent,
          described: texts.map((t) => t.textContent).join("|"),
          invalid: input.getAttribute("aria-invalid"),
          under: shown.every((t) =>
            t.getBoundingClientRect().top >= label.getBoundingClientRect().bottom - 1 &&
            Math.abs(t.getBoundingClientRect().left - label.getBoundingClientRect().left) < 1
          ),
          shown: shown.map((t) => t.textContent).join("|"),
        };
      };
      return { hint: read("cat-ch-hint"), error: read("cat-ch-error") };
    });
    check(
      described.hint.name === "Product news" && described.hint.described === "One email a month, no more." &&
        described.hint.invalid === null && described.hint.under &&
        described.error.described === "Accept the terms to continue.|You can read them first." &&
        described.error.shown === "Accept the terms to continue." && described.error.invalid === "true" &&
        described.error.under,
      `choice: hint / error are not wired under the label (${json(described)})`,
    );

    // indeterminate: a property the script sets, drawn as a dash, gone with the first change.
    const mixed = () =>
      p.$eval("#cat-ch-mixed", (el) => {
        const box = el as HTMLInputElement;
        const style = getComputedStyle(box);
        return {
          mixed: box.indeterminate,
          checked: box.checked,
          hook: box.hasAttribute("data-indeterminate"),
          // The dash is the mark's SVG line, drawn in (stroke-dashoffset 0) while indeterminate.
          dash: style.appearance === "none" &&
            getComputedStyle(box.parentElement!.querySelector(".choice__dash")!).strokeDashoffset === "0px",
        };
      });
    let dash = await mixed();
    check(dash.mixed && dash.dash && !dash.checked, `choice: indeterminate is not set and drawn (${json(dash)})`);
    await p.click("#cat-ch-mixed");
    await pause(400); // the dash undraws over a short transition
    dash = await mixed();
    check(
      !dash.mixed && dash.checked && !dash.hook && !dash.dash,
      `choice: indeterminate outlives a change (${json(dash)})`,
    );

    // selectAll: the parent reflects its boxes and sets them.
    await p.evaluate(() => {
      // deno-lint-ignore no-explicit-any
      const w = globalThis as any;
      w.__ch = [];
      document.addEventListener("choice:change", (e) => {
        const d = (e as CustomEvent).detail;
        w.__ch.push(`${d.checked}:${d.count}/${d.total}`);
      });
    });
    const all = () =>
      p.evaluate(() => {
        const parent = document.getElementById("cat-ch-all") as HTMLInputElement;
        const boxes = [...document.querySelectorAll<HTMLInputElement>('input[name="cat-ch-notify"]')];
        // deno-lint-ignore no-explicit-any
        const events = ((globalThis as any).__ch as string[]).join(" ");
        return `${parent.checked}/${parent.indeterminate}/${boxes.map((b) => (b.checked ? 1 : 0)).join("")} ${events}`;
      });
    const start = await all();
    await p.click("#cat-ch-all");
    const checkedAll = await all();
    await p.click("#cat-ch-n2");
    const some = await all();
    await p.click("#cat-ch-all");
    await p.click("#cat-ch-all");
    const none = await all();
    check(
      start === "false/true/100 " && checkedAll === "true/false/111 true:3/3" &&
        some === "false/true/101 true:3/3 false:2/3" && none.startsWith("false/false/000 "),
      `choice: selectAll does not set and reflect its boxes (${json({ start, checkedAll, some, none })})`,
    );

    // In a validated form: the browser's rule, reported under the label, cleared by the tick.
    await show(p, "#cat-ch-form");
    const url = p.url();
    await p.click('#cat-ch-form button[type="submit"]');
    await pause();
    const agree = () =>
      p.$eval("#cat-ch-agree", (el) => {
        const label = document.getElementById("cat-ch-agree-label")!.getBoundingClientRect();
        const error = el.closest("label")!.querySelector<HTMLElement>(".form-field__error");
        const box = error?.getBoundingClientRect();
        return {
          error: error?.textContent ?? "",
          placed: !!box && box.top >= label.bottom - 1 && Math.abs(box.left - label.left) < 1,
          invalid: el.getAttribute("aria-invalid"),
          hint: document.getElementById("cat-ch-agree-hint")!.hidden,
        };
      });
    let a = await agree();
    check(
      p.url() === url && a.error === "Tick the box to go on." && a.placed && a.invalid === "true" && a.hint,
      `choice: a required box in a validated form is not reported under its label (${json(a)})`,
    );
    await p.click("#cat-ch-agree");
    a = await agree();
    check(
      a.error === "" && a.invalid === null && !a.hint,
      `choice: ticking the box does not clear the error (${json(a)})`,
    );
    await p.close();

    // Without script the box is what the server rendered: unchecked, no dash.
    const n = await open("choice", 1280, false);
    const plain = await n.$eval("#cat-ch-mixed", (el) => {
      const box = el as HTMLInputElement;
      const mark = box.parentElement!.querySelector(".choice__mark")!;
      const offset = (sel: string) => getComputedStyle(mark.querySelector(sel)!).strokeDashoffset;
      return {
        mixed: box.matches(":indeterminate"),
        checked: box.checked,
        drawn: offset(".choice__dash") !== "0px" && offset(".choice__tick") !== "0px",
      };
    });
    check(
      !plain.mixed && !plain.checked && plain.drawn,
      `choice: without script an indeterminate box is not a plain unchecked one (${json(plain)})`,
    );
    await n.close();
  });
}

/**
 * Sortable and InlineEdit (2026-12-02). Sortable: a real mouse drag that
 * changes DOM order and the posted order, a tall item passing short ones
 * both ways, every way a drag is abandoned (Escape, pointercancel, a lost
 * capture, the window losing focus) leaving nothing behind, the keyboard
 * with its announcements, the row / grid / right-to-left layouts, table
 * rows, edge scrolling, autosubmit, a swapped-in list, a finger, reduced
 * motion and a page without the script. InlineEdit: open / save / cancel /
 * Escape and where focus goes, the pending and failed states from the
 * runtime's events, native constraints through form.js, the blur modes,
 * a form-less one inside a form, and the plain form without the script.
 */
async function editingBatch(group: string): Promise<void> {
  if (group !== "data") return;

  type Opts = { width?: number; height?: number; js?: boolean; touch?: boolean; reduced?: boolean };
  /** What the pages record for the checks (on `globalThis`, in the page). */
  type Sent = { form: string; fields: string };
  type Probe = {
    pid?: number;
    changes: { ids: string[]; id: string; from: number; to: number }[];
    submits: Sent[];
    events: string[];
    fakeRuntime?: boolean;
  };
  const open = async (name: string, opts: Opts = {}) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([
      { name: "prefers-color-scheme", value: "light" },
      { name: "prefers-reduced-motion", value: opts.reduced ? "reduce" : "no-preference" },
    ]);
    await p.setJavaScriptEnabled(opts.js !== false);
    await p.setViewport({
      width: opts.width ?? 1280,
      height: opts.height ?? 900,
      hasTouch: !!opts.touch,
      isMobile: !!opts.touch,
    });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (editing): pageerror: ${e}`));
    p.on("console", (m) => {
      if ((m.type() === "error" || m.type() === "warn") && !isNetworkNoise(m)) {
        fail(`${fileOf(name)} (editing): console.${m.type()}: ${m.text()}`);
      }
    });
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };

  /** A step that throws is a failure to report, not a crashed suite. */
  const block = async (name: string, run: () => Promise<void>) => {
    try {
      await run();
    } catch (error) {
      fail(`data: ${name} could not be driven: ${error instanceof Error ? error.message.split("\n")[0] : error}`);
    }
  };

  /* ------------------------------------------------ sortableOrder() */
  {
    const { sortableOrder } = await import("../../components/sortable/sortable.ts");
    const form = new FormData();
    for (const id of ["a", "b", "c"]) form.append("order", id);
    const down = new URLSearchParams("order=a&order=b&order=c&order-down=a");
    const got = [
      sortableOrder(form).join(),
      sortableOrder(down).join(),
      sortableOrder({ order: ["a", "b", "c"], "order-up": "c" }).join(),
      sortableOrder({ order: ["a", "b", "c"], "order-up": "a" }).join(),
      sortableOrder({ step: "only" }, "step").join(),
    ];
    check(
      got.join("|") === "a,b,c|b,a,c|a,c,b|a,b,c|only",
      `data: sortableOrder() reads the posted order wrongly (${got.join("|")})`,
    );
  }

  /* ------------------------------------------------------- the markup */
  {
    const { render } = await import("@tundralibs/rapid/ui");
    const { SortableHandle, SortableList } = await import("../../components/sortable/sortable.ts");
    const { InlineEdit } = await import("../../components/inline-edit/inline-edit.ts");
    const twoClasses = /<[a-z][a-z0-9-]*\s[^>]*?\bclass="[^"]*"[^>]*?\sclass="[^"]*"/;
    const handle = render(SortableHandle({ label: "Row <1>", value: "r1", attrs: { class: "own" } }));
    const list = render(
      SortableList({
        id: "l",
        attrs: { class: "own", "data-kind": "x" },
        items: [{ id: "a", label: "A & B", attrs: { class: "mine" } }],
      }),
    );
    const edit = render(
      InlineEdit({
        id: "t",
        name: "title",
        value: '"<b>',
        attrs: { class: "own" },
        inputAttrs: { class: "mine", type: "email" },
      }),
    );
    const bare = render(InlineEdit({ id: "b", name: "title", form: false }));
    check(
      handle === handle.trim() && edit === edit.trim() && bare === bare.trim(),
      "data: SortableHandle / InlineEdit emit whitespace around their markup",
    );
    check(
      !twoClasses.test(handle + list + edit) && /class="sortable__handle js-only own"/.test(handle) &&
        /aria-label="Reorder Row &lt;1&gt;"/.test(handle) && /class="sortable sortable--vertical own"/.test(list) &&
        /data-kind="x"/.test(list) && /class="sortable__item mine"/.test(list) &&
        /data-sortable-label="A &amp; B"/.test(list) && /class="inline-edit inline-edit--md own"/.test(edit) &&
        /class="input inline-edit__input mine"/.test(edit) && /type="email"/.test(edit) &&
        /value="&quot;&lt;b&gt;"/.test(edit) && !edit.includes("<b>"),
      `data: Sortable / InlineEdit attrs and escaping (${handle} ${list.slice(0, 200)} ${edit.slice(0, 300)})`,
    );
    check(
      /^<form /.test(edit) && /method="post"/.test(edit) && /data-validate=""/.test(edit) && /^<div /.test(bare) &&
        !/<form|method=|data-validate=/.test(bare),
      `data: InlineEdit form: false still renders a form (${bare.slice(0, 200)})`,
    );
  }

  /* ---------------------------------------------------------- Sortable */
  const ids = (p: Page, sel: string) =>
    p.$eval(
      sel,
      (el) => [...el.querySelectorAll("[data-sortable-item]")].map((i) => i.getAttribute("data-sortable-item")).join(),
    );
  const posted = (p: Page, form: string, name: string) =>
    p.$eval(form, (el, name) => new FormData(el as HTMLFormElement).getAll(name).join(), name);
  const show = (p: Page, sel: string) =>
    p.$eval(sel, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  const rectOf = (p: Page, sel: string) =>
    p.$eval(sel, (el) => {
      const r = el.getBoundingClientRect();
      return {
        x: r.left + r.width / 2,
        y: r.top + r.height / 2,
        top: r.top,
        bottom: r.bottom,
        left: r.left,
        right: r.right,
      };
    });
  /** Presses `grip` and moves until the centre of `item` is at (x, y); the button stays down. */
  const carry = async (p: Page, grip: string, item: string, x: number, y: number, steps = 12) => {
    const g = await rectOf(p, grip);
    const it = await rectOf(p, item);
    await p.mouse.move(g.x, g.y);
    await p.mouse.down();
    await p.mouse.move(g.x + (x - it.x), g.y + (y - it.y), { steps });
  };
  /** Nothing of a drag is left on the page. */
  const residue = (p: Page) =>
    p.evaluate(() => ({
      sorting: document.documentElement.classList.contains("is-sorting"),
      select: getComputedStyle(document.documentElement).userSelect,
      marked: document.querySelectorAll(
        "[data-sortable-dragging], [data-sortable-lifted], [data-sortable-active], [aria-pressed=true][data-sortable-handle]",
      ).length,
      captured: [...document.querySelectorAll("[data-sortable-handle]")].some((h) =>
        h.hasPointerCapture((globalThis as unknown as Probe).pid ?? 1)
      ),
    }));
  const clean = (r: Awaited<ReturnType<typeof residue>>) =>
    !r.sorting && r.select !== "none" && r.marked === 0 && !r.captured;
  const status = (p: Page) => p.$eval("[data-sortable-status]", (el) => el.textContent ?? "").catch(() => "");
  /** Records sortable:change details, the pointer id in use, and (trapped) submits. */
  const instrument = (p: Page) =>
    p.evaluate(() => {
      const w = globalThis as unknown as Probe;
      w.changes = [];
      w.submits = [];
      document.addEventListener("sortable:change", (e) => w.changes.push((e as CustomEvent).detail));
      document.addEventListener("pointerdown", (e) => (w.pid = e.pointerId), true);
      document.addEventListener("submit", (e) => {
        e.preventDefault();
        const form = e.target as HTMLFormElement;
        w.submits.push({
          form: form.id,
          fields: [...new FormData(form).entries()].map(([k, v]) => `${k}=${v}`).join("&"),
        });
      });
    });
  const recorded = (p: Page) =>
    p.evaluate(() => ({
      changes: (globalThis as unknown as Probe).changes,
      submits: (globalThis as unknown as Probe).submits,
    }));

  await block("Sortable", async () => {
    const p = await open("sortable");
    await instrument(p);
    const list = "#cat-sortable-list";
    await show(p, list);
    const handle = (id: string) => `#cat-sortable-list-handle-${id}`;
    const item = (id: string) => `${list} [data-sortable-item="${id}"]`;

    // A click on a handle is a click, not a drag: it lifts the item for
    // the arrow keys like Space would, and a second click drops it.
    const press = await rectOf(p, handle("brief"));
    await p.mouse.click(press.x, press.y);
    const clicked = {
      order: await ids(p, list),
      said: await status(p),
      pressed: await p.$eval(handle("brief"), (el) => el.getAttribute("aria-pressed")),
      focus: await p.evaluate(() => document.activeElement?.id),
      ...(await residue(p)),
    };
    await p.mouse.click(press.x, press.y);
    const unclicked = { said: await status(p), ...(await residue(p)), changes: (await recorded(p)).changes.length };
    check(
      clicked.order === "brief,review,build,launch,retro" && !clicked.sorting && clicked.select !== "none" &&
        clicked.pressed === "true" && clicked.said === "Write the brief lifted. Position 1 of 5." &&
        clicked.focus === "cat-sortable-list-handle-brief" &&
        unclicked.said === "Write the brief dropped at position 1 of 5." && clean(unclicked) &&
        unclicked.changes === 0 && (await ids(p, list)) === "brief,review,build,launch,retro",
      `data: a click on a sortable handle is not a lift (${JSON.stringify({ clicked, unclicked })})`,
    );
    // A press elsewhere puts a lifted item back.
    await p.mouse.click(press.x, press.y);
    await p.keyboard.press("ArrowDown");
    const away = await rectOf(p, "#cat-sortable-form button[type=submit]:not([name])");
    await p.mouse.move(away.x + 200, away.y);
    await p.mouse.down();
    await p.mouse.up();
    await pause(300);
    const outside = { order: await ids(p, list), ...(await residue(p)) };
    check(
      outside.order === "brief,review,build,launch,retro" && clean(outside),
      `data: a press outside a lifted sortable item does not put it back (${JSON.stringify(outside)})`,
    );

    // A real mouse drag: the item follows the pointer, the page stops
    // selecting, and the drop is real DOM order — and the posted order.
    const from = await rectOf(p, handle("brief"));
    const build = await rectOf(p, item("build"));
    await p.mouse.move(from.x, from.y);
    await p.mouse.down();
    await p.mouse.move(from.x, from.y + 12, { steps: 3 });
    const lifted = await residue(p);
    const self = await rectOf(p, item("brief"));
    await p.mouse.move(from.x, from.y + 12 + (build.y + 6 - self.y), { steps: 12 });
    const during = await p.$eval(`${list} [data-sortable-dragging]`, (el) => ({
      id: el.getAttribute("data-sortable-item"),
      translate: getComputedStyle(el).translate,
      inline: el.getAttribute("style") ?? "",
      order: [...el.parentElement!.children].map((c) => c.getAttribute("data-sortable-item")).join(),
    })).catch(() => null);
    await p.mouse.up();
    await pause(400);
    const dropped = {
      order: await ids(p, list),
      posted: await posted(p, "#cat-sortable-form", "order"),
      ...(await residue(p)),
      ...(await recorded(p)),
    };
    check(
      lifted.sorting && lifted.select === "none" && during?.id === "brief" && !!during.translate &&
        during.translate !== "none" && !during.translate.startsWith("0px 0px") &&
        /--sortable-y:/.test(during.inline) && !/translate\s*:/.test(during.inline) &&
        during.order === "review,build,brief,launch,retro",
      `data: a dragged sortable item does not follow the pointer (${JSON.stringify({ lifted, during })})`,
    );
    check(
      dropped.order === "review,build,brief,launch,retro" && dropped.posted === dropped.order && clean(dropped) &&
        dropped.changes.length === 1 && dropped.changes[0]?.id === "brief" && dropped.changes[0]?.from === 0 &&
        dropped.changes[0]?.to === 2 && dropped.changes[0]?.ids.join() === dropped.order &&
        dropped.submits.length === 0,
      `data: a sortable drop does not commit DOM order and the posted order (${JSON.stringify(dropped)})`,
    );

    // Different heights: the tall item goes to the very end and back to the
    // very start (its edge, not its centre, passes a short neighbour).
    const tall = await rectOf(p, handle("review"));
    const bounds = await rectOf(p, list);
    await p.mouse.move(tall.x, tall.y);
    await p.mouse.down();
    await p.mouse.move(tall.x, bounds.bottom + 30, { steps: 16 });
    await p.mouse.up();
    await pause(400);
    const atEnd = await ids(p, list);
    const again = await rectOf(p, handle("review"));
    await p.mouse.move(again.x, again.y);
    await p.mouse.down();
    await p.mouse.move(again.x, bounds.top - 30, { steps: 16 });
    await p.mouse.up();
    await pause(400);
    const atStart = await ids(p, list);
    check(
      atEnd === "build,brief,launch,retro,review" && atStart === "review,build,brief,launch,retro",
      `data: a tall sortable item cannot pass short ones to the ends (${atEnd} → ${atStart})`,
    );

    // Every way a drag is abandoned puts the item back and leaves nothing behind.
    const abandon = async (how: string, act: () => Promise<unknown>) => {
      const before = await ids(p, list);
      const count = (await recorded(p)).changes.length;
      const end = await rectOf(p, item("retro"));
      await carry(p, handle("build"), item("build"), end.x, end.y);
      const moved = await ids(p, list);
      await act();
      await pause(400);
      const after = { order: await ids(p, list), ...(await residue(p)), changes: (await recorded(p)).changes.length };
      await p.mouse.up();
      await pause(50);
      check(
        moved !== before && after.order === before && clean(after) && after.changes === count &&
          (await ids(p, list)) === before,
        `data: a sortable drag abandoned by ${how} is not undone (${JSON.stringify({ before, moved, after })})`,
      );
    };
    await abandon("Escape", () => p.keyboard.press("Escape"));
    await abandon("pointercancel", () =>
      p.evaluate(() => {
        document.dispatchEvent(
          new PointerEvent("pointercancel", { pointerId: (globalThis as unknown as Probe).pid, bubbles: true }),
        );
      }));
    await abandon("a lost pointer capture", async () => {
      await p.evaluate(() => {
        const handle = document.querySelector("[data-sortable-dragging] [data-sortable-handle]");
        handle?.releasePointerCapture((globalThis as unknown as Probe).pid ?? 1);
      });
      // The browser reports a lost capture with the pointer's next event.
      const at = await rectOf(p, item("retro"));
      await p.mouse.move(at.x + 3, at.y + 3);
    });
    await abandon("the window losing focus", () => p.evaluate(() => globalThis.dispatchEvent(new Event("blur"))));

    // Keyboard: Space lifts, arrows move, Space drops, each step announced.
    const kb = handle("build");
    const described = await p.$eval(kb, (el) => ({
      name: el.getAttribute("aria-label"),
      pressed: el.getAttribute("aria-pressed"),
      help: document.getElementById(el.getAttribute("aria-describedby") ?? "")?.textContent ?? "",
      tag: el.tagName,
      touch: getComputedStyle(el).touchAction,
      itemTouch: getComputedStyle(el.closest("[data-sortable-item]")!).touchAction,
    }));
    check(
      described.tag === "BUTTON" && described.name === "Reorder Build" && described.pressed === "false" &&
        described.help.startsWith("Press Space or Enter to lift") && described.touch === "none" &&
        described.itemTouch === "auto",
      `data: sortable handle is not a described button that alone owns the touch (${JSON.stringify(described)})`,
    );
    const changesBefore = (await recorded(p)).changes.length;
    await p.focus(kb);
    await p.keyboard.press("Space");
    await pause(60);
    const said = [await status(p)];
    const up = await p.$eval(kb, (el) => ({
      pressed: el.getAttribute("aria-pressed"),
      lifted: el.closest("[data-sortable-item]")!.hasAttribute("data-sortable-lifted"),
      ring: getComputedStyle(el.closest("[data-sortable-item]")!).outlineStyle,
    }));
    await p.keyboard.press("ArrowDown");
    await pause(60);
    said.push(await status(p));
    const stepped = { order: await ids(p, list), focus: await p.evaluate(() => document.activeElement?.id) };
    await p.keyboard.press("ArrowDown");
    await p.keyboard.press("Space");
    await pause(400);
    said.push(await status(p));
    const kbDrop = {
      order: await ids(p, list),
      posted: await posted(p, "#cat-sortable-form", "order"),
      focus: await p.evaluate(() => document.activeElement?.id),
      ...(await residue(p)),
      changes: (await recorded(p)).changes,
    };
    check(
      up.pressed === "true" && up.lifted && up.ring === "solid" &&
        said[0] === "Build lifted. Position 2 of 5." && said[1] === "Build moved to position 3 of 5." &&
        said[2] === "Build dropped at position 4 of 5." && stepped.order === "review,brief,build,launch,retro" &&
        stepped.focus === "cat-sortable-list-handle-build",
      `data: sortable keyboard lift and move (${JSON.stringify({ up, said, stepped })})`,
    );
    check(
      kbDrop.order === "review,brief,launch,build,retro" && kbDrop.posted === kbDrop.order &&
        kbDrop.focus === "cat-sortable-list-handle-build" && clean(kbDrop) &&
        kbDrop.changes.length === changesBefore + 1 && kbDrop.changes.at(-1)?.from === 1 &&
        kbDrop.changes.at(-1)?.to === 3,
      `data: sortable keyboard drop (${JSON.stringify(kbDrop)})`,
    );
    // Escape puts it back and says so; so does focus leaving; Home / End jump.
    await p.keyboard.press("Enter");
    await p.keyboard.press("Home");
    await pause(60);
    const home = await ids(p, list);
    await p.keyboard.press("Escape");
    await pause(400);
    const undone = { order: await ids(p, list), said: await status(p), ...(await residue(p)) };
    await p.keyboard.press("Enter");
    await p.keyboard.press("End");
    await pause(60);
    const end = await ids(p, list);
    await p.keyboard.press("Tab");
    await pause(400);
    const left = { order: await ids(p, list), said: await status(p), ...(await residue(p)) };
    check(
      home === "build,review,brief,launch,retro" && undone.order === "review,brief,launch,build,retro" &&
        undone.said === "Reorder cancelled. Build is back at position 4 of 5." && clean(undone) &&
        end === "review,brief,launch,retro,build" && left.order === undone.order && left.said === undone.said &&
        clean(left) && (await recorded(p)).changes.length === changesBefore + 1,
      `data: sortable Escape / focus leaving does not restore the order (${
        JSON.stringify({ home, undone, end, left })
      })`,
    );

    // labels: the wording is the caller's.
    await show(p, "#cat-sortable-labels");
    await p.focus("#cat-sortable-labels-handle-track1");
    const own = [
      await p.$eval(
        "#cat-sortable-labels-handle-track1",
        (el) =>
          `${el.getAttribute("aria-label")}|${
            document.getElementById(el.getAttribute("aria-describedby")!)?.textContent
          }`,
      ),
    ];
    await p.keyboard.press("Space");
    await pause(60);
    own.push(await status(p));
    await p.keyboard.press("ArrowDown");
    await pause(60);
    own.push(await status(p));
    await p.keyboard.press("Escape");
    await pause(300);
    own.push(await status(p));
    check(
      own.join("#") ===
        "Move Intro|Space picks up, arrows move, Space puts down, Escape undoes.#Picked up Intro, 1 of 3.#Intro is now 2 of 3.#Intro went back to 1 of 3.",
      `data: sortable labels are not the caller's wording (${own.join("#")})`,
    );

    // No handle: the item itself is the grip, for the pointer and the keyboard.
    const whole = "#cat-sortable-whole";
    await show(p, whole);
    const grab = await p.$eval(`${whole} [data-sortable-item="p1"]`, (el) => ({
      tab: el.getAttribute("tabindex"),
      grab: el.hasAttribute("data-sortable-grab"),
      handles: el.querySelectorAll("[data-sortable-handle]").length,
      described: !!document.getElementById(el.getAttribute("aria-describedby") ?? ""),
    }));
    const p3 = await rectOf(p, `${whole} [data-sortable-item="p3"]`);
    await carry(p, `${whole} [data-sortable-item="p1"]`, `${whole} [data-sortable-item="p1"]`, p3.x, p3.y + 4);
    await p.mouse.up();
    await pause(400);
    const wholeDrag = await ids(p, whole);
    await p.focus(`${whole} [data-sortable-item="p1"]`);
    await p.keyboard.press("Enter");
    await p.keyboard.press("ArrowUp");
    await p.keyboard.press("Enter");
    await pause(400);
    const wholeKeys = { order: await ids(p, whole), said: await status(p), ...(await residue(p)) };
    check(
      grab.tab === "0" && grab.grab && grab.handles === 0 && grab.described && wholeDrag === "p2,p3,p1,p4" &&
        wholeKeys.order === "p2,p1,p3,p4" && wholeKeys.said === "Reliability dropped at position 2 of 4." &&
        clean(wholeKeys),
      `data: a handle-less sortable item is not its own grip (${JSON.stringify({ grab, wholeDrag, wholeKeys })})`,
    );

    // A row: sideways drag, kept to the row's axis.
    const row = "#cat-sortable-row";
    await show(p, row);
    const c3 = await rectOf(p, `${row} [data-sortable-item="col3"]`);
    await carry(p, "#cat-sortable-row-handle-col1", `${row} [data-sortable-item="col1"]`, c3.x + 10, c3.y + 60);
    const axis = await p.$eval(`${row} [data-sortable-dragging]`, (el) => getComputedStyle(el).translate).catch(() =>
      ""
    );
    await p.mouse.up();
    await pause(400);
    const rowOrder = await ids(p, row);
    check(
      rowOrder === "col2,col3,col1,col4" && /^-?[\d.]+px( 0px)?$/.test(axis) && !axis.startsWith("0px"),
      `data: horizontal sortable drag (${rowOrder}, translate ${axis})`,
    );
    // Right to left: the row is mirrored, so are the arrow keys.
    const rtl = "#cat-sortable-rtl";
    await show(p, rtl);
    const mirrored = await p.$eval(rtl, (el) => {
      const [a, b] = [...el.querySelectorAll("[data-sortable-item]")].map((i) => i.getBoundingClientRect().left);
      return a > b;
    });
    await p.focus("#cat-sortable-rtl-handle-rtl1");
    await p.keyboard.press("Space");
    await p.keyboard.press("ArrowLeft");
    await pause(60);
    const rtlKey = await ids(p, rtl);
    await p.keyboard.press("ArrowRight");
    await p.keyboard.press("Escape");
    await pause(300);
    const r3 = await rectOf(p, `${rtl} [data-sortable-item="rtl3"]`);
    await carry(p, "#cat-sortable-rtl-handle-rtl1", `${rtl} [data-sortable-item="rtl1"]`, r3.x - 10, r3.y);
    await p.mouse.up();
    await pause(400);
    const rtlDrag = await ids(p, rtl);
    check(
      mirrored && rtlKey === "rtl2,rtl1,rtl3,rtl4" && rtlDrag === "rtl2,rtl3,rtl1,rtl4",
      `data: right-to-left sortable row (${JSON.stringify({ mirrored, rtlKey, rtlDrag })})`,
    );

    // A grid: a tile moves freely and takes the nearest place; ↓ moves a row.
    const grid = "#cat-sortable-grid";
    await show(p, grid);
    const cols = await p.$eval(grid, (el) => {
      const tops = [...el.querySelectorAll("[data-sortable-item]")].map((i) => i.getBoundingClientRect().top);
      return tops.filter((t) => Math.abs(t - tops[0]!) < 2).length;
    });
    const tLast = await rectOf(p, `${grid} [data-sortable-item="tile8"]`);
    await carry(p, "#cat-sortable-grid-handle-tile1", `${grid} [data-sortable-item="tile1"]`, tLast.x, tLast.y, 14);
    await p.mouse.up();
    await pause(400);
    const gridDrag = await ids(p, grid);
    await p.focus("#cat-sortable-grid-handle-tile2");
    await p.keyboard.press("Space");
    await p.keyboard.press("ArrowDown");
    await p.keyboard.press("Space");
    await pause(400);
    const gridKey = (await ids(p, grid)).split(",").indexOf("tile2");
    check(
      cols >= 2 && cols < 8 && gridDrag === "tile2,tile3,tile4,tile5,tile6,tile7,tile8,tile1" && gridKey === cols,
      `data: sortable grid (${JSON.stringify({ cols, gridDrag, gridKey })})`,
    );

    // Table rows: the DataTable is the container, a row is the item, and
    // the hidden inputs — pointed at a form elsewhere — post in row order.
    const rows = "#cat-sortable-rows";
    await show(p, rows);
    const s3 = await rectOf(p, `${rows} tr[data-sortable-item="s3"]`);
    await carry(p, "#cat-sortable-rows-handle-s1", `${rows} tr[data-sortable-item="s1"]`, s3.x, s3.y + 4);
    const rowDrag = await p.$eval(`${rows} tr[data-sortable-dragging]`, (el) => ({
      translate: getComputedStyle(el).translate,
      parent: el.parentElement!.tagName,
    })).catch(() => null);
    await p.mouse.up();
    await pause(400);
    const table = {
      order: await ids(p, rows),
      posted: await posted(p, "#cat-sortable-rows-form", "step"),
      cells: await p.$$eval(`${rows} tbody tr`, (trs) => trs.map((tr) => tr.children[1]!.textContent!.trim()).join()),
      ...(await residue(p)),
    };
    check(
      rowDrag?.parent === "TBODY" && !!rowDrag.translate && rowDrag.translate !== "none" &&
        table.order === "s2,s3,s1,s4" && table.posted === table.order &&
        table.cells === "Run the migration,Smoke test,Freeze the branch,Announce" && clean(table),
      `data: sortable table rows (${JSON.stringify({ rowDrag, table })})`,
    );

    // Near the edge of its scroll box the box scrolls, and the item goes with it.
    const scroll = "#cat-sortable-scroll";
    await show(p, "#cat-sortable-box");
    const boxRect = await rectOf(p, "#cat-sortable-box");
    const sh = await rectOf(p, "#cat-sortable-scroll-handle-stop1");
    await p.mouse.move(sh.x, sh.y);
    await p.mouse.down();
    await p.mouse.move(sh.x, boxRect.bottom - 8, { steps: 8 });
    await pause(900);
    const scrolled = await p.$eval("#cat-sortable-box", (el) => el.scrollTop);
    await p.mouse.up();
    await pause(400);
    const stop = (await ids(p, scroll)).split(",").indexOf("stop1");
    check(
      scrolled > 40 && stop > 4,
      `data: sortable does not scroll its box at the edge (scrollTop ${scrolled}, index ${stop})`,
    );

    // autosubmit: a drop that changed the order submits the form, once.
    await show(p, "#cat-sortable-auto");
    const submitsBefore = (await recorded(p)).submits.length;
    await p.focus("#cat-sortable-auto-handle-fav1");
    await p.keyboard.press("Space");
    await p.keyboard.press("Space"); // lifted and dropped where it was: nothing to submit
    await pause(60);
    const idle = (await recorded(p)).submits.length;
    await p.keyboard.press("Space");
    await p.keyboard.press("ArrowDown");
    await p.keyboard.press("Space");
    await pause(100);
    const auto = (await recorded(p)).submits.slice(submitsBefore);
    check(
      idle === submitsBefore && auto.length === 1 && auto[0]?.form === "cat-sortable-auto-form" &&
        auto[0]?.fields === "favourite=fav2&favourite=fav1&favourite=fav3",
      `data: sortable autosubmit (${JSON.stringify({ idle: idle - submitsBefore, auto })})`,
    );

    // disabled: handles are off and nothing drags.
    await show(p, "#cat-sortable-off");
    const offHandle = await rectOf(p, "#cat-sortable-off-handle-lock1");
    const offLast = await rectOf(p, '#cat-sortable-off [data-sortable-item="lock3"]');
    await p.mouse.move(offHandle.x, offHandle.y);
    await p.mouse.down();
    await p.mouse.move(offHandle.x, offLast.y, { steps: 8 });
    const offMid = await residue(p);
    await p.mouse.up();
    const off = {
      order: await ids(p, "#cat-sortable-off"),
      disabled: await p.$$eval(
        "#cat-sortable-off [data-sortable-handle]",
        (els) => els.every((el) => (el as HTMLButtonElement).disabled),
      ),
      posted: await p.$$eval(
        "#cat-sortable-off [data-sortable-value]",
        (els) => els.map((el) => (el as HTMLInputElement).value).join(),
      ),
    };
    check(
      off.order === "lock1,lock2,lock3" && off.disabled && off.posted === off.order && !offMid.sorting,
      `data: a disabled sortable still drags (${JSON.stringify({ off, offMid })})`,
    );

    // After a swap replaced the list: the new markup is wired and works.
    await show(p, "#cat-sortable-labels");
    await p.evaluate(() => {
      const old = document.querySelector("#cat-sortable-labels")!;
      const fresh = old.cloneNode(true) as HTMLElement;
      // What the server would send: none of the script's own marks.
      fresh.removeAttribute("data-sortable-ready");
      fresh.removeAttribute("data-sortable-help");
      fresh.querySelectorAll("[data-sortable-handle]").forEach((h) => {
        h.removeAttribute("aria-describedby");
        h.removeAttribute("aria-pressed");
      });
      old.replaceWith(fresh);
      fresh.dispatchEvent(new CustomEvent("rapid:swapped", { bubbles: true, detail: { method: "post" } }));
    });
    const rewired = await p.$eval("#cat-sortable-labels-handle-track1", (el) => ({
      pressed: el.getAttribute("aria-pressed"),
      help: document.getElementById(el.getAttribute("aria-describedby") ?? "")?.textContent,
    }));
    const swLast = await rectOf(p, '#cat-sortable-labels [data-sortable-item="track3"]');
    await carry(
      p,
      "#cat-sortable-labels-handle-track1",
      '#cat-sortable-labels [data-sortable-item="track1"]',
      swLast.x,
      swLast.y + 6,
    );
    await p.mouse.up();
    await pause(400);
    const swapped = { order: await ids(p, "#cat-sortable-labels"), ...(await residue(p)) };
    check(
      rewired.pressed === "false" && !!rewired.help?.startsWith("Space picks up") &&
        swapped.order === "track2,track3,track1" && clean(swapped),
      `data: a sortable list swapped in is not re-initialised (${JSON.stringify({ rewired, swapped })})`,
    );
    // A swap that takes the list away mid-drag leaves nothing behind.
    const gone = await rectOf(p, "#cat-sortable-labels-handle-track2");
    await p.mouse.move(gone.x, gone.y);
    await p.mouse.down();
    await p.mouse.move(gone.x, gone.y + 30, { steps: 4 });
    await p.evaluate(() => {
      const old = document.querySelector("#cat-sortable-labels")!;
      const holder = old.parentElement!;
      old.remove();
      holder.dispatchEvent(new CustomEvent("rapid:swapped", { bubbles: true, detail: { method: "post" } }));
    });
    const orphan = await residue(p);
    await p.mouse.up();
    check(
      clean(orphan),
      `data: a sortable list swapped away mid-drag leaves the page marked (${JSON.stringify(orphan)})`,
    );
    await p.close();
  });

  // Reduced motion: the order changes, nothing slides.
  await block("Sortable motion", async () => {
    const p = await open("sortable", { reduced: true });
    await show(p, "#cat-sortable-list");
    await p.focus("#cat-sortable-list-handle-brief");
    await p.keyboard.press("Space");
    await p.keyboard.press("ArrowDown");
    const still = await p.$eval("#cat-sortable-list", (el) => ({
      order: [...el.querySelectorAll("[data-sortable-item]")].map((i) => i.getAttribute("data-sortable-item")).join(),
      // The slides are script animations; reset.css's 0.01ms transitions are not motion.
      running: [...el.children].reduce(
        (n, c) => n + c.getAnimations().filter((a) => !(a instanceof CSSTransition)).length,
        0,
      ),
    }));
    await p.keyboard.press("Escape");
    check(
      still.order === "review,brief,build,launch,retro" && still.running === 0,
      `data: sortable still slides under reduced motion (${JSON.stringify(still)})`,
    );
    await p.close();
    // …and with motion allowed the neighbours do slide.
    const m = await open("sortable");
    await show(m, "#cat-sortable-list");
    // Slowed down, so counting the slides is not a race.
    await m.$eval("#cat-sortable-list", (el) => (el as HTMLElement).style.setProperty("--sortable-duration", "3s"));
    await m.focus("#cat-sortable-list-handle-brief");
    await m.keyboard.press("Space");
    await m.keyboard.press("ArrowDown");
    const sliding = await m.$eval(
      "#cat-sortable-list",
      (el) =>
        [...el.children].reduce(
          (n, c) => n + c.getAnimations().filter((a) => !(a instanceof CSSTransition)).length,
          0,
        ),
    );
    check(sliding >= 2, `data: sortable neighbours do not slide (FLIP) when an item moves (${sliding} animations)`);
    await m.close();
  });

  // A finger, at 375px: the handle drags at once; a handle-less item
  // lifts after a press-and-hold, and a quick swipe on it is not a drag.
  await block("Sortable touch", async () => {
    const p = await open("sortable", { width: 375, height: 800, touch: true });
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check(overflow <= 0, `data: sortable page overflows a phone by ${overflow}px`);
    const list = "#cat-sortable-list";
    await show(p, list);
    const from = await rectOf(p, "#cat-sortable-list-handle-brief");
    const to = await rectOf(p, `${list} [data-sortable-item="build"]`);
    const target = await p.$eval("#cat-sortable-list-handle-brief", (el) => {
      const r = el.getBoundingClientRect();
      return Math.min(r.width, r.height);
    });
    const pageY = await p.evaluate(() => scrollY);
    await p.touchscreen.touchStart(from.x, from.y);
    for (let i = 1; i <= 10; i++) await p.touchscreen.touchMove(from.x, from.y + ((to.y + 8 - from.y) * i) / 10);
    const midTouch = await residue(p);
    await p.touchscreen.touchEnd();
    await pause(400);
    const touched = {
      order: await ids(p, list),
      scrolled: (await p.evaluate(() => scrollY)) - pageY,
      ...(await residue(p)),
    };
    check(
      target >= 24 && midTouch.sorting && touched.order === "review,build,brief,launch,retro" &&
        touched.scrolled === 0 &&
        clean(touched),
      `data: sortable touch drag on a handle (${JSON.stringify({ target, midTouch, touched })})`,
    );
    const whole = "#cat-sortable-whole";
    await show(p, whole);
    const a = await rectOf(p, `${whole} [data-sortable-item="p1"]`);
    const b = await rectOf(p, `${whole} [data-sortable-item="p3"]`);
    // A swipe: the finger moves at once.
    await p.touchscreen.touchStart(a.x, a.y);
    for (let i = 1; i <= 6; i++) await p.touchscreen.touchMove(a.x, a.y + ((b.y - a.y) * i) / 6);
    const swipe = await residue(p);
    await p.touchscreen.touchEnd();
    await pause(200);
    const swiped = await ids(p, whole);
    // A hold, then the move.
    await show(p, whole);
    const a2 = await rectOf(p, `${whole} [data-sortable-item="p1"]`);
    const b2 = await rectOf(p, `${whole} [data-sortable-item="p3"]`);
    await p.touchscreen.touchStart(a2.x, a2.y);
    await pause(450);
    const held = await residue(p);
    for (let i = 1; i <= 8; i++) await p.touchscreen.touchMove(a2.x, a2.y + ((b2.y + 6 - a2.y) * i) / 8);
    await p.touchscreen.touchEnd();
    await pause(400);
    const holdDrag = { order: await ids(p, whole), ...(await residue(p)) };
    check(
      !swipe.sorting && swiped === "p1,p2,p3,p4" && held.sorting && holdDrag.order === "p2,p3,p1,p4" && clean(holdDrag),
      `data: sortable handle-less touch (swipe vs hold) (${JSON.stringify({ swipe, swiped, held, holdDrag })})`,
    );
    await p.close();
  });

  // Without the script: no handles, Move up / Move down submit buttons, and
  // the order inputs are all there to post.
  await block("Sortable without JavaScript", async () => {
    const p = await open("sortable", { js: false });
    const plain = await p.evaluate(() => {
      const shown = (el: Element | null) => !!el && (el as HTMLElement).offsetParent !== null;
      const list = document.querySelector("#cat-sortable-list")!;
      const steps = [...list.querySelectorAll<HTMLButtonElement>(".sortable__fallback button")];
      const form = document.querySelector<HTMLFormElement>("#cat-sortable-form")!;
      return {
        handles: [...document.querySelectorAll("[data-sortable-handle]")].filter(shown).length,
        steps: steps.filter(shown).map((b) => `${b.type}:${b.name}=${b.value}${b.disabled ? ":off" : ""}`),
        named: steps[1]?.getAttribute("aria-label"),
        posted: new FormData(form).getAll("order").join(),
        withStep: new FormData(form, steps[1]).get("order-down"),
        rows: new FormData(document.querySelector<HTMLFormElement>("#cat-sortable-rows-form")!).getAll("step").join(),
        noFallback: [...document.querySelectorAll("#cat-sortable-labels .sortable__fallback")].length,
      };
    });
    check(
      plain.handles === 0 && plain.steps.length === 10 && plain.steps[0] === "submit:order-up=brief:off" &&
        plain.steps[1] === "submit:order-down=brief" && plain.steps[9] === "submit:order-down=retro:off" &&
        plain.named === "Move Write the brief down" && plain.posted === "brief,review,build,launch,retro" &&
        plain.withStep === "brief" && plain.rows === "s1,s2,s3,s4" && plain.noFallback === 0,
      `data: sortable without JavaScript (${JSON.stringify(plain)})`,
    );
    await p.close();
  });

  /* -------------------------------------------------------- InlineEdit */
  const state = (p: Page, id: string) =>
    p.$eval(`#${id}`, (root) => {
      const shown = (el: Element | null) => !!el && (el as HTMLElement).offsetParent !== null;
      const input = root.querySelector<HTMLInputElement | HTMLTextAreaElement>("[data-inline-edit-input]")!;
      const text = root.querySelector<HTMLButtonElement>("[data-inline-edit-open]")!;
      const active = document.activeElement;
      return {
        editing: root.hasAttribute("data-editing"),
        text: shown(text),
        input: shown(input),
        save: shown(root.querySelector("[data-inline-edit-save]")),
        cancel: shown(root.querySelector("[data-inline-edit-cancel]")),
        value: input.value,
        shownValue: root.querySelector("[data-inline-edit-value]")!.textContent,
        empty: root.querySelector("[data-inline-edit-value]")!.hasAttribute("data-empty"),
        focus: active === input ? "input" : active === text ? "text" : active?.tagName ?? "",
        selected: active === input && "selectionStart" in input ? `${input.selectionStart}-${input.selectionEnd}` : "",
        error: root.querySelector(".form-field__error")?.textContent ?? "",
        invalid: input.getAttribute("aria-invalid"),
        proxy: input.getAttribute("data-validate-proxy"),
        saving: root.hasAttribute("data-saving"),
        busy: root.getAttribute("aria-busy"),
        readOnly: input.readOnly,
        loading: !!root.querySelector("[data-inline-edit-save].btn--loading"),
      };
    });
  /** Submits are recorded, not navigated; `inline-edit:*` events too. */
  const trap = (p: Page) =>
    p.evaluate(() => {
      const w = globalThis as unknown as Probe;
      w.submits = [];
      w.events = [];
      for (const type of ["inline-edit:open", "inline-edit:cancel", "inline-edit:save"]) {
        document.addEventListener(type, (e) =>
          w.events.push(`${type.split(":")[1]}:${JSON.stringify((e as CustomEvent).detail)}`));
      }
      // Bubbling on document, like the rAPId runtime: with `window.fakeRuntime`
      // it also emits the runtime's rapid:request on the form's target.
      document.addEventListener("submit", (e) => {
        e.preventDefault();
        const form = e.target as HTMLFormElement;
        w.submits.push({
          form: form.id,
          fields: [...new FormData(form).entries()].map(([k, v]) =>
            `${k}=${v}`
          ).join("&"),
        });
        if (!w.fakeRuntime) {
          return;
        }
        const target = document.querySelector(form.getAttribute("data-target") ?? "") ?? form;
        target.dispatchEvent(
          new CustomEvent("rapid:request", { bubbles: true, detail: { url: form.action, method: "POST" } }),
        );
      });
    });
  const trapped = (p: Page) =>
    p.evaluate(() => ({
      submits: (globalThis as unknown as Probe).submits,
      events: (globalThis as unknown as Probe).events,
    }));
  /** Replaces the focused field's text by typing. */
  const type = async (p: Page, text: string) => {
    await p.evaluate(() => (document.activeElement as HTMLInputElement).select?.());
    await p.keyboard.press("Backspace");
    if (text) await p.keyboard.type(text);
  };

  await block("InlineEdit", async () => {
    const p = await open("inline-edit");
    await trap(p);

    // Reads as text; the text is a button that opens the field.
    await show(p, "#cat-ie-md");
    const idle = await state(p, "cat-ie-md");
    const named = await p.$eval("#cat-ie-md", (root) => ({
      tag: root.tagName,
      method: root.getAttribute("method"),
      button: root.querySelector("[data-inline-edit-open]")!.textContent,
      field: root.querySelector("[data-inline-edit-input]")!.getAttribute("aria-label"),
      icon: !!root.querySelector("[data-inline-edit-open] svg"),
    }));
    check(
      !idle.editing && idle.text && !idle.input && !idle.save && !idle.cancel && idle.proxy === "#cat-ie-md-text" &&
        named.tag === "FORM" && named.method === "post" && named.button === "Edit Client: Northwind Traders" &&
        named.field === "Client" && named.icon,
      `data: InlineEdit at rest is not text you can press (${JSON.stringify({ idle, named })})`,
    );
    await p.click("#cat-ie-md-text");
    const opened = await state(p, "cat-ie-md");
    check(
      opened.editing && !opened.text && opened.input && opened.save && opened.cancel && opened.focus === "input" &&
        opened.selected === "0-17" && opened.proxy === null,
      `data: InlineEdit does not open its field (${JSON.stringify(opened)})`,
    );
    // Escape: the value comes back, focus returns to the text.
    await type(p, "Contoso");
    await p.keyboard.press("Escape");
    const escaped = await state(p, "cat-ie-md");
    check(
      !escaped.editing && escaped.value === "Northwind Traders" && escaped.shownValue === "Northwind Traders" &&
        escaped.focus === "text" && escaped.text && !escaped.input,
      `data: InlineEdit Escape does not restore the value and the focus (${JSON.stringify(escaped)})`,
    );
    // Cancel: the same, by button (opened from the keyboard this time).
    await p.keyboard.press("Enter");
    await type(p, "Fabrikam");
    await p.click("#cat-ie-md [data-inline-edit-cancel]");
    const cancelled = await state(p, "cat-ie-md");
    check(
      !cancelled.editing && cancelled.value === "Northwind Traders" && cancelled.focus === "text",
      `data: InlineEdit Cancel does not restore the value and the focus (${JSON.stringify(cancelled)})`,
    );
    // Enter saves: the form itself submits, with the field's value.
    await p.click("#cat-ie-md-text");
    await type(p, "Contoso");
    await p.keyboard.press("Enter");
    const saved = await trapped(p);
    check(
      saved.submits.length === 1 && saved.submits[0]?.form === "cat-ie-md" &&
        saved.submits[0]?.fields === "title=Contoso" &&
        saved.events.join("|") ===
          'open:{"name":"title","value":"Northwind Traders"}|cancel:{"name":"title","value":"Northwind Traders"}|' +
            'open:{"name":"title","value":"Northwind Traders"}|cancel:{"name":"title","value":"Northwind Traders"}|' +
            'open:{"name":"title","value":"Northwind Traders"}|save:{"name":"title","value":"Contoso","previous":"Northwind Traders"}',
      `data: InlineEdit Enter does not submit the form (${JSON.stringify(saved)})`,
    );
    await p.keyboard.press("Escape");

    // Sizes: sm reads smaller than md, lg as a title; the controls follow.
    const sizes = await p.evaluate(() =>
      ["sm", "md", "lg"].map((size) => {
        const root = document.querySelector(`#cat-ie-${size}`)!;
        const text = root.querySelector("[data-inline-edit-value]")!;
        return { font: parseFloat(getComputedStyle(text).fontSize), weight: getComputedStyle(text).fontWeight };
      })
    );
    check(
      sizes[0]!.font < sizes[1]!.font && sizes[1]!.font < sizes[2]!.font && Number(sizes[2]!.weight) >= 600,
      `data: InlineEdit sizes (${JSON.stringify(sizes)})`,
    );

    // The pending state, from the runtime's own events — then the reply
    // replaces the component and focus goes to the new text.
    await show(p, "#cat-ie-rapid");
    await p.evaluate(() => ((globalThis as unknown as Probe).fakeRuntime = true));
    const rapidIdle = await p.$eval("#cat-ie-rapid", (root) => ({
      csrf: root.querySelector<HTMLInputElement>('input[type=hidden][name="_csrf"]')?.value,
      button: root.querySelector("[data-inline-edit-open]")!.textContent,
      save: root.querySelector("[data-inline-edit-save]")!.textContent,
      label: root.querySelector("label")?.textContent,
    }));
    // The visible label opens the editor too (its field is not drawn while shut).
    await p.click("#cat-ie-rapid label");
    const byLabel = await state(p, "cat-ie-rapid");
    await type(p, "Artemis");
    await p.keyboard.press("Enter");
    const pending = await state(p, "cat-ie-rapid");
    const sent = (await trapped(p)).submits.at(-1);
    check(
      rapidIdle.csrf === "catalogue-token" && rapidIdle.button === "Rename Project name: Apollo" &&
        rapidIdle.save === "Rename" && rapidIdle.label === "Project name" && byLabel.editing &&
        byLabel.focus === "input",
      `data: InlineEdit label, csrfToken and labels (${JSON.stringify({ rapidIdle, byLabel })})`,
    );
    check(
      pending.saving && pending.busy === "true" && pending.readOnly && pending.loading && pending.editing &&
        sent?.fields === "_csrf=catalogue-token&project=Artemis",
      `data: InlineEdit shows no pending state on rapid:request (${JSON.stringify({ pending, sent })})`,
    );
    await p.evaluate(() => {
      const old = document.querySelector("#cat-ie-rapid")!;
      const fresh = old.cloneNode(true) as HTMLElement;
      // The server's reply: the component at rest, with the saved value.
      for (const name of ["data-editing", "data-saving", "aria-busy"]) fresh.removeAttribute(name);
      const input = fresh.querySelector<HTMLInputElement>("[data-inline-edit-input]")!;
      input.setAttribute("value", "Artemis");
      input.removeAttribute("readonly");
      input.removeAttribute("data-validate-proxy");
      fresh.querySelector("[data-inline-edit-save]")!.classList.remove("btn--loading");
      fresh.querySelector("[data-inline-edit-value]")!.textContent = "Artemis";
      old.replaceWith(fresh);
      fresh.dispatchEvent(new CustomEvent("rapid:swapped", { bubbles: true, detail: { status: 200, method: "POST" } }));
    });
    const replaced = await state(p, "cat-ie-rapid");
    check(
      !replaced.editing && !replaced.saving && replaced.busy === null && replaced.shownValue === "Artemis" &&
        replaced.focus === "text" && replaced.proxy === "#cat-ie-rapid-text",
      `data: InlineEdit after the reply swapped in (${JSON.stringify(replaced)})`,
    );
    // A failed request: the editor stays open, says so, and a retry is not blocked.
    await p.keyboard.press("Enter");
    await type(p, "Gemini");
    await p.keyboard.press("Enter");
    await p.$eval(
      "#cat-ie-rapid",
      (root) =>
        root.dispatchEvent(new CustomEvent("rapid:error", { bubbles: true, detail: { status: 500, body: "" } })),
    );
    const failed = await state(p, "cat-ie-rapid");
    const retries = (await trapped(p)).submits.length;
    await p.keyboard.press("Enter");
    const retried = { count: (await trapped(p)).submits.length, ...(await state(p, "cat-ie-rapid")) };
    await p.$eval(
      "#cat-ie-rapid",
      (root) => root.dispatchEvent(new CustomEvent("rapid:error", { bubbles: true, detail: { status: 0, body: "" } })),
    );
    await p.keyboard.type("x");
    const edited = await state(p, "cat-ie-rapid");
    await p.keyboard.press("Escape");
    const after = await state(p, "cat-ie-rapid");
    check(
      failed.editing && !failed.saving && !failed.readOnly && !failed.loading && failed.busy === null &&
        failed.error === "The name was not saved." && failed.invalid === "true" && failed.focus === "input" &&
        failed.value === "Gemini" && retried.count === retries + 1 && retried.saving && retried.error === "" &&
        edited.error === "" && edited.value === "Geminix" && !after.editing && after.value === "Artemis" &&
        after.error === "",
      `data: InlineEdit after rapid:error (${JSON.stringify({ failed, retried, edited, after })})`,
    );
    await p.evaluate(() => ((globalThis as unknown as Probe).fakeRuntime = false));

    // Native constraints, reported by form.js in the field's own slot.
    await show(p, "#cat-ie-required");
    await p.click("#cat-ie-required-text");
    const maxLength = await p.$eval(
      "#cat-ie-required-input",
      (el) => `${(el as HTMLInputElement).maxLength}|${(el as HTMLInputElement).required}`,
    );
    await type(p, "");
    const before = (await trapped(p)).submits.length;
    await p.keyboard.press("Enter");
    const missing = { count: (await trapped(p)).submits.length - before, ...(await state(p, "cat-ie-required")) };
    await p.keyboard.type("ACME!");
    const pattern = await state(p, "cat-ie-required");
    const slot = await p.$eval("#cat-ie-required", (root) => {
      const error = root.querySelector(".form-field__error")!;
      return {
        id: error.id,
        inField: error.parentElement!.classList.contains("inline-edit__field"),
        described: root.querySelector("[data-inline-edit-input]")!.getAttribute("aria-describedby"),
        novalidate: root.hasAttribute("novalidate"),
      };
    });
    await p.keyboard.press("Escape");
    const cleared = await state(p, "cat-ie-required");
    check(
      maxLength === "12|true" && missing.count === 0 && missing.editing && missing.error === "A handle is required." &&
        missing.invalid === "true" && missing.focus === "input" &&
        pattern.error === "Lowercase letters and digits only." && slot.id === "cat-ie-required-input-error" &&
        slot.inField && slot.described === slot.id && slot.novalidate && !cleared.editing && cleared.value === "acme" &&
        cleared.error === "" && cleared.invalid === null && cleared.focus === "text",
      `data: InlineEdit native constraints (${JSON.stringify({ maxLength, missing, pattern, slot, cleared })})`,
    );

    // The server's error: rendered open; Cancel goes back to what is stored.
    await show(p, "#cat-ie-error");
    const rejected = await state(p, "cat-ie-error");
    await p.click("#cat-ie-error [data-inline-edit-cancel]");
    const backed = await state(p, "cat-ie-error");
    check(
      rejected.editing && rejected.input && rejected.value === "spring sale" &&
        rejected.error === "A slug cannot contain spaces." && rejected.invalid === "true" && !backed.editing &&
        backed.value === "spring-sale" && backed.shownValue === "spring-sale" && backed.error === "" &&
        backed.invalid === null && backed.focus === "text",
      `data: InlineEdit server error and savedValue (${JSON.stringify({ rejected, backed })})`,
    );

    // blur: save / cancel / keep.
    const blurOut = async (id: string, text: string | null) => {
      await show(p, `#${id}`);
      await p.click(`#${id}-text`);
      if (text !== null) await type(p, text);
      const count = (await trapped(p)).submits.length;
      await p.click("h1");
      await pause(80);
      return { sent: (await trapped(p)).submits.slice(count), ...(await state(p, id)) };
    };
    const blurSave = await blurOut("cat-ie-blur-save", "Final");
    await p.$eval("#cat-ie-blur-save", (root) => {
      (root.querySelector("[data-inline-edit-input]") as HTMLInputElement).value = "Draft";
      root.querySelector<HTMLButtonElement>("[data-inline-edit-cancel]")!.click();
    });
    const blurSame = await blurOut("cat-ie-blur-save", null);
    const blurCancel = await blurOut("cat-ie-blur-cancel", "Final");
    const blurKeep = await blurOut("cat-ie-blur-keep", "Final");
    check(
      blurSave.sent.length === 1 && blurSave.sent[0]?.fields === "label=Final" && blurSame.sent.length === 0 &&
        !blurSame.editing && blurCancel.sent.length === 0 && !blurCancel.editing && blurCancel.value === "Draft" &&
        blurCancel.focus !== "text" && blurKeep.sent.length === 0 && blurKeep.editing && blurKeep.value === "Final",
      `data: InlineEdit blur modes (${JSON.stringify({ blurSave, blurSame, blurCancel, blurKeep })})`,
    );
    await p.$eval("#cat-ie-blur-keep [data-inline-edit-cancel]", (el) => (el as HTMLButtonElement).click());

    // multiline: Enter is a line, Ctrl+Enter saves; the text keeps its lines.
    await show(p, "#cat-ie-notes");
    const lines = await p.$eval("#cat-ie-notes [data-inline-edit-value]", (el) => ({
      space: getComputedStyle(el).whiteSpace,
      tall: el.getBoundingClientRect().height > parseFloat(getComputedStyle(el).lineHeight) * 1.5,
    }));
    await p.click("#cat-ie-notes-text");
    const area = await p.$eval("#cat-ie-notes-input", (el) => `${el.tagName}:${document.activeElement === el}`);
    const count = (await trapped(p)).submits.length;
    await p.keyboard.press("Enter");
    await p.keyboard.type("Done");
    const typed = (await trapped(p)).submits.length - count;
    await p.keyboard.down("Control");
    await p.keyboard.press("Enter");
    await p.keyboard.up("Control");
    const multi = (await trapped(p)).submits.slice(count);
    await p.keyboard.press("Escape");
    check(
      lines.space === "pre-line" && lines.tall && area === "TEXTAREA:true" && typed === 0 && multi.length === 1 &&
        /the day before\.\r?\nDone$/.test(multi[0]?.fields ?? ""),
      `data: InlineEdit multiline (${JSON.stringify({ lines, area, typed, multi })})`,
    );

    // placeholder: an empty value reads as the invitation; icons name themselves; disabled does not open.
    const misc = await p.evaluate(() => {
      const empty = document.querySelector("#cat-ie-empty [data-inline-edit-value]")!;
      const cell = document.querySelector("#cat-ie-cell-l1")!;
      const off = document.querySelector("#cat-ie-off")!;
      return {
        placeholder: empty.textContent,
        empty: empty.hasAttribute("data-empty"),
        quiet: getComputedStyle(empty).color !==
          getComputedStyle(document.querySelector("#cat-ie-md [data-inline-edit-value]")!).color,
        cellForm: cell.tagName === "FORM" && cell.closest("td") !== null &&
          cell.parentElement!.closest("form") === null,
        icons: [...cell.querySelectorAll(".inline-edit__actions button")].map((b) =>
          `${b.getAttribute("aria-label")}:${b.textContent!.trim()}`
        ).join(),
        offButton: off.querySelector<HTMLButtonElement>("[data-inline-edit-open]")!.disabled,
        offField: off.querySelector<HTMLInputElement>("[data-inline-edit-input]")!.disabled,
      };
    });
    check(
      misc.placeholder === "Add a tagline" && misc.empty && misc.quiet && misc.cellForm &&
        misc.icons === "Save:,Cancel:" &&
        misc.offButton && misc.offField,
      `data: InlineEdit placeholder / icons / disabled (${JSON.stringify(misc)})`,
    );
    await show(p, "#cat-ie-empty");
    await p.click("#cat-ie-empty-text");
    await p.keyboard.type("Fast links");
    await p.click("#cat-ie-empty [data-inline-edit-save]");
    const filled = (await trapped(p)).submits.at(-1);
    check(
      filled?.fields === "tagline=Fast links",
      `data: InlineEdit Save button does not submit (${JSON.stringify(filled)})`,
    );
    await p.keyboard.press("Escape");

    // form: false — no form of its own; the form around it posts it, and a
    // constraint that fails while the editor is shut is reported on the text.
    await show(p, "#cat-ie-form");
    const bare = await p.$eval("#cat-ie-inform", (root) => ({
      tag: root.tagName,
      forms: document.querySelectorAll("#cat-ie-form form").length,
      owner: (root.querySelector("[data-inline-edit-input]") as HTMLInputElement).form?.id,
      save: (root.querySelector("[data-inline-edit-save]") as HTMLButtonElement).type,
    }));
    await p.click("#cat-ie-inform-text");
    await type(p, "Countess Lovelace");
    const formCount = (await trapped(p)).submits.length;
    await p.keyboard.press("Enter");
    const outer = (await trapped(p)).submits.slice(formCount);
    await p.keyboard.press("Escape");
    await p.$eval("#cat-ie-inform-input", (el) => ((el as HTMLInputElement).value = ""));
    await p.click("#cat-ie-form button[type=submit]:not([data-inline-edit-save])");
    await pause(100);
    const shut = await p.$eval("#cat-ie-inform", (root) => ({
      error: root.querySelector(".form-field__error")?.textContent ?? "",
      marked: root.querySelector("[data-inline-edit-open]")!.getAttribute("aria-invalid"),
      focus: document.activeElement === root.querySelector("[data-inline-edit-open]"),
      underline: getComputedStyle(root.querySelector("[data-inline-edit-value]")!).textDecorationLine,
    }));
    const blocked = (await trapped(p)).submits.length - formCount - outer.length;
    await p.click("#cat-ie-inform-text");
    const moved = await p.$eval("#cat-ie-inform", (root) => ({
      input: root.querySelector("[data-inline-edit-input]")!.getAttribute("aria-invalid"),
      text: root.querySelector("[data-inline-edit-open]")!.getAttribute("aria-invalid"),
    }));
    await p.keyboard.press("Escape");
    check(
      bare.tag === "DIV" && bare.forms === 0 && bare.owner === "cat-ie-form" && bare.save === "submit" &&
        outer.length === 1 && outer[0]?.form === "cat-ie-form" &&
        outer[0]?.fields === "email=ada@example.com&display-name=Countess Lovelace" && blocked === 0 &&
        shut.error !== "" && shut.marked === "true" && shut.focus && shut.underline === "underline" &&
        moved.input === "true" && moved.text === null,
      `data: InlineEdit form: false (${JSON.stringify({ bare, outer, blocked, shut, moved })})`,
    );
    await p.close();
  });

  // A phone: the open editor wraps inside 375px.
  await block("InlineEdit at 375px", async () => {
    const p = await open("inline-edit", { width: 375, height: 800 });
    await show(p, "#cat-ie-lg");
    await p.click("#cat-ie-lg-text");
    await show(p, "#cat-ie-notes");
    await p.click("#cat-ie-notes-text");
    const phone = await p.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - innerWidth,
      inside: [...document.querySelectorAll("#cat-ie-lg input, #cat-ie-lg button, #cat-ie-notes textarea")].every(
        (el) => {
          const r = el.getBoundingClientRect();
          return r.width === 0 || (r.left >= 0 && r.right <= innerWidth);
        },
      ),
      target: Math.min(
        ...[...document.querySelectorAll(".inline-edit__text")].filter((el) => (el as HTMLElement).offsetParent).map((
          el,
        ) => el.getBoundingClientRect().height),
      ),
    }));
    check(
      phone.overflow <= 0 && phone.inside && phone.target >= 24,
      `data: InlineEdit at 375px (${JSON.stringify(phone)})`,
    );
    await p.close();
  });

  // Without the script: the form as it is — the field and Save, posting.
  await block("InlineEdit without JavaScript", async () => {
    const p = await open("inline-edit", { js: false });
    const plain = await p.evaluate(() => {
      const shown = (el: Element | null) => !!el && (el as HTMLElement).offsetParent !== null;
      const root = document.querySelector<HTMLFormElement>("#cat-ie-rapid")!;
      return {
        text: [...document.querySelectorAll("[data-inline-edit-open]")].filter(shown).length,
        cancel: [...document.querySelectorAll("[data-inline-edit-cancel]")].filter(shown).length,
        fields: [...document.querySelectorAll("[data-inline-edit-input]")].filter(shown).length,
        all: document.querySelectorAll("[data-inline-edit-input]").length,
        saves: [...document.querySelectorAll("[data-inline-edit-save]")].filter(shown).length,
        method: root.method,
        action: root.getAttribute("action"),
        posted: [...new FormData(root).entries()].map(([k, v]) => `${k}=${v}`).join("&"),
        saveType: root.querySelector<HTMLButtonElement>("[data-inline-edit-save]")!.type,
        required: root.querySelector<HTMLInputElement>("[data-inline-edit-input]")!.required,
        label: root.querySelector("label")!.htmlFor === root.querySelector("[data-inline-edit-input]")!.id,
        error: shown(document.querySelector("#cat-ie-error .form-field__error")),
      };
    });
    check(
      plain.text === 0 && plain.cancel === 0 && plain.fields === plain.all && plain.saves === plain.all &&
        plain.method === "post" && plain.action === "?rename" &&
        plain.posted === "_csrf=catalogue-token&project=Apollo" && plain.saveType === "submit" && plain.required &&
        plain.label && plain.error,
      `data: InlineEdit without JavaScript is not a plain posting form (${JSON.stringify(plain)})`,
    );
    await p.close();
  });
}

// CATALOGUE_GROUPS=forms,data runs only those groups (a debugging aid; CI runs all).
/**
 * The realtime and loading components: LiveStatus and LoadingBar
 * (feedback), LiveFeed and Presence (data), LoadMore (navigation). The
 * static pages have no rAPId runtime and no live bridge, so every step
 * dispatches the events those would (`rapid:live`, `rapid:push`,
 * `rapid:request`, `rapid:swapped`, `rapid:error`) — through the cases'
 * own `data-demo-event` buttons or directly — and the swaps go through the
 * demo harness's stand-in (`[data-demo-runtime]`). The real runtime drives
 * the same cases in test-app.ts.
 */
async function realtimeKit(group: string): Promise<void> {
  type Opts = { width?: number; js?: boolean; reduced?: boolean; before?: () => void };
  const open = async (name: string, opts: Opts = {}) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([
      { name: "prefers-color-scheme", value: "light" },
      { name: "prefers-reduced-motion", value: opts.reduced ? "reduce" : "no-preference" },
    ]);
    await p.setViewport({ width: opts.width ?? 1280, height: 900 });
    await p.setJavaScriptEnabled(opts.js !== false);
    p.on("pageerror", (e) => fail(`${fileOf(name)} (realtime): pageerror: ${e}`));
    // None of these components may open a socket: count every attempt.
    await p.evaluateOnNewDocument(() => {
      const g = globalThis as unknown as { __sockets: number; WebSocket: unknown };
      g.__sockets = 0;
      g.WebSocket = new Proxy(WebSocket, {
        construct() {
          g.__sockets++;
          throw new Error("a component opened a WebSocket");
        },
      });
    });
    if (opts.before) await p.evaluateOnNewDocument(opts.before);
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "load", timeout: 30000 });
    await pause(150);
    // A control that is missing or still hidden is a finding, not a crash:
    // the checks after it say what did not happen.
    const missing = (what: string, selector: string) => (e: Error) => {
      fail(`${fileOf(name)} (realtime): no ${what} on ${selector} (${e.message})`);
    };
    const click = p.click.bind(p);
    p.click = (selector, options) => click(selector, options).catch(missing("click", selector));
    const focus = p.focus.bind(p);
    p.focus = (selector) => focus(selector).catch(missing("focus", selector));
    return p;
  };
  /** Dispatch a CustomEvent as the runtime would: on document, or on one element. */
  const send = (p: Page, name: string, detail: unknown, selector = "") =>
    p.evaluate(
      (name, detail, selector) => {
        const target = selector ? document.querySelector(selector) : document;
        target?.dispatchEvent(new CustomEvent(name, { bubbles: true, detail: JSON.parse(detail) }));
      },
      name,
      JSON.stringify(detail),
      selector,
    );
  const sockets = (p: Page) => p.evaluate(() => (globalThis as unknown as { __sockets: number }).__sockets);
  const said = (p: Page) => p.evaluate(() => document.querySelector("[data-ui-announcer]")?.textContent ?? null);
  const overflow = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  /** Collect an event's details on `window.__seen[name]`. */
  const record = (p: Page, name: string) =>
    p.evaluate((name) => {
      const g = globalThis as unknown as { __seen: Record<string, unknown[]> };
      g.__seen ??= {};
      g.__seen[name] = [];
      document.addEventListener(name, (e) => {
        const target = e.target as Element;
        g.__seen[name]!.push({ id: target.id, ...((e as CustomEvent).detail ?? {}) });
      });
    }, name);
  const seen = (p: Page, name: string) =>
    p.evaluate(
      (name) => (globalThis as unknown as { __seen: Record<string, Record<string, unknown>[]> }).__seen[name] ?? [],
      name,
    );

  if (group === "feedback") {
    /* ---------------------------------------------------- LiveStatus */
    const status = (p: Page, id: string) =>
      p.$eval(`#${id}`, (el) => {
        const body = el.querySelector<HTMLElement>("[data-live-status-body]")!;
        const box = el.getBoundingClientRect();
        return {
          state: el.getAttribute("data-state"),
          text: body.textContent ?? "",
          shown: !body.hidden && body.getBoundingClientRect().height > 0,
          ground: getComputedStyle(body).backgroundColor,
          role: el.getAttribute("role"),
          live: el.getAttribute("aria-live"),
          width: box.width,
          height: box.height,
          right: box.right,
          closing: body.classList.contains("is-closing"),
        };
      });
    {
      const p = await open("live-status");
      await record(p, "live-status:change");
      const idle = await status(p, "cat-live-bar");
      check(
        !idle.shown && idle.state === null && idle.height === 0 && idle.role === "status" && idle.live === "polite",
        `feedback: LiveStatus is not an empty polite status while idle (${JSON.stringify(idle)})`,
      );
      const idleInline = await status(p, "cat-live-inline");
      check(
        idleInline.width === 0 && !idleInline.shown,
        `feedback: an idle inline LiveStatus takes room in its row (${JSON.stringify(idleInline)})`,
      );

      // Lost: delay 0 shows at once; the default 1500 ms delay shows nothing yet.
      await p.click("#cat-live-bar-drop");
      await pause(120);
      const lost = await status(p, "cat-live-bar");
      check(
        lost.shown && lost.state === "lost" && lost.text === "Connection lost. Reconnecting…" &&
          lost.ground !== "rgba(0, 0, 0, 0)" && lost.height > 0,
        `feedback: LiveStatus does not show a lost connection (${JSON.stringify(lost)})`,
      );
      check(
        !(await status(p, "cat-live-grace")).shown,
        "feedback: LiveStatus shows inside its delay (a blip would flash it)",
      );
      const words = await status(p, "cat-live-words");
      check(
        words.text === "Live updates paused. Trying again…",
        `feedback: LiveStatus ignores labels.lost (${words.text})`,
      );
      // The bridge says connected: false again on every failed retry: nothing changes.
      await send(p, "rapid:live", { connected: false });
      await send(p, "rapid:live", { connected: false });
      await pause(80);
      const changes = (await seen(p, "live-status:change")).filter((c) => c.id === "cat-live-bar");
      check(
        changes.length === 1 && changes[0]!.state === "lost",
        `feedback: repeated rapid:live { connected: false } re-announce (${JSON.stringify(changes)})`,
      );

      // Back: "Back online" on a different ground, and the delayed one never showed.
      await p.click("#cat-live-bar-back");
      await pause(120);
      const back = await status(p, "cat-live-bar");
      check(
        back.shown && back.state === "restored" && back.text === "Back online" && back.ground !== lost.ground,
        `feedback: LiveStatus does not say the connection is back (${JSON.stringify(back)})`,
      );
      await pause(1600);
      check(
        !(await status(p, "cat-live-grace")).shown,
        "feedback: a connection that came back inside the delay still showed LiveStatus",
      );
      await pause(400);
      const gone = await status(p, "cat-live-bar");
      check(
        !gone.shown && gone.state === null && gone.height === 0 && gone.text === "" && !gone.closing,
        `feedback: LiveStatus does not leave after "Back online" (${JSON.stringify(gone)})`,
      );
      const states = (await seen(p, "live-status:change")).filter((c) => c.id === "cat-live-bar").map((c) => c.state);
      check(
        states.join() === "lost,restored,idle",
        `feedback: live-status:change states are ${states.join()}, expected lost,restored,idle`,
      );

      // Down for longer than the default delay: it shows.
      await p.click("#cat-live-grace-drop");
      await pause(1750);
      const late = await status(p, "cat-live-grace");
      check(late.shown && late.state === "lost", `feedback: LiveStatus never shows after its delay (${late.state})`);
      await p.click("#cat-live-grace-back");
      await pause(120);

      // The browser's own offline / online, with no rAPId involved.
      await p.click("#cat-live-net-off");
      await pause(120);
      const off = await status(p, "cat-live-net");
      check(
        off.shown && off.state === "offline" && off.text === "You are offline.",
        `feedback: LiveStatus ignores the browser's offline event (${JSON.stringify(off)})`,
      );
      await p.click("#cat-live-net-on");
      await pause(120);
      check(
        (await status(p, "cat-live-net")).state === "restored",
        "feedback: LiveStatus ignores the browser's online event",
      );
      check((await sockets(p)) === 0, "feedback: LiveStatus opened a WebSocket");
      await p.close();
    }
    {
      // 375px: the inline message fits its row and the page.
      const p = await open("live-status", { width: 375 });
      await send(p, "rapid:live", { connected: false });
      await pause(150);
      const inline = await status(p, "cat-live-inline");
      check(
        inline.shown && inline.right <= 375 && (await overflow(p)) <= 0,
        `feedback: LiveStatus overflows at 375px (${JSON.stringify(inline)}, page +${await overflow(p)}px)`,
      );
      await p.close();
    }
    {
      // Reduced motion: it still shows and still leaves (no exit animation to wait on).
      const p = await open("live-status", { reduced: true });
      await send(p, "rapid:live", { connected: false });
      await pause(100);
      await send(p, "rapid:live", { connected: true });
      await pause(1750);
      const gone = await status(p, "cat-live-bar");
      check(
        !gone.shown && gone.state === null,
        `feedback: LiveStatus is stuck under reduced motion (${JSON.stringify(gone)})`,
      );
      await p.close();
    }
    {
      // rAPId 0.17 `pauseHidden`: a hidden tab's socket closed on purpose
      // is not a lost connection — no "Connection lost", and no "Back
      // online" when the tab is shown again and the socket reopens.
      const p = await open("live-status");
      await record(p, "live-status:change");
      await send(p, "rapid:live", { connected: false, paused: true });
      await pause(150);
      const paused = await status(p, "cat-live-bar");
      await send(p, "rapid:live", { connected: true });
      await pause(150);
      const resumed = await status(p, "cat-live-bar");
      const changes = (await seen(p, "live-status:change")).filter((c) => c.id === "cat-live-bar");
      check(
        !paused.shown && !resumed.shown && changes.length === 0,
        `feedback: LiveStatus treats a paused socket as lost (${
          JSON.stringify({ paused: paused.state, resumed: resumed.state, changes })
        })`,
      );
      await p.close();
    }
    {
      const p = await open("live-status", { js: false });
      const plain = await status(p, "cat-live-bar");
      check(
        !plain.shown && plain.height === 0,
        `feedback: LiveStatus shows something without script (${JSON.stringify(plain)})`,
      );
      await p.close();
    }

    /* ---------------------------------------------------- LoadingBar */
    const bar = (p: Page) =>
      p.$eval("#cat-lb", (el) => {
        const fill = el.querySelector<HTMLElement>(".loading-bar__fill")!;
        const box = el.getBoundingClientRect();
        const matrix = getComputedStyle(fill).transform;
        return {
          hidden: (el as HTMLElement).hidden,
          display: getComputedStyle(el).display,
          position: getComputedStyle(el).position,
          top: box.top,
          width: box.width,
          height: box.height,
          progress: Number((el as HTMLElement).style.getPropertyValue("--loading-bar-progress") || "0"),
          scale: matrix.startsWith("matrix(") ? Number(matrix.slice(7).split(",")[0]) : 1,
          origin: getComputedStyle(fill).transformOrigin,
          role: el.getAttribute("role"),
          name: el.getAttribute("aria-label"),
          closing: el.classList.contains("is-closing"),
        };
      });
    const req = { url: "/x", method: "GET" };
    const done = { ...req, status: 200, swap: "replace" };
    {
      const p = await open("loading-bar");
      await record(p, "loading-bar:start");
      await record(p, "loading-bar:done");
      const idle = await bar(p);
      check(
        idle.hidden && idle.display === "none" && idle.role === "progressbar" && idle.name === "Loading",
        `feedback: LoadingBar is not a hidden, named progressbar while idle (${JSON.stringify(idle)})`,
      );

      // A swap quicker than the delay shows nothing. (Both events from one
      // page task: a busy machine must not stretch the gap past the delay.)
      await p.evaluate(() => {
        const region = document.querySelector("#cat-lb-a")!;
        const detail = { url: "/x", method: "GET" };
        region.dispatchEvent(new CustomEvent("rapid:request", { bubbles: true, detail }));
        setTimeout(() => {
          const landed = { ...detail, status: 200, swap: "replace" };
          region.dispatchEvent(new CustomEvent("rapid:swapped", { bubbles: true, detail: landed }));
        }, 40);
      });
      await pause(350);
      check(
        (await bar(p)).hidden && (await seen(p, "loading-bar:start")).length === 0,
        "feedback: LoadingBar flashes for a swap quicker than its delay",
      );

      // A slow one: fixed to the top edge, full width, creeping but never past 90%.
      await p.click("#cat-lb-a-start");
      await pause(320);
      const first = await bar(p);
      check(
        !first.hidden && first.position === "fixed" && first.top === 0 && first.width === 1280 &&
          first.height > 0 && first.height <= 4 && first.progress > 0 && first.progress < 0.9,
        `feedback: LoadingBar does not show for a request in flight (${JSON.stringify(first)})`,
      );
      await pause(900);
      const later = await bar(p);
      check(
        later.progress > first.progress && later.progress <= 0.9 && Math.abs(later.scale - later.progress) < 0.15,
        `feedback: LoadingBar does not creep (${first.progress} → ${later.progress}, drawn at ${later.scale})`,
      );

      // Two in flight: it stays until the last settles, and an error settles one.
      await p.click("#cat-lb-b-start");
      await p.click("#cat-lb-a-end");
      await pause(150);
      check(!(await bar(p)).hidden, "feedback: LoadingBar hides while a second request is still in flight");
      await p.click("#cat-lb-b-fail");
      await pause(60);
      check(
        (await bar(p)).progress === 1,
        "feedback: LoadingBar does not run to the end when the last request settles",
      );
      await pause(900);
      const after = await bar(p);
      check(after.hidden && !after.closing, `feedback: LoadingBar does not hide when done (${JSON.stringify(after)})`);
      const starts = (await seen(p, "loading-bar:start")).length;
      const dones = (await seen(p, "loading-bar:done")).length;
      check(
        starts === 1 && dones === 1,
        `feedback: loading-bar:start/done fired ${starts}/${dones} times, expected 1/1`,
      );

      // A newer request on the same target supersedes the first, which ends
      // with no event: one swap must still settle the bar.
      await send(p, "rapid:request", req, "#cat-lb-a");
      await send(p, "rapid:request", { url: "/y", method: "GET" }, "#cat-lb-a");
      await pause(300);
      await send(p, "rapid:swapped", { ...done, url: "/y" }, "#cat-lb-a");
      await pause(900);
      check(
        (await bar(p)).hidden,
        "feedback: LoadingBar is stuck after a superseded request (no event ends the first)",
      );

      // An outer swap: the event fires on the replacement, the target is gone.
      await p.evaluate(() => {
        const target = document.createElement("div");
        target.id = "cat-lb-outer";
        document.body.append(target);
        target.dispatchEvent(new CustomEvent("rapid:request", { bubbles: true, detail: { url: "/z", method: "GET" } }));
      });
      await pause(300);
      check(!(await bar(p)).hidden, "feedback: LoadingBar ignores a request on a new element");
      await p.evaluate(() => {
        const next = document.createElement("div");
        document.getElementById("cat-lb-outer")!.replaceWith(next);
        const detail = { url: "/z", method: "GET", status: 200, swap: "outer" };
        next.dispatchEvent(new CustomEvent("rapid:swapped", { bubbles: true, detail }));
        next.remove();
      });
      await pause(900);
      check(
        (await bar(p)).hidden,
        "feedback: LoadingBar is stuck after an outer swap (the event fires on the replacement)",
      );

      // A background fetch inside [data-loading-bar-ignore] is not counted.
      await p.evaluate(() => {
        const quiet = document.createElement("div");
        quiet.setAttribute("data-loading-bar-ignore", "");
        quiet.id = "cat-lb-quiet";
        document.body.append(quiet);
        quiet.dispatchEvent(new CustomEvent("rapid:request", { bubbles: true, detail: { url: "/q", method: "GET" } }));
      });
      await pause(350);
      check((await bar(p)).hidden, "feedback: LoadingBar shows for a request inside [data-loading-bar-ignore]");

      // The case's own button, through the stand-in runtime: request → fragment → done.
      await p.click("#cat-lb-slow");
      await pause(500);
      check(!(await bar(p)).hidden, "feedback: LoadingBar does not show during the slow swap");
      await p.waitForFunction(() => !!document.querySelector("#cat-lb-out .cat-lb-done"), { timeout: 4000 })
        .catch(() => fail("feedback: the slow fragment never landed"));
      await pause(900);
      check((await bar(p)).hidden, "feedback: LoadingBar stays after the slow swap landed");

      // Right-to-left: the fill grows from the right edge.
      const ltr = first.origin;
      await p.evaluate(() => {
        document.documentElement.dir = "rtl";
      });
      await send(p, "rapid:request", req, "#cat-lb-a");
      await pause(300);
      const rtl = (await bar(p)).origin;
      check(
        ltr.startsWith("0px") && rtl.startsWith("1280px"),
        `feedback: LoadingBar fills from the same edge in RTL (${ltr} / ${rtl})`,
      );
      await p.close();
    }
    {
      // Reduced motion: a full bar that shows and hides, no creep.
      const p = await open("loading-bar", { reduced: true });
      await send(p, "rapid:request", req, "#cat-lb-a");
      await pause(260);
      const shown = await bar(p);
      await pause(500);
      const still = await bar(p);
      check(
        !shown.hidden && shown.progress === 1 && still.progress === 1,
        `feedback: LoadingBar creeps under reduced motion (${shown.progress} → ${still.progress})`,
      );
      await send(p, "rapid:swapped", done, "#cat-lb-a");
      // Reduced motion keeps a 150ms fade and drops the wait for the fill.
      await pause(240);
      check((await bar(p)).hidden, "feedback: LoadingBar lingers under reduced motion");
      await p.close();
    }
    {
      const p = await open("loading-bar", { js: false });
      check((await bar(p)).display === "none", "feedback: LoadingBar is visible without script");
      await p.close();
    }
  }

  if (group === "data") {
    /* ------------------------------------------------------ LiveFeed */
    const feed = (p: Page, id: string) =>
      p.$eval(`#${id}`, (el) => {
        const list = el.querySelector<HTMLElement>("[data-live-feed-list]")!;
        const button = el.querySelector<HTMLElement>("[data-live-feed-show]")!;
        const box = button.getBoundingClientRect();
        return {
          count: list.children.length,
          titles: [...list.children].map((item) => item.querySelector(".live-feed__title")?.textContent ?? ""),
          role: list.getAttribute("role"),
          name: list.getAttribute("aria-label"),
          button: !button.hidden && getComputedStyle(button).display !== "none",
          buttonText: button.textContent ?? "",
          buttonTop: box.top,
          buttonBottom: box.bottom,
          listTop: list.getBoundingClientRect().top,
          firstFocused: document.activeElement === list.firstElementChild,
          firstTop: list.firstElementChild?.getBoundingClientRect().top ?? -1,
        };
      });
    const pushTo = (p: Page, channel: string, data: unknown) => send(p, "rapid:push", { channel, data });
    {
      const p = await open("live-feed");
      await record(p, "live-feed:add");
      const start = await feed(p, "cat-feed-auto");
      check(
        start.count === 3 && start.role === "log" && start.name === "Deploys" && !start.button,
        `data: LiveFeed does not render its list as a named log (${JSON.stringify(start)})`,
      );
      // An item is also a fragment on its own (what an action route answers with).
      const lone = await p.$eval(".cat-narrow > .live-feed__item", (el) => getComputedStyle(el).columnGap);
      check(parseFloat(lone) > 0, `data: a LiveFeedItem outside a feed has no gap between its parts (${lone})`);

      // auto, at the top of the list: a push lands on top, filled as text.
      await p.click("#cat-feed-auto-push");
      await pause(80);
      const one = await feed(p, "cat-feed-auto");
      const filled = await p.$eval("#cat-feed-auto-list", (list) => {
        const item = list.firstElementChild!;
        return {
          href: item.querySelector(".live-feed__title a")?.getAttribute("href"),
          text: item.querySelector(".live-feed__text")?.textContent,
          time: item.querySelector("time")?.textContent,
          datetime: item.querySelector("time")?.getAttribute("datetime"),
          isNew: item.hasAttribute("data-live-feed-new"),
        };
      });
      check(
        one.count === 4 && one.titles[0] === "Deploy #101 finished" && !one.button &&
          filled.href === "https://example.com/deploys/101" && filled.text === "pushed over the channel" &&
          filled.time === "just now" && filled.datetime === "2026-10-01T10:00:01Z" && filled.isNew,
        `data: LiveFeed does not put a push on top, filled from its data (${JSON.stringify({ one, filled })})`,
      );
      check(
        (await feed(p, "cat-feed-manual")).count === 2,
        "data: a LiveFeed took a push for another channel",
      );

      // max 6: the oldest leave.
      for (let i = 0; i < 4; i++) await p.click("#cat-feed-auto-push");
      await pause(80);
      const capped = await feed(p, "cat-feed-auto");
      check(
        capped.count === 6 && capped.titles[0] === "Deploy #105 finished" &&
          !capped.titles.includes("Deploy #1 finished"),
        `data: LiveFeed max does not drop the oldest (${JSON.stringify(capped.titles)})`,
      );
      const adds = (await seen(p, "live-feed:add")).filter((e) => e.id === "cat-feed-auto");
      check(
        adds.length === 5 && adds.every((e) => e.count === 1),
        `data: live-feed:add fired ${adds.length} times, expected 5`,
      );

      // auto, scrolled past the top of the list: the push waits behind a
      // button that stays in view, and the list does not move.
      await p.$eval("#cat-feed-auto-list", (list) => {
        scrollTo({ top: scrollY + list.getBoundingClientRect().top + 150, behavior: "instant" });
      });
      // (Dispatched, not clicked: a click would scroll the page back up to the button.)
      await pushTo(p, "cat-feed-auto", { title: "Deploy #106 finished", text: "while you were reading", time: "now" });
      await pause(120);
      const away = await feed(p, "cat-feed-auto");
      check(
        away.count === 6 && away.titles[0] === "Deploy #105 finished" && away.button &&
          away.buttonText === "Show 1 new" && away.buttonTop >= 0 && away.buttonBottom <= 900,
        `data: LiveFeed inserts under a reader who scrolled away, or hides its button (${JSON.stringify(away)})`,
      );
      check(
        (await said(p)) === "New items waiting: 1",
        `data: LiveFeed does not announce waiting items (${await said(p)})`,
      );
      await p.click("#cat-feed-auto-new");
      await pause(700);
      const shown = await feed(p, "cat-feed-auto");
      check(
        shown.titles[0] === "Deploy #106 finished" && shown.count === 6 && !shown.button && shown.firstFocused &&
          shown.firstTop >= 0,
        `data: "Show N new" does not reveal, focus and scroll to the first item (${JSON.stringify(shown)})`,
      );

      // manual: every push waits; the button counts them and sits at the list's top edge.
      await p.$eval("#cat-feed-manual", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      await p.click("#cat-feed-manual-push");
      await p.click("#cat-feed-manual-push");
      await pause(120);
      const waiting = await feed(p, "cat-feed-manual");
      check(
        waiting.count === 2 && waiting.button && waiting.buttonText === "Show 2 new" &&
          Math.abs(waiting.buttonTop - waiting.listTop) < 40,
        `data: LiveFeed manual mode does not hold pushes behind its button (${JSON.stringify(waiting)})`,
      );
      await p.focus("#cat-feed-manual-new");
      await p.keyboard.press("Enter");
      await pause(350);
      const revealed = await feed(p, "cat-feed-manual");
      check(
        revealed.count === 4 && revealed.titles[0] === "Deploy #102 finished" && !revealed.button &&
          revealed.firstFocused,
        `data: LiveFeed manual reveal loses the items or the focus (${JSON.stringify(revealed)})`,
      );

      // append, in its own scroll box: at the top the end is out of view, so lines wait.
      await p.$eval("#cat-feed-log", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      const box = await p.$eval("#cat-feed-log-list", (list) => ({
        scrolls: list.scrollHeight > list.clientHeight,
        overflow: getComputedStyle(list).overflowY,
        tabindex: list.getAttribute("tabindex"),
      }));
      check(
        box.scrolls && box.overflow === "auto" && box.tabindex === "0",
        `data: LiveFeed scroll is not a focusable scroll box (${JSON.stringify(box)})`,
      );
      await p.click("#cat-feed-log-push");
      await pause(120);
      const held = await feed(p, "cat-feed-log");
      check(held.count === 6 && held.button, `data: LiveFeed append inserts out of view (${JSON.stringify(held)})`);
      await p.click("#cat-feed-log-new");
      await pause(500);
      await p.$eval("#cat-feed-log-list", (list) => list.scrollTo({ top: list.scrollHeight, behavior: "instant" }));
      await p.click("#cat-feed-log-push");
      await p.click("#cat-feed-log-push");
      await pause(120);
      const log = await feed(p, "cat-feed-log");
      check(
        log.count === 8 && log.titles[7] === "Deploy #103 finished" && log.titles[0] === "Step #2 finished" &&
          !log.button,
        `data: LiveFeed append does not add at the end and drop from the start (${JSON.stringify(log.titles)})`,
      );

      // action: one fetch per push, in order, although a newer request on
      // the same target aborts the one in flight.
      await p.$eval("#cat-feed-action", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      for (let i = 0; i < 3; i++) await p.click("#cat-feed-action-push");
      await p.waitForFunction(() => document.querySelectorAll("#cat-feed-action-list > *").length === 4, {
        timeout: 4000,
      })
        .catch(() => {});
      const fetched = await feed(p, "cat-feed-action");
      check(
        fetched.titles.join("|") === "Build 3 passed|Build 2 passed|Build 1 passed|Build #1 finished",
        `data: LiveFeed action loses or reorders pushes that arrive together (${JSON.stringify(fetched.titles)})`,
      );

      // empty slot.
      const emptyShown = () =>
        p.$eval("#cat-feed-empty [data-live-feed-empty]", (el) => !(el as HTMLElement).hidden && el.clientHeight > 0);
      check(await emptyShown(), "data: LiveFeed does not show its empty state");
      await p.click("#cat-feed-empty-push");
      await pause(80);
      check(!(await emptyShown()), "data: LiveFeed keeps its empty state beside the first item");

      // A push carrying markup and a javascript: link is text, and no link.
      await p.click("#cat-feed-safe-bad");
      await p.click("#cat-feed-safe-good");
      await pause(80);
      check(
        (await feed(p, "cat-feed-safe")).buttonText === "2 new comments",
        "data: LiveFeed ignores labels.show",
      );
      await p.click("#cat-feed-safe-new");
      await pause(350);
      const safe = await p.$eval("#cat-feed-safe-list", (list) => ({
        injected: list.querySelectorAll("img, script, b").length,
        pwned: document.body.dataset.pwned ?? null,
        who: [...list.querySelectorAll("[data-field=who]")].map((el) => el.textContent),
        hrefs: [...list.querySelectorAll("a")].map((a) => a.getAttribute("href")),
        times: [...list.querySelectorAll("time")].map((t) => t.getAttribute("datetime")),
      }));
      check(
        safe.injected === 0 && safe.pwned === null && safe.who.length === 2 &&
          safe.who.some((text) => text?.startsWith("<img src=x onerror=")) &&
          safe.hrefs.filter(Boolean).join() === "https://example.com/c/1" && safe.hrefs.includes(null) &&
          safe.times.includes("2026-10-01T10:00:00Z"),
        `data: LiveFeed lets push data in as markup or as a javascript: link (${JSON.stringify(safe)})`,
      );

      // live-feed:push is cancelable: an app can refuse an item.
      await p.evaluate(() => {
        document.addEventListener("live-feed:push", (e) => {
          const data = (e as CustomEvent).detail.data as { title?: string };
          if (data.title === "refuse me") e.preventDefault();
        });
      });
      const before = (await feed(p, "cat-feed-empty")).count;
      await pushTo(p, "cat-feed-empty", { title: "refuse me" });
      await pushTo(p, "cat-feed-empty", "not an object");
      await pause(80);
      const afterPush = await feed(p, "cat-feed-empty");
      check(
        afterPush.count === before + 1 && afterPush.titles[0] === "",
        `data: LiveFeed ignores a cancelled live-feed:push, or breaks on odd data (${JSON.stringify(afterPush)})`,
      );
      check((await sockets(p)) === 0, "data: LiveFeed opened a WebSocket");
      await p.close();
    }
    {
      // The channel is asked for through rAPId's live bridge when it is loaded.
      const p = await open("live-feed", {
        before: () => {
          const g = globalThis as unknown as { __channels: string[]; rapid: unknown };
          g.__channels = [];
          g.rapid = { live: { connect: (list: string[] | string) => g.__channels.push(...[list].flat()) } };
        },
      });
      const asked = await p.evaluate(() => (globalThis as unknown as { __channels: string[] }).__channels);
      check(
        asked.includes("cat-feed-auto") && asked.includes("cat-feed-manual"),
        `data: LiveFeed never calls rapid.live.connect(channel) (${JSON.stringify(asked)})`,
      );
      await p.close();
    }
    {
      // 375px: a long pushed title wraps inside the feed.
      const p = await open("live-feed", { width: 375 });
      await pushTo(p, "cat-feed-auto", {
        title: "A_very_long_identifier_with_no_spaces_at_all_".repeat(4),
        text: "and a second line that is long enough to wrap onto more than one line on a phone",
        time: "just now",
      });
      await pause(150);
      check((await overflow(p)) <= 0, `data: LiveFeed overflows at 375px by ${await overflow(p)}px`);
      await p.close();
    }
    {
      const p = await open("live-feed", { js: false });
      const plain = await feed(p, "cat-feed-auto");
      check(
        plain.count === 3 && plain.role === "log" && !plain.button,
        `data: LiveFeed without script is not the list the server rendered (${JSON.stringify(plain)})`,
      );
      await p.close();
    }

    /* ------------------------------------------------------ Presence */
    const who = (p: Page, id: string) =>
      p.$eval(`#${id}`, (el) => {
        const stack = el.querySelector<HTMLElement>("[data-presence-stack]")!;
        const people = [...stack.querySelectorAll<HTMLElement>("[data-presence-user]:not([data-presence-leaving])")];
        const more = stack.querySelector<HTMLElement>("[data-presence-more]")!;
        const none = el.querySelector<HTMLElement>("[data-presence-none]")!;
        const visible = (node: HTMLElement) => !node.hidden && node.getBoundingClientRect().width > 0;
        return {
          ids: people.map((node) => node.getAttribute("data-presence-user")),
          shown: people.filter(visible).map((node) => node.getAttribute("title")),
          more: visible(more) ? more.querySelector("[data-presence-more-count]")?.textContent ?? "" : null,
          moreLabel: more.querySelector("[data-presence-more-label]")?.textContent ?? "",
          summary: el.querySelector("[data-presence-count]")?.textContent ?? "",
          none: visible(none) ? none.textContent : null,
          stack: visible(stack),
          role: el.getAttribute("role"),
          labelledBy: el.getAttribute("aria-labelledby"),
          listRole: stack.getAttribute("role"),
        };
      });
    {
      const p = await open("presence");
      await record(p, "presence:change");
      const start = await who(p, "cat-presence-main");
      check(
        start.ids.join() === "ada,grace,alan,linus" && start.shown.length === 3 && start.more === "+1" &&
          start.moreLabel === "and 1 more: Linus Torvalds" && start.summary === "4 people here" &&
          start.role === "group" && start.labelledBy === "cat-presence-main-count" && start.listRole === "list",
        `data: Presence does not render its people, +N and summary (${JSON.stringify(start)})`,
      );

      await p.click("#cat-presence-main-join");
      await pause(150);
      const joined = await who(p, "cat-presence-main");
      check(
        joined.ids.length === 5 && joined.ids[4] === "guest-1" && joined.more === "+2" &&
          joined.moreLabel === "and 2 more: Linus Torvalds, Guest 1" && joined.summary === "5 people here",
        `data: Presence does not add someone a push brings (${JSON.stringify(joined)})`,
      );
      check((await said(p)) === "Guest 1 joined", `data: Presence does not announce a join (${await said(p)})`);

      await p.click("#cat-presence-main-leave");
      await pause(400);
      const left = await who(p, "cat-presence-main");
      check(
        left.ids.join() === "grace,alan,linus,guest-1" &&
          left.shown.join() === "Grace Hopper,Alan Turing,Linus Torvalds" &&
          left.more === "+1" && left.summary === "4 people here",
        `data: Presence does not remove someone who left and promote the next (${JSON.stringify(left)})`,
      );
      check((await said(p)) === "Ada Lovelace left", `data: Presence does not announce a leave (${await said(p)})`);

      // A second join with the same id updates; nobody is added.
      await send(p, "rapid:push", {
        channel: "cat-presence-main",
        data: { join: { id: "grace", name: "Grace B. Hopper" } },
      });
      await pause(100);
      const renamed = await who(p, "cat-presence-main");
      check(
        renamed.ids.length === 4 && renamed.shown[0] === "Grace B. Hopper",
        `data: Presence adds a second avatar for an id already here (${JSON.stringify(renamed)})`,
      );

      await p.click("#cat-presence-main-set");
      await pause(400);
      const set = await who(p, "cat-presence-main");
      check(
        set.ids.join() === "grace,kat" && set.more === null && set.summary === "2 people here" &&
          set.shown.join() === "Grace Hopper,Katherine Johnson",
        `data: Presence does not take a whole list (${JSON.stringify(set)})`,
      );

      await p.click("#cat-presence-main-clear");
      await pause(400);
      const nobody = await who(p, "cat-presence-main");
      check(
        nobody.ids.length === 0 && !nobody.stack && nobody.none === "Nobody else is here" &&
          nobody.summary === "Nobody else is here",
        `data: Presence with nobody left does not say so (${JSON.stringify(nobody)})`,
      );
      await p.click("#cat-presence-main-join");
      await pause(150);
      const alone = await who(p, "cat-presence-main");
      check(
        alone.ids.length === 1 && alone.stack && alone.none === null && alone.summary === "1 person here",
        `data: Presence does not come back from empty (${JSON.stringify(alone)})`,
      );
      // Anything else on the channel, and malformed people, are ignored.
      await send(p, "rapid:push", { channel: "cat-presence-main", data: { typing: "ada" } });
      await send(p, "rapid:push", { channel: "cat-presence-main", data: { join: { name: "No id" } } });
      await send(p, "rapid:push", { channel: "cat-presence-main", data: { leave: "nobody" } });
      await pause(80);
      check(
        (await who(p, "cat-presence-main")).ids.length === 1,
        "data: Presence reacts to a payload outside its contract",
      );
      const events = (await seen(p, "presence:change")).filter((e) => e.id === "cat-presence-main");
      check(
        events.length === 6 && events[events.length - 1]!.count === 1,
        `data: presence:change fired ${events.length} times, expected 6 (${JSON.stringify(events)})`,
      );

      // A picture is used only from an http(s) URL; a name is text.
      await p.click("#cat-presence-pic-pic");
      await p.click("#cat-presence-pic-bad");
      await pause(150);
      const pics = await p.$eval("#cat-presence-pic [data-presence-stack]", (stack) => {
        const node = (prefix: string) =>
          [...stack.querySelectorAll("[data-presence-user]")].find((el) =>
            el.getAttribute("data-presence-user")!.startsWith(prefix)
          )!;
        const good = node("pic-");
        const bad = node("bad-");
        return {
          src: good.querySelector("img")?.getAttribute("src"),
          alt: good.querySelector("img")?.getAttribute("alt"),
          badImg: bad.querySelectorAll("img, b").length,
          badTitle: bad.getAttribute("title"),
          badText: bad.querySelector(".sr-only")?.textContent,
        };
      });
      check(
        pics.src === "https://picsum.photos/seed/11/96/96" && pics.alt === "Margaret Hamilton" && pics.badImg === 0 &&
          pics.badTitle === "<b>Mallory</b>" && pics.badText === "<b>Mallory</b>",
        `data: Presence takes a javascript: picture, or a name as markup (${JSON.stringify(pics)})`,
      );

      // announce: false stays silent; its labels are the app's.
      const quietBefore = await who(p, "cat-presence-quiet");
      await p.click("#cat-presence-quiet-join");
      await pause(150);
      const quiet = await who(p, "cat-presence-quiet");
      check(
        quietBefore.summary === "3 editors" && quiet.summary === "4 editors" &&
          quiet.moreLabel.startsWith("plus 2: ") &&
          (await said(p)) !== "Editor 1 joined",
        `data: Presence announce: false still announces, or ignores labels (${JSON.stringify(quiet)}, "${await said(
          p,
        )}")`,
      );

      // Right-to-left: the overlap is on the other side and "+1" stays "+1".
      const rtl = await p.$eval("#cat-presence-rtl [data-presence-stack]", (stack) => {
        const second = stack.children[1] as HTMLElement;
        const style = getComputedStyle(second);
        const count = stack.querySelector<HTMLElement>("[data-presence-more-count]")!;
        return {
          left: style.marginLeft,
          right: style.marginRight,
          firstRight: stack.children[0]!.getBoundingClientRect().right,
          secondRight: second.getBoundingClientRect().right,
          direction: getComputedStyle(count).direction,
        };
      });
      check(
        rtl.left === "0px" && parseFloat(rtl.right) < 0 && rtl.secondRight < rtl.firstRight && rtl.direction === "ltr",
        `data: Presence does not mirror its stack in RTL (${JSON.stringify(rtl)})`,
      );
      check((await sockets(p)) === 0, "data: Presence opened a WebSocket");
      await p.close();
    }
    {
      const p = await open("presence", { width: 375 });
      for (let i = 0; i < 6; i++) await p.click("#cat-presence-main-join");
      await pause(200);
      const many = await who(p, "cat-presence-main");
      check(
        many.shown.length === 3 && many.more === "+7" && (await overflow(p)) <= 0,
        `data: Presence grows past its max or the page at 375px (${JSON.stringify(many)}, +${await overflow(p)}px)`,
      );
      await p.close();
    }
    {
      const p = await open("presence", { js: false });
      const plain = await who(p, "cat-presence-main");
      const empty = await who(p, "cat-presence-empty");
      check(
        plain.shown.length === 3 && plain.more === "+1" && plain.summary === "4 people here" &&
          empty.none === "Nobody else is here" && !empty.stack,
        `data: Presence without script is not what the server rendered (${JSON.stringify({ plain, empty })})`,
      );
      await p.close();
    }
  }

  if (group === "navigation") {
    /* ------------------------------------------------------ LoadMore */
    const list = (p: Page, name: string) =>
      p.evaluate((name) => {
        const box = document.getElementById(`cat-more-${name}-list`)!;
        const more = document.getElementById(`cat-more-${name}`);
        const link = more?.querySelector<HTMLAnchorElement>("[data-load-more-link]") ?? null;
        const spinner = more?.querySelector<HTMLElement>(".load-more__spinner") ?? null;
        const error = more?.querySelector<HTMLElement>("[data-load-more-error]") ?? null;
        const active = document.activeElement;
        return {
          items: box.querySelectorAll("[data-more-item]").length,
          more: !!more,
          tag: more?.tagName ?? null,
          parent: more?.parentElement?.tagName ?? null,
          href: link?.getAttribute("href") ?? null,
          action: link?.getAttribute("data-action") ?? null,
          target: link?.getAttribute("data-target") ?? null,
          swap: link?.getAttribute("data-swap") ?? null,
          text: link?.textContent ?? null,
          linkHeight: link?.getBoundingClientRect().height ?? 0,
          busy: more?.getAttribute("aria-busy") ?? null,
          spinner: spinner ? getComputedStyle(spinner).display !== "none" : false,
          veil: more ? getComputedStyle(more, "::after").content : "",
          error: error && !error.hidden ? error.textContent : null,
          focus: active?.getAttribute("data-more-item") ??
            (active === document.body ? "body" : active?.tagName ?? null),
        };
      }, name);
    {
      const p = await open("load-more");
      await record(p, "load-more:loaded");
      const start = await list(p, "click");
      check(
        start.items === 3 && start.tag === "DIV" && start.href === "?more=click&page=2" &&
          start.action === start.href && start.target === "#cat-more-click" && start.swap === "outer" &&
          !start.spinner && start.error === null && start.linkHeight >= 24,
        `navigation: LoadMore is not a link to the next page that swaps itself (${JSON.stringify(start)})`,
      );

      // From the keyboard: busy with a spinner, then three more in its place,
      // focus on the first of them, the load announced.
      // (The in-flight state is read in the page, as the request starts: a
      // sample taken from here could land after a quick reply on a busy machine.)
      await p.evaluate(() => {
        document.addEventListener("rapid:request", (e) => {
          const more = e.target as HTMLElement;
          (globalThis as unknown as { __flying: unknown }).__flying = {
            busy: more.getAttribute("aria-busy"),
            spinner: getComputedStyle(more.querySelector(".load-more__spinner")!).display !== "none",
            veil: getComputedStyle(more, "::after").content,
            clicks: getComputedStyle(more.querySelector("[data-load-more-link]")!).pointerEvents,
          };
        }, { once: true });
      });
      await p.focus("#cat-more-click [data-load-more-link]");
      await p.keyboard.press("Enter");
      await pause(100);
      const busy = await p.evaluate(() =>
        (globalThis as unknown as { __flying?: { busy: string; spinner: boolean; veil: string; clicks: string } })
          .__flying
      );
      check(
        busy?.busy === "true" && busy.spinner && busy.clicks === "none" &&
          (busy.veil === "none" || busy.veil === "normal"),
        `navigation: LoadMore shows no spinner while it loads, or wears the busy veil (${JSON.stringify(busy)})`,
      );
      await p.waitForFunction(() => document.querySelectorAll("#cat-more-click-list [data-more-item]").length === 6, {
        timeout: 4000,
      }).catch(() => {});
      await pause(120);
      const second = await list(p, "click");
      check(
        second.items === 6 && second.more && second.href === "?more=click&page=3" && second.busy === null &&
          !second.spinner && second.focus === "click-4",
        `navigation: LoadMore does not bring the next page in place, or drops focus (${JSON.stringify(second)})`,
      );
      check((await said(p)) === "3 more loaded", `navigation: LoadMore does not announce the load (${await said(p)})`);
      const order = await p.$$eval(
        "#cat-more-click-list > *",
        (els) => els.map((el) => el.getAttribute("data-more-item") ?? el.id).join(),
      );
      check(
        order === "click-1,click-2,click-3,click-4,click-5,click-6,cat-more-click",
        `navigation: LoadMore puts the new items in the wrong place (${order})`,
      );

      // To the end: the last page brings no LoadMore, and focus is on its first item.
      await p.click("#cat-more-click [data-load-more-link]");
      await p.waitForFunction(() => document.querySelectorAll("#cat-more-click-list [data-more-item]").length === 9, {
        timeout: 4000,
      }).catch(() => {});
      await p.click("#cat-more-click [data-load-more-link]");
      await p.waitForFunction(() => document.querySelectorAll("#cat-more-click-list [data-more-item]").length === 12, {
        timeout: 4000,
      }).catch(() => {});
      await pause(120);
      const end = await list(p, "click");
      const loaded = (await seen(p, "load-more:loaded")).filter((e) => e.id === "cat-more-click-list");
      check(
        end.items === 12 && !end.more && end.focus === "click-10" && loaded.length === 3 &&
          loaded[0]!.count === 3 && loaded[0]!.end === false && loaded[2]!.end === true,
        `navigation: LoadMore does not end its list cleanly (${JSON.stringify({ end, loaded })})`,
      );

      // as li / as tr: still a valid list and a valid table after a load.
      const li = await list(p, "items");
      check(li.tag === "LI" && li.parent === "UL", `navigation: LoadMore as li is a ${li.tag} in a ${li.parent}`);
      await p.click("#cat-more-items [data-load-more-link]");
      await p.waitForFunction(() => document.querySelectorAll("#cat-more-items-list [data-more-item]").length === 6, {
        timeout: 4000,
      }).catch(() => {});
      const kids = await p.$$eval("#cat-more-items-list > *", (els) => els.map((el) => el.tagName).join(""));
      check(kids === "LILILILILILILI", `navigation: LoadMore as li leaves ${kids} in the list`);

      const tr = await list(p, "rows");
      const span = await p.$eval("#cat-more-rows > td", (td) => (td as HTMLTableCellElement).colSpan);
      check(
        tr.tag === "TR" && tr.parent === "TBODY" && span === 2,
        `navigation: LoadMore as tr is a ${tr.tag} in a ${tr.parent} spanning ${span}`,
      );
      await p.click("#cat-more-rows [data-load-more-link]");
      await p.waitForFunction(() => document.querySelectorAll("#cat-more-rows-list [data-more-item]").length === 6, {
        timeout: 4000,
      }).catch(() => {});
      await pause(120);
      const rows = await p.$$eval(
        "#cat-more-rows-list tbody > tr",
        (els) => els.map((el) => `${el.tagName}${el.children.length}`).join(),
      );
      check(
        rows === "TR2,TR2,TR2,TR2,TR2,TR2,TR1" && (await list(p, "rows")).focus === "rows-4",
        `navigation: LoadMore as tr breaks the table body or drops focus (${rows}, ${(await list(p, "rows")).focus})`,
      );

      // auto: nothing until it nears the viewport; two loads on their own;
      // then it waits; a click starts the count again; no focus is taken.
      await p.$eval(".cat-more-scroll", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      await pause(700);
      check((await list(p, "auto")).items === 4, "navigation: LoadMore auto loads before it is near the viewport");
      const toEnd = async (expect: number) => {
        await p.$eval(".cat-more-scroll", (el) => el.scrollTo({ top: el.scrollHeight, behavior: "instant" }));
        await p.waitForFunction(
          (n) => document.querySelectorAll("#cat-more-auto-list [data-more-item]").length >= n,
          { timeout: 2500 },
          expect,
        ).catch(() => {});
        await pause(200);
        return list(p, "auto");
      };
      await p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      const auto1 = await toEnd(8);
      const auto2 = await toEnd(12);
      check(
        auto1.items === 8 && auto2.items === 12 && auto2.focus === "body",
        `navigation: LoadMore auto does not load as it scrolls into view (${auto1.items}, ${auto2.items}, focus ${auto2.focus})`,
      );
      const held = await toEnd(16);
      check(
        held.items === 12 && held.more && held.busy === null,
        `navigation: LoadMore auto ignores autoLimit (${held.items} items after the limit)`,
      );
      await p.click("#cat-more-auto [data-load-more-link]");
      await p.waitForFunction(() => document.querySelectorAll("#cat-more-auto-list [data-more-item]").length === 16, {
        timeout: 4000,
      }).catch(() => {});
      const resumed = await toEnd(20);
      check(
        resumed.items === 20 && !resumed.more,
        `navigation: a click does not start LoadMore's automatic loading again (${resumed.items} items)`,
      );

      // A failed load: the error shows and is announced, the link stays.
      await p.$eval("#cat-more-broken", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      await p.click("#cat-more-broken [data-load-more-link]");
      await pause(800);
      const broken = await list(p, "broken");
      check(
        broken.more && broken.error === "Could not load more. Try again." && broken.busy === null && !broken.spinner &&
          broken.items === 2 && (await said(p)) === "Could not load more. Try again.",
        `navigation: LoadMore does not report a failed load (${JSON.stringify(broken)}, "${await said(p)}")`,
      );

      // label, variant, labels.
      const small = await list(p, "small");
      check(small.text === "Show 2 more replies", `navigation: LoadMore ignores label (${small.text})`);
      await p.click("#cat-more-small [data-load-more-link]");
      await p.waitForFunction(() => document.querySelectorAll("#cat-more-small-list [data-more-item]").length === 4, {
        timeout: 4000,
      }).catch(() => {});
      await pause(150);
      check((await said(p)) === "2 replies added", `navigation: LoadMore ignores labels.loaded (${await said(p)})`);
      await p.close();
    }
    {
      // No runtime: auto never fetches on its own, and nothing throws.
      const p = await open("load-more", {
        before: () => {
          (globalThis as unknown as { rapid: unknown }).rapid = {};
        },
      });
      await p.$eval(".cat-more-scroll", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      await p.$eval(".cat-more-scroll", (el) => el.scrollTo({ top: el.scrollHeight, behavior: "instant" }));
      await pause(900);
      const still = await list(p, "auto");
      check(
        still.items === 4 && still.more && still.href === "?more=auto&page=2",
        `navigation: LoadMore auto does something without the rAPId runtime (${JSON.stringify(still)})`,
      );
      await p.close();
    }
    {
      const p = await open("load-more", { width: 375 });
      await p.click("#cat-more-click [data-load-more-link]");
      await pause(900);
      check((await overflow(p)) <= 0, `navigation: LoadMore overflows at 375px by ${await overflow(p)}px`);
      await p.close();
    }
    {
      // No script: a plain link to the next page; no spinner, no error line.
      const p = await open("load-more", { js: false });
      const plain = await list(p, "click");
      check(
        plain.more && plain.href === "?more=click&page=2" && !plain.spinner && plain.error === null,
        `navigation: LoadMore without script is not a plain link (${JSON.stringify(plain)})`,
      );
      await p.close();
    }
  }
}

/**
 * Section 4 of the library review (2026-12-02): forced colours (a Windows
 * contrast theme). The system replaces the palette and drops every
 * background and shadow, so a state drawn with a fill alone vanished: a
 * Switch read the same on and off, and so did the checked Segmented
 * option, a pressed Toggle, the current page, an avatar's status dot. On
 * every component page this flips each stateful element and compares the
 * two screenshots, in normal and in forced colours (different normally,
 * the same forced: a state nobody in high contrast can see); checks that
 * what paints something normally (a switch, a dot, a skeleton, a bar)
 * paints more than one flat colour forced; and that a focus ring drawn
 * normally is drawn forced too.
 */
/**
 * Static demos that used to show nothing (2026-12-17): on the demo site
 * there is no rAPId runtime, so Button({ progress }) never filled, a full
 * hold had no visible result and confetti on success had no case. The
 * harness's stand-in runtime now reports an upload (`data-demo-progress`),
 * a hold opens a toast, and a save that succeeds bursts while one that
 * fails does not.
 */
async function staticDemoResults(group: string): Promise<void> {
  if (group !== "actions") return;
  const open = async (name: string) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width: 1280, height: 900 });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (static demos): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };
  const centre = async (p: Page, selector: string) => {
    await p.$eval(selector, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    return await p.$eval(selector, (el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
  };
  const toasts = (p: Page, text: string) =>
    p.$$eval("#toast-region .toast", (els, text) => els.filter((el) => el.textContent?.includes(text)).length, text);

  {
    const p = await open("button");
    // Progress: the stand-in reports the upload in steps; the bar rises, then the reply lands.
    const seen = await p.evaluate(async () => {
      const button = document.querySelector("#cat-btn-progress") as HTMLElement;
      const values: number[] = [];
      const read = () => {
        const v = parseFloat(button.style.getPropertyValue("--btn-progress"));
        if (!Number.isNaN(v) && v !== values[values.length - 1]) values.push(v);
      };
      button.click();
      const progressing = button.classList.contains("is-progressing");
      for (let t = 0; t < 2400; t += 40) {
        read();
        await new Promise((ok) => setTimeout(ok, 40));
      }
      return { values, progressing };
    });
    const rising = seen.values.every((v, i) => i === 0 || v > seen.values[i - 1]);
    check(
      seen.progressing && seen.values.length >= 4 && rising && seen.values[seen.values.length - 1] === 1,
      `actions: the progress button fills from the stand-in's rapid:progress (${JSON.stringify(seen)})`,
    );
    const landed = await p.$eval("#cat-btn-progress-out", (el) => el.textContent?.trim() ?? "");
    check(
      landed.startsWith("Loaded."),
      `actions: the progress button's reply lands after the upload (${JSON.stringify(landed)})`,
    );

    // Hold: a short press shows nothing, a full hold shows the toast.
    const box = await centre(p, "#cat-btn-hold");
    await p.mouse.move(box.x, box.y);
    await p.mouse.down();
    await pause(300);
    await p.mouse.up();
    await pause(300);
    const short = await toasts(p, "Project deleted.");
    await p.mouse.down();
    await pause(1600);
    await p.mouse.up();
    await pause(300);
    const full = await toasts(p, "Project deleted.");
    check(
      short === 0 && full === 1,
      `actions: a short press on a hold button shows no toast and a full hold shows one (${short}, ${full})`,
    );
    await p.close();
  }

  {
    const p = await open("effects");
    // Burst on success: confetti after the stand-in swaps the reply in, none after an error.
    await p.evaluate(() => {
      const w = globalThis as unknown as { bursts: number };
      w.bursts = 0;
      new MutationObserver((records) => {
        for (const r of records) {
          for (const n of r.addedNodes) if ((n as Element).classList?.contains("effect-burst")) w.bursts++;
        }
      }).observe(document.body, { childList: true });
    });
    const bursts = () => p.evaluate(() => (globalThis as unknown as { bursts: number }).bursts);
    const okBox = await centre(p, "#cat-fx-burst-ok");
    await p.mouse.click(okBox.x, okBox.y);
    const early = await bursts();
    await pause(800);
    const after = await bursts();
    const saved = await toasts(p, "Saved.");
    const failBox = await centre(p, "#cat-fx-burst-fail");
    await p.mouse.click(failBox.x, failBox.y);
    await pause(800);
    const failed = (await bursts()) - after;
    check(
      early === 0 && after === 1 && saved === 1 && failed === 0,
      `actions: a success burst fires only when the save succeeds (before ${early}, after ${after}, toast ${saved}, failed ${failed})`,
    );
    await p.close();
  }
}

/**
 * The data-grid opt-ins of DataTable (2026-12-17): sections that fold with
 * subtotals and sticky headings, tiny charts, cells edited in place, cards
 * under section headings on a phone, and rows the server pushes, which glow.
 * Outcomes, measured: rows on screen, positions, widths, posted fields.
 */
async function dataGridMocks(group: string): Promise<void> {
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

/* Motion round (2026-12-16): what each new effect must do, measured. */
/**
 * The editor's suggestion lists and the word diff (the "Markdown and
 * WYSIWYG editors" mocks, part B, 2026-12-17): `/` opens the block list
 * under the trigger character and a filtered pick sets a heading in both
 * modes, Escape closes it and keeps the text, `@` lists people and writes
 * a mention (a chip in html mode that the submitted HTML and the paste
 * whitelist keep), `:sm` lists emoji and inserts one, nothing opens while
 * an IME composes, and a word diff marks only the words that changed.
 */
async function editorMocksB(group: string): Promise<void> {
  if (group !== "forms" && group !== "cards") return;
  const p = await openPage();
  const visible = (sel: string) =>
    p.$$eval(`${sel} [role=option]:not([hidden])`, (els) => els.map((e) => e.textContent?.trim() ?? ""));
  const shown = (sel: string) => p.$eval(sel, (el) => !(el as HTMLElement).hidden);
  const marks = (sel: string) =>
    p.$eval(sel, (el) => ({
      del: [...el.querySelectorAll("del.diff__word")].map((d) => d.textContent),
      ins: [...el.querySelectorAll("ins.diff__word")].map((d) => d.textContent),
      unmarkedRows: [...el.querySelectorAll("tr")].filter((tr) => !tr.querySelector(".diff__word")).map((tr) =>
        tr.querySelector(".diff__text")?.textContent ?? ""
      ),
    }));

  if (group === "forms") {
    await go(p, "editor");
    /* ---- markdown */
    const md = "#cat-ed-suggest-md";
    await p.evaluate((sel) => {
      document.querySelector(`${sel}-editor`)!.scrollIntoView({ block: "center", behavior: "instant" });
      const ta = document.querySelector<HTMLTextAreaElement>(sel)!;
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
    }, md);
    await p.keyboard.type("/");
    await pause();
    const opened = await p.evaluate((sel) => {
      const ta = document.querySelector<HTMLTextAreaElement>(sel)!;
      const panel = document.querySelector<HTMLElement>(`${sel}-slash`)!;
      const t = ta.getBoundingClientRect();
      const r = panel.getBoundingClientRect();
      const line = parseFloat(getComputedStyle(ta).lineHeight);
      const pad = parseFloat(getComputedStyle(ta).paddingLeft);
      return {
        hidden: panel.hidden,
        position: getComputedStyle(panel).position,
        // "/" is the first character of the textarea's third line.
        dx: Math.round(r.left - (t.left + ta.clientLeft + pad)),
        dy: Math.round(r.top - (t.top + ta.clientTop + parseFloat(getComputedStyle(ta).paddingTop) + 3 * line)),
        active: ta.getAttribute("aria-activedescendant"),
        options: panel.querySelectorAll("[role=option]:not([hidden])").length,
      };
    }, md);
    check(
      !opened.hidden && opened.position === "fixed" && Math.abs(opened.dx) <= 4 && opened.dy >= 0 && opened.dy <= 10 &&
        opened.active === "cat-ed-suggest-md-slash-opt-0" && opened.options === 12,
      `forms: "/" did not open the block list at the caret (${JSON.stringify(opened)})`,
    );
    await p.keyboard.type("h2");
    await pause();
    const filtered = await visible(`${md}-slash`);
    await p.keyboard.press("Enter");
    await pause();
    const afterHeading = await p.$eval(md, (el) => (el as HTMLTextAreaElement).value);
    check(
      filtered.length === 1 && filtered[0].includes("Heading 2") && afterHeading.endsWith("\n## ") &&
        !(await shown(`${md}-slash`)),
      `forms: "/h2" + Enter did not make a heading in markdown (${JSON.stringify({ filtered, afterHeading })})`,
    );
    // Escape closes the list and keeps the text; the same token stays closed while typing on.
    await p.keyboard.type("Plan /qu");
    await pause();
    const quoteOpen = await shown(`${md}-slash`);
    await p.keyboard.press("Escape");
    await pause();
    await p.keyboard.type("o");
    await pause();
    const afterEscape = {
      open: await shown(`${md}-slash`),
      value: await p.$eval(md, (el) => (el as HTMLTextAreaElement).value),
      active: await p.$eval(md, (el) => el.getAttribute("aria-activedescendant")),
    };
    check(
      quoteOpen && !afterEscape.open && afterEscape.value.endsWith("## Plan /quo") && afterEscape.active === null,
      `forms: Escape did not close the block list and keep the text (${JSON.stringify({ quoteOpen, afterEscape })})`,
    );
    for (let i = 0; i < 4; i++) await p.keyboard.press("Backspace");
    // @ lists people; the pick is a Markdown link to mention:<id>.
    await p.keyboard.type("@ma");
    await pause(400);
    const people = await visible(`${md}-mention`);
    await p.keyboard.press("Enter");
    await pause();
    // :sm lists emoji; the pick is the character.
    await p.keyboard.type(":s");
    await pause();
    const oneLetter = await shown(`${md}-emoji`);
    await p.keyboard.type("m");
    await pause();
    const emoji = await visible(`${md}-emoji`);
    await p.keyboard.press("Enter");
    await pause();
    const mdValue = await p.$eval(md, (el) => (el as HTMLTextAreaElement).value);
    check(
      people.length === 1 && people[0].includes("Maya Patel") &&
        mdValue.endsWith("## Plan [@Maya Patel](mention:maya) \u{1F604} "),
      `forms: "@ma" did not write a mention in markdown (${JSON.stringify({ people, mdValue })})`,
    );
    check(
      !oneLetter && emoji.some((e) => e.includes(":smile:")) && emoji.every((e) => e.includes("sm")),
      `forms: ":sm" did not list emoji (one letter open ${oneLetter}; ${JSON.stringify(emoji)})`,
    );
    // No list opens while an IME composes, even for a trigger character.
    await p.keyboard.press("Enter");
    const cdp = await p.createCDPSession();
    await cdp.send("Input.imeSetComposition", { text: "/", selectionStart: 1, selectionEnd: 1 });
    await pause();
    const composing = await shown(`${md}-slash`);
    await cdp.send("Input.imeSetComposition", { text: "/h", selectionStart: 2, selectionEnd: 2 });
    await pause();
    const stillComposing = await shown(`${md}-slash`);
    await cdp.send("Input.insertText", { text: "" });
    await cdp.detach();
    check(!composing && !stillComposing, "forms: a suggestion list opened in the middle of an IME composition");
    await p.keyboard.press("Escape");

    /* ---- html */
    const ht = "#cat-ed-suggest-html";
    await p.evaluate((sel) => {
      document.querySelector(`${sel}-editor`)!.scrollIntoView({ block: "center", behavior: "instant" });
    }, ht);
    await p.click(`${ht}-editor [data-editor-surface] p:last-child`);
    await p.keyboard.type("/head");
    await pause();
    const htmlList = await visible(`${ht}-slash`);
    const caretGap = await p.evaluate((sel) => {
      const panel = document.querySelector<HTMLElement>(`${sel}-slash`)!.getBoundingClientRect();
      const para = document.querySelector(`${sel}-editor [data-editor-surface] p:last-child`)!.getBoundingClientRect();
      return { dx: Math.round(panel.left - para.left), dy: Math.round(panel.top - para.bottom) };
    }, ht);
    await p.keyboard.press("ArrowDown");
    await p.keyboard.press("Enter");
    await pause();
    await p.keyboard.type("Agenda");
    await pause();
    const htmlHeading = await p.$eval(`${ht}-editor [data-editor-surface]`, (el) => el.innerHTML);
    check(
      htmlList.length === 3 && Math.abs(caretGap.dx) <= 4 && caretGap.dy >= -2 && caretGap.dy <= 12 &&
        htmlHeading.endsWith("<h2>Agenda</h2>"),
      `forms: "/head", ↓, Enter did not make a heading in html mode (${
        JSON.stringify({ htmlList, caretGap, htmlHeading })
      })`,
    );
    // Escape keeps the "/" typed.
    await p.keyboard.press("Enter");
    await p.keyboard.type("Ask /");
    await pause();
    const htmlOpen = await shown(`${ht}-slash`);
    await p.keyboard.press("Escape");
    await pause();
    const htmlEscaped = {
      open: await shown(`${ht}-slash`),
      text: await p.$eval(`${ht}-editor [data-editor-surface] p:last-child`, (el) => el.textContent),
    };
    check(
      htmlOpen && !htmlEscaped.open && htmlEscaped.text?.replace(/ /g, " ") === "Ask /",
      `forms: Escape in html mode did not keep the text (${JSON.stringify({ htmlOpen, htmlEscaped })})`,
    );
    await p.keyboard.press("Backspace");
    await p.keyboard.type("@pri");
    await pause(400);
    const htmlPeople = await visible(`${ht}-mention`);
    await p.keyboard.press("Enter");
    await pause();
    await p.keyboard.type("and :tad");
    await pause();
    await p.keyboard.press("Tab");
    await pause();
    const chip = await p.evaluate((sel) => {
      const surface = document.querySelector(`${sel}-editor [data-editor-surface]`)!;
      const a = surface.querySelector<HTMLElement>('a.mention[data-mention-id="priya"]');
      const ta = document.querySelector<HTMLTextAreaElement>(sel)!;
      return {
        chip: a
          ? { text: a.textContent, editable: a.getAttribute("contenteditable"), inP: a.parentElement?.tagName }
          : null,
        line: surface.querySelector("p:last-child")?.textContent?.replace(/ /g, " "),
        submitted: ta.value,
      };
    }, ht);
    check(
      htmlPeople.length === 1 && chip.chip?.text === "@Priya Nair" && chip.chip.editable === "false" &&
        chip.chip.inP === "P" && chip.line === "Ask @Priya Nair and \u{1F389} " &&
        chip.submitted.includes('<a class="mention" data-mention-id="priya">@Priya Nair</a>') &&
        chip.submitted.includes('<a class="mention" data-mention-id="jon">@Jon Reyes</a>') &&
        !chip.submitted.includes("contenteditable"),
      `forms: the html mention chip (${JSON.stringify({ htmlPeople, chip })})`,
    );
    // A pasted chip survives the paste whitelist; a hostile one does not.
    const pasted = await p.evaluate((sel) => {
      const surface = document.querySelector<HTMLElement>(`${sel}-editor [data-editor-surface]`)!;
      surface.focus();
      const range = document.createRange();
      range.selectNodeContents(surface.querySelector("p:last-child")!);
      range.collapse(false);
      const s = getSelection()!;
      s.removeAllRanges();
      s.addRange(range);
      const data = new DataTransfer();
      data.setData(
        "text/html",
        '<p><a class="mention" data-mention-id="sam" onclick="window.__owned=1">@Sam Ortiz</a>' +
          '<a class="mention" data-mention-id="x&quot; onmouseover=&quot;1">@Evil</a></p>',
      );
      data.setData("text/plain", "@Sam Ortiz @Evil");
      surface.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
      const sam = surface.querySelector('a.mention[data-mention-id="sam"]');
      return {
        sam: sam ? { editable: sam.getAttribute("contenteditable"), onclick: sam.hasAttribute("onclick") } : null,
        evil: surface.querySelectorAll("a.mention").length,
        submitted: document.querySelector<HTMLTextAreaElement>(sel)!.value,
      };
    }, ht);
    check(
      pasted.sam?.editable === "false" && !pasted.sam.onclick && pasted.evil === 3 &&
        pasted.submitted.includes('<a class="mention" data-mention-id="sam">@Sam Ortiz</a>') &&
        !pasted.submitted.includes("onclick") && !pasted.submitted.includes("onmouseover"),
      `forms: a pasted mention chip (${JSON.stringify(pasted).slice(0, 600)})`,
    );

    /* ---- the editor's compare: a word diff of two versions */
    const versions = await marks("#cat-ed-versions");
    check(
      JSON.stringify(versions.del) === JSON.stringify(["Monday.", "link and", "for the poster."]) &&
        JSON.stringify(versions.ins) === JSON.stringify(["Tuesday at 9am.", "tracked link,", "and a short guide."]) &&
        versions.unmarkedRows.some((t) => t === "Reports refresh hourly and are emailed on Fridays.") &&
        versions.unmarkedRows.some((t) => t === "Questions go to the launch channel."),
      `forms: the versions word diff marks more than the changed words (${JSON.stringify(versions)})`,
    );
  }

  if (group === "cards") {
    await go(p, "diff");
    for (const view of ["unified", "split", "inline"]) {
      const m = await marks(`#cat-diff-words-${view}`);
      check(
        JSON.stringify(m.del) === JSON.stringify(["hourly", "Fridays."]) &&
          JSON.stringify(m.ins) === JSON.stringify(["every 15 minutes", "Fridays to the whole team."]) &&
          m.unmarkedRows.some((t) => t.includes("The archive keeps ninety days.")),
        `cards: the ${view} word diff marks the wrong words (${JSON.stringify(m)})`,
      );
    }
    const line = await marks("#cat-diff-words-line");
    check(line.del.length === 0 && line.ins.length === 0, "cards: granularity line marked words");
  }
  await p.close();
}

/**
 * Brevily's shared-UI asks (2026-12-16): the Combobox create form, the
 * ActionStrip and its one ActionSheet, InfoTip / data-tip / the warm
 * tooltip, a Popover opened from a trigger elsewhere, the confirm dialog's
 * type / hold / trigger-text options, and the compact flush DataTable.
 */
/**
 * The "Cards and card menus" round (2026-12-17): a card's ⋮ menu that a
 * right-click, Shift+F10 and the menu key open too; Card({ status }) in
 * every tone, in RTL and in forced colours; Card({ select }) as the card's
 * label; edit in place (CardEdit, a morphing swap, focus in and back,
 * Escape); tilt on a clickable card; CardGrid's bulk bar (count, select
 * all, posted fields, nothing moving) and keyboard reorder; 375px.
 */
async function cardMocks(group: string): Promise<void> {
  if (group !== "cards") return;
  const open = async (name: string, width = 1280, media: { name: string; value: string }[] = []) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }, ...media]);
    await p.setViewport({ width, height: 900 });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (cards): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };
  const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));
  /** The centre of an element's box (scrolled into view first), for a real pointer press. */
  const centre = (p: Page, sel: string) =>
    p.$eval(sel, (el) => {
      el.scrollIntoView({ block: "center", behavior: "instant" });
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });

  {
    // 1 — one menu: the ⋮, a right-click on the card and Shift+F10 inside it open the same Dropdown.
    const p = await open("card");
    const at = await centre(p, "#cat-card-menu .card__body");
    await p.mouse.click(at.x, at.y, { button: "right" });
    await sleep(250);
    const right = await p.evaluate(() => {
      const panel = document.querySelector<HTMLElement>("#cat-card-menu-menu-panel")!;
      const trigger = document.querySelector<HTMLElement>("#cat-card-menu [data-row-actions]")!;
      return {
        open: !panel.hidden,
        expanded: trigger.getAttribute("aria-expanded"),
        focus: panel.contains(document.activeElement) ? document.activeElement!.textContent?.trim() : null,
        // Destructive items are POST forms that ask first.
        deleteForm: (() => {
          const del = [...panel.querySelectorAll("button")].find((b) => b.textContent?.trim() === "Delete");
          const form = del?.closest("form");
          return Boolean(form && form.method === "post" && del?.hasAttribute("data-confirm"));
        })(),
      };
    });
    check(
      right.open && right.expanded === "true" && right.focus === "Open",
      `card menu: a right-click on the card opens its ⋮ menu with focus on the first item (${JSON.stringify(right)})`,
    );
    check(right.deleteForm, "card menu: Delete is a POST form with data-confirm");
    await p.keyboard.press("Escape");
    await sleep(300);
    const closed = await p.evaluate(() => ({
      hidden: document.querySelector<HTMLElement>("#cat-card-menu-menu-panel")!.hidden,
      back: document.activeElement?.matches("#cat-card-menu [data-row-actions]") ?? false,
    }));
    check(closed.hidden && closed.back, `card menu: Escape closes it, focus back on the ⋮ (${JSON.stringify(closed)})`);

    // Shift+F10 from the title link of a linked card, and the menu key.
    await p.focus("#cat-card-menu-link .card__title-link");
    await p.keyboard.down("Shift");
    await p.keyboard.press("F10");
    await p.keyboard.up("Shift");
    await sleep(250);
    const shifted = await p.evaluate(() => {
      const panel = document.querySelector<HTMLElement>("#cat-card-menu-link-menu-panel")!;
      return { open: !panel.hidden, inside: panel.contains(document.activeElement) };
    });
    check(
      shifted.open && shifted.inside,
      `card menu: Shift+F10 inside the card opens it, focus in it (${JSON.stringify(shifted)})`,
    );
    await p.keyboard.press("Escape");
    await sleep(300);
    const menuKey = await p.evaluate(async () => {
      const link = document.querySelector<HTMLElement>("#cat-card-menu-link .card__title-link")!;
      link.focus();
      const e = new KeyboardEvent("keydown", { key: "ContextMenu", bubbles: true, cancelable: true });
      link.dispatchEvent(e);
      await new Promise((done) => setTimeout(done, 250));
      const panel = document.querySelector<HTMLElement>("#cat-card-menu-link-menu-panel")!;
      const opened = !panel.hidden && panel.contains(document.activeElement);
      document.activeElement?.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
      );
      // An icon strip shows every action from 768px: nothing hidden to open, the browser keeps its menu.
      const strip = document.querySelector<HTMLElement>("#cat-card-icons .card__body")!;
      const ctx = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
      strip.dispatchEvent(ctx);
      return { prevented: e.defaultPrevented, opened, iconsPrevented: ctx.defaultPrevented };
    });
    check(menuKey.prevented && menuKey.opened, `card menu: the menu key opens it too (${JSON.stringify(menuKey)})`);
    check(!menuKey.iconsPrevented, "card menu: a card whose icons are all shown leaves the browser's own menu");
    await p.close();

    // On a phone the icon strip folds into one kebab, which a right-click opens.
    const phone = await open("card", 375);
    const strip = await phone.evaluate(async () => {
      const body = document.querySelector<HTMLElement>("#cat-card-icons .card__body")!;
      body.scrollIntoView({ block: "center", behavior: "instant" });
      const ctx = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
      body.dispatchEvent(ctx);
      await new Promise((done) => setTimeout(done, 400));
      const sheet = document.querySelector<HTMLDialogElement>("dialog[data-action-sheet]");
      const strip = document.querySelector<HTMLElement>("#cat-card-icons .action-strip")!;
      return {
        prevented: ctx.defaultPrevented,
        opened: sheet ? sheet.open : strip.classList.contains("action-strip--expanded"),
        overflow: document.documentElement.scrollWidth - innerWidth,
      };
    });
    check(
      strip.prevented && strip.opened,
      `card menu at 375: a right-click opens the folded actions (${JSON.stringify(strip)})`,
    );
    check(strip.overflow <= 0, `card at 375: the page is ${strip.overflow}px too wide`);
    await phone.close();
  }

  {
    // 6 — status: the edge is the tone's colour at the start edge, the words are there too.
    const p = await open("card");
    const read = () =>
      p.evaluate(() =>
        ["success", "warning", "danger", "info", "neutral"].map((tone) => {
          const card = document.querySelector<HTMLElement>(`#cat-card-status-${tone}`)!;
          const cs = getComputedStyle(card);
          const probe = document.createElement("span");
          const token = { neutral: "--color-text-subtle" }[tone] ?? `--color-${tone}`;
          probe.style.color = `var(${token})`;
          card.append(probe);
          const want = getComputedStyle(probe).color;
          probe.remove();
          return {
            tone,
            left: parseFloat(cs.borderLeftWidth),
            right: parseFloat(cs.borderRightWidth),
            colour: cs.borderLeftColor === want,
            rightColour: cs.borderRightColor === want,
            words: card.textContent?.replace(/\s+/g, " ").trim(),
            badge: Boolean(card.querySelector(".badge.card__status")),
          };
        })
      );
    const ltr = await read();
    for (const s of ltr) {
      check(
        s.left === 4 && s.right === 1 && s.colour,
        `card status ${s.tone}: a 4px edge in its tone at the start (${JSON.stringify(s)})`,
      );
    }
    check(
      ltr.find((s) => s.tone === "success")?.words?.includes("Live") &&
        ltr.find((s) => s.tone === "neutral")?.words?.includes("Paused") &&
        !ltr.find((s) => s.tone === "neutral")?.badge,
      `card status: the state is in words, as a badge or screen-reader text (${
        JSON.stringify(ltr.map((s) => s.words))
      })`,
    );
    await p.evaluate(() => document.documentElement.setAttribute("dir", "rtl"));
    const rtl = await read();
    check(
      rtl.every((s) => s.right === 4 && s.left === 1 && s.rightColour),
      `card status in RTL: the edge moves to the right (${JSON.stringify(rtl.map((s) => [s.left, s.right]))})`,
    );
    await p.close();
    const forced = await open("card", 1280, [{ name: "forced-colors", value: "active" }]);
    const edge = await forced.$eval(
      "#cat-card-status-danger",
      (el) => parseFloat(getComputedStyle(el).borderLeftWidth),
    );
    check(edge >= 6, `card status in forced colours: the edge stays a thick border (${edge}px)`);
    await forced.close();
  }

  {
    // Select: a card that is no link is its checkbox's label.
    const p = await open("card");
    // The footer sits above the stretched label (its controls keep their clicks): press the header's text.
    const head = await centre(p, "#cat-card-select .card__subtitle");
    await p.mouse.click(head.x, head.y);
    await sleep(50);
    const picked = await p.$eval("#cat-card-select", (card) => ({
      checked: card.querySelector<HTMLInputElement>("[data-card-select]")!.checked,
      selected: card.classList.contains("card--selected"),
    }));
    check(picked.checked && picked.selected, `card select: a click on the card ticks it (${JSON.stringify(picked)})`);
    await p.close();
  }

  {
    // 3 — edit in place: Edit swaps the card for its form (a View Transition morph), Save swaps it back.
    const p = await open("card");
    const settle = () =>
      p.evaluate(async () => {
        await new Promise((done) => setTimeout(done, 350));
        // deno-lint-ignore no-explicit-any
        await (document as any).activeViewTransition?.finished.catch(() => {});
      });
    const edit = await centre(p, "#cat-card-edit [data-card-edit]");
    const name = await p.$eval(
      "#cat-card-edit",
      (el) => (el as HTMLElement).style.getPropertyValue("view-transition-name"),
    );
    await p.mouse.click(edit.x, edit.y);
    await settle();
    const form = await p.evaluate(() => {
      const f = document.querySelector<HTMLFormElement>("#cat-card-edit")!;
      return {
        tag: f.tagName,
        morph: f.style.getPropertyValue("view-transition-name"),
        focus: document.activeElement?.id,
        swap: f.dataset.swap,
        inForm: Boolean(f.parentElement?.closest("form")),
      };
    });
    check(
      name === "morph-cat-card-edit" && form.tag === "FORM" && form.morph === name && form.swap === "outer" &&
        !form.inForm,
      `card edit: Edit swaps the card for its form, both named for the morph (${name}, ${JSON.stringify(form)})`,
    );
    check(form.focus === "cat-card-edit-name", `card edit: focus moves to the form's first field (${form.focus})`);
    await p.$eval("#cat-card-edit-name", (el) => ((el as HTMLInputElement).value = ""));
    await p.type("#cat-card-edit-name", "Acme Group");
    await p.keyboard.press("Enter");
    await settle();
    const saved = await p.evaluate(() => {
      const card = document.querySelector<HTMLElement>("#cat-card-edit")!;
      return {
        tag: card.tagName,
        title: card.querySelector(".card__title")?.textContent?.trim(),
        focus: document.activeElement?.matches("#cat-card-edit [data-card-edit]") ?? false,
      };
    });
    check(
      saved.tag === "DIV" && saved.title === "Acme Group" && saved.focus,
      `card edit: Save swaps the card back with the new name, focus on Edit (${JSON.stringify(saved)})`,
    );
    await p.keyboard.press("Enter"); // Edit again, from the keyboard
    await settle();
    await p.keyboard.press("Escape");
    await settle();
    const cancelled = await p.evaluate(() => ({
      tag: document.querySelector("#cat-card-edit")!.tagName,
      focus: document.activeElement?.matches("#cat-card-edit [data-card-edit]") ?? false,
    }));
    check(
      cancelled.tag === "DIV" && cancelled.focus,
      `card edit: Escape cancels back to the card (${JSON.stringify(cancelled)})`,
    );
    await p.close();
  }

  {
    // 5 — tilt on a clickable card: the hover lift is a translate, so the tilt's transform survives it.
    const p = await open("card");
    const box = await p.$eval("#cat-card-tilt", (el) => {
      el.scrollIntoView({ block: "center", behavior: "instant" });
      const r = el.getBoundingClientRect();
      return { x: r.left, y: r.top, w: r.width, h: r.height };
    });
    // Stay inside: a point on the right edge is outside the card and ends the hover.
    for (let i = 1; i <= 7; i++) await p.mouse.move(box.x + (box.w * i) / 8, box.y + box.h / 2, { steps: 1 });
    await sleep(60);
    const t = await p.$eval("#cat-card-tilt", (el) => {
      const cs = getComputedStyle(el);
      return {
        transform: cs.transform,
        translate: cs.translate,
        shine: el.classList.contains("is-tilting"),
        // The lift is for a fine pointer that hovers; CI's headless Linux Chrome reports neither.
        fine: matchMedia("(hover: hover) and (pointer: fine)").matches,
      };
    });
    check(
      t.transform.startsWith("matrix3d") && t.translate === (t.fine ? "0px -2px" : "none") && t.shine,
      `card tilt: the card tilts (transform) while lifted (translate) under the pointer (${JSON.stringify(t)})`,
    );
    await p.close();
  }

  {
    // 2 — selectable cards with a bulk bar: the DataTable's idiom.
    const p = await open("card-grid");
    const at = await centre(p, "#cat-cg-bulk-launch .card__subtitle");
    const before = await p.evaluate(() => {
      const grid = document.querySelector<HTMLElement>("#cat-cg-bulk")!;
      const bar = grid.querySelector<HTMLElement>("[data-card-grid-bar]")!;
      const all = bar.querySelector<HTMLElement>("[data-card-grid-all]")!;
      return {
        active: bar.classList.contains("is-active"),
        all: all.checkVisibility() ? all.textContent : null,
        actions: bar.querySelector<HTMLElement>(".card-grid__actions")!.checkVisibility(),
        top: document.querySelector("#cat-cg-bulk-launch")!.getBoundingClientRect().top,
        inForm: [...grid.querySelectorAll(".card")].some((c) => c.closest("form")),
        joined: [...grid.querySelectorAll<HTMLInputElement>("[data-card-select]")].every((b) =>
          b.form?.id === "cat-cg-bulk-bulk"
        ),
      };
    });
    check(
      !before.active && before.all === "Select all 6" && !before.actions,
      `card grid: at rest the bar offers Select all and nothing else (${JSON.stringify(before)})`,
    );
    check(
      !before.inForm && before.joined,
      "card grid: the cards are in no form; their boxes join the bulk form by `form`",
    );
    await p.mouse.click(at.x, at.y);
    await sleep(80);
    const one = await p.evaluate(() => {
      const bar = document.querySelector<HTMLElement>("#cat-cg-bulk [data-card-grid-bar]")!;
      return {
        active: bar.classList.contains("is-active"),
        count: bar.querySelector("[data-card-grid-count]")!.textContent,
        ink: getComputedStyle(bar).backgroundColor,
        top: document.querySelector("#cat-cg-bulk-launch")!.getBoundingClientRect().top,
        selected: document.querySelector("#cat-cg-bulk-launch")!.classList.contains("card--selected"),
      };
    });
    check(
      one.active && one.count === "1 selected" && one.selected && one.ink !== "rgba(0, 0, 0, 0)",
      `card grid: ticking a card turns the bar to ink with the count (${JSON.stringify(one)})`,
    );
    check(
      Math.abs(one.top - before.top) < 1,
      `card grid: nothing moves when the bar turns active (${before.top} → ${one.top})`,
    );
    await p.click("#cat-cg-bulk [data-card-grid-all]");
    await sleep(50);
    const all = await p.evaluate(() => {
      const bar = document.querySelector<HTMLElement>("#cat-cg-bulk [data-card-grid-bar]")!;
      return {
        count: bar.querySelector("[data-card-grid-count]")!.textContent,
        allHidden: bar.querySelector<HTMLElement>("[data-card-grid-all]")!.hidden,
        focus: document.activeElement?.matches("[data-card-grid-clear]") ?? false,
      };
    });
    check(
      all.count === "6 selected" && all.allHidden && all.focus,
      `card grid: Select all ticks all six (${JSON.stringify(all)})`,
    );
    const posted = await p.evaluate(() => {
      const form = document.querySelector<HTMLFormElement>("#cat-cg-bulk-bulk")!;
      let fields: [string, string][] = [];
      form.addEventListener("submit", (e) => {
        fields = [...new FormData(form, e.submitter).entries()].map(([k, v]) => [k, String(v)]);
        e.preventDefault();
      }, { once: true });
      form.querySelector<HTMLButtonElement>("button[value='tag']")!.click();
      return { fields, method: form.method, swap: form.dataset.swap, target: form.dataset.target };
    });
    const selected = posted.fields.filter(([k]) => k === "selected").map(([, v]) => v);
    check(
      selected.join(",") === "launch,price,web26,docs,jobs,up" &&
        posted.fields.some(([k, v]) => k === "op" && v === "tag") &&
        posted.method === "post" && posted.swap === "outer" && posted.target === "#cat-cg-bulk",
      `card grid: the bulk form posts selected + op and swaps the grid (${JSON.stringify(posted)})`,
    );
    await p.click("#cat-cg-bulk [data-card-grid-clear]");
    await sleep(50);
    const cleared = await p.evaluate(() => ({
      active: document.querySelector("#cat-cg-bulk [data-card-grid-bar]")!.classList.contains("is-active"),
      ticked: document.querySelectorAll("#cat-cg-bulk [data-card-select]:checked").length,
      focus: document.activeElement?.matches("[data-card-grid-all]") ?? false,
    }));
    check(
      !cleared.active && cleared.ticked === 0 && cleared.focus,
      `card grid: Clear unticks all, focus on Select all (${JSON.stringify(cleared)})`,
    );

    // A server-rendered selection shows the bar at once; a card with selectable: false has no box.
    const all2 = await p.evaluate(() => ({
      active: document.querySelector("#cat-cg-all [data-card-grid-bar]")!.classList.contains("is-active"),
      count: document.querySelector("#cat-cg-all [data-card-grid-count]")!.textContent,
      system: Boolean(document.querySelector("#cat-cg-all-system [data-card-select]")),
    }));
    check(
      all2.active && all2.count === "1 group selected" && !all2.system,
      `card grid: rendered selection and opt-out (${JSON.stringify(all2)})`,
    );
    // Right-click a grid card: its own menu.
    const spot = await centre(p, "#cat-cg-all-docs .card__subtitle");
    await p.mouse.click(spot.x, spot.y, { button: "right" });
    await sleep(250);
    const gridMenu = await p.evaluate(() => {
      const panel = document.querySelector<HTMLElement>("#cat-cg-all-docs-menu-panel")!;
      return { open: !panel.hidden, inside: panel.contains(document.activeElement) };
    });
    check(
      gridMenu.open && gridMenu.inside,
      `card grid: a right-click on a card opens that card's menu (${JSON.stringify(gridMenu)})`,
    );
    await p.keyboard.press("Escape");

    // 4 — reorder from the keyboard, across and down the grid.
    const order = () =>
      p.$$eval("#cat-cg-sort [data-sortable-value]", (els) => els.map((el) => (el as HTMLInputElement).value));
    const start = await order();
    await p.focus("#cat-cg-sort-handle-clicks");
    await p.keyboard.press("Space");
    await p.keyboard.press("ArrowRight");
    await p.keyboard.press("Space");
    await sleep(400);
    const across = await order();
    const cols = await p.$eval(
      "#cat-cg-sort .card-grid__items",
      (el) => getComputedStyle(el).gridTemplateColumns.split(" ").length,
    );
    await p.focus("#cat-cg-sort-handle-clicks");
    await p.keyboard.press("Space");
    await p.keyboard.press("ArrowDown");
    await p.keyboard.press("Space");
    await sleep(400);
    const down = await order();
    const focus = await p.evaluate(() => document.activeElement?.id);
    check(
      start[0] === "clicks" && across[1] === "clicks" && across[0] === "countries" &&
        down.indexOf("clicks") === 1 + cols &&
        focus === "cat-cg-sort-handle-clicks",
      `card grid sortable: Space + arrows move a card across and down a row (${cols} columns; ${start} → ${across} → ${down}; focus ${focus})`,
    );
    await p.close();

    // 375: one column, nothing sideways.
    const phone = await open("card-grid", 375);
    const narrow = await phone.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - innerWidth,
      cols: getComputedStyle(document.querySelector("#cat-cg-bulk .card-grid__items")!).gridTemplateColumns.split(" ")
        .length,
    }));
    check(
      narrow.overflow <= 0 && narrow.cols === 1,
      `card grid at 375: one column, no overflow (${JSON.stringify(narrow)})`,
    );
    await phone.close();
  }
}

/**
 * 0.38 (asked by the Brevily theme): a narrow card's header actions wrap
 * under the title instead of squeezing it, and Form({ saveBar }) shows its
 * bar while unsaved without moving anything, hides it again on Discard.
 */
/** `select:refresh` after a script refills the native options rebuilds the list; `disabled` follows. */
async function selectRefill(group: string): Promise<void> {
  if (group !== "forms") return;
  const p = await browser.newPage();
  await p.setViewport({ width: 1280, height: 900 });
  p.on("pageerror", (e) => fail(`${fileOf("select")} (refill): pageerror: ${e}`));
  await p.goto(`file://${root}/${fileOf("select")}`, { waitUntil: "networkidle0", timeout: 30000 });
  const sel = await p.$eval("[data-select]:has(.select__native:not([disabled]))", (el) => {
    el.setAttribute("data-probe-refill", "");
    return "[data-probe-refill]";
  });
  await p.$eval(`${sel} .select__native`, (n) => {
    const native = n as HTMLSelectElement;
    native.replaceChildren(
      new Option("Random", "random"),
      new Option("Words", "words"),
      Object.assign(new Option("Custom (Pro)", "custom"), { disabled: true }),
    );
    native.value = "words";
    native.dispatchEvent(new Event("select:refresh", { bubbles: true }));
  });
  const after = await p.$eval(sel, (el) => ({
    labels: [...el.querySelectorAll(".combobox__option:not(.combobox__option--create)")].map((o) =>
      (o.querySelector(".combobox__option-label")?.textContent ?? "").trim()
    ),
    disabled: [...el.querySelectorAll(".combobox__option[aria-disabled='true']")].map((o) =>
      o.getAttribute("data-value")
    ),
    text: el.querySelector("[data-select-text]")?.textContent?.trim(),
    selected: el.querySelector(".combobox__option[aria-selected='true']")?.getAttribute("data-value"),
  }));
  if (after.labels.join("|") !== "Random|Words|Custom (Pro)") {
    fail(`select: refill did not rebuild the list (${after.labels})`);
  }
  if (after.disabled.join() !== "custom") fail(`select: refill lost a disabled option (${after.disabled})`);
  if (after.text !== "Words" || after.selected !== "words") {
    fail(`select: refill did not show the value (${JSON.stringify(after)})`);
  }
  // A pick from the rebuilt list reaches the native control.
  await p.$eval(sel, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  await p.click(`${sel} [role=combobox]`);
  await new Promise((r) => setTimeout(r, 300));
  await p.click(`${sel} .combobox__option[data-value="random"]`);
  await new Promise((r) => setTimeout(r, 300));
  const picked = await p.$eval(`${sel} .select__native`, (n) => (n as HTMLSelectElement).value);
  if (picked !== "random") fail(`select: a pick from the rebuilt list set the native value to "${picked}"`);
  // disabled follows the native control.
  const dis = await p.$eval(sel, (el) => {
    const native = el.querySelector<HTMLSelectElement>(".select__native")!;
    native.disabled = true;
    native.dispatchEvent(new Event("select:refresh", { bubbles: true }));
    const off = (el.querySelector("[role=combobox]") as HTMLButtonElement).disabled;
    native.disabled = false;
    native.dispatchEvent(new Event("select:refresh", { bubbles: true }));
    return { off, on: !(el.querySelector("[role=combobox]") as HTMLButtonElement).disabled };
  });
  if (!dis.off || !dis.on) fail(`select: the button did not follow the native disabled (${JSON.stringify(dis)})`);
  await p.close();
}

/** A Select at an input group's end opens its list from that end; one at the start, from the start. */
async function inputGroupLists(group: string): Promise<void> {
  if (group !== "forms") return;
  const p = await browser.newPage();
  await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
  await p.setViewport({ width: 1280, height: 900 });
  p.on("pageerror", (e) => fail(`${fileOf("input")} (input-group lists): pageerror: ${e}`));
  await p.goto(`file://${root}/${fileOf("input")}`, { waitUntil: "networkidle0", timeout: 30000 });
  const groups = await p.$$eval(".input-group:has(.select)", (gs) =>
    gs.map((g, i) => {
      g.setAttribute("data-probe", String(i));
      const sel = g.querySelector(".select")!;
      const gr = g.getBoundingClientRect();
      const sr = sel.getBoundingClientRect();
      return { i, atEnd: Math.abs(sr.right - gr.right) < 4, atStart: Math.abs(sr.left - gr.left) < 4 };
    }));
  let ends = 0, starts = 0;
  for (const g of groups) {
    if (!g.atEnd && !g.atStart) continue;
    const sel = `.input-group[data-probe="${g.i}"]`;
    await p.$eval(sel, (e) => e.scrollIntoView({ block: "center", behavior: "instant" }));
    await p.click(`${sel} [role=combobox]`);
    await new Promise((r) => setTimeout(r, 350));
    const m = await p.$eval(sel, (e) => {
      const list = e.querySelector<HTMLElement>(".combobox__list")!;
      const lr = list.getBoundingClientRect();
      const gr = e.getBoundingClientRect();
      return { open: !list.hidden, listLeft: lr.left, listRight: lr.right, groupLeft: gr.left, groupRight: gr.right };
    });
    await p.keyboard.press("Escape");
    await new Promise((r) => setTimeout(r, 250));
    if (!m.open) continue;
    if (g.atEnd) {
      ends++;
      if (m.listRight > m.groupRight + 1.5) {
        fail(`input: an end select's list hangs past the group (${JSON.stringify(m)})`);
      }
    } else {
      starts++;
      if (m.listLeft < m.groupLeft - 1.5) {
        fail(`input: a start select's list hangs before the group (${JSON.stringify(m)})`);
      }
    }
  }
  if (!ends || !starts) fail(`input: expected input groups with a select at each end (ends ${ends}, starts ${starts})`);
  await p.close();
}

/**
 * Round 4: the notification Inbox (components/inbox). Open and close the
 * floating panel (Escape, outside), filter by tab, mark one row read (the
 * count everywhere, the fold, focus), mark all, a push arriving (row,
 * count, bell name, ring), the markup without the script, and 375.
 */
async function inboxRound4(group: string): Promise<void> {
  if (group !== "feedback") return;
  const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));
  const open = async (width = 1280, js = true) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width, height: 900 });
    await p.setJavaScriptEnabled(js);
    p.on("pageerror", (e) => fail(`${fileOf("inbox")} (round 4): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf("inbox")}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };
  const toView = (p: Page, sel: string) =>
    p.evaluate((s) => document.querySelector(s)!.scrollIntoView({ block: "start", behavior: "instant" }), sel);
  /** Counts and names of one inbox, as the page shows them. */
  const state = (p: Page, id: string) =>
    p.evaluate((id) => {
      const root = document.getElementById(id)!;
      const rows = [...root.querySelectorAll<HTMLElement>("[data-inbox-item]")];
      const drawn = rows.filter((r) => r.getClientRects().length > 0);
      const panel = root.querySelector<HTMLElement>(".inbox__panel");
      return {
        view: root.dataset.view,
        unread: root.dataset.unread,
        bellName: root.querySelector("[data-bell-name]")?.textContent?.trim() ?? null,
        bellCount: root.querySelector<HTMLElement>(".bell__badge")?.hidden === false
          ? root.querySelector(".bell__badge [data-rolling-number]")?.getAttribute("data-value")
          : "hidden",
        tabCount: root.querySelector("[data-inbox-count] [data-rolling-number]")?.getAttribute("data-value") ?? null,
        tabCountShown: (root.querySelector<HTMLElement>(".tabs__count")?.getClientRects().length ?? 0) > 0,
        drawn: drawn.map((r) => r.dataset.inboxItem),
        unreadDrawn: drawn.filter((r) => r.classList.contains("is-unread")).map((r) => r.dataset.inboxItem),
        panelOpen: panel ? !panel.hidden : null,
        expanded: root.querySelector(".inbox__trigger")?.getAttribute("aria-expanded") ?? null,
        focus: document.activeElement?.id || document.activeElement?.className || null,
        emptyShown: [...root.querySelectorAll<HTMLElement>("[data-inbox-none]")]
          .filter((e) => !e.hidden).map((e) => e.dataset.inboxNone),
      };
    }, id);

  // ---- the floating panel: open, Escape, outside click
  {
    const p = await open();
    const id = "cat-inbox-float";
    await toView(p, `#${id}`);
    await p.click(`#${id} .inbox__trigger`);
    await sleep(300);
    const opened = await state(p, id);
    if (!opened.panelOpen || opened.expanded !== "true") {
      fail(`inbox: the bell did not open the panel (${JSON.stringify(opened)})`);
    }
    if (opened.view !== "unread" || opened.drawn.join() !== "n1,n2,n3") {
      fail(`inbox: the Unread tab does not show exactly the unread rows (${JSON.stringify(opened)})`);
    }
    if (opened.bellName !== "Notifications, 3 unread" || opened.bellCount !== "3" || opened.tabCount !== "3") {
      fail(`inbox: the counts are not in step on load (${JSON.stringify(opened)})`);
    }
    await p.focus(`#${id}-item-n1-link`);
    await p.keyboard.press("Escape");
    await sleep(400);
    const escaped = await state(p, id);
    if (escaped.panelOpen || escaped.expanded !== "false" || !String(escaped.focus).includes("inbox__trigger")) {
      fail(`inbox: Escape did not close the panel with focus back on the bell (${JSON.stringify(escaped)})`);
    }
    await p.click(`#${id} .inbox__trigger`);
    await sleep(300);
    await p.mouse.click(400, 880);
    await sleep(400);
    const outside = await state(p, id);
    if (outside.panelOpen) fail(`inbox: a click outside did not close the panel (${JSON.stringify(outside)})`);

    // ---- tabs filter in place
    await p.click(`#${id} .inbox__trigger`);
    await sleep(300);
    const href = await p.evaluate(() => location.href);
    await p.click(`#${id} [data-inbox-tab="all"]`);
    await sleep(150);
    const all = await state(p, id);
    const current = await p.$eval(`#${id} [data-inbox-tab="all"]`, (a) => a.getAttribute("aria-current"));
    if (
      all.view !== "all" || all.drawn.length !== 5 || current !== "page" ||
      (await p.evaluate(() => location.href)) !== href
    ) {
      fail(`inbox: the All tab did not filter in place (${JSON.stringify({ ...all, current })})`);
    }
    await p.click(`#${id} [data-inbox-tab="unread"]`);
    await sleep(150);
    const back = await state(p, id);
    if (back.view !== "unread" || back.drawn.join() !== "n1,n2,n3") {
      fail(`inbox: the Unread tab did not filter back (${JSON.stringify(back)})`);
    }

    // ---- mark one read: the row folds, focus moves on, every count follows
    const events: unknown[] = [];
    await p.exposeFunction("inboxReadSeen", (d: unknown) => events.push(d));
    await p.evaluate(() =>
      document.addEventListener("inbox:read", (e) =>
        (globalThis as unknown as { inboxReadSeen: (d: unknown) => void })
          .inboxReadSeen((e as CustomEvent).detail))
    );
    await p.focus(`#${id}-item-n1 .inbox__read-button`);
    await p.keyboard.press("Enter");
    await sleep(40);
    const folding = await p.$eval(`#${id}-item-n1`, (r) => r.classList.contains("is-folding"));
    const marked = await state(p, id);
    if (!folding) fail("inbox: a row marked read in the Unread tab did not fold away");
    if (
      marked.unread !== "2" || marked.bellName !== "Notifications, 2 unread" || marked.tabCount !== "2" ||
      marked.focus !== `${id}-item-n2-link`
    ) fail(`inbox: marking a row read did not move the counts and focus (${JSON.stringify(marked)})`);
    await sleep(700);
    const settled = await state(p, id);
    const replaced = await p.$eval(
      `#${id}-item-n1`,
      (r) => !r.classList.contains("is-unread") && !r.querySelector("form"),
    );
    if (settled.drawn.join() !== "n2,n3" || !replaced) {
      fail(
        `inbox: the read row did not leave the Unread tab, or the server's read row did not replace it (${
          JSON.stringify({ ...settled, replaced })
        })`,
      );
    }
    if (JSON.stringify(events[0]) !== JSON.stringify({ ids: ["n1"], all: false })) {
      fail(`inbox: inbox:read did not carry the row (${JSON.stringify(events)})`);
    }
    await p.close();
  }

  // ---- mark all (inline, the All tab): rows read, counts gone, the button stays focused
  {
    const p = await open();
    const id = "cat-inbox-inline";
    await toView(p, `#${id}`);
    await p.focus(`#${id} .inbox__all-button`);
    await p.keyboard.press("Enter");
    await sleep(60);
    const at = await state(p, id);
    await sleep(700);
    const after = await state(p, id);
    const button = await p.$eval(`#${id} .inbox__all-button`, (b) => ({
      disabled: b.getAttribute("aria-disabled"),
      focused: document.activeElement === b,
    }));
    if (at.unread !== "0" || at.unreadDrawn.length !== 0) {
      fail(`inbox: Mark all read did not turn every row read (${JSON.stringify(at)})`);
    }
    if (after.drawn.length !== 5 || after.unreadDrawn.length || after.tabCountShown) {
      fail(`inbox: after Mark all read the rows or the tab count are wrong (${JSON.stringify(after)})`);
    }
    if (button.disabled !== "true" || !button.focused) {
      fail(`inbox: Mark all read lost focus or stayed on (${JSON.stringify(button)})`);
    }
    await p.click(`#${id} [data-inbox-tab="unread"]`);
    await sleep(150);
    const empty = await state(p, id);
    if (empty.emptyShown.join() !== "unread") {
      fail(`inbox: the Unread tab with nothing in it shows no empty state (${JSON.stringify(empty)})`);
    }
    await p.close();
  }

  // ---- a push: lands with the panel closed, rings the bell, rolls every count; event mode marks read
  {
    const p = await open();
    const id = "cat-inbox-live";
    await toView(p, `#${id}`);
    const before = await state(p, id);
    await p.click(`#${id}-push`);
    // The stand-in runtime answers the item route after 250 ms; the ring follows the row.
    await sleep(450);
    const ringing = await p.$eval(`#${id} [data-bell]`, (b) => b.classList.contains("is-ringing"));
    await sleep(200);
    const after = await state(p, id);
    if (before.unread !== "2") fail(`inbox: the live case does not start at 2 unread (${JSON.stringify(before)})`);
    if (
      after.unread !== "3" || after.bellName !== "Notifications, 3 unread" || after.bellCount !== "3" ||
      after.tabCount !== "3"
    ) fail(`inbox: a push did not raise every count (${JSON.stringify(after)})`);
    if (!ringing) fail("inbox: a push did not ring the bell");
    await p.click(`#${id} .inbox__trigger`);
    await sleep(300);
    const opened = await state(p, id);
    if (opened.drawn[0] !== "p1") fail(`inbox: the pushed row is not at the top (${JSON.stringify(opened)})`);
    // A second push while the panel is open: the row opens its place and glows.
    await p.evaluate(
      (id) => document.dispatchEvent(new CustomEvent("rapid:push", { detail: { channel: id, data: { id: "p2" } } })),
      id,
    );
    await sleep(320);
    const arriving = await p.$eval(`#${id}-item-p2`, (r) => ({
      newClass: r.classList.contains("is-new"),
      top: r.parentElement!.firstElementChild === r,
    }));
    if (!arriving.newClass || !arriving.top) {
      fail(`inbox: a row pushed into the open panel did not arrive at the top (${JSON.stringify(arriving)})`);
    }
    // No routes: the button fires inbox:read and the row turns read.
    let fired = false;
    await p.exposeFunction("inboxLiveRead", () => (fired = true));
    await p.evaluate(() =>
      document.addEventListener(
        "inbox:read",
        () => (globalThis as unknown as { inboxLiveRead: () => void }).inboxLiveRead(),
      )
    );
    await p.click(`#${id}-item-p2 .inbox__read-button`);
    await sleep(400);
    const read = await state(p, id);
    if (!fired || read.unread !== "3" || read.drawn.includes("p2")) {
      fail(
        `inbox: an inbox without routes did not mark the row read through inbox:read (${
          JSON.stringify({ fired, ...read })
        })`,
      );
    }
    await p.close();
  }

  // ---- without the script: links, forms, the panel in the flow, CSS filtering
  {
    const p = await open(1280, false);
    const r = await p.evaluate(() => {
      const shown = (el: Element | null) => !!el && el.getClientRects().length > 0;
      const float = document.getElementById("cat-inbox-float")!;
      const inline = document.getElementById("cat-inbox-inline")!;
      const live = document.getElementById("cat-inbox-live")!;
      const caught = document.getElementById("cat-inbox-caught-up")!;
      const form = inline.querySelector<HTMLFormElement>("#cat-inbox-inline-item-n1 form.inbox__read");
      return {
        fallback: shown(float.querySelector("a.inbox__fallback[href]")),
        trigger: shown(float.querySelector(".inbox__trigger")),
        formPost: form?.method === "post" && form.getAttribute("action")!.includes("read=n1") &&
          form.querySelector<HTMLInputElement>("input[name=id]")?.value === "n1",
        formShown: shown(form?.querySelector("button") ?? null),
        nested: document.querySelectorAll("form form").length,
        allForm: shown(inline.querySelector("form.inbox__all button[type=submit]")),
        tabs: [...inline.querySelectorAll<HTMLAnchorElement>("a[data-inbox-tab]")].map((a) => a.getAttribute("href")),
        livePanel: shown(live.querySelector(".inbox__panel")),
        liveScriptButtons: shown(live.querySelector("[data-inbox-script]")),
        caughtRows: [...caught.querySelectorAll("[data-inbox-item]")].filter(shown).length,
        caughtEmpty: shown(caught.querySelector('[data-inbox-none="unread"]')),
        overflow: document.documentElement.scrollWidth - innerWidth,
      };
    });
    if (!r.fallback || r.trigger) fail(`inbox: without the script the bell is not a link (${JSON.stringify(r)})`);
    if (!r.formPost || !r.formShown || !r.allForm || r.nested) {
      fail(`inbox: without the script the forms are missing or nested (${JSON.stringify(r)})`);
    }
    if (r.tabs.join() !== "?inbox=unread,?inbox=all") fail(`inbox: the tabs are not links (${JSON.stringify(r)})`);
    if (!r.livePanel || r.liveScriptButtons) {
      fail(`inbox: without href or the script the panel is not in the flow (${JSON.stringify(r)})`);
    }
    if (r.caughtRows !== 0 || !r.caughtEmpty) {
      fail(`inbox: CSS does not filter the Unread tab without the script (${JSON.stringify(r)})`);
    }
    await toView(p, "#cat-inbox-inline");
    await p.click('#cat-inbox-inline [data-inbox-tab="all"]');
    await sleep(500);
    const search = await p.evaluate(() => location.search);
    if (search !== "?inbox=all") fail(`inbox: without the script the All tab is not a working link (${search})`);
    await p.close();
  }

  // ---- 375: no sideways overflow, the open panel inside the viewport
  {
    const p = await open(375);
    await toView(p, "#cat-inbox-float");
    await p.click("#cat-inbox-float .inbox__trigger");
    await sleep(350);
    const r = await p.evaluate(() => {
      const panel = document.querySelector("#cat-inbox-float .inbox__panel")!.getBoundingClientRect();
      return { overflow: document.documentElement.scrollWidth - innerWidth, left: panel.left, right: panel.right };
    });
    if (r.overflow > 0 || r.left < 0 || r.right > 375) {
      fail(`inbox: at 375 the page or the panel overflows (${JSON.stringify(r)})`);
    }
    await p.close();
  }
}

async function asks038(group: string): Promise<void> {
  const open = async (name: string, width = 1280) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width, height: 900 });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (0.38): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };

  if (group === "cards") {
    const p = await open("card", 390);
    const r = await p.evaluate(() => {
      const card = document.querySelector<HTMLElement>("#cat-card-wrap")!;
      const heading = card.querySelector<HTMLElement>(".card__heading")!.getBoundingClientRect();
      const actions = card.querySelector<HTMLElement>(".card__actions")!.getBoundingClientRect();
      const title = card.querySelector<HTMLElement>(".card__title")!;
      return {
        below: actions.top >= heading.bottom - 1,
        headingWidth: heading.width,
        titleFits: title.scrollWidth <= title.clientWidth + 1,
        headerFits: card.querySelector<HTMLElement>(".card__header")!.scrollWidth <= card.clientWidth + 1,
      };
    });
    if (!r.below) fail(`card: a narrow card's header actions did not wrap under the title (${JSON.stringify(r)})`);
    if (r.headingWidth < 180 || !r.titleFits || !r.headerFits) {
      fail(`card: a narrow card's title is squeezed or overflows (${JSON.stringify(r)})`);
    }
    await p.close();
  }

  if (group === "forms") {
    const p = await open("form");
    const read = () =>
      p.evaluate(() => {
        const form = document.querySelector<HTMLFormElement>("#cat-form-savebar")!;
        const bar = form.querySelector<HTMLElement>(".form-savebar")!;
        const rect = bar.getBoundingClientRect();
        return {
          visibility: getComputedStyle(bar).visibility,
          dirty: form.hasAttribute("data-dirty"),
          formHeight: form.getBoundingClientRect().height,
          inView: rect.top >= 0 && rect.bottom <= innerHeight,
          value: document.querySelector<HTMLInputElement>("#cat-form-savebar-name")!.value,
        };
      });
    await p.evaluate(() =>
      document.querySelector("#cat-form-savebar")!.scrollIntoView({ block: "center", behavior: "instant" })
    );
    const before = await read();
    await p.click("#cat-form-savebar-name");
    await p.keyboard.type(" Corp");
    await new Promise((done) => setTimeout(done, 400));
    const dirty = await read();
    const live = await p.$eval("#cat-form-savebar [data-form-savebar-live]", (el) => el.textContent);
    await p.click("#cat-form-savebar .form-savebar button[type=reset]");
    await new Promise((done) => setTimeout(done, 400));
    const after = await read();
    if (before.visibility !== "hidden" || before.dirty) {
      fail(`form: the save bar shows before any edit (${JSON.stringify(before)})`);
    }
    if (dirty.visibility !== "visible" || !dirty.dirty || !dirty.inView) {
      fail(`form: the save bar did not show, in view, after an edit (${JSON.stringify(dirty)})`);
    }
    if (Math.abs(dirty.formHeight - before.formHeight) > 0.5) {
      fail(`form: showing the save bar changed the form's height ${before.formHeight} → ${dirty.formHeight}`);
    }
    if (live !== "Unsaved changes") fail(`form: the save bar was not announced (live region "${live}")`);
    if (after.visibility !== "hidden" || after.dirty || after.value !== "Acme") {
      fail(`form: Discard did not reset the form and hide the bar (${JSON.stringify(after)})`);
    }
    await p.close();
  }

  // The second five asks: collapsible corners, pricing spotlight, markup toasts, Resend, UptimeBar.
  if (group === "cards") {
    const p = await open("collapsible");
    const r = await p.evaluate(() => {
      const radius = (el: Element) => getComputedStyle(el).borderTopLeftRadius;
      const row = document.querySelector<HTMLElement>("details.collapsible:not(.accordion *)")!;
      const acc = [...document.querySelectorAll<HTMLElement>(".accordion")].find((a) => a.children.length > 2)!;
      const rows = [...acc.querySelectorAll<HTMLElement>(":scope > .collapsible")];
      return {
        outer: parseFloat(radius(row)),
        inner: parseFloat(radius(row.querySelector(".collapsible__trigger")!)),
        first: parseFloat(radius(rows[0].querySelector(".collapsible__trigger")!)),
        middle: parseFloat(radius(rows[1].querySelector(".collapsible__trigger")!)),
      };
    });
    if (!(r.inner > 0 && r.inner < r.outer) || r.middle !== 0 || !(r.first > 0)) {
      fail(`collapsible: the trigger's corners do not sit inside the row's (${JSON.stringify(r)})`);
    }
    await p.close();
  }

  if (group === "marketing") {
    const p = await open("pricing");
    const r = await p.evaluate(() =>
      [...document.querySelectorAll("[data-pricing]")].every((t) =>
        [...t.querySelectorAll(".pricing__plan")].every((plan) => plan.hasAttribute("data-spotlight-item")) &&
        !t.querySelector(".pricing__toggle [data-spotlight-item], .pricing__toggle[data-spotlight-item]")
      )
    );
    if (!r) fail("pricing: not every plan, or not only plans, is a spotlight item");
    await p.close();
  }

  if (group === "feedback") {
    const p = await open("toast");
    const texts = () =>
      p.evaluate(() =>
        [...document.querySelectorAll("#toast-region > .toast")].map((t) =>
          t.querySelector("[data-toast-text]")!.textContent!.trim() + "|" +
          (t.querySelector(".toast__meta")?.textContent?.trim() ?? "")
        )
      );
    await p.evaluate(() => document.querySelector<HTMLElement>("#cat-toast-text")!.click());
    await p.evaluate(() =>
      document.querySelector("#cat-toast-on-copy")!.dispatchEvent(
        new CustomEvent("copy:done", { bubbles: true, detail: { text: "x" } }),
      )
    );
    await p.evaluate(() =>
      document.dispatchEvent(new CustomEvent("copy:done", { bubbles: true, detail: { text: "outside" } }))
    );
    await p.evaluate(() => document.querySelector<HTMLElement>("#cat-toast-on-app")!.click());
    const got = await texts();
    const want = [
      "Invite sent again|ada@example.com",
      "Short link copied|",
      "Saved offline: sent when you are back online|",
    ];
    if (JSON.stringify(got) !== JSON.stringify(want)) {
      fail(`toast: markup-only toasts (data-toast-body, data-toast-on + from) showed ${JSON.stringify(got)}`);
    }
    await p.close();
  }

  if (group === "actions") {
    const p = await open("resend");
    await new Promise((r) => setTimeout(r, 1200));
    const r = await p.evaluate(() => {
      const wait = document.getElementById("cat-resend-wait")!;
      const ready = document.getElementById("cat-resend-ready")!;
      return {
        wait: wait.textContent!.trim(),
        disabled: wait.getAttribute("aria-disabled"),
        ready: ready.textContent!.trim(),
        readyDisabled: ready.getAttribute("aria-disabled"),
      };
    });
    if (!/^Send again in [34]s$/.test(r.wait) || r.disabled !== "true") {
      fail(`resend: a rendered Resend is not counting down (${JSON.stringify(r)})`);
    }
    if (r.ready !== "Send a new code" || r.readyDisabled === "true") {
      fail(`resend: waiting: false should be ready at once (${JSON.stringify(r)})`);
    }
    const blocked = await p.evaluate(() => {
      let reached = false;
      const wait = document.getElementById("cat-resend-wait")!;
      document.addEventListener("click", () => (reached = true), { once: true });
      wait.click();
      return reached;
    });
    if (blocked) fail("resend: a press while waiting reached the page");
    await p.evaluate(() => document.getElementById("cat-resend-ready")!.click());
    await new Promise((r) => setTimeout(r, 300));
    const after = await p.evaluate(() => document.getElementById("cat-resend-ready")!.textContent!.trim());
    if (!/^Send again in \d+s$/.test(after)) fail(`resend: a press did not start the wait ("${after}")`);
    await p.close();
  }

  if (group === "data") {
    const p = await open("uptime-bar");
    const r = await p.evaluate(() => {
      const root = document.getElementById("cat-uptime")!;
      root.scrollIntoView({ behavior: "instant", block: "center" });
      const days = [...root.querySelectorAll<HTMLElement>(".uptime__day")];
      const detail = document.getElementById("cat-uptime-detail")!;
      const stops = days.filter((d) => d.tabIndex === 0).length;
      days[days.length - 1].focus();
      days[days.length - 1].dispatchEvent(new KeyboardEvent("keydown", { key: "Home", bubbles: true }));
      const home = document.activeElement === days[0];
      const homeText = detail.textContent;
      const warn = days.find((d) => d.classList.contains("uptime__day--warning"))!;
      warn.focus();
      const dimmed = getComputedStyle(days[days.length - 1]).opacity;
      const warnText = detail.textContent;
      (document.activeElement as HTMLElement).blur();
      return { count: days.length, stops, home, homeText, warnText, dimmed, idle: detail.textContent };
    });
    if (r.count !== 90 || r.stops !== 1 || !r.home || r.homeText !== "89 days ago · No data") {
      fail(`uptime-bar: bars, one Tab stop and Home (${JSON.stringify(r)})`);
    }
    if (r.warnText !== "Slower answers · 22 min" || r.idle !== "Hover a day for its incidents") {
      fail(`uptime-bar: the detail line did not follow focus and come back (${JSON.stringify(r)})`);
    }
    await p.setViewport({ width: 375, height: 800 });
    const phone = await p.evaluate(() =>
      [...document.querySelectorAll("#cat-uptime .uptime__day")].filter((d) => getComputedStyle(d).display !== "none")
        .length
    );
    if (phone !== 45) fail(`uptime-bar: a phone shows ${phone} bars, not the newest 45`);
    await p.close();
  }
}

async function brevilyAsks(group: string): Promise<void> {
  const open = async (name: string, width = 1280) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width, height: 900 });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (brevily): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };

  if (group === "forms") {
    const p = await open("combobox");
    const r = await p.evaluate(async () => {
      const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));
      const input = document.querySelector<HTMLInputElement>("#cat-cb-create")!;
      const root = input.closest<HTMLElement>("[data-combobox]")!;
      const panel = document.querySelector<HTMLElement>("#cat-cb-create-create")!;
      const fieldsetOff = panel.querySelector("fieldset")!.disabled;
      input.scrollIntoView({ block: "center", behavior: "instant" });
      input.focus();
      input.value = "Retro board";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      await sleep(250);
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
      await sleep(300);
      const opened = !panel.hidden;
      const name = document.querySelector<HTMLInputElement>("#cat-cb-create-new-name")!;
      const prefilled = name.value;
      const focused = document.activeElement === name;
      const native = document.querySelector<HTMLSelectElement>("#cat-cb-create-new-kind-native")!;
      native.value = "campaign";
      native.dispatchEvent(new Event("select:refresh", { bubbles: true }));
      panel.querySelector<HTMLElement>("[data-combobox-create-save]")!.click();
      await sleep(700);
      const tokens = [...root.querySelectorAll(".combobox__token")].map((t) => ({
        lead: t.querySelector(".combobox__token-lead")?.textContent?.trim(),
        values: [...t.querySelectorAll<HTMLInputElement>("input[type=hidden]")].map((h) => `${h.name}=${h.value}`),
      }));
      const reset = name.value === "" && native.value === native.querySelector<HTMLOptionElement>("option[selected]")
            ?.value;
      // Remove the new token: its option is offered again.
      root.querySelector<HTMLElement>('[data-combobox-remove="campaign:retro-board"]')?.click();
      await sleep(100);
      input.focus();
      input.value = "Retro";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      await sleep(250);
      const offered = [...root.querySelectorAll<HTMLElement>("[role=option]:not([hidden])")].some((o) =>
        o.textContent?.includes("Retro board") && !o.textContent.includes("Create")
      );
      // Escape closes the panel and returns to the field.
      root.querySelector<HTMLElement>("[data-combobox-create-open]")!.click();
      await sleep(250);
      (document.activeElement as HTMLElement).dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
      );
      await sleep(400);
      return {
        opened,
        prefilled,
        focused,
        fieldsetOff,
        tokens,
        reset,
        offered,
        escaped: panel.hidden,
        back: document.activeElement === input,
      };
    });
    check(
      r.opened && r.prefilled === "Retro board" && r.focused,
      `combobox: Enter on Create opens the create form, prefilled and focused (${JSON.stringify(r)})`,
    );
    check(r.fieldsetOff, "combobox: the create fields stay disabled at rest (a no-JS form never posts them)");
    const made = r.tokens.find((t) => t.values.includes("tags=campaign:retro-board"));
    check(
      made?.lead === "Campaign",
      `combobox: the callback's value and lead chip land on the token (${JSON.stringify(r.tokens)})`,
    );
    check(r.reset, "combobox: the create fields go back to their rendered values after a save");
    check(r.offered, "combobox: a created option stays in the list once its token is removed");
    check(r.escaped && r.back, "combobox: Escape closes the create form and focus returns to the field");
    await p.close();
  }

  if (group === "forms") {
    // A box rendered checked does not pop as the page loads; one a person
    // checks does, once.
    const p = await open("choice");
    const r = await p.evaluate(async () => {
      const pops = () => document.getAnimations().filter((a) => (a as CSSAnimation).animationName === "ui-pop").length;
      const atLoad = pops();
      const box = document.querySelector<HTMLInputElement>("#cat-ch-n1")!;
      box.click(); // off
      box.click(); // on again: a person's check
      await new Promise((done) => setTimeout(done, 20));
      return { atLoad, picked: pops(), popping: box.classList.contains("is-popping") };
    });
    check(
      r.atLoad === 0 && r.picked === 1 && r.popping,
      `choice: the pop answers a person's check, never a box rendered checked (${JSON.stringify(r)})`,
    );
    await p.close();
  }

  if (group === "actions") {
    // A context menu opened at the viewport's right edge is pushed left and
    // grows from the click, not from its own top left corner.
    const cm = await open("context-menu");
    const origin = await cm.evaluate(async () => {
      const card = document.querySelector<HTMLElement>("#cat-ctx-card")!;
      card.scrollIntoView({ block: "center", behavior: "instant" });
      const r = card.getBoundingClientRect();
      const x = innerWidth - 6;
      card.dispatchEvent(
        new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: x, clientY: r.top + 10 }),
      );
      await new Promise((done) => setTimeout(done, 50));
      const panel = document.querySelector<HTMLElement>("#cat-ctx-menu")!;
      const [ox] = panel.style.getPropertyValue("--context-menu-origin").split(" ").map(parseFloat);
      return { ox, width: panel.offsetWidth, left: panel.offsetLeft, x };
    });
    check(
      // The panel keeps a margin from the edge, so a click closer to it than
      // that lies just outside: the origin is then the panel's nearest edge.
      origin.ox > origin.width / 2 &&
        Math.abs(origin.left + origin.ox - Math.min(origin.x, origin.left + origin.width)) <= 1,
      `actions: a context menu pushed off the right edge grows from the click (${JSON.stringify(origin)})`,
    );
    await cm.close();

    // Reduced motion keeps the fade of a panel and drops its movement.
    const rm = await browser.newPage();
    await rm.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
    await rm.setViewport({ width: 1280, height: 900 });
    await rm.goto(`file://${root}/${fileOf("dropdown")}`, { waitUntil: "networkidle0", timeout: 30000 });
    const fade = await rm.evaluate(async () => {
      const read = (panel: Element) =>
        panel.getAnimations().map((a) => ({
          name: (a as CSSAnimation).animationName,
          ms: Number((a.effect as KeyframeEffect).getTiming().duration),
          moves: (a.effect as KeyframeEffect).getKeyframes().some((k) => k.transform || k.translate || k.scale),
        }));
      const trigger = document.querySelector<HTMLElement>("#cat-dd-plain .dropdown__trigger")!;
      trigger.scrollIntoView({ block: "center", behavior: "instant" });
      trigger.click();
      await new Promise((done) => setTimeout(done, 20));
      const panel = document.querySelector(".dropdown__panel:not([hidden])")!;
      const opening = read(panel);
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      await new Promise((done) => setTimeout(done, 20));
      const closing = read(panel);
      await new Promise((done) => setTimeout(done, 300));
      return { opening, closing, hidden: (panel as HTMLElement).hidden };
    });
    // The panel's keyframes only: reduced motion cuts transitions to 0.01ms
    // rather than removing them, and under load one can still be listed.
    const [inAnim] = fade.opening.filter((a) => a.name);
    const [outAnim] = fade.closing.filter((a) => a.name);
    check(
      inAnim?.ms === 150 && !inAnim.moves && outAnim?.ms === 150 && !outAnim.moves && fade.hidden,
      `motion: under reduced motion a dropdown fades in and out in 150ms and does not move (${JSON.stringify(fade)})`,
    );
    await rm.close();

    // ActionStrip: icons on a desktop, one kebab and the shared sheet on a phone.
    let p = await open("action-strip");
    const wide = await p.$eval("#cat-as-row", (el) => ({
      items: getComputedStyle(el.querySelector(".action-strip__items")!).display,
      more: getComputedStyle(el.querySelector(".action-strip__more")!).display,
      tips: [...el.querySelectorAll("[data-tip]")].map((b) => b.getAttribute("data-tip")),
      names: [...el.querySelectorAll(".sr-only")].map((s) => s.textContent),
    }));
    check(
      wide.items === "flex" && wide.more === "none" && wide.tips.length === 4 && wide.names.includes("Delete link"),
      `action-strip: icons with names and tips from 768px (${JSON.stringify(wide)})`,
    );
    await p.close();
    p = await open("action-strip", 375);
    const phone = await p.evaluate(async () => {
      const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));
      const strip = document.querySelector<HTMLElement>("#cat-as-row")!;
      const more = strip.querySelector<HTMLElement>("[data-action-strip-more]")!;
      const items = getComputedStyle(strip.querySelector(".action-strip__items")!).display;
      more.focus();
      more.click();
      await sleep(450);
      const sheet = document.querySelector<HTMLDialogElement>("#action-sheet")!;
      const title = sheet.querySelector(".sheet__title")?.textContent;
      const rows = [...sheet.querySelectorAll(".action-sheet__item")].map((b) => b.textContent?.trim());
      const ruled = !!sheet.querySelector(".action-sheet__sep");
      sheet.querySelector<HTMLElement>(".action-sheet__item--danger")!.click();
      await sleep(600);
      const ask = document.querySelector<HTMLDialogElement>("dialog[data-confirm-dialog]")!;
      const asked = ask.open && !sheet.open;
      const ok = ask.querySelector("[data-confirm-ok-text]")?.textContent;
      ask.querySelector<HTMLElement>("[data-modal-close]")!.click();
      await sleep(600);
      return { items, title, rows, ruled, asked, ok, back: document.activeElement === more };
    });
    check(phone.items === "none", "action-strip: the icons hide below 768px");
    check(
      phone.title === "Actions for spring-sale" && phone.rows.join("|") === "Open|Copy link|Edit|Delete link" &&
        phone.ruled,
      `action-strip: the sheet is named for the strip and lists its items, danger after a rule (${
        JSON.stringify(phone)
      })`,
    );
    check(
      phone.asked && phone.ok === "Delete link",
      `action-strip: a pick runs the item: its confirmation asks, OK says the action (${JSON.stringify(phone)})`,
    );
    check(phone.back, "action-strip: focus returns to the kebab after the confirmation closes");
    await p.close();

    // Tooltip: the data-tip bubble, the warm window, adopted titles, InfoTip.
    p = await open("tooltip");
    const boxes = await p.$$eval("#cat-tip-row [data-tip]", (els) =>
      els.map((el) => {
        el.scrollIntoView({ block: "center", behavior: "instant" });
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      }));
    await p.mouse.move(boxes[0].x, boxes[0].y);
    await pause(400);
    const first = await p.$eval(
      "#ui-tip",
      (t) => ({ text: t.textContent, instant: t.classList.contains("is-instant") }),
    );
    await p.mouse.move(boxes[1].x, boxes[1].y, { steps: 4 });
    await pause(30);
    const second = await p.$eval("#ui-tip", (t) => ({
      text: t.textContent,
      open: t.classList.contains("is-open"),
      instant: t.classList.contains("is-instant"),
    }));
    check(
      first.text === "Edit" && !first.instant,
      `tooltip: data-tip shows the shared bubble after the delay (${JSON.stringify(first)})`,
    );
    check(
      second.text === "Copy" && second.open && second.instant,
      `tooltip: the next tip within the warm window shows at once, no fade (${JSON.stringify(second)})`,
    );
    await p.mouse.move(5, 5);
    await pause(700);
    await p.mouse.move(boxes[2].x, boxes[2].y);
    await pause(30);
    const cold = await p.$eval("#ui-tip", (t) => t.classList.contains("is-open") && t.textContent === "Download");
    check(!cold, "tooltip: once the warm window has passed, the delay applies again");
    const adopted = await p.$eval("#cat-tip-adopt", (el) => ({
      titles: el.querySelectorAll("[title], title").length,
      badge: el.querySelector(".badge")?.getAttribute("aria-description"),
      rect: el.querySelector("rect")?.getAttribute("role") + ":" + el.querySelector("rect")?.getAttribute("aria-label"),
    }));
    check(
      adopted.titles === 0 && adopted.badge === "Paused since 2 Dec" && adopted.rect === "img:Mon · 12",
      `tooltip: data-tip-adopt moves titles into tips and keeps their words for assistive technology (${
        JSON.stringify(adopted)
      })`,
    );
    // A key press makes the next focus a keyboard one (:focus-visible).
    await p.keyboard.press("Shift");
    const info = await p.evaluate(async () => {
      const b = document.querySelector<HTMLButtonElement>(".info-tip__button")!;
      b.focus();
      await new Promise((done) => setTimeout(done, 100));
      return {
        type: b.type,
        named: b.getAttribute("aria-label"),
        described: document.getElementById(b.getAttribute("aria-describedby") ?? "")?.classList.contains("is-open"),
      };
    });
    check(
      info.type === "button" && info.named === "About unique clicks" && info.described,
      `tooltip: InfoTip is a named button that shows its bubble on focus (${JSON.stringify(info)})`,
    );
    await p.close();

    // Popover opened from triggers elsewhere: one panel, moved to the trigger that asked.
    p = await open("popover");
    const pop = await p.evaluate(async () => {
      const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));
      const panel = document.querySelector<HTMLElement>("#cat-pop-shared")!;
      const [a, b] = [...document.querySelectorAll<HTMLElement>('[data-popover-trigger="#cat-pop-shared"]')];
      a.scrollIntoView({ block: "center", behavior: "instant" });
      const centre = (el: Element) => {
        const r = el.getBoundingClientRect();
        return r.left + r.width / 2;
      };
      a.click();
      await sleep(400);
      const underA = Math.abs(centre(panel) - centre(a)) < 2;
      b.click();
      await sleep(400);
      const underB = !panel.hidden && Math.abs(centre(panel) - centre(b)) < 2;
      const expanded = [a.getAttribute("aria-expanded"), b.getAttribute("aria-expanded")].join();
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      await sleep(400);
      return { underA, underB, expanded, closed: panel.hidden, back: document.activeElement === b };
    });
    check(
      pop.underA && pop.underB && pop.expanded === "false,true" && pop.closed && pop.back,
      `popover: a detached panel opens under the trigger that asked and moves to the next (${JSON.stringify(pop)})`,
    );
    await p.close();
  }

  if (group === "feedback") {
    const p = await open("modal");
    const r = await p.evaluate(async () => {
      const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));
      const ask = document.querySelector<HTMLDialogElement>("dialog[data-confirm-dialog]")!;
      const ok = ask.querySelector<HTMLButtonElement>("[data-confirm-ok]")!;
      const cancel = async () => {
        ask.querySelector<HTMLElement>("[data-modal-close]")!.click();
        await sleep(500);
      };
      document.querySelector<HTMLElement>("#cat-confirm-type")!.click();
      await sleep(300);
      const input = ask.querySelector<HTMLInputElement>("[data-confirm-type-input]")!;
      const typed = {
        shown: !ask.querySelector<HTMLElement>("[data-confirm-type-field]")!.hidden,
        focused: document.activeElement === input,
        off: ok.disabled,
        label: ask.querySelector("[data-confirm-ok-text]")?.textContent,
      };
      input.value = "acm";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      const stillOff = ok.disabled;
      input.value = "acme";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      const on = !ok.disabled;
      await cancel();
      document.querySelector<HTMLElement>("#cat-confirm-hold")!.click();
      await sleep(300);
      const hold = { attr: ok.getAttribute("data-hold-confirm"), cls: ok.classList.contains("btn--hold") };
      await cancel();
      document.querySelector<HTMLElement>("#cat-confirm-bare")!.click();
      await sleep(300);
      const bare = {
        text: ask.querySelector<HTMLElement>("[data-confirm-text]")!.hidden,
        hold: ok.hasAttribute("data-hold-confirm"),
        typeHidden: ask.querySelector<HTMLElement>("[data-confirm-type-field]")!.hidden,
        label: ask.querySelector("[data-confirm-ok-text]")?.textContent,
      };
      await cancel();
      return { typed, stillOff, on, hold, bare };
    });
    check(
      r.typed.shown && r.typed.focused && r.typed.off && r.stillOff && r.on && r.typed.label === "Delete workspace",
      `modal: data-confirm-type keeps OK off until the word is typed, and OK says the trigger's words (${
        JSON.stringify(r)
      })`,
    );
    check(
      r.hold.attr === "1200" && r.hold.cls,
      `modal: data-confirm-hold makes OK a hold button (${JSON.stringify(r.hold)})`,
    );
    check(
      r.bare.text && !r.bare.hold && r.bare.typeHidden && r.bare.label === "Sign out everywhere",
      `modal: an empty question shows the heading alone and the last trigger's options do not linger (${
        JSON.stringify(r.bare)
      })`,
    );
    await p.close();
  }

  if (group === "data") {
    const p = await open("data-table");
    const r = await p.$eval("#cat-dt-card", (t) => {
      const cs = getComputedStyle(t);
      const td = t.querySelector("tbody td")!.getBoundingClientRect();
      const button = t.querySelector(".action-strip__item")!.getBoundingClientRect();
      return {
        border: cs.borderTopWidth,
        ground: cs.backgroundColor,
        bodyPadding: getComputedStyle(t.parentElement!).paddingTop,
        row: td.height,
        button: Math.round(button.height),
      };
    });
    check(
      r.border === "0px" && r.ground === "rgba(0, 0, 0, 0)" && r.bodyPadding === "0px",
      `data-table: in a flush card the table has no frame of its own (${JSON.stringify(r)})`,
    );
    check(
      // Subpixel layout can add half a pixel (28.5 at DPR 1).
      Math.abs(r.row - 28) <= 0.5 && r.button >= 24,
      `data-table: compact rows are 28px and their icon buttons keep a 24px target (${JSON.stringify(r)})`,
    );
    await p.close();
  }
}

/* ------------------------------------------------ the pricing box mocks
 * PricingTable's numeric amounts roll between the periods (RollingNumber),
 * the saving badge pops in on yearly and leaves through uiMotion.exit, a
 * plan's seat field multiplies out to a rolling total and posts as a real
 * named field; at 375, under reduced motion, without the script and in
 * right-to-left. */
async function pricingMocks(group: string): Promise<void> {
  if (group !== "marketing") return;
  const open = async (width = 1280, options: { js?: boolean; reduced?: boolean } = {}) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([
      { name: "prefers-color-scheme", value: "light" },
      { name: "prefers-reduced-motion", value: options.reduced ? "reduce" : "no-preference" },
    ]);
    if (options.js === false) await p.setJavaScriptEnabled(false);
    await p.setViewport({ width, height: 900 });
    p.on("pageerror", (e) => fail(`${fileOf("pricing")} (pricing mocks): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf("pricing")}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };

  // Monthly / yearly: the prices roll, the saving pops in and out.
  const p = await open();
  const roll = await p.evaluate(async () => {
    const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));
    const root = document.querySelector<HTMLElement>("#cat-pricing-roll")!;
    root.scrollIntoView({ block: "center", behavior: "instant" });
    const prices = () =>
      [...root.querySelectorAll(".pricing__price--live .rolling-number__text")].map((el) => el.textContent);
    const shown = () =>
      [...root.querySelectorAll<HTMLElement>(".pricing__price")].filter((el) => getComputedStyle(el).display !== "none")
        .map((el) => (el.querySelector(".rolling-number__text") ?? el).textContent!.replace(/\s+/g, ""));
    const save = root.querySelector<HTMLElement>("[data-pricing-save]")!;
    const strip = () =>
      root.querySelectorAll<HTMLElement>(".pricing__plan")[1].querySelector(".rolling-number__strip")!;
    const before = { prices: prices(), shown: shown(), save: getComputedStyle(save).display };
    root.querySelector<HTMLElement>('input[value="yearly"]')!.click();
    await sleep(40);
    const during = {
      rolling: strip().getAnimations().some((a) => (a as CSSTransition).transitionProperty === "translate"),
      saveShown: getComputedStyle(save).display !== "none",
      pop: save.getAnimations({ subtree: true }).map((a) => (a as CSSAnimation).animationName).sort().join(","),
    };
    await sleep(900);
    const strips = [
      ...root.querySelectorAll<HTMLElement>(".pricing__plan")[1].querySelectorAll(".rolling-number__strip"),
    ]
      .map((s) =>
        Math.round(
          new DOMMatrix(getComputedStyle(s).transform).f ||
            parseFloat(getComputedStyle(s).translate.split(" ")[1] ?? "0"),
        )
      );
    const yearly = { prices: prices(), billing: root.dataset.billing, save: save.textContent!.trim(), strips };
    root.querySelector<HTMLElement>('input[value="monthly"]')!.click();
    await sleep(30);
    const closing = save.classList.contains("is-closing") && !save.hidden;
    await sleep(600);
    return { before, during, yearly, closing, after: { prices: prices(), hidden: save.hidden } };
  });
  check(
    JSON.stringify(roll.before.prices) === '["$0","$24","$59"]' &&
      JSON.stringify(roll.before.shown) === '["$0","$24","$59"]' && roll.before.save === "none",
    `marketing: numeric plans open on the monthly amounts, one price each, the saving hidden (${
      JSON.stringify(roll.before)
    })`,
  );
  check(
    roll.during.rolling && roll.during.saveShown && roll.during.pop === "ui-pop,ui-scale-in",
    `marketing: picking yearly rolls the digits and pops the saving in (${JSON.stringify(roll.during)})`,
  );
  check(
    JSON.stringify(roll.yearly.prices) === '["$0","$19","$49"]' && roll.yearly.billing === "yearly" &&
      roll.yearly.save === "Save 21%" && roll.yearly.strips.length === 2 && roll.yearly.strips[1] < 0,
    `marketing: yearly shows the yearly amounts, the strips moved, "Save 21%" from the featured plan (${
      JSON.stringify(roll.yearly)
    })`,
  );
  check(
    roll.closing && roll.after.hidden && JSON.stringify(roll.after.prices) === '["$0","$24","$59"]',
    `marketing: back to monthly the saving leaves through uiMotion.exit and the prices roll back (${
      JSON.stringify({ closing: roll.closing, after: roll.after })
    })`,
  );

  // Seats: the total rolls with the count, in the table's currency, and posts.
  const seats = await p.evaluate(async () => {
    const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));
    const root = document.querySelector<HTMLElement>("#cat-pricing-seats")!;
    root.scrollIntoView({ block: "center", behavior: "instant" });
    const totals = () =>
      [...root.querySelectorAll(".pricing__total .rolling-number__text")].map((el) => el.textContent);
    const form = document.querySelector<HTMLFormElement>("#cat-pricing-checkout")!;
    const posted = () => [...new FormData(form)].map(([k, v]) => `${k}=${v}`).join("&");
    const opened = {
      totals: totals(),
      billing: root.dataset.billing,
      save: !root.querySelector<HTMLElement>("[data-pricing-save]")!.hidden,
    };
    const range = document.querySelector<HTMLInputElement>("#cat-seats-team")!;
    range.value = "12";
    range.dispatchEvent(new Event("input", { bubbles: true }));
    document.querySelector<HTMLElement>('#cat-seats-business ~ [data-number-step="up"]')!.click();
    await sleep(700);
    const moved = {
      totals: totals(),
      posted: posted(),
      output: root.querySelector("[data-slider-output]")!.textContent,
    };
    root.querySelector<HTMLElement>('input[value="monthly"]')!.click();
    await sleep(700);
    const live = [...root.querySelectorAll("[data-pricing-total]")].map((el) => el.getAttribute("aria-live"));
    return { opened, moved, monthly: { totals: totals(), posted: posted() }, live };
  });
  check(
    JSON.stringify(seats.opened) === '{"totals":["€152","€990.00"],"billing":"yearly","save":true}',
    `marketing: a table opened on yearly renders the yearly totals (19 × 8, 49.50 × 20) and the saving (${
      JSON.stringify(seats.opened)
    })`,
  );
  check(
    JSON.stringify(seats.moved.totals) === '["€228","€1,237.50"]' && seats.moved.output === "12" &&
      seats.moved.posted === "billing=yearly&team-seats=12&business-seats=25",
    `marketing: moving the slider and stepping the number roll the totals and the form posts the counts (${
      JSON.stringify(seats.moved)
    })`,
  );
  check(
    JSON.stringify(seats.monthly.totals) === '["€288","€1,487.50"]' &&
      seats.monthly.posted.startsWith("billing=monthly&") &&
      seats.live.every((v) => v === "polite"),
    `marketing: monthly re-multiplies the totals by the monthly amounts, and each total is a polite live region (${
      JSON.stringify(seats.monthly)
    }, ${seats.live})`,
  );

  // Right to left: a rolled number still reads left to right.
  const rtl = await p.evaluate(() => {
    document.documentElement.dir = "rtl";
    const cols = [
      ...document.querySelectorAll("#cat-pricing-seats .pricing__total .rolling-number__digits")[0].children,
    ]
      .map((c) => c.getBoundingClientRect().left);
    document.documentElement.dir = "ltr";
    return cols;
  });
  check(
    rtl.length >= 3 && rtl.every((x, i) => i === 0 || x > rtl[i - 1]),
    `marketing: in right-to-left a rolling total's columns keep their order (${rtl.map(Math.round)})`,
  );
  await p.close();

  // Phone: plans stack, the seat control and total fit their card.
  const phone = await open(375);
  const fit = await phone.evaluate(() => {
    const root = document.querySelector<HTMLElement>("#cat-pricing-seats")!;
    const plans = [...root.querySelectorAll<HTMLElement>(".pricing__plan")].map((el) => el.getBoundingClientRect());
    const inside = [...root.querySelectorAll<HTMLElement>(".pricing__seats, .pricing__total, .slider__input")]
      .every((el) => {
        const r = el.getBoundingClientRect();
        const card = el.closest(".pricing__plan")!.getBoundingClientRect();
        return r.left >= card.left - 0.5 && r.right <= card.right + 0.5 && r.width > 0;
      });
    return {
      stacked: plans[1].top >= plans[0].bottom,
      inside,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
  check(
    fit.stacked && fit.inside && fit.overflow <= 0,
    `marketing: at 375 the seat plans stack and the control and total fit their card (${JSON.stringify(fit)})`,
  );
  await phone.close();

  // Reduced motion: the digits change without rolling, the saving only fades.
  const calm = await open(1280, { reduced: true });
  const still = await calm.evaluate(async () => {
    const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));
    const root = document.querySelector<HTMLElement>("#cat-pricing-roll")!;
    root.querySelector<HTMLElement>('input[value="yearly"]')!.click();
    await sleep(40);
    const save = root.querySelector<HTMLElement>("[data-pricing-save]")!;
    const anims = save.getAnimations({ subtree: true }).map((a) => ({
      name: (a as CSSAnimation).animationName,
      ms: Number(a.effect?.getComputedTiming().duration),
    }));
    const rolling = [...root.querySelectorAll<HTMLElement>(".rolling-number__strip")]
      .some((s) =>
        s.getAnimations().some((a) => a.playState === "running" && Number(a.effect?.getComputedTiming().duration) > 1)
      );
    return {
      prices: [...root.querySelectorAll(".pricing__price--live .rolling-number__text")].map((e) => e.textContent),
      anims,
      rolling,
    };
  });
  const fade = still.anims.find((a) => a.name === "ui-scale-in");
  const pop = still.anims.find((a) => a.name === "ui-pop");
  check(
    !still.rolling && JSON.stringify(still.prices) === '["$0","$19","$49"]' && fade && fade.ms >= 100 &&
      (!pop || pop.ms < 1),
    `marketing: under reduced motion the digits snap, the saving fades and does not pop (${JSON.stringify(still)})`,
  );
  await calm.close();

  // Without the script: both prices read, the total gives way to the per-seat line, the field still posts.
  const bare = await open(1280, { js: false });
  const nojs = await bare.evaluate(() => {
    const root = document.querySelector<HTMLElement>("#cat-pricing-seats")!;
    const display = (sel: string) =>
      [...root.querySelectorAll<HTMLElement>(sel)].map((el) => getComputedStyle(el).display);
    return {
      statics: display(".pricing__price--static"),
      live: display(".pricing__price--live"),
      total: display(".pricing__total"),
      period: display(".pricing__period"),
      save: getComputedStyle(root.querySelector("[data-pricing-save]")!).display,
      posted: [...new FormData(document.querySelector<HTMLFormElement>("#cat-pricing-checkout")!)].map(([k]) => k),
    };
  });
  check(
    nojs.statics.length === 4 && nojs.statics.every((d) => d !== "none") && nojs.live.every((d) => d === "none") &&
      nojs.total.every((d) => d === "none") && nojs.period.every((d) => d !== "none") && nojs.save !== "none" &&
      nojs.posted.includes("team-seats") && nojs.posted.includes("business-seats"),
    `marketing: without the script both prices and the per-seat line show, the total hides, the seats post (${
      JSON.stringify(nojs)
    })`,
  );
  await bare.close();
}

/**
 * The editor ideas (the "Markdown and WYSIWYG editors" mock, part A): the
 * Split preview under one scrollbar, the bubble toolbar, an upload in
 * place with a bar, autosave and pushed cursors — on the static page,
 * through the harness's stand-ins.
 */
async function editorMocksA(group: string): Promise<void> {
  if (group !== "forms") return;
  const p = await browser.newPage();
  await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
  await p.setViewport({ width: 1280, height: 900 });
  p.on("pageerror", (e) => fail(`${fileOf("editor")} (editor ideas): pageerror: ${e}`));
  p.on("console", (m) => {
    if (m.type() === "error") fail(`${fileOf("editor")} (editor ideas): console error: ${m.text()}`);
  });
  await p.goto(`file://${root}/${fileOf("editor")}`, { waitUntil: "networkidle0", timeout: 30000 });
  const into = (selector: string) =>
    p.$eval(selector, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));

  // 1. Split: off by default, one scrollbar when on, both panes move with it, typing re-renders.
  await into("#cat-ed-split-editor");
  const before = await p.$eval("#cat-ed-split-editor", (el) => ({
    view: el.getAttribute("data-editor-view"),
    panel: el.querySelector("[data-editor-preview-panel]")!.hasAttribute("hidden"),
  }));
  check(before.view === null && before.panel, `editor: Split is on before its button (${JSON.stringify(before)})`);
  await p.click('#cat-ed-split-editor [data-editor-view="split"]');
  await p.waitForFunction(
    () => document.querySelectorAll("#cat-ed-split-editor [data-editor-preview-panel] h2").length >= 4,
    { timeout: 4000 },
  ).catch(() => fail("editor: the Split view's preview never arrived from the preview route"));
  await pause(120);
  const scrollers = await p.$eval("#cat-ed-split-editor", (el) => {
    const box = el.querySelector<HTMLElement>("[data-editor-split]")!;
    const ta = el.querySelector<HTMLTextAreaElement>("textarea.editor__source")!;
    const panel = el.querySelector<HTMLElement>("[data-editor-preview-panel]")!;
    const own = (e: HTMLElement) => ({
      overflow: getComputedStyle(e).overflowY,
      scrollHeight: e.scrollHeight,
      clientHeight: e.clientHeight,
    });
    return {
      box: own(box),
      ta: own(ta),
      panel: own(panel),
      pressed: el.querySelector('[data-editor-view="split"]')!.getAttribute("aria-pressed"),
    };
  });
  const userScrolls = (s: { overflow: string; scrollHeight: number; clientHeight: number }) =>
    (s.overflow === "auto" || s.overflow === "scroll") && s.scrollHeight > s.clientHeight;
  check(
    userScrolls(scrollers.box) && !userScrolls(scrollers.ta) && !userScrolls(scrollers.panel) &&
      scrollers.ta.overflow === "hidden" && scrollers.panel.overflow === "hidden" &&
      scrollers.ta.scrollHeight > scrollers.ta.clientHeight && scrollers.pressed === "true",
    `editor: Split is not one scrollbar over two clipped panes (${JSON.stringify(scrollers)})`,
  );
  // Scrolling the one box moves both panes, together, from top to bottom.
  const samples = await p.$eval("#cat-ed-split-editor", async (el) => {
    const box = el.querySelector<HTMLElement>("[data-editor-split]")!;
    const ta = el.querySelector<HTMLTextAreaElement>("textarea.editor__source")!;
    const panel = el.querySelector<HTMLElement>("[data-editor-preview-panel]")!;
    const out: number[][] = [];
    const max = box.scrollHeight - box.clientHeight;
    for (const f of [0, 0.25, 0.5, 0.75, 1]) {
      box.scrollTop = Math.round(max * f);
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      out.push([box.scrollTop, ta.scrollTop, panel.scrollTop]);
    }
    return {
      out,
      taMax: ta.scrollHeight - ta.clientHeight,
      panelMax: panel.scrollHeight - panel.clientHeight,
    };
  });
  const rising = samples.out.every((s, i) =>
    i === 0 || (s[1] >= samples.out[i - 1][1] && s[2] >= samples.out[i - 1][2])
  );
  const last = samples.out[samples.out.length - 1];
  check(
    rising && samples.out[0][1] === 0 && samples.out[0][2] === 0 && Math.abs(last[1] - samples.taMax) <= 2 &&
      Math.abs(last[2] - samples.panelMax) <= 2 && samples.out[2][1] > 0 && samples.out[2][2] > 0,
    `editor: the Split panes do not follow the one scrollbar (${JSON.stringify(samples)})`,
  );
  // Headings line up: with the box at the preview's "Analytics" heading, the source shows its line at the top.
  const aligned = await p.$eval("#cat-ed-split-editor", async (el) => {
    const box = el.querySelector<HTMLElement>("[data-editor-split]")!;
    const ta = el.querySelector<HTMLTextAreaElement>("textarea.editor__source")!;
    const panel = el.querySelector<HTMLElement>("[data-editor-preview-panel]")!;
    const h = [...panel.querySelectorAll("h2")].find((x) => x.textContent === "Analytics")!;
    const target = h.offsetTop - parseFloat(getComputedStyle(panel).paddingTop);
    // Walk the box until the preview reaches the heading.
    let lo = 0;
    let hi = box.scrollHeight - box.clientHeight;
    for (let i = 0; i < 30; i++) {
      const mid = (lo + hi) / 2;
      box.scrollTop = mid;
      await new Promise((r) => requestAnimationFrame(r));
      if (panel.scrollTop < target) lo = mid;
      else hi = mid;
    }
    await new Promise((r) => requestAnimationFrame(r));
    // Where the heading's line is in the source: a copy of the text up to it, laid out alike.
    const cs = getComputedStyle(ta);
    const probe = document.createElement("div");
    for (
      const k of [
        "font-family",
        "font-size",
        "line-height",
        "letter-spacing",
        "padding-left",
        "padding-right",
        "tab-size",
      ]
    ) {
      probe.style.setProperty(k, cs.getPropertyValue(k));
    }
    probe.style.cssText += `;position:absolute;visibility:hidden;white-space:pre-wrap;overflow-wrap:break-word;width:${
      ta.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)
    }px;padding:0`;
    probe.textContent = ta.value.slice(0, ta.value.indexOf("## Analytics")) + "​";
    document.body.append(probe);
    const lineTop = probe.scrollHeight - parseFloat(cs.lineHeight);
    probe.remove();
    return { panel: panel.scrollTop, target, ta: ta.scrollTop, lineTop: Math.round(lineTop) };
  });
  check(
    Math.abs(aligned.panel - aligned.target) <= 3 && Math.abs(aligned.ta - aligned.lineTop) <= 4,
    `editor: Split does not line a heading up in both panes (${JSON.stringify(aligned)})`,
  );
  // Typing re-renders the preview a moment later.
  await p.$eval("#cat-ed-split", (el) => {
    const ta = el as HTMLTextAreaElement;
    ta.focus();
    ta.setSelectionRange(ta.value.length, ta.value.length);
  });
  await p.keyboard.type("\n\n## Freshly typed");
  await p.waitForFunction(
    () =>
      [...document.querySelectorAll("#cat-ed-split-editor [data-editor-preview-panel] h2")].some((h) =>
        h.textContent === "Freshly typed"
      ),
    { timeout: 3000 },
  ).catch(() => fail("editor: typing in Split did not re-render the preview"));
  await p.click('#cat-ed-split-editor [data-editor-view="write"]');
  await pause(60);
  const written = await p.$eval("#cat-ed-split-editor", (el) => ({
    view: el.getAttribute("data-editor-view"),
    panel: el.querySelector("[data-editor-preview-panel]")!.hasAttribute("hidden"),
    overflow: getComputedStyle(el.querySelector("textarea")!).overflowY,
  }));
  check(
    written.view === null && written.panel && written.overflow === "auto",
    `editor: Write after Split did not restore the plain textarea (${JSON.stringify(written)})`,
  );

  // 2. The bubble toolbar: shows over a selection, applies bold, Alt+F10 reaches it, Escape closes it.
  await into("#cat-ed-bubble-editor");
  const select = () =>
    p.$eval("#cat-ed-bubble-editor [data-editor-surface]", (el) => {
      (el as HTMLElement).focus();
      const text = el.querySelector("p")!.firstChild!;
      const range = document.createRange();
      range.setStart(text, 0);
      range.setEnd(text, 6);
      const sel = document.getSelection()!;
      sel.removeAllRanges();
      sel.addRange(range);
    });
  await select();
  await p.waitForFunction(
    () => !document.querySelector("#cat-ed-bubble-editor [data-editor-bubble]")!.hasAttribute("hidden"),
    {
      timeout: 2000,
    },
  ).catch(() => fail("editor: the bubble toolbar did not show over a selection"));
  await pause(260);
  const placed = await p.$eval("#cat-ed-bubble-editor", (el) => {
    const bar = el.querySelector<HTMLElement>("[data-editor-bubble]")!.getBoundingClientRect();
    const sel = document.getSelection()!.getRangeAt(0).getBoundingClientRect();
    return {
      barBottom: bar.bottom,
      selTop: sel.top,
      barMid: bar.left + bar.width / 2,
      selMid: sel.left + sel.width / 2,
    };
  });
  check(
    placed.barBottom <= placed.selTop + 1 && Math.abs(placed.barMid - placed.selMid) < 60,
    `editor: the bubble toolbar is not placed above the selection (${JSON.stringify(placed)})`,
  );
  await p.click('#cat-ed-bubble-editor [data-editor-bubble] [data-editor-cmd="bold"]');
  await pause(60);
  const bolded = await p.$eval("#cat-ed-bubble", (el) => (el as HTMLTextAreaElement).value);
  check(/<(b|strong)>Select<\/(b|strong)>/.test(bolded), `editor: the bubble's Bold did not apply (${bolded})`);
  await p.keyboard.down("Alt");
  await p.keyboard.press("F10");
  await p.keyboard.up("Alt");
  const reached = await p.evaluate(() =>
    !!document.activeElement?.closest("#cat-ed-bubble-editor [data-editor-bubble]")
  );
  await p.keyboard.press("Escape");
  await pause(260);
  const closed = await p.evaluate(() => ({
    hidden: document.querySelector("#cat-ed-bubble-editor [data-editor-bubble]")!.hasAttribute("hidden"),
    back: !!document.activeElement?.matches("#cat-ed-bubble-editor [data-editor-surface]"),
  }));
  check(
    reached && closed.hidden && closed.back,
    `editor: Alt+F10 / Escape on the bubble (${JSON.stringify({ reached, ...closed })})`,
  );

  // 3. An image dropped into the html surface: a placeholder with a bar, then the image.
  await into("#cat-ed-drop-editor");
  await p.$eval("#cat-ed-drop-editor [data-editor-surface]", async (el) => {
    (el as HTMLElement).focus();
    const text = el.querySelector("p")!.firstChild!;
    const range = document.createRange();
    range.setStart(text, 5);
    range.collapse(true);
    document.getSelection()!.removeAllRanges();
    document.getSelection()!.addRange(range);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 40;
    const blob: Blob = await new Promise((r) => canvas.toBlob((b) => r(b!), "image/png"));
    const dt = new DataTransfer();
    dt.items.add(new File([blob], "poster.png", { type: "image/png" }));
    el.dispatchEvent(new DragEvent("drop", { dataTransfer: dt, bubbles: true, cancelable: true }));
  });
  await pause(120);
  const pending = await p.$eval("#cat-ed-drop-editor", (el) => {
    const holder = el.querySelector("[data-editor-surface] .editor__upload");
    return {
      holder: !!holder,
      bar: !!holder?.querySelector("progress"),
      thumb: holder?.querySelector("img")?.getAttribute("src")?.startsWith("blob:") ?? false,
      submitted: (el.querySelector("textarea") as HTMLTextAreaElement).value.includes("editor__upload"),
    };
  });
  check(
    pending.holder && pending.bar && pending.thumb && !pending.submitted,
    `editor: a dropped image has no placeholder with a bar in place (${JSON.stringify(pending)})`,
  );
  await pause(900);
  const midway = await p.$eval(
    "#cat-ed-drop-editor .editor__upload progress",
    (el) => ({ value: (el as HTMLProgressElement).value, line: el.parentElement!.textContent }),
  ).catch(() => null);
  check(
    !!midway && midway.value > 0 && midway.value < 100 && /%/.test(midway.line ?? ""),
    `editor: the upload bar did not fill from the upload's progress (${JSON.stringify(midway)})`,
  );
  await p.waitForFunction(
    () => !!document.querySelector('#cat-ed-drop-editor [data-editor-surface] img[src="../uploads/placeholder.svg"]'),
    { timeout: 4000 },
  ).catch(() => fail("editor: the placeholder never became the uploaded image"));
  const landed = await p.$eval("#cat-ed-drop-editor", (el) => ({
    holders: el.querySelectorAll("[data-editor-surface] .editor__upload").length,
    value: (el.querySelector("textarea") as HTMLTextAreaElement).value,
  }));
  check(
    landed.holders === 0 &&
      /<p>Drop <img src="\.\.\/uploads\/placeholder\.svg" alt="poster\.png">an image/.test(landed.value),
    `editor: the image did not land where the caret was (${JSON.stringify(landed)})`,
  );

  // 4. Autosave: Unsaved → Saving… → Saved, announced; a refused save says so and offers Retry.
  await into("#cat-ed-live-editor");
  const saveState = (id: string) =>
    p.$eval(`#${id}-editor [data-editor-save]`, (el) => ({
      state: el.getAttribute("data-state"),
      text: el.querySelector("[data-editor-save-text]")!.textContent,
      live: el.querySelector("[data-editor-save-live]")!.textContent,
      retry: !el.querySelector<HTMLElement>("[data-editor-save-retry]")!.hidden,
    }));
  await p.click("#cat-ed-live-editor [data-editor-surface]");
  await p.keyboard.press("End");
  await p.keyboard.type(" Draft");
  await pause(60);
  const typed = await saveState("cat-ed-live");
  await p.waitForFunction(
    () => document.querySelector("#cat-ed-live-editor [data-editor-save]")!.getAttribute("data-state") === "saving",
    { timeout: 3000 },
  ).catch(() => {});
  const saving = await saveState("cat-ed-live");
  await p.waitForFunction(
    () => document.querySelector("#cat-ed-live-editor [data-editor-save]")!.getAttribute("data-state") === "saved",
    { timeout: 3000 },
  ).catch(() => {});
  const saved = await saveState("cat-ed-live");
  check(
    typed.state === "pending" && typed.live === "" && saving.state === "saving" && saving.text === "Saving…" &&
      saved.state === "saved" && saved.text === "Saved" && saved.live === "Saved" && !saved.retry,
    `editor: autosave did not go Unsaved → Saving… → Saved (${JSON.stringify({ typed, saving, saved })})`,
  );
  await into("#cat-ed-offline-editor");
  await p.click("#cat-ed-offline");
  await p.keyboard.type("!");
  await p.waitForFunction(
    () => document.querySelector("#cat-ed-offline-editor [data-editor-save]")!.getAttribute("data-state") === "error",
    { timeout: 4000 },
  ).catch(() => {});
  const refused = await saveState("cat-ed-offline");
  await p.click("#cat-ed-offline-editor [data-editor-save-retry]");
  await pause(60);
  const retried = await saveState("cat-ed-offline");
  check(
    refused.state === "error" && refused.text === "Not saved" && refused.live === "Not saved" && refused.retry &&
      retried.state === "saving",
    `editor: a refused autosave does not say so or retry (${JSON.stringify({ refused, retried })})`,
  );

  // 5. Pushed cursors: at their text offset, named, a selection tinted, gone on request.
  await into("#cat-ed-live-editor");
  await p.click("#cat-ed-live-maya");
  await p.click("#cat-ed-live-jon");
  await pause(300);
  const peers = await p.$eval("#cat-ed-live-editor", (el) => {
    const surface = el.querySelector("[data-editor-surface]")!;
    const at = (offset: number) => {
      const walker = document.createTreeWalker(surface, NodeFilter.SHOW_TEXT);
      let left = offset;
      while (walker.nextNode()) {
        const n = walker.currentNode as Text;
        if (left <= n.length) {
          const r = document.createRange();
          r.setStart(n, left);
          r.collapse(true);
          return r.getClientRects()[0];
        }
        left -= n.length;
      }
      return null;
    };
    const maya = el.querySelector<HTMLElement>('[data-editor-peer="maya"]');
    const jon = el.querySelector<HTMLElement>('[data-editor-peer="jon"]');
    const caret = maya?.querySelector(".editor__cursor-caret")?.getBoundingClientRect();
    const want = at(10);
    const sel = jon?.querySelector<HTMLElement>(".editor__cursor-sel");
    return {
      name: maya?.querySelector(".editor__cursor-name")?.textContent,
      dx: caret && want ? Math.round(caret.left - want.left) : null,
      dy: caret && want ? Math.round(caret.top - want.top) : null,
      jonTone: jon?.classList.contains("editor__cursor--2"),
      selWidth: sel && !sel.hidden ? sel.getBoundingClientRect().width : 0,
      hidden: getComputedStyle(el.querySelector("[data-editor-cursors-layer]")!).display === "none",
    };
  });
  check(
    peers.name === "Maya" && peers.dx !== null && Math.abs(peers.dx) <= 2 && Math.abs(peers.dy!) <= 2 &&
      peers.jonTone === true && peers.selWidth > 4 && !peers.hidden,
    `editor: a pushed cursor is not at its offset with its name (${JSON.stringify(peers)})`,
  );
  await p.click("#cat-ed-live-leave");
  await pause(60);
  const gone = await p.$$eval('#cat-ed-live-editor [data-editor-peer="maya"]', (els) => els.length);
  check(gone === 0, "editor: a cursor pushed as gone stayed");
  await p.close();
}

/**
 * Round 4: the Kanban board. A pointer drag across columns (DOM order,
 * counts, the event's detail, the placeholder and target mid-drag), the
 * keyboard (lift, move, drop, cancel, a refused move) with the live text,
 * the server board's posted fields, a WIP limit clearing, the no-script
 * move menus (present, hidden with the script, shown without it) and the
 * phone layout.
 */
async function kanbanRound4(group: string): Promise<void> {
  if (group !== "data") return;
  const open = async (width = 1280, js = true) => {
    const p = await browser.newPage();
    await p.setJavaScriptEnabled(js);
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width, height: 900 });
    p.on("pageerror", (e) => fail(`${fileOf("kanban")} (round 4): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf("kanban")}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };
  const p = await open();
  const centre = (selector: string) =>
    p.evaluate((s) => {
      const el = document.querySelector<HTMLElement>(s)!;
      el.scrollIntoView({ block: "center", behavior: "instant" });
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, bottom: r.bottom };
    }, selector);
  const board = (id: string) =>
    p.evaluate((id) => {
      const root = document.getElementById(id)!;
      return [...root.querySelectorAll<HTMLElement>("[data-kanban-column]")].map((col) => ({
        id: col.dataset.kanbanColumn,
        cards: [...col.querySelectorAll<HTMLElement>("[data-kanban-card]")].map((c) => c.dataset.kanbanCard),
        count: col.querySelector("[data-kanban-count-text]")!.textContent,
        spoken: col.querySelector("[data-kanban-count-spoken]")!.textContent,
        over: col.hasAttribute("data-over"),
        empty: !col.querySelector<HTMLElement>("[data-kanban-empty]")!.hidden,
      }));
    }, id);
  const live = () => p.evaluate(() => document.querySelector("[data-kanban-live]")?.textContent ?? "");
  await p.evaluate(() => {
    const w = globalThis as unknown as { kanbanMoves: unknown[]; kanbanRefuse: boolean };
    w.kanbanMoves = [];
    document.addEventListener("kanban:move", (e) => {
      w.kanbanMoves.push((e as CustomEvent).detail);
      if (w.kanbanRefuse) e.preventDefault();
    });
  });
  const moves = () => p.evaluate(() => (globalThis as unknown as { kanbanMoves: unknown[] }).kanbanMoves);

  /** Drags `card` by mouse to just below `below`, checking the drag mid-way. */
  const dragTo = async (card: string, below: string) => {
    const from = await centre(card);
    await p.mouse.move(from.x, from.y);
    await p.mouse.down();
    await p.mouse.move(from.x + 3, from.y + 1); // under the threshold: still a press
    const press = await p.$eval(card, (el) => el.hasAttribute("data-kanban-dragging"));
    // The goal is measured again at every step: the gap opening moves the cards below it.
    const goal = () =>
      p.evaluate((s) => {
        const r = document.querySelector(s)!.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.bottom + 12 };
      }, below);
    for (let i = 1; i <= 12; i++) {
      const to = await goal();
      await p.mouse.move(from.x + ((to.x - from.x) * i) / 12, from.y + ((to.y - from.y) * i) / 12);
    }
    for (let i = 0; i < 3; i++) {
      const to = await goal();
      await p.mouse.move(to.x, to.y);
      await pause(60);
    }
    await pause(80);
    const mid = await p.evaluate((s) => {
      const el = document.querySelector<HTMLElement>(s)!;
      const ph = document.querySelector("[data-kanban-placeholder]");
      return {
        dragging: el.hasAttribute("data-kanban-dragging"),
        fixed: getComputedStyle(el).position,
        placeholderIn: ph?.closest<HTMLElement>("[data-kanban-column]")?.dataset.kanbanColumn ?? null,
        target: document.querySelector<HTMLElement>("[data-kanban-target]")?.dataset.kanbanColumn ?? null,
      };
    }, card);
    await p.mouse.up();
    await pause(320);
    const after = await p.evaluate((s) => ({
      dragging: document.querySelector(s)!.hasAttribute("data-kanban-dragging"),
      placeholders: document.querySelectorAll("[data-kanban-placeholder]").length,
    }), card);
    return { press, mid, after };
  };

  // Pointer: "Write the migration guide" from To do to the end of In progress.
  const drag = await dragTo("#cat-kanban-client-card-c1", "#cat-kanban-client-card-c5");
  const afterDrag = await board("cat-kanban-client");
  const dragMoves = await moves();
  if (
    drag.press || !drag.mid.dragging || drag.mid.fixed !== "fixed" || drag.mid.placeholderIn !== "doing" ||
    drag.mid.target !== "doing" || drag.after.dragging || drag.after.placeholders !== 0
  ) {
    fail(`kanban: a pointer drag did not follow, mark and land (${JSON.stringify(drag)})`);
  }
  if (
    JSON.stringify(afterDrag[0].cards) !== '["c2","c3"]' || JSON.stringify(afterDrag[1].cards) !== '["c4","c5","c1"]' ||
    afterDrag[0].count !== "2" || afterDrag[1].count !== "3" || afterDrag[1].spoken !== "Cards: 3" ||
    JSON.stringify(dragMoves) !== JSON.stringify([{ card: "c1", from: "todo", to: "doing", index: 2, fromIndex: 0 }])
  ) {
    fail(
      `kanban: a drag across columns left the wrong order, counts or event (${
        JSON.stringify({ afterDrag, dragMoves })
      })`,
    );
  }
  if (!(await live()).startsWith("Write the migration guide dropped in In progress, position 3 of 3")) {
    fail(`kanban: the pointer drop was not announced ("${await live()}")`);
  }

  // Keyboard: lift "Audit focus rings…", → to In progress, ↓ once, drop.
  await p.focus("#cat-kanban-client-card-c2");
  const said: string[] = [];
  for (const key of [" ", "ArrowRight", "ArrowDown", " "] as KeyInput[]) {
    await p.keyboard.press(key);
    said.push(await live());
  }
  const afterKeys = await board("cat-kanban-client");
  const keyMove = (await moves()).at(-1);
  const focusKept = await p.evaluate(() => document.activeElement?.id);
  const expected = [
    "Audit focus rings in forced colours lifted. To do, position 1 of 2.",
    "Moved Audit focus rings in forced colours to In progress, position 1 of 4.",
    "Moved Audit focus rings in forced colours to In progress, position 2 of 4.",
    "Audit focus rings in forced colours dropped in In progress, position 2 of 4.",
  ];
  if (JSON.stringify(said) !== JSON.stringify(expected)) {
    fail(`kanban: the keyboard steps were announced wrongly (${JSON.stringify(said)})`);
  }
  if (
    JSON.stringify(afterKeys[1].cards) !== '["c4","c2","c5","c1"]' || afterKeys[0].count !== "1" ||
    JSON.stringify(keyMove) !== JSON.stringify({ card: "c2", from: "todo", to: "doing", index: 1, fromIndex: 0 }) ||
    focusKept !== "cat-kanban-client-card-c2"
  ) {
    fail(
      `kanban: a keyboard move left the wrong order, count, event or focus (${
        JSON.stringify({ afterKeys, keyMove, focusKept })
      })`,
    );
  }

  // Escape puts it back; a refused move goes back too.
  await p.focus("#cat-kanban-client-card-c3");
  await p.keyboard.press(" ");
  await p.keyboard.press("ArrowRight");
  const away = (await board("cat-kanban-client"))[0];
  await p.keyboard.press("Escape");
  const cancelled = await live();
  const home = await board("cat-kanban-client");
  if (
    away.cards.length !== 0 || !away.empty || JSON.stringify(home[0].cards) !== '["c3"]' || home[0].empty ||
    cancelled !== "Move cancelled. Pin ApexCharts 7.5 is back in To do, position 1 of 1."
  ) {
    fail(`kanban: Escape did not put the lifted card back (${JSON.stringify({ away, home, cancelled })})`);
  }
  await p.evaluate(() => ((globalThis as unknown as { kanbanRefuse: boolean }).kanbanRefuse = true));
  await p.keyboard.press(" ");
  await p.keyboard.press("ArrowRight");
  await p.keyboard.press(" ");
  const refused = await board("cat-kanban-client");
  const refusedSaid = await live();
  await p.evaluate(() => ((globalThis as unknown as { kanbanRefuse: boolean }).kanbanRefuse = false));
  if (
    JSON.stringify(refused[0].cards) !== '["c3"]' || refused[1].count !== "4" ||
    !refusedSaid.startsWith("Move cancelled")
  ) {
    fail(`kanban: a refused kanban:move did not send the card back (${JSON.stringify({ refused, refusedSaid })})`);
  }
  // A locked card neither lifts nor drags.
  const locked = await p.$eval("#cat-kanban-client-card-c6", (el) => el.hasAttribute("tabindex"));
  if (locked) fail("kanban: a locked card is focusable for a lift");

  // The server board: a drop posts card / from / column / index (the static stand-in echoes them).
  await dragTo("#cat-kanban-server-card-c1", "#cat-kanban-server-card-c7");
  await pause(400);
  const posted = await p.$eval("#cat-kanban-posted", (el) => el.textContent!.replace(/\s+/g, " ").trim());
  if (posted !== "Posted card=c1 from=todo column=done index=2") {
    fail(`kanban: the server board did not post the move's fields ("${posted}")`);
  }

  // WIP: Review is over 4/3; moving one card to Ready clears it.
  const wipBefore = await board("cat-kanban-wip");
  const overShown = await p.$eval("#cat-kanban-wip-col-review .kanban__over", (el) => getComputedStyle(el).display);
  await p.focus("#cat-kanban-wip-card-w6");
  for (const key of [" ", "ArrowLeft", " "] as KeyInput[]) await p.keyboard.press(key);
  const wipAfter = await board("cat-kanban-wip");
  if (
    !wipBefore[1].over || overShown === "none" || wipBefore[1].count !== "4 / 3" || wipAfter[1].over ||
    wipAfter[1].count !== "3 / 3" || wipAfter[0].count !== "3 / 5" || wipAfter[0].spoken !== "Cards: 3 of 5"
  ) {
    fail(`kanban: the WIP limit mark did not follow the count (${JSON.stringify({ wipBefore, overShown, wipAfter })})`);
  }

  // The no-script move menus: one per movable card of a board with an action, hidden with the script.
  const menus = await p.evaluate(() => {
    const server = document.getElementById("cat-kanban-server")!;
    const menus = [...server.querySelectorAll<HTMLElement>(".kanban__move")];
    const form = menus[0]?.querySelector<HTMLFormElement>("form");
    return {
      count: menus.length,
      cards: server.querySelectorAll("[data-kanban-card]:not([data-kanban-locked])").length,
      display: menus.map((m) => getComputedStyle(m).display),
      method: form?.getAttribute("method"),
      fields: form ? [...new FormData(form).keys()] : [],
      buttons: form ? [...form.querySelectorAll("button[name=column]")].map((b) => (b as HTMLButtonElement).value) : [],
      client: document.querySelectorAll("#cat-kanban-client .kanban__move").length,
    };
  });
  if (
    menus.count === 0 || menus.count !== menus.cards || menus.display.some((d) => d !== "none") ||
    menus.method !== "post" || !menus.fields.includes("card") || !menus.fields.includes("from") ||
    menus.buttons.length !== 2 || menus.client !== 0
  ) {
    fail(`kanban: the no-script move menus are missing or show with the script (${JSON.stringify(menus)})`);
  }
  await p.close();

  const nojs = await open(1280, false);
  const plain = await nojs.$$eval(
    "#cat-kanban-server .kanban__move",
    (els) => els.map((el) => getComputedStyle(el).display),
  );
  if (!plain.length || plain.some((d) => d === "none")) {
    fail(`kanban: without the script the move menus do not show (${JSON.stringify(plain)})`);
  }
  await nojs.close();

  // A phone: no page overflow, the board scrolls sideways a column at a time.
  const phone = await open(375);
  const narrow = await phone.evaluate(() => {
    const track = document.querySelector<HTMLElement>("#cat-kanban-client [data-kanban-columns]")!;
    return {
      overflow: document.documentElement.scrollWidth - innerWidth,
      scrolls: track.scrollWidth > track.clientWidth,
      snap: getComputedStyle(track).scrollSnapType,
    };
  });
  if (narrow.overflow > 0 || !narrow.scrolls || !narrow.snap.includes("mandatory")) {
    fail(`kanban: at 375 the board overflows the page or does not scroll by column (${JSON.stringify(narrow)})`);
  }
  await phone.close();
}

/**
 * The five effects finished after the motion round (#06, #08, #11, #14, #22): a progress button that ends in
 * Done or Failed, a search that "/" opens, a copy icon that turns into a drawn tick, rows that swipe away, and a
 * delete that folds its row and can be undone from a ring-countdown toast.
 */
async function effectPartials(group: string): Promise<void> {
  const open = async (name: string, width = 1280) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width, height: 900 });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (effect partials): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };
  const centre = async (p: Page, selector: string) => {
    await p.$eval(selector, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    return await p.$eval(selector, (el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, left: r.left, w: r.width, h: r.height };
    });
  };

  if (group === "actions") {
    const p = await open("button");
    // #06: the bar fills, then Done shows (its tick drawn) at the same width, then the label comes back.
    await centre(p, "#cat-btn-progress");
    const w0 = await p.$eval("#cat-btn-progress", (el) => el.getBoundingClientRect().width);
    await p.$eval("#cat-btn-progress", (el) => (el as HTMLElement).click());
    await pause(800);
    const mid = await p.$eval("#cat-btn-progress", (el) => ({
      busy: el.classList.contains("is-progressing"),
      fill: Number(getComputedStyle(el).getPropertyValue("--btn-progress")),
    }));
    await pause(1300);
    const done = await p.$eval("#cat-btn-progress", (el) => {
      const face = el.querySelector(".btn__outcome--done")!;
      return {
        state: el.getAttribute("data-button-state"),
        width: el.getBoundingClientRect().width,
        shown: getComputedStyle(face).visibility === "visible" && Number(getComputedStyle(face).opacity) > 0.5,
        label: getComputedStyle(el.querySelector(".btn__face")!).visibility,
        text: face.textContent!.trim(),
        drawn: Number.parseFloat(getComputedStyle(el.querySelector(".btn__tick polyline")!).strokeDashoffset),
        said: document.querySelector("#toast-region")?.textContent?.includes("Done") ?? false,
      };
    });
    check(
      mid.busy && mid.fill > 0 && done.state === "done" && done.shown && done.label === "hidden" &&
        done.text === "Done" && done.drawn < 0.05 && Math.abs(done.width - w0) < 0.5 && done.said,
      `actions: a progress button fills, then shows Done with a drawn tick at the same width (${
        JSON.stringify({ w0, mid, done })
      })`,
    );
    await pause(1700);
    const back = await p.$eval("#cat-btn-progress", (el) => ({
      state: el.getAttribute("data-button-state"),
      label: getComputedStyle(el.querySelector(".btn__face")!).visibility,
    }));
    check(
      !back.state && back.label === "visible",
      `actions: Done gives way to the label again (${JSON.stringify(back)})`,
    );
    // A failed request: the Failed face, the danger colour.
    await p.$eval("#cat-btn-progress-fail", (el) => (el as HTMLElement).click());
    // The page's stand-in runtime answers a URL it has no fragment for after 500ms; the face follows 200ms later.
    await pause(1300);
    const failed = await p.$eval("#cat-btn-progress-fail", (el) => ({
      state: el.getAttribute("data-button-state"),
      text: el.querySelector(".btn__outcome--failed")!.textContent!.trim(),
      shown: getComputedStyle(el.querySelector(".btn__outcome--failed")!).visibility,
      colour: getComputedStyle(el).color,
      danger: (() => {
        const probe = document.createElement("span");
        probe.style.color = "var(--color-danger)";
        document.body.append(probe);
        const c = getComputedStyle(probe).color;
        probe.remove();
        return c;
      })(),
    }));
    check(
      failed.state === "failed" && failed.text === "Failed" && failed.shown === "visible" &&
        failed.colour === failed.danger,
      `actions: a failed request shows Failed in the danger colour (${JSON.stringify(failed)})`,
    );

    // #11: the copy glyph shrinks away and the tick draws in its place; the width holds.
    await p.evaluate(() =>
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText: () => Promise.resolve() },
      })
    );
    await centre(p, "#cat-copy");
    const cw0 = await p.$eval("#cat-copy", (el) => el.getBoundingClientRect().width);
    const restTick = await p.$eval(
      "#cat-copy .btn__tick polyline",
      (el) => Number.parseFloat(getComputedStyle(el).strokeDashoffset),
    );
    await p.$eval("#cat-copy", (el) => (el as HTMLElement).click());
    await pause(700);
    const copied = await p.$eval("#cat-copy", (el) => ({
      glyph: Number(getComputedStyle(el.querySelector(".btn__copy-glyph")!).opacity),
      tick: Number.parseFloat(getComputedStyle(el.querySelector(".btn__tick polyline")!).strokeDashoffset),
      label: getComputedStyle(el.querySelector(".btn__copy-done")!).visibility,
      width: el.getBoundingClientRect().width,
    }));
    check(
      restTick > 0.9 && copied.glyph < 0.05 && copied.tick < 0.05 && copied.label === "visible" &&
        Math.abs(copied.width - cw0) < 0.5,
      `actions: CopyButton's icon turns into a drawn tick at the same width (${
        JSON.stringify({ restTick, cw0, copied })
      })`,
    );
    await pause(2600);
    const eased = await p.$eval("#cat-copy", (el) => ({
      marked: el.hasAttribute("data-copied"),
      glyph: Number(getComputedStyle(el.querySelector(".btn__copy-glyph")!).opacity),
    }));
    check(!eased.marked && eased.glyph > 0.95, `actions: the copy icon eases back (${JSON.stringify(eased)})`);
    await p.close();

    // Reduced motion: no draw, just the swap.
    const rm = await open("button");
    await rm.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
    await rm.evaluate(() =>
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText: () => Promise.resolve() },
      })
    );
    await rm.$eval("#cat-copy", (el) => (el as HTMLElement).click());
    await pause(150);
    const dash = await rm.$eval(
      "#cat-copy .btn__tick polyline",
      (el) => getComputedStyle(el).strokeDasharray,
    );
    check(dash === "none", `actions: under reduced motion the copy tick is not drawn in (${dash})`);
    await rm.close();

    // #14 on its own: SwipeRow in the effects page.
    const e = await open("effects");
    const row = "#cat-fx-swipe-0 .swipe-row__card";
    const box = await centre(e, row);
    await e.mouse.move(box.left + 30, box.y);
    await e.mouse.down();
    for (let dx = 8; dx <= box.w * 0.15; dx += 8) await e.mouse.move(box.left + 30 + dx, box.y);
    const early = await e.$eval("#cat-fx-swipe-0", (el) => ({
      progress: Number(getComputedStyle(el).getPropertyValue("--swipe-progress")),
      armed: el.classList.contains("is-swipe-armed"),
      side: el.getAttribute("data-swipe-side"),
      hint: el.querySelector("[data-swipe-hint]")!.textContent,
    }));
    for (let dx = box.w * 0.15; dx <= box.w * 0.45; dx += 8) await e.mouse.move(box.left + 30 + dx, box.y);
    const armed = await e.$eval("#cat-fx-swipe-0", (el) => ({
      armed: el.classList.contains("is-swipe-armed"),
      hint: el.querySelector("[data-swipe-hint]")!.textContent,
      ground: getComputedStyle(el.querySelector(".swipe-row__under")!, "::before").backgroundColor,
      danger: (() => {
        const probe = document.createElement("span");
        probe.style.color = "var(--color-danger)";
        document.body.append(probe);
        const c = getComputedStyle(probe).color;
        probe.remove();
        return c;
      })(),
    }));
    await e.mouse.up();
    await pause(900);
    const gone = await e.evaluate(() => ({
      row: !!document.getElementById("cat-fx-swipe-0"),
      focus: document.activeElement?.closest(".swipe-row")?.id ?? null,
    }));
    check(
      early.progress > 0 && early.progress < 1 && !early.armed && early.side === "start" &&
        early.hint === "Dismiss" && armed.armed && armed.hint === "Release to dismiss" &&
        armed.ground === armed.danger && !gone.row,
      `actions: a dragged row fills its under-layer, turns red with "Release to dismiss" past the threshold and goes (${
        JSON.stringify({ early, armed, gone })
      })`,
    );
    // Hover shows the ×; Delete on the focused row dismisses it and focus moves on.
    await e.hover("#cat-fx-swipe-1");
    await pause(300);
    const x = await e.$eval("#cat-fx-swipe-1 .swipe-row__close", (el) => Number(getComputedStyle(el).opacity));
    await e.focus("#cat-fx-swipe-1 .swipe-row__card");
    await e.keyboard.press("Delete");
    await pause(900);
    const keyed = await e.evaluate(() => ({
      row: !!document.getElementById("cat-fx-swipe-1"),
      focus: document.activeElement?.closest(".swipe-row")?.id ?? null,
    }));
    check(
      x > 0.95 && !keyed.row && keyed.focus === "cat-fx-swipe-2",
      `actions: a row's × shows on hover, and Delete dismisses the focused row (${JSON.stringify({ x, keyed })})`,
    );
    await e.close();
  }

  if (group === "navigation") {
    // #14 in a list: the × of a row with dismissAction posts; the reply removes the row.
    const p = await open("list-group");
    await centre(p, "#cat-lg-dismiss-post");
    await p.$eval("#cat-lg-dismiss-post [data-swipe-close]", (el) => (el as HTMLElement).click());
    await pause(1300);
    const posted = await p.evaluate(() => ({
      row: !!document.getElementById("cat-lg-dismiss-post"),
      rows: document.querySelectorAll("#cat-lg-dismiss > li").length,
    }));
    check(
      !posted.row && posted.rows === 3,
      `navigation: a dismissAction row posts and goes (${JSON.stringify(posted)})`,
    );
    await p.close();
  }

  if (group === "forms") {
    // #08: "/" outside a field opens and focuses the search; inside a field it is typed; empty blur folds it.
    const q = await open("input");
    const typed = await q.evaluate(() => {
      const f = document.querySelector("input[type=text], input:not([type])") as HTMLInputElement;
      f.focus();
      return f.id || f.name;
    });
    await q.keyboard.press("/");
    await pause(200);
    const inField = await q.$eval(
      "#cat-search-key",
      (el) => el.closest(".input-expand")!.classList.contains("is-open"),
    );
    await q.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await q.keyboard.press("/");
    await pause(400);
    const opened = await q.$eval("#cat-search-key", (el) => ({
      open: el.closest(".input-expand")!.classList.contains("is-open"),
      focus: document.activeElement === el,
      value: (el as HTMLInputElement).value,
      hint: getComputedStyle(el.closest(".input-expand")!.querySelector(".input-expand__key")!).display,
      shortcut: el.closest(".input-expand")!.querySelector("[aria-keyshortcuts]")?.getAttribute("aria-keyshortcuts"),
    }));
    await q.keyboard.press("Tab");
    await pause(500);
    const folded = await q.$eval("#cat-search-key", (el) => el.closest(".input-expand")!.classList.contains("is-open"));
    check(
      !inField && opened.open && opened.focus && opened.value === "" && opened.hint !== "none" &&
        opened.shortcut === "/" && !folded,
      `forms: "/" opens and focuses the search from outside a field only, and an empty blur folds it (${
        JSON.stringify({ typed, inField, opened, folded })
      })`,
    );
    await q.close();
  }

  if (group === "feedback") {
    // #22: a delete folds its row and shows a ring-countdown toast; Undo puts it back; the end of the ring posts.
    const p = await open("toast");
    await centre(p, "#cat-undo-row-1");
    await p.$eval("#cat-undo-row-1 button[type=submit]", (el) => (el as HTMLElement).click());
    await pause(500);
    const folded = await p.evaluate(() => {
      const toast = document.querySelector("#toast-region .toast--ring");
      return {
        hidden: (document.getElementById("cat-undo-row-1") as HTMLElement).hidden,
        toast: toast?.querySelector("[data-undo-text]")?.textContent ?? null,
        secs: toast?.querySelector("[data-toast-secs]")?.textContent ?? null,
        ring: toast ? getComputedStyle(toast.querySelector(".toast__ring-fill")!).animationName : null,
      };
    });
    await p.$eval("#toast-region [data-undo-restore]", (el) => (el as HTMLElement).click());
    await pause(600);
    const restored = await p.evaluate(() => {
      const rows = [...document.querySelectorAll("#cat-undo-list > li")].map((r) => r.id);
      return {
        hidden: (document.getElementById("cat-undo-row-1") as HTMLElement).hidden,
        order: rows.indexOf("cat-undo-row-1"),
        toasts: document.querySelectorAll("#toast-region .toast--ring").length,
      };
    });
    check(
      folded.hidden && folded.toast === "“launch-plan.docx” deleted" && folded.secs === "5" &&
        folded.ring === "toast-ring" && !restored.hidden && restored.order === 1,
      `feedback: a delete folds its row behind a ring-countdown toast and Undo restores it in place (${
        JSON.stringify({ folded, restored })
      })`,
    );
    await p.$eval("#cat-undo-row-2 button[type=submit]", (el) => (el as HTMLElement).click());
    await p.mouse.move(2, 2);
    await pause(6200);
    const committed = await p.evaluate(() => ({
      row: !!document.getElementById("cat-undo-row-2"),
      toasts: document.querySelectorAll("#toast-region .toast--ring").length,
    }));
    check(
      !committed.row && committed.toasts === 0,
      `feedback: when the ring runs out the delete is posted and the row goes (${JSON.stringify(committed)})`,
    );
    await p.close();
  }
}

async function motionEffects(group: string): Promise<void> {
  const open = async (name: string, width = 1280) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width, height: 900 });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (motion): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };
  const centre = async (p: Page, selector: string) => {
    await p.$eval(selector, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    const box = await p.$eval(selector, (el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height };
    });
    return box;
  };

  if (group === "forms") {
    const p = await open("rating");
    // Only newly filled stars pop; the server-rendered ones never replay.
    const before = await p.evaluate(() =>
      document.getAnimations().filter((a) => (a as CSSAnimation).animationName === "ui-pop").length
    );
    await p.$eval('#cat-rating-pop label[for="cat-rating-pop-4"]', (el) => (el as HTMLElement).click());
    await pause(60);
    const pops = await p.evaluate(() =>
      document.getAnimations().filter((a) =>
        (a as CSSAnimation).animationName === "ui-pop" &&
        document.querySelector("#cat-rating-pop")?.contains((a.effect as KeyframeEffect).target as Node)
      ).length
    );
    check(
      before === 0 && pops === 2,
      `forms: rating pop plays on the two newly filled stars only (${before}, ${pops})`,
    );
    // Liquid: a pick pours into the new stars, a filled star's level is full.
    await p.$eval('#cat-rating-liquid label[for="cat-rating-liquid-4"]', (el) => (el as HTMLElement).click());
    await pause(1800);
    const levels = await p.$$eval(
      "#cat-rating-liquid .liquid__level",
      (gs) => gs.map((g) => new DOMMatrix(getComputedStyle(g).transform).f),
    );
    check(
      levels.length === 5 && levels[0] > 20 && levels[1] < 3 && levels[4] < 3,
      `forms: liquid rating fills stars 1–4 and leaves star 5 empty (${levels.join(",")})`,
    );
    const ro = await p.$$eval(
      "#cat-rating-ro-liquid .liquid__level",
      (gs) => gs.map((g) => g.getAttribute("transform")),
    );
    check(
      ro.length === 5 && ro[3] === ro[0] && ro[4] !== ro[0] && ro[4] !== "translate(0 21.7)",
      `forms: a read-only liquid rating (4.3) draws four full stars and a third of the fifth (${ro.join(" | ")})`,
    );
    await p.close();

    const q = await open("input");
    // Expanding search: folded to its button, opens on the toggle, folds when left empty.
    const width = () =>
      q.$eval("#cat-search-expand", (el) => el.closest(".input-expand")!.getBoundingClientRect().width);
    const folded = await width();
    await q.click('[aria-controls="cat-search-expand"]');
    await pause(500);
    const opened = await q.$eval("#cat-search-expand", (el) => ({
      w: el.closest(".input-expand")!.getBoundingClientRect().width,
      focus: document.activeElement === el,
    }));
    await q.keyboard.press("Escape");
    await pause(500);
    const refolded = await width();
    check(
      folded < 60 && opened.w > 150 && opened.focus && refolded < 60,
      `forms: an expanding search folds, opens focused and folds again (${folded}, ${
        JSON.stringify(opened)
      }, ${refolded})`,
    );
    // A floating label floats by transform, and turns the danger colour on an invalid field.
    const label = await q.$eval(
      "#cat-fl-2 ~ .input-float__label, .input-float:has(#cat-fl-2) .input-float__label",
      (el) => getComputedStyle(el).transform,
    ).catch(() => "none");
    check(label !== "none", `forms: a filled floating label is moved by a transform (${label})`);
    await q.close();

    const r = await open("form");
    // A submit with an empty required field shakes the field it focuses.
    const shook = await r.evaluate(async () => {
      const form = document.querySelector("form[data-validate]") as HTMLFormElement | null;
      if (!form) return "no form";
      let seen: boolean = false as boolean;
      const watch = new MutationObserver(() => {
        if (form.querySelector(".is-shaking")) seen = true;
      });
      watch.observe(form, { subtree: true, attributes: true, attributeFilter: ["class"] });
      form.requestSubmit();
      await new Promise((ok) => setTimeout(ok, 100));
      watch.disconnect();
      return seen;
    });
    check(shook === true, `forms: a vetoed submit shakes the first invalid field (${shook})`);
    await r.close();

    const s = await open("switch");
    // The switch thumb squashes wider while pressed.
    const rest = await s.$eval(".switch__thumb", (el) => el.getBoundingClientRect().width);
    const box = await centre(s, ".switch__track");
    await s.mouse.move(box.x, box.y);
    await s.mouse.down();
    await pause(300);
    const pressed = await s.$eval(".switch__thumb", (el) => el.getBoundingClientRect().width);
    await s.mouse.up();
    check(pressed > rest + 3, `forms: a pressed switch thumb squashes wider (${rest} → ${pressed})`);
    await s.close();
  }

  if (group === "actions") {
    const p = await open("button");
    await p.evaluate(() => {
      (globalThis as unknown as { holdClicks: number }).holdClicks = 0;
      document.querySelector("#cat-btn-hold")?.addEventListener("click", () => {
        (globalThis as unknown as { holdClicks: number }).holdClicks++;
      });
    });
    const box = await centre(p, "#cat-btn-hold");
    await p.mouse.click(box.x, box.y);
    await pause(200);
    const quick = await p.evaluate(() => (globalThis as unknown as { holdClicks: number }).holdClicks);
    await p.mouse.move(box.x, box.y);
    await p.mouse.down();
    await pause(500);
    const mid = await p.$eval("#cat-btn-hold .btn__hold", (el) => getComputedStyle(el).clipPath);
    await pause(1100);
    await p.mouse.up();
    await pause(200);
    const held = await p.evaluate(() => (globalThis as unknown as { holdClicks: number }).holdClicks);
    check(
      quick === 0 && held === 1 && mid !== "inset(0px 100% 0px 0px)",
      `actions: hold to confirm ignores a quick click and confirms a hold (${quick}, ${held}, ${mid})`,
    );
    // Copy keeps one width when its label turns into the tick.
    const w = await p.$eval("#cat-copy", (el) => el.getBoundingClientRect().width);
    await p.$eval("#cat-copy", (el) => el.setAttribute("data-copied", ""));
    await pause(300);
    const w2 = await p.$eval("#cat-copy", (el) => el.getBoundingClientRect().width);
    check(Math.abs(w - w2) < 1, `actions: CopyButton keeps its width when copied (${w} → ${w2})`);
    await p.close();

    const e = await open("effects");
    const rb = await centre(e, "#cat-fx-ripple");
    await e.mouse.move(rb.x - 10, rb.y);
    await e.mouse.down();
    const ripple = await e.$eval("#cat-fx-ripple", (el) => el.querySelectorAll(".effect-ripple").length);
    await e.mouse.up();
    check(ripple === 1, `actions: a press on a ripple host adds one ripple (${ripple})`);
    const mb = await centre(e, "#cat-fx-magnetic");
    await e.mouse.move(mb.x + mb.w / 2 + 10, mb.y);
    await pause(400);
    const pulled = await e.$eval("#cat-fx-magnetic", (el) => getComputedStyle(el).translate);
    check(
      pulled !== "none" && pulled !== "0px",
      `actions: a magnetic button leans towards a nearby pointer (${pulled})`,
    );
    await e.$eval("#cat-fx-glide-1", (el) => (el as HTMLElement).focus({ focusVisible: true } as FocusOptions));
    await e.keyboard.press("Tab");
    await pause(400);
    const ring = await e.evaluate(() => {
      const glide = document.querySelector(".effect-glide");
      return glide ? { on: glide.classList.contains("is-on"), danger: glide.classList.contains("is-danger") } : null;
    });
    check(
      ring?.on && ring.danger,
      `actions: the focus ring glides to the invalid field and turns red (${JSON.stringify(ring)})`,
    );
    // A floating-label field: the ring wraps it alone — the field keeps its resting
    // border inside the ring (no second, ink ring), and the label lifts.
    await e.keyboard.press("Tab");
    await pause(400);
    const float = await e.evaluate(() => {
      const glide = document.querySelector(".effect-glide")!;
      const field = document.querySelector<HTMLElement>("#cat-fx-glide-3")!;
      const rest = document.querySelector<HTMLElement>("#cat-fx-glide-1")!;
      const g = glide.getBoundingClientRect();
      const f = field.getBoundingClientRect();
      const label = field.parentElement!.querySelector(".input-float__label")!;
      return {
        focused: document.activeElement === field,
        on: glide.classList.contains("is-on"),
        danger: glide.classList.contains("is-danger"),
        wraps: g.top < f.top && g.bottom > f.bottom && g.left < f.left && g.right > f.right,
        border: getComputedStyle(field).borderTopColor === getComputedStyle(rest).borderTopColor,
        lifted: new DOMMatrix(getComputedStyle(label).transform).f < -5,
      };
    });
    check(
      float.focused && float.on && !float.danger && float.wraps && float.border && float.lifted,
      `actions: the glide wraps a floating-label field as its only focus mark (${JSON.stringify(float)})`,
    );
    await e.close();

    const l = await open("like-button");
    await l.click("#cat-like-liquid");
    await pause(1800);
    const like = await l.$eval("#cat-like-liquid", (el) => ({
      pressed: el.getAttribute("aria-pressed"),
      count: el.querySelector(".rolling-number__text")?.textContent,
      level: new DOMMatrix(getComputedStyle(el.querySelector(".liquid__level")!).transform).f,
    }));
    check(
      like.pressed === "true" && like.count === "129" && like.level < 5,
      `actions: a liquid like fills, presses and counts up (${JSON.stringify(like)})`,
    );
    await l.close();
  }

  if (group === "feedback") {
    const p = await open("toast");
    for (let i = 0; i < 3; i++) {
      await p.$eval('[data-toast-region="#cat-toast-stack"]', (el) => (el as HTMLElement).click());
      await pause(150);
    }
    await pause(400);
    const stack = await p.$eval("#cat-toast-stack", (region) => ({
      toasts: region.querySelectorAll(":scope > .toast").length,
      ys: [...region.querySelectorAll<HTMLElement>(":scope > .toast")].map((t) =>
        t.style.getPropertyValue("--toast-y")
      ),
      height: region.getBoundingClientRect().height,
    }));
    check(
      stack.toasts === 3 && new Set(stack.ys).size === 3 && stack.height < 140,
      `feedback: a stacked region lays toasts on one another (${JSON.stringify(stack)})`,
    );
    // Swipe: drag the front toast past a third of its width and it is gone.
    const front = await p.$eval("#cat-toast-stack > .toast:last-child", (el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left + 24, y: r.top + r.height / 2, w: r.width };
    });
    await p.mouse.move(front.x, front.y);
    await p.mouse.down();
    for (let dx = 8; dx <= front.w * 0.6; dx += 24) await p.mouse.move(front.x + dx, front.y);
    await p.mouse.up();
    await pause(900);
    const left = await p.$eval("#cat-toast-stack", (region) => region.querySelectorAll(":scope > .toast").length);
    check(left === 2, `feedback: a toast dragged sideways past the threshold is dismissed (${left} left)`);
    // A flick: short but fast at the end, so speed decides, not distance.
    const flickAt = await p.$eval("#cat-toast-stack > .toast:last-child", (el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left + 24, y: r.top + r.height / 2 };
    });
    await p.mouse.move(flickAt.x, flickAt.y);
    await p.mouse.down();
    for (const dx of [6, 20, 40, 60]) {
      await p.mouse.move(flickAt.x + dx, flickAt.y);
      await pause(12);
    }
    await p.mouse.up();
    await pause(900);
    const flicked = await p.$eval("#cat-toast-stack", (region) => region.querySelectorAll(":scope > .toast").length);
    check(flicked === 1, `feedback: a quick 60px flick dismisses a toast (${flicked} left)`);
    // A slow drag short of the threshold (a third of this 167px toast), held,
    // then let go: it settles back.
    const slowAt = await p.$eval("#cat-toast-stack > .toast:last-child", (el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left + 24, y: r.top + r.height / 2 };
    });
    await p.mouse.move(slowAt.x, slowAt.y);
    await p.mouse.down();
    for (let dx = 3; dx <= 36; dx += 3) {
      await p.mouse.move(slowAt.x + dx, slowAt.y);
      await pause(40);
    }
    await pause(200);
    await p.mouse.up();
    await pause(700);
    const kept = await p.$eval("#cat-toast-stack", (region) => ({
      left: region.querySelectorAll(":scope > .toast").length,
      x: (region.querySelector(":scope > .toast:last-child") as HTMLElement | null)?.style.getPropertyValue(
        "--swipe-x",
      ),
    }));
    check(kept.left === 1 && !kept.x, `feedback: a slow short drag settles back (${JSON.stringify(kept)})`);
    await p.close();

    // A bottom sheet: dragged down by its handle it closes, a little drag settles back.
    const sh = await open("sheet");
    await sh.setViewport({ width: 375, height: 800 });
    const openSheet = async () => {
      await sh.$eval('[data-sheet-open="#cat-sheet-form"]', (el) => (el as HTMLElement).click());
      await pause(500);
      return await sh.$eval("#cat-sheet-form .sheet__handle", (el) => {
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      });
    };
    const dragBy = async (at: { x: number; y: number }, to: number, step: number, wait: number) => {
      await sh.mouse.move(at.x, at.y);
      await sh.mouse.down();
      for (let dy = step; dy <= to; dy += step) {
        await sh.mouse.move(at.x, at.y + dy);
        await pause(wait);
      }
      await pause(wait > 20 ? 200 : 0);
      await sh.mouse.up();
    };
    let handle = await openSheet();
    await dragBy(handle, 40, 5, 40);
    await pause(500);
    const stays = await sh.$eval("#cat-sheet-form", (d) => ({
      open: (d as HTMLDialogElement).open,
      translate: (d.querySelector(".sheet__panel") as HTMLElement).style.translate,
    }));
    await dragBy(handle, 260, 20, 10);
    await pause(700);
    const shut = await sh.$eval("#cat-sheet-form", (d) => (d as HTMLDialogElement).open);
    handle = await openSheet();
    const fresh = await sh.$eval("#cat-sheet-form .sheet__panel", (el) => (el as HTMLElement).style.translate);
    check(
      stays.open && !stays.translate && !shut && !fresh,
      `feedback: a bottom sheet closes when dragged down and settles back from a small drag (${
        JSON.stringify({ stays, shut, fresh })
      })`,
    );
    await sh.close();

    const b = await open("notification-bell");
    await b.click('[data-demo-detail*="cat-bell"]');
    await pause(120);
    const bell = await b.$eval("#cat-bell", (el) => ({
      ringing: el.classList.contains("is-ringing"),
      badge: !(el.querySelector(".bell__badge") as HTMLElement).hidden,
      name: el.querySelector("[data-bell-name]")?.textContent,
    }));
    check(
      bell.ringing && bell.badge && bell.name === "Notifications, 1 unread",
      `feedback: a pushed count rings the bell and renames it (${JSON.stringify(bell)})`,
    );
    await b.close();

    const i = await open("status-island");
    await i.click("#cat-island-busy");
    await pause(500);
    const busy = await i.$eval("#cat-island", (el) => ({
      hidden: (el as HTMLElement).hidden,
      state: (el as HTMLElement).dataset.state,
      text: el.querySelector("[data-island-text]")?.textContent,
      w: el.getBoundingClientRect().width,
    }));
    await i.click("#cat-island-done");
    await pause(80);
    const moving = await i.$eval("#cat-island", (el) => (el as HTMLElement).style.getPropertyValue("--island-w"));
    check(
      !busy.hidden && busy.state === "busy" && busy.text === "Uploading 2 files" && moving !== "",
      `feedback: the island shows a pushed state and morphs its width to the next (${JSON.stringify(busy)}, ${moving})`,
    );
    await i.close();

    const t = await open("streaming-text");
    await t.click('[data-demo-detail*="part {n}"], [data-demo-detail*="part"]');
    await pause(80);
    const words = await t.$eval("#cat-stream", (el) => ({
      words: el.querySelectorAll(".streaming-text__word").length,
      busy: el.getAttribute("aria-busy"),
    }));
    await t.click('[data-demo-detail*="done"]');
    await pause(80);
    const done = await t.$eval("#cat-stream", (el) => ({
      words: el.querySelectorAll(".streaming-text__word").length,
      busy: el.getAttribute("aria-busy"),
    }));
    check(
      words.words > 3 && words.busy === "true" && done.words === 0 && done.busy === null,
      `feedback: pushed words arrive as spans and settle into text when done (${JSON.stringify([words, done])})`,
    );
    await t.close();
  }

  if (group === "data") {
    const g = await open("liquid-gauge");
    await g.click('[data-demo-detail*="\\"value\\":25"]');
    await pause(120);
    const gauge = await g.$eval("#cat-gauge", (el) => ({
      now: el.getAttribute("aria-valuenow"),
      text: el.getAttribute("aria-valuetext"),
      draining: el.querySelector(".liquid")!.classList.contains("is-draining"),
      detail: el.querySelector("[data-gauge-detail]")?.textContent,
    }));
    check(
      gauge.now === "25" && gauge.text === "25%" && gauge.draining && gauge.detail === "2.5 of 10 GB",
      `data: a pushed value drains the gauge and updates the meter (${JSON.stringify(gauge)})`,
    );
    await g.close();

    const r = await open("rolling-number");
    await r.click('[data-demo-detail*="999"]');
    await pause(60);
    const roll = await r.$eval("#cat-rolling", (el) => ({
      text: el.querySelector(".rolling-number__text")?.textContent,
      digits: [...el.querySelectorAll<HTMLElement>(".rolling-number__column")].map((c) =>
        c.dataset.digit ?? c.textContent
      )
        .join(""),
    }));
    check(
      roll.text === "999" && roll.digits === "999",
      `data: a pushed value rolls the digits (${JSON.stringify(roll)})`,
    );
    await r.close();

    const k = await open("skeleton");
    // The skeleton reads as a shape against the page's own ground.
    const contrast = await k.$eval(".skeleton", (el) => {
      const lum = (c: string) => {
        const [r, g, b] = (c.match(/[\d.]+/g) ?? []).map(Number);
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      return lum(getComputedStyle(document.body).backgroundColor) - lum(getComputedStyle(el).backgroundColor);
    });
    check(contrast > 10, `data: a skeleton stands out from the page (${contrast.toFixed(1)})`);
    await k.close();
  }
}

async function forcedColours(list: typeof entries): Promise<void> {
  const STATES = [
    ["aria-current", "[aria-current]:not([aria-current='false'])"],
    ["aria-selected", "[aria-selected='true']"],
    ["aria-pressed", "[aria-pressed='true']"],
    ["aria-checked", "[aria-checked='true']:not(input)"],
    ["checked", "input:checked:is([type=checkbox],[type=radio])"],
  ];
  const PAINTS = ".switch, [role=switch], progress, meter, .slider, .spinner, .skeleton, .separator, hr, .rating, " +
    ".badge--dot, .carousel__dot, .progress-ring, .meter, .avatar__status, .timeline__dot, .scroll-progress, " +
    ".split-pane__handle, .color-picker__swatch, .chip, .badge, .kbd";
  const settle = (p: Page) =>
    p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 60)))));
  const colours = async (p: Page, forced: boolean) => {
    await p.emulateMediaFeatures([
      { name: "prefers-reduced-motion", value: "reduce" },
      { name: "prefers-color-scheme", value: "light" },
      { name: "forced-colors", value: forced ? "active" : "none" },
    ]);
    await settle(p);
  };
  /**
   * A screenshot of the element `sel` matches, `pad` px around it, in view.
   * `frame`: of the closest ancestor matching it instead (a control inside
   * an InputGroup shows its focus as the group's ring).
   */
  const shot = async (p: Page, sel: string, pad: number, frame = "") => {
    const box = await p.evaluate(
      (sel, pad, frame) => {
        const found = document.querySelector(sel);
        const el = frame ? found?.closest(frame) ?? found : found;
        if (!el) return null;
        el.scrollIntoView({ behavior: "instant", block: "center" });
        const r = el.getBoundingClientRect();
        const x = Math.max(0, r.x - pad), y = Math.max(0, r.y - pad);
        // Puppeteer's clip is in page coordinates.
        return {
          x: x + scrollX,
          y: y + scrollY,
          width: Math.min(r.width + 2 * pad, innerWidth - x),
          height: Math.min(r.height + 2 * pad, innerHeight - y),
        };
      },
      sel,
      pad,
      frame,
    );
    if (!box || box.width < 2 || box.height < 2) return null;
    await settle(p);
    // In the viewport: a capture beyond it drops the forced-colors emulation.
    return await p.screenshot({ encoding: "base64", clip: box, captureBeyondViewport: false }).catch(() => null);
  };
  /** Distinct colours (4 bits a channel) in a screenshot. */
  const distinct = (p: Page, png: string) =>
    p.evaluate(async (b64) => {
      const img = new Image();
      img.src = "data:image/png;base64," + b64;
      await img.decode();
      const c = document.createElement("canvas");
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const ctx = c.getContext("2d")!;
      ctx.drawImage(img, 0, 0);
      const d = ctx.getImageData(0, 0, c.width, c.height).data;
      const seen = new Set<number>();
      for (let k = 0; k < d.length; k += 4) seen.add((d[k] >> 4) << 8 | (d[k + 1] >> 4) << 4 | (d[k + 2] >> 4));
      return seen.size;
    }, png);

  const lanes: Page[] = [];
  await pool(list, async (entry, _i, worker) => {
    const p = lanes[worker] ??= await (async () => {
      const lane = await isolatedPage(browser);
      await lane.setViewport({ width: 1100, height: 900 });
      // A lane is a background tab: without this, :focus-visible never matches.
      await (await lane.createCDPSession()).send("Emulation.setFocusEmulationEnabled", { enabled: true });
      await lane.evaluateOnNewDocument(() => {
        try {
          localStorage.clear();
        } catch { /* about:blank */ }
      });
      return lane;
    })();
    const file = fileOf(entry.name);
    await colours(p, false);
    await p.goto(`file://${root}/${file}`, { waitUntil: "networkidle0", timeout: 30000 });
    await pause(300);
    // Up to two of each kind (tag + classes) inside the catalogue section.
    const tagged = await p.evaluate(
      (STATES, PAINTS) => {
        const sec = document.querySelector("section[data-catalogue]");
        const states: string[][] = [], paints: string[][] = [], focus: string[][] = [];
        if (!sec) return { states, paints, focus };
        const shown = (el: Element, w = 4, h = 4) => {
          const r = el.getBoundingClientRect();
          return r.width >= w && r.height >= h && getComputedStyle(el).visibility !== "hidden";
        };
        const name = (el: Element) => (el.getAttribute("class") || el.tagName).split(" ").slice(0, 2).join(".");
        const seen = new Map<string, number>();
        for (const [kind, sel] of STATES) {
          for (const el of sec.querySelectorAll<HTMLElement>(sel)) {
            const key = kind + "|" + el.tagName + "|" + [...el.classList].sort().join(".");
            if ((seen.get(key) ?? 0) >= 2) continue;
            // What shows the state: an input's label, else the element.
            const box = el.tagName === "INPUT" ? (el.closest("label") ?? el.parentElement!) : el;
            if (!shown(box)) continue;
            seen.set(key, (seen.get(key) ?? 0) + 1);
            el.dataset.fcState = String(states.length);
            box.dataset.fcBox = String(states.length);
            states.push([kind, name(box)]);
          }
        }
        for (const el of sec.querySelectorAll<HTMLElement>(PAINTS)) {
          const key = el.tagName + "|" + el.className;
          if (seen.has(key) || !shown(el, 4, 2)) continue;
          seen.set(key, 1);
          el.dataset.fcPaint = String(paints.length);
          paints.push([name(el)]);
        }
        const focusable = "a[href], button, input, select, textarea, [tabindex], summary, [contenteditable=true]";
        for (const el of sec.querySelectorAll<HTMLElement>(focusable)) {
          if (el.matches("[tabindex='-1'], :disabled, [type=hidden]")) continue;
          const key = "focus|" + el.tagName + "|" + el.className;
          if (seen.has(key) || !shown(el)) continue;
          seen.set(key, 1);
          el.dataset.fcFocus = String(focus.length);
          focus.push([el.tagName.toLowerCase() + "." + name(el)]);
          if (focus.length >= 30) break;
        }
        return { states, paints, focus };
      },
      STATES,
      PAINTS,
    );

    const flip = (i: number, kind: string) =>
      p.evaluate(
        (i, kind) => {
          const el = document.querySelector<HTMLElement>(`[data-fc-state="${i}"]`);
          if (!el) return;
          if (kind === "checked") (el as HTMLInputElement).checked = !(el as HTMLInputElement).checked;
          else if (kind === "aria-current") {
            if (el.dataset.fcWas) {
              el.setAttribute("aria-current", el.dataset.fcWas);
              delete el.dataset.fcWas;
            } else {
              el.dataset.fcWas = el.getAttribute("aria-current")!;
              el.removeAttribute("aria-current");
            }
          } else el.setAttribute(kind, el.getAttribute(kind) === "true" ? "false" : "true");
        },
        i,
        kind,
      );
    for (const [i, [kind, label]] of tagged.states.entries()) {
      const differs: boolean[] = [];
      for (const forced of [false, true]) {
        await colours(p, forced);
        const set = await shot(p, `[data-fc-box="${i}"]`, 3);
        await flip(i, kind);
        const unset = await shot(p, `[data-fc-box="${i}"]`, 3);
        await flip(i, kind);
        differs.push(!!set && !!unset && set !== unset);
      }
      check(!differs[0] || differs[1], `${file}: forced colours: ${kind} on .${label} looks the same set and unset`);
    }
    for (const [j, [label]] of tagged.paints.entries()) {
      const counts: number[] = [];
      for (const forced of [false, true]) {
        await colours(p, forced);
        const png = await shot(p, `[data-fc-paint="${j}"]`, 3);
        counts.push(png ? await distinct(p, png) : -1);
      }
      check(
        !(counts[0] > 1 && counts[1] === 1),
        `${file}: forced colours: .${label} paints nothing (${counts[0]} colours → ${counts[1]})`,
      );
    }
    const focusShot = async (sel: string, focus: boolean) => {
      await p.evaluate(
        (sel, focus) => {
          const el = document.querySelector<HTMLElement>(sel);
          el?.scrollIntoView({ behavior: "instant", block: "center" });
          if (focus) el?.focus({ focusVisible: true } as FocusOptions);
          else (document.activeElement as HTMLElement | null)?.blur();
        },
        sel,
        focus,
      );
      return await shot(p, sel, 7, ".input-group");
    };
    for (const [k, [label]] of tagged.focus.entries()) {
      const differs: boolean[] = [];
      for (const forced of [false, true]) {
        await colours(p, forced);
        // A key press makes the focus that follows keyboard focus.
        await p.keyboard.press("Shift");
        const blurred = await focusShot(`[data-fc-focus="${k}"]`, false);
        const focused = await focusShot(`[data-fc-focus="${k}"]`, true);
        await focusShot(`[data-fc-focus="${k}"]`, false);
        differs.push(!!blurred && !!focused && blurred !== focused);
      }
      check(!differs[0] || differs[1], `${file}: forced colours: ${label} shows no focus`);
    }
  });
  for (const lane of lanes) await closeIsolated(lane);
}

/**
 * Section 4: right to left. Each check sets dir="rtl" on a component's
 * page and measures what used to stay left to right: a Switch's thumb, the
 * arrows that point the way, an avatar's status dot and a stack's overlap,
 * the bulk bar's room for the select column, a command item's text, the
 * active list item's edge, the required mark's gap.
 */
async function rtlFixes(group: string): Promise<void> {
  const groupOf = (name: string) => entries.find((e) => e.name === name)?.group;
  const at = async (name: string, measure: (p: Page) => Promise<void>) => {
    if (groupOf(name) !== group) return;
    const p = await browser.newPage();
    await p.emulateMediaFeatures([
      { name: "prefers-reduced-motion", value: "reduce" },
      { name: "prefers-color-scheme", value: "light" },
    ]);
    await p.setViewport({ width: 1280, height: 900 });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (rtl): pageerror: ${e}`));
    // file:// pages share one localStorage: start from the defaults.
    await p.evaluateOnNewDocument(() => {
      try {
        localStorage.clear();
      } catch { /* about:blank */ }
    });
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    await p.evaluate(() => document.documentElement.setAttribute("dir", "rtl"));
    // A thumb or an arrow that moves transitions there.
    await pause(400);
    await measure(p).catch((e) => fail(`${group}: right to left, ${name} threw: ${e}`));
    await p.close();
  };
  /**
   * Every matching icon that is drawn is mirrored (scaleX(-1) → a matrix
   * starting -1). One in a hidden subtree has no box and reads "none".
   */
  const mirrored = async (p: Page, name: string, sel: string) => {
    const t = await p.$$eval(
      sel,
      (els) => els.filter((el) => el.getClientRects().length).map((el) => getComputedStyle(el).transform),
    );
    check(
      t.length > 0 && t.every((v) => v.startsWith("matrix(-1,")),
      `${group}: right to left, ${name}'s arrows (${sel}) point the other way (${t.join(" | ") || "none found"})`,
    );
  };

  await at("switch", async (p) => {
    const s = await p.$$eval(".switch", (els) =>
      els.filter((el) => !el.querySelector("input:disabled")).map((el) => {
        const track = el.querySelector(".switch__track")!.getBoundingClientRect();
        const thumb = el.querySelector(".switch__thumb")!.getBoundingClientRect();
        return {
          on: el.querySelector<HTMLInputElement>(".switch__input")!.checked,
          left: Math.round(thumb.left - track.left),
          right: Math.round(track.right - thumb.right),
        };
      }));
    const on = s.filter((x) => x.on), off = s.filter((x) => !x.on);
    check(
      on.length > 0 && off.length > 0 && on.every((x) => x.left >= 0 && x.left < x.right) &&
        off.every((x) => x.right >= 0 && x.right < x.left),
      `${group}: right to left, a Switch's thumb starts on the right and travels left, inside its track (${
        JSON.stringify(s.slice(0, 4))
      })`,
    );
  });
  await at("carousel", (p) => mirrored(p, "Carousel", ".carousel__button > svg"));
  await at("datepicker", (p) => mirrored(p, "DatePicker", ".datepicker__nav > svg"));
  await at("monthpicker", (p) => mirrored(p, "MonthPicker", ".datepicker__nav > svg"));
  await at("lightbox", async (p) => {
    // Its arrows are drawn only while the dialog is open.
    await p.$eval("[data-lightbox]", (el) => (el as HTMLElement).click());
    await pause(400);
    await mirrored(p, "Lightbox", "dialog[open] .lightbox__nav > svg");
  });
  await at(
    "tree",
    (p) => mirrored(p, "Tree", ".tree__item:not([aria-expanded='true']) > .tree__row .tree__toggle svg"),
  );
  await at("avatar", async (p) => {
    const dots = await p.$$eval(".avatar__status", (els) =>
      els.map((el) => {
        const a = el.closest(".avatar")!.getBoundingClientRect(), d = el.getBoundingClientRect();
        return Math.round((d.left + d.right) / 2 - (a.left + a.right) / 2);
      }));
    check(
      dots.length > 0 && dots.every((x) => x < 0),
      `${group}: right to left, an Avatar's status dot sits at its inline end, the left (${dots.join(", ")})`,
    );
    const overlaps = await p.$$eval(".avatar-group", (groups) =>
      groups.flatMap((g) => {
        const boxes = [...g.querySelectorAll(":scope > .avatar")].map((a) => a.getBoundingClientRect());
        return boxes.slice(1).map((b, i) => Math.round(b.right - boxes[i].left));
      }));
    check(
      overlaps.length > 0 && overlaps.every((x) => x > 2),
      `${group}: right to left, each avatar in an AvatarGroup overlaps the one before it (${overlaps.join(", ")})`,
    );
  });
  await at("data-table", async (p) => {
    const pad = await p.$eval(".data-table__bulk", (el) => {
      const cs = getComputedStyle(el);
      return [parseFloat(cs.paddingLeft), parseFloat(cs.paddingRight)];
    });
    check(
      pad[1] > pad[0],
      `${group}: right to left, the bulk bar leaves its room for the select column on the right (padding ${pad})`,
    );
  });
  await at("command", async (p) => {
    const align = await p.$$eval(
      ".command__item",
      (els) => [...new Set(els.map((el) => getComputedStyle(el).textAlign))],
    );
    check(
      align.length > 0 && align.every((a) => a === "start" || a === "right"),
      `${group}: right to left, a Command item's text starts on the right (${align})`,
    );
  });
  await at("list-group", async (p) => {
    const shadow = await p.$eval(".list-group__item--active", (el) => getComputedStyle(el).boxShadow);
    check(
      / -\d/.test(shadow),
      `${group}: right to left, the active ListGroup item's edge is on the right (${shadow})`,
    );
  });
  await at("form-field", async (p) => {
    const m = await p.$eval(".form-field__required", (el) => {
      const cs = getComputedStyle(el);
      return [parseFloat(cs.marginLeft), parseFloat(cs.marginRight)];
    });
    check(
      m[0] === 0 && m[1] > 0,
      `${group}: right to left, a required mark keeps its gap from the label on the right (margins ${m})`,
    );
  });
}

/**
 * Section 4: paper. The dark token blocks are screen-only, so a page
 * printed in dark mode — base or any sample theme, Console included — gets
 * the light palette; charts drawn dark print light labels; the chrome is
 * left off and the content takes the page; `data-print="hide"` wins over a
 * utility's display; a capped table grows.
 */
async function printLayer(group: string): Promise<void> {
  const open = async (name: string, scheme = "light") => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([
      { name: "prefers-reduced-motion", value: "reduce" },
      { name: "prefers-color-scheme", value: scheme },
    ]);
    await p.setViewport({ width: 1280, height: 900 });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (print): pageerror: ${e}`));
    // file:// pages share one localStorage: start from the defaults.
    await p.evaluateOnNewDocument(() => {
      try {
        localStorage.clear();
      } catch { /* about:blank */ }
    });
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    // Switching the theme or the media type starts colour transitions, and
    // a transition advances only with frames: a tab the runner does not
    // paint (CI's lanes) read the colours one switch behind. The check is
    // about which palette applies, so the switch takes effect at once.
    await p.bringToFront();
    await p.addStyleTag({ content: "*, *::before, *::after { transition: none !important; }" });
    return p;
  };
  const textColour = (p: Page) => p.evaluate(() => getComputedStyle(document.body).color);
  const toPaper = async (p: Page) => {
    await p.emulateMediaType("print");
    await pause(300);
  };

  if (group === "data") {
    const p = await open("data-table");
    const light = await textColour(p);
    await p.evaluate(() => {
      document.documentElement.dataset.theme = "dark";
      const probe = document.createElement("div");
      probe.id = "print-probe";
      probe.className = "d-flex";
      probe.dataset.print = "hide";
      probe.textContent = "An app's own toolbar";
      document.getElementById("main-content")!.prepend(probe);
    });
    await pause(300);
    const dark = await textColour(p);
    await toPaper(p);
    const paper = await p.evaluate(() => {
      const display = (sel: string) => {
        const el = document.querySelector(sel);
        return el ? getComputedStyle(el).display : "absent";
      };
      return {
        text: getComputedStyle(document.body).color,
        scheme: getComputedStyle(document.documentElement).colorScheme,
        sidebar: display(".sidebar"),
        probe: display("#print-probe"),
        main: document.getElementById("main-content")!.getBoundingClientRect().width /
          document.documentElement.clientWidth,
        caps: [
          ...document.querySelectorAll(".data-table__scroll--sm, .data-table__scroll--md, .data-table__scroll--lg"),
        ]
          .map((el) => getComputedStyle(el).maxHeight),
      };
    });
    check(
      dark !== light && paper.text === light && paper.scheme === "light",
      `print: a dark page reaches paper in the light palette (screen ${dark}, paper ${paper.text}, light ${light}, color-scheme ${paper.scheme})`,
    );
    check(
      paper.sidebar === "none" && paper.main > 0.85,
      `print: the sidebar is left off and the content takes the page (sidebar ${paper.sidebar}, content ${
        Math.round(paper.main * 100)
      }% wide)`,
    );
    check(
      paper.probe === "none",
      `print: data-print="hide" leaves an element off paper, utilities or not (${paper.probe})`,
    );
    check(
      paper.caps.length > 0 && paper.caps.every((c) => c === "none"),
      `print: a capped DataTable grows to its rows on paper (${paper.caps.join(", ") || "no capped table"})`,
    );
    await p.close();
  }

  if (group === "charts") {
    const p = await open("chart", "dark");
    await p.waitForFunction(() =>
      document.querySelectorAll("[data-chart] .apexcharts-canvas").length ===
        document.querySelectorAll("[data-chart]").length, { timeout: 15000 }).catch(() => {});
    await pause(800);
    await toPaper(p);
    const labels = await p.evaluate(() => {
      const text = getComputedStyle(document.body).color;
      const fills = [...document.querySelectorAll(".apexcharts-xaxis-label, .apexcharts-yaxis-label")]
        .map((el) => getComputedStyle(el).fill);
      return { text, n: fills.length, off: [...new Set(fills.filter((f) => f !== text))] };
    });
    check(
      labels.n > 0 && labels.off.length === 0,
      `print: charts drawn in dark mode print their axis labels in the light palette (text ${labels.text}; ${labels.n} labels, others ${
        labels.off.join(" ")
      })`,
    );
    await p.close();
  }

  if (group === "forms") {
    // Every sample theme, dark on screen, light on paper: dark text on white.
    const p = await open("input");
    for (const theme of ["base", "console", "ledger", "portal", "sunset"]) {
      await p.select("#site-theme-native", theme);
      await pause(400);
      await p.evaluate(() => document.documentElement.dataset.theme = "dark");
      await pause(200);
      await toPaper(p);
      const lum = await p.evaluate(() => {
        const [r, g, b] = getComputedStyle(document.body).color.match(/\d+(\.\d+)?/g)!.map(Number);
        return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
      });
      check(
        lum < 0.35,
        `print: the ${theme} theme prints dark text when the screen is dark (luminance ${lum.toFixed(2)})`,
      );
      await p.emulateMediaType("screen");
      await p.evaluate(() => delete document.documentElement.dataset.theme);
    }
    // The switch persisted the last theme: leave the next page the base.
    await p.select("#site-theme-native", "base");
    await p.evaluate(() => localStorage.clear());
    await p.close();
  }
}

const onlyGroups = (getEnv().CATALOGUE_GROUPS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const wanted = (group: string) => !onlyGroups.length || onlyGroups.includes(group);
/* ------------------------------------------- every component's own page */
// Several component pages at a time, each lane on one isolated tab.
const lanes: Page[] = [];
await pool(entries.filter((entry) => wanted(entry.group)), async (entry, _i, worker) => {
  const page = lanes[worker] ??= await openPage(true);
  const file = fileOf(entry.name);
  await go(page, entry.name);
  const html = await readTextFile(`demo/${file}`);
  if (/ style="/.test(html)) fail(`${file}: markup contains an inline style attribute (CSP §9)`);
  // A second class attribute is silently dropped by the parser: a caller's
  // attrs.class must merge (classAttrs), never follow the component's own.
  const twoClasses = html.match(/<[a-z][a-z0-9-]*\s[^>]*?\bclass="[^"]*"[^>]*?\sclass="[^"]*"/g) ?? [];
  if (twoClasses.length) fail(`${file}: ${twoClasses.length} tag(s) with two class attributes, e.g. ${twoClasses[0]}`);

  const onPage = await page.evaluate(() => ({
    sections: [...document.querySelectorAll("[data-catalogue]")].map((e) => e.getAttribute("data-catalogue")),
    cases: document.querySelectorAll("[data-case]").length,
    emptyCases: [...document.querySelectorAll("[data-case]")].filter((e) =>
      !e.querySelector(".cat-case__body")?.firstElementChild
    ).map((e) => e.getAttribute("data-case")),
    charts: document.querySelectorAll("[data-chart] .apexcharts-canvas").length,
    chartEls: document.querySelectorAll("[data-chart]").length,
    overflow: document.documentElement.scrollWidth - innerWidth,
    bg: getComputedStyle(document.body).backgroundColor,
  }));
  check(
    onPage.sections.join() === entry.name,
    `${file}: catalogue sections ${onPage.sections.join() || "none"}, expected ${entry.name}`,
  );
  check(
    onPage.cases === entry.cases.length,
    `${file}: ${onPage.cases} cases on the page, ${entry.cases.length} catalogued`,
  );
  check(onPage.emptyCases.length === 0, `${file}: empty cases: ${onPage.emptyCases.join(", ")}`);
  check(onPage.charts === onPage.chartEls, `${file}: ${onPage.chartEls - onPage.charts} chart(s) did not draw`);
  check(onPage.overflow <= 0, `${file}: page overflows horizontally by ${onPage.overflow}px`);
  await axePass(page, file);

  await page.screenshot({ path: `${outDir}/${entry.name}-light.png` });
  // The palette once the page's colour transitions have run. The click
  // starts them on the body and on hundreds of other elements (reduced
  // motion shortens each to 0.01ms; it does not remove them), and a
  // running transition reads its start colour until the animation clock
  // ticks, which a lane tab does when it gets to it (#139). Polled on an
  // interval: `raf` polling waits on the same clock.
  await page.emulateMediaFeatures([
    { name: "prefers-color-scheme", value: "light" },
    { name: "prefers-reduced-motion", value: "reduce" },
  ]);
  await page.click("[data-theme-toggle]");
  await page.waitForFunction(() => document.body.getAnimations().length === 0, { polling: 50, timeout: 5000 })
    .catch(() => {});
  // On the heaviest pages a lane tab's clock can lag past that wait (the
  // weekly health run read the light ground twice on data-table, theme
  // already dark): wait for the outcome itself. A ground that never changes
  // still fails below, only later.
  await page.waitForFunction(
    (light) => getComputedStyle(document.body).backgroundColor !== light,
    { polling: 50, timeout: 15000 },
    onPage.bg,
  ).catch(() => {});
  const dark = await page.evaluate(() => ({
    theme: document.documentElement.dataset.theme,
    bg: getComputedStyle(document.body).backgroundColor,
    charts: document.querySelectorAll("[data-chart] .apexcharts-canvas").length,
  }));
  check(
    dark.theme === "dark" && dark.bg !== onPage.bg,
    `${file}: dark toggle did not change the canvas colour (theme ${dark.theme}; ${onPage.bg} → ${dark.bg})`,
  );
  check(dark.charts === onPage.chartEls, `${file}: ${onPage.chartEls - dark.charts} chart(s) lost on the theme switch`);
  await page.screenshot({ path: `${outDir}/${entry.name}-dark.png` });
  await page.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
});
for (const lane of lanes) await closeIsolated(lane);
await forcedColours(entries.filter((entry) => wanted(entry.group)));

/* --------------------------------------------- behaviour, per group */
// One tab, in order: consecutive steps on the same page build on its state.
const page = await openPage();
// Each block moves the one tab to the page that holds what it drives
// (`go`); consecutive steps on the same page keep its state.
for (const group of catalogueGroups) {
  if (!wanted(group.id)) continue;
  await page.goto("about:blank");
  if (group.id === "forms") {
    await go(page, "slider");
    // slider: --slider-pct set by script from the input's value
    const pct = await page.$eval(
      "#concurrency",
      (el) => (el.closest("[data-slider]") as HTMLElement).style.getPropertyValue("--slider-pct"),
    );
    check(pct === "35.48%", `forms: slider --slider-pct synced on load (${pct})`);
    await page.$eval("#concurrency", (el) => {
      (el as HTMLInputElement).value = "1";
      el.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const out = await page.$eval(
      "#concurrency",
      (el) => el.closest("[data-slider]")!.querySelector("[data-slider-output]")?.textContent?.trim(),
    );
    check(out === "1 worker", `forms: slider output pluralises via data-slider-unit (${out})`);

    await go(page, "combobox");
    // combobox keyboard (server-driven case, filtered client-side without the runtime)
    await page.$eval("#reviewer-list", (el) => el.setAttribute("hidden", ""));
    await page.focus("#reviewer");
    await pause();
    check(!(await page.$eval("#reviewer-list", (el) => el.hasAttribute("hidden"))), "forms: combobox opens on focus");
    await page.keyboard.press("ArrowDown");
    const active = await page.$eval("#reviewer-list [role=option][data-active]", (el) => el.id).catch(() => null);
    check(active === "reviewer-opt-0", `forms: ArrowDown activates first option (${active})`);
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await pause();
    const picked = await page.$eval("#reviewer", (el) => (el as HTMLInputElement).value);
    check(picked === "Graham Bell", `forms: Enter picks the active option (${picked})`);
    check(
      await page.$eval("#reviewer-list", (el) => el.hasAttribute("hidden")),
      "forms: combobox closes after picking",
    );

    await go(page, "datepicker");
    // inline date picker: trigger toggles, outside click leaves it open, 7 in-between days
    const dpHidden = () => page.$eval("#period-panel", (el) => el.hasAttribute("hidden"));
    check(!(await dpHidden()), "forms: inline datepicker starts open");
    await page.click("#period [data-datepicker-trigger]");
    await pause();
    check(await dpHidden(), "forms: datepicker trigger closes the panel");
    await page.click("#period [data-datepicker-trigger]");
    await pause();
    check(!(await dpHidden()), "forms: datepicker trigger reopens the panel");
    await page.click("h1");
    await pause();
    check(!(await dpHidden()), "forms: inline datepicker stays open on outside click");
    const inRange = await page.$$eval("#period .datepicker__day--in-range", (els) => els.length);
    check(inRange === 7, `forms: range renders 7 in-between days (${inRange})`);

    await go(page, "segmented");
    // segmented: the thumb follows the checked option
    const thumb = await page.$eval("#cat-seg-md", (el) => ({
      ready: el.hasAttribute("data-segmented-ready"),
      w: (el as HTMLElement).style.getPropertyValue("--segmented-w"),
      x: (el as HTMLElement).style.getPropertyValue("--segmented-x"),
    }));
    check(
      thumb.ready && thumb.w !== "" && thumb.w !== "0px",
      `forms: segmented thumb not placed (${JSON.stringify(thumb)})`,
    );
    // A DOM click: the radio is visually hidden under its label, and a
    // floating panel elsewhere on the page can sit over it in hit-testing.
    await page.$eval("#cat-seg-md-0", (el) => (el as HTMLInputElement).click());
    await pause(400);
    const thumb2 = await page.$eval("#cat-seg-md", (el) => (el as HTMLElement).style.getPropertyValue("--segmented-x"));
    check(thumb2 !== thumb.x, `forms: segmented thumb did not move on change (${thumb.x} → ${thumb2})`);

    await go(page, "select");
    // select: combobox-style UI, native <select> is the value
    const nativeHidden = await page.$eval("#cat-sel-native", (el) => getComputedStyle(el).display === "none");
    check(nativeHidden, "forms: enhanced select still shows the native control");
    // Centre first: Puppeteer's own scroll can park the field under the sticky top bar.
    await page.$eval("#cat-sel", (el) => el.scrollIntoView({ block: "center" }));
    await page.click("#cat-sel");
    await pause();
    await page.click('#cat-sel-list [role=option][data-value="b"]');
    await pause();
    const sel = await page.evaluate(() => ({
      native: (document.getElementById("cat-sel-native") as HTMLSelectElement).value,
      shown: document.getElementById("cat-sel")!.textContent!.trim(),
      closed: document.getElementById("cat-sel-list")!.hasAttribute("hidden"),
    }));
    check(
      sel.native === "b" && sel.shown === "Beta" && sel.closed,
      `forms: select pick did not sync (${JSON.stringify(sel)})`,
    );
    await page.select("#cat-sel-native", "a");
    await pause();
    const back = await page.$eval("#cat-sel", (el) => el.textContent!.trim());
    check(back === "Alpha", `forms: native change did not repaint the select UI (${back})`);

    await go(page, "input");
    // a Select inside an InputGroup: its list must escape the group (no overflow clip)
    await page.$eval(".input-group .select [role=combobox]", (el) => el.scrollIntoView({ block: "center" }));
    await page.click(".input-group .select [role=combobox]");
    await pause();
    const grouped = await page.evaluate(() => {
      const list = document.querySelector(".input-group .select .combobox__list") as HTMLElement;
      const r = list.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + 20, r.top + 20);
      return { hidden: list.hidden, width: r.width, visible: !!hit && list.contains(hit) };
    });
    check(
      !grouped.hidden && grouped.visible && grouped.width >= 150,
      `forms: grouped select list is clipped or missing (${JSON.stringify(grouped)})`,
    );
    await page.keyboard.press("Escape");
    // The caret is part of the control: clicking it opens the list, again closes it.
    await page.click(".input-group .select .combobox__caret");
    await pause();
    const viaCaret = await page.$eval(".input-group .select .combobox__list", (el) => !el.hasAttribute("hidden"));
    check(viaCaret, "forms: clicking the select's caret did not open the list");
    await page.click(".input-group .select .combobox__caret");
    await pause();
    const closedAgain = await page.$eval(".input-group .select .combobox__list", (el) => el.hasAttribute("hidden"));
    check(closedAgain, "forms: clicking the caret again did not close the list");
    await go(page, "select");
    // The field itself toggles too, like a native select (it was open-only,
    // so the caret was the one way to close it), and Tab away closes it.
    const selOpen = () => page.$eval("#cat-sel-list", (el) => !el.hasAttribute("hidden"));
    await page.$eval("#cat-sel", (el) => el.scrollIntoView({ block: "center" }));
    await page.click("#cat-sel");
    await pause();
    const fieldOpens = await selOpen();
    await page.click("#cat-sel");
    await pause();
    const fieldCloses = !(await selOpen());
    await page.click("#cat-sel");
    await pause();
    await page.keyboard.press("Tab");
    await pause();
    const tabCloses = !(await selOpen());
    // A <label for> click is re-dispatched to the input: it toggles too.
    await page.evaluate(() => {
      const label = document.createElement("label");
      label.htmlFor = "cat-sel";
      label.id = "cat-sel-probe-label";
      label.textContent = "Probe";
      document.querySelector("#cat-sel")!.closest("[data-select]")!.before(label);
    });
    await page.click("#cat-sel-probe-label");
    await pause();
    const labelOpens = await selOpen();
    await page.click("#cat-sel-probe-label");
    await pause();
    const labelCloses = !(await selOpen());
    await page.$eval("#cat-sel-probe-label", (el) => el.remove());
    check(
      fieldOpens && fieldCloses && tabCloses && labelOpens && labelCloses,
      `forms: select field/label click or Tab does not toggle the list (${
        JSON.stringify({ fieldOpens, fieldCloses, tabCloses, labelOpens, labelCloses })
      })`,
    );
    // A long Select: capped and scrolling, opens on its pick with focus in
    // the search box, filters as you type, Enter takes the first match.
    await page.$eval("#cat-sel-long", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await page.click("#cat-sel-long");
    await pause();
    const longOpen = await page.evaluate(() => {
      const list = document.getElementById("cat-sel-long-list")!;
      const box = document.getElementById("cat-sel-long-listbox")!;
      const cap = parseFloat(getComputedStyle(list).maxHeight);
      const pick = box.querySelector("[data-value=tokyo]")!.getBoundingClientRect();
      const view = box.getBoundingClientRect();
      const search = document.getElementById("cat-sel-long-search") as HTMLInputElement;
      return {
        capped: cap > 0 && list.getBoundingClientRect().height <= cap + 1,
        scrolls: box.scrollHeight > box.clientHeight,
        pickInView: pick.top >= view.top - 1 && pick.bottom <= view.bottom + 1,
        focus: document.activeElement?.id,
        formless: search.form === null && !search.name,
        role: box.getAttribute("role"),
      };
    });
    await page.keyboard.type("par");
    await pause();
    const filtered = await page.evaluate(() => {
      const opts = [...document.querySelectorAll("#cat-sel-long-listbox [role=option]")] as HTMLElement[];
      return {
        shown: opts.filter((o) => !o.hidden).map((o) => o.getAttribute("data-value")).join(),
        active: document.querySelector("#cat-sel-long-listbox [data-active]")?.getAttribute("data-value"),
      };
    });
    await page.keyboard.press("Enter");
    await pause();
    const longPicked = await page.evaluate(() => ({
      native: (document.getElementById("cat-sel-long-native") as HTMLSelectElement).value,
      text: document.getElementById("cat-sel-long")!.textContent!.trim(),
      closed: document.getElementById("cat-sel-long-list")!.hidden,
      focus: document.activeElement?.id,
    }));
    check(
      longOpen.capped && longOpen.scrolls && longOpen.pickInView && longOpen.focus === "cat-sel-long-search" &&
        longOpen.formless && longOpen.role === "listbox" && filtered.shown === "paris" &&
        filtered.active === "paris" && longPicked.native === "paris" && longPicked.text === "Paris" &&
        longPicked.closed && longPicked.focus === "cat-sel-long",
      `forms: long searchable select (${JSON.stringify({ longOpen, filtered, longPicked })})`,
    );
    // Typing on the closed field starts a search; no match shows emptyText;
    // Escape closes back to the field and the next open starts clean.
    await page.keyboard.type("qq");
    await pause();
    const typedOpen = await page.evaluate(() => ({
      open: !document.getElementById("cat-sel-long-list")!.hidden,
      value: (document.getElementById("cat-sel-long-search") as HTMLInputElement).value,
      empty: (() => {
        const e = document.querySelector("#cat-sel-long-listbox .combobox__empty") as HTMLElement | null;
        return e && !e.hidden ? e.textContent : null;
      })(),
    }));
    await page.keyboard.press("Escape");
    await pause();
    const escaped = await page.evaluate(() => ({
      closed: document.getElementById("cat-sel-long-list")!.hidden,
      focus: document.activeElement?.id,
    }));
    // Opens on Paris (the pick); 12 more rows is well past the visible window.
    for (let i = 0; i < 13; i++) await page.keyboard.press("ArrowDown");
    await pause();
    const walked = await page.evaluate(() => {
      const box = document.getElementById("cat-sel-long-listbox")!;
      const active = box.querySelector("[data-active]") as HTMLElement | null;
      const r = active?.getBoundingClientRect();
      const v = box.getBoundingClientRect();
      return {
        search: (document.getElementById("cat-sel-long-search") as HTMLInputElement).value,
        all: [...box.querySelectorAll("[role=option]:not(.combobox__empty)")].every((o) => !(o as HTMLElement).hidden),
        inView: !!r && r.top >= v.top - 1 && r.bottom <= v.bottom + 1,
        scrolled: box.scrollTop > 0,
        active: active?.getAttribute("data-value"),
      };
    });
    await page.keyboard.press("Escape");
    check(
      typedOpen.open && typedOpen.value === "qq" && typedOpen.empty === "No city matches." && escaped.closed &&
        escaped.focus === "cat-sel-long" && walked.search === "" && walked.all && walked.inView && walked.scrolled &&
        walked.active === "taipei",
      `forms: select type-to-search / Escape / arrow walk (${JSON.stringify({ typedOpen, escaped, walked })})`,
    );
    // searchable: false keeps the native-style type-ahead.
    await page.$eval("#cat-sel-plain", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await page.focus("#cat-sel-plain");
    await page.keyboard.type("b");
    await pause();
    const plainSel = await page.evaluate(() => ({
      search: !!document.querySelector("#cat-sel-plain-list [data-combobox-search]"),
      native: (document.getElementById("cat-sel-plain-native") as HTMLSelectElement).value,
    }));
    check(
      !plainSel.search && plainSel.native === "baghdad",
      `forms: Select({ searchable: false }) (${JSON.stringify(plainSel)})`,
    );

    await go(page, "combobox");
    // A searchable combobox keeps its list open on a click into its input.
    await page.$eval("#reviewer", (el) => el.scrollIntoView({ block: "center" }));
    await page.click("#reviewer");
    await pause();
    await page.click("#reviewer");
    await pause();
    const stays = await page.$eval("#reviewer-list", (el) => !el.hasAttribute("hidden"));
    await page.keyboard.press("Escape");
    check(stays, "forms: a second click in a searchable combobox's input closed its list");

    await go(page, "editor");
    // editor: markdown toolbar wraps the selection; html surface mirrors into the textarea.
    // Scroll first so Puppeteer's click needs no scroll of its own (a scroll between
    // selecting and clicking dropped the selection under Bun once), and wait for the
    // wrap rather than reading the value on the next tick.
    await page.evaluate(() => document.querySelector("#note-editor")?.scrollIntoView({ block: "center" }));
    await pause();
    await page.$eval("#note", (el) => {
      const ta = el as HTMLTextAreaElement;
      ta.focus();
      ta.setSelectionRange(0, 13);
    });
    await page.click('#note-editor [data-editor-cmd="bold"]');
    await page.waitForFunction(
      () => (document.querySelector("#note") as HTMLTextAreaElement).value.startsWith("**"),
      { timeout: 2000 },
    ).catch(() => {});
    const md = await page.$eval("#note", (el) => (el as HTMLTextAreaElement).value);
    check(md.startsWith("**Release notes**"), `forms: markdown bold did not wrap the selection (${md.slice(0, 30)})`);
    await page.click('#note-editor [data-editor-view="preview"]');
    await pause();
    const previewShown = await page.evaluate(() => ({
      panel: !document.querySelector("#note-editor [data-editor-preview-panel]")!.hasAttribute("hidden"),
      source: getComputedStyle(document.getElementById("note")!).display === "none",
    }));
    check(
      previewShown.panel && previewShown.source,
      `forms: preview view did not swap in (${JSON.stringify(previewShown)})`,
    );
    await page.click('#note-editor [data-editor-view="write"]');
    const surfaceHtml = await page.$eval("#bio-editor [data-editor-surface]", (el) => el.innerHTML);
    check(
      surfaceHtml.includes("<strong>world</strong>"),
      `forms: html editor surface did not load the value (${surfaceHtml})`,
    );
    await page.click("#bio-editor [data-editor-surface]");
    await page.keyboard.press("End");
    await page.keyboard.type("!");
    const mirrored = await page.$eval("#bio", (el) => (el as HTMLTextAreaElement).value);
    // The caret at End sits inside the <strong>, so the "!" lands in it — what matters is the mirror.
    check(mirrored.includes("world!"), `forms: html editor did not mirror into the textarea (${mirrored})`);
    // Block formats toggle: heading on, heading off returns to a paragraph.
    await page.click('#bio-editor [data-editor-cmd="heading"]');
    const h2 = await page.$eval("#bio", (el) => (el as HTMLTextAreaElement).value);
    check(/<h2>/.test(h2), `forms: html heading did not apply (${h2})`);
    const pressed = await page.$eval(
      '#bio-editor [data-editor-cmd="heading"]',
      (el) => el.getAttribute("aria-pressed"),
    );
    check(pressed === "true", `forms: heading button does not reflect the block (${pressed})`);
    await page.click('#bio-editor [data-editor-cmd="heading"]');
    const p2 = await page.$eval("#bio", (el) => (el as HTMLTextAreaElement).value);
    check(!/<h2>/.test(p2) && /<p>/.test(p2), `forms: html heading did not toggle off (${p2})`);
    // Markdown prefixes toggle too.
    await page.$eval("#note", (el) => {
      const ta = el as HTMLTextAreaElement;
      ta.focus();
      ta.setSelectionRange(0, 0);
    });
    await page.click('#note-editor [data-editor-cmd="heading"]');
    let first = await page.$eval("#note", (el) => (el as HTMLTextAreaElement).value.split("\n")[0]);
    check(first.startsWith("## "), `forms: markdown heading prefix missing (${first})`);
    await page.click('#note-editor [data-editor-cmd="heading"]');
    first = await page.$eval("#note", (el) => (el as HTMLTextAreaElement).value.split("\n")[0]);
    check(!first.startsWith("## "), `forms: markdown heading did not toggle off (${first})`);

    // The editor's dropdowns are the kit's Select. Block style: a pick in its list formats the
    // block, and the closed field follows the caret when a tool changes the block (select:refresh).
    {
      const label = (value: string) =>
        page.$eval(`#bio-level-list [data-value="${value}"] .combobox__option-label`, (el) => el.textContent!.trim());
      const shown = () => page.$eval("#bio-level [data-select-text]", (el) => el.textContent!.trim());
      await page.click("#bio-editor [data-editor-surface]");
      await page.keyboard.press("End");
      await pause();
      const atStart = await shown();
      await page.click("#bio-level");
      await pause();
      await page.click('#bio-level-list [role="option"][data-value="h3"]');
      await pause();
      const picked = await page.$eval("#bio", (el) => (el as HTMLTextAreaElement).value);
      const afterPick = await shown();
      await page.click('#bio-editor [data-editor-cmd="heading"]');
      await pause();
      const afterTool = await shown();
      await page.click('#bio-editor [data-editor-cmd="heading"]');
      await pause();
      const back = await shown();
      check(
        atStart === await label("p") && /<h3>/.test(picked) && afterPick === await label("h3") &&
          afterTool === await label("h2") && back === await label("p"),
        `forms: editor block style through the kit Select (${
          JSON.stringify({ atStart, picked, afterPick, afterTool, back })
        })`,
      );

      // Code block language: the dialog focuses the Select's button, Escape closes an open list
      // before the dialog, and the pick lands on the inserted block.
      await page.click('#bio-editor [data-editor-cmd="codeblock"]');
      await pause();
      const focused = await page.evaluate(() => document.activeElement?.id);
      await page.click("#bio-lang");
      await pause();
      await page.keyboard.press("Escape");
      await pause();
      const afterEscape = await page.evaluate(() => ({
        list: !document.querySelector("#bio-lang-list")!.hasAttribute("hidden"),
        dialog: !document.querySelector("#bio-editor [data-editor-popover]")!.hasAttribute("hidden"),
      }));
      await page.click("#bio-lang");
      await pause();
      await page.click('#bio-lang-list [role="option"][data-value="ts"]');
      await pause();
      const dialogOpen = await page.$eval("#bio-editor [data-editor-popover]", (el) => !el.hasAttribute("hidden"));
      await page.click("#bio-editor [data-editor-dialog-ok]");
      await pause();
      const code = await page.$eval("#bio", (el) => (el as HTMLTextAreaElement).value);
      check(
        focused === "bio-lang" && !afterEscape.list && afterEscape.dialog && dialogOpen &&
          /language-ts/.test(code),
        `forms: editor code language through the kit Select (${
          JSON.stringify({ focused, afterEscape, dialogOpen, code })
        })`,
      );
    }

    await go(page, "dropzone");
    // dropzone progress is a native <progress>
    const progressVal = await page.$eval("progress.dropzone__bar", (el) => (el as HTMLProgressElement).value);
    check(progressVal === 40, `forms: dropzone bar is a native <progress> (${progressVal})`);

    // Upload progress: on submit of the upload form, dropzone.js renders a
    // pending row per picked file, fills it from rAPId's rapid:progress
    // (simulated here — the static page has no runtime) and marks it
    // failed on rapid:error. The submit itself is vetoed by the test.
    const samplePath = `${outDir}/sample-upload.txt`;
    await writeTextFile(samplePath, "hello, dropzone\n");
    const picker = await page.$("#cat-dz-1 input[type=file]");
    await picker!.uploadFile(samplePath);
    await page.evaluate(() => {
      document.addEventListener("submit", (e) => e.preventDefault());
      (document.querySelector("#cat-dz-form") as HTMLFormElement).requestSubmit();
    });
    await pause();
    const pending = await page.evaluate(() => {
      const row = document.querySelector("#cat-dz-1 .dropzone__file--pending");
      return {
        name: row?.querySelector(".dropzone__file-name")?.textContent,
        indeterminate: row?.querySelector("progress")?.hasAttribute("value") === false,
      };
    });
    check(
      pending.name === "sample-upload.txt" && pending.indeterminate,
      `forms: submit renders a pending upload row (${JSON.stringify(pending)})`,
    );
    const progressed = await page.evaluate(() => {
      const form = document.querySelector("#cat-dz-form")!;
      const url = form.getAttribute("data-action");
      form.dispatchEvent(new CustomEvent("rapid:progress", { bubbles: true, detail: { url, loaded: 30, total: 120 } }));
      return (document.querySelector("#cat-dz-1 .dropzone__file--pending progress") as HTMLProgressElement).value;
    });
    check(progressed === 25, `forms: rapid:progress fills the pending row's bar (${progressed})`);
    const failed = await page.evaluate(() => {
      // What rAPId's runtime really sends: on the swap target, a status
      // and a body, no url (the script used to wait for a url that never came).
      document.querySelector("#cat-dz-1")!.dispatchEvent(
        new CustomEvent("rapid:error", { bubbles: true, detail: { status: 500, body: "" } }),
      );
      const row = document.querySelector("#cat-dz-1 .dropzone__file--error");
      return { error: row?.querySelector(".dropzone__file-error")?.textContent, bar: !!row?.querySelector("progress") };
    });
    check(
      failed.error === "Upload failed" && !failed.bar,
      `forms: rapid:error marks the row (${JSON.stringify(failed)})`,
    );

    await go(page, "form");
    // Client-side validation (Form({ validate: true }) + form.js): the
    // browser bubble is replaced by inline messages, an invalid submit is
    // stopped before it can leave the page, the first invalid field gets
    // focus, and fixing a field clears its message live.
    await page.evaluate(() => document.querySelector("#cat-validate")?.scrollIntoView({ block: "center" }));
    await pause();
    check(
      await page.$eval("#cat-validate", (f) => f.hasAttribute("novalidate")),
      "forms: validate form sets novalidate",
    );
    await page.evaluate(() => {
      (globalThis as unknown as { __submits: number }).__submits = 0;
      document.addEventListener("submit", () => {
        (globalThis as unknown as { __submits: number }).__submits++;
      });
      (document.querySelector("#cat-validate button[type=submit]") as HTMLButtonElement).click();
    });
    await pause();
    const invalid = await page.evaluate(() => ({
      submits: (globalThis as unknown as { __submits: number }).__submits,
      url: location.search,
      errors: [...document.querySelectorAll("#cat-validate .form-field__error")].map((e) => e.textContent),
      focused: document.activeElement?.id,
      emailInvalid: document.querySelector("#cv-email")?.getAttribute("aria-invalid"),
      describedBy: document.querySelector("#cv-email")?.getAttribute("aria-describedby"),
    }));
    check(
      invalid.submits === 0 && invalid.url === "",
      `forms: invalid submit was stopped (${JSON.stringify(invalid)})`,
    );
    check(
      invalid.errors.includes("An email address is required.") && invalid.errors.includes("At least one seat."),
      `forms: custom messages rendered inline (${invalid.errors})`,
    );
    check(invalid.focused === "cv-email", `forms: first invalid field focused (${invalid.focused})`);
    check(
      invalid.emailInvalid === "true" && invalid.describedBy === "cv-email-error",
      `forms: invalid field wired for a11y (${invalid.emailInvalid}, ${invalid.describedBy})`,
    );
    await page.type("#cv-email", "ada@acme.com");
    await pause();
    const emailFixed = await page.evaluate(() => ({
      error: document.querySelector("#cv-email ~ .form-field__error")?.textContent ?? null,
      invalid: document.querySelector("#cv-email")?.getAttribute("aria-invalid"),
    }));
    check(
      emailFixed.error === null && emailFixed.invalid === null,
      `forms: fixing a field clears its message live (${JSON.stringify(emailFixed)})`,
    );
    await page.type("#cv-handle", "Ab");
    await page.$eval("#cv-handle", (el) => (el as HTMLInputElement).blur());
    await pause();
    const handle = await page.$eval(
      "#cv-handle",
      (el) => el.parentElement!.querySelector(".form-field__error")?.textContent ?? null,
    );
    check(
      handle === "At least 3 characters." || handle === "Lowercase letters, digits and dashes only.",
      `forms: pattern/minLength message on blur (${handle})`,
    );

    // Password: strength bar levels, strength floor, Show/Hide, confirm match.
    const level = () =>
      page.$eval("#cv-password", (el) => el.closest("[data-password]")!.getAttribute("data-strength-level"));
    check((await level()) === "0", "forms: strength bar hidden while empty");
    await page.type("#cv-password", "password");
    await pause();
    const weak = await page.evaluate(() => ({
      level: document.querySelector("#cv-password")!.closest("[data-password]")!.getAttribute("data-strength-level"),
      label: document.querySelector("#cv-password")!.closest("[data-password]")!.querySelector("[data-password-label]")
        ?.textContent,
      barHidden: (document.querySelector("#cv-password")!.closest("[data-password]")!.querySelector(
        "[data-password-strength]",
      ) as HTMLElement).hidden,
    }));
    check(
      weak.level === "1" && weak.label === "Too weak" && !weak.barHidden,
      `forms: a common password scores Too weak (${JSON.stringify(weak)})`,
    );
    await page.$eval("#cv-password", (el) => (el as HTMLInputElement).blur());
    await pause();
    const weakMsg = await page.$eval(
      "#cv-password",
      (el) => el.closest(".form-field")!.querySelector(".form-field__error")?.textContent ?? null,
    );
    check(
      weakMsg === "Use at least 12 characters." || weakMsg === "Choose a stronger password.",
      `forms: a weak password is reported inline (${weakMsg})`,
    );
    await page.$eval("#cv-password", (el) => {
      (el as HTMLInputElement).value = "";
    });
    await page.type("#cv-password", "Correct-Horse-Battery-9");
    await pause();
    const strong = await page.evaluate(() => ({
      level: document.querySelector("#cv-password")!.closest("[data-password]")!.getAttribute("data-strength-level"),
      error: document.querySelector("#cv-password")!.closest(".form-field")!.querySelector(".form-field__error")
        ?.textContent ?? null,
    }));
    check(
      strong.level === "4" && strong.error === null,
      `forms: a strong password clears the floor (${JSON.stringify(strong)})`,
    );
    await page.click('[data-password-reveal][aria-controls="cv-password"]');
    await pause();
    const reveal = await page.evaluate(() => ({
      type: (document.querySelector("#cv-password") as HTMLInputElement).type,
      pressed: document.querySelector('[data-password-reveal][aria-controls="cv-password"]')?.getAttribute(
        "aria-pressed",
      ),
      label: document.querySelector('[data-password-reveal][aria-controls="cv-password"] [data-password-reveal-label]')
        ?.textContent,
    }));
    check(
      reveal.type === "text" && reveal.pressed === "true" && reveal.label === "Hide",
      `forms: Show/Hide toggle (${JSON.stringify(reveal)})`,
    );
    await page.click('[data-password-reveal][aria-controls="cv-password"]');
    await page.type("#cv-confirm", "Correct-Horse-Battery-8");
    await page.$eval("#cv-confirm", (el) => (el as HTMLInputElement).blur());
    await pause();
    const mismatch = await page.$eval(
      "#cv-confirm",
      (el) => el.closest(".form-field")!.querySelector(".form-field__error")?.textContent ?? null,
    );
    check(mismatch === "The passwords do not match.", `forms: confirm mismatch reported (${mismatch})`);
    await page.$eval("#cv-confirm", (el) => {
      (el as HTMLInputElement).value = "Correct-Horse-Battery-";
    });
    await page.type("#cv-confirm", "9");
    await pause();
    const matched = await page.$eval(
      "#cv-confirm",
      (el) => el.closest(".form-field")!.querySelector(".form-field__error")?.textContent ?? null,
    );
    check(matched === null, `forms: confirm clears when it matches (${matched})`);
    // Editing the source password re-checks a touched confirm field.
    await page.type("#cv-password", "x");
    await pause();
    const drifted = await page.$eval(
      "#cv-confirm",
      (el) => el.closest(".form-field")!.querySelector(".form-field__error")?.textContent ?? null,
    );
    check(
      drifted === "The passwords do not match.",
      `forms: changing the password re-checks the confirm field (${drifted})`,
    );
    await go(page, "input");
    check(
      await page.$eval("#cat-pw-3", (el) => el.closest("[data-password]")!.getAttribute("data-strength-level")) !== "0",
      "forms: a prefilled password is scored on load",
    );

    // Composite fields post two parts each; the sugar is markup + attributes.
    const composites = await page.evaluate(() => {
      const q = (sel: string) => document.querySelector(sel);
      return {
        emailLocal: (q("#cat-em-1") as HTMLInputElement)?.value,
        emailDomain: (q('[name="email-domain"]') as HTMLSelectElement)?.value,
        emailFixed: !!q("#cat-em-2")?.closest(".input-group")?.querySelector(
          'input[type=hidden][name="email-domain"][value="acme.com"]',
        ),
        telCountry: (q('[name="phone-country"]') as HTMLSelectElement)?.value,
        telNumber: (q("#cat-tel-1") as HTMLInputElement)?.value,
        urlScheme: (q('[name="website-scheme"]') as HTMLInputElement)?.value,
        urlRest: (q("#cat-url-1") as HTMLInputElement)?.value,
        prefix: q("#cat-px-1")?.closest(".input-group")?.querySelector(".input-group__addon")?.textContent?.trim(),
        decimal: q("#cat-px-1")?.getAttribute("inputmode"),
      };
    });
    check(
      composites.emailLocal === "ada" && composites.emailDomain === "acme.io" && composites.emailFixed,
      `forms: email domains split the value and fix a single domain (${JSON.stringify(composites)})`,
    );
    check(
      composites.telCountry === "+44" && composites.telNumber === "20 7946 0958",
      `forms: tel countries split the value (${JSON.stringify(composites)})`,
    );
    check(
      composites.urlScheme === "https://" && composites.urlRest === "acme.com/team",
      `forms: url scheme split the value (${JSON.stringify(composites)})`,
    );
    const flagged = await page.evaluate(() => {
      const root = document.querySelector("#cat-tel-2")!.closest("[data-tel-countries]")!;
      const field = root.querySelector("[data-select-lead] svg");
      const option = root.querySelector('[role="option"] .combobox__option-lead svg');
      return { field: !!field, option: !!option, rects: field?.querySelectorAll("rect").length ?? 0 };
    });
    check(
      flagged.field && flagged.option && flagged.rects > 1,
      `forms: a country flag shows in the list and the closed field (${JSON.stringify(flagged)})`,
    );
    check(
      composites.prefix === "$" && composites.decimal === "decimal",
      `forms: prefix addon + decimal keyboard (${JSON.stringify(composites)})`,
    );

    // Counter, clear, autosize, caps lock, guard.
    const counter = () => page.$eval('[data-counter-for="cat-cnt-1"]', (el) => el.textContent);
    check((await counter()) === "21 / 40", `forms: counter initialised from the value (${await counter()})`);
    await page.type("#cat-cnt-1", " for Northwind Ltd");
    await pause();
    const near = await page.$eval(
      '[data-counter-for="cat-cnt-1"]',
      (el) => `${el.textContent}|${el.classList.contains("input__counter--near")}`,
    );
    check(near === "39 / 40|true", `forms: counter follows typing and warns near the limit (${near})`);
    const clearBefore = await page.$eval(
      '[data-input-clear-button][aria-controls="cat-srch-1"]',
      (b) => (b as HTMLElement).hidden,
    );
    await page.click('[data-input-clear-button][aria-controls="cat-srch-1"]');
    await pause();
    const cleared = await page.evaluate(() => ({
      value: (document.querySelector("#cat-srch-1") as HTMLInputElement).value,
      hidden: (document.querySelector('[data-input-clear-button][aria-controls="cat-srch-1"]') as HTMLElement).hidden,
      focused: document.activeElement?.id,
      none: !document.querySelector("#cat-srch-2")?.closest("[data-input-clear]"),
    }));
    check(
      !clearBefore && cleared.value === "" && cleared.hidden && cleared.focused === "cat-srch-1" && cleared.none,
      `forms: search clear button (${JSON.stringify(cleared)})`,
    );
    await go(page, "textarea");
    const h0 = await page.$eval("#cat-ta-auto", (el) => el.getBoundingClientRect().height);
    await page.type("#cat-ta-auto", "one\ntwo\nthree\nfour\nfive\nsix");
    await pause();
    const h1 = await page.$eval("#cat-ta-auto", (el) => el.getBoundingClientRect().height);
    check(h1 > h0 + 30, `forms: autosize textarea grows (${h0} → ${h1})`);
    await go(page, "form");
    await page.focus("#cv-password");
    const caps = await page.evaluate(() => {
      const input = document.querySelector("#cv-password")!;
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "a", modifierCapsLock: true, bubbles: true }));
      const on = !(input.closest("[data-password]")!.querySelector("[data-password-caps]") as HTMLElement).hidden;
      input.dispatchEvent(new KeyboardEvent("keyup", { key: "a", modifierCapsLock: false, bubbles: true }));
      const off = (input.closest("[data-password]")!.querySelector("[data-password-caps]") as HTMLElement).hidden;
      return { on, off };
    });
    check(caps.on && caps.off, `forms: Caps Lock notice follows the modifier (${JSON.stringify(caps)})`);
    await go(page, "input");
    await page.type("#inv-email", "grace");
    await pause();
    const dirty = await page.$eval("#cat-invite", (f) => f.hasAttribute("data-dirty") && f.hasAttribute("data-guard"));
    check(dirty, "forms: a guarded form marks itself dirty on input");

    await go(page, "card-fields");
    // Card fields: grouping, brand → CVC length, expiry, luhn.
    await page.type("#card-number", "378282246310005");
    await pause();
    const amex = await page.evaluate(() => ({
      value: (document.querySelector("#card-number") as HTMLInputElement).value,
      brand: document.querySelector("#card-number")!.closest("[data-card-fields]")!.getAttribute("data-brand"),
      label: document.querySelector("#card-number")!.closest("[data-card-fields]")!.querySelector("[data-card-brand]")
        ?.textContent,
      cvcMax: document.querySelector("#card-cvc")?.getAttribute("maxlength"),
      luhnOk: (document.querySelector("#card-number") as HTMLInputElement).validity.valid,
    }));
    check(
      amex.value === "3782 822463 10005" && amex.brand === "amex" && amex.label === "Amex" && amex.cvcMax === "4" &&
        amex.luhnOk,
      `forms: Amex grouping, brand and CVC length (${JSON.stringify(amex)})`,
    );
    await page.$eval("#card-number", (el) => {
      (el as HTMLInputElement).value = "";
    });
    await page.type("#card-number", "4242424242424241");
    await page.$eval("#card-number", (el) => (el as HTMLInputElement).blur());
    await pause();
    const luhn = await page.evaluate(() => ({
      value: (document.querySelector("#card-number") as HTMLInputElement).value,
      brand: document.querySelector("#card-number")!.closest("[data-card-fields]")!.getAttribute("data-brand"),
      cvcMax: document.querySelector("#card-cvc")?.getAttribute("maxlength"),
      error: document.querySelector("#card-number")!.closest(".form-field")!.querySelector(".form-field__error")
        ?.textContent ?? null,
    }));
    check(
      luhn.value === "4242 4242 4242 4241" && luhn.brand === "visa" && luhn.cvcMax === "3" &&
        luhn.error === "Check the card number.",
      `forms: Visa grouping and the Luhn message (${JSON.stringify(luhn)})`,
    );
    await page.type("#card-expiry", "1223");
    await page.$eval("#card-expiry", (el) => (el as HTMLInputElement).blur());
    await pause();
    const expiry = await page.evaluate(() => ({
      value: (document.querySelector("#card-expiry") as HTMLInputElement).value,
      error: document.querySelector("#card-expiry")!.closest(".form-field")!.querySelector(".form-field__error")
        ?.textContent ?? null,
    }));
    check(
      expiry.value === "12/23" && expiry.error === "This card has expired.",
      `forms: expiry slash + past date (${JSON.stringify(expiry)})`,
    );
    check(
      (await page.$$eval(
        "#stored-number, #stored-expiry, #stored-name, #stored-cvc",
        (els) => els.map((e) => e.id).join(),
      )) === "stored-number,stored-expiry",
      "forms: CardFields renders only the parts asked for",
    );

    await go(page, "otp");
    // one-time code
    const carrierHidden = await page.$eval(
      "#otp-sms-value",
      (el) => el.getAttribute("tabindex") === "-1" && el.getAttribute("aria-hidden") === "true",
    );
    check(carrierHidden, "forms: otp carrier input is out of the tab order once enhanced");
    await page.click("#otp-sms-1");
    await page.keyboard.type("12");
    let otpActive = await page.evaluate(() => document.activeElement?.id);
    check(otpActive === "otp-sms-3", `forms: typing two digits advanced focus to cell 3 (${otpActive})`);
    await page.keyboard.type("x9");
    let carrier = await page.$eval("#otp-sms-value", (el) => (el as HTMLInputElement).value);
    check(carrier === "129", `forms: numeric mode drops letters; carrier holds "${carrier}"`);
    await page.keyboard.press("Backspace");
    otpActive = await page.evaluate(() => document.activeElement?.id);
    carrier = await page.$eval("#otp-sms-value", (el) => (el as HTMLInputElement).value);
    check(
      otpActive === "otp-sms-3" && carrier === "12",
      `forms: Backspace walks back and clears (focus ${otpActive}, value "${carrier}")`,
    );
    let completed = false;
    await page.exposeFunction("__otpDone", () => completed = true);
    await page.evaluate(() =>
      document.querySelector("#otp-sms-value")!.closest("[data-otp]")!.addEventListener(
        "otp:complete",
        () => (globalThis as unknown as { __otpDone: () => void }).__otpDone(),
      )
    );
    await page.$eval("#otp-sms-1", (el) => {
      (el as HTMLInputElement).value = "987654";
      el.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await pause();
    carrier = await page.$eval("#otp-sms-value", (el) => (el as HTMLInputElement).value);
    check(carrier === "987654", `forms: autofill/paste spread across cells (carrier "${carrier}")`);
    check(completed, "forms: otp:complete fired when every cell filled");
    const prefilled = await page.$$eval(
      "#otp-err-1, #otp-err-2, #otp-err-3, #otp-err-4, #otp-err-5",
      (els) => els.map((e) => (e as HTMLInputElement).value).join(""),
    );
    check(prefilled === "48213", `forms: prefilled value mirrored into cells (${prefilled})`);
    const described = await page.$eval(
      "#otp-err-1",
      (el) => el.getAttribute("aria-describedby") === "otp-err-error" && el.getAttribute("aria-invalid") === "true",
    );
    check(described, "forms: error state wires aria-invalid + aria-describedby on the cells");

    await go(page, "select");
    // select: the tick follows a pick (it stayed on the server-rendered option)
    await page.click("#cat-sel");
    await page.click("#cat-sel-list [data-value=b]");
    await page.click("#cat-sel");
    const ticks = await page.$$eval(
      "#cat-sel-list [role=option]",
      (els) =>
        els.map((e) =>
          `${e.getAttribute("data-value")}:${getComputedStyle(e.querySelector(".combobox__check")!).visibility}`
        )
          .join(),
    );
    check(ticks === "a:hidden,b:visible", `forms: select tick moves with the pick (${ticks})`);
    await page.keyboard.press("Escape");

    await go(page, "timepicker");
    // time picker
    const value = (sel: string) => page.$eval(sel, (el) => (el as HTMLInputElement).value);
    const focused = () => page.evaluate(() => document.activeElement?.id);
    const carrierState = await page.$eval("#tp-basic-value", (el) => {
      const i = el as HTMLInputElement;
      return `${i.type}|${i.name}|${i.value}`;
    });
    check(carrierState === "hidden|at|09:30", `forms: timepicker value input enhanced to hidden (${carrierState})`);
    await page.click("#tp-basic");
    await page.keyboard.type("14");
    check((await focused()) === "tp-basic-minute", "forms: timepicker hours complete → focus jumps to minutes");
    await page.keyboard.type("05");
    check((await value("#tp-basic-value")) === "14:05", "forms: typed 14 05 posts 14:05");
    await page.keyboard.press("ArrowUp");
    check((await value("#tp-basic-value")) === "14:06", "forms: ArrowUp steps the minutes");
    await page.keyboard.press("PageUp");
    check((await value("#tp-basic-value")) === "14:21", "forms: PageUp moves by the slot step");
    await page.keyboard.down("Alt");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.up("Alt");
    const listState = await page.$eval("#tp-basic-list", (el) => ({
      open: !(el as HTMLElement).hidden,
      focused: document.activeElement === el,
      active: el.getAttribute("aria-activedescendant"),
    }));
    check(
      listState.open && listState.focused && listState.active === "tp-basic-slot-1430",
      `forms: Alt+ArrowDown opens the slots at the next one (${JSON.stringify(listState)})`,
    );
    await page.keyboard.type("9");
    const jumped = await page.$eval("#tp-basic-list", (el) => el.getAttribute("aria-activedescendant"));
    check(jumped === "tp-basic-slot-0900", `forms: typing 9 in the slots jumps to 09:00 (${jumped})`);
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await pause();
    const afterPick = {
      value: await value("#tp-basic-value"),
      focus: await focused(),
      hidden: await page.$eval("#tp-basic-list", (el) => (el as HTMLElement).hidden),
      ticked: await page.$$eval(
        "#tp-basic-list [role=option]",
        (els) =>
          els.filter((e) => getComputedStyle(e.querySelector(".timepicker__check")!).visibility === "visible").map((
            e,
          ) => e.getAttribute("data-value")).join(),
      ),
    };
    check(
      afterPick.value === "09:15" && afterPick.focus === "tp-basic" && afterPick.hidden && afterPick.ticked === "09:15",
      `forms: Enter picks the slot, closes, returns focus, moves the tick (${JSON.stringify(afterPick)})`,
    );
    await page.click("[aria-controls=tp-bounds-list]");
    const bounded = await page.$$eval(
      "#tp-bounds-list .timepicker__slot:not([hidden])",
      (els) => `${els.length}|${els[0]?.getAttribute("data-value")}|${els.at(-1)?.getAttribute("data-value")}`,
    );
    check(bounded === "18|09:00|17:30", `forms: slots honour min/max/step (${bounded})`);
    await page.keyboard.press("Escape");
    check((await focused()) === "tp-bounds", "forms: Escape closes the slots and returns focus");

    const tpError = () => page.$eval("#tp-form", (f) => f.querySelector(".form-field__error")?.textContent ?? null);
    await page.click("#tp-form button[type=submit]");
    await pause();
    check((await tpError()) === "Pick a pickup time.", `forms: required time reported on submit (${await tpError()})`);
    check((await focused()) === "tp-req", "forms: submit focuses the time picker's hours");
    await page.keyboard.type("0730");
    await page.click("h1");
    await pause(400);
    check(
      (await tpError()) === "Pick 08:00 or later.",
      `forms: min reported on leaving the control (${await tpError()})`,
    );
    const frame = await page.$eval("#tp-form .timepicker__field", (el) => getComputedStyle(el).borderColor);
    const danger = await page.$eval("#tp-form .form-field__error", (el) => getComputedStyle(el).color);
    check(frame === danger, `forms: invalid time paints the frame (${frame} vs ${danger})`);
    await page.click("#tp-req");
    await page.keyboard.type("09");
    await pause();
    check((await tpError()) === null, `forms: fixing the hour clears the error (${await tpError()})`);

    await go(page, "datetimepicker");
    // date-time picker
    const dateField = await page.$eval("#dtp-basic [data-datepicker-start]", (el) => (el as HTMLInputElement).type);
    check(dateField === "hidden", `forms: client-mode date field enhanced to hidden (${dateField})`);
    const whole = () => value("#dtp-basic [data-datetime-value]");
    check((await whole()) === "2026-09-20T09:00:00Z", `forms: datetime posts one UTC instant (${await whole()})`);
    await page.click("#dtp-basic [data-datetime-preset]");
    const preset = [
      await whole(),
      await value("#dtp-basic-time-value"),
      await page.$eval("#dtp-basic [data-datepicker-label]", (e) => e.textContent),
    ].join("|");
    check(
      preset === "2026-09-15T09:00:00Z|09:00|15 Sep 2026",
      `forms: "Tomorrow 09:00" preset sets both halves (${preset})`,
    );
    await (await page.$$("#dtp-basic [data-datetime-preset]"))[2].click();
    check((await whole()) === "2026-09-30T23:59:00Z", `forms: "End of month" preset (${await whole()})`);
    await page.click("#dtp-basic [data-datepicker-trigger]");
    await page.click("#dtp-basic [data-day='2026-09-14']");
    const minDay = await page.$eval(
      "#dtp-basic-time",
      (e) => e.closest("[data-timepicker]")!.getAttribute("data-timepicker-min"),
    );
    check(minDay === "08:30", `forms: on the first allowed day the time takes the bound's minimum (${minDay})`);
    await page.click("#dtp-form button[type=submit]");
    await pause();
    const dtpError = await page.$eval("#dtp-form", (f) => f.querySelector(".form-field__error")?.textContent);
    check(dtpError === "Pick a date.", `forms: required datetime asks for the date first (${dtpError})`);

    // local mode, in a zone with a half-hour offset
    {
      const local = await browser.newPage();
      await local.emulateTimezone("Asia/Kolkata");
      await local.goto(`file://${root}/${fileOf("datetimepicker")}`, { waitUntil: "load" });
      await pause();
      const read = () =>
        local.evaluate(() => ({
          whole: (document.querySelector("#dtp-local [data-datetime-value]") as HTMLInputElement).value,
          date: (document.querySelector("#dtp-local [data-datepicker-start]") as HTMLInputElement).value,
          time: (document.querySelector("#dtp-local-time-value") as HTMLInputElement).value,
          zone: document.querySelector("#dtp-local .timepicker__zone")?.textContent,
        }));
      const before = await read();
      check(
        before.whole === "2026-09-14T23:30:00Z" && before.date === "2026-09-15" && before.time === "05:00" &&
          before.zone === "GMT+5:30",
        `forms: local mode shows the viewer's wall time and zone (${JSON.stringify(before)})`,
      );
      await local.click("#dtp-local-time-minute");
      await local.keyboard.type("45");
      const after = await read();
      check(after.whole === "2026-09-15T00:15:00Z", `forms: local edits post UTC (${after.whole})`);
      await local.close();
    }

    // no JS: the native time input is the control
    {
      const plain = await browser.newPage();
      await plain.setJavaScriptEnabled(false);
      await plain.goto(`file://${root}/${fileOf("timepicker")}`, { waitUntil: "load" });
      const native = await plain.$eval("#tp-basic-value", (el) => {
        const i = el as HTMLInputElement;
        return `${i.type}|${i.name}|${i.value}|${i.offsetParent !== null}|${
          (document.querySelector("#tp-basic") as HTMLElement).offsetParent === null
        }`;
      });
      check(
        native === "time|at|09:30|true|true",
        `forms: without JS the native time input shows and posts (${native})`,
      );
      await plain.goto(`file://${root}/${fileOf("datetimepicker")}`, { waitUntil: "load" });
      const nativeDate = await plain.$eval("#dtp-basic-date", (root) => {
        const i = root.querySelector("[data-datepicker-start]") as HTMLInputElement;
        const trigger = root.querySelector("[data-datepicker-trigger]") as HTMLElement;
        return `${i.type}|${i.name}|${i.value}|${i.min}|${i.offsetParent !== null}|${trigger.offsetParent === null}`;
      });
      check(
        nativeDate === "date|go_live-date|2026-09-20|2026-09-14|true|true",
        `forms: without JS the datetime's date half is a native date field (${nativeDate})`,
      );
      await plain.close();
    }

    // Every theme: computed body background, light and dark.
    const bodyBg = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    const baseBg = await bodyBg();
    for (const label of ["console", "ledger", "portal", "sunset"]) {
      // The site header's theme switch: one stylesheet after the bundle.
      await page.select("#site-theme-native", label);
      await page.waitForFunction(
        (base) => getComputedStyle(document.body).backgroundColor !== base,
        { timeout: 5000 },
        baseBg,
      ).catch(() => {});
      const bg = await bodyBg();
      check(bg !== baseBg, `forms: ${label} theme did not change the body background (${bg})`);
      await page.click("[data-theme-toggle]");
      await pause(300);
      const dark = await bodyBg();
      await page.click("[data-theme-toggle]");
      await pause(300);
      const light = await bodyBg();
      // A light-first theme changes on the first click; Console is dark-first
      // and only changes on the second (its explicit light variant).
      check(
        dark !== bg || light !== bg,
        `forms: ${label} theme toggle changes background (dark ${dark}, light ${light})`,
      );
      await page.screenshot({ path: `${outDir}/theme-${label}.png` });
      await page.evaluate(() => {
        localStorage.clear();
        delete document.documentElement.dataset.theme;
      });
    }
    await page.select("#site-theme-native", "base");
    await pause(300);
  }

  if (group.id === "feedback") {
    await go(page, "toast");
    // The static page has no runtime: "Show toast" clones a <template> into #toast-region.
    await page.evaluate(() =>
      document.querySelector('[data-toast-open="#cat-toast-template"]')?.scrollIntoView({ block: "center" })
    );
    await page.click('[data-toast-open="#cat-toast-template"]');
    await pause();
    const toast = await page.evaluate(() => {
      const t = document.querySelector("#toast-region .toast") as HTMLElement | null;
      return {
        present: !!t,
        text: t?.querySelector(".toast__body")?.textContent,
        visible: !!t && t.getBoundingClientRect().height > 0,
      };
    });
    check(
      toast.present && toast.visible && toast.text?.startsWith("Saved."),
      `feedback: Show toast shows a toast (${JSON.stringify(toast)})`,
    );
    // The clock stops while the pointer is over the region and starts
    // again (with at least 1.5 s) once it leaves.
    await page.evaluate(() => {
      const region = document.getElementById("toast-region")!;
      region.querySelectorAll(".toast").forEach((t) => t.remove());
      const t = document.createElement("div");
      t.className = "toast";
      t.id = "pause-probe";
      t.setAttribute("data-toast-autodismiss", "400");
      t.innerHTML = '<div class="toast__body">Paused while hovered</div>';
      region.append(t);
    });
    await pause(50);
    const box = await page.$eval("#pause-probe", (t) => {
      const r = t.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
    await page.mouse.move(box.x, box.y);
    await pause(900);
    const held = await page.$("#pause-probe");
    await page.mouse.move(5, 5);
    await pause(600);
    const justLeft = await page.$("#pause-probe");
    await pause(1600);
    const gone = !(await page.$("#pause-probe"));
    check(
      !!held && !!justLeft && gone,
      `feedback: a toast pauses under the pointer (held ${!!held}, just after leaving ${!!justLeft}, later gone ${gone})`,
    );

    await go(page, "modal");
    // A form in a modal: the select's tick follows a pick, and a floating
    // panel spills out of the dialog instead of being clipped by it.
    await page.click("[data-modal-open='#cat-modal-3']");
    await pause(300);
    await page.click("#cat-modal-sel");
    await page.click("#cat-modal-sel-list [data-value=ga4]");
    await page.click("#cat-modal-sel");
    const modalTicks = await page.$$eval(
      "#cat-modal-sel-list [role=option]",
      (els) =>
        els.filter((e) => getComputedStyle(e.querySelector(".combobox__check")!).visibility === "visible").map((e) =>
          e.getAttribute("data-value")
        ).join(),
    );
    check(modalTicks === "ga4", `feedback: select in a modal ticks the picked option only (${modalTicks})`);
    await page.keyboard.press("Escape");
    await pause();
    await page.click("[aria-controls=cat-modal-at-time-list]");
    await pause();
    const spill = await page.evaluate(() => {
      const dlg = document.getElementById("cat-modal-3")!;
      const list = document.getElementById("cat-modal-at-time-list")!.getBoundingClientRect();
      const hit = document.elementFromPoint(list.left + 20, list.bottom - 12);
      return { overflow: getComputedStyle(dlg).overflow, reachable: !!hit?.closest("#cat-modal-at-time-list") };
    });
    check(
      spill.overflow === "visible" && spill.reachable,
      `feedback: an open time list escapes the modal's clip (${JSON.stringify(spill)})`,
    );
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
  }

  if (group.id === "data") {
    await go(page, "data-table");
    const bulkHidden = () => page.$eval("#invoices [data-bulk-bar]", (el) => el.hasAttribute("hidden"));
    check(await bulkHidden(), "data: bulk bar hidden with nothing selected");
    await page.click("#invoices [data-select-row]");
    await pause();
    check(!(await bulkHidden()), "data: bulk bar shown after selecting a row");
    let count = await page.$eval("#invoices [data-bulk-count]", (el) => el.textContent);
    check(count === "1 row selected", `data: bulk count singular (${count})`);
    const selectedBg = await page.$eval(
      "#invoices .data-table__row--selected td",
      (el) => getComputedStyle(el).backgroundColor,
    );
    const plainBg = await page.$eval(
      "#invoices tbody tr:nth-child(2) td",
      (el) => getComputedStyle(el).backgroundColor,
    );
    check(selectedBg !== plainBg, `data: selected row is tinted (${selectedBg} vs ${plainBg})`);
    await page.click("#invoices [data-select-all]");
    await pause();
    count = await page.$eval("#invoices [data-bulk-count]", (el) => el.textContent);
    check(count === "7 rows selected", `data: select-all counts every row (${count})`);
    await page.click("#invoices [data-bulk-clear]");
    await pause();
    check(await bulkHidden(), "data: bulk clear empties the selection");
    const stickyTop = await page.$eval("#invoices th", (el) => getComputedStyle(el).position);
    check(stickyTop === "sticky", "data: data-table header is sticky");
    check(await page.$("#projects .pagination [aria-current=page]"), "data: projects table carries its pagination");

    // Every action in a data table does something. Bulk buttons submit the
    // selection through the table's own form (bulkAction); the toolbar
    // search filters the rows; a row kebab opens the row's action strip.
    // visible outside the scroll box.
    const bulk = await page.evaluate(() => {
      const form = document.querySelector("#invoices form.data-table__form");
      const buttons = [...document.querySelectorAll("#invoices [data-bulk-bar] button")] as HTMLButtonElement[];
      return {
        form: form?.getAttribute("data-action") ?? null,
        target: form?.getAttribute("data-target"),
        inForm: buttons.every((b) => b.closest("form") === form),
        submits: buttons.filter((b) => b.type === "submit").map((b) => `${b.name}=${b.value}`),
        // The checkboxes join the form through their `form` attribute; the
        // rows themselves are outside it (no form inside a form).
        rowsInForm: [...document.querySelectorAll<HTMLInputElement>("#invoices [data-select-row][name=selected]")]
          .every((box) => box.form === form) && !document.querySelector("#invoices form.data-table__form tbody"),
        toolbarInForm: !!document.querySelector("#invoices form .data-table__toolbar"),
      };
    });
    check(bulk.form && bulk.target === "#invoices", `data: invoices bulk form has data-action/target (${bulk.form})`);
    check(bulk.inForm && bulk.rowsInForm, "data: bulk buttons and row checkboxes share the bulk form");
    check(
      bulk.submits.join(",") === "op=assign,op=delete",
      `data: bulk buttons are submits naming their op (${bulk.submits})`,
    );
    check(!bulk.toolbarInForm, "data: the toolbar stays outside the bulk form (Enter in a search box must not submit)");

    // The bulk bar is an overlay of the header row, not a row above it:
    // selecting must not move the rows, and select-all stays reachable.
    const rowTop = () => page.$eval("#invoices tbody tr", (el) => el.getBoundingClientRect().top);
    const before = await rowTop();
    await page.click("#invoices [data-select-row]");
    await pause();
    const overlay = await page.evaluate(() => {
      const bar = document.querySelector("#invoices [data-bulk-bar]")!.getBoundingClientRect();
      const head = document.querySelector("#invoices thead th")!.getBoundingClientRect();
      const all = document.querySelector("#invoices [data-select-all]") as HTMLElement;
      const ar = all.getBoundingClientRect();
      const hit = document.elementFromPoint(ar.left + ar.width / 2, ar.top + ar.height / 2);
      const br = bar.left + bar.width - 20;
      const barHit = document.elementFromPoint(br, bar.top + bar.height / 2);
      return {
        rowTop: document.querySelector("#invoices tbody tr")!.getBoundingClientRect().top,
        sameBand: Math.abs(bar.top - head.top) < 1 && Math.abs(bar.height - head.height) < 1,
        selectAllUsable: hit === all,
        barOnTop: !!barHit && !!barHit.closest("[data-bulk-bar]"),
        stickySelect: getComputedStyle(document.querySelector("#invoices td.data-table__select")!).position,
      };
    });
    check(overlay.rowTop === before, `data: selecting a row moved the rows (${before} → ${overlay.rowTop})`);
    check(
      overlay.sameBand && overlay.barOnTop,
      `data: bulk bar should overlay the header row (${JSON.stringify(overlay)})`,
    );
    check(overlay.selectAllUsable, "data: select-all checkbox is covered by the bulk bar");
    check(overlay.stickySelect === "sticky", `data: selection column should be sticky (${overlay.stickySelect})`);
    await page.click("#invoices [data-bulk-clear]");
    await pause();
    for (const [table, expect] of [["#cat-dt-1", "op=archive"]] as const) {
      const ops = await page.$$eval(
        `${table} form.data-table__form [data-bulk-bar] button[type=submit]`,
        (els) => els.map((b) => `${(b as HTMLButtonElement).name}=${(b as HTMLButtonElement).value}`).join(","),
      );
      check(ops === expect, `data: ${table} bulk button submits ${expect} (${ops})`);
    }

    const visibleRows = (table: string) =>
      page.$$eval(`${table} tbody tr`, (rows) => rows.filter((r) => !(r as HTMLElement).hidden).length);
    for (
      const [table, query, expected] of [["#cat-dt-1", "Contoso", 1], ["#cat-dt-plain", "zzz", 0], [
        "#projects",
        "Project 1",
        1,
      ]] as const
    ) {
      const all = await visibleRows(table);
      await page.type(`${table} .data-table__toolbar [data-table-search]`, query);
      await pause();
      const left = await visibleRows(table);
      check(
        all > left && left === expected,
        `data: ${table} toolbar search filters rows (${all} → ${left}, expected ${expected})`,
      );
      await page.$eval(`${table} .data-table__toolbar [data-table-search]`, (el) => {
        (el as HTMLInputElement).value = "";
        el.dispatchEvent(new Event("input", { bubbles: true }));
      });
    }

    // Row action strip (RowActions): opens in the row without moving
    // anything, one at a time, Escape closes and refocuses the kebab.
    await page.evaluate(() => document.querySelector("#invoices")?.scrollIntoView({ block: "center" }));
    await pause();
    // Relative to the table, not the viewport: focusing the strip scrolls the page.
    const row3 = () =>
      page.$eval(
        "#invoices tbody tr:nth-child(3)",
        (r) => r.getBoundingClientRect().top - r.closest(".data-table")!.getBoundingClientRect().top,
      );
    const row3Before = await row3();
    await page.click('#invoices [data-row-actions="#inv-row-INV-2047-strip"]');
    // Let the slide-in finish (its centre is still clipped mid-animation).
    await page.waitForFunction(
      () => {
        const el = document.querySelector("#inv-row-INV-2047-strip") as HTMLElement | null;
        return !!el && !el.hidden && el.getAnimations().length === 0;
      },
      { timeout: 2000 },
    ).catch(() => check(false, "data: row strip slide-in never finished"));
    const strip = await page.evaluate(() => {
      const el = document.querySelector("#inv-row-INV-2047-strip") as HTMLElement;
      const r = el.getBoundingClientRect();
      const row = el.closest("tr")!.getBoundingClientRect();
      const box = el.closest(".data-table__scroll")!.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return {
        open: !el.hidden,
        inRow: Math.abs(r.top - row.top) < 1 && r.height <= row.height && Math.abs(r.right - row.right) < 1,
        inBox: r.left >= box.left - 1 && r.right <= box.right + 1,
        visible: !!hit && el.contains(hit),
        focusInside: !!document.activeElement?.closest("#inv-row-INV-2047-strip"),
      };
    });
    check(
      strip.open && strip.inRow && strip.inBox && strip.visible,
      `data: row strip geometry (${JSON.stringify(strip)})`,
    );
    check(strip.focusInside, "data: opening a row strip should move focus into it");
    check((await row3()) === row3Before, "data: opening a row strip moved the rows");
    await page.click('#invoices [data-row-actions="#inv-row-INV-2045-strip"]');
    // The previous strip slides out first; wait for it to be hidden, not for a timer.
    const settled = (n: number) =>
      page.waitForFunction(
        (n) => document.querySelectorAll("#invoices .data-table__row-actions:not([hidden])").length === n,
        { timeout: 2000 },
        n,
      ).then(() => true, () => false);
    check(await settled(1), "data: the first row strip did not slide out when a second opened");
    const openStrips = await page.$$eval(
      "#invoices .data-table__row-actions:not([hidden])",
      (s) => s.map((e) => e.id),
    );
    check(openStrips.join() === "inv-row-INV-2045-strip", `data: only one row strip open at a time (${openStrips})`);
    await page.keyboard.press("Escape");
    check(await settled(0), "data: Escape did not slide the row strip out");
    const afterEsc = await page.evaluate(() => ({
      open: document.querySelectorAll("#invoices .data-table__row-actions:not([hidden])").length,
      focus: document.activeElement?.getAttribute("data-row-actions"),
    }));
    check(
      afterEsc.open === 0 && afterEsc.focus === "#inv-row-INV-2045-strip",
      `data: Escape closes the strip and refocuses the kebab (${JSON.stringify(afterEsc)})`,
    );
  }

  if (group.id === "navigation") {
    await go(page, "command");
    await page.focus("#palette .command__input");
    await page.keyboard.press("ArrowDown");
    const cmdActive = await page.$eval("#palette [role=option][data-active]", (el) => el.id).catch(() => null);
    check(cmdActive === "palette-item-0", `navigation: command ArrowDown activates first item (${cmdActive})`);
    await page.click("#palette [data-command-dismiss]");
    const cmdQuery = await page.$eval("#palette .command__input", (el) => (el as HTMLInputElement).value);
    check(cmdQuery === "", "navigation: command esc clears the query first");
  }

  if (group.id === "actions") {
    await go(page, "popover");
    await page.click('[data-popover-trigger][aria-controls="gh-card"]');
    await pause();
    check(
      !(await page.$eval("#gh-card", (el) => el.hasAttribute("hidden"))),
      "actions: popover opens on trigger click",
    );
    await page.click("h1");
    await pause();
    check(await page.$eval("#gh-card", (el) => el.hasAttribute("hidden")), "actions: popover closes on outside click");
  }

  await consoleGaps(page, group.id);
  await outsmartFixes(page, group.id);
  await brevilyDesignFixes(group.id);
  await designAsks(group.id);
  await playbookAsks(group.id);
  await auditAsks(group.id);
  await pickerAsks(group.id);
  await navTabs(group.id);
  await reviewFixes(group.id);
  await issueAsks(group.id);
  await explorerChecks(group.id);
  await detailWidthAfterShrink(group.id);
  await perfFixes(group.id);
  await formsBatch(group.id);
  await editingBatch(group.id);
  await rangeAndProgress(group.id);
  await tokenFields(group.id);
  await sectionCompareLogoChat(group.id);
  await realtimeKit(group.id).catch((e) => fail(`${group.id}: the realtime checks threw: ${e}`));
  await tableFeatures(group.id);
  await labelsAndTemplates(group.id);
  await rtlFixes(group.id);
  await printLayer(group.id);
  await sectionFiveFixes(group.id);
  await motionEffects(group.id).catch((e) => fail(`${group.id}: the motion checks threw: ${e}`));
  await editorMocksA(group.id).catch((e) => fail(`${group.id}: the editor ideas checks threw: ${e}`));
  await brevilyAsks(group.id).catch((e) => fail(`${group.id}: the Brevily asks checks threw: ${e}`));
  await asks038(group.id).catch((e) => fail(`${group.id}: the 0.38 checks threw: ${e}`));
  await inputGroupLists(group.id).catch((e) => fail(`${group.id}: the input-group list checks threw: ${e}`));
  await selectRefill(group.id).catch((e) => fail(`${group.id}: the select refill checks threw: ${e}`));
  await navSidebarRound4(group.id).catch((e) => fail(`${group.id}: the round 4 nav/sidebar checks threw: ${e}`));
  await staticDemoResults(group.id).catch((e) => fail(`${group.id}: the static demo checks threw: ${e}`));
  await pricingMocks(group.id).catch((e) => fail(`${group.id}: the pricing mock checks threw: ${e}`));
  await cardMocks(group.id).catch((e) => fail(`${group.id}: the card checks threw: ${e}`));
  await editorMocksB(group.id).catch((e) => fail(`${group.id}: the editor suggestion checks threw: ${e}`));
  await dataGridMocks(group.id).catch((e) => fail(`${group.id}: the data grid checks threw: ${e}`));
  await effectPartials(group.id).catch((e) => fail(`${group.id}: the effect partials checks threw: ${e}`));
  await kanbanRound4(group.id).catch((e) => fail(`${group.id}: the kanban checks threw: ${e}`));
  await inboxRound4(group.id).catch((e) => fail(`${group.id}: the inbox checks threw: ${e}`));
}

await browser.close();
await writeTextFile(`${outDir}/axe.json`, JSON.stringify(axeReport, null, 2));
const total = entries.reduce((n, e) => n + e.cases.length, 0);
console.log(
  `\n${issues.length} issue(s). ${entries.length} components, ${total} cases, one page each. Screenshots in ${outDir}/`,
);
if (issues.length) {
  console.log(issues.map((i) => `  - ${i}`).join("\n"));
  exit(1);
}
