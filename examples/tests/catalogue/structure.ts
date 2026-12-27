/// <reference lib="dom" />
/**
 * Page structure: cards, wizard, tabs, grids, layouts, density; and the demo site itself.
 */
import type { Page } from "puppeteer-core";
import { browser, check, fail, fileOf, pause, r3At, r3Page, root } from "./harness.ts";

/**
 * UI review: structure — Card titles and keyboard press, CardGrid range
 * selection, Wizard on a phone, the breakpoint scale, Grid fit, Tabs
 * extras, Accordion multiple, the scroll-box tab-stop rule and its dark
 * cues, DiffView auto, Separator names, the split-pane hit band, Toolbar
 * search width, no outer margins, and the layouts (AuthLayout narrative
 * contrast, ArticleLayout aside in right to left, the drawer scroll lock).
 */
export async function uiReviewStructure(group: string): Promise<void> {
  if (group !== "cards") return;
  const open = async (path: string, width = 1280, height = 800) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width, height });
    p.on("pageerror", (e) => fail(`${path} (structure): pageerror: ${e}`));
    await p.goto(`file://${root}/${path}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };
  const block = async (what: string, run: () => Promise<void>) => {
    try {
      await run();
    } catch (e) {
      fail(`structure — ${what}: threw ${e}`);
    }
  };
  await block("card heading + keyboard press", async () => {
    const p = await open(fileOf("card"));
    const r = await p.evaluate(() => {
      const heading = document.querySelector("#cat-card-heading .card__title");
      const press = document.querySelector<HTMLElement>("#cat-card-press")!;
      press.scrollIntoView({ block: "center", behavior: "instant" });
      press.focus();
      return {
        tag: heading?.tagName,
        plain: press.querySelector(".card__title")?.tagName,
        role: press.getAttribute("role"),
      };
    });
    if (r.tag !== "H2") fail(`Card({ headingLevel: 2 }): the title should be an <h2> (got ${r.tag})`);
    if (r.plain !== "DIV" || r.role !== "button") {
      fail(`Card({ interactive }): a role=button card with a plain title (${JSON.stringify(r)})`);
    }
    const count = await p.evaluate(() => {
      const press = document.querySelector<HTMLElement>("#cat-card-press")!;
      let n = 0;
      press.addEventListener("click", () => n++);
      press.focus();
      press.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      press.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
      press.dispatchEvent(new KeyboardEvent("keyup", { key: " ", bubbles: true }));
      return n;
    });
    if (count !== 2) fail(`Card({ interactive }): Enter and Space should each activate the card once (got ${count})`);
    await p.close();
  });

  await block("card-grid shift range", async () => {
    const p = await open(fileOf("card-grid"));
    const boxes = await p.$$("#cat-cg-bulk [data-card-select]");
    if (boxes.length < 4) throw new Error(`only ${boxes.length} cards`);
    await p.evaluate(() =>
      document.querySelector("#cat-cg-bulk")!.scrollIntoView({ block: "center", behavior: "instant" })
    );
    await p.evaluate((el) => (el as HTMLInputElement).click(), boxes[0]);
    await p.keyboard.down("Shift");
    await boxes[3].click();
    await p.keyboard.up("Shift");
    await new Promise((r) => setTimeout(r, 50));
    const checked = await p.$$eval(
      "#cat-cg-bulk [data-card-select]",
      (els) => els.map((e) => (e as HTMLInputElement).checked),
    );
    if (checked.slice(0, 4).some((c) => !c) || checked.slice(4).some(Boolean)) {
      fail(`CardGrid: Shift+click should tick cards 1–4 and no others (${JSON.stringify(checked)})`);
    }
    // Shift+Space on the 6th from the anchor (4th) ticks 5 and 6 too.
    if (boxes.length >= 6) {
      await boxes[5].focus();
      await p.keyboard.down("Shift");
      await p.keyboard.press("Space");
      await p.keyboard.up("Shift");
      await new Promise((r) => setTimeout(r, 50));
      const after = await p.$$eval(
        "#cat-cg-bulk [data-card-select]",
        (els) => els.map((e) => (e as HTMLInputElement).checked),
      );
      if (after.slice(0, 6).some((c) => !c)) {
        fail(`CardGrid: Shift+Space should tick the range to the focused card (${JSON.stringify(after)})`);
      }
    }
    await p.close();
  });

  await block("wizard on a phone", async () => {
    const p = await open(fileOf("wizard"), 375);
    const r = await p.evaluate(() => {
      const wz = document.querySelector<HTMLElement>("#cat-wz-links")!;
      const progress = wz.querySelector<HTMLElement>(".wizard__progress")!;
      const active = wz.querySelector<HTMLElement>(".wizard__step--active .wizard__step-label")!;
      const others = [
        ...wz.querySelectorAll<HTMLElement>(".wizard__step:not(.wizard__step--active) .wizard__step-text"),
      ];
      const narrow = document.querySelector<HTMLElement>("#cat-wz-narrow")!;
      return {
        progress: progress.getBoundingClientRect().height,
        progressText: progress.textContent,
        active: active.getBoundingClientRect().width,
        hiddenOthers: others.every((el) => el.getBoundingClientRect().width <= 1),
        othersInTree: others.every((el) => (el.textContent ?? "").length > 0),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        narrowOverflow: narrow.scrollWidth - narrow.clientWidth,
      };
    });
    if (r.progress < 10 || !/Step 3 of 4/.test(r.progressText ?? "")) {
      fail(`Wizard at 375: "Step n of N" should show (${JSON.stringify(r)})`);
    }
    if (r.active < 20) fail(`Wizard at 375: the current step keeps its label on screen (${r.active}px)`);
    if (!r.hiddenOthers || !r.othersInTree) {
      fail(`Wizard at 375: other labels visually hidden, still in the tree (${JSON.stringify(r)})`);
    }
    if (r.overflow > 0 || r.narrowOverflow > 0) {
      fail(`Wizard at 375: the page or a long flow overflows (${JSON.stringify(r)})`);
    }
    await p.close();
  });

  await block("grid breakpoints + fit", async () => {
    for (const [width, perRow] of [[1250, 4], [1450, 6], [1100, 3]] as const) {
      const p = await open(fileOf("grid"), width);
      const n = await p.evaluate(() => {
        const cells = [...document.querySelectorAll<HTMLElement>("#cat-grid-xxl > *")];
        const top = cells[0].getBoundingClientRect().top;
        return cells.filter((c) => Math.abs(c.getBoundingClientRect().top - top) < 2).length;
      });
      if (n !== perRow) fail(`Grid at ${width}px: the xl/xxl span map should put ${perRow} cells in a row (got ${n})`);
      await p.close();
    }
    const p = await open(fileOf("grid"));
    const fit = await p.evaluate(() => {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      const cells = [...document.querySelectorAll<HTMLElement>("#cat-grid-fit-md > *")];
      const top = cells[0].getBoundingClientRect().top;
      return {
        perRow: cells.filter((c) => Math.abs(c.getBoundingClientRect().top - top) < 2).length,
        min: Math.min(...cells.map((c) => c.getBoundingClientRect().width)) / rem,
      };
    });
    if (fit.perRow < 2 || fit.min < 15.9) {
      fail(`Grid({ minItem: "md" }): several columns of ≥ 16rem (${JSON.stringify(fit)})`);
    }
    await p.close();
  });

  await block("tabs extras + sizes", async () => {
    const p = await open(fileOf("tabs"));
    const r = await p.evaluate(() => {
      const h = (sel: string) => document.querySelector<HTMLElement>(sel)!.getBoundingClientRect().height;
      const tab = document.querySelector<HTMLElement>("#cat-tabs-extras .tabs__tab")!;
      return {
        sm: h("#cat-tabs-sm .tabs__tab"),
        md: h("#cat-tabs-md .tabs__tab"),
        lg: h("#cat-tabs-lg .tabs__tab"),
        icon: !!tab.querySelector(".tabs__icon svg"),
        count: tab.querySelector(".tabs__count")?.getAttribute("title"),
        strip: document.querySelector("#cat-tabs-listattrs .tabs__list")?.classList.contains("cat-tabs-strip"),
      };
    });
    if (!(r.sm < r.md && r.md < r.lg)) fail(`Tabs size: sm < md < lg in height (${JSON.stringify(r)})`);
    if (!r.icon || r.count !== "1,204" || !r.strip) fail(`Tabs: icon, countTitle and listAttrs (${JSON.stringify(r)})`);
    await p.close();
  });

  await block("accordion multiple", async () => {
    const p = await open(fileOf("collapsible"));
    const r = await p.evaluate(async () => {
      const rows = [...document.querySelectorAll<HTMLDetailsElement>("#cat-acc-multi > details")];
      rows[2].querySelector<HTMLElement>("summary")!.click();
      await new Promise((res) => setTimeout(res, 500));
      return {
        open: rows.filter((d) => d.open).length,
        meta: !!document.querySelector("#cat-col-meta .collapsible__meta .badge"),
        h4: document.querySelector("#cat-col-meta h4") !== null,
      };
    });
    if (r.open !== 3) fail(`Accordion({ multiple }): opening a row keeps the others open (${r.open} open)`);
    if (!r.meta || !r.h4) fail(`Collapsible: meta slot and headingLevel 4 (${JSON.stringify(r)})`);
    await p.close();
  });

  await block("scroll boxes", async () => {
    const p = await open(fileOf("scroll-area"));
    const r = await p.evaluate(async () => {
      const list = document.querySelector<HTMLElement>("#cat-scroll-list")!;
      const before = { tab: list.getAttribute("tabindex"), name: list.getAttribute("aria-label") };
      list.replaceChildren(Object.assign(document.createElement("p"), { textContent: "short" }));
      await new Promise((res) => setTimeout(res, 100));
      const after = { tab: list.getAttribute("tabindex"), name: list.getAttribute("aria-label") };
      const light = getComputedStyle(list).getPropertyValue("--scroll-shadow-color").trim();
      document.documentElement.dataset.theme = "dark";
      await new Promise((res) => requestAnimationFrame(() => res(null)));
      const dark = getComputedStyle(list).getPropertyValue("--scroll-shadow-color").trim();
      return { before, after, light, dark };
    });
    if (r.before.tab !== "0" || !r.before.name) {
      fail(`ScrollArea: an overflowing box is a named tab stop (${JSON.stringify(r.before)})`);
    }
    if (r.after.tab !== null) {
      fail(`ScrollArea: a box that no longer overflows drops its tab stop (${JSON.stringify(r.after)})`);
    }
    if (!/255/.test(r.dark) || r.dark === r.light) {
      fail(`ScrollArea: dark mode lightens the edge cues (light ${r.light}, dark ${r.dark})`);
    }
    await p.close();

    const c = await open(fileOf("code"));
    const code = await c.evaluate(() => {
      // Only blocks on show: a usage example in a hidden tab panel measures 0 and keeps the server's stop until it shows.
      const pres = [...document.querySelectorAll<HTMLElement>(".code__pre")].filter((pre) => pre.clientWidth > 64);
      return pres.map((pre) => ({
        overflow: pre.scrollWidth > pre.clientWidth + 1 || pre.scrollHeight > pre.clientHeight + 1,
        tab: pre.getAttribute("tabindex"),
        name: pre.getAttribute("aria-label"),
      }));
    });
    for (const b of code) {
      if (b.overflow && (b.tab !== "0" || !b.name)) {
        fail(`CodeBlock: an overflowing block must be a named tab stop (${JSON.stringify(b)})`);
      }
      if (!b.overflow && b.tab === "0") fail(`CodeBlock: a block that fits is no tab stop (${JSON.stringify(b)})`);
    }
    await c.close();
  });

  await block("diff auto", async () => {
    const p = await open(fileOf("diff"));
    const r = await p.evaluate(() => {
      const wide = document.querySelector<HTMLElement>("#cat-diff-auto .diff__line")!;
      const narrow = document.querySelector<HTMLElement>("#cat-diff-auto-narrow")!;
      // A changed row: its old text and its new text, which stack in the narrow view.
      const row = [...narrow.querySelectorAll<HTMLElement>(".diff__line")].find((tr) =>
        tr.querySelectorAll(".diff__text:not(.diff__text--empty)").length === 2 &&
        !tr.classList.contains("diff__line--context")
      );
      const [oldText, newText] = row ? [...row.querySelectorAll<HTMLElement>(".diff__text")] : [];
      return {
        wide: getComputedStyle(wide).display,
        narrow: getComputedStyle(narrow.querySelector<HTMLElement>(".diff__line")!).display,
        stacked: oldText && newText
          ? newText.getBoundingClientRect().top >= oldText.getBoundingClientRect().bottom - 1
          : null,
      };
    });
    if (r.wide !== "table-row") fail(`DiffView auto: a wide view stays side by side (${r.wide})`);
    if (r.narrow !== "grid" || r.stacked !== true) {
      fail(`DiffView auto: a narrow view stacks each new line under its old one (${JSON.stringify(r)})`);
    }
    await p.close();
  });

  await block("separator, split-pane, toolbar, margins", async () => {
    const s = await open(fileOf("separator"));
    const named = await s.$$eval(
      '.separator--labelled[role="separator"]',
      (els) => els.map((e) => e.getAttribute("aria-label")),
    );
    if (!named.length || named.some((n) => !n)) {
      fail(`Separator: a labelled rule carries its name (${JSON.stringify(named)})`);
    }
    await s.close();

    const sp = await open(fileOf("split-pane"));
    const band = await sp.evaluate(() => {
      const sep = document.querySelector<HTMLElement>(".split-pane--horizontal > .split-pane__separator")!;
      return parseFloat(getComputedStyle(sep, "::before").width) || sep.getBoundingClientRect().width -
          2 * parseFloat(getComputedStyle(sep, "::before").left);
    });
    if (Math.abs(band - 24) > 1) fail(`SplitPane: the drag band should be 24px wide (got ${band})`);
    await sp.close();

    const t = await open(fileOf("toolbar"));
    const w = await t.evaluate(() => {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      const field = document.querySelector<HTMLElement>("#cat-toolbar-bar .input-clear, #cat-toolbar-bar .input")!;
      return field.getBoundingClientRect().width / rem;
    });
    if (w < 9 || w > 20.1) fail(`Toolbar: the default search sizes like any field, 12–20rem (got ${w.toFixed(1)}rem)`);
    await t.close();

    const ph = await open(fileOf("page-header"));
    const m = await ph.evaluate(() => {
      const wrap = document.querySelector<HTMLElement>("#cat-ph-stack")!;
      const [header, bar] = [...wrap.children] as HTMLElement[];
      return {
        header: getComputedStyle(header).marginBottom,
        bar: getComputedStyle(bar).marginBottom,
        gap: bar.getBoundingClientRect().top - header.getBoundingClientRect().bottom,
        stackGap: parseFloat(getComputedStyle(wrap).rowGap),
      };
    });
    if (m.header !== "0px" || m.bar !== "0px" || Math.abs(m.gap - m.stackGap) > 1) {
      fail(`PageHeader / Toolbar: no outer margin, spaced by the parent's gap (${JSON.stringify(m)})`);
    }
    await ph.close();
  });

  await block("layouts", async () => {
    const a = await open("frames/auth.html", 1280);
    const contrast = await a.evaluate(() => {
      const rgb = (c: string) => (c.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
      const lum = ([r, g, b]: number[]) => {
        const f = (v: number) => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
      };
      const panel = document.querySelector<HTMLElement>(".layout__auth-narrative")!;
      const h2 = panel.querySelector<HTMLElement>("h2")!;
      const [l1, l2] = [lum(rgb(getComputedStyle(h2).color)), lum(rgb(getComputedStyle(panel).backgroundColor))];
      return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    });
    if (contrast < 4.5) {
      fail(`AuthLayout split: the narrative's <h2> should read on the inverse panel (contrast ${contrast.toFixed(2)})`);
    }
    await a.close();

    const ar = await open("frames/article.html", 1280);
    const rtl = await ar.evaluate(async () => {
      document.documentElement.dir = "rtl";
      document.querySelector(".layout--article")!.classList.add("layout--aside-start");
      await new Promise((r) => requestAnimationFrame(() => r(null)));
      const aside = document.querySelector<HTMLElement>(".layout__aside")!.getBoundingClientRect();
      const article = document.querySelector<HTMLElement>(".layout__article")!;
      return {
        asideRight: aside.left > article.getBoundingClientRect().left,
        dir: getComputedStyle(article).direction,
      };
    });
    if (!rtl.asideRight || rtl.dir !== "rtl") {
      fail(`ArticleLayout aside start in RTL: the aside on the right, text right to left (${JSON.stringify(rtl)})`);
    }
    await ar.close();

    const sb = await open("frames/sidebar.html", 600);
    const lock = await sb.evaluate(async () => {
      document.querySelector<HTMLElement>(".layout__drawer-toggle")?.click();
      await new Promise((r) => setTimeout(r, 400));
      return {
        hook: document.querySelector(".layout[data-layout-drawer]") !== null,
        overflow: getComputedStyle(document.documentElement).overflowY,
      };
    });
    if (!lock.hook || lock.overflow !== "hidden") {
      fail(`SidebarLayout drawer: the hook is on the root and the page stops scrolling (${JSON.stringify(lock)})`);
    }
    await sb.close();
  });
}

/* ---------------------------------------------------------------------------
 * review3E: slice E: navigation, structure, layouts.
 * Owned by one builder. Nothing outside this function changes with it.
 * ------------------------------------------------------------------------- */
export async function review3E(group: string): Promise<void> {
  const press = async (p: Page, ...keys: string[]) => {
    for (const key of keys) await p.keyboard.press(key as Parameters<Page["keyboard"]["press"]>[0]);
  };
  const focus = (p: Page, sel: string) =>
    p.$eval(sel, (el) => {
      el.scrollIntoView({ block: "center", behavior: "instant" });
      (el as HTMLElement).focus({ preventScroll: true });
    });
  const at = (p: Page) =>
    p.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      return el?.id || (el?.querySelector(".menu__link-label") ?? el)?.textContent?.trim().slice(0, 40) || el?.tagName;
    });
  const has = async (p: Page, want: string, what: string) => {
    const got = await at(p);
    check(got === want, `${what}: focus is on "${got}", expected "${want}"`);
  };

  // E-01, E-04, E-15: the collapsed rail.
  await r3At(group, "sidebar", { still: true }, async (p) => {
    const NESTED = "#cat-sb-nested";
    const state = () =>
      p.evaluate((root) => {
        const sub = document.querySelector<HTMLElement>(`${root}-menu-sub-1`)!;
        const deep = document.querySelector<HTMLElement>(`${root}-menu-sub-1-1`)!;
        const shown = (el: HTMLElement) => !el.hidden && el.getClientRects().length > 0;
        return {
          open: shown(sub) && sub.classList.contains("menu__sublist--flyout"),
          deep: shown(deep),
          title: sub.querySelector(".menu__flyout-title")?.textContent?.trim(),
          labels: [...sub.querySelectorAll<HTMLElement>(".menu__link-label")].filter((el) =>
            el.offsetWidth > 20
          ).length,
          expanded: [...document.querySelectorAll(`${root} [aria-controls="${sub.id}"]`)]
            .map((el) => el.getAttribute("aria-expanded")).join(),
        };
      }, NESTED);
    const rest = await state();
    check(
      !rest.open && !rest.expanded.includes("true"),
      `rail: a closed parent says expanded (${JSON.stringify(rest)})`,
    );

    await p.$eval(NESTED, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await pause(150);
    const parent = `${NESTED} a[aria-expanded], ${NESTED} li:has(> [aria-controls="cat-sb-nested-menu-sub-1"]) > a`;
    await p.hover(parent);
    await pause(250);
    const open = await state();
    check(
      open.open && !open.deep && open.title === "Library" && open.labels >= 2,
      `rail: the flyout of a parent that is a link (${JSON.stringify(open)})`,
    );
    await p.click(`${NESTED} [aria-controls="cat-sb-nested-menu-sub-1-1"]`);
    await pause(250);
    const nested = await state();
    check(nested.open && nested.deep, `rail: a parent inside the flyout closes it (${JSON.stringify(nested)})`);

    await p.mouse.move(900, 5);
    await p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await pause(600);
    check(!(await state()).open, "rail: the flyout stays once the pointer left it");
    // In view already: a scroll closes a flyout.
    await p.$eval(parent, (el) => (el as HTMLElement).focus({ preventScroll: true }));
    await pause(200);
    check((await state()).open, "rail: focusing a split parent opens no flyout");
    await press(p, "Escape");
    await pause(250);
    const closed = await state();
    const kept = await p.evaluate((root) => !!document.activeElement?.closest(root), NESTED);
    check(!closed.open && kept, `rail: one Escape (closed: ${!closed.open}, focus kept: ${kept})`);
    check(!closed.expanded.includes("true"), `rail: aria-expanded after Escape (${closed.expanded})`);
  });

  // E-25: Enter puts a resized sidebar back.
  await r3At(group, "sidebar", { still: true }, async (p) => {
    const width = () => p.$eval("#cat-sb-resize", (el) => Math.round(el.getBoundingClientRect().width));
    const before = await width();
    await focus(p, "#cat-sb-resize [role=separator]");
    await press(p, "ArrowRight", "ArrowRight");
    await pause(100);
    const wide = await width();
    await press(p, "Enter");
    await pause(100);
    check(
      wide > before && await width() === before,
      `sidebar: Enter on the handle (${before}, ${wide}, ${await width()})`,
    );
  });

  // The drawer's name, its button's name in both states.
  await r3At(group, "sidebar", { width: 390, still: true }, async (p) => {
    const read = () =>
      p.evaluate(() => {
        const b = [...document.querySelectorAll('[data-toggle="#cat-sb-1"]')].at(-1)!;
        const s = document.querySelector("#cat-sb-1")!;
        return {
          button: b.getAttribute("aria-label"),
          role: s.getAttribute("role"),
          drawer: s.getAttribute("aria-label"),
        };
      });
    const shut = await read();
    await p.evaluate(() => ([...document.querySelectorAll('[data-toggle="#cat-sb-1"]')].at(-1) as HTMLElement).click());
    await pause(150);
    const open = await read();
    check(
      shut.button === "Open navigation" && open.button === "Close navigation" && open.role === "dialog" &&
        open.drawer === "Navigation",
      `drawer: names (${JSON.stringify({ shut, open })})`,
    );
    await press(p, "Escape");
    await pause(150);
    check((await read()).button === "Open navigation", "drawer: the button keeps saying Close");
  });

  // E-09: arrows follow the reading direction.
  for (const rtl of [false, true]) {
    const [next, back] = rtl ? ["ArrowLeft", "ArrowRight"] : ["ArrowRight", "ArrowLeft"];
    const way = rtl ? "right to left" : "left to right";
    await r3At(group, "tabs", { rtl, still: true }, async (p) => {
      await focus(p, "#tab-a");
      await press(p, next);
      await has(p, "tab-b", `tabs ${way}: next`);
      await press(p, back, back);
      await has(p, "tab-c", `tabs ${way}: back past the first`);
      await press(p, "Home");
      await has(p, "tab-a", `tabs ${way}: Home`);
      await p.keyboard.down("Alt");
      await press(p, next);
      await p.keyboard.up("Alt");
      await has(p, "tab-a", `tabs ${way}: Alt+arrow is the browser's`);
    });
    await r3At(group, "menubar", { rtl, still: true }, async (p) => {
      await focus(p, "#cat-menubar-1-button-0");
      await press(p, next);
      await has(p, "cat-menubar-1-button-1", `menubar ${way}: next`);
      await press(p, back, "ArrowDown");
      await pause(150);
      await has(p, "New", `menubar ${way}: into the panel`);
      await press(p, "ArrowDown", "ArrowDown", "ArrowDown", next);
      await pause(150);
      await has(p, "PDF", `menubar ${way}: into a submenu`);
      await press(p, back);
      await pause(150);
      await has(p, "Export", `menubar ${way}: out of it`);
      await press(p, back);
      await pause(200);
      const openNow = await p.evaluate(() =>
        document.querySelector('#cat-menubar-1 [data-menubar-button][aria-expanded="true"]')?.textContent?.trim()
      );
      check(openNow === "Help", `menubar ${way}: ${back} past File opens "${openNow}"`);
    });
    await r3At(group, "menubar", { rtl, still: true }, async (p) => {
      await focus(p, "#cat-menubar-page-button-0");
      await press(p, "ArrowDown", next);
      await pause(150);
      const lead = await p.evaluate(() => (document.activeElement as HTMLAnchorElement).getAttribute("href"));
      check(lead === "#sales", `menubar ${way}: a parent's submenu does not lead with its own page (${lead})`);
    });
    // E-13: selection carries aria-current and says so.
    await r3At(group, "tree", { rtl, still: true }, async (p) => {
      const out = await p.evaluate(([next, back]) => {
        const tree = document.querySelector<HTMLElement>("[data-tree]")!;
        const heard: string[] = [];
        for (const name of ["tree:select", "tree:toggle"]) {
          tree.addEventListener(name, (e) => heard.push(`${name} ${JSON.stringify((e as CustomEvent).detail)}`));
        }
        const press = (key: string) =>
          document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
        const text = () => document.activeElement!.querySelector(".tree__text")?.textContent;
        const seen: (string | null | undefined)[] = [];
        const folder = [...tree.querySelectorAll<HTMLElement>('[aria-expanded="false"]')]
          .find((el) => el.querySelector(".tree__text")?.textContent === "tree")!;
        folder.focus();
        press(next);
        seen.push(folder.getAttribute("aria-expanded"));
        press(next);
        seen.push(text());
        press("ArrowDown");
        seen.push(text());
        const link = document.activeElement!.querySelector<HTMLElement>("a.tree__link")!;
        press("Enter");
        const current = [...tree.querySelectorAll("a[aria-current]")];
        press(back);
        seen.push(text());
        press(back);
        seen.push(folder.getAttribute("aria-expanded"));
        return { seen, one: current.length === 1 && current[0] === link, heard };
      }, [next, back]);
      check(
        out.seen.join() === "true,tree.ts,tree.css,tree,false" && out.one,
        `tree ${way}: arrows and aria-current (${JSON.stringify(out)})`,
      );
      check(
        out.heard.length === 3 && out.heard[0].includes('"expanded":true') &&
          out.heard[1].includes('"href":"#tree-css"') &&
          out.heard[2].includes('"expanded":false'),
        `tree ${way}: events (${out.heard.join(" | ")})`,
      );
    });
  }

  // E-10, E-11, E-27, X3-17: the palette.
  await r3At(group, "command", { still: true }, async (p) => {
    const read = () =>
      p.evaluate(() => {
        const root = document.querySelector<HTMLElement>("[data-command]:not(.command--inline)")!;
        const outside = [...document.querySelectorAll<HTMLElement>("main a[href], header button")]
          .find((el) => !root.contains(el))!;
        const rows = [...root.querySelectorAll<HTMLElement>("[role=option]:not([aria-disabled])")].filter((r) =>
          !r.hidden
        );
        return {
          open: !root.hidden,
          inert: !!outside.closest("[inert]"),
          own: !!root.closest("[inert]"),
          locked: getComputedStyle(document.documentElement).overflowY === "hidden" ||
            getComputedStyle(document.body).overflowY === "hidden",
          stops: rows.filter((r) => r.tabIndex >= 0).length,
          rows: rows.length,
          active: rows.findIndex((r) => r.hasAttribute("data-active") || r.getAttribute("aria-selected") === "true"),
          empty: [...root.querySelectorAll<HTMLElement>(".command__empty")].filter((e) => !e.hidden).length,
          inside: root.contains(document.activeElement),
        };
      });
    await p.keyboard.down("Control");
    await p.evaluate(() =>
      document.activeElement!.dispatchEvent(
        new KeyboardEvent("keydown", { key: "K", ctrlKey: true, bubbles: true, cancelable: true }),
      )
    );
    await p.keyboard.up("Control");
    await pause(150);
    const open = await read();
    check(
      open.open && open.inside && open.inert && !open.own && open.locked && open.stops === 0 && open.rows === 1 &&
        open.empty === 0,
      `palette: open over a quiet page (${JSON.stringify(open)})`,
    );
    await p.keyboard.type("zzzz");
    await pause(150);
    const none = await read();
    check(none.empty === 1 && none.rows === 0, `palette: the empty note (${JSON.stringify(none)})`);
    // The first Escape clears the text, the second closes.
    await press(p, "Escape", "Escape");
    await pause(150);
    const shut = await read();
    check(!shut.open && !shut.inert && !shut.locked, `palette: the page after closing (${JSON.stringify(shut)})`);

    // Home and End in an empty field; Tab leaves the results alone.
    await focus(p, "#cat-cmd-1 input");
    const active = () =>
      p.$$eval(
        "#cat-cmd-1 a[role=option], #cat-cmd-1 button[role=option]",
        (rows) =>
          `${
            rows.findIndex((el) => el.hasAttribute("data-active") || el.getAttribute("aria-selected") === "true")
          }/${rows.length}`,
      );
    await press(p, "End");
    const last = await active();
    await press(p, "Home");
    check(last === "2/3" && await active() === "0/3", `palette: End ${last}, Home ${await active()}`);
    await press(p, "Tab");
    check(
      await p.evaluate(() => !document.activeElement?.closest("#cat-cmd-1 [role=option]")),
      "palette: Tab stops on a result",
    );
  });

  // E-07, E-08: connectors join the marks and cross nothing.
  await r3At(group, "wizard", { width: 390, still: true }, async (p) => {
    const bad = await p.evaluate(() => {
      const out: string[] = [];
      document.querySelectorAll<HTMLElement>(".wizard").forEach((w) => {
        if (!w.getClientRects().length) return;
        const vertical = w.classList.contains("wizard--vertical");
        const steps = [...w.querySelectorAll<HTMLElement>(".wizard__step")];
        steps.forEach((step, i) => {
          const mark = step.querySelector(".wizard__step-index")!.getBoundingClientRect();
          const next = steps[i + 1]?.querySelector(".wizard__step-index")?.getBoundingClientRect();
          if (!next) return;
          if (vertical) {
            const line = getComputedStyle(step, "::after");
            const height = parseFloat(line.height);
            const left = step.getBoundingClientRect().left + parseFloat(line.left);
            if (line.position !== "absolute" || height < 8 || Math.abs(left - (mark.left + mark.width / 2)) > 2) {
              out.push(`vertical ${i}: ${line.position} ${height} at ${left}`);
            }
            if (next.top - mark.bottom < height) out.push(`vertical ${i}: the line is longer than the gap`);
          } else if (step.scrollWidth > step.clientWidth + 1 || next.left < mark.right) {
            out.push(`narrow ${i}: ${step.scrollWidth} in ${step.clientWidth}`);
          }
        });
      });
      return out;
    });
    check(!bad.length, `wizard: connectors (${bad.join("; ")})`);
  });

  // Wave 0: Escape closes the phone menu through the shared layers.
  await r3At(group, "navbar", { width: 390, still: true }, async (p) => {
    const toggle = "nav.navbar .navbar__toggle[data-toggle]";
    await focus(p, toggle);
    const name = () => p.$eval(toggle, (el) => `${el.getAttribute("aria-label")}/${el.getAttribute("aria-expanded")}`);
    const seen = [await name()];
    await press(p, "Enter");
    await pause(150);
    seen.push(await name());
    await press(p, "Tab", "Escape");
    await pause(200);
    seen.push(await name());
    const back = await p.$eval(toggle, (el) => el === document.activeElement);
    check(
      seen.join() === "Open menu/false,Close menu/true,Open menu/false" && back,
      `navbar: the phone menu's name and Escape (${seen.join()}, focus back: ${back})`,
    );
  });

  // Wave 0: a ghost button on a hovered row still answers the pointer.
  for (const scheme of ["light", "dark"] as const) {
    await r3At(group, "list-group", { scheme, still: true }, async (p) => {
      const sel = ".list-group__item--stretched .list-group__actions .btn--ghost";
      if (!await p.$(sel)) return void fail("list-group: no row with a ghost action in the catalogue");
      await p.$eval(sel, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      await pause(100);
      await p.hover(sel);
      await pause(100);
      const [button, row] = await p.$eval(sel, (el) => [
        getComputedStyle(el).backgroundColor,
        getComputedStyle(el.closest(".list-group__item")!).backgroundColor,
      ]);
      check(button !== row, `list-group ${scheme}: the action hovers in the row's ground (${button})`);
    });
  }

  // Minors: a threshold of 0 is a threshold.
  await r3At(group, "back-to-top", { still: true }, async (p) => {
    const shown = await p.evaluate(async () => {
      const own = document.querySelector<HTMLElement>("[data-back-to-top]")!;
      const zero = own.cloneNode(true) as HTMLElement;
      zero.setAttribute("data-back-to-top-threshold", "0");
      zero.removeAttribute("id");
      zero.hidden = true;
      document.body.append(zero);
      await new Promise((r) => setTimeout(r, 100));
      document.body.style.minHeight = "3000px";
      scrollTo({ top: 40, behavior: "instant" });
      await new Promise((r) => setTimeout(r, 400));
      return !zero.hidden && getComputedStyle(zero).visibility !== "hidden" &&
        getComputedStyle(zero).display !== "none";
    });
    check(shown, "back-to-top: a threshold of 0 still waits for 600px");
  });

  // X2-14: the folded crumbs are menu rows.
  await r3At(group, "breadcrumb", { still: true }, async (p) => {
    const rows = await p.$$eval(".breadcrumb__menu-link", (links) =>
      links.map((el) => {
        const cs = getComputedStyle(el);
        return `${cs.minHeight} ${cs.paddingInlineStart} ${cs.fontSize}`;
      }));
    check(rows.length > 0 && rows.every((r) => r === "36px 12px 15px"), `breadcrumb: folded rows (${rows.join("; ")})`);
  });

  // No id twice on the tabs page.
  await r3At(group, "tabs", {}, async (p) => {
    const twice = await p.evaluate(() => {
      const ids = [...document.querySelectorAll("[role=tab], [role=tabpanel]")].map((el) => el.id);
      return ids.filter((id, i) => id && ids.indexOf(id) !== i);
    });
    check(!twice.length, `tabs: ids used twice (${twice.join()})`);
  });
}

/* ---------------------------------------------------------------------------
 * review3Docs: docs and the demo site.
 * Owned by one builder. Nothing outside this function changes with it.
 * ------------------------------------------------------------------------- */
export async function review3Docs(group: string): Promise<void> {
  // The theme builder with the system in dark mode and no choice stored: the page shows the dark palette, so
  // that is the one a colour edits, and the edit is on screen at once.
  await r3Page(group, "forms", "foundations/theme-builder.html", { scheme: "dark" }, async (p) => {
    const got = await p.evaluate(() => {
      const root = document.documentElement;
      const swatch = document.querySelector<HTMLInputElement>("[data-tb-kind=color][data-tb-token='--color-accent']")!;
      const palette = document.querySelector<HTMLInputElement>("#tb-scheme input:checked")?.value;
      swatch.value = "#12ab34";
      swatch.dispatchEvent(new Event("input", { bubbles: true }));
      return { palette, accent: getComputedStyle(root).getPropertyValue("--color-accent").trim() };
    });
    if (got.palette !== "dark") fail(`theme builder: a dark system edits the ${got.palette} palette`);
    if (got.accent !== "#12ab34") {
      fail(`theme builder: a colour edited under a dark system does not show (${got.accent})`);
    }
  });
  // Text written with backticks in a case label, a note or a blurb is drawn as code.
  await r3Page(group, "forms", "components/input.html", {}, async (p) => {
    const raw = await p.$$eval(
      ".cat-case__label, .site-usage__title, .site-usage .text-muted, .page-header",
      (els) => els.map((el) => el.textContent ?? "").filter((text) => text.includes("`")),
    );
    if (raw.length) fail(`input page: raw backticks in ${raw.join(" | ")}`);
  });
}

/* ---------------------------------------------------------------------------
 * decidedSite: the demo site: the command palette and the component pages.
 * Decisions round (2026-12-25). Owned by one builder. Nothing outside this function changes with it.
 * ------------------------------------------------------------------------- */
export async function decidedSite(_group: string): Promise<void> {
}

/* ---------------------------------------------------------------------------
 * decidedApp: the example app: CSRF on every post.
 * Decisions round (2026-12-25). Owned by one builder. Nothing outside this function changes with it.
 * ------------------------------------------------------------------------- */
export async function decidedApp(_group: string): Promise<void> {
}

/* ---------------------------------------------------------------------------
 * decidedNav: navigation, density and display: what the owner decided.
 * Decisions round (2026-12-25). Owned by one builder. Nothing outside this function changes with it.
 * ------------------------------------------------------------------------- */
export async function decidedNav(group: string): Promise<void> {
  const centre = (p: Page, selector: string) =>
    p.$eval(selector, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  // 11: every row that reads as a control moves by what the field beside it moves by.
  for (const touch of [false, true]) {
    await r3At(group, "tree", { width: touch ? 390 : 1280, touch, still: true }, async (p) => {
      const at = await p.evaluate(() => {
        const heights = (density: string) => {
          const root = document.getElementById(`cat-density-${density}`)!;
          const h = (selector: string) => root.querySelector(selector)?.getBoundingClientRect().height ?? 0;
          return {
            field: h(".input"),
            option: h(".combobox__option"),
            command: h(".command__item"),
            menu: h(".menu__link"),
            tree: h(".tree__row"),
            list: h(".list-group__item"),
            tab: h(".tabs__tab"),
            page: h(".pagination__item--nav .pagination__link"),
            nav: h(".navbar__link") || 0,
          };
        };
        return { compact: heights("compact"), normal: heights("default"), comfortable: heights("comfortable") };
      });
      type Row = keyof typeof at.normal;
      for (const row of Object.keys(at.normal) as Row[]) {
        if (row === "field" || (touch && row === "nav")) continue; // folded into the phone menu
        const [less, base, more] = [at.compact[row], at.normal[row], at.comfortable[row]];
        if (touch) {
          check(
            Math.min(less, base, more) >= 43.9,
            `density: on a touch screen the ${row} row is under 44px (${less} / ${base} / ${more})`,
          );
          continue;
        }
        // The small control moves by 4.5px, the medium one by 5.4.
        const near = (d: number) => d >= 4 && d <= 5.6;
        check(
          near(base - less) && near(more - base),
          `density: the ${row} row does not follow (compact ${less}, default ${base}, comfortable ${more}; the field ${at.compact.field}, ${at.normal.field}, ${at.comfortable.field})`,
        );
      }
      if (!touch) {
        const n = at.normal;
        check(
          n.option === 35.5 && n.command === 35.5 && n.menu === 36 && n.tree === 30 && n.list === 46.5 &&
            n.page === 32,
          `density: a row's height at the default density changed (${JSON.stringify(n)})`,
        );
      }
    });
  }

  // The clip's copy of a strip has the tabs' own boxes at every size and density.
  await r3At(group, "tabs", { still: true, reduced: true }, async (p) => {
    const off = await p.evaluate(async () => {
      const bad: string[] = [];
      const tabs = document.getElementById("cat-tabs-clip")!.closest<HTMLElement>(".tabs")!;
      for (const size of ["", "tabs--sm", "tabs--lg"]) {
        for (const density of ["compact", "default", "comfortable"]) {
          tabs.classList.remove("tabs--sm", "tabs--lg");
          if (size) tabs.classList.add(size);
          tabs.parentElement!.setAttribute("data-density", density);
          await new Promise((d) => requestAnimationFrame(() => requestAnimationFrame(d)));
          const boxes = (s: string) =>
            [...tabs.querySelectorAll(`:scope > .tabs__list ${s}`)].map((e) => {
              const range = document.createRange();
              range.selectNodeContents(e);
              const r = range.getBoundingClientRect();
              return [r.left, r.top].map(Math.round).join();
            }).join(" ");
          if (boxes("> .tabs__tab") !== boxes(".tabs__clip-tab")) {
            bad.push(`${size || "md"} ${density}: ${boxes("> .tabs__tab")} / ${boxes(".tabs__clip-tab")}`);
          }
        }
      }
      return bad;
    });
    check(off.length === 0, `tabs: the clip's copy does not lie on the tabs (${off.join("; ")})`);
  });

  // 20h: the current step is the accent, not the warning.
  await r3At(group, "timeline", {}, async (p) => {
    const c = await p.evaluate(() => {
      const marker = document.querySelector(".timeline__item--current:not([class*='--accent']) .timeline__marker")!;
      const token = (name: string) => {
        const el = document.createElement("i");
        el.style.color = `var(${name})`;
        document.body.append(el);
        const out = getComputedStyle(el).color;
        el.remove();
        return out;
      };
      return { is: getComputedStyle(marker).color, accent: token("--color-accent"), warning: token("--color-warning") };
    });
    check(c.is === c.accent && c.is !== c.warning, `timeline: the current step's colour (${JSON.stringify(c)})`);
  });

  // 20i: the platform's own key, drawn and pressed; the neutral form without the script.
  for (const [platform, cap, spoken] of [["MacIntel", "⌘", "Meta+J"], ["Win32", "Ctrl", "Control+J"]] as const) {
    await r3At(group, "shortcuts", { still: true }, async (p) => {
      await p.evaluateOnNewDocument((value) => {
        Object.defineProperty(navigator, "platform", { get: () => value });
      }, platform);
      await p.reload({ waitUntil: "networkidle0" });
      const text = await p.$$eval("#cat-shortcut-keys .shortcut-keys", (els) => els[1].textContent);
      check(text === `${cap} K`, `shortcuts: mod+K reads "${text}" on ${platform}`);
      const late = await p.evaluate(async () => {
        const main = document.getElementById("main-content")!;
        const copy = document.querySelectorAll("#cat-shortcut-keys .shortcut-keys")[1].cloneNode(true) as HTMLElement;
        copy.querySelector("kbd")!.textContent = "Ctrl"; // as a swap brings it
        const button = document.createElement("button");
        button.id = "mod-probe";
        for (const [k, v] of [["data-shortcut", "mod+J"], ["data-shortcut-activate", ""]]) button.setAttribute(k, v);
        button.setAttribute("aria-keyshortcuts", "Control+J");
        button.textContent = "Probe";
        button.addEventListener("click", () => button.setAttribute("data-hit", ""));
        main.append(copy, button);
        await new Promise((d) => setTimeout(d, 60));
        return { text: copy.textContent, keys: button.getAttribute("aria-keyshortcuts") };
      });
      check(
        late.text === `${cap} K` && late.keys === spoken,
        `shortcuts: a mod key that arrives later, on ${platform} (${JSON.stringify(late)})`,
      );
      const hit = async (key: "Meta" | "Control") => {
        await p.$eval("#mod-probe", (el) => el.removeAttribute("data-hit"));
        await p.keyboard.down(key);
        await p.keyboard.press("j");
        await p.keyboard.up(key);
        return await p.$eval("#mod-probe", (el) => el.hasAttribute("data-hit"));
      };
      const [meta, ctrl] = [await hit("Meta"), await hit("Control")];
      check(
        meta === (cap === "⌘") && ctrl === (cap === "Ctrl"),
        `shortcuts: mod+J on ${platform} answers ⌘J ${meta}, Ctrl+J ${ctrl}`,
      );
      await p.click("#cat-shortcuts-open");
      const row = await p.$$eval(
        "#cat-shortcuts-dialog .shortcuts__row",
        (els) =>
          els.find((e) => e.textContent!.includes("Open the palette"))?.querySelector(".shortcut-keys")?.textContent,
      );
      check(row === `${cap} K`, `shortcuts: the ? dialog draws mod+K as "${row}" on ${platform}`);
    });
  }
  await r3At(group, "shortcuts", { js: false }, async (p) => {
    const text = await p.$$eval("#cat-shortcut-keys .shortcut-keys", (els) => els[1].textContent);
    check(text === "Ctrl K", `shortcuts: without the script mod+K reads "${text}"`);
  });

  // 20j: the phone menu closes once focus is outside it.
  await r3At(group, "navbar", { width: 390, still: true }, async (p) => {
    const open = (on: boolean) =>
      p.evaluate((want) => {
        const toggle = [...document.querySelectorAll<HTMLElement>("#main-content .navbar__toggle[data-toggle]")].find(
          (t) => {
            const menu = document.querySelector(t.getAttribute("data-toggle")!);
            return t.getClientRects().length && menu?.querySelector("a[href]");
          },
        )!;
        toggle.id ||= "nav-probe";
        const menu = document.querySelector<HTMLElement>(toggle.getAttribute("data-toggle")!)!;
        if (menu.classList.contains("is-open") !== want) toggle.click();
        menu.setAttribute("data-nav-probe", "");
        return toggle.id;
      }, on);
    const isOpen = () => p.$eval("[data-nav-probe]", (el) => el.classList.contains("is-open"));
    const toggle = await open(true);
    await centre(p, `#${toggle}`);
    await p.focus(`#${toggle}`);
    check(await isOpen(), "navbar: focus on the toggle closed the phone menu");
    await p.keyboard.press("Tab");
    const inside = await p.$eval("[data-nav-probe]", (el) => el.contains(document.activeElement));
    check(inside && await isOpen(), "navbar: the phone menu does not take the Tab after its toggle, or closed on it");
    // A panel drawn elsewhere in the page but opened from the menu keeps it.
    const kept = await p.evaluate(async () => {
      const menu = document.querySelector<HTMLElement>("[data-nav-probe]")!;
      const panel = document.createElement("div");
      const inner = document.createElement("button");
      const from = document.createElement("button");
      panel.append(inner);
      menu.append(from);
      document.getElementById("main-content")!.append(panel);
      // deno-lint-ignore no-explicit-any
      const { uiLayer } = globalThis as any;
      uiLayer.open(panel, { close: () => {}, trigger: from });
      inner.focus();
      const held = menu.classList.contains("is-open");
      uiLayer.closed(panel);
      // So does a dialog over the page.
      const dialog = document.createElement("dialog");
      const ok = document.createElement("button");
      dialog.append(ok);
      document.body.append(dialog);
      from.focus();
      dialog.showModal();
      ok.focus();
      const under = menu.classList.contains("is-open");
      dialog.close();
      from.focus();
      panel.remove();
      dialog.remove();
      await new Promise((d) => setTimeout(d, 0));
      return { held, under };
    });
    check(kept.held, "navbar: the phone menu closed while a panel opened from it held focus");
    check(kept.under, "navbar: the phone menu closed under a dialog");
    // Tab until focus is past the menu.
    for (let i = 0; i < 60; i++) {
      await p.keyboard.press("Tab");
      if (!await p.$eval("[data-nav-probe]", (el) => el.contains(document.activeElement))) break;
    }
    const after = await p.evaluate(() => ({
      open: document.querySelector("[data-nav-probe]")!.classList.contains("is-open"),
      expanded: document.getElementById("nav-probe")?.getAttribute("aria-expanded") ??
        document.querySelector("[data-nav-probe]")!.id,
      body: document.activeElement === document.body,
    }));
    check(
      !after.open && !after.body,
      `navbar: focus left the phone menu and it stayed open (${JSON.stringify(after)})`,
    );
  });

  // 20k: a disabled node answers no click and no key; the children of an open one still work.
  await r3At(group, "tree", { still: true }, async (p) => {
    const T = "#cat-tree-disabled";
    await centre(p, T);
    const active = () => p.evaluate(() => document.activeElement?.id ?? "");
    await p.evaluate((sel) => {
      const heard: string[] = [];
      (window as unknown as { heard: string[] }).heard = heard;
      for (const name of ["tree:select", "tree:toggle"]) {
        document.querySelector(sel)!.addEventListener(
          name,
          (e) => heard.push(`${name} ${(e as CustomEvent).detail.id}`),
        );
      }
    }, T);
    await p.click(`${T}-1 > .tree__row .tree__text`);
    await p.click(`${T}-2 > .tree__row .tree__text`);
    await p.$eval(`${T}-2 > .tree__row .tree__toggle`, (el) => (el as HTMLElement).click());
    const clicked = await p.evaluate((sel) => ({
      heard: (window as unknown as { heard: string[] }).heard,
      hash: location.hash,
      focus: document.querySelector(sel)!.contains(document.activeElement),
      open: document.querySelector(`${sel}-2`)!.getAttribute("aria-expanded"),
    }), T);
    check(
      clicked.heard.length === 0 && clicked.hash === "" && !clicked.focus && clicked.open === "false",
      `tree: a disabled node answered a click (${JSON.stringify(clicked)})`,
    );
    await p.focus(`${T}-0`);
    const walk: string[] = [];
    for (const key of ["ArrowDown", "ArrowDown", "ArrowUp", "ArrowLeft", "p", "a", "Home", "End"] as const) {
      if (key === "a") await pause(700); // the type-ahead starts a new word
      await p.keyboard.press(key);
      walk.push((await active()).replace("cat-tree-disabled-", ""));
    }
    // Down: into the open branch, past Budget; ← has no usable parent; "p" matches only Payroll.
    check(
      walk.join(" ") === "3-0 4 3-0 3-0 3-0 4 0 4",
      `tree: the keys do not pass a disabled node (${walk.join(" ")})`,
    );
    const look = await p.$eval(
      `${T}-1 > .tree__row`,
      (el) => [getComputedStyle(el).cursor, getComputedStyle(el).color],
    );
    const plain = await p.$eval(`${T}-0 > .tree__row`, (el) => getComputedStyle(el).color);
    check(look[0] === "not-allowed" && look[1] !== plain, `tree: a disabled node does not look disabled (${look})`);
  });

  // 20n: the LogoCloud's pause button, from the keyboard; still static where nothing can press it.
  await r3At(group, "logo-cloud", {}, async (p) => {
    const C = "#cat-logos-marquee";
    await centre(p, C);
    await p.mouse.move(2, 2);
    const state = () =>
      p.$eval(C, (el) => {
        const button = el.querySelector("[data-pause]")!;
        const shown = (icon: string) =>
          getComputedStyle(button.querySelector(`[data-pause-icon="${icon}"]`)!).display !== "none";
        return [
          getComputedStyle(el.querySelector(".logo-cloud__track")!).animationPlayState,
          button.getAttribute("aria-pressed"),
          shown("play") ? "play" : shown("pause") ? "pause" : "",
        ].join();
      });
    const seen = [await state()];
    await p.focus(`${C} [data-pause]`);
    for (const key of ["Enter", "Space"] as const) {
      await p.keyboard.press(key);
      seen.push(await state());
    }
    check(
      seen.join(" ") === "running,false,pause paused,true,play running,false,pause",
      `logo-cloud: the pause button (${seen.join(" ")})`,
    );
  });
  for (const opts of [{ js: false }, { reduced: true }]) {
    await r3At(group, "logo-cloud", opts, async (p) => {
      const r = await p.$eval("#cat-logos-marquee", (el) => ({
        animation: getComputedStyle(el.querySelector(".logo-cloud__track")!).animationName,
        button: getComputedStyle(el.querySelector("[data-pause]")!).display,
      }));
      check(
        r.animation === "none" && r.button === "none",
        `logo-cloud: moving with no way to pause it (${JSON.stringify({ ...opts, ...r })})`,
      );
    });
  }
}
