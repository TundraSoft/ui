/// <reference lib="dom" />
/**
 * A split pane that paints at its share, an explorer that reads its own width, a tree's counts and search, and pages of
 * an app's own in a phone's "More" sheet.
 */
import { type Html, html, raw, render } from "@tundralibs/rapid/ui";
import type { Page } from "puppeteer-core";
import { Explorer, type ExplorerItem } from "../../../components/explorer/explorer.ts";
import { Menu } from "../../../components/menu/menu.ts";
import { Sidebar } from "../../../components/sidebar/sidebar.ts";
import { SplitPane } from "../../../components/split-pane/split-pane.ts";
import { Tree, type TreeNode } from "../../../components/tree/tree.ts";
import { RailLayout } from "../../../layouts/rail/rail.ts";
import { SidebarLayout } from "../../../layouts/sidebar/sidebar.ts";
import { bare, browser, check, fail, pause, root } from "./harness.ts";

type Shifts = { shifts: number };

/**
 * `body` on a page that is really loaded: ui.js is held back until it has painted, and what moves
 * from then on is added up. `bare` writes into a page that is there already, where nothing of the kind is seen.
 */
async function cold(body: Html, at: { width?: number; dir?: string } = {}): Promise<Page> {
  const p = await browser.newPage();
  p.on("pageerror", (e) => fail(`asksExplorer: pageerror: ${e}`));
  await p.setViewport({ width: at.width ?? 1280, height: 800 });
  let painted = false;
  const whenPainted = async () => {
    for (let i = 0; i < 100 && !painted; i++) {
      await pause(50);
      painted = await p.evaluate(() => performance.getEntriesByType("paint").length > 0).catch(() => false);
    }
  };
  await p.setRequestInterception(true);
  p.on("request", (request) => {
    if (request.isNavigationRequest()) {
      void request.respond({
        contentType: "text/html",
        body: `<!doctype html><html lang="en" dir="${at.dir ?? "ltr"}"><head><meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1">
          <link rel="stylesheet" href="../../dist/ui.css"><script defer src="../../dist/ui.js"></script></head>
          <body>${render(body)}</body></html>`,
      });
    } else if (request.url().endsWith("/ui.js")) void whenPainted().then(() => request.continue());
    else void request.continue();
  });
  await p.evaluateOnNewDocument(() => {
    const w = globalThis as unknown as Shifts;
    w.shifts = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) w.shifts += (entry as unknown as { value: number }).value;
    }).observe({ type: "layout-shift", buffered: true });
  });
  await p.goto(`file://${root}/components/separator.html`, { waitUntil: "load" });
  await p.waitForFunction(() => document.documentElement.classList.contains("js"));
  await pause(200);
  check(painted, "asksExplorer: the page had not painted, so nothing could be seen moving");
  return p;
}
/** What was added up; under a thousandth is a share rounded to a 64th of a pixel one way and the other. */
const shiftsOf = async (p: Page) => {
  const sum = await p.evaluate(() => (globalThis as unknown as Shifts).shifts);
  return sum < 0.001 ? 0 : sum;
};

/** The start pane's size, as it is and with what the script wrote taken away (the first paint). */
const sizes = (p: Page, id: string) =>
  p.$eval(`#${id}`, (el) => {
    const root = el as HTMLElement;
    const pane = root.querySelector(":scope > .split-pane__pane--start")!;
    const size = () => {
      const box = pane.getBoundingClientRect();
      const all = root.getBoundingClientRect();
      return root.classList.contains("split-pane--vertical")
        ? [box.height, all.height, box.top - all.top]
        : [box.width, all.width, document.dir === "rtl" ? all.right - box.right : box.left - all.left];
    };
    const [after, whole, from] = size();
    const written = root.style.getPropertyValue("--split-start");
    root.style.removeProperty("--split-start");
    const [before] = size();
    root.style.setProperty("--split-start", written);
    return { before, after, share: (before / whole) * 100, atStart: Math.abs(from) <= 2 };
  });

async function splitShare(): Promise<void> {
  const text = html`<p>Text</p>`;
  for (const dir of ["ltr", "rtl"]) {
    const p = await cold(
      html`${
        [5, 24, 30, 67, 99].map((initial) =>
          SplitPane({ id: `s-${initial}`, initial, min: 0, max: 100, start: text, end: text })
        )
      }${
        SplitPane({
          id: "outer",
          initial: 24,
          start: SplitPane({ id: "in-start", initial: 71, start: text, end: text }),
          end: SplitPane({ id: "in-end", initial: 65, orientation: "vertical", start: text, end: text }),
        })
      }`,
      { dir },
    );
    for (
      const [id, share] of Object.entries({
        "s-5": 5,
        "s-24": 24,
        "s-30": 30,
        "s-67": 67,
        "s-99": 99,
        outer: 24,
        "in-start": 71,
        "in-end": 65,
      })
    ) {
      const got = await sizes(p, id);
      // The share is of the box inside the border, so a small pane is a hair off.
      check(
        Math.abs(got.before - got.after) <= 1 && Math.abs(got.share - share) < 1 && got.atStart,
        `SplitPane ${dir}: #${id} first paints at ${got.before}px (${got.share}%) and is ${got.after}px after the script (initial ${share})`,
      );
    }
    const shifts = await shiftsOf(p);
    check(shifts === 0, `SplitPane ${dir}: the page moved by ${shifts} while it loaded`);
    await p.close();
  }
  // Values only hand-written markup has.
  const p = await bare(
    raw(
      ["0", "8", "100"].map((n) =>
        `<div class="split-pane split-pane--horizontal" id="h-${n}" data-split-initial="${n}"><div class="split-pane__pane split-pane__pane--start"></div><div class="split-pane__pane split-pane__pane--end"></div></div>`
      ).join(""),
    ),
  );
  for (const n of [0, 8, 100]) {
    const { share } = await sizes(p, `h-${n}`);
    check(Math.abs(share - n) < 1, `SplitPane: data-split-initial="${n}" paints at ${share}%`);
  }
  await p.close();
}

const node = (id: string, label: string, badge: string, children?: TreeNode[]): TreeNode => ({
  label,
  badge,
  icon: "folder",
  href: `#${id}`,
  expanded: true,
  children,
});
const folders = (): TreeNode[] => [
  node("w", "Workspace", "1240", [
    node("m", "Marketing", "140", [
      node("c", "Creative assets", "24", [node("d", "Summer campaign", "5", [node("e", "Posters", "3")])]),
    ]),
  ]),
  node("a", "Archive of everything", "7 here · 40 in all"),
];
const explorer = (search = false) =>
  Explorer<ExplorerItem>({
    id: "x",
    ariaLabel: "Files",
    items: ["Alpha", "Beta", "Gamma"].map((label) => ({ kind: "folder" as const, id: label, label, href: "#" })),
    actions: () => ({
      menu: ["Open", "Rename", "Move", "Copy", "Share", "Delete"].map((label) => ({ label, href: "#" })),
    }),
    path: [{ label: "Workspace", href: "#" }, { label: "Marketing", href: "#" }, {
      label: "Campaigns 2026 for Northern Europe, spring",
    }],
    search: true,
    tree: { nodes: folders(), search },
  });

/** Every shown row of a tree: how far its name runs over its badge, what is cut off the badge, the name's room. */
const rows = (p: Page) =>
  p.$$eval(".tree__row", (all) =>
    all.filter((row) => row.getClientRects().length).map((row) => {
      const text = row.querySelector(".tree__text")!;
      const badge = row.querySelector(".tree__badge")!;
      const [a, b] = [text.getBoundingClientRect(), badge.getBoundingClientRect()];
      const over = document.dir === "rtl" ? b.right - a.left : a.right - b.left;
      return {
        name: text.textContent!,
        over: Math.round(over),
        cut: badge.scrollWidth - badge.clientWidth,
        room: a.width,
        short: badge.textContent!.length < 6,
      };
    }));
async function goodRows(p: Page, where: string): Promise<void> {
  const all = await rows(p);
  check(all.length === 6, `${where}: ${all.length} of 6 rows show`);
  for (const row of all) {
    check(row.over <= 0, `${where}: "${row.name}" is drawn ${row.over}px over its badge`);
    if (row.short) check(row.cut <= 0, `${where}: the count of "${row.name}" is cut by ${row.cut}px`);
    check(row.room >= 38, `${where}: "${row.name}" has ${row.room}px left`);
  }
}

async function explorerRoom(): Promise<void> {
  const box = (width: number) => html`${raw(`<div style="width:${width}px">`)}${explorer()}${raw("</div>")}`;
  for (const [screen, width, panel] of [[1024, 713, 224], [1440, 1140, 273], [1440, 641, 224]]) {
    const p = await cold(box(width), { width: screen });
    const got = await sizes(p, "x-split");
    check(
      Math.abs(got.after - panel) <= 1 && Math.abs(got.before - got.after) <= 1,
      `Explorer ${width}px at ${screen}: the folder panel paints at ${got.before}px, then ${got.after}px (${panel} wanted)`,
    );
    const shifts = await shiftsOf(p);
    check(shifts === 0, `Explorer ${width}px at ${screen}: the page moved by ${shifts} while it loaded`);
    await goodRows(p, `Explorer ${width}px at ${screen}`);
    const squeezed = await p.$$eval(
      ".breadcrumb__item:not([aria-current])",
      (all) => all.filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.textContent),
    );
    check(!squeezed.length, `Explorer ${width}px at ${screen}: crumbs drawn over the next one (${squeezed})`);
    await p.close();
  }

  // The least width holds against a drag and the keys, and the divider says what is there.
  const p = await bare(box(713), { width: 1024 });
  const divider = "[data-split-separator]";
  const state = () =>
    p.$eval(divider, (el) => {
      const pane = el.previousElementSibling!.getBoundingClientRect().width;
      const now = Number(el.getAttribute("aria-valuenow"));
      return {
        pane,
        now,
        min: Number(el.getAttribute("aria-valuemin")),
        real: (pane / el.parentElement!.clientWidth) * 100,
      };
    });
  const truthful = async (what: string, wide?: boolean) => {
    const got = await state();
    check(
      got.pane >= 223.5 && Math.abs(got.now - got.real) <= 1 && got.min <= got.now && (!wide || got.pane > 230),
      `Explorer's divider after ${what}: ${JSON.stringify(got)}`,
    );
  };
  await truthful("loading");
  const at = await p.$eval(divider, (el) => {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  await p.mouse.move(at.x, at.y);
  await p.mouse.down();
  await p.mouse.move(at.x - 120, at.y, { steps: 4 });
  await p.mouse.up();
  await truthful("a drag past its least width");
  await p.focus(divider);
  await p.keyboard.press("Home");
  await truthful("Home");
  await p.keyboard.press("ArrowLeft");
  await truthful("← at the least width");
  await p.keyboard.press("ArrowRight");
  await truthful("one → from the least width", true);
  await p.close();

  // Narrow on a wide screen: the picker, at once.
  const narrow = await cold(box(560), { width: 1440 });
  const plain = await narrow.evaluate(() =>
    ["#x-split > .split-pane__pane--start", "[data-split-separator]", ".explorer__picker"]
      .map((s) => getComputedStyle(document.querySelector(s)!).display).join()
  );
  check(plain === "none,none,block", `Explorer 560px at 1440: panel, divider, picker are ${plain}`);
  const moved = await shiftsOf(narrow);
  check(moved === 0, `Explorer 560px at 1440: the page moved by ${moved} while it loaded`);
  await narrow.close();
}

/** A menu open in the last row must lie over what follows the explorer, wherever its panel is contained. */
async function menuOverNext(): Promise<void> {
  const next = raw('<div id="next" style="position:relative;z-index:1;height:320px;background:#ccc">Next</div>');
  for (const width of [900, 560]) {
    for (const older of [false, true]) {
      // `older`: what a size container was before 2025, a containing block and a stacking context.
      const p = await bare(
        html`${older ? raw("<style>.explorer, [style*='container-type'] { contain: layout }</style>") : ""}${
          raw(`<div style="width:${width}px">`)
        }${explorer()}${raw("</div>")}${next}`,
        { width: 1280, height: 900 },
      );
      const marked = await p.$eval("#x", (el) => el.hasAttribute("data-explorer-contained"));
      check(
        marked === older,
        `Explorer: a browser whose containers ${older ? "hold" : "free"} a menu is marked ${marked}`,
      );
      // The listing is shorter than the panel: the explorer ends right under its last row.
      await p.addStyleTag({ content: ".explorer { --explorer-tree-height: 0; } .explorer__nav { display: none; }" });
      const last = ".data-table__row:last-child [data-row-actions]";
      for (const how of ["click", "right-click"]) {
        if (how === "click") await p.click(last);
        else await p.click(".data-table__row:last-child", { button: "right" });
        await pause(400);
        const got = await p.evaluate((trigger) => {
          const panel = document.querySelector(".dropdown__panel.is-open");
          if (!panel) return null;
          const box = panel.getBoundingClientRect();
          const from = document.querySelector(trigger)!.getBoundingClientRect();
          const under = [...panel.querySelectorAll("a")].filter((a) => {
            const r = a.getBoundingClientRect();
            return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest("a") !== a;
          }).length;
          return {
            under,
            gap: Math.round(Math.min(Math.abs(box.top - from.bottom), Math.abs(from.top - box.bottom))),
            aside: Math.round(Math.max(0, from.left - box.right, box.left - from.right)),
            over: box.bottom > document.querySelector("#next")!.getBoundingClientRect().top,
          };
        }, last);
        check(
          got !== null && got.under === 0 && got.gap <= 12 && got.aside === 0 && got.over,
          `Explorer ${width}px${older ? ", contained" : ""}: the last row's menu by ${how} (${JSON.stringify(got)})`,
        );
        await p.keyboard.press("Escape");
        await pause(300);
      }
      await p.close();
    }
  }
}

async function treeRows(): Promise<void> {
  for (const size of ["sm", "md"] as const) {
    for (const dir of ["ltr", "rtl"]) {
      for (const touch of [false, true]) {
        const p = await bare(
          html`${raw('<div style="width:224px">')}${Tree({ id: "t", ariaLabel: "Folders", size, items: folders() })}${
            raw("</div>")
          }`,
          { root: `dir="${dir}"`, touch, width: 800 },
        );
        await goodRows(p, `Tree ${size} ${dir}${touch ? " touch" : ""}`);
        await p.close();
      }
    }
  }
}

const leaf = (id: string, label: string): TreeNode => ({ label, href: `#${id}` });
const searched = (): TreeNode[] => [
  {
    label: "Docs",
    expanded: true,
    children: [leaf("guide", "Guide"), {
      label: "Plans",
      children: [leaf("spring", "Spring plan"), leaf("autumn", "Autumn")],
    }],
  },
  { label: "Media", children: [leaf("logo", "Logo"), leaf("photo", "Photo")] },
  { label: "Older", action: "/older" },
  leaf("readme", "Readme"),
];

/** A branch rendered closed is closed in the first paint, so nothing under the tree moves when the script runs. */
async function treeFirstPaint(): Promise<void> {
  const items = [{ label: "Closed", children: [{ label: "One" }, { label: "Two" }, { label: "Three" }] }, {
    label: "Next",
  }];
  const p = await cold(html`${Tree({ id: "t", ariaLabel: "Files", items })}<p>After the tree</p>`);
  check(await shiftsOf(p) === 0, `Tree: a closed branch folds after the first paint (${await shiftsOf(p)})`);
  await p.click("#t .tree__toggle");
  const height = await p.$eval("#t-0-group", (el) => el.getBoundingClientRect().height);
  check(height > 0, "Tree: a branch rendered closed does not open");
  await p.close();
}

async function treeSearch(): Promise<void> {
  const tree = (id = "t") => Tree({ id, ariaLabel: "Files", items: searched(), search: true });
  // The box keeps its place while the script is on its way (every branch open: closed ones fold once it runs).
  const early = await cold(Tree({ id: "t", ariaLabel: "Files", items: folders(), search: true }));
  const moved = await shiftsOf(early);
  check(moved === 0, `Tree search: the page moved by ${moved} while it loaded`);
  await early.close();

  const p = await bare(html`<form id="f" action="?sent">${tree()}<button>Send</button></form>`);
  const box = "#t-search";
  /** The labels on show, an open branch marked with +. */
  const shown = () =>
    p.$$eval(
      "#t [role=treeitem]",
      (all) =>
        all.filter((el) => el.getClientRects().length).map((el) =>
          el.querySelector(".tree__text")!.textContent + (el.getAttribute("aria-expanded") === "true" ? "+" : "")
        ).join(),
    );
  const active = () => p.evaluate(() => document.activeElement?.id ?? "");
  const type = async (text: string) => {
    await p.click(box, { count: 3 });
    await p.keyboard.type(text);
    await pause(50);
  };
  const says = async (want: string, got: Promise<string>, what: string) => {
    const now = await got;
    check(now === want, `Tree search: ${what}: ${now || "nothing"} (${want} wanted)`);
  };
  const REST = "Docs+,Guide,Plans,Media,Older,Readme";
  await says(REST, shown(), "at rest");

  await type("  SPRING ");
  await says("Docs+,Plans+,Spring plan", shown(), "a match two levels down, in any case");
  await type("plans");
  await says("Docs+,Plans", shown(), "a parent that matches stays closed");
  // Its children are still there, and opening it is not undone by the search.
  await p.click('#t [aria-expanded="false"] .tree__toggle');
  await says("Docs+,Plans+,Spring plan,Autumn", shown(), "a matching parent, opened");
  await type("media");
  await p.keyboard.press("Escape");
  await says(REST, shown(), "after Escape");
  await says("t-search", active(), "focus after Escape");
  check(await p.$eval(box, (el) => (el as HTMLInputElement).value === ""), "Tree search: Escape left the text");

  // A branch the person had toggled before the search is put back as they left it.
  await p.click("#t > [role=treeitem]:nth-child(2) .tree__toggle");
  await p.click("#t > [role=treeitem]:nth-child(1) .tree__toggle");
  await type("spring");
  await p.click("#t-box [data-input-clear-button]");
  await pause(50);
  await says("Docs,Media+,Logo,Photo,Older,Readme", shown(), "branches toggled before the search, after ×");

  // The words, the count and the empty state.
  const spoken = () =>
    p.evaluate(() => [...document.querySelectorAll('.sr-only[aria-live="polite"]')].map((el) => el.textContent).join());
  await type("o");
  await pause(1000);
  const said = await spoken();
  // Docs, Logo, Photo, Older: what is under a match does not count by itself.
  check(said.includes("4 results"), `Tree search: "${said}" was announced for four matches`);
  await type("zzz");
  await says("", shown(), "no match");
  const empty = await p.$eval("[data-tree-search-empty]", (el) => (el as HTMLElement).innerText);
  check(empty === "No matches.", `Tree search: nothing found shows "${empty}"`);
  await pause(1000);
  check((await spoken()).includes("No matches."), `Tree search: nothing found says "${await spoken()}"`);

  // Keys: ↓ goes to the first match, the arrows walk what shows, Enter in the box sends nothing.
  await type("photo");
  await p.keyboard.press("Enter");
  await pause(100);
  check(!p.url().includes("sent"), "Tree search: Enter in the box sent the form around the tree");
  await p.keyboard.press("ArrowDown");
  const label = () => p.evaluate(() => document.activeElement?.querySelector(".tree__text")?.textContent ?? "");
  await says("Photo", label(), "↓ from the box");
  await p.keyboard.press("ArrowUp");
  await says("Media", label(), "↑ from the match");
  await p.keyboard.press("ArrowUp");
  await says("Media", label(), "↑ past what shows");
  const stops = await p.$$eval('#t [role=treeitem][tabindex="0"]', (all) => all.length);
  check(stops === 1, `Tree search: ${stops} tab stops in the tree`);

  // What a lazy branch brings during a search is filtered, and so is a tree swapped in.
  await p.evaluate(() => {
    (globalThis as unknown as { rapid: unknown }).rapid = {
      swap: (_url: string, group: string) => {
        document.querySelector(group)!.innerHTML = ["2025", "Older still"].map((text, i) =>
          `<li class="tree__item" role="treeitem" id="z${i}" tabindex="-1" aria-level="2"><div class="tree__row"><span class="tree__link"><span class="tree__label"><span class="tree__text">${text}</span></span></span></div></li>`
        ).join("");
        return Promise.resolve(true);
      },
    };
  });
  await type("older");
  await p.click("#t [data-tree-action] .tree__toggle");
  await pause(100);
  await says("Older+,2025,Older still", shown(), "a matching lazy branch, loaded during the search");
  await type("still");
  await says("Older+,Older still", shown(), "its items are searched once they are there");

  await p.$eval("#t-box", (el) => {
    const next = el.cloneNode(true) as HTMLElement;
    next.querySelector("input")!.value = "";
    next.querySelectorAll("[data-tree-ready]").forEach((t) => t.removeAttribute("data-tree-ready"));
    next.querySelectorAll<HTMLElement>("[role=treeitem]").forEach((i) => i.hidden = false);
    el.replaceWith(next);
  });
  await pause(100);
  await says("Older+,Older still", shown(), "a swapped tree keeps the search");
  check(
    await p.$eval(box, (el) => (el as HTMLInputElement).value === "still"),
    "Tree search: a swap emptied the box",
  );
  await p.close();

  // Escape in an empty box is the dialog's.
  const d = await bare(html`<dialog id="d">${tree()}</dialog>`);
  await d.$eval("#d", (el) => (el as HTMLDialogElement).showModal());
  await d.click(box);
  await d.keyboard.type("logo");
  await d.keyboard.press("Escape");
  const open = () => d.$eval("#d", (el) => (el as HTMLDialogElement).open);
  check(await open(), "Tree search: Escape emptied the box and closed the dialog too");
  await d.keyboard.press("Escape");
  await pause(300);
  check(!(await open()), "Tree search: Escape in an empty box did not reach the dialog");
  await d.close();
}

async function moreSheet(): Promise<void> {
  const items = ["Home", "Links", "Alerts", "Domains", "Reports"].map((label) => ({
    label,
    href: `#${label}`,
    icon: "link" as const,
  }));
  const pages = Menu({
    id: "pages",
    items: [
      { label: "Members", href: "#members", icon: "users" },
      {
        label: "Admin",
        icon: "settings",
        expanded: true,
        children: [{ label: "Roles", href: "#roles", active: true }],
      },
    ],
  });
  for (const layout of ["sidebar", "rail"]) {
    for (const dir of ["ltr", "rtl"]) {
      const tabBar = { max: 4, moreEnd: pages, moreActive: true, moreAlert: true };
      const p = await bare(
        layout === "rail" ? RailLayout({ items, content: html`<p>Page</p>`, tabBar }) : SidebarLayout({
          sidebar: Sidebar({ id: "side", items: [] }),
          sidebarId: "side",
          content: html`<p>Page</p>`,
          tabBar: { ...tabBar, items },
        }),
        { width: 390, height: 760, touch: true, root: `dir="${dir}"` },
      );
      const more = `[data-sheet-open]`;
      const mark = await p.$eval(more, (el) => ({
        current: el.className.includes("is-current"),
        colour: getComputedStyle(el).color,
        other: getComputedStyle(el.parentElement!.querySelector("a")!).color,
        name: el.getAttribute("aria-label"),
      }));
      check(
        mark.current && mark.colour !== mark.other && /attention/.test(mark.name!),
        `More (${layout}, ${dir}): moreActive and moreAlert mark it (${JSON.stringify(mark)})`,
      );
      await p.tap(more);
      await pause(600);
      const at = await p.evaluate(() => {
        const rtl = document.dir === "rtl";
        const start = (el: Element) => {
          const r = el.getBoundingClientRect();
          return rtl ? innerWidth - r.right : r.left;
        };
        const text = (el: Element) => {
          const range = document.createRange();
          const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          let last: Node | null = null;
          while (walk.nextNode()) if (walk.currentNode.textContent!.trim() && !last) last = walk.currentNode;
          range.selectNodeContents(last!);
          const r = range.getBoundingClientRect();
          return rtl ? innerWidth - r.right : r.left;
        };
        const row = (el: Element) => ({
          icon: start(el.querySelector("svg")!),
          wide: el.querySelector("svg")!.getBoundingClientRect().width,
          text: text(el),
        });
        const sheet = document.querySelector("dialog[open]")!;
        return {
          list: row(sheet.querySelector('[class*="more-link"]')!),
          menu: [...sheet.querySelectorAll(".menu__link")].filter((el) => el.querySelector("svg.icon, .menu__icon"))
            .map(row),
          child: text([...sheet.querySelectorAll(".menu__link")].find((el) => el.textContent!.includes("Roles"))!),
        };
      });
      check(at.menu.length === 2, `More (${layout}, ${dir}): ${at.menu.length} rows with an icon in the menu`);
      for (const row of at.menu) {
        check(
          (["icon", "wide", "text"] as const).every((key) => Math.abs(row[key] - at.list[key]) <= 0.6),
          `More (${layout}, ${dir}): a Menu's row is at ${JSON.stringify(row)}, the list's at ${
            JSON.stringify(at.list)
          }`,
        );
      }
      check(
        Math.abs(at.child - at.list.text) <= 0.6,
        `More (${layout}, ${dir}): a page under a group starts at ${at.child}, its group at ${at.list.text}`,
      );
      await p.close();
    }
  }
}

export async function asksExplorer(group: string): Promise<void> {
  if (group === "cards") await splitShare();
  if (group === "data") {
    await explorerRoom();
    await menuOverNext();
  }
  if (group === "navigation") {
    await treeRows();
    await treeFirstPaint();
    await treeSearch();
    await moreSheet();
  }
}
