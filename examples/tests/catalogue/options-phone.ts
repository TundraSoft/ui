/// <reference lib="dom" />
/**
 * Two options for a phone, each on the smallest page that shows it: the tab bar of a SidebarLayout (`tabBar`), and a
 * consent banner that asks about several things (`purposes`, `mode`).
 */
import { type Html, html, raw } from "@tundralibs/rapid/ui";
import type { Page } from "puppeteer-core";
import { Command } from "../../../components/command/command.ts";
import { ConsentBanner, type ConsentBannerProps } from "../../../components/consent/consent.ts";
import { Dropdown } from "../../../components/dropdown/dropdown.ts";
import { ConfirmModal, Modal } from "../../../components/modal/modal.ts";
import { Navbar } from "../../../components/navbar/navbar.ts";
import { Sidebar } from "../../../components/sidebar/sidebar.ts";
import { RailLayout } from "../../../layouts/rail/rail.ts";
import { SidebarLayout, type SidebarTabBar } from "../../../layouts/sidebar/sidebar.ts";
import { bare, browser, check, pause, root } from "./harness.ts";

const PHONE = { width: 390, height: 700, touch: true };

const items: SidebarTabBar["items"] = [
  { label: "Home", href: "#home", icon: "home", active: true },
  { label: "Links", href: "#links", icon: "link" },
  { label: "Alerts", href: "#alerts", icon: "bell", badge: 3, badgeTone: "danger" },
  { label: "Reports", href: "#reports", icon: "trendUp", alert: true },
  { label: "Billing", href: "#billing", icon: "creditCard", badge: 1, badgeTone: "danger" },
  { label: "Search", icon: "search", attrs: { "data-command-open": "#opt-palette" } },
];
const app = (tabBar: SidebarTabBar) =>
  html`${
    SidebarLayout({
      header: Navbar({ brand: "Acme" }),
      sidebarId: "opt-side",
      sidebar: Sidebar({ id: "opt-side", items: [{ label: "Home", href: "#home" }] }),
      tabBar,
      content: html`${Array.from({ length: 40 }, () => html`<p>Line</p>`)}`,
      footer: html`<p id="opt-last"><a href="#">Last line</a></p>`,
    })
  }${Command({ id: "opt-palette", items: [{ label: "Reports", href: "#reports" }] })}`;

const shown = (p: Page, selector: string) =>
  p.evaluate((s) => {
    const el = document.querySelector(s);
    return !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility === "visible";
  }, selector);
const press = (p: Page, selector: string) => p.$eval(selector, (el) => (el as HTMLElement).click());

async function tabBar(): Promise<void> {
  const switcher = Dropdown({
    id: "opt-space",
    trigger: "Acme Studio",
    items: ["Studio", "Shop", "Labs", "Press"].map((label) => ({ label, href: "#" })),
  });
  const p = await bare(app({ items, moreStart: switcher, moreEnd: html`<p id="opt-plan">Plan</p>` }), PHONE);
  const bar = await p.evaluate(() => {
    const box = (s: string) => document.querySelector(s)?.getBoundingClientRect();
    const nav = box(".layout__tabbar")!;
    const probe = document.createElement("i");
    probe.style.cssText = "display:block;height:var(--layout-tabbar-height,0px)";
    document.body.append(probe);
    const published = probe.getBoundingClientRect().height;
    probe.remove();
    const badge = document.querySelector<HTMLElement>(".layout__tabbar .count")!;
    const icon = badge.parentElement!.querySelector("svg")!.getBoundingClientRect();
    const b = badge.getBoundingClientRect();
    const swatch = document.createElement("i");
    swatch.style.color = "var(--color-danger)";
    document.body.append(swatch);
    const danger = getComputedStyle(swatch).color;
    swatch.remove();
    const tabs = [...document.querySelectorAll(".layout__tabbar > *")].filter((el) => el.getClientRects().length);
    scrollTo(0, document.documentElement.scrollHeight);
    return {
      foot: nav.left === 0 && nav.width === innerWidth && Math.abs(nav.bottom - innerHeight) < 1,
      height: nav.height,
      published,
      tabs: tabs.map((el) => el.querySelector(".layout__tabbar-label")?.textContent),
      names: tabs.map((el) => el.getAttribute("aria-label")),
      small: tabs.filter((el) => el.getBoundingClientRect().height < 44).length,
      corner: b.left > icon.left + icon.width / 2 && b.top < icon.top && b.left < icon.right,
      solid: getComputedStyle(badge).backgroundColor === danger,
      clear: nav.top - box("#opt-last")!.bottom,
    };
  });
  check(
    bar.foot && bar.tabs.join() === "Home,Links,Alerts,Reports,More" && bar.small === 0,
    `SidebarLayout tabBar: four labelled tabs and More across the foot of a phone (${JSON.stringify(bar)})`,
  );
  check(Math.abs(bar.height - bar.published) <= 1, `tabBar: the page is told the bar's height (${bar.published})`);
  check(bar.clear >= 0, `tabBar: the last line of the page ends above the bar (${bar.clear}px)`);
  check(bar.corner && bar.solid, `tabBar: the count sits on the icon's corner, solid red (${JSON.stringify(bar)})`);
  check(
    bar.names.slice(2).join() === "Alerts, 3,Reports, needs attention,More, needs attention",
    `tabBar: a count and a dot are said (${bar.names})`,
  );
  check(!(await shown(p, ".navbar__toggle--sidebar")), "tabBar: the drawer button still shows on a phone");

  await p.tap(".layout__tabbar-more");
  await pause(500);
  const rows = await p.$$eval("#tab-bar-more .layout__tabbar-more-link", (all) => all.map((el) => el.textContent));
  check(rows.join() === "Billing1,Search", `tabBar: More lists what did not fit (${rows})`);
  await p.tap("#opt-space button");
  await pause(400);
  const cut = await p.evaluate(() => {
    const links = [...document.querySelectorAll<HTMLElement>("#opt-space a, .dropdown__panel a")];
    return links.filter((a) => {
      const r = a.getBoundingClientRect();
      return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest("a") !== a;
    }).length + (links.length ? 0 : 100);
  });
  check(cut === 0, `tabBar: a Dropdown in moreStart opens whole (${cut} of its items cut off)`);
  await p.keyboard.press("Escape");
  await pause(300);
  const stays = await p.$eval("#tab-bar-more", (el) => (el as HTMLDialogElement).open);
  check(stays, "tabBar: Escape closes the Dropdown in the sheet and leaves the sheet open");

  // A button in the sheet acts once the sheet is gone; focus ends on More.
  await press(p, "#tab-bar-more [data-command-open]");
  await pause(600);
  const palette = await p.evaluate(() => ({
    sheet: document.querySelector<HTMLDialogElement>("#tab-bar-more")!.open,
    typed: document.activeElement?.closest("#opt-palette") !== null,
  }));
  check(!palette.sheet && palette.typed, `tabBar: Search behind More opens the palette (${JSON.stringify(palette)})`);
  await p.keyboard.press("Escape");
  await pause(400);
  const back = await p.evaluate(() => document.activeElement?.className ?? "");
  check(back.includes("layout__tabbar-more"), `tabBar: focus goes back to More after the palette (${back})`);

  await p.emulateMediaType("print");
  check(!(await shown(p, ".layout__tabbar")), "tabBar: the bar prints");
  await p.emulateMediaType("screen");
  await p.setViewport({ width: 800, height: 700 });
  await pause(200);
  check(
    !(await shown(p, ".layout__tabbar")) && await shown(p, ".navbar__toggle--sidebar"),
    "tabBar: from 768px there is no bar, and the drawer button is back",
  );
  await p.close();

  const kept = await bare(app({ items, menuButton: true }), PHONE);
  check(await shown(kept, ".navbar__toggle--sidebar"), "tabBar.menuButton: the drawer button is kept on a phone");
  await kept.close();

  const behind = await bare(app({ items: items.map((item, i) => ({ ...item, active: i === 4 })) }), PHONE);
  const mark = await behind.$eval(".layout__tabbar-more", (el) => [
    el.getAttribute("aria-current"),
    getComputedStyle(el).boxShadow !== "none",
  ]);
  check(mark.join() === "true,true", `tabBar: More is marked when the current page is behind it (${mark})`);
  await behind.close();

  // Without a script nothing waits behind a button that cannot open.
  const still = await browser.newPage();
  await still.setJavaScriptEnabled(false);
  await still.setViewport({ width: 390, height: 700, hasTouch: true, isMobile: true });
  await still.goto(`file://${root}/frames/sidebar-tab-bar.html`, { waitUntil: "load" });
  const all = await still.evaluate(() => {
    const nav = document.querySelector(".layout__tabbar")!;
    const tabs = [...nav.children].filter((el) => el.getClientRects().length);
    return { tabs: tabs.length, more: tabs.some((el) => el.matches(".layout__tabbar-more")), page: innerWidth };
  });
  check(
    all.tabs === 9 && !all.more && all.page === 390 && !(await shown(still, ".sidebar")),
    `tabBar without a script: every item on the bar, no More, no sidebar (${JSON.stringify(all)})`,
  );
  await still.close();

  // The rail's bar takes the same items.
  const rail = await bare(RailLayout({ items, tabBar: { showLabels: true }, content: html`<p>Page</p>` }), PHONE);
  const railNames = await rail.$$eval(
    ".layout__rail > *",
    (els) => els.filter((el) => el.getClientRects().length).map((el) => el.getAttribute("aria-label")),
  );
  check(
    railNames.slice(2).join() === "Alerts, 3,Reports, needs attention,More, needs attention" &&
      await shown(rail, ".layout__rail .count"),
    `RailLayout tabBar: counts and dots on its bar too (${railNames})`,
  );
  await rail.close();
}

type Told = {
  hidden: boolean;
  scripts: string[];
  stored: Record<string, string>;
  events: { state: string; key: string; purpose?: string }[];
  /** Every `gtag("consent", …)`, the last word on each type. */
  types: Record<string, string>;
  focus: string;
  shown: string[];
  on: string[];
};

/** A page with one banner and a settings button; `seed` is what an earlier visit left in storage. */
async function asked(
  props: Partial<ConsentBannerProps>,
  seed: Record<string, string> = {},
  at: { width?: number; height?: number; touch?: boolean; gpc?: boolean } = {},
): Promise<Page> {
  const before: Html = raw(`<script>
    localStorage.clear();
    for (const [k, v] of Object.entries(${JSON.stringify(seed)})) localStorage.setItem(k, v);
    window.told = []; window.events = [];
    window.gtag = (...a) => told.push(a);
    document.addEventListener("consent:change", (e) => events.push(e.detail));
    Object.defineProperty(navigator, "globalPrivacyControl", { configurable: true, value: ${at.gpc === true} });
  </script>`);
  return await bare(
    html`${before}<button id="settings" data-consent-open="#ask">Cookie settings</button>${
      ConsentBanner({
        id: "ask",
        title: "Cookies on Acme",
        body: "We would like to count visits and measure our ads. Neither runs unless you say yes.",
        storageKey: "opt",
        purposes: [
          {
            key: "analytics",
            title: "Analytics",
            text: "Counts visits.",
            loaders: [{ src: "../consent-sample.js?one" }, { src: "../consent-sample.js?two" }],
            signals: ["analytics_storage", "ad_user_data"],
          },
          {
            key: "ads",
            title: "Ads",
            text: "Measures ads.",
            loaders: [{ src: "../consent-sample.js?ads" }],
            signals: ["ad_storage", "ad_user_data"],
          },
          { key: "maps", title: "Maps", text: "Remembers where you looked." },
        ],
        ...props,
      })
    }`,
    at,
  );
}

const told = (p: Page) =>
  p.evaluate(() => {
    const w = globalThis as unknown as { told: [string, string, Record<string, string>][]; events: Told["events"] };
    const seen = (el: Element) => el.getClientRects().length > 0;
    return {
      hidden: document.querySelector<HTMLElement>("#ask")!.hidden,
      scripts: [...document.querySelectorAll<HTMLScriptElement>('script[src*="consent-sample"]')].map((s) =>
        s.src.split("?")[1]!
      ),
      stored: { ...localStorage },
      events: w.events,
      types: Object.assign({}, ...w.told.map((a) => a[2])),
      focus: document.activeElement?.id || (document.activeElement?.textContent ?? "").trim(),
      shown: [...document.querySelectorAll("#ask button")].filter(seen).map((el) => el.textContent!.trim()),
      on: [...document.querySelectorAll<HTMLInputElement>("#ask [data-consent-purpose]")].filter((el) =>
        seen(el) && el.checked
      ).map((el) => el.dataset.consentPurpose!),
    };
  }) as Promise<Told>;

const uses = (p: Page, key: string) =>
  p.evaluate((k) => {
    const api = (globalThis as unknown as {
      uiConsent?: { get(k?: string): string | undefined; allowed(k?: string): boolean };
    }).uiConsent;
    return `${api?.get(k)}/${api?.allowed(k)}`;
  }, key);

async function consent(): Promise<void> {
  const p = await asked({}, {}, { width: 390, height: 700, touch: true });
  const first = await told(p);
  const tall = await p.$eval("#ask .consent__card", (el) => el.getBoundingClientRect().height);
  check(
    !first.hidden && first.shown.join() === "Accept all,Reject all,Choose" && first.scripts.length === 0,
    `consent purposes: asked, one answer for all or Choose, nothing loaded (${JSON.stringify(first)})`,
  );
  check(tall <= 200, `consent purposes: the first view is ${tall}px tall at 390px wide (at most 200)`);
  check(await uses(p, "ads") === "undefined/false", `uiConsent before an answer: ${await uses(p, "ads")}`);

  await press(p, "[data-consent-choose]");
  const open = await told(p);
  check(
    open.shown.join() === "Save my choices" && open.focus === "ask-analytics" && open.on.length === 0,
    `consent purposes: Choose shows the switches, off, focus on the first (${JSON.stringify(open)})`,
  );
  await press(p, "#ask-analytics");
  await press(p, "[data-consent-save]");
  await pause();
  const saved = await told(p);
  check(
    saved.hidden && saved.scripts.join() === "one,two" &&
      saved.stored["opt:analytics"] === "granted" && saved.stored["opt:ads"] === "denied" &&
      saved.stored["opt:maps"] === "denied",
    `consent purposes: a yes to one loads its scripts in order and no other's (${JSON.stringify(saved)})`,
  );
  check(
    saved.events.map((e) => `${e.key}:${e.purpose}=${e.state}`).join() ===
      "opt:analytics=granted,opt:ads=denied,opt:maps=denied",
    `consent purposes: consent:change once per answer (${JSON.stringify(saved.events)})`,
  );
  check(
    saved.types.analytics_storage === "granted" && saved.types.ad_storage === "denied" &&
      saved.types.ad_user_data === "granted",
    `consent purposes: a refusal leaves a type another purpose allows (${JSON.stringify(saved.types)})`,
  );
  check(await uses(p, "analytics") === "granted/true", `uiConsent after a yes: ${await uses(p, "analytics")}`);
  await p.close();

  // A purpose added since: asked again, the answers given stand and run.
  const later = await asked({}, { "opt:analytics": "granted", "opt:ads": "denied" });
  const again = await told(later);
  check(
    !again.hidden && again.scripts.join() === "one,two" && again.stored["opt:ads"] === "denied",
    `consent purposes: one without an answer asks again, the others kept (${JSON.stringify(again)})`,
  );
  await later.focus("#settings");
  await later.keyboard.press("Enter");
  const settings = await told(later);
  check(
    settings.on.join() === "analytics" && settings.shown.join() === "Save my choices" &&
      settings.focus === "ask-analytics",
    `consent purposes: Cookie settings opens on the answers as they stand (${JSON.stringify(settings)})`,
  );
  await later.keyboard.press("Escape");
  const stepped = await told(later);
  check(
    !stepped.hidden && stepped.focus === "Choose",
    `consent purposes: Escape goes back to the short view while an answer is owed (${JSON.stringify(stepped)})`,
  );
  await later.close();

  const short = await asked({}, {}, { width: 390, height: 300, touch: true });
  await press(short, "[data-consent-choose]");
  const fit = await short.evaluate(() => {
    const card = document.querySelector("#ask .consent__card")!.getBoundingClientRect();
    const list = document.querySelector("#ask .consent__choices")!;
    const save = document.querySelector("#ask [data-consent-save]")!.getBoundingClientRect();
    return { top: card.top, scrolls: list.scrollHeight > list.clientHeight, save: innerHeight - save.bottom };
  });
  check(
    fit.top >= 0 && fit.scrolls && fit.save >= 0,
    `consent purposes: on a short window the switches scroll and Save stays in view (${JSON.stringify(fit)})`,
  );
  await short.close();

  const until = await asked({ mode: "until-refused" });
  const running = await told(until);
  check(
    !running.hidden && running.shown.join() === "Got it,Turn off,Choose" &&
      running.scripts.join() === "one,two,ads" && Object.keys(running.stored).length === 0,
    `consent until-refused: on at once, still asked, nothing stored (${JSON.stringify(running)})`,
  );
  check(await uses(until, "ads") === "undefined/true", `uiConsent on the default: ${await uses(until, "ads")}`);
  await press(until, "[data-consent-choose]");
  const on = await told(until);
  check(on.on.length === 3, `consent until-refused: the switches start on (${on.on})`);
  await until.keyboard.press("Escape");
  await press(until, "[data-consent-reject]");
  const off = await told(until);
  check(
    off.hidden && off.types.ad_storage === "denied" && await uses(until, "ads") === "denied/false",
    `consent until-refused: Turn off refuses every purpose (${JSON.stringify(off)})`,
  );
  await until.close();

  const gpc = await asked({ mode: "until-refused" }, {}, { gpc: true });
  const refused = await told(gpc);
  check(
    refused.hidden && refused.scripts.length === 0 && await uses(gpc, "ads") === "undefined/false",
    `consent until-refused: Global Privacy Control is a refusal, no banner (${JSON.stringify(refused)})`,
  );
  await gpc.close();

  // One question, as before; the second mode works for it too.
  const one = await asked({ purposes: undefined, loaders: [{ src: "../consent-sample.js?solo" }] });
  await press(one, "[data-consent-accept]");
  const plain = await told(one);
  check(
    plain.scripts.join() === "solo" && JSON.stringify(plain.events) === '[{"state":"granted","key":"opt"}]' &&
      plain.stored["opt"] === "granted",
    `consent with one question: the answer and its event as before (${JSON.stringify(plain)})`,
  );
  await one.close();
  const solo = await asked({
    purposes: undefined,
    mode: "until-refused",
    loaders: [{ src: "../consent-sample.js?solo" }],
  });
  const soloState = await told(solo);
  check(
    soloState.scripts.join() === "solo" && soloState.shown.join() === "Got it,Turn off",
    `consent until-refused with one question (${JSON.stringify(soloState)})`,
  );
  // Reopened after a refusal the first button is a change of mind, and reads so.
  await press(solo, "[data-consent-reject]");
  await solo.evaluate(() => {
    const open = document.createElement("button");
    open.setAttribute("data-consent-open", "");
    document.body.append(open);
    open.click();
  });
  const reopened = await told(solo);
  check(
    reopened.shown.join() === "Accept,Turn off",
    `consent until-refused, reopened after a refusal: ${reopened.shown}`,
  );
  await press(solo, "[data-consent-accept]");
  await press(solo, "[data-consent-open]");
  const back = await told(solo);
  check(back.shown.join() === "Got it,Turn off", `consent until-refused, reopened while on: ${back.shown}`);
  await solo.close();

  // Storage keeps the old answer and refuses the new one: the new one counts.
  const stuck = await asked({ purposes: undefined });
  await press(stuck, "[data-consent-accept]");
  const kept = await stuck.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new Error("full");
    };
    const banner = document.querySelector("[data-consent]")!;
    banner.querySelector<HTMLElement>("[data-consent-reject]")!.click();
    const consent = (globalThis as unknown as { uiConsent: { get(): string | null; allowed(): boolean } }).uiConsent;
    return `${consent.get()}/${consent.allowed()}`;
  });
  check(kept === "denied/false", `consent: a refusal storage would not take reads ${kept}`);
  await stuck.close();
}

/** What opens from a drawer or a sheet goes first, and is asked once. */
async function overDrawer(): Promise<void> {
  const page = SidebarLayout({
    header: Navbar({ brand: "Acme" }),
    sidebarId: "od-side",
    sidebar: Sidebar({
      id: "od-side",
      items: [{ label: "Home", href: "#home" }],
      foot: html`<button type="button" id="od-ask" data-modal-open="#od-modal">About</button>`,
    }),
    tabBar: {
      max: 2,
      items: [
        { label: "Home", href: "#home", icon: "home" },
        { label: "Links", href: "#links", icon: "link" },
        { label: "Sign out", icon: "logout", attrs: { id: "od-out", "data-confirm": "Sign out?" } },
      ],
    },
    content: html`<p>Text</p>`,
  });
  const p = await bare(
    html`${page}${Modal({ id: "od-modal", title: "About", body: html`<p>Text</p>` })}${ConfirmModal()}`,
    PHONE,
  );
  const at = () =>
    p.evaluate(() => ({
      drawer: document.querySelector("#od-side")!.classList.contains("is-open"),
      modal: document.querySelector<HTMLDialogElement>("#od-modal")!.open,
      focus: document.activeElement?.id,
    }));
  await press(p, '[data-toggle="#od-side"]');
  await pause(400);
  await press(p, "#od-ask");
  await pause(400);
  await p.keyboard.press("Escape");
  await pause(500);
  const first = await at();
  check(
    first.drawer && !first.modal && first.focus === "od-ask",
    `Escape in a modal opened from the drawer (${JSON.stringify(first)})`,
  );
  await p.keyboard.press("Escape");
  await pause(500);
  check(!(await at()).drawer, "the second Escape left the drawer open");

  await p.evaluate(() => {
    (globalThis as unknown as { outs: number }).outs = 0;
    document.addEventListener("click", (event) => {
      if ((event.target as Element).closest("[data-confirm]")) (globalThis as unknown as { outs: number }).outs++;
    });
  });
  await press(p, ".layout__tabbar [data-sheet-open]");
  await pause(500);
  await press(p, "dialog[data-sheet] [data-confirm]");
  await pause(400);
  await press(p, "[data-confirm-dialog] [data-confirm-ok]");
  await pause(900);
  const out = await p.evaluate(() => ({
    outs: (globalThis as unknown as { outs: number }).outs,
    open: document.querySelectorAll("dialog[open]").length,
  }));
  check(out.outs === 1 && out.open === 0, `a confirmed row of the More sheet (${JSON.stringify(out)})`);
  await p.close();
}

export async function optionsPhone(group: string): Promise<void> {
  if (group === "navigation") {
    await tabBar();
    await overDrawer();
  }
  if (group === "feedback") await consent();
}
