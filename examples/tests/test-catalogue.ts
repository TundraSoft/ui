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
 *    The steps written inline share one tab, in order; the named blocks
 *    then run side by side (TEST_BLOCK_LANES), each with tabs of its own.
 *
 * This file is the runner. What it runs is in catalogue/: harness.ts (the shared state and helpers), coverage.ts,
 * render.ts, inline.ts, and the named blocks by what they check, registered in blocks.ts.
 */
import { writeTextFile } from "@tundralibs/compat/file";
import { exit, getEnv } from "@tundralibs/compat/runtime";
import { catalogueGroups } from "../shared/catalogue.ts";
import { CONCURRENCY, pool } from "./browser.ts";
import { BLOCKS, LONGEST, SOLO } from "./catalogue/blocks.ts";
import { coverage } from "./catalogue/coverage.ts";
import {
  axeReport,
  type BlockRun,
  browser,
  check,
  checksRun,
  entries,
  fail,
  issues,
  laneBrowser,
  laneBrowsers,
  onlyBlock,
  openPage,
  outDir,
  running,
  timing,
  wanted,
} from "./catalogue/harness.ts";
import { consoleGaps, downstreamRebuild, inlineSteps } from "./catalogue/inline.ts";
import { renderPass } from "./catalogue/render.ts";

/** How many named blocks run at once (`TEST_BLOCK_LANES`, default `TEST_CONCURRENCY`; 1 runs them in order). */
const BLOCK_LANES = Math.max(1, Math.floor(Number(getEnv().TEST_BLOCK_LANES ?? CONCURRENCY)) || 1);
/** Runs one block, closes the tabs it left open, and hands back its issues. A block that throws is one more issue. */
async function runBlock(group: string, name: string, block = BLOCKS[name], from = browser): Promise<string[]> {
  const run: BlockRun = { issues: [], checks: 0, tabs: new Set(), browser: from };
  const since = Date.now();
  await running.run(run, async () => {
    try {
      if (!block) throw new Error("no such block");
      await block(group);
    } catch (e) {
      fail(`${group}: ${name} threw: ${e}`);
    }
    for (const tab of run.tabs) if (!tab.isClosed()) await tab.close().catch(() => {});
  });
  timing(group, name, since, run.checks);
  return run.issues;
}

await coverage();
await renderPass();

/* --------------------------------------------- behaviour, per group */
// One tab, in order: consecutive steps on the same page build on its state.
const page = await openPage();

// Each block moves the one tab to the page that holds what it drives
// (`go`); consecutive steps on the same page keep its state.
for (const group of catalogueGroups) {
  if (!wanted(group.id)) continue;
  if (onlyBlock) {
    issues.push(...await runBlock(group.id, onlyBlock));
    continue;
  }
  await inlineSteps(page, group);

  // The two blocks that take the shared tab, then the rest side by side.
  issues.push(...await runBlock(group.id, "consoleGaps", (id) => consoleGaps(page, id)));
  issues.push(...await runBlock(group.id, "downstreamRebuild", (id) => downstreamRebuild(page, id)));
  await page.goto("about:blank");
  // The shared tab keeps its context; a new lane's browser starts with the default one.
  const contexts = () => laneBrowsers.reduce((n, lane) => n + lane.browserContexts().length - 1, 0);
  const before = contexts();
  const found: Record<string, string[]> = {};
  const names = Object.keys(BLOCKS);
  const solo = BLOCK_LANES > 1 ? names.filter((name) => SOLO[name]) : [];
  const first = BLOCK_LANES > 1 ? LONGEST : [];
  await pool(
    [...first, ...names.filter((name) => !first.includes(name))].filter((name) => !solo.includes(name)),
    async (name, _i, lane) => {
      found[name] = await runBlock(group.id, name, BLOCKS[name], await laneBrowser(lane));
    },
    BLOCK_LANES,
  );
  for (const name of solo) found[name] = await runBlock(group.id, name);
  issues.push(...names.flatMap((name) => found[name]));
  const left = contexts() - before;
  check(left === 0, `${group.id}: the blocks left ${left} browser context(s) open`);
}

for (const each of laneBrowsers) await each.close();
await writeTextFile(`${outDir}/axe.json`, JSON.stringify(axeReport, null, 2));
const total = entries.reduce((n, e) => n + e.cases.length, 0);
console.log(
  `\n${issues.length} issue(s). ${entries.length} components, ${total} cases, one page each. Screenshots in ${outDir}/`,
);
if (issues.length) console.log(issues.map((i) => `  - ${i}`).join("\n"));
console.log(`${checksRun} checks ran.`);
// Said outright: a helper process Chrome left behind can hold the browser's pipes open, and with them this process.
exit(issues.length ? 1 : 0);
