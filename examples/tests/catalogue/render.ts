/// <reference lib="dom" />
/**
 * Every component's own page, several at a time: its cases are all there and not empty, every chart drew, nothing
 * overflows, no inline style, no axe finding, and the theme toggle changes the canvas. Then forced colours.
 */
import { readTextFile } from "@tundralibs/compat/file";
import type { Page } from "puppeteer-core";
import { closeIsolated, pool } from "../browser.ts";
import {
  axePass,
  browser,
  check,
  checksRun,
  entries,
  fail,
  fileOf,
  go,
  isolatedPage,
  onlyBlock,
  openPage,
  outDir,
  pause,
  root,
  timing,
  wanted,
} from "./harness.ts";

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
        // checkVisibility: what a closed <details> holds has a box, yet it is not drawn and takes no focus.
        const shown = (el: Element, w = 4, h = 4) => {
          const r = el.getBoundingClientRect();
          return r.width >= w && r.height >= h && el.checkVisibility({ visibilityProperty: true });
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

/* ------------------------------------------- every component's own page */
export async function renderPass(): Promise<void> {
  // Several component pages at a time, each lane on one isolated tab.
  const renderSince = Date.now();
  const renderChecks = checksRun;
  const lanes: Page[] = [];
  await pool(entries.filter((entry) => !onlyBlock && wanted(entry.group)), async (entry, _i, worker) => {
    const page = lanes[worker] ??= await openPage();
    const file = fileOf(entry.name);
    await go(page, entry.name);
    const html = await readTextFile(`demo/${file}`);
    if (/ style="/.test(html)) fail(`${file}: markup contains an inline style attribute (CSP §9)`);
    // A second class attribute is silently dropped by the parser: a caller's
    // attrs.class must merge (classAttrs), never follow the component's own.
    const twoClasses = html.match(/<[a-z][a-z0-9-]*\s[^>]*?\bclass="[^"]*"[^>]*?\sclass="[^"]*"/g) ?? [];
    if (twoClasses.length) {
      fail(`${file}: ${twoClasses.length} tag(s) with two class attributes, e.g. ${twoClasses[0]}`);
    }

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
    check(
      dark.charts === onPage.chartEls,
      `${file}: ${onPage.chartEls - dark.charts} chart(s) lost on the theme switch`,
    );
    await page.screenshot({ path: `${outDir}/${entry.name}-dark.png` });
    await page.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
  });
  for (const lane of lanes) await closeIsolated(lane);
  if (!onlyBlock) {
    await forcedColours(entries.filter((entry) => wanted(entry.group)));
    timing("all", "RENDER-PASS", renderSince, checksRun - renderChecks);
  }
}
