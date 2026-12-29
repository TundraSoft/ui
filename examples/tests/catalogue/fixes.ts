/// <reference lib="dom" />
/**
 * Defects a downstream app measured on a release, each on the smallest page that shows it. The demo cases do not:
 * a drawer without a brand, a long address in a card, a panel opened inside the drawer.
 */
import { type Html, html, render } from "@tundralibs/rapid/ui";
import type { Page } from "puppeteer-core";
import { Banner } from "../../../components/banner/banner.ts";
import { Button } from "../../../components/button/button.ts";
import { Chart, ChartScript } from "../../../components/chart/chart.ts";
import { ChatMessage } from "../../../components/chat/chat.ts";
import { Checkbox } from "../../../components/choice/choice.ts";
import { DataTable, RowActions } from "../../../components/data-table/data-table.ts";
import { Dropdown } from "../../../components/dropdown/dropdown.ts";
import { Empty } from "../../../components/empty/empty.ts";
import { Form } from "../../../components/form/form.ts";
import { FormField } from "../../../components/form-field/form-field.ts";
import { Input } from "../../../components/input/input.ts";
import { Modal } from "../../../components/modal/modal.ts";
import { Segmented } from "../../../components/segmented/segmented.ts";
import { Sheet } from "../../../components/sheet/sheet.ts";
import { Sidebar } from "../../../components/sidebar/sidebar.ts";
import { Stat } from "../../../components/stat/stat.ts";
import { ThemeToggle } from "../../../components/theme-toggle/theme-toggle.ts";
import { AuthLayout } from "../../../layouts/auth/auth.ts";
import { SidebarLayout } from "../../../layouts/sidebar/sidebar.ts";
import { browser, check, fail, pause, root } from "./harness.ts";

type At = { width?: number; height?: number; touch?: boolean; engine?: boolean };

/** A page of its own holding only `body`, with the built bundle. */
async function bare(body: Html, at: At = {}): Promise<Page> {
  const p = await browser.newPage();
  await p.emulateMediaFeatures([
    { name: "prefers-color-scheme", value: "light" },
    { name: "prefers-reduced-motion", value: "no-preference" },
  ]);
  const { width = 1280, height = 800, touch = false } = at;
  await p.setViewport({ width, height, hasTouch: touch, isMobile: touch });
  p.on("pageerror", (e) => fail(`confirmed fixes: pageerror: ${e}`));
  // A page of the demo gives the document its file:// address; its own content goes.
  await p.goto(`file://${root}/components/separator.html`, { waitUntil: "domcontentloaded" });
  await p.setContent(
    `<!doctype html><html lang="en"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <link rel="stylesheet" href="../../dist/ui.css">${at.engine ? render(ChartScript()) : ""}
    <script defer src="../../dist/ui.js"></script></head><body>${render(body)}</body></html>`,
    { waitUntil: "load" },
  );
  await p.waitForFunction(() => document.documentElement.classList.contains("js"));
  await pause(100);
  return p;
}

const links = [{ label: "One", href: "#one" }, { label: "Two", href: "#two" }];
const drawer = (sidebar: Html) =>
  SidebarLayout({ header: html`<b>Acme</b>`, sidebarId: "fix-side", sidebar, content: html`<p>Page</p>` });
const openDrawer = async (p: Page) => {
  await p.click(".navbar__toggle--sidebar");
  await p.waitForFunction(() => {
    const side = document.querySelector("#fix-side")!;
    return side.getBoundingClientRect().left === 0 && !side.getAnimations().length;
  });
};

export async function confirmedFixes(group: string): Promise<void> {
  if (group === "navigation") {
    // Without a brand the drawer's close button is in flow: its 44px touch area lay over the whole drawer.
    const p = await bare(drawer(Sidebar({ id: "fix-side", items: links })), { width: 390, height: 844, touch: true });
    await openDrawer(p);
    const link = await p.$eval("#fix-side .menu__link", (el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
    await p.touchscreen.tap(link.x, link.y);
    await pause();
    const hash = await p.evaluate(() => location.hash);
    check(hash === "#one", `fixes: a tap on a link in a drawer without a brand (went to "${hash}")`);
    await p.close();

    // A panel opened in the drawer is clipped by it, so it must fit in it.
    const head = Dropdown({
      id: "fix-switch",
      trigger: "Switch",
      items: [{ label: "A very long organisation name that goes on and on", href: "#" }],
    });
    for (const dir of ["ltr", "rtl"]) {
      const d = await bare(drawer(Sidebar({ id: "fix-side", brand: html`<b>Acme</b>`, head, items: links })), {
        width: 390,
        height: 844,
      });
      if (dir === "rtl") {
        await d.evaluate(() => document.documentElement.dir = "rtl");
        await d.click(".navbar__toggle--sidebar");
        await pause(600);
      } else await openDrawer(d);
      await d.click(".sidebar__head button");
      await pause(400);
      const fit = await d.evaluate(() => {
        const panel = document.querySelector(".sidebar__head .dropdown__panel")!.getBoundingClientRect();
        const side = document.querySelector("#fix-side")!.getBoundingClientRect();
        return { panel: [panel.left, panel.right], side: [side.left, side.right] };
      });
      check(
        fit.panel[0] >= fit.side[0] && fit.panel[1] <= fit.side[1] && fit.panel[1] - fit.panel[0] > 100,
        `fixes: a dropdown in the drawer, ${dir}, runs out of it (${JSON.stringify(fit)})`,
      );
      await d.close();
    }
  }

  if (group === "actions") {
    // The strip was measured while its icons were shifted for their entrance: a fade for room that was not there.
    const strip = (id: string) =>
      RowActions({
        id,
        display: "icons",
        collapse: true,
        items: [{ label: "Edit", icon: "edit" }, { label: "Copy", icon: "copy" }, {
          label: "Delete",
          icon: "trash",
          danger: true,
        }],
      });
    const p = await bare(DataTable({
      id: "fix-strip",
      columns: [{ key: "a", label: "Name" }, { key: "b", label: "Note" }],
      rows: [{ a: "Acme", b: "Renews" }],
      rowKey: (r) => r.a,
      rowActions: () => strip("fix-row"),
    }));
    await p.click("[data-action-strip-more]");
    await pause(700);
    const s = await p.$eval(".action-strip__items", (el) => ({
      open: !!el.closest(".is-open"),
      room: el.scrollWidth - el.clientWidth,
      fades: [...el.attributes].map((a) => a.name).filter((n) => n.startsWith("data-more")),
    }));
    check(s.open && s.room <= 0 && !s.fades.length, `fixes: an unfolded strip that fits fades (${JSON.stringify(s)})`);
    await p.close();

    // A long name in a narrow place squeezed the icon to nothing.
    const t = await bare(html`
      <div class="stack">${ThemeToggle({
        id: "fix-theme",
        text: true,
        labels: { toLight: "Switch between light and dark", toDark: "Switch between light and dark" },
        attrs: { class: "fix-narrow" },
      })}</div>
    `);
    await t.addStyleTag({ content: ".fix-narrow { width: 12rem; }" });
    const icon = await t.$eval("#fix-theme svg", (el) => el.getBoundingClientRect().width);
    check(icon === 18, `fixes: the theme toggle's icon beside a long label is ${icon}px wide, not 18`);
    await t.close();
  }

  if (group === "forms") {
    const control = Segmented({
      id: "fix-kind",
      name: "kind",
      options: [{ value: "a", label: "A" }, { value: "b", label: "B" }],
      value: "a",
    });
    const p = await bare(html`
      ${FormField({ id: "fix-row", label: "Kind", layout: "horizontal", control: () => control })}
      ${Input({ id: "fix-mono", name: "mono", ariaLabel: "Key", attrs: { class: "text-mono" } })}
    `);
    const row = await p.$eval(".form-field--horizontal", (el) => [
      el.getBoundingClientRect().height,
      el.querySelector(".segmented")!.getBoundingClientRect().height,
    ]);
    check(row[0] === row[1], `fixes: a horizontal field is ${row[0]}px tall for a ${row[1]}px control`);
    const face = await p.$eval("#fix-mono", (el) => getComputedStyle(el).fontFamily);
    check(/mono/i.test(face), `fixes: .text-mono on an Input keeps the text face (${face})`);
    await p.close();

    const f = await bare(
      html`<div class="fix-narrow">${
        Form({
          action: "#",
          validate: true,
          content: html`
            ${Checkbox({ name: "ok", label: "I agree to the long terms of the service", required: true })}
            <button type="submit">Go</button>
          `,
        })
      }</div>`,
      { width: 390 },
    );
    await f.click("button[type=submit]");
    await pause();
    const under = await f.evaluate(() => {
      const label = document.querySelector(".choice__label")!.getBoundingClientRect();
      const error = document.querySelector(".form-field__error")!.getBoundingClientRect();
      return { left: error.left - label.left, below: error.top - label.bottom, width: error.width };
    });
    check(
      Math.abs(under.left) < 1 && under.below >= 0 && under.width > 150,
      `fixes: a checkbox's message is not under its label (${JSON.stringify(under)})`,
    );
    await f.close();

    // Save draft (formnovalidate) sends the edits too: nothing is left to warn about.
    const g = await bare(Form({
      action: "#",
      validate: true,
      guard: true,
      content:
        html`<input id="fix-a" name="a" required><button id="fix-draft" type="submit" formnovalidate>Draft</button>`,
    }));
    await g.evaluate(() => document.addEventListener("submit", (e) => e.preventDefault()));
    await g.type("#fix-a", "typed");
    const dirty = () => g.$eval("form", (el) => el.hasAttribute("data-dirty"));
    const before = await dirty();
    await g.click("#fix-draft");
    check(before && !(await dirty()), "fixes: a formnovalidate submit leaves a guarded form marked unsaved");
    await g.close();
  }

  if (group === "data") {
    const p = await bare(
      DataTable({
        id: "fix-cards",
        responsive: "cards",
        columns: [{ key: "a", label: "Name" }, { key: "u", label: "Address", fill: true }],
        rows: [{ a: "Docs", u: `https://docs.acme.test/${"averylongpath".repeat(8)}` }],
        rowKey: (r) => r.a,
      }),
      { width: 390 },
    );
    const card = await p.evaluate(() => {
      const range = document.createRange();
      range.selectNodeContents(document.querySelector("tbody .data-table__cell--fill")!);
      return [range.getBoundingClientRect().right, document.querySelector("tbody tr")!.getBoundingClientRect().right];
    });
    check(card[0] <= card[1], `fixes: a long address runs to ${card[0]}px, out of its card at ${card[1]}px`);
    await p.close();

    // The line lies over the tile's stretched link, for its tips: it is the same link.
    const stat = (href?: string) =>
      Stat({ label: "Clicks", value: "10", sparkline: [1, 2, 3, 4], sparklineLabel: "Clicks, rising", href });
    const s = await bare(html`
      <div id="fix-link">${stat("#clicks")}</div>
      <div id="fix-plain">${stat()}</div>
    `);
    const at = await s.$eval("#fix-link .stat__spark", (el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 3, y: r.top + r.height / 2 };
    });
    await s.mouse.click(at.x, at.y);
    const went = await s.evaluate(() => ({
      hash: location.hash,
      stops: [...document.querySelectorAll<HTMLElement>("#fix-link a")].filter((a) => a.tabIndex >= 0).length,
      plain: document.querySelectorAll("#fix-plain a").length,
      named: document.querySelector("#fix-link .stat > .sr-only")?.textContent,
    }));
    check(
      went.hash === "#clicks" && went.stops === 1 && went.plain === 0 && went.named === "Clicks, rising",
      `fixes: a press on a linked stat's line (${JSON.stringify(went)})`,
    );
    await s.close();

    // On the page's surface an outline button in your own message was white on white.
    const m = await bare(ChatMessage({
      direction: "out",
      author: "You",
      content: html`Hi ${Button({ label: "Open", variant: "outline" })} ${Button({ label: "Go" })}`,
    }));
    const inks = await m.$$eval(".chat__bubble .btn", (els) =>
      els.map((el) => {
        const s = getComputedStyle(el);
        const b = getComputedStyle(el.closest(".chat__bubble")!);
        return { text: s.color, ground: s.backgroundColor, bubble: [b.color, b.backgroundColor] };
      }));
    const pairs = inks.map((i) => i.bubble.includes(i.text) && i.bubble.includes(i.ground) && i.text !== i.ground);
    check(pairs.length === 2 && pairs.every(Boolean), `fixes: buttons in your own message (${JSON.stringify(inks)})`);
    await m.close();

    const e = await bare(
      Empty({
        variant: "inline",
        icon: "lock",
        title: "No connected apps",
        text: "Apps you connect to your account show up here with what they are allowed to read and change on it.",
      }),
      { width: 340 },
    );
    const box = await e.$eval(".empty__icon", (el) => [el.clientWidth, el.clientHeight]);
    check(box[0] === box[1], `fixes: an inline empty state's icon is squeezed (${box})`);
    await e.close();
  }

  if (group === "charts") {
    // Fourteen long dates at 1240px: just over half fit, which the engine rounded up to all of them.
    const categories = Array.from({ length: 14 }, (_, i) => `${i + 10} December 2026`);
    const data = categories.map((_, i) => i + 3);
    for (const type of [undefined, "column"] as const) {
      const p = await bare(
        Chart({
          id: "fix-chart",
          type: "line",
          categories,
          series: [{ name: "A", data, ...(type && { type }) }, { name: "B", data, ...(type && { type: "line" }) }],
        }),
        { width: 1240, engine: true },
      );
      await p.waitForSelector("#fix-chart .apexcharts-xaxis-label", { timeout: 15000 });
      await pause(1000);
      const axis = await p.$$eval("#fix-chart .apexcharts-xaxis-label", (els) => {
        const boxes = els.filter((el) => el.textContent).map((el) => el.getBoundingClientRect());
        return { shown: boxes.length, overlaps: boxes.slice(1).filter((b, i) => b.left < boxes[i].right).length };
      });
      check(
        axis.shown > 3 && axis.overlaps === 0,
        `fixes: long category labels of a ${type ? "column and line" : "line"} chart (${JSON.stringify(axis)})`,
      );
      await p.close();
    }
  }

  if (group === "feedback") {
    const p = await bare(Banner({ body: "Scheduled work tonight", action: { label: "Read more", href: "#" } }));
    const middles = await p.evaluate(() =>
      [".banner__body", ".banner__action"].map((sel) => {
        const range = document.createRange();
        range.selectNodeContents(document.querySelector(sel)!);
        const r = range.getBoundingClientRect();
        return (r.top + r.bottom) / 2;
      })
    );
    check(Math.abs(middles[0] - middles[1]) < 1, `fixes: a banner's link is not level with its text (${middles})`);
    await p.close();

    // The sign-in stage starts above the card, over the brand.
    const a = await bare(
      AuthLayout({
        brand: html`<a id="fix-brand" href="#home">Acme</a>`,
        content: html`${Array.from({ length: 14 }, () => html`<p>Card line</p>`)}`,
        sequence: { effect: "doors" },
      }),
      { width: 390, height: 844 },
    );
    await pause(600);
    await a.click("#fix-brand");
    const home = await a.evaluate(() => location.hash);
    check(home === "#home", `fixes: the brand on a sign-in page with a sequence cannot be pressed ("${home}")`);
    await a.close();

    // A link that opens a dialog: a plain click opens it and stays; a modified one is the browser's.
    const l = await bare(html`
      <a id="fix-sheet-link" href="#sheet-page" data-sheet-open="#fix-sheet">Sheet</a>
      <a id="fix-modal-link" href="#modal-page" data-modal-open="#fix-modal">Modal</a>
      ${Sheet({ id: "fix-sheet", title: "Filters", body: html`<p>Body</p>` })}
      ${Modal({ id: "fix-modal", title: "Details", body: html`<p>Body</p>` })}
    `);
    for (const kind of ["sheet", "modal"]) {
      const press = (init: MouseEventInit) =>
        l.evaluate(
          (k, i) => {
            const event = new MouseEvent("click", { bubbles: true, cancelable: true, ...i });
            document.querySelector(`#fix-${k}-link`)!.dispatchEvent(event);
            return { kept: event.defaultPrevented, open: document.querySelector<HTMLDialogElement>(`#fix-${k}`)!.open };
          },
          kind,
          init,
        );
      const modified = await press({ ctrlKey: true });
      const plain = await press({});
      check(
        !modified.kept && !modified.open && plain.kept && plain.open,
        `fixes: a link that opens a ${kind} (${JSON.stringify({ modified, plain })})`,
      );
      await l.keyboard.press("Escape");
      await pause(400);
    }
    await l.close();
  }
}
