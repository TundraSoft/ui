/// <reference lib="dom" />
/**
 * Marketing and media: sections, comparison tables, logo clouds, pricing, carousels, heroes.
 */
import type { Page } from "puppeteer-core";
import { browser, check, fail, fileOf, pause, r3At, root } from "./harness.ts";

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
export async function sectionCompareLogoChat(group: string): Promise<void> {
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
        t.labelled.length === 8 && t.labelled.every(Boolean),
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
        // A lazy image far below the fold never loads, and decode() then never settles.
        image.scrollIntoView({ block: "center", behavior: "instant" });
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
      // Grayscale keeps a badge's knocked-out word readable; muted flattens it to one grey.
      const shades = (sel: string) =>
        p.$eval(sel, async (img) => {
          const image = img as HTMLImageElement;
          image.scrollIntoView({ block: "center", behavior: "instant" });
          await image.decode();
          const style = getComputedStyle(image);
          const canvas = document.createElement("canvas");
          canvas.width = image.naturalWidth;
          canvas.height = image.naturalHeight;
          const ctx = canvas.getContext("2d")!;
          ctx.filter = style.filter;
          ctx.drawImage(image, 0, 0);
          const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
          let lo = 255, hi = 0, tint = 0;
          for (let i = 0; i < data.length; i += 4) {
            if (data[i + 3] < 255) continue;
            const l = (data[i] + data[i + 1] + data[i + 2]) / 3;
            lo = Math.min(lo, l);
            hi = Math.max(hi, l);
            tint = Math.max(tint, Math.abs(data[i] - data[i + 1]), Math.abs(data[i + 1] - data[i + 2]));
          }
          return { filter: style.filter, opacity: style.opacity, spread: Math.round(hi - lo), tint };
        });
      const gray = await shades("#cat-logos-badges img");
      const flat = await shades("#cat-logos-badges-muted img");
      check(
        gray.filter.includes("grayscale") && Number(gray.opacity) < 1 && gray.tint <= 2 && gray.spread >= 80 &&
          flat.spread <= 8,
        `logo-cloud (${mode}): grayscale does not keep a badge's word apart from its ground, or muted no longer flattens it (${
          JSON.stringify({ gray, flat })
        })`,
      );
      await p.hover("#cat-logos-badges .logo-cloud__item");
      await pause(350);
      const shown = await p.$eval("#cat-logos-badges img", (img) => {
        const style = getComputedStyle(img);
        return { filter: style.filter, opacity: style.opacity };
      });
      check(
        shown.filter === "none" && shown.opacity === "1",
        `logo-cloud (${mode}): a hovered grayscale logo stays grey or faded (${JSON.stringify(shown)})`,
      );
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

/* ------------------------------------------------ the pricing box mocks
 * PricingTable's numeric amounts roll between the periods (RollingNumber),
 * the saving badge pops in on yearly and leaves through uiMotion.exit, a
 * plan's seat field multiplies out to a rolling total and posts as a real
 * named field; at 375, under reduced motion, without the script and in
 * right-to-left. */
export async function pricingMocks(group: string): Promise<void> {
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
    `marketing: yearly shows the yearly amounts, the strips moved, "Save 21%" from the recommended plan (${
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

/** UI review, marketing: each finding of the review pinned (test-templates.ts has the markup half). */
export async function uiReviewMarketing(group: string): Promise<void> {
  if (group !== "marketing") return;
  const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));
  const open = async (name: string, width = 1280, dark = false, reduced = false) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([
      { name: "prefers-color-scheme", value: dark ? "dark" : "light" },
      { name: "prefers-reduced-motion", value: reduced ? "reduce" : "no-preference" },
    ]);
    await p.setViewport({ width, height: 800 });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (UI review marketing): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };
  const block = async (what: string, run: () => Promise<void>) => {
    try {
      await run();
    } catch (e) {
      fail(`UI review marketing — ${what}: threw ${e}`);
    }
  };

  // Hero inverse: the outline CTA reads on the dark ground (every token re-mapped), light and dark.
  await block("hero inverse", async () => {
    for (const dark of [false, true]) {
      const p = await open("hero", 1280, dark);
      const r = await p.evaluate(() => {
        const lum = (c: string) => {
          const [r, g, b] = (c.match(/[\d.]+/g) ?? []).map(Number).map((v) => {
            const s = v / 255;
            return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
          });
          return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        const ratio = (a: string, b: string) => {
          const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
          return (x + 0.05) / (y + 0.05);
        };
        const hero = document.getElementById("cat-hero-inverse")!;
        const ground = getComputedStyle(hero).backgroundColor;
        const outline = hero.querySelector<HTMLElement>(".btn--outline, .btn:not(.btn--primary):last-child")!;
        const title = hero.querySelector<HTMLElement>(".hero__title")!;
        return {
          ground,
          outline: ratio(getComputedStyle(outline).color, ground),
          title: ratio(getComputedStyle(title).color, ground),
        };
      });
      check(
        r.outline >= 4.5 && r.title >= 4.5,
        `marketing: inverse hero CTA / title do not read on the ground (${dark ? "dark" : "light"}: ${
          JSON.stringify(r)
        })`,
      );
      await p.close();
    }
  });

  // Hero media shadow is not clipped; parallax media never covers the actions.
  await block("hero shadow and parallax", async () => {
    for (const width of [768, 1280]) {
      const p = await open("hero", width);
      const r = await p.evaluate(async () => {
        const hero = document.querySelector<HTMLElement>(".hero .parallax")?.closest<HTMLElement>(".hero");
        if (!hero) return null;
        hero.scrollIntoView({ block: "end", behavior: "instant" });
        globalThis.scrollBy(0, 200);
        await new Promise((d) => requestAnimationFrame(() => requestAnimationFrame(d)));
        const media = hero.querySelector<HTMLElement>(".hero__media")!.getBoundingClientRect();
        const actions = hero.querySelector<HTMLElement>(".hero__actions")?.getBoundingClientRect();
        return {
          overflow: getComputedStyle(hero).overflowY,
          covers: actions
            ? media.top < actions.bottom - 1 && media.bottom > actions.top + 1 &&
              media.left < actions.right && media.right > actions.left
            : false,
        };
      });
      check(r && r.overflow !== "hidden", `marketing: the hero clips its media's shadow at ${width}`);
      check(r && !r.covers, `marketing: the hero's parallax media covers its actions at ${width}`);
      await p.close();
    }
  });

  // Heading scale: section h2 < hero md title < hero lg title at every band; h4 < h3.
  await block("heading scale", async () => {
    for (const width of [375, 768, 1440]) {
      const h = await open("hero", width);
      const hero = await h.evaluate(() => {
        const size = (sel: string) => {
          const el = document.querySelector<HTMLElement>(sel);
          return el ? parseFloat(getComputedStyle(el).fontSize) : 0;
        };
        return {
          lg: size(".hero--lg .hero__title, .hero:not(.hero--md) .hero__title"),
          md: size(".hero--md .hero__title"),
        };
      });
      await h.close();
      const s = await open("section", width);
      const sec = await s.evaluate(() => {
        const size = (sel: string) => {
          const el = document.querySelector<HTMLElement>(sel);
          return el ? parseFloat(getComputedStyle(el).fontSize) : 0;
        };
        return { h2: size("h2.section__title"), h3: size("h3.section__title"), h4: size("h4.section__title") };
      });
      await s.close();
      check(
        hero.lg > hero.md && hero.md > sec.h2 && sec.h2 > sec.h3 && sec.h3 >= sec.h4,
        `marketing: heading scale out of order at ${width} (${JSON.stringify({ hero, sec })})`,
      );
    }
  });

  // Pricing: excluded features struck and said; the Segmented toggle; 2×2 raise aligned; recommended first.
  await block("pricing", async () => {
    const p = await open("pricing", 1280);
    const r = await p.evaluate(() => {
      const off = document.querySelector<HTMLElement>("#cat-pricing-3 .pricing__feature--off")!;
      const label = off.querySelector<HTMLElement>(".pricing__feature-label")!;
      return {
        line: getComputedStyle(label).textDecorationLine,
        said: off.querySelector(".sr-only")?.textContent,
        toggle: !!document.querySelector("#cat-pricing-3 .segmented.pricing__toggle[role=radiogroup]"),
      };
    });
    check(
      r.line.includes("line-through") && r.said === ", Not included",
      `marketing: pricing excluded (${JSON.stringify(r)})`,
    );
    check(r.toggle, "marketing: the pricing toggle is not a Segmented");
    await p.close();

    const t = await open("pricing", 800);
    const two = await t.evaluate(() => {
      const plans = [...document.querySelectorAll<HTMLElement>("#cat-pricing-4 .pricing__plan")]
        .map((el) => el.getBoundingClientRect());
      return { tops: plans.map((b) => Math.round(b.top)), lefts: plans.map((b) => Math.round(b.left)) };
    });
    check(
      two.tops[0] === two.tops[1] && two.tops[2] === two.tops[3] && two.lefts[0] === two.lefts[2] &&
        two.tops[2] > two.tops[0],
      `marketing: the four-plan grid is not an aligned two by two at 800 (${JSON.stringify(two)})`,
    );
    await t.close();

    const ph = await open("pricing", 375);
    const first = await ph.evaluate(() => {
      const plans = [...document.querySelectorAll<HTMLElement>("#cat-pricing-first .pricing__plan")];
      const top = plans.reduce((a, b) => (a.getBoundingClientRect().top <= b.getBoundingClientRect().top ? a : b));
      return top.classList.contains("pricing__plan--recommended");
    });
    check(first, "marketing: recommendedFirst does not lead with the recommended plan on a phone");
    await ph.close();
  });

  // LogoCloud: the pause control stops the marquee for good.
  await block("logo cloud pause", async () => {
    const p = await open("logo-cloud", 1280);
    const r = await p.evaluate(async () => {
      const cloud = document.querySelector<HTMLElement>(".logo-cloud--marquee")!;
      cloud.scrollIntoView({ block: "center", behavior: "instant" });
      const track = cloud.querySelector<HTMLElement>(".logo-cloud__track")!;
      const before = getComputedStyle(track).animationPlayState;
      const button = cloud.querySelector<HTMLElement>(".logo-cloud__pause")!;
      button.click();
      await new Promise((d) => requestAnimationFrame(d));
      const box = button.getBoundingClientRect();
      return {
        before,
        after: getComputedStyle(track).animationPlayState,
        pressed: button.getAttribute("aria-pressed") === "true",
        name: button.getAttribute("aria-label"),
        size: Math.min(box.width, box.height),
      };
    });
    check(
      r.before === "running" && r.after === "paused" && r.pressed && !!r.name && r.size >= 24,
      `marketing: the logo cloud's pause control does not stop the marquee (${JSON.stringify(r)})`,
    );
    await p.close();
  });

  // Carousel: the stop control holds; changes are announced except while rotating; dots reach 3:1.
  await block("carousel", async () => {
    const p = await open("carousel", 1280);
    const r = await p.evaluate(async () => {
      const root = document.getElementById("cat-carousel-shots")!;
      root.scrollIntoView({ block: "center", behavior: "instant" });
      const status = document.querySelector<HTMLElement>('[data-ui-announcer="polite"]');
      const rotate = root.querySelector<HTMLButtonElement>("[data-pause]")!;
      const quiet = status?.textContent ?? "";
      rotate.click();
      const stopped = root.hasAttribute("data-carousel-stopped") && rotate.getAttribute("aria-pressed");
      root.querySelector<HTMLButtonElement>("[data-carousel-next]")!.click();
      await new Promise((d) => setTimeout(d, 900));
      const lum = (c: string) => {
        const [r, g, b] = (c.match(/[\d.]+/g) ?? []).map(Number).map((v) => {
          const s = v / 255;
          return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const dot = root.querySelector<HTMLElement>('.carousel__dot:not([aria-current="true"])')!;
      const page = getComputedStyle(document.body).backgroundColor;
      const [a, b] = [lum(getComputedStyle(dot, "::before").backgroundColor), lum(page)].sort((x, y) => y - x);
      return {
        quiet,
        stopped,
        said: document.querySelector('[data-ui-announcer="polite"]')?.textContent,
        dot: (a + 0.05) / (b + 0.05),
      };
    });
    check(r.quiet === "", `marketing: the carousel announced its first slide on load (${r.quiet})`);
    check(r.stopped === "true", `marketing: the carousel's pause control (${JSON.stringify(r)})`);
    check(/2 of/.test(r.said ?? ""), `marketing: a carousel step is not announced (${r.said})`);
    check(r.dot >= 3, `marketing: carousel dots are under 3:1 (${r.dot.toFixed(2)})`);
    await p.close();
  });

  // Testimonial: 4.6 read as 4.6, through the kit's Rating.
  await block("testimonial", async () => {
    const p = await open("testimonial", 1280);
    const r = await p.evaluate(() => {
      const rating = document.querySelector<HTMLElement>("#cat-testimonial-source .rating")!;
      const blocks = document.querySelector<HTMLElement>("#cat-testimonial-blocks .testimonial__quote")!;
      return {
        name: rating.getAttribute("aria-label"),
        part: !!rating.querySelector(".rating__star--part"),
        before: getComputedStyle(blocks.firstElementChild!, "::before").content,
        own: getComputedStyle(blocks, "::before").content,
        fr: getComputedStyle(document.querySelector("#cat-testimonial-fr .testimonial__quote")!, "::before").content,
      };
    });
    check(r.name === "4.6 out of 5 stars" && r.part, `marketing: testimonial 4.6 (${JSON.stringify(r)})`);
    check(r.before !== "none" && r.own === "none", `marketing: block quote marks (${JSON.stringify(r)})`);
    check(r.fr.includes("«"), `marketing: the quote marks are not localisable (${r.fr})`);
    await p.close();
  });

  // Lightbox: a step is announced; a failing image says so.
  await block("lightbox", async () => {
    const p = await open("lightbox", 1280);
    const r = await p.evaluate(async () => {
      document.getElementById("cat-lb-thumb-0")!.click();
      await new Promise((d) => setTimeout(d, 400));
      const dialog = document.getElementById("cat-lb")!;
      const status = dialog.querySelector<HTMLElement>('[data-ui-dialog-announcer="polite"]')!;
      const opened = status.textContent;
      dialog.querySelector<HTMLElement>("[data-lightbox-next]")!.click();
      await new Promise((d) => setTimeout(d, 400));
      const said = status.textContent;
      const img = dialog.querySelector<HTMLImageElement>("[data-lightbox-image]")!;
      const srcset = img.getAttribute("srcset");
      img.dispatchEvent(new Event("error"));
      const figure = dialog.querySelector<HTMLElement>("[data-lightbox-figure]")!;
      return {
        opened,
        said,
        srcset: !!srcset,
        error: figure.hasAttribute("data-error") && !dialog.querySelector<HTMLElement>("[data-lightbox-error]")!.hidden,
        scrim: getComputedStyle(dialog, "::backdrop").backgroundColor,
      };
    });
    check(
      r.opened === "" && r.said === "Image 2 of 6: Photograph 2",
      `marketing: lightbox announce (${JSON.stringify(r)})`,
    );
    check(r.srcset && r.error, `marketing: lightbox srcset / error state (${JSON.stringify(r)})`);
    check(/0\.9\)/.test(r.scrim), `marketing: the lightbox scrim is thin (${r.scrim})`);
    await p.close();
  });

  // CountUp: the width holds and the final value never shows before it counts.
  await block("count up", async () => {
    const p = await browser.newPage();
    await p.setViewport({ width: 1280, height: 800 });
    await p.goto(`file://${root}/${fileOf("reveal")}`, { waitUntil: "networkidle0", timeout: 30000 });
    const r = await p.evaluate(async () => {
      const el = document.getElementById("cat-count-up-int")!;
      // Below the fold, once the bundle ran (uiInit sets it up from DOMContentLoaded, before the first
      // paint): what it shows — not the sr-only copy a screen reader reads — is the start, never the answer.
      const atLoad = (el.querySelector("[aria-hidden]") ?? el).textContent!.trim();
      el.scrollIntoView({ block: "center", behavior: "instant" });
      const widths: number[] = [];
      const shown: string[] = [];
      for (let i = 0; i < 24; i++) {
        await new Promise((d) => setTimeout(d, 60));
        widths.push(el.getBoundingClientRect().width);
        shown.push((el.querySelector("[aria-hidden]") ?? el).textContent!.trim());
      }
      return { atLoad, widths, shown, text: el.textContent!.trim() };
    });
    check(
      r.atLoad !== "" && r.atLoad !== "1,840",
      `marketing: CountUp shows its final value before it counts (${r.atLoad})`,
    );
    // Without the script the figure is simply the final value.
    const plain = await browser.newPage();
    await plain.setJavaScriptEnabled(false);
    await plain.goto(`file://${root}/${fileOf("reveal")}`, { waitUntil: "load", timeout: 30000 });
    const noJs = await plain.$eval("#cat-count-up-int", (el) => (el as HTMLElement).innerText.trim());
    check(noJs === "1,840", `marketing: CountUp without the script does not show its value (${noJs})`);
    await plain.close();
    const finalAt = r.shown.indexOf("1,840");
    check(
      finalAt !== -1 && r.shown.slice(finalAt).every((t) => t === "1,840") && r.text === "1,840",
      `marketing: CountUp did not end on its value, or left it (${r.shown.join(" → ")})`,
    );
    check(
      r.widths.every((w) => Math.abs(w - r.widths[r.widths.length - 1]) < 1),
      `marketing: CountUp changes width while counting (${JSON.stringify(r.widths)})`,
    );
    await p.close();
  });

  // On a busy page a frame is stamped a little before the script that asked for it ran. Every frame here is
  // stamped 60 ms early: a count never opens below its start, and decoded text never opens nearly readable.
  await block("early frames", async () => {
    const early = async (name: string) => {
      const p = await browser.newPage();
      await p.setViewport({ width: 1280, height: 800 });
      await p.evaluateOnNewDocument(() => {
        const ask = globalThis.requestAnimationFrame.bind(globalThis);
        globalThis.requestAnimationFrame = (run) => ask((now) => run(now - 60));
      });
      await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
      return p;
    };
    const [reveal, effects] = await Promise.all([early("reveal"), early("effects")]);
    const shown = await reveal.evaluate(async () => {
      const el = document.getElementById("cat-count-up-int")!;
      const seen: string[] = [];
      new MutationObserver(() => seen.push((el.querySelector("[aria-hidden]") ?? el).textContent!.trim()))
        .observe(el, { childList: true, characterData: true, subtree: true });
      el.scrollIntoView({ block: "center", behavior: "instant" });
      for (let i = 0; i < 60 && el.hasAttribute("data-counting"); i++) await new Promise((d) => setTimeout(d, 50));
      return seen;
    });
    check(
      shown.length > 3 && shown.at(-1) === "1,840" && shown.every((t) => /^\d/.test(t)),
      `marketing: CountUp opens below its start on an early frame (${shown.slice(0, 6).join(" → ")} … ${shown.at(-1)})`,
    );
    const settled = await effects.evaluate(async () => {
      const el = document.querySelector<HTMLElement>("#cat-fx-decode h3")!;
      const seen: number[] = [];
      new MutationObserver(() => {
        const done = el.querySelector(".effect-decode__show > :first-child");
        if (done) seen.push(done.textContent!.length);
      }).observe(el, { childList: true, characterData: true, subtree: true });
      el.scrollIntoView({ block: "center", behavior: "instant" });
      for (let i = 0; i < 60 && !(seen.length && !el.classList.contains("is-decoding")); i++) {
        await new Promise((d) => setTimeout(d, 50));
      }
      return seen;
    });
    check(
      settled.length > 3 && settled.every((n, i) => !i || n >= settled[i - 1]),
      `marketing: decode shows letters before it settles them, on an early frame (${settled.slice(0, 8).join(", ")})`,
    );
    await reveal.close();
    await effects.close();
  });

  // FeatureGrid: a linked item answers the pointer.
  await block("feature grid hover", async () => {
    const p = await open("feature-grid", 1280);
    const link = await p.$("#cat-features-plain-links .feature-grid__item a");
    await link!.evaluate((a) => a.scrollIntoView({ block: "center", behavior: "instant" }));
    const before = await link!.evaluate((a) => getComputedStyle(a).textDecorationLine);
    await link!.hover();
    await sleep(250);
    const after = await link!.evaluate((a) => getComputedStyle(a).textDecorationLine);
    check(
      before !== after && after.includes("underline"),
      `marketing: a linked feature has no hover (${before} → ${after})`,
    );
    await p.close();
  });

  // SiteFooter: one nav landmark, inverse ground reads.
  await block("site footer", async () => {
    const p = await open("site-footer", 1280);
    const r = await p.evaluate(() => {
      const full = document.getElementById("cat-footer-full")!;
      const inv = document.getElementById("cat-footer-inverse")!;
      return {
        navs: full.querySelectorAll("nav").length,
        named: [...full.querySelectorAll(".site-footer__social-link")].every((a) => a.getAttribute("aria-label")),
        ground: getComputedStyle(inv).backgroundColor,
        link: getComputedStyle(inv.querySelector(".site-footer__link")!).color,
      };
    });
    check(r.navs === 1 && r.named, `marketing: footer landmarks / social names (${JSON.stringify(r)})`);
    check(r.ground !== r.link, `marketing: the inverse footer's links vanish (${JSON.stringify(r)})`);
    await p.close();
  });
}

/* ---------------------------------------------------------------------------
 * review3G: slice G: marketing, media, admin demo, sample themes.
 * Owned by one builder. Nothing outside this function changes with it.
 * ------------------------------------------------------------------------- */
export async function review3G(group: string): Promise<void> {
  /** Records what the page says to a screen reader from now on. */
  const listen = (p: Page) =>
    p.evaluate(() => {
      const w = window as unknown as {
        r3Said: string[];
        uiLive: { announce: (text: string | string[], options?: unknown) => void };
      };
      w.r3Said = [];
      const say = w.uiLive.announce;
      w.uiLive.announce = (text, options) => {
        w.r3Said.push([text].flat().join(" "));
        say(text, options);
      };
    });
  const said = (p: Page) => p.evaluate(() => (window as unknown as { r3Said: string[] }).r3Said.splice(0).join(" | "));
  const centre = (p: Page, sel: string) =>
    p.$eval(sel, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));

  /* ---------------------------------------------------- BeforeAfter */
  // A finger's drag: the range it lands on loses its implicit capture as the
  // drag takes over, which used to end the drag at its first step.
  await r3At(group, "before-after", { touch: true }, async (p) => {
    const cdp = await p.createCDPSession();
    for (const side of ["horizontal", "vertical"]) {
      const sel = `#cat-ba-${side}`;
      await centre(p, sel);
      const box = await p.$eval(sel, (el) => {
        const r = el.getBoundingClientRect();
        return { x: r.left, y: r.top, w: r.width, h: r.height };
      });
      const at = (share: number) =>
        side === "horizontal"
          ? { x: box.x + box.w * share, y: box.y + box.h / 2 }
          : { x: box.x + box.w / 2, y: box.y + box.h * share };
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [at(0.3)] });
      for (let i = 1; i <= 10; i++) {
        await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [at(0.3 + i * 0.05)] });
        await pause(16);
      }
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      const value = await p.$eval(`${sel} .before-after__range`, (el) => Number((el as HTMLInputElement).value));
      check(Math.abs(value - 80) <= 2, `before-after ${side}: a touch drag to 80% left the divider at ${value}%`);
    }
    await cdp.detach();
  });
  // A cancelled reset leaves the divider; a real one takes it back.
  await r3At(group, "before-after", {}, async (p) => {
    const r = await p.evaluate(async () => {
      const root = document.getElementById("cat-ba-scene")!;
      const form = document.createElement("form");
      root.before(form);
      form.append(root);
      const range = root.querySelector<HTMLInputElement>(".before-after__range")!;
      const drawn = () => root.style.getPropertyValue("--before-after-pos");
      range.value = "90";
      range.dispatchEvent(new Event("input", { bubbles: true }));
      form.addEventListener("reset", (event) => event.preventDefault(), { once: true });
      form.reset();
      await new Promise((d) => setTimeout(d, 30));
      const kept = drawn();
      form.reset();
      await new Promise((d) => setTimeout(d, 30));
      return { kept, back: drawn(), text: range.getAttribute("aria-valuetext") };
    });
    check(
      r.kept === "90%" && r.back === "50%" && r.text === "50% after",
      `before-after: a form reset (${JSON.stringify(r)})`,
    );
  });

  /* ------------------------------------------------------- Carousel */
  const cards = "#cat-carousel-cards";
  const row = (p: Page, sel: string) =>
    p.$eval(sel, (el) => {
      const track = el.querySelector<HTMLElement>("[data-carousel-track]")!;
      const button = (name: string) => el.querySelector<HTMLButtonElement>(`[data-carousel-${name}]`);
      return {
        dot: Number(el.querySelector("[data-carousel-to][aria-current]")?.getAttribute("data-carousel-to") ?? -1),
        prev: button("prev")?.disabled,
        next: button("next")?.disabled,
        x: Math.round(Math.abs(track.scrollLeft)),
        end: Math.round(track.scrollWidth - track.clientWidth),
        focus: document.activeElement === track,
        tab: track.getAttribute("tabindex"),
        bar: !!el.querySelector<HTMLElement>(".carousel__bar")?.getClientRects().length,
      };
    });
  for (const width of [1024, 1280, 1920]) {
    await r3At(group, "carousel", { width, reduced: true }, async (p) => {
      await listen(p);
      await centre(p, cards);
      await p.focus(`${cards} [data-carousel-next]`);
      await p.keyboard.press("Enter");
      // The rest at the page's own pace: a position is said once presses stop for 250ms, and a busy machine puts
      // more than that between two key events.
      await p.evaluate(async () => {
        for (let i = 0; i < 5; i++) {
          (document.activeElement as HTMLElement).click();
          await new Promise((r) => setTimeout(r, 60));
        }
      });
      const end = await row(p, cards);
      check(
        end.dot === 5 && end.next === true && Math.abs(end.x - end.end) <= 2,
        `carousel (${width}): at the end of a row of three (${JSON.stringify(end)})`,
      );
      check(end.focus, `carousel (${width}): focus is lost with the Next button that ran out`);
      await pause(300);
      const words = await said(p);
      check(words === "6 of 6", `carousel (${width}): the last slide is announced once (${words})`);
      // Back from the end moves the row, though the slides before the last are on screen already.
      await p.$eval(`${cards} [data-carousel-prev]`, (el) => (el as HTMLElement).click());
      await pause(80);
      const back = await row(p, cards);
      check(back.x < end.x - 50 && !back.next, `carousel (${width}): Previous from the end (${JSON.stringify(back)})`);
    });
  }
  await r3At(group, "carousel", { reduced: true }, async (p) => {
    await p.focus(`${cards} [data-carousel-track]`);
    await p.keyboard.press("End");
    await pause(80);
    const end = await row(p, cards);
    await p.keyboard.press("Home");
    await pause(80);
    const home = await row(p, cards);
    check(end.dot === 5 && home.dot === 0 && home.x <= 2, `carousel: Home/End (${JSON.stringify({ end, home })})`);
    const inside = await p.evaluate((sel) => {
      const button = document.createElement("button");
      button.textContent = "In a slide";
      document.querySelector(`${sel} [data-carousel-slide]`)!.append(button);
      button.focus();
      const event = new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true });
      button.dispatchEvent(event);
      return event.defaultPrevented;
    }, cards);
    await pause(80);
    check(!inside && (await row(p, cards)).x <= 2, "carousel: it takes the arrow keys from a control inside a slide");
    const named = await p.$eval(`${cards} [data-carousel-track]`, (el) => [el.getAttribute("role"), el.ariaLabel]);
    check(named.join() === "group,Slides", `carousel: the track has no role or name (${named})`);
    // Reduced motion stacks this one: a list, no tab stop.
    const stacked = await row(p, "#cat-carousel-sides");
    check(stacked.tab === null, "carousel: a stacked carousel's track is still a tab stop");
  });
  await r3At(group, "carousel", {}, async (p) => {
    const fits = await row(p, "#cat-carousel-auto");
    check(!fits.bar && fits.tab === null, `carousel: every slide fits, yet it has controls (${JSON.stringify(fits)})`);
    await p.setViewport({ width: 375, height: 800 });
    await pause(200);
    const over = await row(p, "#cat-carousel-auto");
    check(over.bar && over.tab === "0", `carousel: no controls once the slides overflow (${JSON.stringify(over)})`);
  });
  await r3At(group, "carousel", { rtl: true, reduced: true }, async (p) => {
    await p.$eval(`${cards} [data-carousel-next]`, (el) => (el as HTMLElement).click());
    await pause(80);
    const r = await row(p, cards);
    check(r.x > 50 && r.dot === 1, `carousel: Next right to left (${JSON.stringify(r)})`);
  });
  // An explicit start runs with focus still on the button, until focus enters the slides.
  await r3At(group, "carousel", {}, async (p) => {
    const shots = "#cat-carousel-shots";
    await centre(p, shots);
    await pause(200);
    await p.focus(`${shots} [data-pause]`);
    const paused = () => p.$eval(shots, (el) => el.hasAttribute("data-carousel-paused"));
    const focused = await paused();
    await p.keyboard.press("Enter");
    const stopped = await paused();
    await p.keyboard.press("Enter");
    const started = !(await paused());
    await p.focus(`${shots} [data-carousel-track]`);
    const held = await paused();
    check(
      focused && stopped && started && held,
      `carousel: the pause button pressed again (${JSON.stringify({ focused, stopped, started, held })})`,
    );
  });

  /* ------------------------------------------------------- Lightbox */
  await r3At(group, "lightbox", { reduced: true }, async (p) => {
    await listen(p);
    await p.evaluate(() => {
      const heard: string[] = [];
      (window as unknown as { r3Heard: string[] }).r3Heard = heard;
      for (const name of ["lightbox:open", "lightbox:close"]) {
        document.addEventListener(name, (event) => heard.push(`${name} ${(event.target as HTMLElement).id}`));
      }
    });
    const link = await p.$eval("#cat-lb-thumb-1", (el) => el.getAttribute("aria-haspopup"));
    await p.click("#cat-lb-thumb-1");
    const counter = () => p.$eval("#cat-lb [data-lightbox-counter]", (el) => el.textContent);
    await p.keyboard.press("End");
    const last = await counter();
    await p.keyboard.press("Home");
    const first = await counter();
    const words = await said(p);
    await p.keyboard.press("Escape");
    // It fades out for 150ms before it closes, longer on a busy machine: wait for the event, not for a time.
    await p.waitForFunction(
      () => (window as unknown as { r3Heard: string[] }).r3Heard.some((e) => e.startsWith("lightbox:close")),
      { timeout: 5000 },
    ).catch(() => {});
    check(link === "dialog", "lightbox: the link does not say it opens a dialog");
    check(last === "6 / 6" && first === "1 / 6", `lightbox: Home/End (${last}, ${first})`);
    check(/^Image 6 of 6: .* \| Image 1 of 6: /.test(words), `lightbox: steps announced (${words})`);
    const heard = await p.evaluate(() => (window as unknown as { r3Heard: string[] }).r3Heard.join());
    check(heard === "lightbox:open cat-lb,lightbox:close cat-lb", `lightbox: its events (${heard})`);
    const one = await p.evaluate(() => {
      document.querySelector<HTMLElement>('[data-lightbox="#cat-lb-one"]')!.click();
      return {
        // A closed dialog shows none of them either.
        open: document.querySelector<HTMLDialogElement>("#cat-lb-one")!.open,
        shown: [...document.querySelectorAll("#cat-lb-one :is([data-lightbox-counter], .lightbox__nav)")]
          .filter((el) => el.getClientRects().length).length,
      };
    });
    check(one.open, "lightbox: the single-image one did not open");
    check(one.shown === 0, `lightbox: a single image shows ${one.shown} of its counter and arrows`);
  });

  /* -------------------------------------------------------- Pricing */
  await r3At(group, "pricing", {}, async (p) => {
    const gaps = await p.$$eval("#cat-pricing-3 .pricing__plan", (plans) =>
      plans.map((plan) => {
        const price = plan.querySelector(".pricing__amount")!.getBoundingClientRect();
        return Math.round(plan.querySelector(".pricing__features")!.getBoundingClientRect().top - price.bottom);
      }));
    check(gaps.length > 1 && gaps.every((g) => g === 24), `pricing: a hole between price and features (${gaps})`);
    await listen(p);
    const pick = (value: string) =>
      p.$eval(`#cat-pricing-roll [data-pricing-period][value=${value}]`, (el) => (el as HTMLElement).click());
    await pick("yearly");
    const words = await said(p);
    check(/^\S.* prices shown$/.test(words), `pricing: the period change is not announced (${words})`);
    // Options Intl refuses, in a build without rolling-number.js: the plain figure, no throw.
    await p.evaluate(() => {
      delete (window as unknown as { uiRollingNumber?: unknown }).uiRollingNumber;
      document.querySelectorAll("#cat-pricing-roll [data-rolling-number]").forEach((el) =>
        el.setAttribute("data-format", '{"style":"currency"}')
      );
    });
    await pick("monthly");
    const plain = await p.$eval("#cat-pricing-roll [data-pricing-price]", (el) => el.textContent!.trim());
    check(/^\d+$/.test(plain), `pricing: options Intl refuses (${plain})`);
  });
  // Where the plans wrap, the rows of cards keep their gap.
  await r3At(group, "pricing", { width: 800 }, async (p) => {
    const gap = await p.evaluate(() => {
      const plans = [...document.querySelectorAll(".pricing--4 .pricing__plan")].map((el) =>
        el.getBoundingClientRect()
      );
      const below = plans.find((r) => r.top >= plans[0].bottom);
      return below ? Math.round(below.top - plans[0].bottom) : -1;
    });
    check(gap === 16, `pricing: ${gap}px between wrapped rows of plans`);
  });
  await r3At(group, "pricing", { rtl: true }, async (p) => {
    const off = await p.$$eval(".pricing__badge", (badges) =>
      badges.map((badge) => {
        const b = badge.getBoundingClientRect();
        const c = badge.parentElement!.getBoundingClientRect();
        return Math.round(Math.abs(b.left + b.width / 2 - (c.left + c.width / 2)));
      }));
    check(off.length > 0 && off.every((n) => n <= 1), `pricing: the badge is off centre right to left (${off})`);
  });

  /* ----------------------------------------------------------- Hero */
  await r3At(group, "hero", {}, async (p) => {
    const r = await p.$eval(".hero--accent", (el) => {
      const image = () => getComputedStyle(el).backgroundImage;
      const own = image();
      (el as HTMLElement).style.setProperty("--hero-backdrop", "radial-gradient(red, blue)");
      return { own, set: image() };
    });
    check(
      r.own.startsWith("linear-gradient") && r.set.startsWith("radial-gradient"),
      `hero: the accent ground ignores --hero-backdrop (${JSON.stringify(r)})`,
    );
  });
}
