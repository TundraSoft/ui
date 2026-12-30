/// <reference lib="dom" />
/**
 * `CompareTable({ collapsible: true })`: groups that fold, on a desktop, behind the phone's plan tabs and beside a pinned
 * feature column; before the script has run, without scripting, on paper and right to left.
 */
import { render } from "@tundralibs/rapid/ui";
import type { Page } from "puppeteer-core";
import {
  type CompareGroup,
  CompareTable,
  type CompareTableProps,
} from "../../../components/compare-table/compare-table.ts";
import { bare, browser, check, pause, root } from "./harness.ts";

const features = (...labels: string[]) => labels.map((label) => ({ label, values: [true, "5", false] }));
const groups: CompareGroup[] = [
  { title: "Links", features: [{ ...features("Domains")[0], hint: "Your own." }, ...features("QR codes")] },
  { title: "Analytics", collapsed: true, features: features("History", "Export", "Funnels") },
  { collapsed: true, features: features("Untitled") },
  { title: "Security", collapsed: true, features: features("Audit log") },
  { title: "Support", collapsed: true, features: features("Email", "Phone") },
];
const table = (more: Partial<CompareTableProps> = {}) =>
  CompareTable({
    id: "ask",
    caption: "Plans",
    plans: [{ name: "Free" }, { name: "Team", recommended: true }, { name: "Business" }],
    groups,
    collapsible: true,
    // A page of its own has no header for the plan names to pin under.
    stickyHeader: false,
    ...more,
  });

/** The table with the stylesheet and no script: what the first paint shows, or a page with scripting off. */
async function unscripted(scripting: boolean): Promise<Page> {
  const p = await browser.newPage();
  await p.setViewport({ width: 1000, height: 800 });
  await p.setJavaScriptEnabled(scripting);
  await p.goto(`file://${root}/components/separator.html`, { waitUntil: "domcontentloaded" });
  await p.setContent(
    `<!doctype html><html lang="en"><head><link rel="stylesheet" href="../../dist/ui.css"></head><body>${
      render(table())
    }</body></html>`,
    { waitUntil: "load" },
  );
  return p;
}

/** The rows in view, by group: `Links: Domains, QR codes | Analytics: | …`. */
const seen = (p: Page) =>
  p.$$eval("#ask tbody", (bodies) =>
    bodies.map((b) => {
      const rows = [...b.querySelectorAll<HTMLElement>(".compare-table__row")].filter((r) => r.getClientRects().length);
      const title = b.querySelector(".compare-table__group-label")?.firstChild?.textContent?.trim() ?? "";
      return `${title}: ${rows.map((r) => r.querySelector(".compare-table__label")!.textContent).join(", ")}`;
    }).join(" | "));
const START = "Links: Domains, QR codes | Analytics:  | : Untitled | Security:  | Support: ";
const ALL =
  "Links: Domains, QR codes | Analytics: History, Export, Funnels | : Untitled | Security: Audit log | Support: Email, Phone";
const toggle = (n: number) => `#ask-group-${n} [data-compare-group-toggle]`;

/** Each title's button and its row: heights, the air over the text, and whether the chevron shows. */
const titles = (p: Page) =>
  p.$$eval("#ask [data-compare-group-toggle]", (els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect();
      const row = el.closest("tr")!.getBoundingClientRect();
      const under = (y: number) => el.contains(document.elementFromPoint(r.left + 20, y));
      return {
        height: Math.round(r.height),
        fills: Math.abs(row.height - r.height) <= 1.5 &&
          (row.bottom > innerHeight || (under(r.top + 3) && under(r.bottom - 3))),
        air: parseFloat(getComputedStyle(el).paddingTop) - parseFloat(getComputedStyle(el).paddingBottom),
        chevron: el.querySelector("svg")!.getClientRects().length > 0,
      };
    }));

async function folding(): Promise<void> {
  const p = await bare(table({ headingLevel: 3 }), { width: 1000 });
  await p.evaluate(() =>
    document.addEventListener("compare-table:group", (e) => {
      document.body.dataset.said = `${document.body.dataset.said ?? ""}${JSON.stringify((e as CustomEvent).detail)}`;
    })
  );
  const said = () => p.evaluate(() => document.body.dataset.said);
  check(await seen(p) === START, `asks compare: as rendered: ${await seen(p)}`);

  const t = await titles(p);
  check(
    t.length === 4 && t.every((x) => x.height >= 44 && x.fills && x.chevron),
    `asks compare: a title's button does not fill its row (${JSON.stringify(t)})`,
  );
  // Air over a title only when the group before it is open: Analytics after Links, Security after the untitled group.
  check(
    t.map((x) => x.air > 0).join() === "false,true,true,false",
    `asks compare: the air over the titles (${JSON.stringify(t)})`,
  );
  const names = await p.$$eval(
    "#ask h3 > button",
    (els) => els.map((el) => el.querySelector(".compare-table__group-count .sr-only")!.textContent),
  );
  const ax = await p.accessibility.snapshot({ root: (await p.$(toggle(1)))! });
  check(
    names.join() === "2 features,3 features,1 feature,2 features" &&
      ax?.name?.replace(/\s+/g, " ") === "Links 2 features" && ax.expanded === true,
    `asks compare: the button's name in the heading (${names.join(" / ")}; ${JSON.stringify(ax)})`,
  );

  // A title stays where it is when its group opens and closes.
  const top = () => p.$eval(toggle(2), (el) => el.getBoundingClientRect().top);
  const before = await top();
  await p.click(toggle(2));
  const [opened, there] = [await seen(p), await top()];
  check(
    opened === START.replace("Analytics: ", "Analytics: History, Export, Funnels") && there === before,
    `asks compare: a click opens the group in place (${opened}; ${before} → ${there})`,
  );
  await p.keyboard.press("Enter");
  check(await seen(p) === START, `asks compare: Enter folds it again: ${await seen(p)}`);
  await p.focus(toggle(5));
  await p.keyboard.press("Space");
  const ring = await p.$eval(toggle(5), (el) => {
    const s = getComputedStyle(el);
    return `${s.outlineStyle} ${parseFloat(s.outlineWidth) > 0} ${parseFloat(s.outlineOffset) < 0}`;
  });
  check(
    (await seen(p)).endsWith("Support: Email, Phone") && ring === "solid true true" &&
      await said() === '{"group":1,"collapsed":false}{"group":1,"collapsed":true}{"group":4,"collapsed":false}' &&
      await p.$eval(toggle(5), (el) => el.getAttribute("aria-expanded")) === "true",
    `asks compare: Space opens it, with a ring inside the cell, and each change is told once (${ring}; ${await said()})`,
  );
  // Safari does not focus a pressed button: focus must not stay in a row that is gone.
  const focus = await p.evaluate((sel) => {
    document.querySelector<HTMLElement>("#ask-group-1 .compare-table__hint")!.focus();
    const button = document.querySelector<HTMLElement>(sel)!;
    button.click();
    return document.activeElement === button;
  }, toggle(1));
  check(focus, "asks compare: focus stayed in a folded row");
  await p.close();
}

async function phones(): Promise<void> {
  const p = await bare(table(), { width: 390, touch: true });
  const plans = () =>
    p.$$eval(
      "#ask td, #ask thead th",
      (cells) =>
        [...new Set(cells.filter((c) => c.getClientRects().length).map((c) => c.getAttribute("data-plan")))].join(),
    );
  const tabs = await p.$$eval(
    "#ask .compare-table__tab",
    (els) => els.filter((el) => el.getClientRects().length).length,
  );
  await p.tap(toggle(2));
  const [rows, plan] = [await seen(p), await plans()];
  await p.tap('#ask label[for="ask-plan-3"]');
  await pause(100);
  check(
    tabs === 3 && plan === ",2" && rows.includes("Analytics: History") && await plans() === ",3" &&
      await seen(p) === rows,
    `asks compare, 390: the plan and the folded groups move each other (${tabs} tabs; ${plan} → ${await plans()}; ${rows} → ${await seen(
      p,
    )})`,
  );
  const t = await titles(p);
  check(t.every((x) => x.height >= 44), `asks compare, 390: a title under 44px (${JSON.stringify(t)})`);
  await p.close();

  // Two plans on a phone: the narrowest title column still holds a long word on one line.
  const two = await bare(
    table({
      plans: [{ name: "Free" }, { name: "Team" }],
      groups: [{ title: "Integrations", collapsed: true, features: features("A") }],
    }),
    { width: 330 },
  );
  // A wide font, so the check does not depend on the machine's own.
  await two.evaluate(() => {
    for (const name of ["base", "display"]) {
      document.documentElement.style.setProperty(`--font-family-${name}`, "Verdana, 'DejaVu Sans', sans-serif");
    }
  });
  const lines = await two.$eval("#ask .compare-table__group-label", (el) => {
    const range = document.createRange();
    range.selectNodeContents(el.firstChild!);
    return range.getClientRects().length;
  });
  check(lines === 1, `asks compare, 330, two plans: "Integrations" is broken over ${lines} lines`);
  await two.close();

  const s = await bare(table({ narrow: "scroll" }), { width: 390 });
  const pinned = await s.evaluate((sel) => {
    const box = document.querySelector<HTMLElement>("#ask .compare-table__scroll")!;
    box.scrollLeft = 120;
    const row = document.querySelector(sel)!.closest("tr")!;
    const [title, tinted] = [row.cells[0], row.cells[2]];
    const ground = (el: Element) => getComputedStyle(el).backgroundColor;
    const r = title.getBoundingClientRect();
    return {
      moved: box.scrollLeft,
      left: Math.round(r.left - box.getBoundingClientRect().left),
      ground: ground(title) !== "rgba(0, 0, 0, 0)",
      onTop: title.contains(document.elementFromPoint(r.right - 4, r.top + r.height / 2)),
      tint: ground(tinted) ===
          ground(document.querySelector("#ask .compare-table__row .compare-table__cell--recommended")!) &&
        ground(tinted) !== ground(row.cells[1]),
    };
  }, toggle(2));
  check(
    pinned.moved > 0 && pinned.left === 0 && pinned.ground && pinned.onTop && pinned.tint,
    `asks compare, 390, scroll: a folded title is not pinned, or the tint stops at it (${JSON.stringify(pinned)})`,
  );
  await s.close();
}

async function withoutTheScript(): Promise<void> {
  // The first paint: folded with no script on the page, so nothing shifts when it arrives.
  const first = await unscripted(true);
  const early = await seen(first);
  check(early === START, `asks compare: before the script: ${early}`);
  await first.emulateMediaType("print");
  const [paper, onPaper] = [await seen(first), await titles(first)];
  await first.close();
  const off = await unscripted(false);
  const [none, plain] = [await seen(off), await titles(off)];
  await off.close();
  for (const [how, rows, t] of [["on paper", paper, onPaper], ["scripting off", none, plain]] as const) {
    check(
      rows === ALL && t.every((x) => !x.chevron) && t.map((x) => x.air > 0).join() === "false,true,true,true",
      `asks compare, ${how}: not every group is open, spaced as open groups, without a chevron (${rows}; ${
        JSON.stringify(t)
      })`,
    );
  }
}

async function chevrons(): Promise<void> {
  for (const [dir, folded] of [["ltr", "matrix(0, -1, 1, 0, 0, 0)"], ["rtl", "matrix(0, 1, -1, 0, 0, 0)"]]) {
    const p = await bare(table(), { root: `dir="${dir}"` });
    const turns = await p.$$eval(
      "#ask [data-compare-group-toggle] svg",
      (els) => els.slice(0, 2).map((el) => getComputedStyle(el).transform),
    );
    check(turns.join() === `none,${folded}`, `asks compare, ${dir}: the chevrons turn the wrong way (${turns.join()})`);
    await p.close();
  }
}

export async function asksCompare(group: string): Promise<void> {
  if (group !== "marketing") return;
  await folding();
  await phones();
  await withoutTheScript();
  await chevrons();
}
