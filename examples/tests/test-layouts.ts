/// <reference lib="dom" />
/**
 * Every layout frame (demo/frames/<name>.html — the standalone pages the
 * site's layout pages preview) at every viewport band: 375 (phone), 667×375 (phone
 * landscape), 768 (tablet), 1024 (laptop), 1440 and 1920 (wide). Per
 * band it asserts: no horizontal page overflow; the main content region
 * exists and is within its width cap; the navigation is reachable (a
 * visible nav, or a drawer toggle that actually opens it); and no console
 * errors. Screenshots per band land in .test-output/layouts/.
 */
import { ensureDir, realPath } from "@tundralibs/compat/file";
import { exit } from "@tundralibs/compat/runtime";
import { html, render } from "@tundralibs/rapid/ui";
import { Hero } from "../../components/hero/hero.ts";
import { Navbar } from "../../components/navbar/navbar.ts";
import { StackedLayout } from "../../layouts/stacked/stacked.ts";
import { closeIsolated, isNetworkNoise, isolatedPage, launch, pool } from "./browser.ts";

const outDir = ".test-output/layouts";
await ensureDir(outDir);
const root = await realPath("demo/frames");

const layouts = ["stacked", "sidebar", "rail", "split", "article", "docs", "auth", "focus", "sidebar-tab-bar"];
const bands = [
  { name: "phone", width: 375, height: 740 },
  { name: "phone-landscape", width: 667, height: 375 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "laptop", width: 1024, height: 768 },
  { name: "wide", width: 1440, height: 900 },
  { name: "ultrawide", width: 1920, height: 1080 },
];

const issues: string[] = [];
const fail = (s: string) => issues.push(s);
const pause = (ms = 250) => new Promise((r) => setTimeout(r, ms));

const browser = await launch();

// CONCURRENCY layout × band pages at a time, each tab in a context of its own.
await pool(layouts.flatMap((name) => bands.map((band) => ({ name, band }))), async ({ name, band }) => {
  const page = await isolatedPage(browser);
  const tag = `${name}@${band.name}`;
  page.on("pageerror", (e) => fail(`${tag}: pageerror ${e}`));
  page.on(
    "console",
    (m) =>
      (m.type() === "error" || m.type() === "warn") && !isNetworkNoise(m) &&
      fail(`${tag}: console.${m.type()} ${m.text()}`),
  );
  await page.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
  await page.setViewport({ width: band.width, height: band.height });
  await page.goto(`file://${root}/${name}.html`, { waitUntil: "networkidle0" });
  await page.evaluate(() => localStorage.clear());
  await pause();

  // 1. No horizontal overflow of the page itself.
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (overflow > 0) fail(`${tag}: page overflows by ${overflow}px`);

  // 2. Content region exists and respects its cap.
  const content = await page.evaluate(() => {
    const el = document.getElementById("main-content");
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return { width: r.width, maxWidth: cs.maxWidth, right: r.right };
  });
  if (!content) fail(`${tag}: no #main-content region`);
  else {
    if (content.right > band.width + 1) fail(`${tag}: #main-content extends past the viewport (${content.right}px)`);
    if (band.width >= 1440 && ["article", "docs", "focus", "stacked"].includes(name)) {
      // Reading/boxed frames must not grow without bound.
      const inner = await page.evaluate(() => {
        // Most specific first — a comma list would return the container
        // itself by document order.
        for (
          const sel of [
            "#main-content > .layout__article",
            "#main-content > .grid",
            "#main-content > .card",
            "#main-content",
          ]
        ) {
          const el = document.querySelector(sel);
          if (el) return el.getBoundingClientRect().width;
        }
        return 0;
      });
      if (inner >= band.width - 16) fail(`${tag}: content column is full-bleed (${inner}px) on a wide screen`);
    }
  }

  // 2b. StackedLayout (issues #68, #69). The subheader is a row of its
  // own under the navbar, as wide as the header, at every band; a centred
  // wrapper (max-width + auto margins) fills up to its cap instead of
  // shrinking to its content; width: "bleed" drops the column padding.
  if (name === "stacked") {
    const frame = await page.evaluate(() => {
      const header = document.querySelector(".layout__header")!.getBoundingClientRect();
      const nav = document.querySelector(".layout__header > .navbar")!.getBoundingClientRect();
      const sub = document.querySelector(".layout__subheader")!.getBoundingClientRect();
      const content = document.getElementById("main-content")!;
      const wrap = document.createElement("div");
      wrap.className = "probe-wrap";
      wrap.textContent = "x";
      const sheet = document.createElement("style");
      sheet.textContent = ".probe-wrap { max-width: 600px; margin-inline: auto; }";
      document.head.append(sheet);
      content.append(wrap);
      const inner = content.clientWidth - parseFloat(getComputedStyle(content).paddingLeft) -
        parseFloat(getComputedStyle(content).paddingRight);
      const wrapWidth = wrap.getBoundingClientRect().width;
      wrap.remove();
      const layout = document.querySelector(".layout")!;
      layout.classList.add("layout--bleed");
      const bleed = getComputedStyle(content).paddingLeft;
      layout.classList.remove("layout--bleed");
      return {
        rowBelow: sub.top >= nav.bottom - 1,
        fullWidth: Math.abs(sub.width - header.width) < 1,
        navOneRow: nav.height < 80,
        wrap: Math.round(wrapWidth),
        expected: Math.round(Math.min(600, inner)),
        bleed,
      };
    });
    if (!frame.rowBelow || !frame.fullWidth || !frame.navOneRow) {
      fail(`${tag}: the subheader is not a full-width row under the navbar (${JSON.stringify(frame)})`);
    }
    if (Math.abs(frame.wrap - frame.expected) > 1) {
      fail(`${tag}: a centred wrapper shrinks to its content (${frame.wrap}px, expected ${frame.expected}px)`);
    }
    if (frame.bleed !== "0px") fail(`${tag}: layout--bleed keeps the column padding (${frame.bleed})`);
  }

  // 3. Navigation reachable.
  const nav = await page.evaluate(() => {
    const visible = (el: Element | null) => {
      if (!el) return false;
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return cs.display !== "none" && cs.visibility !== "hidden" && r.width > 0 && r.right > 0 && r.left < innerWidth;
    };
    return {
      sidebar: visible(document.querySelector(".sidebar")),
      navbarNav: visible(document.querySelector(".navbar__nav")),
      navbarToggle: visible(document.querySelector(".navbar__toggle:not(.navbar__toggle--sidebar)")),
      drawerToggle: visible(document.querySelector(".navbar__toggle--sidebar")),
      rail: visible(document.querySelector(".layout__rail, .layout__tabbar")),
      pane: visible(document.querySelector(".layout__pane")),
      isAuthOrFocus: !!document.querySelector(".layout--auth, .layout--focus"),
    };
  });
  const reachable = nav.sidebar || nav.navbarNav || nav.navbarToggle || nav.drawerToggle || nav.rail || nav.pane ||
    nav.isAuthOrFocus;
  if (!reachable) fail(`${tag}: no reachable navigation (${JSON.stringify(nav)})`);

  // Drawer: the toggle must open a sidebar that is actually on screen.
  if (nav.drawerToggle) {
    await page.click(".navbar__toggle--sidebar");
    await pause(400);
    const open = await page.evaluate(() => {
      const el = document.querySelector(".sidebar")!;
      const r = el.getBoundingClientRect();
      return { vis: getComputedStyle(el).visibility, left: r.left, open: el.classList.contains("is-open") };
    });
    if (!open.open || open.vis !== "visible" || open.left !== 0) {
      fail(`${tag}: drawer did not open (${JSON.stringify(open)})`);
    }
    await page.screenshot({ path: `${outDir}/${name}-${band.name}-drawer.png` });
    await page.keyboard.press("Escape");
    await pause(400);
    const closed = await page.evaluate(() => document.querySelector(".sidebar")!.classList.contains("is-open"));
    if (closed) fail(`${tag}: Escape did not close the drawer`);
  }

  // An in-flow sidebar (not the phone/tablet drawer) shares the content's
  // row: the content starts at the sidebar's edge, beside it, never on a
  // line below it (992–1199 wrapped the content under it until 0.14).
  {
    const beside = await page.evaluate(() => {
      const side = document.querySelector(".layout__body > .sidebar");
      const main = document.getElementById("main-content");
      if (!side || !main) return null;
      const pos = getComputedStyle(side).position;
      const s = side.getBoundingClientRect(), m = main.getBoundingClientRect();
      if (pos === "fixed" || s.width === 0 || getComputedStyle(side).visibility === "hidden") return null;
      const end = getComputedStyle(side.parentElement!).flexDirection === "row-reverse";
      return {
        ok: (end ? m.right <= s.left + 1 : m.left >= s.right - 1) && m.top < s.top + 40 &&
          (() => {
            // An aside, wherever it goes, never sits under the sidebar either.
            const aside = document.querySelector(".layout__body > .layout__aside")?.getBoundingClientRect();
            return !aside || (end ? aside.right <= s.left + 1 : aside.left >= s.right - 1);
          })(),
        side: [Math.round(s.left), Math.round(s.right), Math.round(s.top)],
        main: [Math.round(m.left), Math.round(m.right), Math.round(m.top)],
      };
    });
    if (beside && !beside.ok) {
      fail(`${tag}: #main-content is not beside the sidebar (sidebar ${beside.side}, content ${beside.main})`);
    }
  }

  // Rail: bottom tab bar on phones must not cover the last content.
  if (name === "rail" && band.width < 768) {
    const ok = await page.evaluate(() => {
      const rail = document.querySelector(".layout__rail")!.getBoundingClientRect();
      return rail.bottom >= innerHeight - 1 && rail.width >= innerWidth - 1;
    });
    if (!ok) fail(`${tag}: rail is not a full-width bottom bar`);
  }

  // Rail tab bar (the sample has six labelled items): on a phone four tabs
  // plus More, labelled, the bar as high as --layout-tabbar-height says, and
  // More opens a sheet with the other two; on a wider screen every item is
  // on the rail, icons only, and no More.
  if (name === "rail") {
    const r = await page.evaluate(() => {
      const shown = (el: Element) => getComputedStyle(el).display !== "none";
      const rail = document.querySelector<HTMLElement>(".layout__rail")!;
      const tabs = [...rail.querySelectorAll<HTMLElement>(":scope > .layout__rail-link")].filter(shown);
      const probe = document.createElement("div");
      probe.style.height = "var(--layout-tabbar-height, 0px)";
      document.querySelector(".layout--rail")!.append(probe);
      const declared = probe.getBoundingClientRect().height;
      probe.remove();
      return {
        tabs: tabs.map((t) => t.textContent!.trim()),
        labels: tabs.filter((t) => [...t.querySelectorAll(".layout__rail-label")].some(shown)).length,
        more: shown(rail.querySelector(".layout__rail-more")!),
        height: rail.getBoundingClientRect().height,
        declared,
      };
    });
    if (band.width < 768) {
      if (r.tabs.length !== 5 || r.tabs[4] !== "More" || r.labels !== 5) {
        fail(`${tag}: the phone tab bar is not four labelled tabs plus More (${JSON.stringify(r)})`);
      }
      if (Math.abs(r.height - r.declared) > 1) {
        fail(`${tag}: the tab bar is ${r.height}px but --layout-tabbar-height says ${r.declared}px`);
      }
      await page.click(".layout__rail-more");
      await new Promise((done) => setTimeout(done, 400));
      const sheet = await page.evaluate(() => {
        const d = document.getElementById("rail-more") as HTMLDialogElement;
        const links = [...d.querySelectorAll<HTMLElement>(".layout__rail-more-link")];
        const box = d.querySelector(".sheet__panel")!.getBoundingClientRect();
        return { open: d.open, links: links.map((a) => a.textContent!.trim()), inView: box.bottom <= innerHeight + 1 };
      });
      if (!sheet.open || sheet.links.join() !== "Billing,Settings" || !sheet.inView) {
        fail(`${tag}: More did not open the sheet with the overflow (${JSON.stringify(sheet)})`);
      }
      await page.keyboard.press("Escape");
      await new Promise((done) => setTimeout(done, 300));
    } else if (r.tabs.length !== 6 || r.more || r.labels !== 0 || r.declared !== 0) {
      fail(`${tag}: the rail is not every item, icons only, without More (${JSON.stringify(r)})`);
    }
  }

  // SidebarLayout({ tabBar }): on a phone every page is reached from the bar
  // or its More sheet, and the drawer button is gone; wider there is no bar.
  if (name === "sidebar-tab-bar") {
    const reach = () =>
      page.evaluate(() => {
        const links = [...document.querySelectorAll<HTMLElement>(".layout__tabbar a, #tab-bar-more a[href]")];
        return {
          bar: document.querySelector(".layout__tabbar")!.getClientRects().length > 0,
          drawer: document.querySelector(".navbar__toggle--sidebar")!.getClientRects().length > 0,
          open: document.querySelector<HTMLDialogElement>("#tab-bar-more")!.open,
          links: [...new Set(links.filter((a) => a.getClientRects().length).map((a) => a.getAttribute("href")))],
          focus: document.activeElement?.className ?? "",
        };
      });
    if (band.width < 768) {
      await page.click(".layout__tabbar-more");
      await pause(500);
      const open = await reach();
      const missing = ["#", "#links", "#alerts", "#domains", "#reports", "#billing", "#settings"]
        .filter((href) => !open.links.includes(href));
      if (!open.bar || open.drawer || !open.open || missing.length) {
        fail(`${tag}: not every page is on the bar or in More (${JSON.stringify({ missing, ...open })})`);
      }
      await page.screenshot({ path: `${outDir}/${name}-${band.name}-more.png` });
      await page.keyboard.press("Escape");
      await pause(500);
      const closed = await reach();
      if (closed.open || !closed.focus.includes("layout__tabbar-more")) {
        fail(`${tag}: Escape did not close More with focus back on it (${JSON.stringify(closed)})`);
      }
    } else {
      const wide = await reach();
      if (wide.bar || wide.drawer !== band.width < 992) {
        fail(`${tag}: a bar on a wide screen (${JSON.stringify(wide)})`);
      }
    }
  }

  // Split: exactly one pane visible on phones.
  if (name === "split" && band.width < 768) {
    const v = await page.evaluate(() => ({
      pane: getComputedStyle(document.querySelector(".layout__pane")!).display !== "none",
      detail: getComputedStyle(document.getElementById("main-content")!).display !== "none",
    }));
    if (v.pane === v.detail) fail(`${tag}: split shows ${v.pane && v.detail ? "both" : "neither"} panes on a phone`);
  }

  // Article/docs: aside below content on narrow, beside on wide.
  if ((name === "article" || name === "docs")) {
    const sel = name === "article" ? ".layout__aside" : ".layout__toc";
    const pos = await page.evaluate((sel) => {
      const aside = document.querySelector(sel);
      const art = document.querySelector(".layout__article");
      if (!aside || !art) return null;
      const a = aside.getBoundingClientRect(), c = art.getBoundingClientRect();
      return {
        beside: Math.abs(a.top - c.top) < 40 && a.left >= c.right - 1,
        below: a.top >= c.bottom - 1,
        above: a.bottom <= c.top + 1,
      };
    }, sel);
    const threshold = name === "article" ? 992 : 1200;
    if (pos) {
      if (band.width >= threshold && !pos.beside) fail(`${tag}: aside should sit beside the content`);
      if (band.width < threshold && !(pos.below || pos.above)) {
        fail(`${tag}: aside should stack (above/below) the content`);
      }
    }
  }

  // The page always has a <main> on screen, and a skip link lands in it.
  {
    const views = name === "split" && band.width < 768 ? ["pane", "detail"] : [""];
    for (const view of views) {
      const main = await page.evaluate((view) => {
        const layout = document.querySelector(".layout")!;
        if (view) layout.classList.toggle("layout--show-detail", view === "detail");
        const skip = document.createElement("a");
        skip.href = "#main-content";
        document.body.prepend(skip);
        skip.click();
        skip.remove();
        const mains = [...document.querySelectorAll("main")];
        const seen = mains.filter((m) => m.getClientRects().length > 0 && m.getBoundingClientRect().height > 50);
        const target = document.getElementById("main-content")!;
        const at = document.activeElement;
        return {
          mains: mains.length,
          seen: seen.length,
          lands: target.getClientRects().length > 0 || (!!at && at !== document.body && !!at.closest("main")),
        };
      }, view);
      if (main.mains !== 1 || main.seen !== 1 || !main.lands) {
        fail(
          `${tag}: ${view || "page"}: no <main> on screen, or the skip link lands nowhere (${JSON.stringify(main)})`,
        );
      }
    }
    await page.evaluate(() => {
      document.querySelector(".layout")!.classList.remove("layout--show-detail");
      history.replaceState(null, "", location.pathname);
      (document.activeElement as HTMLElement | null)?.blur();
      scrollTo({ top: 0, behavior: "instant" });
    });
  }

  // What sticks under the header starts at its foot, however tall it is, and
  // an anchor lands clear of it; under a static header it takes the window.
  {
    const measure = () =>
      page.evaluate(async () => {
        const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        await frame();
        // Room to scroll, so sticky boxes are where they stick.
        const room = document.createElement("div");
        room.style.height = "3000px";
        const content = document.querySelector("#main-content")!;
        const heading = document.createElement("h2");
        heading.textContent = "Anchor";
        room.prepend(heading);
        content.append(room);
        scrollTo({ top: 400, behavior: "instant" });
        await frame();
        const header = document.querySelector(".layout__header")?.getBoundingClientRect();
        const stuck = [".layout__body > .sidebar", ".layout__rail"].flatMap((sel) => {
          const el = document.querySelector(sel);
          if (!el || getComputedStyle(el).position !== "sticky") return [];
          const r = el.getBoundingClientRect();
          return [{ sel, top: r.top, bottom: r.bottom }];
        });
        heading.scrollIntoView({ block: "start", behavior: "instant" });
        await frame();
        const anchor = heading.getBoundingClientRect().top;
        room.remove();
        scrollTo({ top: 0, behavior: "instant" });
        return { header: header?.bottom ?? 0, stuck, anchor };
      });
    const near = (a: number, b: number) => Math.abs(a - b) <= 1;
    if (name !== "auth" && name !== "focus" && name !== "split") {
      const sticky = await measure();
      if (!sticky.stuck.every((s) => near(s.top, sticky.header) && near(s.bottom, band.height))) {
        fail(`${tag}: a sticky column is not between the header and the window's foot (${JSON.stringify(sticky)})`);
      }
      if (sticky.anchor < sticky.header - 1) {
        fail(`${tag}: an anchor lands under the header (${JSON.stringify(sticky)})`);
      }
      await page.evaluate(() => document.querySelector(".layout")!.classList.add("layout--static-header"));
      const fixed = await measure();
      if (!fixed.stuck.every((s) => near(s.top, 0) && near(s.bottom, band.height))) {
        fail(`${tag}: a static header leaves a gap over a sticky column (${JSON.stringify(fixed)})`);
      }
      if (!near(fixed.anchor, 0)) {
        fail(`${tag}: under a static header an anchor lands ${fixed.anchor}px below the window's top`);
      }
      await page.evaluate(() => document.querySelector(".layout")!.classList.remove("layout--static-header"));
    }
  }

  await page.screenshot({ path: `${outDir}/${name}-${band.name}.png`, fullPage: band.width < 768 ? false : true });
  await closeIsolated(page);
});

// A filled hero and a whole-page error end at the window's foot, whatever the
// header does: it takes its room at the top of the page even when it is static.
await pool([{ width: 1280, height: 900 }, { width: 375, height: 667 }], async (size) => {
  const page = await isolatedPage(browser);
  await page.setViewport(size);
  await page.goto(`file://${root}/stacked.html`, { waitUntil: "networkidle0" });
  const header = Navbar({ id: "fill-nav", brand: "Acme", links: [{ label: "Docs", href: "#" }] });
  const cases = {
    "a sticky header": { header, stickyHeader: true },
    "a static header": { header, stickyHeader: false },
    "a static header with a subheader": { header, subheader: html`<p>Notice</p>`, stickyHeader: false },
    "no header": {},
  };
  for (const [what, frame] of Object.entries(cases)) {
    for (
      const [name, content] of [
        ["hero--fill", Hero({ title: "T", fill: true, footer: html`<p>Facts</p>` })],
        [
          "error-page",
          html`
            <section class="error-page">
              <h1>Not found</h1>
            </section>
          `,
        ],
      ] as const
    ) {
      const markup = render(StackedLayout({ ...frame, width: "bleed", content }));
      await page.evaluate((next) => {
        document.body.innerHTML = next;
      }, markup);
      await pause(150);
      const bottom = await page.evaluate((cls) => {
        scrollTo({ top: 0, behavior: "instant" });
        return document.querySelector(`.${cls}`)!.getBoundingClientRect().bottom;
      }, name);
      if (Math.abs(bottom - size.height) > 2) {
        fail(`stacked@${size.width}: .${name} under ${what} ends at ${bottom}px, the window at ${size.height}px`);
      }
    }
  }
  await closeIsolated(page);
}, 2);

await browser.close();
console.log(
  `\n${issues.length} issue(s) across ${layouts.length} layouts × ${bands.length} bands. Screenshots in ${outDir}/`,
);
if (issues.length) {
  console.log(issues.map((i) => `  - ${i}`).join("\n"));
  exit(1);
}
