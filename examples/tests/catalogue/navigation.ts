/// <reference lib="dom" />
/**
 * Navigation: Navbar, Sidebar and its rail, tabs, menus, the palette.
 */
import type { KeyInput, Page } from "puppeteer-core";
import { atRest, browser, check, entries, fail, fileOf, flick, pause, r3At, r3Page, record, root } from "./harness.ts";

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
export async function navSidebarRound4(group: string): Promise<void> {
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
    const underline = () => {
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
    };
    const bar = () => p.evaluate(underline);
    await centre(p, "#cat-nav-indicator");
    const rest = await bar();
    const first = await centre(p, "#cat-nav-indicator-nav > .navbar__link");
    const glide = await record(p, underline);
    await p.mouse.move(first.x, first.y);
    const gliding = await glide.until((s) => s.x > s.links[0] && s.x < s.links[1]);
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
    await atRest(p, "#cat-sb-resize");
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
    await flick(p, [[200, 400], [185, 400], [177, 400], [168, 400], [160, 400]]);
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
 * Navbar dropdowns and the mega panel (disclosure navigation: pointer,
 * keyboard, hover, the phone menu, scripting off) and Tabs vertical /
 * pills / disabled (arrow keys in both orientations, the indicator against
 * the selected tab's box, a strip that scrolls itself and never the page).
 * 2026-12-02. Every block opens a page of its own.
 */
export async function navTabs(group: string): Promise<void> {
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
    // First away, so that scrolling the bar into view does not put it under the resting mouse.
    await away();
    let over = await centre(nav, `[aria-controls="${hoverPanel}"]`);
    // Timed by the page: when the mouse came and left, and when the panel opened and began to close.
    await nav.evaluate((panelId) => {
      const trigger = document.querySelector(`[aria-controls="${panelId}"]`)!;
      const times: Record<string, number> = {};
      Object.assign(globalThis, { hoverTimes: times });
      const mark = (name: string) => times[name] ??= performance.now();
      document.addEventListener("pointerover", (e) => {
        if (trigger.contains(e.target as Node)) mark("over");
        else if (times.over) mark("left");
      }, true);
      new MutationObserver(() => mark(trigger.getAttribute("aria-expanded") === "true" ? "opened" : "closed"))
        .observe(trigger, { attributeFilter: ["aria-expanded"] });
    }, hoverPanel);
    const timesTo = async (last: string) => {
      await nav.waitForFunction(
        (last) => last in (globalThis as unknown as { hoverTimes: Record<string, number> }).hoverTimes,
        { polling: 50, timeout: 5000 },
        last,
      ).catch(() => {});
      return nav.evaluate(() => (globalThis as unknown as { hoverTimes: Record<string, number> }).hoverTimes);
    };
    await nav.mouse.move(over.x - 3, over.y);
    await nav.mouse.move(over.x, over.y);
    const cameIn = await timesTo("opened");
    const tooSoon = !(cameIn.opened - cameIn.over >= 40);
    const hovered = await state(nav, hoverPanel);
    await away();
    const wentOut = await timesTo("closed");
    const grace = wentOut.closed - wentOut.left >= 120;
    await nav.waitForFunction(
      (panelId) => getComputedStyle(document.getElementById(panelId)!).display === "none",
      { polling: 50, timeout: 5000 },
      hoverPanel,
    ).catch(() => {});
    const gone = await state(nav, hoverPanel);
    check(
      !tooSoon && cameIn.opened - cameIn.over <= 540 && hovered.shown && hovered.expanded === "true" && grace &&
        wentOut.closed - wentOut.left <= 720 && !gone.shown,
      `navigation: hover must open after a short rest and close shortly after leaving (${
        JSON.stringify({ tooSoon, hovered: hovered.shown, grace, gone: gone.shown, times: wentOut })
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

/** UI review, navigation group: the shared menu model, menu-button keys, the palette, lazy trees, the breadcrumb fold, modal drawers. */
export async function uiReviewNavigation(group: string): Promise<void> {
  if (group !== "navigation") return;
  const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));
  const open = async (path: string, width = 1280) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width, height: 800 });
    p.on("pageerror", (e) => fail(`${path} (ui review navigation): pageerror: ${e}`));
    await p.goto(`file://${root}/${path}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };
  const block = async (what: string, run: () => Promise<void>) => {
    try {
      await run();
    } catch (e) {
      fail(`ui review navigation — ${what}: threw ${e}`);
    }
  };
  const focused = (p: Page) => p.evaluate(() => document.activeElement?.textContent?.trim() ?? "");

  await block("menu item model", async () => {
    const p = await open(fileOf("menu"));
    const r = await p.evaluate(() => {
      const root = document.querySelector("#cat-menu-model")!;
      const check = root.querySelector<HTMLElement>("[data-menu-check='checkbox']")!;
      const radios = [...root.querySelectorAll<HTMLElement>("[data-menu-check='radio']")];
      const events: unknown[] = [];
      document.addEventListener("menu:check", (e) => events.push((e as CustomEvent).detail));
      check.click();
      radios[1].click();
      const disabled = root.querySelector<HTMLElement>("[aria-disabled='true']")!;
      let followed = false;
      disabled.addEventListener("click", () => (followed = true));
      disabled.click();
      return {
        pressed: check.getAttribute("aria-pressed"),
        radio: radios.map((r) => r.getAttribute("aria-pressed")),
        events: events.length,
        followed,
        href: disabled.hasAttribute("href"),
      };
    });
    if (r.pressed !== "false" || r.radio.join() !== "false,true" || r.events !== 2) {
      fail(`menu: a checkbox / radio item does not toggle and fire menu:check (${JSON.stringify(r)})`);
    }
    if (r.followed || r.href) fail(`menu: a disabled item still acts (${JSON.stringify(r)})`);
    // The current link follows a pushed URL (a rAPId push, back, forward).
    const synced = await p.evaluate(() => {
      history.pushState(null, "", location.pathname + "#monthly");
      dispatchEvent(new PopStateEvent("popstate"));
      return document.querySelector("#cat-menu-split a[href='#monthly']")?.getAttribute("aria-current");
    });
    if (synced !== "page") fail(`menu: the current link does not follow popstate (${synced})`);
    await p.close();
  });

  await block("dropdown menu button", async () => {
    const p = await open(fileOf("dropdown"));
    const trigger = "#cat-dd-items .dropdown__trigger";
    await p.$eval(trigger, (el) => (el as HTMLElement).scrollIntoView({ block: "center", behavior: "instant" }));
    await p.focus(trigger);
    await p.keyboard.press("ArrowDown");
    await sleep(250);
    const first = await p.evaluate(() => document.activeElement?.getAttribute("role"));
    const firstText = await focused(p);
    await p.keyboard.press("End");
    const last = await focused(p);
    await p.keyboard.press("Home");
    const home = await focused(p);
    if (
      first !== "menuitem" || !firstText.startsWith("New file") || !last.startsWith("Close all") ||
      !home.startsWith("New file")
    ) {
      fail(`dropdown: ↓ / End / Home on a menu button (${first} ${firstText} / ${last} / ${home})`);
    }
    await p.keyboard.press("Escape");
    await sleep(300);
    await p.focus(trigger);
    await p.keyboard.press("ArrowUp");
    await sleep(250);
    const up = await focused(p);
    if (!up.startsWith("Close all")) fail(`dropdown: ↑ on the trigger must open on the last item (${up})`);
    await p.keyboard.press("Tab");
    await sleep(400);
    const shut = await p.$eval("#cat-dd-items .dropdown__panel", (el) => (el as HTMLElement).hidden);
    if (!shut) fail("dropdown: Tab out of an open menu must close it");
    await p.close();
  });

  await block("context menu items", async () => {
    const p = await open(fileOf("context-menu"));
    // Scroll first and let the scroll event pass: a scroll closes an open context menu.
    await p.$eval(
      "#cat-ctx-model-card",
      (el) => (el as HTMLElement).scrollIntoView({ block: "center", behavior: "instant" }),
    );
    await sleep(150);
    await p.evaluate(() => {
      const card = document.querySelector<HTMLElement>("#cat-ctx-model-card")!;
      card.focus({ preventScroll: true });
      card.dispatchEvent(new KeyboardEvent("keydown", { key: "F10", shiftKey: true, bubbles: true, cancelable: true }));
    });
    await sleep(300);
    const r = await p.evaluate(() => ({
      open: !document.querySelector<HTMLElement>("#cat-ctx-model")!.hidden,
      roles: [...document.querySelectorAll("#cat-ctx-model [role^='menuitem']")].map((e) => e.getAttribute("role")),
      post: !!document.querySelector("#cat-ctx-model form[method='post']"),
    }));
    if (!r.open || !r.roles.includes("menuitemcheckbox") || !r.post) {
      fail(`context menu: items render the shared model in menu roles (${JSON.stringify(r)})`);
    }
    await p.close();
  });

  await block("command palette", async () => {
    const p = await open(fileOf("command"));
    const r = await p.evaluate(async () => {
      const root = document.querySelector<HTMLElement>("#cat-cmd-run")!;
      const input = root.querySelector<HTMLInputElement>(".command__input")!;
      input.value = "night";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      await new Promise((r) => setTimeout(r, 50));
      const visible = [...root.querySelectorAll<HTMLElement>("[role='option']")].filter((o) => !o.hidden).map((o) =>
        o.textContent!.trim()
      );
      input.value = "";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      let detail: unknown = null;
      const take = (e: Event) => {
        detail = (e as CustomEvent).detail;
        e.preventDefault();
      };
      document.addEventListener("command:run", take, { once: true });
      const hello = [...root.querySelectorAll<HTMLElement>("[role='option']")].find((o) =>
        o.textContent!.includes("Say hello")
      )!;
      hello.click();
      const toasts = document.querySelectorAll("#toast-region .toast").length;
      const count = root.querySelector(".command__count");
      return { visible, detail, toasts, role: count?.getAttribute("role"), live: count?.getAttribute("aria-live") };
    });
    if (r.visible.length !== 1 || !String(r.visible[0]).includes("Toggle dark mode")) {
      fail(`command: keywords must match ("night" → Toggle dark mode) (${JSON.stringify(r.visible)})`);
    }
    const d = r.detail as { value?: string } | null;
    if (d?.value !== "hello" || r.toasts !== 0) {
      fail(`command: command:run must fire first and be cancelable (${JSON.stringify(r)})`);
    }
    if (r.role !== "status" || r.live !== "polite") fail(`command: the count is not announced (${JSON.stringify(r)})`);
    // A floating palette: the first result is active on open; the close button is at least 24px.
    const f = await p.evaluate(async () => {
      const opener = document.createElement("button");
      opener.setAttribute("data-command-open", "#cat-cmd-3");
      document.body.append(opener);
      opener.click();
      await new Promise((r) => setTimeout(r, 100));
      const root = document.querySelector<HTMLElement>("#cat-cmd-3")!;
      const esc = root.querySelector<HTMLElement>(".command__esc")!.getBoundingClientRect();
      const active = root.querySelector("[role='option'][data-active]")?.textContent?.trim();
      return {
        active,
        w: esc.width,
        h: esc.height,
        name: root.querySelector(".command__esc")!.getAttribute("aria-label"),
      };
    });
    if (!f.active?.includes("Only in the palette")) fail(`command: no active result on open (${JSON.stringify(f)})`);
    if (f.w < 24 || f.h < 24 || f.name !== "Close") fail(`command: the close button (${JSON.stringify(f)})`);
    await p.close();
  });

  await block("lazy tree branch", async () => {
    const p = await open(fileOf("tree"));
    await p.evaluate(() => {
      const item = document.querySelector<HTMLElement>("#cat-tree-lazy-1")!;
      item.scrollIntoView({ block: "center", behavior: "instant" });
      item.querySelector<HTMLElement>("[data-tree-toggle]")!.click();
    });
    await sleep(900);
    const r = await p.evaluate(() => {
      const group = document.querySelector<HTMLElement>("#cat-tree-lazy-1-group")!;
      return {
        hidden: group.hidden,
        items: [...group.querySelectorAll("[role='treeitem']")].map((e) => e.textContent!.trim()),
        busy: group.getAttribute("aria-busy"),
        level: group.querySelector("[role='treeitem']")?.getAttribute("aria-level"),
      };
    });
    if (r.hidden || r.items.length !== 2 || r.busy || r.level !== "2") {
      fail(`tree: a lazy branch did not load on first expand (${JSON.stringify(r)})`);
    }
    await p.close();
  });

  await block("breadcrumb fold dismiss", async () => {
    const p = await open(fileOf("breadcrumb"), 375);
    const summary = "#cat-bc-fold .breadcrumb__more-button";
    await p.$eval(summary, (el) => (el as HTMLElement).scrollIntoView({ block: "center", behavior: "instant" }));
    const shown = await p.$eval(summary, (el) => (el as HTMLElement).getClientRects().length > 0);
    if (!shown) return; // wide enough that nothing folds
    await p.click(summary);
    await sleep(150); // the details' toggle event (a task) joins it to uiLayer
    await p.evaluate(() => document.querySelector<HTMLElement>("#main-content h1, main h1, h1")!.click());
    await sleep(200);
    const outside = await p.$eval("#cat-bc-fold details", (el) => (el as HTMLDetailsElement).open);
    await p.click(summary);
    await sleep(150);
    await p.keyboard.press("Escape");
    await sleep(200);
    const esc = await p.evaluate(() => ({
      open: document.querySelector<HTMLDetailsElement>("#cat-bc-fold details")!.open,
      focus: document.activeElement?.classList.contains("breadcrumb__more-button"),
    }));
    if (outside || esc.open || !esc.focus) {
      fail(`breadcrumb: the … menu must close outside / on Escape (${outside} ${JSON.stringify(esc)})`);
    }
    await p.close();
  });

  await block("menubar submenu", async () => {
    const p = await open(fileOf("menubar"));
    await p.focus("#cat-menubar-1 [role='menubar'] > li:first-child > button, #cat-menubar-1 button");
    await p.keyboard.press("ArrowDown");
    await sleep(250);
    for (let i = 0; i < 3; i++) await p.keyboard.press("ArrowDown");
    const parent = await focused(p);
    await p.keyboard.press("ArrowRight");
    await sleep(250);
    const child = await focused(p);
    await p.keyboard.press("ArrowLeft");
    const back = await focused(p);
    if (!parent.startsWith("Export") || child !== "PDF" || !back.startsWith("Export")) {
      fail(`menubar: → opens a submenu and ← comes back (${parent} → ${child} → ${back})`);
    }
    await p.close();
  });

  await block("sidebar drawer is modal", async () => {
    const p = await open("frames/sidebar.html", 375);
    const toggle = ".navbar__toggle--sidebar";
    await p.click(toggle);
    await sleep(500);
    const r = await p.evaluate(() => {
      const side = document.querySelector<HTMLElement>(".sidebar")!;
      const main = document.querySelector<HTMLElement>("#main-content")!;
      return {
        role: side.getAttribute("role"),
        modal: side.getAttribute("aria-modal"),
        inside: side.contains(document.activeElement),
        inert: !!main.closest("[inert]"),
        locked: document.documentElement.classList.contains("has-drawer"),
      };
    });
    if (r.role !== "dialog" || r.modal !== "true" || !r.inside || !r.inert || !r.locked) {
      fail(`sidebar drawer: not modal while open (${JSON.stringify(r)})`);
    }
    await p.keyboard.press("Escape");
    await sleep(500);
    const after = await p.evaluate(() => ({
      inert: !!document.querySelector("#main-content")!.closest("[inert]"),
      locked: document.documentElement.classList.contains("has-drawer"),
      focus: document.activeElement?.matches("[data-toggle-class]"),
      role: document.querySelector(".sidebar")!.getAttribute("role"),
    }));
    if (after.inert || after.locked || !after.focus || after.role) {
      fail(`sidebar drawer: closing must release the page and return focus (${JSON.stringify(after)})`);
    }
    await p.close();
  });
}

/**
 * Round 5, navigation / layouts / theme (downstream UI-04, 06, 16, 17, 18, 21,
 * 32, 33, 38): the tab strip's edge fade, the Navbar toggle's place, the
 * theme toggle's state, the cross-fade hook, bleed reaching the footer, a
 * head dropdown above the content, Escape inside a drawer, touch targets.
 */
export async function round5Nav(group: string): Promise<void> {
  const { html, raw, render } = await import("@tundralibs/rapid/ui");
  const { Dropdown } = await import("../../../components/dropdown/dropdown.ts");
  const { Popover, PopoverTrigger } = await import("../../../components/popover/popover.ts");
  const { Select } = await import("../../../components/select/select.ts");
  const { DatePicker } = await import("../../../components/datepicker/datepicker.ts");
  const { Sheet } = await import("../../../components/sheet/sheet.ts");
  const groupOf = (name: string) => entries.find((e) => e.name === name)?.group;
  type Open = { width?: number; height?: number; touch?: boolean };
  const open = async (file: string, opts: Open, measure: (p: Page) => Promise<void>) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([
      { name: "prefers-reduced-motion", value: "reduce" },
      { name: "prefers-color-scheme", value: "light" },
    ]);
    await p.setViewport({ width: opts.width ?? 1280, height: opts.height ?? 900, hasTouch: !!opts.touch });
    p.on("pageerror", (e) => fail(`${file} (round 5 nav): pageerror: ${e}`));
    await p.evaluateOnNewDocument(() => {
      try {
        localStorage.clear();
      } catch { /* about:blank */ }
    });
    await p.goto(`file://${root}/${file}`, { waitUntil: "networkidle0", timeout: 30000 });
    await p.bringToFront();
    await measure(p).catch((e) => fail(`${group}: round 5 nav, ${file} threw: ${e}`));
    await p.close();
  };
  const at = (name: string, opts: Open, measure: (p: Page) => Promise<void>) =>
    groupOf(name) === group ? open(fileOf(name), opts, measure) : Promise.resolve();
  const frames = (name: string, opts: Open, measure: (p: Page) => Promise<void>) =>
    group === "navigation" ? open(`frames/${name}.html`, opts, measure) : Promise.resolve();
  const settle = (p: Page, ms = 120) => p.evaluate((t) => new Promise((r) => setTimeout(r, t)), ms);
  const T = 44;

  // UI-04: a strip longer than its box fades the end that holds more.
  await at("tabs", {}, async (p) => {
    const read = () =>
      p.evaluate(() =>
        ["#cat-tabs-overflow", "#cat-tablinks-overflow", "#cat-tabs-1"].map((id) => {
          const list = document.querySelector<HTMLElement>(`${id} .tabs__list`)!;
          return {
            id,
            start: list.hasAttribute("data-more-start"),
            end: list.hasAttribute("data-more-end"),
            mask: getComputedStyle(list).maskImage,
            bar: getComputedStyle(list, "::after").width,
          };
        })
      );
    const [tabs, links, fits] = await read();
    check(
      !tabs.start && tabs.end && tabs.mask !== "none" && links.end && !fits.end && !fits.start && fits.mask === "none",
      `${group}: UI-04 an overflowing tab strip fades its end and a strip that fits does not (${
        JSON.stringify([tabs, links, fits])
      })`,
    );
    check(
      parseFloat(tabs.bar) > 0,
      `${group}: UI-04 the sliding underline still shows on a fading strip (${tabs.bar})`,
    );
    await p.$eval("#cat-tabs-overflow .tabs__list", (el) => (el.scrollLeft = el.scrollWidth));
    await settle(p);
    const [scrolled] = await read();
    check(
      scrolled.start && !scrolled.end,
      `${group}: UI-04 scrolled to its end, the strip fades its start instead (${JSON.stringify(scrolled)})`,
    );
    // The last tab picked by the keyboard: the strip follows and the fade with it.
    await p.$eval("#cat-tabs-overflow .tabs__list", (el) => (el.scrollLeft = 0));
    await p.focus("#cat-tabs-overflow .tabs__tab");
    await p.keyboard.press("End");
    await settle(p);
    const [ended] = await read();
    check(
      ended.start && !ended.end,
      `${group}: UI-04 End brings the last tab in and moves the fade (${JSON.stringify(ended)})`,
    );
    const vertical = await p.evaluate(() =>
      [...document.querySelectorAll(".tabs--vertical > .tabs__list")].filter((l) =>
        l.hasAttribute("data-more-start") || l.hasAttribute("data-more-end")
      ).length
    );
    check(vertical === 0, `${group}: UI-04 a vertical tab list never fades (${vertical})`);
  });
  // UI-38: a tab is a 44px target at a coarse pointer, whatever its size.
  await at("tabs", { touch: true }, async (p) => {
    const short = await p.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>(".tabs > .tabs__list > .tabs__tab")]
        .filter((t) => t.offsetParent && t.getBoundingClientRect().height < 43.5).map((t) => t.id || t.textContent)
    );
    check(short.length === 0, `${group}: UI-38 every tab is 44px tall on a touch screen (short: ${short.join(", ")})`);
  });

  // UI-16 / UI-17: the toggle at the end, or none.
  for (const touch of [false, true]) {
    await at("navbar", { width: 375, touch }, async (p) => {
      const r = await p.evaluate(() => {
        const box = (sel: string) => {
          const r = document.querySelector(sel)?.getBoundingClientRect();
          return r ? { left: r.left, right: r.right, width: r.width, height: r.height } : null;
        };
        const nav = (id: string) => document.getElementById(id)!;
        return {
          startToggle: box("#cat-nav-toggle-start .navbar__toggle"),
          startActions: box("#cat-nav-toggle-start .navbar__actions"),
          endToggle: box("#cat-nav-toggle-end .navbar__toggle"),
          endActions: box("#cat-nav-toggle-end .navbar__actions"),
          endBar: box("#cat-nav-toggle-end"),
          startHeight: nav("cat-nav-toggle-start").offsetHeight,
          // What the bar needs anyway: a 44px control (every default control
          // is 44px at a coarse pointer) or its tallest other item, plus its
          // own block padding and borders.
          startNeeds: (() => {
            const bar = nav("cat-nav-toggle-start");
            const cs = getComputedStyle(bar);
            const tallest = Math.max(
              44,
              ...[...bar.querySelectorAll<HTMLElement>(".navbar__brand, .navbar__actions > *")].map((el) =>
                el.offsetHeight
              ),
            );
            return tallest + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) +
              parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth);
          })(),
          noneToggle: !!document.querySelector("#cat-nav-toggle-none .navbar__toggle"),
          noneNav: getComputedStyle(document.querySelector("#cat-nav-toggle-none .navbar__nav")!).display,
          // The toggle stays right before its menu in the Tab order.
          order: (() => {
            const t = document.querySelector("#cat-nav-toggle-end .navbar__toggle")!;
            return t.nextElementSibling?.classList.contains("navbar__nav") ?? false;
          })(),
        };
      });
      if (!touch) {
        check(
          r.startToggle!.left < r.startActions!.left && r.endToggle!.left > r.endActions!.right - 1 &&
            r.endBar!.right - r.endToggle!.right < 24 && r.order,
          `${group}: UI-16 toggle "end" sits at the bar's trailing edge, "start" after the brand (${
            JSON.stringify(r)
          })`,
        );
        check(
          !r.noneToggle && r.noneNav === "none",
          `${group}: UI-17 toggle false renders no button and no phone menu (${JSON.stringify(r)})`,
        );
      } else {
        check(
          r.startToggle!.width >= T - 0.5 && r.startToggle!.height >= T - 0.5,
          `${group}: UI-38 the phone-menu toggle is a 44px target on a touch screen (${JSON.stringify(r.startToggle)})`,
        );
        check(
          r.startHeight <= Math.max(61, r.startNeeds + 1),
          `${group}: UI-38 the bigger toggle does not make the bar taller (${r.startHeight}px, its other controls need ${r.startNeeds}px)`,
        );
      }
    });
  }

  // UI-21: the toggle shows the mode — on load, on a click, on any change.
  await at("theme-toggle", {}, async (p) => {
    const state = () =>
      p.evaluate(() => {
        const t = (id: string) => document.getElementById(id)!;
        const shown = (el: Element, when: string) =>
          getComputedStyle(el.querySelector(`[data-theme-when="${when}"]`)!).display !== "none";
        const icon = t("cat-theme-toggle-icon");
        const text = t("cat-theme-toggle-text");
        const own = t("cat-theme-toggle-own");
        return {
          theme: document.documentElement.dataset.theme ?? null,
          iconCurrent: icon.getAttribute("data-theme-current"),
          iconPressed: icon.getAttribute("aria-pressed"),
          moon: shown(icon, "light"),
          sun: shown(icon, "dark"),
          textPressed: text.hasAttribute("aria-pressed"),
          textWords: text.innerText.trim(),
          ownWords: own.innerText.trim(),
          ownPressed: own.hasAttribute("aria-pressed"),
          all: [...document.querySelectorAll("[data-theme-toggle]")].every((el) =>
            el.getAttribute("data-theme-current") === (icon.getAttribute("data-theme-current"))
          ),
        };
      });
    const light = await state();
    check(
      light.iconCurrent === "light" && light.iconPressed === "false" && light.moon && !light.sun &&
        !light.textPressed && light.textWords === "Dark mode" && light.ownWords === "Go dark" && !light.ownPressed &&
        light.all,
      `${group}: UI-21 on load every toggle says the page is light — moon, not pressed, words for what comes next (${
        JSON.stringify(light)
      })`,
    );
    await p.click("#cat-theme-toggle-icon");
    await settle(p, 300);
    const dark = await state();
    check(
      dark.theme === "dark" && dark.iconCurrent === "dark" && dark.iconPressed === "true" && !dark.moon && dark.sun &&
        dark.textWords === "Light mode" && dark.ownWords === "Go light" && dark.all,
      `${group}: UI-21 after a click every toggle follows to dark (${JSON.stringify(dark)})`,
    );
    // A script that writes data-theme itself, and theme:change: the toggles follow.
    await p.evaluate(() => (document.documentElement.dataset.theme = "light"));
    await settle(p);
    const back = await state();
    check(
      back.iconCurrent === "light" && back.iconPressed === "false" && back.moon && back.all,
      `${group}: UI-21 the toggles follow a data-theme written by a script (${JSON.stringify(back)})`,
    );
    // UI-06: an app surface opts into the cross-fade.
    const fade = await p.evaluate(() => {
      const el = document.createElement("div");
      el.setAttribute("data-theme-fade", "");
      const cls = document.createElement("div");
      cls.className = "theme-fade";
      const plain = document.createElement("div");
      document.body.append(el, cls, plain);
      document.documentElement.classList.add("theme-changing");
      const read = (n: Element) => getComputedStyle(n).transitionProperty;
      const out = { attr: read(el), cls: read(cls), plain: read(plain) };
      document.documentElement.classList.remove("theme-changing");
      el.remove();
      cls.remove();
      plain.remove();
      return out;
    });
    check(
      fade.attr.includes("background-color") && fade.cls.includes("background-color") &&
        !fade.plain.includes("background-color"),
      `${group}: UI-06 [data-theme-fade] and .theme-fade join the theme cross-fade, nothing else does (${
        JSON.stringify(fade)
      })`,
    );
  });

  // UI-18: bleed reaches the footer; the other layouts keep theirs.
  await frames("stacked", {}, async (p) => {
    const read = () =>
      p.evaluate(() => {
        const foot = document.querySelector<HTMLElement>(".layout__footer")!;
        const cs = getComputedStyle(foot);
        return {
          pad: cs.paddingLeft,
          top: cs.paddingTop,
          border: cs.borderTopWidth,
          width: foot.offsetWidth,
          vw: document.documentElement.clientWidth,
        };
      });
    const before = await read();
    await p.evaluate(() => {
      const layout = document.querySelector(".layout")!;
      layout.classList.remove("layout--boxed");
      layout.classList.add("layout--bleed");
    });
    // Reduced motion leaves every transition at a hair's length: let it end.
    await settle(p);
    const bleed = await read();
    check(
      before.pad !== "0px" && bleed.pad === "0px" && bleed.top === "0px" && bleed.border === "0px" &&
        bleed.width === bleed.vw,
      `${group}: UI-18 a bleed StackedLayout's footer spans the viewport with no padding or rule (${
        JSON.stringify({ before, bleed })
      })`,
    );
  });

  const mount = (p: Page, sidebar: string, markup: string) =>
    p.evaluate(
      (sel, m) => {
        const bar = document.querySelector(sel)!;
        const head = document.createElement("div");
        head.className = "sidebar__head";
        head.setAttribute("data-dropdown-clip", "");
        head.innerHTML = m;
        bar.querySelector(".sidebar__brand")?.after(head) ?? bar.prepend(head);
      },
      sidebar,
      markup,
    );
  const workspace = render(
    Dropdown({
      id: "r5-ws",
      trigger: "Workspace",
      searchable: false,
      items: [{ label: "Acme", href: "#" }, { label: "A much longer workspace name", href: "#" }],
    }),
  );

  // UI-32: a head dropdown paints above the content beside the sidebar.
  await frames("sidebar", { width: 1280 }, async (p) => {
    await mount(p, "#demo-sidebar", workspace);
    await settle(p);
    await p.click("#r5-ws .dropdown__trigger, #r5-ws button");
    await settle(p, 300);
    const r = await p.evaluate(() => {
      const bar = document.getElementById("demo-sidebar")!;
      const panel = document.querySelector<HTMLElement>("#r5-ws .dropdown__panel")!;
      const b = bar.getBoundingClientRect();
      const pr = panel.getBoundingClientRect();
      // A point of the panel past the sidebar's edge, if it reaches past it.
      const x = Math.min(pr.right - 4, b.right + 8);
      const y = pr.top + pr.height / 2;
      const hit = document.elementFromPoint(x, y);
      return {
        raised: bar.classList.contains("sidebar--panel-open"),
        z: getComputedStyle(bar).zIndex,
        past: pr.right > b.right,
        onTop: !!hit && panel.contains(hit),
      };
    });
    check(
      r.raised && r.z !== "auto" && (!r.past || r.onTop),
      `${group}: UI-32 a Dropdown open in the sidebar head lifts the sidebar above the content (${JSON.stringify(r)})`,
    );
    await p.keyboard.press("Escape");
    await settle(p, 400);
    const lowered = await p.$eval("#demo-sidebar", (el) => el.classList.contains("sidebar--panel-open"));
    check(!lowered, `${group}: UI-32 the sidebar steps back down once the dropdown has closed`);
  });

  // UI-33: in the drawer, the first Escape closes what is open inside it,
  // the second the drawer. Dropdown, Popover, Select and a DatePicker.
  const inDrawer: { name: string; markup: string; opener: string; isOpen: string }[] = [
    { name: "Dropdown", markup: workspace, opener: "#r5-ws button", isOpen: "#r5-ws .dropdown__panel:not([hidden])" },
    {
      name: "Popover",
      markup: render(
        Popover({
          id: "r5-pop",
          trigger: PopoverTrigger({ controls: "r5-pop", label: "Plan" }),
          content: html`<p>Team plan</p>`,
        }),
      ),
      opener: "[data-popover-trigger]",
      isOpen: "#r5-pop:not([hidden])",
    },
    {
      name: "Select",
      markup: render(
        Select({
          id: "r5-sel",
          name: "s",
          ariaLabel: "Plan",
          options: [{ value: "a", label: "A" }, { value: "b", label: "B" }],
        }),
      ),
      opener: "#r5-sel",
      isOpen: "#r5-sel-list:not([hidden])",
    },
    {
      name: "DatePicker",
      markup: render(DatePicker({ id: "r5-date", name: "d", today: "2026-12-21" })),
      opener: "[data-datepicker-trigger]",
      isOpen: ".datepicker.is-open",
    },
  ];
  for (const c of inDrawer) {
    await frames("sidebar", { width: 390, height: 800 }, async (p) => {
      await mount(p, "#demo-sidebar", c.markup);
      await settle(p);
      await p.click('[data-toggle="#demo-sidebar"]');
      await settle(p, 400);
      await p.$eval(c.opener, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      await p.click(c.opener);
      await settle(p, 300);
      const drawer = () => p.$eval("#demo-sidebar", (el) => el.classList.contains("is-open"));
      const inner = () => p.evaluate((s) => !!document.querySelector(s), c.isOpen);
      const opened = { drawer: await drawer(), inner: await inner() };
      await p.keyboard.press("Escape");
      await settle(p, 400);
      const first = { drawer: await drawer(), inner: await inner() };
      await p.keyboard.press("Escape");
      await settle(p, 400);
      const second = { drawer: await drawer(), inner: await inner() };
      check(
        opened.drawer && opened.inner && first.drawer && !first.inner && !second.drawer,
        `${group}: UI-33 ${c.name} in the drawer — the first Escape closes it, the second the drawer (${
          JSON.stringify({ opened, first, second })
        })`,
      );
    });
  }

  // The same inside a Sheet: the first Escape closes the panel only.
  for (const c of inDrawer.slice(1)) {
    await frames("sidebar", { width: 1280 }, async (p) => {
      const sheet = render(Sheet({ id: "r5-sheet", title: "Filters", body: raw(c.markup) }));
      await p.evaluate((m) => {
        const box = document.createElement("div");
        box.innerHTML = m + '<button type="button" id="r5-sheet-open" data-sheet-open="#r5-sheet">Filters</button>';
        document.querySelector("main")!.append(box);
      }, sheet);
      await settle(p);
      await p.click("#r5-sheet-open");
      await settle(p, 400);
      await p.click(`#r5-sheet ${c.opener}`);
      await settle(p, 300);
      const sheetOpen = () => p.$eval("#r5-sheet", (el) => (el as HTMLDialogElement).open);
      const inner = () => p.evaluate((s) => !!document.querySelector(`#r5-sheet ${s}`), c.isOpen);
      const opened = { sheet: await sheetOpen(), inner: await inner() };
      await p.keyboard.press("Escape");
      await settle(p, 400);
      const first = { sheet: await sheetOpen(), inner: await inner() };
      check(
        opened.sheet && opened.inner && first.sheet && !first.inner,
        `${group}: UI-33 ${c.name} in a Sheet — the first Escape closes it, not the sheet (${
          JSON.stringify({ opened, first })
        })`,
      );
    });
  }

  // UI-38: the drawer's close button and toggles are 44px targets on touch.
  await frames("docs", { width: 390, height: 800, touch: true }, async (p) => {
    const sizes = await p.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>(".navbar__toggle")].filter((b) => b.offsetParent).map((b) => {
        const r = b.getBoundingClientRect();
        return [Math.round(r.width), Math.round(r.height)];
      })
    );
    check(
      sizes.length >= 2 && sizes.every(([w, h]) => w >= T && h >= T),
      `${group}: UI-38 the docs drawer button and the menu button are 44px targets (${JSON.stringify(sizes)})`,
    );
    await p.tap('[data-toggle="#docs-sidebar"]');
    await settle(p, 400);
    const close = await p.$eval("#docs-sidebar .sidebar__close", (el) => {
      const r = el.getBoundingClientRect();
      return [Math.round(r.width), Math.round(r.height)];
    });
    check(close[0] >= T && close[1] >= T, `${group}: UI-38 the drawer's close button is a 44px target (${close})`);
  });
}

/* ---------------------------------------------------------------------------
 * refactorFlyout: one owner for the collapsed sidebar's flyout.
 * Refactor round (2026-12-26). Owned by one builder. Nothing outside this function changes with it.
 * ------------------------------------------------------------------------- */
export async function refactorFlyout(group: string): Promise<void> {
  type Flyout = { open(el: Element): boolean; close(): void; isOpen(el: Element): boolean };
  type Win = { uiCollapseSidebar: { flyout: Flyout } };
  /** Every parent's sub-menu, and what is left of a flyout anywhere in the sidebar. */
  const state = (p: Page, id: string) =>
    p.evaluate((sel) => {
      const sidebar = document.querySelector<HTMLElement>(sel)!;
      const { flyout } = (window as unknown as Win).uiCollapseSidebar;
      const subs = [...sidebar.querySelectorAll<HTMLElement>(".menu__sublist")];
      const floating = subs.filter((el) => el.classList.contains("menu__sublist--flyout"));
      return {
        floating: floating.map((el) => el.id),
        owned: subs.filter((el) => flyout.isOpen(el)).map((el) => el.id),
        // Its own state, as the full sidebar shows it.
        own: subs.map((el) => `${el.id}:${!el.hidden}:${el.classList.contains("is-open")}`).join(" "),
        traces: sidebar.querySelectorAll(
          ".menu__sublist--flyout, [data-flyout-restore], .menu__sublist > .menu__flyout-title, .menu__sublist[style*=left]",
        ).length + (sidebar.classList.contains("sidebar--flyout-open") ? 1 : 0),
        // Of the parents on the rail: one inside a sub-menu tells that sub-menu's own state.
        expanded: [...sidebar.querySelectorAll('[data-toggle][aria-expanded="true"]')]
          .filter((el) => !el.closest(".menu__sublist"))
          .map((el) => el.getAttribute("aria-controls")).join(),
      };
    }, id);
  const collapse = async (p: Page, id: string) => {
    await p.$eval(`[data-collapse="${id}"]`, (el) => (el as HTMLElement).click());
    await pause(100);
  };
  const parent = (sub: string) => `[aria-controls="${sub}"]`;

  // A section with the current page in it: open in the full sidebar, whatever the rail showed meanwhile.
  await r3Page(group, "navigation", "admin/settings.html", { still: true }, async (p) => {
    const id = "#admin-sidebar";
    const full = await state(p, id);
    const sub = full.expanded;
    check(!!sub && full.own.includes(`${sub}:true:true`), `flyout: the settings page opens no section (${full.own})`);
    await collapse(p, id);
    const rest = await state(p, id);
    check(!rest.expanded && !rest.traces, `flyout: the rail at rest says one is open (${JSON.stringify(rest)})`);
    await p.hover(parent(sub));
    await pause(100);
    const open = await state(p, id);
    check(
      open.floating.join() === sub && open.owned.join() === sub && open.expanded === sub,
      `flyout: hovering the current section (${JSON.stringify(open)})`,
    );
    await p.mouse.move(900, 5);
    await pause(500);
    const left = await state(p, id);
    check(
      left.own === full.own && !left.traces && !left.expanded,
      `flyout: leaving it changes the section's own state (${JSON.stringify(left)}, was ${full.own})`,
    );
    // Expanded again with it open.
    await p.hover(parent(sub));
    await pause(100);
    await collapse(p, id);
    const wide = await state(p, id);
    check(
      wide.own === full.own && !wide.traces && wide.expanded === sub,
      `flyout: expanding the sidebar leaves flyout state behind (${JSON.stringify(wide)}, was ${full.own})`,
    );
    // Below the drawer's breakpoint with it open.
    await collapse(p, id);
    await p.evaluate(
      (sel) => (window as unknown as Win).uiCollapseSidebar.flyout.open(document.getElementById(sel)!),
      sub,
    );
    await p.setViewport({ width: 800, height: 900 });
    await pause(200);
    const drawer = await state(p, id);
    check(
      drawer.own === full.own && !drawer.traces && drawer.expanded === sub,
      `flyout: narrowing to the drawer leaves flyout state behind (${JSON.stringify(drawer)})`,
    );
  });

  // A section closed in the full sidebar: pressed, Escape.
  await r3Page(group, "navigation", "admin/dashboard.html", { still: true }, async (p) => {
    const id = "#admin-sidebar";
    await collapse(p, id);
    const rest = await state(p, id);
    const sub = rest.own.split(":")[0]!;
    // Pressed by a script, with no hover before it: open at once, not a tick later.
    const pressed = await p.$eval(parent(sub), (el) => {
      const list = document.getElementById(el.getAttribute("aria-controls")!)!;
      const seen: boolean[] = [];
      for (let i = 0; i < 2; i++) {
        (el as HTMLElement).click();
        seen.push((window as unknown as Win).uiCollapseSidebar.flyout.isOpen(list) && !list.hidden);
      }
      return seen.join();
    });
    check(pressed === "true,true", `flyout: a press on a rail parent does not end with it open (${pressed})`);
    await p.keyboard.press("Escape");
    // A real press: hover, focus and click, each of which could open it.
    await p.click(parent(sub));
    await pause(100);
    const open = await state(p, id);
    check(open.floating.join() === sub && open.expanded === sub, `flyout: pressed (${JSON.stringify(open)})`);
    // From inside it: focus going back to the parent must not open it again.
    await p.$eval(`#${sub} a`, (el) => (el as HTMLElement).focus({ preventScroll: true }));
    await p.keyboard.press("Escape");
    await pause(300);
    const shut = await state(p, id);
    const focused = await p.evaluate(() => document.activeElement?.getAttribute("aria-controls"));
    check(
      shut.own === rest.own && !shut.traces && !shut.expanded && focused === sub,
      `flyout: Escape after a press (${JSON.stringify(shut)}, focus on the parent of ${focused})`,
    );
    // A swap that replaces the menu under it.
    const swapped = await p.evaluate(
      (sel, sidebar) => {
        const { flyout } = (window as unknown as Win).uiCollapseSidebar;
        const list = document.getElementById(sel)!;
        const menu = list.closest(".menu__list")!;
        const fresh = menu.cloneNode(true);
        flyout.open(list);
        menu.replaceWith(fresh);
        fresh.dispatchEvent(new CustomEvent("rapid:swapped", { bubbles: true, detail: { status: 200 } }));
        return document.querySelector(sidebar)!.classList.contains("sidebar--flyout-open") || flyout.isOpen(list);
      },
      sub,
      id,
    );
    check(!swapped, "flyout: a swap that replaced the menu leaves the sidebar raised");
  });

  // Several parents, nested ones, and the calls themselves.
  await r3At(group, "sidebar", { still: true }, async (p) => {
    const id = "#site-sidebar";
    const calls = () =>
      p.evaluate((sel) => {
        const { flyout } = (window as unknown as Win).uiCollapseSidebar;
        const top = [...document.querySelectorAll(`${sel} .sidebar__nav .menu__list > li > .menu__sublist`)];
        const nested = document.querySelector(`${sel} .menu__sublist .menu__sublist`)!;
        const out = [flyout.open(nested), flyout.open(top[0]!), flyout.open(top[1]!), flyout.isOpen(top[0]!)];
        flyout.close();
        flyout.close();
        return { out: [...out, flyout.isOpen(top[1]!)].join(), top: top.slice(0, 2).map((el) => el.id) };
      }, id);
    const before = await state(p, id);
    const wide = await calls();
    check(
      wide.out === "false,false,false,false,false" && (await state(p, id)).own === before.own,
      `flyout: uiCollapseSidebar.flyout opens one in the full sidebar (${wide.out})`,
    );
    await collapse(p, id);
    const rail = await calls();
    const after = await state(p, id);
    check(
      rail.out === "false,true,true,false,false" && after.own === before.own && !after.traces,
      `flyout: uiCollapseSidebar.flyout in the rail (${rail.out}, ${JSON.stringify(after)})`,
    );
    const [first, second] = rail.top as [string, string];
    await p.hover(parent(first));
    await pause(100);
    await p.hover(parent(second));
    await pause(100);
    const both = await state(p, id);
    check(
      both.floating.join() === second && both.owned.join() === second && both.expanded === second,
      `flyout: hovering a second parent leaves more than one open (${JSON.stringify(both)})`,
    );
  });
}
