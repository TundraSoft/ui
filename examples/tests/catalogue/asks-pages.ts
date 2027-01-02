/// <reference lib="dom" />
/**
 * What a public page is made of, by measure: a bar's brand and menus, a short breadcrumb, text at twice its size on a
 * phone, a story on a phone held sideways, a raised plan, and an inbox's two bells.
 */
import { type Html, html } from "@tundralibs/rapid/ui";
import type { Page } from "puppeteer-core";
import { Breadcrumb } from "../../../components/breadcrumb/breadcrumb.ts";
import { Button } from "../../../components/button/button.ts";
import { Card } from "../../../components/card/card.ts";
import { Checkbox, Radio } from "../../../components/choice/choice.ts";
import { ChoiceCard } from "../../../components/choice-card/choice-card.ts";
import { ConsentBanner } from "../../../components/consent/consent.ts";
import { DescriptionList } from "../../../components/description-list/description-list.ts";
import { Dropdown } from "../../../components/dropdown/dropdown.ts";
import { effectAttrs } from "../../../components/effects/effects.ts";
import { FeatureGrid } from "../../../components/feature-grid/feature-grid.ts";
import { Figure } from "../../../components/figure/figure.ts";
import { PageHeader } from "../../../components/page-header/page-header.ts";
import { Testimonial } from "../../../components/testimonial/testimonial.ts";
import { FormField, FormGrid } from "../../../components/form-field/form-field.ts";
import { Grid, GridCol } from "../../../components/grid/grid.ts";
import { Hero } from "../../../components/hero/hero.ts";
import { Inbox } from "../../../components/inbox/inbox.ts";
import { Input } from "../../../components/input/input.ts";
import { Navbar } from "../../../components/navbar/navbar.ts";
import { PricingTable } from "../../../components/pricing/pricing.ts";
import { Popover, PopoverTrigger } from "../../../components/popover/popover.ts";
import { ScrollSteps } from "../../../components/reveal/reveal.ts";
import { Section } from "../../../components/section/section.ts";
import { Select } from "../../../components/select/select.ts";
import { SiteFooter } from "../../../components/site-footer/site-footer.ts";
import { Stat } from "../../../components/stat/stat.ts";
import { Transfer } from "../../../components/transfer/transfer.ts";
import { bare, check, go, openPage, pause } from "./harness.ts";

export async function asksPages(group: string): Promise<void> {
  if (group !== "marketing") return;
  await barBrandAndMenus();
  await shortBreadcrumb();
  await textAtTwiceTheSize();
  await wrappedButtonLabel();
  await touchBrands();
  await hoverAnswers();
  await storyOnALowScreen();
  await raisedPlanKeepsItsRows();
  await centredLeads();
  await bothBellsCount();
  await tickBoxesStaySquare();
  await panelsOverTheNextCard();
  await priceStaysInItsCard();
  await labelSitsLevel();
  await longWordsStayOnThePage();
}

const bar = () =>
  Navbar({
    id: "bar",
    brand: html`<a href="#" id="brand">Acme</a>`,
    links: [
      { label: "Product", mega: [{ title: "Tools", items: [{ label: "Links", href: "#" }] }] },
      { label: "Docs", children: [{ label: "Guide", href: "#" }] },
    ],
    actions: Dropdown({ id: "more", trigger: "More", content: html`<a href="#">Status</a>`, searchable: false }),
  });

/** The brand link's focus ring is whole, and a wide panel, a plain one and an action's menu open on one line. */
async function barBrandAndMenus() {
  for (const dir of ["ltr", "rtl"]) {
    const p = await bare(bar(), { root: `dir="${dir}"` });
    await p.addStyleTag({ content: ":root { --ring-width: 3px }" });
    await p.keyboard.press("Tab");
    const room = await p.evaluate(() => {
      const link = document.activeElement as HTMLElement;
      const { outlineWidth, outlineOffset } = getComputedStyle(link);
      const [a, b] = [link.getBoundingClientRect(), link.closest(".navbar__brand")!.getBoundingClientRect()];
      return {
        id: link.id,
        left: Math.min(a.left - b.left, a.top - b.top, b.right - a.right, b.bottom - a.bottom) -
          parseFloat(outlineWidth) - parseFloat(outlineOffset),
      };
    });
    check(
      room.id === "brand" && room.left > -0.1,
      `navbar ${dir}: the brand's focus ring is cut: ${JSON.stringify(room)}`,
    );
    const tops: number[] = [];
    for (const panel of [".navbar__panel--mega", ".navbar__panel:not(.navbar__panel--mega)", ".dropdown__panel"]) {
      await p.evaluate((sel) => {
        const el = document.querySelector(sel)!;
        (document.querySelector(`[aria-controls="${el.id}"]`) as HTMLElement).click();
      }, panel);
      await pause(400);
      tops.push(await p.$eval(panel, (el) => el.getBoundingClientRect().top));
      await p.keyboard.press("Escape");
      await pause();
    }
    const foot = await p.$eval("#bar", (el) => el.getBoundingClientRect().bottom);
    check(
      tops.every((t) => Math.abs(t - foot) <= 1.1),
      `navbar ${dir}: panels open at ${tops}, the bar ends at ${foot}`,
    );
    await p.close();
  }
}

/** Breadcrumb({ collapse }) keeps one line with nothing to fold, too. */
async function shortBreadcrumb() {
  const label = "How to move every address from one tool to another without losing any of them";
  const p = await bare(Breadcrumb({ collapse: true, items: [{ label: "Blog", href: "#" }, { label }] }), {
    width: 390,
  });
  const box = await p.$eval("nav", (el) => ({
    height: el.getBoundingClientRect().height,
    more: !!el.querySelector(".breadcrumb__more"),
    cut:
      el.querySelector('[aria-current="page"]')!.scrollWidth > el.querySelector('[aria-current="page"]')!.clientWidth,
  }));
  check(box.height < 30 && box.cut && !box.more, `breadcrumb: two crumbs at 390px: ${JSON.stringify(box)}`);
  await p.close();
}

const options = [{ value: "a", label: "Any plan that is available" }];
const stat = (label: string, value: string) => Card({ body: Stat({ label, value, icon: "globe" }) });

/** WCAG 1.4.4: twice the text on a phone scrolls nothing sideways, and the usual size keeps its two columns. */
async function textAtTwiceTheSize() {
  const cases: Record<string, Html> = {
    button: Button({ label: "Replace every dynamic link today", href: "#", size: "lg" }),
    select: Card({ body: Select({ id: "s", name: "s", options, value: "a" }) }),
    "form grid": FormGrid({
      fields: [FormField({ id: "t", label: "Plan", span: 6, control: Select({ id: "t", name: "t", options }) })],
    }),
    "form grid in a narrow card": Card({
      body: FormGrid({
        fields: ["Your name", "Work email"].map((label, i) =>
          FormField({ id: `n${i}`, label, span: 6, control: Input({ id: `n${i}`, name: `n${i}` }) })
        ),
      }),
      attrs: { style: "width:325px" },
    }),
    "grid in a narrow card": Card({
      body: Grid({ items: [GridCol({ span: 6, content: html`<p>One</p>` })] }),
      attrs: { style: "width:325px" },
    }),
    "description list": Card({
      body: DescriptionList({ layout: "columns", items: [{ term: "Redirect", description: "50ms" }] }),
    }),
    stats: Grid({ phoneColumns: "2", items: [stat("Median", "1,240,000"), stat("Uptime", "99.99%")] }),
  };
  const p = await bare(
    html`<main class="stack" style="padding:16px">${
      Object.entries(cases).map(([name, markup]) => html`<div data-case="${name}">${markup}</div>`)
    }</main>${
      ConsentBanner({
        id: "consent",
        title: "Cookies",
        body: html`We count visits.`,
        labels: { accept: "Accept analytics", reject: "Reject analytics" },
      })
    }`,
    { width: 390 },
  );
  const columns = () =>
    p.$eval(
      '[data-case="stats"] .grid',
      (el) => new Set([...el.children].map((c) => c.getBoundingClientRect().left)).size,
    );
  check(await columns() === 2, "grid: two phone columns are not two at the usual text size");
  await p.evaluate(() => document.documentElement.style.setProperty("font-size", "200%"));
  await pause();
  const over = await p.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("main *, .consent *")].filter((el) =>
      el.getClientRects().length && !el.closest(".sr-only, [hidden]") && getComputedStyle(el).position !== "absolute" &&
      el.getBoundingClientRect().right > innerWidth + 0.5
    ).map((el) => `${el.closest("[data-case]")?.getAttribute("data-case") ?? "consent"} .${el.classList[0]}`)
  );
  check(!over.length, `text at 200% runs off a 390px screen: ${[...new Set(over)].join(", ")}`);
  check(await columns() === 1, "grid: two phone columns stay two when neither has room for its text");
  await p.close();
}

/** A label wraps only where it cannot fit; in a row the button keeps its line, and no row stretches it. */
async function wrappedButtonLabel() {
  const long = Button({ label: "Replace every dynamic link today" });
  const p = await bare(html`
    <div id="narrow" style="width:140px">${long}</div>
    <div id="row" style="display:flex;width:420px;height:120px"><p>Some text beside it that is long enough to
          want the whole row for itself</p>${long}</div>
  `);
  const box = (id: string) =>
    p.$eval(`#${id} .btn`, (el) => {
      const { width, height } = el.getBoundingClientRect();
      return { width, height, cut: el.scrollWidth > el.clientWidth };
    });
  const [narrow, row] = [await box("narrow"), await box("row")];
  check(narrow.width <= 140 && narrow.height > 40 && !narrow.cut, `button: in 140px: ${JSON.stringify(narrow)}`);
  check(row.height === 36, `button: in a row it is ${row.height}px tall, not its control height`);
  await p.close();
}

/** The brand links take a 44px press on a touch screen. */
async function touchBrands() {
  const p = await bare(
    html`${bar()}${
      SiteFooter({
        brand: html`<a href="#" id="foot">Acme</a>`,
        columns: [{ title: "Help", links: [{ label: "Docs", href: "#" }] }],
      })
    }`,
    { width: 390, touch: true },
  );
  for (const id of ["brand", "foot"]) {
    const reach = await p.$eval(`#${id}`, (el) => {
      el.scrollIntoView({ block: "center", behavior: "instant" });
      const r = el.getBoundingClientRect();
      const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
      return [-21, 21].every((d) => el.contains(document.elementFromPoint(x, y + d)));
    });
    check(reach, `touch: #${id} does not answer a press 21px from its middle`);
  }
  await p.close();
}

/** A link in the consent card and a comparison group's title answer the pointer. */
async function hoverAnswers() {
  const colour = async (p: Page, sel: string) => {
    const read = () => p.$eval(sel, (el) => getComputedStyle(el).color);
    await p.mouse.move(1, 1);
    await pause();
    const rest = await read();
    await p.hover(sel);
    await pause();
    return rest !== await read();
  };
  const p = await bare(
    ConsentBanner({ id: "consent", title: "Cookies", body: html`See <a href="#" id="why">why</a>.` }),
  );
  check(await colour(p, "#why"), "consent: its text's link looks the same under the pointer");
  await p.close();
  const table = await openPage();
  await go(table, "compare-table");
  check(await colour(table, ".compare-table__group-toggle"), "compare-table: a group's title has no hover");
  await table.close();
}

/** ScrollSteps: a screen too low for the stage shows each step's own picture, whole. */
async function storyOnALowScreen() {
  const step = (n: number) => ({
    content: html`
      <h3>Step ${n}</h3>
      <p>Text</p>
    `,
    media: html`<div class="pic" style="height:359px;width:300px">${n}</div>`,
  });
  const p = await bare(ScrollSteps({ id: "story", steps: [step(1), step(2)] }), { width: 844, height: 390 });
  const shown = () =>
    p.evaluate(() =>
      [".scroll-steps__stage", ".scroll-steps__inline-media"].map((s) => document.querySelector(s)!.clientHeight)
    );
  const [stage, own] = await shown();
  check(stage === 0 && own >= 359, `scroll-steps at 844x390: stage ${stage}px, a step's own picture ${own}px`);
  await p.setViewport({ width: 1024, height: 600 });
  await pause();
  const [high, hidden] = await shown();
  check(high >= 359 && hidden === 0, `scroll-steps at 1024x600: stage ${high}px, a step's own picture ${hidden}px`);
  await p.close();
}

/** The recommended plan stands out of its row at both ends; what it says stays level with its neighbours. */
async function raisedPlanKeepsItsRows() {
  const p = await openPage();
  await go(p, "pricing");
  await p.setViewport({ width: 1440, height: 900 });
  await pause();
  const rows = await p.$$eval(
    ".pricing--3 .pricing__plans, .pricing--4 .pricing__plans",
    (grids) =>
      grids.filter((g) => g.querySelector(".pricing__plan--recommended")).map((g) => {
        const plans = [...g.querySelectorAll(".pricing__plan")];
        const spread = (sel: string) => {
          const tops = plans.map((c) => c.querySelector(sel)?.getBoundingClientRect().top).filter((t) =>
            t !== undefined
          );
          return Math.max(...tops) - Math.min(...tops);
        };
        const [best, other] = [".pricing__plan--recommended", ".pricing__plan:not(.pricing__plan--recommended)"]
          .map((s) => g.querySelector(s)!.getBoundingClientRect());
        return {
          level: Math.max(spread(".pricing__name"), spread(".pricing__amount"), spread(".pricing__action")),
          above: Math.round(other.top - best.top),
          below: Math.round(best.bottom - other.bottom),
        };
      }),
  );
  check(rows.length > 0, "pricing: no row with a recommended plan to measure");
  check(rows.every((r) => r.level < 0.6 && r.above === 8 && r.below === 8), `pricing: ${JSON.stringify(rows)}`);
  await p.close();
}

/** A centred lead's lines are even; one that starts at the edge is left as it was. */
async function centredLeads() {
  const lead = "Short links, codes and reports for a team, kept in one place so that nobody has to look for them.";
  const p = await bare(html`
    <div id="a">${Section({ title: "One place", lead, align: "center", content: html`` })}</div>
    <div id="b">${Section({ title: "One place", lead, content: html`` })}</div>
    <div id="c">${Hero({ title: "One place", lead, align: "center" })}</div>
  `);
  const wrap = await p.$$eval(
    "#a, #b, #c",
    (els) => els.map((el) => getComputedStyle(el.querySelector(".section__lead, .hero__lead")!).textWrapStyle),
  );
  check(wrap.join() === "balance,pretty,balance", `centred leads wrap as ${wrap}`);
  await p.close();
}

/** Inbox({ href }) has two bells: both take the count, and the ring leaves nothing behind. */
async function bothBellsCount() {
  const items = [1, 2].map((n) => ({
    id: `n${n}`,
    href: "#",
    text: `Row ${n}`,
    time: "now",
    unread: true,
    markRead: true,
  }));
  const p = await bare(Inbox({ id: "inbox", href: "#all", unread: 7, items }));
  const names = () => p.$$eval("#inbox [data-bell-name]", (els) => els.map((el) => el.textContent));
  await p.click("#inbox [data-popover-trigger]");
  await pause();
  await p.$eval("#inbox [data-inbox-item] button", (el) => (el as HTMLElement).click());
  await pause();
  const read = await names();
  check(read.length === 2 && read.every((n) => n?.includes("6 unread")), `inbox: the bells say ${read.join(" / ")}`);
  await p.evaluate(() => {
    // deno-lint-ignore no-explicit-any
    document.querySelectorAll("#inbox [data-bell]").forEach((b) => (globalThis as any).uiNotificationBell.set(b, 9));
  });
  const ringing = () => p.$$eval("#inbox .is-ringing", (els) => els.length);
  check(await ringing() === 1, "inbox: a rise does not ring the one bell on screen");
  await p.waitForFunction(() => !document.querySelector("#inbox .is-ringing"), { timeout: 5000 }).catch(() => {});
  check(await ringing() === 0, "inbox: the bell is still ringing long after its ring");
  await p.close();
}

/** A theme's round corners stop short of a circle on a tick box: that is a radio's shape. */
async function tickBoxesStaySquare() {
  const p = await bare(html`
    <div style="--radius-sm: 1rem">
      ${Checkbox({ id: "small", name: "a", label: "Small", size: "sm" })}
      ${Checkbox({ id: "box", name: "a", label: "Box" })}
      ${Radio({ id: "radio", name: "b", value: "1", label: "Radio" })}
      ${ChoiceCard({ type: "checkbox", name: "c", value: "1", label: "Card" })}
      ${Transfer({ id: "move", name: "d", options: [{ value: "1", label: "One" }] })}
    </div>
  `);
  const shape = (selector: string) =>
    p.$eval(selector, (el) => {
      const { borderRadius, width } = getComputedStyle(el);
      return borderRadius.endsWith("%") || borderRadius.includes("min(")
        ? 0.34
        : Math.min(0.5, parseFloat(borderRadius) / parseFloat(width));
    });
  for (const box of ["#small", "#box", ".choice-card__mark", ".transfer__check"]) {
    const round = await shape(box);
    check(round > 0 && round < 0.4, `tick box ${box}: a corner is ${round} of its width under a round theme`);
  }
  check(await shape("#radio") === 0.5, "radio: no longer a circle");
  await p.close();
}

/** An open panel paints over the card after its own, whatever makes its card a layer of its own. */
async function panelsOverTheNextCard() {
  const options = Array.from({ length: 8 }, (_, n) => ({ value: `${n}`, label: `Option ${n}` }));
  const lines = html`<div>${options.map((o) => html`<p>${o.label}</p>`)}</div>`;
  const opens = {
    select: Select({ id: "opens", name: "s", ariaLabel: "Pick", searchable: false, options }),
    dropdown: Dropdown({ id: "drop", trigger: "Menu", searchable: false, content: lines }),
    popover: Popover({ id: "pop", trigger: PopoverTrigger({ label: "More", controls: "pop" }), content: lines }),
  };
  const next = (attrs = {}) => Card({ body: html`<p>${"Words. ".repeat(400)}</p>`, attrs });
  const glass = "backdrop-filter: blur(4px)";
  const around = (body: Html) => ({
    plain: html`${Card({ body })}${next()}`,
    tilt: html`${Card({ body, attrs: effectAttrs({ tilt: true }) })}${next(effectAttrs({ tilt: true }))}`,
    morph: html`${Card({ body, attrs: effectAttrs({ morph: "one" }) })}${next(effectAttrs({ morph: "two" }))}`,
    glass: html`
      <div class="wrap" style="${glass}">${body}</div>
      <div style="${glass}">${next()}</div>
    `,
  });
  for (const [kind, control] of Object.entries(opens)) {
    for (const [where, markup] of Object.entries(around(control))) {
      const p = await bare(html`<div style="padding: 40px 40px 400px">${markup}</div>`);
      await p.evaluate(() =>
        document.querySelector<HTMLElement>("#opens, [data-toggle], [data-popover-trigger]")!.click()
      );
      await pause();
      const at = await p.evaluate(() => {
        const panel = document.querySelector("#opens-list, .dropdown__panel, .popover__panel")!;
        const r = panel.getBoundingClientRect();
        return {
          tall: r.height > 120,
          onTop: [0.3, 0.6, 0.9].every((f) =>
            panel.contains(document.elementFromPoint(r.left + 20, r.top + r.height * f))
          ),
          lifts: document.querySelectorAll("[data-float-lift]").length,
        };
      });
      check(
        at.tall && at.onTop,
        `${kind} in a ${where} card: its panel is under the next card (${JSON.stringify(at)})`,
      );
      check((at.lifts > 0) === (where !== "plain"), `${kind} in a ${where} card: ${at.lifts} boxes lifted`);
      await p.keyboard.press("Escape");
      await pause(500);
      check(await p.$("[data-float-lift]") === null, `${kind} in a ${where} card: still lifted once it closed`);
      await p.close();
    }
  }
}

/** A price is one run of digits: twice the text size on a phone must not push it out of its card. */
async function priceStaysInItsCard() {
  const plan = { name: "Business", price: "$12,990", amount: 12990, amountYearly: 9990, features: ["One"] };
  const table = html`<div style="padding: 0 24px">${
    PricingTable({ id: "p", plans: [{ ...plan, action: Button({ label: "Go" }) }] })
  }</div>`;
  for (const [width, size, most] of [[390, "200%", 80], [320, "200%", 80], [320, "100%", 40]] as const) {
    const p = await bare(table, { width });
    await p.evaluate((s) => {
      document.documentElement.style.fontSize = s;
      // A wide face: how wide the digits are is the theme's choice.
      document.documentElement.style.setProperty("--font-family-display", "Verdana, 'DejaVu Sans', sans-serif");
    }, size);
    await pause();
    const at = await p.evaluate(() => {
      const price = document.querySelector(".pricing__price--live")!;
      const inside = price.closest(".pricing__plan")!.getBoundingClientRect().right;
      return {
        over: Math.round(price.firstElementChild!.getBoundingClientRect().right - inside),
        page: document.documentElement.scrollWidth,
        font: parseFloat(getComputedStyle(price).fontSize),
      };
    });
    check(
      at.over <= 0 && at.page <= width && (size === "200%" ? at.font > 40 && at.font <= most : at.font === most),
      `pricing: the price at ${width}px and ${size} (${JSON.stringify(at)})`,
    );
    await p.close();
  }
}

/** A one-line label sits in the middle of its button, whatever a theme makes of its headings' line height. */
async function labelSitsLevel() {
  const p = await bare(html`
    <div style="--line-height-tight: 1.05">${(["sm", "md", "lg"] as const).map((size) =>
      Button({ label: "Continue", size })
    )}</div>
  `);
  const off = await p.$$eval(".btn", (els) =>
    els.map((el) => {
      const words = document.createRange();
      words.selectNodeContents(el);
      const [a, b] = [words.getBoundingClientRect(), el.getBoundingClientRect()];
      return Math.abs((a.top + a.bottom - b.top - b.bottom) / 2);
    }));
  check(off.length === 3 && off.every((n) => n <= 0.51), `buttons: labels sit ${off}px off the middle`);
  await p.close();
}

/** A word longer than its line, an address say, breaks in every block of text a page is made of. */
async function longWordsStayOnThePage() {
  const t = "At links.example.test/pages/pricing/and/more today";
  const go = Button({ label: "Go" });
  const blocks: Record<string, Html> = {
    paragraph: html`<p>${t}</p>`,
    Section: Section({ eyebrow: t, title: t, lead: t, content: html`` }),
    "Section, centred": Section({ eyebrow: t, title: t, lead: t, align: "center", content: html`` }),
    Hero: Hero({ eyebrow: t, title: t, lead: t }),
    "Hero, centred": Hero({ eyebrow: t, title: t, lead: t, align: "center" }),
    PageHeader: PageHeader({ title: t, subtitle: t }),
    FeatureGrid: FeatureGrid({ items: [{ title: t, text: t }] }),
    PricingTable: PricingTable({
      id: "p",
      plans: [{ name: t, description: t, price: "$1", features: [t], action: go }],
    }),
    Testimonial: Testimonial({ quote: t, name: t, role: t }),
    SiteFooter: SiteFooter({
      tagline: t,
      columns: [{ title: t, links: [{ label: t, href: "#" }] }],
      bottom: html`${t}`,
    }),
    Card: Card({ title: t, subtitle: t, body: html`<p>${t}</p>` }),
    Figure: Figure({ media: html`<div></div>`, caption: t }),
    Stat: Stat({ label: t, value: "1", note: t }),
    Checkbox: Checkbox({ id: "c", name: "c", label: t, hint: t }),
  };
  const p = await bare(
    html`${Object.entries(blocks).map(([name, block]) => html`<div data-block="${name}">${block}</div>`)}`,
    { width: 390 },
  );
  await p.evaluate(() => document.documentElement.style.fontSize = "200%");
  await pause();
  const wide = await p.$$eval("[data-block]", (els) =>
    els.flatMap((el) => {
      const words = document.createRange();
      words.selectNodeContents(el);
      const right = Math.max(...[...words.getClientRects()].map((r) => r.right));
      return right > 390.5 ? [`${el.getAttribute("data-block")} ${Math.round(right)}`] : [];
    }));
  check(wide.length === 0, `long words run off a 390px page in ${wide.join(", ")}`);
  await p.close();
}
