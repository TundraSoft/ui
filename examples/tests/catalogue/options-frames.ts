/// <reference lib="dom" />
/**
 * Dark grounds, headers and page frames, each on a small page of its own: what floats out of an inverse ground, a
 * Banner in one, a dark bar and layout header, the brand on a narrow phone, the boxed header's edges, a short page in
 * the middle, and the small options of Wizard, Card, StatusMark and Hero.
 */
import { type Html, html } from "@tundralibs/rapid/ui";
import type { Page } from "puppeteer-core";
import { Banner } from "../../../components/banner/banner.ts";
import { Button } from "../../../components/button/button.ts";
import { Card } from "../../../components/card/card.ts";
import { ContextMenu } from "../../../components/context-menu/context-menu.ts";
import { DatePicker } from "../../../components/datepicker/datepicker.ts";
import { Dropdown } from "../../../components/dropdown/dropdown.ts";
import { Hero } from "../../../components/hero/hero.ts";
import { Modal } from "../../../components/modal/modal.ts";
import { Navbar, type NavbarProps } from "../../../components/navbar/navbar.ts";
import { Popover } from "../../../components/popover/popover.ts";
import { Select } from "../../../components/select/select.ts";
import { Sheet } from "../../../components/sheet/sheet.ts";
import { Sidebar } from "../../../components/sidebar/sidebar.ts";
import { StatusMark } from "../../../components/status-mark/status-mark.ts";
import { Toast, ToastRegion } from "../../../components/toast/toast.ts";
import { Wizard } from "../../../components/wizard/wizard.ts";
import { DocsLayout } from "../../../layouts/docs/docs.ts";
import { FocusLayout } from "../../../layouts/focus/focus.ts";
import { StackedLayout } from "../../../layouts/stacked/stacked.ts";
import { bare, check, pause } from "./harness.ts";

const TOKENS = [
  "--color-surface",
  "--color-surface-sunken",
  "--color-text",
  "--color-text-muted",
  "--color-border",
  "--color-primary",
  "--color-accent",
  "--color-danger",
  "--ring-color",
];

/** The colours an element paints: its ground, its text, and each token as a child of it would draw it. */
const palette = (p: Page, selector: string) =>
  p.$eval(selector, (el, tokens) => {
    const probe = el.appendChild(document.createElement("i"));
    const drawn = tokens.map((token) => {
      probe.style.color = `var(${token})`;
      return `${token} ${getComputedStyle(probe).color}`;
    });
    probe.remove();
    const cs = getComputedStyle(el);
    return [`ground ${cs.backgroundColor}`, `text ${cs.color}`, ...drawn];
  }, TOKENS);

/** Relative luminance of a painted `rgb()`, or of any colour the browser resolves to one. */
const luminance = (p: Page, selector: string, property: "backgroundColor" | "color" | "borderTopColor") =>
  p.$eval(selector, (el, property) => {
    const canvas = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    canvas.fillStyle = getComputedStyle(el)[property];
    canvas.fillRect(0, 0, 1, 1);
    const [r, g, b] = [...canvas.getImageData(0, 0, 1, 1).data].map((v) => {
      const c = v / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }, property);
const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
const dark = (p: Page) => p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "dark" }]);

const icons = html`${
  (["search", "bell", "help", "user"] as const).map((icon) =>
    Button({ iconStart: icon, iconOnly: true, label: icon, variant: "ghost" })
  )
}`;
const links = [
  { href: "#one", label: "One", active: true },
  { label: "Products", children: [{ href: "#a", label: "Analytics", description: "Clicks" }] },
];
const bar = (props: Partial<NavbarProps> = {}) => Navbar({ id: "of-nav", brand: "Acme Console", links, ...props });

/** Every kind of surface that floats, once per side; ids end in the side's name. */
const floats = (side: string): Html =>
  html`
    ${Dropdown({ id: `of-dd-${side}`, trigger: "Menu", items: [{ label: "Open", href: "#" }] })}${Select({
      id: `of-sel-${side}`,
      name: `s-${side}`,
      options: [{ value: "a", label: "Alpha" }],
    })}${Popover({ id: `of-pop-${side}`, trigger: Button({ label: "More" }), content: html`<p>Text</p>` })}${DatePicker(
      { id: `of-date-${side}`, name: `d-${side}`, today: "2026-10-05" },
    )}${ContextMenu({ id: `of-ctx-${side}`, items: [{ label: "Copy", href: "#" }] })}${Modal({
      id: `of-modal-${side}`,
      title: "Sure?",
      body: html`<p>Text</p>`,
    })}<template
      id="of-toast-${side}">${Toast({ body: "Saved" })}</template>${Sheet({
        id: `of-sheet-${side}`,
        title: "Edit",
        body: html`<p>Text</p>`,
      })}${ToastRegion({ id: `of-region-${side}` })}
  `;

export async function optionsFrames(group: string): Promise<void> {
  if (group === "navigation") {
    await panels();
    await darkHeader();
    await brand();
    await boxedHeader();
    await centred();
    await wizardLine();
  }
  if (group === "feedback") {
    await banners();
    await marks();
  }
  if (group === "cards") {
    const p = await bare(html`<div data-ground="inverse">${Card({ variant: "danger", title: "Delete" })}</div>`);
    const frame = await luminance(p, ".card", "borderTopColor");
    const ground = await luminance(p, ".card", "backgroundColor");
    check(
      contrast(frame, ground) >= 4.5,
      `Card danger on an inverse ground: its frame is ${contrast(frame, ground)}:1`,
    );
    await p.close();
  }
  if (group === "marketing") {
    for (const layout of ["split", "stacked"] as const) {
      const p = await bare(
        Hero({ title: "T", layout, actions: Button({ label: "Go" }), note: "No card needed.", media: html`<p>M</p>` }),
      );
      const at = await p.evaluate(() => {
        const note = document.querySelector(".hero__note");
        if (!note) return null;
        const row = document.querySelector(".hero__actions")!.getBoundingClientRect();
        const box = note.getBoundingClientRect();
        return {
          under: box.top - row.bottom,
          start: box.left - row.left,
          small: parseFloat(getComputedStyle(note).fontSize) < parseFloat(getComputedStyle(document.body).fontSize),
          muted: getComputedStyle(note).color !== getComputedStyle(document.body).color,
        };
      });
      check(
        at && at.under > 0 && at.under < 40 && Math.abs(at.start) < 1 && at.small && at.muted,
        `Hero note, ${layout}: not a small muted line right under the buttons (${JSON.stringify(at)})`,
      );
      await p.close();
    }
  }
}

/** A surface that floats out of an inverse ground is the one the page would show, light and dark. */
async function panels(): Promise<void> {
  const p = await bare(html`
    <div id="of-in" data-ground="inverse">${floats("in")}</div>
    <div id="of-out">${floats("out")}</div>
    ${bar({ ground: "inverse" })}${bar({ id: "of-plain" })}
  `);
  // A toast lands in its region, which goes to the top layer.
  await p.evaluate(() => {
    for (const side of ["in", "out"]) {
      const toast = document.querySelector<HTMLTemplateElement>(`#of-toast-${side}`)!.content.cloneNode(true);
      document.querySelector(`#of-region-${side}`)!.append(toast);
    }
  });
  const surfaces = (side: string) => ({
    dropdown: `#of-dd-${side} .dropdown__panel`,
    list: `#of-sel-${side}-list`,
    popover: `#of-pop-${side}`,
    calendar: `#of-date-${side} .datepicker__panel`,
    "context menu": `#of-ctx-${side}`,
    modal: `#of-modal-${side}`,
    sheet: `#of-sheet-${side}`,
    toast: `#of-region-${side} .toast`,
  });
  for (const mode of ["light", "dark"]) {
    if (mode === "dark") await dark(p);
    await pause();
    const inside = surfaces("in");
    const outside = surfaces("out");
    for (const name of Object.keys(inside) as (keyof typeof inside)[]) {
      const got = await palette(p, inside[name]);
      const want = await palette(p, outside[name]);
      const wrong = got.filter((line, i) => line !== want[i]);
      check(!wrong.length, `inverse ground, ${mode}: the ${name} is not on the page's palette (${wrong})`);
    }
    const [mega, page] = [
      await palette(p, "#of-nav .navbar__panel"),
      await palette(p, "#of-plain .navbar__panel"),
    ];
    check(String(mega) === String(page), `inverse Navbar, ${mode}: its panel is not on the page's palette (${mega})`);
    // The band itself is still the other way round: the comparison above is not between two alike grounds.
    const band = await palette(p, "#of-in");
    check(band[4] !== (await palette(p, "#of-out"))[4], `inverse ground, ${mode}: the band kept the page's ink`);
  }

  // A real open: the list hangs from a dark field in one frame, and a modal in the top layer is a page's modal.
  await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
  await p.click("#of-sel-in");
  await pause();
  const frame = await p.evaluate(() => {
    const colour = (s: string) => getComputedStyle(document.querySelector(s)!).borderBottomColor;
    const field = getComputedStyle(document.querySelector("#of-in .combobox__field")!).borderTopColor;
    return { field, list: colour("#of-sel-in-list") };
  });
  check(
    frame.field === frame.list,
    `an open Select on an inverse ground has two frame colours (${JSON.stringify(frame)})`,
  );
  await p.keyboard.press("Escape");
  await p.evaluate(() => (document.querySelector("#of-modal-in") as HTMLDialogElement).showModal());
  const ground = await luminance(p, "#of-modal-in", "backgroundColor");
  const ink = await luminance(p, "#of-modal-in .modal__title", "color");
  check(ground > 0.8 && ink < 0.1, `a modal opened from an inverse ground: ground ${ground}, title ${ink}`);
  await p.close();
}

async function darkHeader(): Promise<void> {
  const header = (over: { headerGround?: "inverse" } = {}) =>
    html`<a class="skip-link" href="#main-content">Skip to content</a>${
      StackedLayout({
        header: bar(),
        subheader: html`<p id="of-sub">Notice</p>`,
        content: html`<p>Page</p>`,
        headerGround: "inverse",
        ...over,
      })
    }`;
  const p = await bare(header());
  for (const mode of ["light", "dark"]) {
    if (mode === "dark") await dark(p);
    await pause();
    const page = await luminance(p, "body", "backgroundColor");
    for (const selector of [".layout__header", ".layout__header > .navbar"]) {
      const ground = await luminance(p, selector, "backgroundColor");
      check(contrast(ground, page) > 7, `headerGround inverse, ${mode}: ${selector} is not turned over (${ground})`);
      for (const text of [".navbar__brand", ".navbar__link:not(.is-active)", "#of-sub"]) {
        const ratio = contrast(await luminance(p, text, "color"), ground);
        check(ratio >= 4.5, `headerGround inverse, ${mode}: ${text} reads at ${ratio.toFixed(1)}:1`);
      }
    }
    // The skip link comes before the layout: over a dark header it must stand off it.
    const skip = await luminance(p, ".skip-link", "backgroundColor");
    const under = await luminance(p, ".layout__header", "backgroundColor");
    check(contrast(skip, under) > 7, `headerGround inverse, ${mode}: the skip link vanishes into the header (${skip})`);
  }
  // On paper the ground may be dropped: the bar's name is dark ink on a light one.
  await p.emulateMediaType("print");
  const paper = [
    await luminance(p, ".navbar__brand", "color"),
    await luminance(p, ".layout__header", "backgroundColor"),
  ];
  check(paper[0] < 0.1 && paper[1] > 0.8, `headerGround inverse, printed: the brand is ${paper[0]} on ${paper[1]}`);
  await p.close();

  // The bar on its own, and its phone menu: part of the bar, on the bar's ground, a section's links with it.
  const phone = await bare(bar({ ground: "inverse" }), { width: 390, height: 700, touch: true });
  await phone.click(".navbar__toggle");
  await phone.click(".navbar__link--parent");
  await pause(400);
  const menu = await luminance(phone, ".navbar__nav", "backgroundColor");
  const child = await luminance(phone, ".navbar__panel a", "color");
  check(menu < 0.05, `inverse Navbar on a phone: the menu is not on the bar's ground (${menu})`);
  check(
    contrast(child, menu) >= 4.5,
    `inverse Navbar on a phone: a section's link reads at ${contrast(child, menu)}:1`,
  );
  await phone.close();

  // The docs drawer button stands beside the bar in the header, and its focus ring is whole.
  const docs = await bare(
    DocsLayout({
      header: bar({ toggle: false }),
      headerGround: "inverse",
      navId: "of-docs",
      nav: Sidebar({ id: "of-docs", items: [{ label: "One", href: "#" }] }),
      content: html`<p>Page</p>`,
    }),
    { width: 700 },
  );
  await docs.keyboard.press("Tab");
  const ring = await docs.evaluate(() => {
    const el = document.activeElement!;
    const box = el.getBoundingClientRect();
    return {
      toggle: el.classList.contains("layout__drawer-toggle"),
      over: getComputedStyle(el).zIndex,
      room: document.querySelector(".layout__header > .navbar")!.getBoundingClientRect().left - box.right,
    };
  });
  check(
    ring.toggle && (ring.room >= 4 || ring.over === "1"),
    `DocsLayout: the bar covers the ring (${JSON.stringify(ring)})`,
  );
  const glyph = await luminance(docs, ".layout__drawer-toggle", "color");
  const row = await luminance(docs, ".layout__header", "backgroundColor");
  check(
    contrast(glyph, row) >= 4.5,
    `DocsLayout headerGround inverse: the drawer button reads at ${contrast(glyph, row)}:1`,
  );
  await docs.close();

  // FocusLayout's header is transparent; with a ground of its own it is painted.
  const focus = await bare(
    FocusLayout({ header: html`<b>Acme</b>`, headerGround: "inverse", content: html`<p>x</p>` }),
  );
  const painted = await luminance(focus, ".layout__header", "backgroundColor");
  check(painted < 0.05, `FocusLayout headerGround inverse: the header is not painted (${painted})`);
  await focus.close();
}

/** Four icon actions at touch size beside the toggle: the brand keeps a readable width and nothing overflows. */
async function brand(): Promise<void> {
  for (
    const [width, toggle, least] of [[320, true, 48], [360, true, 80], [390, true, 100], [360, false, 110]] as const
  ) {
    const p = await bare(bar({ actions: icons, links: toggle ? links : undefined }), {
      width,
      height: 300,
      touch: true,
    });
    const at = await p.evaluate(() => {
      const boxes = [...document.querySelectorAll(".navbar__actions > .btn")].map((el) => el.getBoundingClientRect());
      return {
        brand: document.querySelector(".navbar__brand")!.getBoundingClientRect().width,
        end: boxes.at(-1)!.right,
        page: document.documentElement.scrollWidth,
        touch: Math.min(...boxes.map((b) => b.width)),
      };
    });
    check(
      at.brand >= least && at.end <= width && at.page <= width && at.touch >= 44,
      `Navbar, four icon actions at ${width}${toggle ? " with the toggle" : ""}: ${JSON.stringify(at)}`,
    );
    await p.close();
  }

  // Only icon buttons stand edge to edge: links, framed buttons and menus keep a gap.
  const wide = await bare(
    bar({
      links: undefined,
      brand: "A",
      actions: html`<a href="#">Docs</a>${Button({ label: "Go", size: "sm" })}${
        Dropdown({ id: "of-more", trigger: "Me", items: [{ label: "Out", href: "#" }] })
      }`,
    }),
    { width: 390, height: 300, touch: true },
  );
  const gaps = await wide.$$eval(".navbar__actions > *", (all) => {
    const boxes = all.map((el) => el.getBoundingClientRect());
    return boxes.slice(1).map((b, i) => Math.round(b.left - boxes[i].right));
  });
  check(gaps.length === 2 && gaps.every((g) => g >= 8), `Navbar on a phone: actions that touch (${gaps})`);
  await wide.close();

  // The knob is a floor: with more actions than fit, the brand keeps it.
  const p = await bare(bar({ actions: html`${icons}${icons}` }), { width: 320, height: 300, touch: true });
  const least = await p.$eval(".navbar", (el) => {
    const width = () => el.querySelector(".navbar__brand")!.getBoundingClientRect().width;
    const before = width();
    (el as HTMLElement).style.setProperty("--navbar-brand-min-width", "3rem");
    return [before, width()];
  });
  check(least[0] < 1 && least[1] === 48, `Navbar --navbar-brand-min-width is no floor (${least})`);
  await p.close();
}

/** The boxed header's contents start and end where the page's do. */
async function boxedHeader(): Promise<void> {
  const p = await bare(StackedLayout({
    header: bar({ actions: html`<span id="of-end">End</span>` }),
    headerWidth: "boxed",
    width: "boxed",
    content: html`<div id="of-title">Title</div>`,
  }));
  for (const dir of ["ltr", "rtl"]) {
    await p.evaluate((dir) => document.documentElement.dir = dir, dir);
    for (const width of [390, 768, 1280, 1600]) {
      await p.setViewport({ width, height: 700 });
      await pause(100);
      const off = await p.evaluate((rtl) => {
        const box = (s: string) => document.querySelector(s)!.getBoundingClientRect();
        const [brand, end, title] = [box(".navbar__brand"), box("#of-end"), box("#of-title")];
        return rtl
          ? [brand.right - title.right, end.left - title.left]
          : [brand.left - title.left, end.right - title.right];
      }, dir === "rtl");
      check(
        off.every((gap) => Math.abs(gap) < 1),
        `headerWidth boxed, ${dir} at ${width}: the bar is ${off.map(Math.round)}px off the content's edges`,
      );
    }
  }
  await p.close();
}

async function centred(): Promise<void> {
  const page = (content: Html, align?: "center") =>
    FocusLayout({ align, header: html`<b>Acme</b>`, footer: html`<p>Help</p>`, content });
  const room = (p: Page) =>
    p.evaluate(() => {
      const box = (s: string) => document.querySelector(s)!.getBoundingClientRect();
      const [header, main, footer] = [box(".layout__header"), box("#main-content"), box(".layout__footer")];
      return { above: main.top - header.bottom, below: footer.top - main.bottom, foot: footer.bottom };
    });
  const short = await bare(page(html`<p>Short</p>`, "center"), { height: 700 });
  const mid = await room(short);
  check(
    mid.above > 80 && Math.abs(mid.above - mid.below) < 1 && Math.abs(mid.foot - 700) < 1,
    `FocusLayout align center: the column is not in the middle (${JSON.stringify(mid)})`,
  );
  await short.close();
  const tall = await bare(page(html`${Array.from({ length: 60 }, () => html`<p>Line</p>`)}`, "center"), {
    height: 700,
  });
  const top = await room(tall);
  check(Math.abs(top.above) < 1, `FocusLayout align center: a tall page does not start at the top (${top.above})`);
  await tall.close();
}

/** On a narrow strip the line after the current step keeps clear of its label, at both ends of the reading order. */
async function wizardLine(): Promise<void> {
  const p = await bare(Wizard({ steps: [{ label: "Payment", status: "active" }, { label: "Review" }] }), {
    width: 390,
  });
  for (const dir of ["ltr", "rtl"]) {
    const gap = await p.evaluate((dir) => {
      document.documentElement.dir = dir;
      const line = getComputedStyle(document.querySelector(".wizard__step--active")!, "::after");
      return parseFloat(dir === "rtl" ? line.marginRight : line.marginLeft);
    }, dir);
    check(gap >= 4, `Wizard, narrow, ${dir}: the line starts ${gap}px from the current step's label`);
  }
  await p.close();
}

async function banners(): Promise<void> {
  const tones = ["info", "success", "warning", "danger"] as const;
  const p = await bare(html`
    <div id="of-band" data-ground="inverse">${tones.map((tone) => Banner({ tone, body: "Notice" }))}</div>
    ${tones.map((tone) => Banner({ id: `of-page-${tone}`, tone, body: "Notice" }))}
  `);
  for (const mode of ["light", "dark"]) {
    if (mode === "dark") await dark(p);
    await pause();
    const page = await luminance(p, "body", "backgroundColor");
    const seen = new Set<string>();
    for (const tone of tones) {
      const banner = `#of-band .banner--${tone}`;
      const ground = await luminance(p, banner, "backgroundColor");
      const ink = await luminance(p, banner, "color");
      check(contrast(ground, page) > 5, `Banner ${tone} in a band, ${mode}: a strip of the page's kind (${ground})`);
      check(contrast(ink, ground) >= 7, `Banner ${tone} in a band, ${mode}: reads at ${contrast(ink, ground)}:1`);
      seen.add(await p.$eval(banner, (el) => getComputedStyle(el).backgroundColor));
    }
    check(seen.size === 4, `Banner in a band, ${mode}: the tones look alike (${[...seen]})`);
  }
  await p.close();
}

async function marks(): Promise<void> {
  const p = await bare(html`
    ${StatusMark({ tone: "danger", size: "sm-md", glyph: "alert", draw: false })}
    ${StatusMark({ tone: "warning", size: "sm-md", draw: false })}
    ${StatusMark({ tone: "danger", size: "sm-md", draw: false })}
  `);
  const seen = await p.$$eval(".status-mark", (all) =>
    all.map((el) => ({
      width: el.querySelector("svg")!.getBoundingClientRect().width,
      glyph: [...el.querySelectorAll("path")].map((path) => path.getAttribute("d")).join(" "),
      colour: getComputedStyle(el.querySelector("path")!).stroke,
    })));
  const [alert, warning, cross] = seen;
  check(seen.every((mark) => mark.width === 32), `StatusMark sm-md is not 32px (${seen.map((m) => m.width)})`);
  check(
    alert.glyph === warning.glyph && alert.glyph !== cross.glyph && alert.colour === cross.colour,
    `StatusMark glyph alert: not the exclamation mark in the danger colour (${JSON.stringify(seen)})`,
  );
  await p.close();
}
