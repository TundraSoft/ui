/// <reference lib="dom" />
/**
 * Behaviour that crosses components: the shared script helpers, and what the reviews of the whole kit found.
 */
import { realPath } from "@tundralibs/compat/file";
import { getEnv } from "@tundralibs/compat/runtime";
import type { Page } from "puppeteer-core";
import { browser, check, entries, fail, fileOf, pause, r3At, r3Page, root } from "./harness.ts";

/**
 * The bugs the 2026-12 review of the library found, each reproduced in
 * Chrome before it was fixed: a code already in an OTP submitting itself,
 * `Input({ type: "date" })` dropping `required`, forms inside forms
 * (DataTable row actions, Dropzone Remove), a tab deep link overriding a
 * later choice, a filter value matching inside another word, disabled
 * buttons answering hover, the Menubar's no-script fallback, the RTL
 * drawer, and taps in a browser whose click carries no pointerType
 * (simulated: a touch pointerdown, then a bare MouseEvent click).
 */
export async function reviewFixes(group: string): Promise<void> {
  type Options = { width?: number; js?: boolean; hash?: string; before?: () => void; path?: string };
  const open = async (name: string, o: Options = {}) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width: o.width ?? 1280, height: 900 });
    if (o.js === false) await p.setJavaScriptEnabled(false);
    else p.on("pageerror", (e) => fail(`${fileOf(name)} (review): pageerror: ${e}`));
    if (o.before) await p.evaluateOnNewDocument(o.before);
    await p.goto(`file://${root}/${o.path ?? fileOf(name)}${o.hash ?? ""}`, {
      waitUntil: "networkidle0",
      timeout: 30000,
    });
    return p;
  };
  // A click as Safari sends it: the pointer events say "touch" (or
  // "mouse"), the click itself is a MouseEvent with no pointerType.
  const bareClick = (p: Page, selector: string, pointerType: string) =>
    p.$eval(selector, (el, pointerType) => {
      const at = { bubbles: true, cancelable: true, pointerType, isPrimary: true };
      el.dispatchEvent(new PointerEvent("pointerdown", at));
      el.dispatchEvent(new PointerEvent("pointerup", at));
      el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 }));
    }, pointerType);

  if (group === "forms") {
    // OTP: the wrong code the server re-rendered is not submitted again —
    // not on load, not after a swap elsewhere — and a changed digit is.
    const otp = await open("otp", {
      before: () => {
        const w = window as unknown as { submits: number; completes: string[] };
        w.submits = 0;
        w.completes = [];
        document.addEventListener("submit", (e) => {
          w.submits++;
          e.preventDefault();
        }, true);
        document.addEventListener("otp:complete", (e) => w.completes.push((e as CustomEvent).detail.value));
      },
    });
    const otpState = () =>
      otp.evaluate(() => {
        const w = window as unknown as { submits: number; completes: string[] };
        const rootEl = document.querySelector("#cat-otp-refill-value")!.closest("[data-otp]")!;
        return {
          submits: w.submits,
          completes: w.completes,
          cells: [...rootEl.querySelectorAll<HTMLInputElement>(".otp__cell")].map((c) => c.value).join(""),
          carrier: rootEl.querySelector<HTMLInputElement>(".otp__value")!.value,
        };
      });
    await pause();
    let state = await otpState();
    check(
      state.submits === 0 && state.completes.length === 0 && state.cells === "4821",
      `forms: a code already in an OTP is submitted on load (${JSON.stringify(state)})`,
    );
    await otp.evaluate(() =>
      document.body.dispatchEvent(new CustomEvent("rapid:swapped", { bubbles: true, detail: {} }))
    );
    await pause();
    state = await otpState();
    check(state.submits === 0, `forms: a swap elsewhere re-submits the OTP's code (${JSON.stringify(state)})`);
    const cells = await otp.$$("#cat-otp-form .otp__cell");
    await cells[3].focus();
    await otp.keyboard.type("7");
    await pause();
    state = await otpState();
    check(
      state.submits === 1 && state.completes.join() === "4827" && state.carrier === "4827",
      `forms: a changed digit of a full OTP code does not submit once (${JSON.stringify(state)})`,
    );
    await otp.close();

    // A required date picker. In a validated form: Save with no date shows
    // the message on the picker and keeps the page; a pick clears it.
    const dp = await open("datepicker");
    const picker = (id: string) =>
      dp.$eval(`#${id}`, (el) => {
        const first = el.querySelector<HTMLInputElement>("[data-datepicker-part]")!;
        const field = el.closest(".form-field")!;
        const input = el.querySelector<HTMLInputElement>("[data-datepicker-start]")!;
        return {
          invalid: first.getAttribute("aria-invalid"),
          border: getComputedStyle(el.querySelector(".datepicker__field")!).borderTopColor,
          error: field.querySelector(".form-field__error")?.textContent ?? null,
          describedBy: first.getAttribute("aria-describedby"),
          focused: document.activeElement === first,
          refused: first.validationMessage,
          type: input.type,
          value: input.value,
        };
      });
    const resting = await picker("cat-dp-req");
    check(
      resting.type === "hidden" && resting.refused === "Pick a start date." && resting.invalid === null,
      `forms: a required picker's first part must hold the message, unsaid (${JSON.stringify(resting)})`,
    );
    const urlBefore = dp.url();
    await dp.click("#cat-dp-form button[type=submit]");
    await pause();
    const refused = await picker("cat-dp-req");
    check(
      dp.url() === urlBefore && refused.invalid === "true" && refused.error === "Pick a start date." &&
        refused.focused && refused.border !== resting.border && (refused.describedBy ?? "").includes("-error"),
      `forms: a required date picker lets an empty form through (${JSON.stringify(refused)})`,
    );
    await dp.click("#cat-dp-req [data-datepicker-trigger]");
    await pause(400);
    await dp.$eval("#cat-dp-req button[data-day]:not([disabled])", (el) => (el as HTMLElement).click());
    await pause(400);
    const picked = await picker("cat-dp-req");
    check(
      picked.invalid === null && picked.error === null && /^\d{4}-\d{2}-\d{2}$/.test(picked.value),
      `forms: picking a date leaves the required error up (${JSON.stringify(picked)})`,
    );

    // In a plain form the browser refuses the submit and says the same words
    // on the first part; a start without an end is not enough.
    await dp.click("#cat-dp-plain button[type=submit]");
    await pause();
    const plain = await picker("cat-dp-req-range");
    check(
      dp.url() === urlBefore && plain.focused && plain.refused === "Pick the dates of the stay.",
      `forms: a required range in a plain form is not reported on the picker (${JSON.stringify(plain)})`,
    );
    await dp.click("#cat-dp-req-range [data-datepicker-trigger]");
    await pause(400);
    const dayButtons = "#cat-dp-req-range button[data-day]:not([disabled])";
    await dp.$$eval(dayButtons, (els) => (els[9] as HTMLElement).click());
    await pause();
    const half = await dp.$eval(
      "#cat-dp-req-range [data-datepicker-part]",
      (el) => (el as HTMLInputElement).validationMessage,
    );
    check(half === "Enter the end date.", `forms: a required range with no end counts as answered ("${half}")`);
    await dp.$$eval(dayButtons, (els) => (els[12] as HTMLElement).click());
    await pause(400);
    const whole = await picker("cat-dp-req-range");
    check(
      whole.refused === "" && whole.error === null,
      `forms: a complete required range still shows its error (${JSON.stringify(whole)})`,
    );
    await dp.close();

    // Dropzone with stored files in an upload form: no form inside the
    // form, Remove and Upload both belong to it, Remove posts to its own
    // route without validating or uploading.
    const dz = await open("dropzone");
    const owners = await dz.evaluate(() => {
      const form = document.querySelector<HTMLFormElement>("#cat-dz-form-3")!;
      const removes = [...form.querySelectorAll<HTMLButtonElement>(".dropzone__remove")];
      const upload = form.querySelector<HTMLButtonElement>(".form-actions button[type=submit]")!;
      return {
        inner: form.querySelectorAll("form").length,
        removes: removes.length,
        owned: removes.every((b) => b.form === form),
        upload: upload.form === form,
        actions: removes.map((b) => new URL(b.formAction).search),
        post: removes.every((b) =>
          b.formMethod === "post" && b.formNoValidate && b.formEnctype === "application/x-www-form-urlencoded" &&
          b.dataset.method === "post" && b.dataset.target === "#cat-dz-3"
        ),
      };
    });
    check(
      owners.inner === 0 && owners.removes === 2 && owners.owned && owners.upload && owners.post &&
        owners.actions.join() === "?remove=contract.pdf,?remove=logo.png",
      `forms: Dropzone Remove inside an upload form (${JSON.stringify(owners)})`,
    );
    await dz.close();

    // A tap on a Select where the click has no pointerType (Safari): the
    // list opens and the search box is left alone, so no keyboard covers it.
    const sel = await open("select");
    const tapped = async (pointerType: string) => {
      await bareClick(sel, "#cat-sel-size-sm", pointerType);
      await pause(400);
      const result = await sel.evaluate(() => ({
        open: document.querySelector("#cat-sel-size-sm")!.getAttribute("aria-expanded"),
        inSearch: document.activeElement?.matches("[data-combobox-search]") ?? false,
      }));
      // Close it again with a click elsewhere (focus never moved in, so
      // Escape would go to the page).
      await sel.evaluate(() => document.body.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 })));
      await pause(400);
      return result;
    };
    const byFinger = await tapped("touch");
    const byMouse = await tapped("mouse");
    check(
      byFinger.open === "true" && !byFinger.inSearch && byMouse.open === "true" && byMouse.inSearch,
      `forms: a tap whose click has no pointerType focuses the Select's search box (${
        JSON.stringify({ byFinger, byMouse })
      })`,
    );
    await sel.close();
  }

  if (group === "data") {
    // DataTable: a row action that posts keeps its own form, the bulk form
    // holds only the bar, and the row checkboxes still post with it.
    const dt = await open("data-table");
    const forms = await dt.evaluate(() => {
      const table = document.querySelector("#cat-dt-adv")!;
      const bulk = table.querySelector<HTMLFormElement>("form.data-table__form")!;
      const rowButtons = [...table.querySelectorAll<HTMLButtonElement>("tbody button[type=submit]")];
      const boxes = [...table.querySelectorAll<HTMLInputElement>("[data-select-row]")];
      boxes[0].checked = true;
      const keys = [...new FormData(bulk).keys()];
      const bar = table.querySelector<HTMLElement>("[data-bulk-bar]")!;
      return {
        rowButtons: rowButtons.length,
        rowForms: table.querySelectorAll("tbody form.data-table__row-action-form").length,
        own: rowButtons.every((b) => b.form?.classList.contains("data-table__row-action-form")),
        stray: [...bulk.elements].filter((el) => el.closest("tbody") && !el.matches("[data-select-row]")).length,
        boxes: boxes.length > 0 && boxes.every((b) => b.form === bulk),
        posted: keys.includes(boxes[0].name),
        barInForm: bar.closest("form") === bulk,
        formBox: getComputedStyle(bulk).display,
      };
    });
    check(
      forms.rowButtons > 0 && forms.rowForms === forms.rowButtons && forms.own && forms.stray === 0 && forms.boxes &&
        forms.posted && forms.barInForm && forms.formBox === "contents",
      `data: DataTable row actions and the bulk form (${JSON.stringify(forms)})`,
    );

    // filter.js: a filter value matches whole words, in one element.
    const kept = await dt.evaluate(() => {
      const scope = document.createElement("div");
      scope.setAttribute("data-filter-scope", "");
      const select = document.createElement("select");
      select.setAttribute("data-table-filter", "");
      for (const value of ["", "Active"]) select.add(new Option(value || "All", value));
      const search = document.createElement("input");
      search.setAttribute("data-table-search", "");
      const table = document.createElement("table");
      const body = table.createTBody();
      for (const [name, status] of [["Acme Co", "Active"], ["Beta", "Inactive"], ["Coactive Ltd", "Paused"]]) {
        const tr = body.insertRow();
        tr.insertCell().textContent = name;
        tr.insertCell().textContent = status;
      }
      scope.append(select, search, table);
      document.body.append(scope);
      const visible = () => [...body.rows].filter((r) => !r.hidden).map((r) => r.cells[0].textContent);
      select.value = "Active";
      select.dispatchEvent(new Event("change", { bubbles: true }));
      const filtered = visible();
      select.value = "";
      select.dispatchEvent(new Event("change", { bubbles: true }));
      search.value = "active";
      search.dispatchEvent(new Event("input", { bubbles: true }));
      const searched = visible();
      scope.remove();
      return { filtered, searched };
    });
    check(
      kept.filtered.join() === "Acme Co" && kept.searched.length === 3,
      `data: a filter value matches inside other words, or the search stopped matching anywhere (${
        JSON.stringify(kept)
      })`,
    );
    await dt.close();
  }

  if (group === "cards") {
    // Tabs: a #tab deep link picks the tab once. A later swap elsewhere
    // must not undo the tab the person chose since; a swap that brings the
    // tabs themselves follows the hash again.
    const probe = await open("tabs");
    const ids = await probe.$$eval(".tabs", (all) => {
      const tabs = all.find((t) => t.querySelectorAll(":scope > .tabs__list > button.tabs__tab[id]").length > 1)!;
      return [...tabs.querySelectorAll(":scope > .tabs__list > button.tabs__tab")].map((t) => t.id);
    });
    await probe.close();
    const tabs = await open("tabs", { hash: `#${ids[1]}` });
    await pause(400);
    // Within the one Tabs the ids came from: other cases on the page reuse
    // "tab-a" / "tab-b", and the deep link (so this check) is about the first.
    const selected = () =>
      tabs.evaluate((id) => {
        const tabsRoot = document.querySelector(`.tabs__tab#${id}`)!.closest(".tabs")!;
        return tabsRoot.querySelector(':scope > .tabs__list > .tabs__tab[aria-selected="true"]')?.id ?? null;
      }, ids[1]);
    const linked = await selected();
    await tabs.evaluate((id) => (document.querySelector(`.tabs__tab#${id}`) as HTMLElement).click(), ids[0]);
    // "Elsewhere" is a node that does not hold the tabs (rAPId dispatches on
    // the swap target; <body> would mean the tabs themselves had arrived).
    await tabs.$eval("h1", (el) => el.dispatchEvent(new CustomEvent("rapid:swapped", { bubbles: true, detail: {} })));
    await pause();
    const afterSwap = await selected();
    await tabs.evaluate(
      (id) =>
        document.querySelector(`.tabs__tab#${id}`)!.closest(".tabs")!.dispatchEvent(
          new CustomEvent("rapid:swapped", { bubbles: true, detail: {} }),
        ),
      ids[0],
    );
    await pause();
    const afterOwnSwap = await selected();
    check(
      linked === ids[1] && afterSwap === ids[0] && afterOwnSwap === ids[1],
      `cards: a tab deep link after swaps (${JSON.stringify({ linked, afterSwap, afterOwnSwap, ids })})`,
    );
    await tabs.close();
  }

  if (group === "navigation") {
    // Menubar with scripting off: the menus sit in flow under their buttons.
    const bar = await open("menubar", { js: false });
    const panels = await bar.$$eval(".menubar__panel", (els) =>
      els.map((el) => {
        const style = getComputedStyle(el);
        return { display: style.display, position: style.position, height: el.getBoundingClientRect().height };
      }));
    check(
      panels.length > 0 && panels.every((p) => p.display === "block" && p.position === "static" && p.height > 0),
      `navigation: the Menubar's menus are unreachable with scripting off (${JSON.stringify(panels.slice(0, 2))})`,
    );
    await bar.close();
    // ...and scripted, they are closed until asked for.
    const live = await open("menubar");
    const closed = await live.$$eval(
      ".menubar__panel",
      (els) => els.every((el) => getComputedStyle(el).display === "none"),
    );
    check(closed, "navigation: the Menubar's menus are open on a scripted page");
    await live.close();

    // The drawer in a right-to-left page waits off the right edge, not
    // across the content.
    const rtl = await open("sidebar", { width: 375, path: "frames/sidebar.html" });
    const drawer = await rtl.evaluate(() => {
      document.documentElement.setAttribute("dir", "rtl");
      const el = document.querySelector<HTMLElement>(".sidebar")!;
      const r = el.getBoundingClientRect();
      return { left: Math.round(r.left), width: Math.round(r.width), viewport: innerWidth };
    });
    check(
      drawer.width > 0 && drawer.left >= drawer.viewport,
      `navigation: the closed drawer covers a right-to-left page (${JSON.stringify(drawer)})`,
    );
    await rtl.close();
  }

  if (group === "actions") {
    // A disabled button does not answer the pointer, whatever its variant.
    const btn = await open("button");
    await btn.evaluate(() => {
      const row = document.createElement("p");
      row.id = "review-disabled";
      for (const variant of ["", "outline", "subtle", "ghost", "accent", "danger", "secondary"]) {
        const b = document.createElement("button");
        b.className = variant ? `btn btn--${variant}` : "btn";
        b.disabled = true;
        b.textContent = variant || "default";
        row.append(b);
      }
      document.querySelector("main")!.prepend(row);
    });
    const paint = (p: Page, i: number) =>
      p.$eval(`#review-disabled button:nth-child(${i})`, (el) => {
        const s = getComputedStyle(el);
        return [s.color, s.backgroundColor, s.borderTopColor, s.filter].join(" | ");
      });
    const moved: string[] = [];
    for (let i = 1; i <= 7; i++) {
      await btn.mouse.move(0, 0);
      await pause(200);
      const before = await paint(btn, i);
      await btn.hover(`#review-disabled button:nth-child(${i})`);
      await pause(200);
      const after = await paint(btn, i);
      if (before !== after) moved.push(`${i}: ${before} → ${after}`);
    }
    check(moved.length === 0, `actions: disabled buttons change on hover (${moved.join("; ")})`);
    await btn.close();

    // Tooltip: a tap whose click has no pointerType shows the bubble; a
    // click from the keyboard does not toggle it.
    const tip = await open("tooltip");
    const first = await tip.$eval("[data-tooltip]", (el) => {
      el.id ||= "review-tip";
      return el.id;
    });
    const openNow = () => tip.$eval(`#${first} > .tooltip__content`, (el) => el.classList.contains("is-open"));
    await bareClick(tip, `#${first}`, "touch");
    await pause(300);
    const afterTap = await openNow();
    await tip.$eval(`#${first}`, (el) => el.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 0 })));
    await pause(300);
    const afterKey = await openNow();
    check(
      afterTap && afterKey,
      `actions: tooltip on a tap without pointerType (${JSON.stringify({ afterTap, afterKey })})`,
    );
    await tip.close();

    // A real tap. Chrome focuses a button on press, so focusin showed the
    // bubble before the click, and the click's toggle hid it again: a first
    // tap showed nothing (WebKit on Linux the same; the engine suite found it).
    const finger = await open("tooltip");
    await finger.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true });
    await finger.reload({ waitUntil: "networkidle0" });
    const trigger = '[aria-describedby="cat-tip"]';
    const shown = () => finger.$eval("#cat-tip", (el) => el.classList.contains("is-open"));
    await finger.$eval(trigger, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await finger.tap(trigger);
    await pause(400);
    const firstTap = await shown();
    await finger.tap(trigger);
    await pause(500);
    const secondTap = await shown();
    check(
      firstTap && !secondTap,
      `actions: a first tap shows a tooltip, a second hides it (${JSON.stringify({ firstTap, secondTap })})`,
    );
    await finger.close();
  }

  if (group === "marketing") {
    // Lightbox: a caption passed as Html shows its markup; a text caption stays text.
    const lb = await open("lightbox");
    await lb.$eval("#cat-lb-thumb-0", (el) => (el as HTMLElement).click());
    await pause(500);
    const first = await lb.$eval("#cat-lb [data-lightbox-caption]", (el) => ({
      strong: el.querySelector("strong")?.textContent ?? null,
      text: el.textContent,
    }));
    await lb.keyboard.press("ArrowRight");
    await pause(400);
    const second = await lb.$eval("#cat-lb [data-lightbox-caption]", (el) => ({
      children: el.children.length,
      text: el.textContent,
    }));
    check(
      first.strong === "Figure 1." && !first.text?.includes("[object") && second.children === 0 &&
        second.text === "Caption for photograph 2",
      `marketing: Lightbox captions (${JSON.stringify({ first, second })})`,
    );
    await lb.close();
  }
}

/**
 * Section 5 of the review (2026-12-03): the shared script cores and the
 * script-review points fixed with them. Each check failed before its fix.
 */
export async function sectionFiveFixes(group: string): Promise<void> {
  const { html, render } = await import("@tundralibs/rapid/ui");
  const groupOf = (name: string) => entries.find((e) => e.name === name)?.group;
  const open = async (name: string) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width: 1280, height: 900 });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (section 5): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };
  const frames = (p: Page, n = 2) =>
    p.evaluate((n) =>
      new Promise<void>((done) => {
        const step = (left: number) => left ? requestAnimationFrame(() => step(left - 1)) : done();
        step(n);
      }), n);

  if (group === groupOf("dropdown")) {
    // A dropdown closed by its own trigger (toggle.js, not dropdown.js's
    // close) reopened with the old search still filtering it.
    const p = await open("dropdown");
    const trigger = '[data-toggle="#cat-dd-long-panel"]';
    await p.$eval(trigger, (el) => (el as HTMLElement).scrollIntoView({ block: "center", behavior: "instant" }));
    await p.click(trigger);
    await pause(200);
    await p.type("#cat-dd-long-panel [data-dropdown-search]", "osl");
    await pause(80);
    const filtered = await p.$$eval("#cat-dd-long-panel .dropdown__body li:not([hidden])", (l) => l.length);
    await p.click(trigger);
    await pause(400);
    await p.click(trigger);
    await pause(300);
    const again = await p.$eval("#cat-dd-long-panel", (panel) => ({
      search: (panel.querySelector("[data-dropdown-search]") as HTMLInputElement).value,
      hidden: panel.querySelectorAll(".dropdown__body li[hidden]").length,
      open: panel.classList.contains("is-open"),
    }));
    check(
      filtered > 0 && filtered < 10 && again.open && again.search === "" && again.hidden === 0,
      `section 5: a dropdown reopened after its trigger closed it keeps the old search (${
        JSON.stringify({ filtered, again })
      })`,
    );
    // An empty or malformed selector in markup finds nothing; it does not throw.
    await p.evaluate(() => {
      for (const [attr, value] of [["data-modal-open", ""], ["data-toggle", "[bad"], ["data-sheet-open", ""]]) {
        const b = document.createElement("button");
        b.setAttribute(attr, value);
        document.body.append(b);
        b.click();
        b.remove();
      }
    });
    await p.close();
  }

  if (group === groupOf("color-picker")) {
    // A drag fires `input` per move and one `change` at the release.
    const p = await open("color-picker");
    await p.evaluate(() => {
      const w = window as unknown as { seen: string[] };
      w.seen = [];
      const native = document.querySelector("#cat-cp-inline")!.closest("[data-color-picker]")!
        .querySelector(".color-picker__native")!;
      for (const type of ["input", "change"]) native.addEventListener(type, () => w.seen.push(type));
    });
    const area = await p.$eval("#cat-cp-inline", (el) => {
      const a = el.closest("[data-color-picker]")!.querySelector("[data-color-picker-area]")!;
      a.scrollIntoView({ block: "center", behavior: "instant" });
      const r = a.getBoundingClientRect();
      return { x: r.left, y: r.top, w: r.width, h: r.height };
    });
    await p.mouse.move(area.x + area.w * 0.2, area.y + area.h * 0.2);
    await p.mouse.down();
    for (let i = 1; i <= 5; i++) await p.mouse.move(area.x + area.w * (0.2 + i * 0.1), area.y + area.h * 0.3);
    const during = await p.evaluate(() => (window as unknown as { seen: string[] }).seen.slice());
    await p.mouse.up();
    await pause(50);
    const after = await p.evaluate(() => (window as unknown as { seen: string[] }).seen.slice());
    check(
      during.length >= 5 && !during.includes("change") && after.filter((t) => t === "change").length === 1 &&
        after.at(-1) === "change",
      `section 5: a colour picker drag fires change per move, or none at the release (${
        JSON.stringify({ during, after })
      })`,
    );
    await p.close();
  }

  if (group === groupOf("datepicker")) {
    // An autosubmit form follows a date pick (its value sits in a hidden
    // input, which autosubmit used to skip).
    const { Form } = await import("../../../components/form/form.ts");
    const { Input } = await import("../../../components/input/input.ts");
    const p = await open("datepicker");
    await p.evaluate((markup) => {
      const w = window as unknown as { submits: number };
      w.submits = 0;
      document.addEventListener("submit", (e) => {
        w.submits++;
        e.preventDefault();
      });
      document.querySelector("main")!.insertAdjacentHTML("afterbegin", markup);
    }, render(Form({ id: "s5-auto", autosubmit: true, content: Input({ type: "date", id: "s5-date", name: "day" }) })));
    await pause(50);
    await p.$eval("#s5-auto", (el) => el.scrollIntoView({ block: "start", behavior: "instant" }));
    await p.click("#s5-auto [data-datepicker-trigger]");
    await pause(300);
    await p.click("#s5-auto .datepicker__panel button[data-day]:not([disabled])");
    await pause(100);
    const submits = await p.evaluate(() => (window as unknown as { submits: number }).submits);
    check(submits === 1, `section 5: an autosubmit form did not submit once on a date pick (${submits})`);
    // A floating picker rendered open (or swapped back in open by a
    // server-mode month link) closes on an outside click like one opened
    // by its trigger.
    const { DatePicker } = await import("../../../components/datepicker/datepicker.ts");
    await p.evaluate((markup) => {
      document.querySelector("main")!.insertAdjacentHTML("afterbegin", `<div class="cat-room--lg">${markup}</div>`);
    }, render(DatePicker({ id: "s5-open", name: "when", open: true, today: "2026-12-03" })));
    await pause(100);
    await p.$eval("#s5-open", (el) => el.scrollIntoView({ block: "start", behavior: "instant" }));
    const before = await p.$eval("#s5-open .datepicker__panel", (el) => !(el as HTMLElement).hidden);
    await p.mouse.click(1250, 880);
    await pause(400);
    const after = await p.$eval("#s5-open .datepicker__panel", (el) => !(el as HTMLElement).hidden);
    check(before && !after, `section 5: a date picker rendered open ignores an outside click (${before}, ${after})`);
    await p.close();
  }

  if (group === groupOf("form")) {
    const { Form } = await import("../../../components/form/form.ts");
    const { Input } = await import("../../../components/input/input.ts");
    // A refusal the server renders starts unsaved.
    const refused = render(
      Form({ guard: true, error: { message: "No.", fields: {} }, content: Input({ name: "x" }) }),
    );
    check(/data-dirty/.test(refused), "section 5: a guarded Form rendered with an error is not marked unsaved");
    // A swapped save that fails puts the unsaved mark back.
    const p = await open("form");
    await p.evaluate(
      (markup) => {
        document.querySelector("main")!.insertAdjacentHTML("afterbegin", `<div id="s5-region">${markup}</div>`);
        document.addEventListener("submit", (e) => e.preventDefault());
      },
      render(Form({
        id: "s5-guard",
        guard: true,
        attrs: { "data-action": "?save", "data-target": "#s5-region" },
        content: Input({ id: "s5-name", name: "name" }),
      })),
    );
    await p.$eval("#s5-name", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await p.type("#s5-name", "Ada");
    const states = await p.evaluate(() => {
      const form = document.getElementById("s5-guard") as HTMLFormElement;
      const typed = form.hasAttribute("data-dirty");
      form.requestSubmit();
      const sent = form.hasAttribute("data-dirty");
      document.getElementById("s5-region")!.dispatchEvent(
        new CustomEvent("rapid:error", { bubbles: true, detail: { status: 500, body: "" } }),
      );
      return { typed, sent, failed: form.hasAttribute("data-dirty") };
    });
    check(
      states.typed && !states.sent && states.failed,
      `section 5: a guarded form is not unsaved again after its swap failed (${JSON.stringify(states)})`,
    );
    // A save the runtime never sent (it drops a second POST to a target
    // still busy, or the app cancelled it) leaves the edits unsaved; one it
    // started (`rapid:request` on the target, same task) does not.
    const dropped = await p.evaluate(async () => {
      const form = document.getElementById("s5-guard") as HTMLFormElement;
      const region = document.getElementById("s5-region")!;
      const g = globalThis as unknown as { rapid?: unknown };
      const had = "rapid" in g;
      if (!had) g.rapid = {};
      const wait = () => new Promise((r) => setTimeout(r, 30));
      form.dataset.dirty = "";
      form.requestSubmit();
      await wait();
      const notSent = form.hasAttribute("data-dirty");
      form.dataset.dirty = "";
      const start = () => region.dispatchEvent(new CustomEvent("rapid:request", { bubbles: true }));
      document.addEventListener("submit", start, { once: true });
      form.requestSubmit();
      await wait();
      const sent = !form.hasAttribute("data-dirty");
      if (!had) delete g.rapid;
      return { notSent, sent };
    });
    check(
      dropped.notSent && dropped.sent,
      `section 5: a guarded save the runtime dropped or started is marked wrongly (${JSON.stringify(dropped)})`,
    );
    // Anything that marks a guarded form unsaved (a Repeater's row change)
    // arms the leave prompt, and clearing the mark disarms it.
    const prompt = await p.evaluate(async () => {
      const form = document.getElementById("s5-guard") as HTMLFormElement;
      const ask = () => {
        const event = new Event("beforeunload", { cancelable: true });
        dispatchEvent(event);
        return event.defaultPrevented;
      };
      const tick = () => new Promise((r) => setTimeout(r, 0));
      form.removeAttribute("data-dirty");
      await tick();
      const clean = ask();
      form.setAttribute("data-dirty", "");
      await tick();
      const dirty = ask();
      form.removeAttribute("data-dirty");
      await tick();
      return { clean, dirty, after: ask() };
    });
    check(
      !prompt.clean && prompt.dirty && !prompt.after,
      `section 5: a guarded form marked unsaved from outside form.js does not arm the prompt (${
        JSON.stringify(prompt)
      })`,
    );
    // An exit animation is not ended by a transition that happens to end
    // on the element (a hover colour), nor stood in for by one.
    const exit = await p.evaluate(async () => {
      const style = document.createElement("style");
      style.textContent = `.s5-box { transition: color 40ms linear; }
        .s5-box.is-closing { animation: s5-out 400ms linear forwards; }
        @keyframes s5-out { to { opacity: 0; } }
        .s5-plain { transition: color 300ms linear; }`;
      document.head.append(style);
      const ui = (window as unknown as {
        uiMotion: { exit: (el: Element, done: () => void) => void };
      }).uiMotion;
      const box = document.createElement("div");
      box.className = "s5-box";
      box.textContent = "x";
      document.body.append(box);
      let doneAt = 0;
      const start = performance.now();
      ui.exit(box, () => (doneAt = performance.now() - start));
      box.style.color = "red";
      await new Promise((r) => setTimeout(r, 150));
      const early = doneAt;
      await new Promise((r) => setTimeout(r, 450));
      const plain = document.createElement("div");
      plain.className = "s5-plain";
      document.body.append(plain);
      let plainDone = false;
      ui.exit(plain, () => (plainDone = true));
      return { early, doneAt, plainDone };
    });
    check(
      exit.early === 0 && exit.doneAt >= 380 && exit.plainDone,
      `section 5: uiMotion.exit followed a transition instead of the exit animation (${JSON.stringify(exit)})`,
    );
    // Firefox's Space keyup click is swallowed after a keydown that acted.
    const keys = await p.evaluate(() => {
      const fire = () => {
        const ev = new KeyboardEvent("keyup", { key: " ", bubbles: true, cancelable: true });
        document.body.dispatchEvent(ev);
        return ev.defaultPrevented;
      };
      (window as unknown as { uiKeys: { swallowSpaceUp: () => void } }).uiKeys.swallowSpaceUp();
      return [fire(), fire()];
    });
    check(
      keys[0] === true && keys[1] === false,
      `section 5: uiKeys does not swallow exactly one Space keyup (${keys})`,
    );
    await p.close();
  }

  if (group === groupOf("popover")) {
    // Two popovers rendered open are not nested: Escape closes the one
    // holding focus, not whichever registered last.
    const { Popover, PopoverTrigger } = await import("../../../components/popover/popover.ts");
    const p = await open("popover");
    const pop = (n: number) =>
      Popover({
        id: `s5-pop-${n}`,
        open: true,
        trigger: PopoverTrigger({ controls: `s5-pop-${n}`, label: `Pop ${n}`, open: true }),
        content: html`<button type="button" id="s5-pop-btn-${n}">Inside ${n}</button>`,
      });
    await p.evaluate((markup) => {
      document.querySelector("main")!.insertAdjacentHTML("afterbegin", `<div class="cat-room--lg">${markup}</div>`);
    }, render(html`${pop(1)}${pop(2)}`));
    await pause(100);
    await p.$eval("#s5-pop-btn-1", (el) => (el as HTMLElement).focus());
    await p.keyboard.press("Escape");
    await pause(400);
    const shown = await p.evaluate(() => [1, 2].map((n) => !document.getElementById(`s5-pop-${n}`)!.hidden));
    check(
      !shown[0] && shown[1],
      `section 5: Escape in one open popover closed the wrong one (open: ${JSON.stringify(shown)})`,
    );
    await p.close();
  }

  if (group === groupOf("popover")) {
    // A modal dialog over a layer left open behind it: the page behind is
    // inert, so Escape and clicks in the dialog belong to the dialog and to
    // the layers inside it, never to the one behind.
    const { Popover, PopoverTrigger } = await import("../../../components/popover/popover.ts");
    const p = await open("popover");
    const pop = (id: string) =>
      Popover({
        id,
        open: true,
        trigger: PopoverTrigger({ controls: id, label: id, open: true }),
        content: html`<button type="button" id="${id}-btn">Inside</button>`,
      });
    await p.evaluate(
      (outer, inner) => {
        document.querySelector("main")!.insertAdjacentHTML(
          "afterbegin",
          `<div class="cat-room--lg">${outer}</div><dialog id="lm-dialog"><input id="lm-field" aria-label="Field"><div class="cat-room--lg">${inner}</div></dialog>`,
        );
      },
      render(pop("lm-outer")),
      render(pop("lm-inner")),
    );
    await pause(100);
    const state = () =>
      p.evaluate(() => ({
        dialog: (document.getElementById("lm-dialog") as HTMLDialogElement).open,
        outer: !document.getElementById("lm-outer")!.hidden,
        inner: !document.getElementById("lm-inner")!.hidden,
      }));
    await p.evaluate(() => {
      (document.getElementById("lm-dialog") as HTMLDialogElement).showModal();
      document.getElementById("lm-inner-btn")!.focus();
    });
    await p.keyboard.press("Escape");
    await pause(400);
    const first = await state();
    await p.click("#lm-field");
    await pause(100);
    const clicked = await state();
    await p.keyboard.press("Escape");
    await pause(400);
    const second = await state();
    await p.keyboard.press("Escape");
    await pause(400);
    const third = await state();
    check(
      first.dialog && !first.inner && first.outer && clicked.outer && !second.dialog && second.outer &&
        !third.outer,
      `layers: a modal over an open layer — Escape closes the layer inside the dialog, then the dialog, then the layer behind it; a click in the dialog keeps the layer behind (${
        JSON.stringify({ first, clicked, second, third })
      })`,
    );
    await p.close();
  }

  if (group === groupOf("select")) {
    // A Select's frame shows focus only when its button shows it: none after
    // a mouse click, the ring after Tab.
    const p = await open("select");
    const button = await p.$(".select .combobox__field [role=combobox]");
    await button!.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    const box = await button!.boundingBox();
    await p.mouse.click(box!.x + 8, box!.y + box!.height / 2);
    await pause(150);
    const frame = (el: Element) => getComputedStyle(el.closest(".combobox__field")!).outlineStyle;
    const mouse = await button!.evaluate(frame);
    await p.keyboard.press("Escape");
    await pause(300);
    await button!.evaluate((el) => (el as HTMLElement).blur());
    await button!.evaluate((el) => {
      const all = [...document.querySelectorAll<HTMLElement>("a[href], button, input, select, textarea, [tabindex]")]
        .filter((e) => e.tabIndex >= 0 && e.getClientRects().length > 0);
      all[all.indexOf(el as HTMLElement) - 1]?.focus();
    });
    await p.keyboard.press("Tab");
    await pause(150);
    const tab = await button!.evaluate(frame);
    check(
      mouse === "none" && tab !== "none",
      `focus: a Select's frame rings after Tab, not after a mouse click (mouse: ${mouse}, tab: ${tab})`,
    );
    await p.close();
  }

  if (group === groupOf("sheet")) {
    // A sheet plays its exit (on its panel, not the dialog) before closing.
    const p = await open("sheet");
    const opener = await p.$eval("[data-sheet-open]", (el) => {
      el.scrollIntoView({ block: "center", behavior: "instant" });
      return el.getAttribute("data-sheet-open")!;
    });
    await p.click(`[data-sheet-open="${opener}"]`);
    await pause(500);
    await p.keyboard.press("Escape");
    const during = await p.$eval(opener, (d) => (d as HTMLDialogElement).open);
    await pause(800);
    const after = await p.$eval(opener, (d) => (d as HTMLDialogElement).open);
    check(during && !after, `section 5: a sheet closes without its exit, or never (${during}, ${after})`);
    await p.close();
  }

  if (group === groupOf("textarea")) {
    // An autosize box rendered hidden is sized when it shows, not clipped.
    const p = await open("textarea");
    const heights = await p.evaluate(async () => {
      const wrap = document.createElement("div");
      wrap.hidden = true;
      wrap.innerHTML = `<textarea class="textarea" data-autosize rows="2">${"line\n".repeat(12)}</textarea>`;
      document.querySelector("main")!.prepend(wrap);
      await new Promise((r) => setTimeout(r, 50));
      const ta = wrap.querySelector("textarea")!;
      const hidden = ta.style.height;
      wrap.hidden = false;
      // The resize lands a frame after the observer saw the box (a write
      // inside the observer's own callback is the "loop" error WebKit reports).
      await new Promise((r) => setTimeout(r, 150));
      return { hidden, shown: ta.offsetHeight, content: ta.scrollHeight };
    });
    check(
      heights.hidden !== "0px" && heights.shown >= heights.content - 2,
      `section 5: an autosize textarea that was hidden stays clipped (${JSON.stringify(heights)})`,
    );
    await p.close();
  }

  if (group === groupOf("card-fields")) {
    // A digit typed mid-number keeps the caret where it was typed.
    const p = await open("card-fields");
    const sel = 'input[name="card-number"]';
    await p.$eval(sel, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await p.type(sel, "4242424242424242");
    await p.$eval(sel, (el) => (el as HTMLInputElement).setSelectionRange(5, 5));
    await p.keyboard.type("9");
    const caret = await p.$eval(sel, (el) => {
      const i = el as HTMLInputElement;
      return { value: i.value, at: i.selectionStart };
    });
    check(
      caret.at === 6 && caret.value.startsWith("4242 9"),
      `section 5: a card number edited mid-way throws the caret to the end (${JSON.stringify(caret)})`,
    );
    await p.close();
  }

  if (group === groupOf("timepicker")) {
    // Safari focuses no clicked button: a press on the picker's own toggle
    // that leaves focus nowhere is not leaving the picker.
    const p = await open("timepicker");
    await p.$eval("#tp-basic", (el) => (el as HTMLElement).scrollIntoView({ block: "center", behavior: "instant" }));
    await p.focus("#tp-basic");
    await p.keyboard.down("Alt");
    await p.keyboard.press("ArrowDown");
    await p.keyboard.up("Alt");
    await pause(200);
    const stays = await p.$eval("#tp-basic", (hour) => {
      const root = hour.closest("[data-timepicker]")!;
      const toggle = root.querySelector("[data-timepicker-toggle]")!;
      const was = root.classList.contains("is-open");
      toggle.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "mouse" }));
      (document.activeElement as HTMLElement).blur();
      return { was, now: root.classList.contains("is-open") };
    });
    check(
      stays.was && stays.now,
      `section 5: a press on a time picker's toggle that leaves focus nowhere closes it (${JSON.stringify(stays)})`,
    );
    // An autosubmit form does not submit per keystroke of a typed time
    // ("1" on the way to "14"), but once focus leaves the picker.
    const { Form } = await import("../../../components/form/form.ts");
    const { TimePicker } = await import("../../../components/timepicker/timepicker.ts");
    const { Input } = await import("../../../components/input/input.ts");
    await p.evaluate(
      (markup) => {
        document.querySelector("main")!.insertAdjacentHTML("afterbegin", markup);
        (globalThis as unknown as { s5Sent: number }).s5Sent = 0;
        document.getElementById("s5-auto")!.addEventListener("submit", (e) => {
          e.preventDefault();
          (globalThis as unknown as { s5Sent: number }).s5Sent++;
        });
      },
      render(Form({
        id: "s5-auto",
        autosubmit: true,
        content: html`${TimePicker({ id: "s5-time", name: "at" })}${Input({ id: "s5-after", name: "after" })}`,
      })),
    );
    await p.$eval("#s5-time", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await p.click("#s5-time");
    await p.keyboard.type("1430");
    await pause(100);
    const typed = await p.evaluate(() => (globalThis as unknown as { s5Sent: number }).s5Sent);
    await p.click("#s5-after");
    await pause(100);
    const left = await p.evaluate(() => ({
      sent: (globalThis as unknown as { s5Sent: number }).s5Sent,
      value: (document.querySelector("#s5-auto [data-timepicker-value]") as HTMLInputElement).value,
    }));
    check(
      typed === 0 && left.sent === 1 && left.value === "14:30",
      `section 5: a typed time autosubmits per keystroke, or not on leaving (${typed}, ${JSON.stringify(left)})`,
    );
    await p.close();
  }

  if (group === groupOf("reveal")) {
    // Parallax measures the block without the offset it wrote last frame:
    // repeated paints with no scroll in between keep the same offset.
    const p = await open("reveal");
    await p.$eval("#cat-parallax-medium", (el) => el.scrollIntoView({ block: "start", behavior: "instant" }));
    await frames(p, 4);
    const offsets: string[] = [];
    for (let i = 0; i < 3; i++) {
      await p.evaluate(() => dispatchEvent(new Event("scroll")));
      await frames(p, 2);
      offsets.push(await p.$eval("#cat-parallax-medium", (el) => (el as HTMLElement).style.transform));
    }
    check(
      offsets[0] !== "" && offsets.every((o) => o === offsets[0]),
      `section 5: a parallax block drifts with no scroll (${JSON.stringify(offsets)})`,
    );
    await p.close();
  }
}

/* ---------------------------------------------------------------------------
 * review3Shared: shared helpers: keys, layers, dialogs, announcements, copy, dismissal.
 * Owned by one builder. Nothing outside this function changes with it.
 * ------------------------------------------------------------------------- */
export async function review3Shared(group: string): Promise<void> {
  const { html, render } = await import("@tundralibs/rapid/ui");
  const { Dropdown } = await import("../../../components/dropdown/dropdown.ts");
  const { SwipeRow } = await import("../../../components/effects/effects.ts");
  type Ui = {
    uiKeys: {
      step: (e: Event, o?: object) => number;
      edge: (e: Event) => string | null;
      move: (e: Event, items: Element[], o?: object) => Element | null;
      typeahead: (e: Event, items: Element[], o?: object) => Element | null | undefined;
    };
    uiFocus: { list: (root: Element) => Element[] };
    uiFormat: { url: (t: string, v: object) => string | null };
    uiLive: { announce: (t: string | string[], o?: object) => void };
    uiLayer: { transient: (el: Element, close: () => void) => void };
  };
  const focused = (p: Page) =>
    p.evaluate(() => {
      const el = document.activeElement;
      return !el || el === document.body ? "body" : el.id ? `#${el.id}` : `${el.localName}.${el.className}`;
    });

  // Scroll lock and focus return.
  await r3At(group, "modal", {}, async (p) => {
    const opener = '[data-modal-open="#cat-modal-1"]';
    await p.$eval(opener, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await pause(100);
    const read = () => p.evaluate(() => ({ y: Math.round(scrollY) }));
    const before = await read();
    await p.click(opener);
    await pause(500);
    await p.mouse.move(5, 5);
    await p.mouse.wheel({ deltaY: 300 });
    await pause(200);
    const wheeled = await read();
    check(
      wheeled.y === before.y,
      `modal: a wheel over the backdrop scrolled the page behind it (${before.y} to ${wheeled.y})`,
    );
    await p.keyboard.press("Escape");
    await pause(500);
    const after = await read();
    check(
      after.y === before.y,
      `modal: closing it did not leave the page where it was (${JSON.stringify({ before, after })})`,
    );
    await p.mouse.wheel({ deltaY: 200 });
    await pause(300);
    check((await read()).y !== after.y, "modal: the page still does not scroll after the dialog closed");

    // A reset the app cancelled leaves the dialog's edits, so also its guard.
    const dirty = await p.evaluate(() => {
      const dialog = document.createElement("dialog");
      dialog.setAttribute("data-dialog-guard", "");
      dialog.setAttribute("data-dialog-dirty", "");
      const form = dialog.appendChild(document.createElement("form"));
      document.body.append(dialog);
      form.addEventListener("reset", (e) => e.preventDefault(), { once: true });
      form.reset();
      const kept = dialog.hasAttribute("data-dialog-dirty");
      form.reset();
      const cleaned = !dialog.hasAttribute("data-dialog-dirty");
      dialog.remove();
      return kept && cleaned;
    });
    check(dirty, "dialog guard: a cancelled reset must keep the dirty mark, a real one clears it");

    // An open dialog that a swap takes away must not leave the page locked.
    await p.$eval(opener, (el) => (el as HTMLElement).click());
    await pause(400);
    const lock = await p.evaluate(async () => {
      const held = () => getComputedStyle(document.documentElement).overflowY;
      const open = held();
      document.querySelector("#cat-modal-1")!.remove();
      await new Promise((r) => setTimeout(r, 50));
      return { open, gone: held() };
    });
    check(
      lock.open === "hidden" && lock.gone !== "hidden",
      `modal: removing the open dialog left the page locked (${JSON.stringify(lock)})`,
    );
  });

  // Nothing moves sideways when the scrollbar goes. Headless Chrome hides
  // scrollbars by a flag, so this needs a browser started without it.
  if (group === "feedback") {
    const { CHROME_PATH } = await import("../browser.ts");
    const { default: puppeteer } = await import("puppeteer-core");
    const own = await puppeteer.launch({
      headless: true,
      executablePath: CHROME_PATH,
      ignoreDefaultArgs: ["--hide-scrollbars"],
      args: getEnv().CI ? ["--no-sandbox", "--disable-dev-shm-usage"] : [],
    });
    try {
      const p = await own.newPage();
      await p.goto(`file://${await realPath("demo/components/modal.html")}`);
      await p.addStyleTag({ content: "::-webkit-scrollbar { width: 15px; }" });
      await pause(400);
      const read = () =>
        p.evaluate(() => ({
          bar: innerWidth - document.documentElement.clientWidth,
          right: document.querySelector("#main-content")!.getBoundingClientRect().right,
          held: getComputedStyle(document.documentElement).overflowY === "hidden",
        }));
      const before = await read();
      await p.$eval('[data-modal-open="#cat-modal-1"]', (el) => (el as HTMLElement).click());
      await pause(500);
      const open = await read();
      await p.keyboard.press("Escape");
      await pause(500);
      const after = await read();
      check(
        before.bar > 0 && open.held && open.right === before.right && !after.held && after.right === before.right,
        `modal: the page moved sideways as its scrollbar went and came back (${
          JSON.stringify({ before, open, after })
        })`,
      );
    } finally {
      await own.close();
    }
  }

  // A confirmation asked by an item of a menu that closes.
  const menu = render(Dropdown({
    id: "r3-menu",
    trigger: "Row",
    items: [{ label: "Edit", href: "#" }, { label: "Delete", attrs: { id: "r3-del", "data-confirm": "Sure?" } }],
  }));
  const item = render(Dropdown({
    id: "r3-open",
    trigger: "New",
    items: [{ label: "Form", attrs: { id: "r3-form", "data-modal-open": "#cat-modal-1" } }],
  }));
  await r3At(group, "modal", {}, async (p) => {
    await p.evaluate((a, b) => document.querySelector("main")!.insertAdjacentHTML("afterbegin", a + b), menu, item);
    for (const [panel, pick] of [["r3-menu", "r3-del"], ["r3-open", "r3-form"]]) {
      await p.focus(`[data-toggle="#${panel}-panel"]`);
      await p.keyboard.press("Enter");
      await pause(300);
      await p.focus(`#${pick}`);
      await p.keyboard.press("Enter");
      await pause(500);
      const shown = await p.evaluate(() => !!document.querySelector("dialog:modal"));
      await p.keyboard.press("Escape");
      await pause(600);
      const back = await p.evaluate((id) => {
        const el = document.activeElement;
        return el?.getAttribute("data-toggle") === `#${id}-panel`;
      }, panel);
      check(shown && back, `modal: closed after #${pick} in a menu opened it, focus went to ${await focused(p)}`);
    }
  });

  await r3At(group, "sheet", { width: 390, touch: true }, async (p) => {
    const y = () => p.evaluate(() => Math.round(scrollY));
    await p.$eval("[data-sheet-open]", (el) => {
      el.scrollIntoView({ block: "center", behavior: "instant" });
      (el as HTMLElement).click();
    });
    await pause(600);
    const before = await y();
    await p.mouse.move(5, 5);
    await p.mouse.wheel({ deltaY: 300 });
    await pause(200);
    check(await y() === before, "sheet: a wheel over the backdrop scrolled the page behind it");
  });

  // Escape closes one thing.
  await r3At(group, "modal", {}, async (p) => {
    const row = render(SwipeRow({
      id: "r3-swipe",
      item: "Draft",
      content: html`Draft`,
      actions: { end: [{ label: "Archive", post: "archive" }] },
    }));
    await p.$eval('[data-modal-open="#cat-modal-1"]', (el) => (el as HTMLElement).click());
    await p.evaluate((h) => {
      document.querySelector("#cat-modal-1 .modal__body")!.insertAdjacentHTML("beforeend", h);
    }, row);
    await pause(400);
    const state = () =>
      p.evaluate(() => ({
        row: !!document.querySelector("#cat-modal-1 [data-swipe-opened]"),
        dialog: document.querySelector<HTMLDialogElement>("#cat-modal-1")!.open,
      }));
    await p.$eval("#cat-modal-1 [data-swipe-toggle]", (el) => (el as HTMLElement).click());
    await pause(300);
    const open = await state();
    await p.keyboard.press("Escape");
    await pause(500);
    const first = await state();
    check(
      open.row && !first.row && first.dialog,
      `swipe row in a modal: one Escape must close the row and leave the dialog (${JSON.stringify({ open, first })})`,
    );
    await p.keyboard.press("Escape");
    await pause(500);
    check(!(await state()).dialog, "swipe row in a modal: the second Escape did not close the dialog");
  });
  await r3Page(group, "cards", "frames/docs.html", { width: 800 }, async (p) => {
    const toc = ".layout__toc-toggle";
    const nav = "[data-toggle-class]:not(.layout__toc-toggle)";
    const state = () =>
      p.evaluate(
        (a, b) => [a, b].map((s) => document.querySelector(s)!.getAttribute("aria-expanded")).join(),
        toc,
        nav,
      );
    await p.click(toc);
    await p.click(nav);
    await pause(500);
    const both = await state();
    await p.keyboard.press("Escape");
    await pause(500);
    const one = await state();
    const onOpener = await p.evaluate((s) => document.activeElement === document.querySelector(s), nav);
    check(
      both === "true,true" && one === "true,false" && onOpener,
      `docs layout: Escape must close the drawer alone, focus on its toggle (${both}, then ${one}, ${await focused(
        p,
      )})`,
    );
    await p.keyboard.press("Escape");
    await pause(300);
    check(await state() === "false,false", "docs layout: the second Escape did not close the table of contents");
  });

  // Dismissing from the keyboard keeps the place; a press moves nothing.
  await r3At(group, "alert", {}, async (p) => {
    const buttons = "[data-dismissible] [data-dismiss]";
    await p.focus(`#cat-alert-stored [data-dismiss]`);
    await p.keyboard.press("Enter");
    await pause(500);
    check(
      await p.evaluate(() => !document.querySelector("#cat-alert-stored")) && await focused(p) !== "body",
      `alert: dismissed from the keyboard, focus fell to ${await focused(p)}`,
    );
    await p.evaluate((s) => {
      const box = document.querySelector(s)!.closest("[data-dismissible]")!;
      box.id = "r3-named";
      box.setAttribute("data-dismiss-return", "#r3-back");
      box.insertAdjacentHTML("afterend", '<button id="r3-back">Back</button>');
    }, buttons);
    await p.focus("#r3-named [data-dismiss]");
    await p.keyboard.press("Enter");
    await pause(500);
    check(await focused(p) === "#r3-back", `alert: data-dismiss-return was not followed (${await focused(p)})`);
  });

  // Copying is heard, and so is a copy that fails.
  await r3At(group, "button", {}, async (p) => {
    const copy = (works: boolean, command: boolean) =>
      p.evaluate(
        async (works, command) => {
          Object.defineProperty(navigator, "clipboard", {
            configurable: true,
            value: { writeText: () => works ? Promise.resolve() : Promise.reject(new Error("refused")) },
          });
          let taken = "";
          document.execCommand = () => {
            taken = (document.activeElement as HTMLTextAreaElement).value;
            return command;
          };
          const heard: string[] = [];
          const seen = new MutationObserver((records) => {
            for (const r of records) {
              const live = (r.target as Element).closest?.("[aria-live]");
              const text = live?.textContent?.trim();
              if (text && live!.getAttribute("aria-live") !== "off") {
                heard.push(`${live!.getAttribute("aria-live")}:${text}`);
              }
            }
          });
          seen.observe(document.body, { childList: true, subtree: true });
          const events: string[] = [];
          const note = (e: Event) => events.push(e.type);
          document.addEventListener("copy:done", note);
          document.addEventListener("copy:error", note);
          const button = document.querySelector<HTMLElement>("#cat-copy")!;
          button.focus();
          button.click();
          await new Promise((r) => setTimeout(r, 300));
          seen.disconnect();
          document.removeEventListener("copy:done", note);
          document.removeEventListener("copy:error", note);
          return {
            heard,
            events: events.join(),
            taken,
            copied: button.hasAttribute("data-copied"),
            failed: button.hasAttribute("data-copy-failed"),
            kept: document.activeElement === button,
          };
        },
        works,
        command,
      );
    const done = await copy(true, false);
    check(
      done.events === "copy:done" && done.copied && done.heard.includes("polite:Copied"),
      `copy: a copy must be announced from a region that is read out (${JSON.stringify(done)})`,
    );
    const refused = await copy(false, false);
    check(
      refused.events === "copy:error" && refused.failed && !refused.copied && refused.kept &&
        refused.heard.some((t) => t.startsWith("assertive:")),
      `copy: a refused copy must say so and fire copy:error (${JSON.stringify(refused)})`,
    );
    const older = await copy(false, true);
    check(
      older.events === "copy:done" && older.copied && !older.failed && older.taken === "https://go.acme.com/spring",
      `copy: the older copy command must be tried when the Clipboard API refuses (${JSON.stringify(older)})`,
    );
    const said = await p.evaluate(async () => {
      const ui = globalThis as unknown as Ui;
      await new Promise((r) => setTimeout(r, 5200));
      ui.uiLive.announce(["Invite sent", "ada@example.com"]);
      ui.uiLive.announce("Saved");
      await new Promise((r) => setTimeout(r, 150));
      return document.querySelector("[data-ui-announcer=polite]")!.textContent;
    });
    check(said === "Invite sent. ada@example.com. Saved", `announce: parts must read as sentences (${said})`);
  });

  // The pickers' shared keys.
  for (
    const [name, trigger] of [["datepicker", "[data-datepicker-trigger]"], [
      "color-picker",
      "[data-color-picker-trigger]",
    ]]
  ) {
    await r3At(group, name, {}, async (p) => {
      const root = await p.evaluateHandle(
        (s) =>
          [...document.querySelectorAll<HTMLButtonElement>(s)].find((t) => !t.disabled && t.ariaExpanded === "false"),
        trigger,
      );
      const read = () =>
        p.evaluate((t) => {
          const id = t!.getAttribute("aria-controls");
          return {
            open: t!.ariaExpanded,
            inside: !!document.activeElement?.closest(`#${id}`),
            on: document.activeElement === t,
          };
        }, root);
      await p.evaluate((t) => t!.focus(), root);
      await p.keyboard.down("Alt");
      await p.keyboard.press("ArrowDown");
      await pause(300);
      const open = await read();
      await p.keyboard.press("ArrowUp");
      await p.keyboard.up("Alt");
      await pause(300);
      const shut = await read();
      check(
        open.open === "true" && open.inside && shut.open === "false" && shut.on,
        `${name}: Alt+Down opens it with focus inside, Alt+Up closes it with focus back (${
          JSON.stringify({ open, shut })
        })`,
      );
    });
  }
  await r3At(group, "select", {}, async (p) => {
    await p.evaluate(() => {
      const button = [...document.querySelectorAll<HTMLButtonElement>(".select__button")].find((b) => !b.disabled)!;
      button.id = "r3-select";
      button.focus();
      button.click();
    });
    await pause(300);
    const open = await p.$eval("#r3-select", (b) => b.getAttribute("aria-expanded"));
    await p.keyboard.down("Alt");
    await p.keyboard.press("ArrowUp");
    await p.keyboard.up("Alt");
    await pause(300);
    const shut = await p.$eval("#r3-select", (b) => b.getAttribute("aria-expanded"));
    check(
      open === "true" && shut === "false" && await focused(p) === "#r3-select",
      `select: Alt+Up must close the list with focus on the button (${open}, ${shut}, ${await focused(p)})`,
    );
  });

  // The helpers themselves.
  await r3At(group, "tabs", {}, async (p) => {
    const r = await p.evaluate(() => {
      const { uiKeys, uiFocus, uiFormat } = globalThis as unknown as Ui;
      const box = document.createElement("div");
      box.innerHTML =
        "<button>Alpha</button><button>Delta</button><button>Dental</button><button disabled>Off</button>" +
        '<button hidden>Gone</button><div inert><button>Inert</button></div><a href="#">Link</a>';
      document.body.append(box);
      const items = [...box.querySelectorAll("button")].slice(0, 3);
      const press = (key: string, target: Element, more = {}) => {
        let event!: KeyboardEvent;
        target.addEventListener("keydown", (e) => (event = e as KeyboardEvent), { once: true });
        const sent = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...more });
        target.dispatchEvent(sent);
        return event;
      };
      const name = (el: Element | null | undefined) => el?.textContent ?? String(el);
      const at = (i: number, key: string, more = {}) => {
        let out: Element | null = null;
        items[i].addEventListener("keydown", (e) => (out = uiKeys.move(e, items)), { once: true });
        items[i].dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, ...more }));
        return name(out);
      };
      const type = (i: number, key: string) => {
        let out: Element | null | undefined;
        items[i].addEventListener("keydown", (e) => (out = uiKeys.typeahead(e, items)), { once: true });
        items[i].dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
        return name(out);
      };
      const ltr = [at(0, "ArrowRight"), at(0, "ArrowLeft"), at(0, "End"), at(0, "ArrowLeft", { altKey: true })];
      const typed = [type(0, "d"), type(1, "e"), type(1, "n")];
      box.dir = "rtl";
      const rtl = [at(0, "ArrowRight"), at(0, "ArrowLeft")];
      const down = uiKeys.step(press("ArrowDown", items[0]), { axis: "both" });
      const list = uiFocus.list(box).map(name);
      box.remove();
      return {
        ltr: ltr.join(),
        rtl: rtl.join(),
        typed: typed.join(),
        down,
        list: list.join(),
        url: [uiFormat.url("/r/{id}?q={q}", { id: 7, q: "a b" }), uiFormat.url("/r/{id}", {})].join(),
      };
    });
    const want = {
      ltr: "Delta,Dental,Dental,null",
      rtl: "Dental,Delta",
      typed: "Delta,Delta,Dental",
      down: 1,
      list: "Alpha,Delta,Dental,Link",
      url: "/r/7?q=a%20b,",
    };
    check(
      JSON.stringify(r) === JSON.stringify(want),
      `shared helpers: ${JSON.stringify(r)}, expected ${JSON.stringify(want)}`,
    );
  });
}

/* ---------------------------------------------------------------------------
 * decidedReview: fixes from the review of the round's merged work.
 * Decisions round (2026-12-25). Owned by one builder. Nothing outside this function changes with it.
 * ------------------------------------------------------------------------- */
export async function decidedReview(group: string): Promise<void> {
  const catalogue = "section[data-catalogue]";
  // RXT: the leftover names, where a script switches or sends them.
  await r3At(group, "color-picker", {}, async (p) => {
    const root = `${catalogue} .color-picker--clearable:not(.is-empty):has([data-color-picker-clear]:not([hidden]))`;
    const state = await p.$eval(root, (el) => {
      const seen = () => ({
        empty: el.classList.contains("is-empty"),
        swatch: getComputedStyle(el.querySelector(".color-picker__swatch")!, "::after").content,
      });
      const before = seen();
      (el.querySelector("[data-color-picker-clear]") as HTMLElement).click();
      return { before, after: seen() };
    });
    check(
      !state.before.empty && state.before.swatch !== "none" && state.after.empty && state.after.swatch === "none",
      `color-picker: its × does not empty the swatch through .is-empty (${JSON.stringify(state)})`,
    );
  });

  await r3At(group, "tree", {}, async (p) => {
    const r = await p.evaluate((scope) => {
      const tree = [...document.querySelectorAll(`${scope} [role=tree]`)].find((t) =>
        t.querySelector(':scope > [aria-selected="true"], [role=treeitem][aria-selected="true"]')
      )!;
      const now = () => tree.querySelector<HTMLElement>('[role=treeitem][aria-selected="true"]')!;
      const bar = (item: Element) => getComputedStyle(item.querySelector(":scope > .tree__row")!).boxShadow;
      const old = now();
      const next = [...tree.querySelectorAll<HTMLElement>('[role=treeitem][aria-selected="false"]')].find((i) =>
        i.getAttribute("aria-disabled") !== "true" && i.offsetParent
      )!;
      const before = { old: bar(old), next: bar(next) };
      document.addEventListener("click", (e) => e.preventDefault(), { once: true });
      (next.querySelector(".tree__label") as HTMLElement).click();
      return { before, after: { old: bar(old), next: bar(next) }, moved: now() === next };
    }, catalogue);
    check(
      r.moved && r.before.old !== "none" && r.before.next === "none" && r.after.old === "none" &&
        r.after.next === r.before.old,
      `tree: the current look does not follow aria-selected to the clicked node (${JSON.stringify(r)})`,
    );
  });

  // Every event that says something opened names what opened it the same way.
  for (
    const [name, selector] of [
      ["modal", "[data-modal-open]"],
      ["sheet", "[data-sheet-open]"],
      ["lightbox", "[data-lightbox]"],
    ]
  ) {
    await r3At(group, name, {}, async (p) => {
      const heard = await p.evaluate(
        async (event, sel) => {
          const trigger = document.querySelector<HTMLElement>(sel)!;
          const detail = new Promise<Record<string, unknown> | null>((done) => {
            document.addEventListener(event, (e) => done((e as CustomEvent).detail), { once: true });
            setTimeout(() => done(null), 2000);
          });
          trigger.focus();
          trigger.click();
          const d = await detail;
          return { keys: Object.keys(d ?? {}), same: d?.trigger === trigger };
        },
        `${name}:open`,
        `${catalogue} ${selector}`,
      );
      check(
        heard.same && !heard.keys.includes("opener"),
        `${name}: ${name}:open does not carry the control that opened it as detail.trigger (${JSON.stringify(heard)})`,
      );
    });
  }

  // One class on the page for every drag, and one rule for it.
  await r3At(group, "sortable", {}, async (p) => {
    const grip = (await p.$(`${catalogue} [data-sortable-handle]`))!;
    await grip.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    const box = (await grip.boundingBox())!;
    const page = () =>
      p.evaluate(() => ({
        dragging: document.documentElement.classList.contains("is-dragging"),
        select: getComputedStyle(document.documentElement).userSelect,
      }));
    await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await p.mouse.down();
    await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 30, { steps: 6 });
    const during = await page();
    await p.mouse.up();
    await pause(500);
    const after = await page();
    check(
      during.dragging && during.select === "none" && !after.dragging && after.select !== "none",
      `sortable: html.is-dragging does not stop selection for the length of a drag (${
        JSON.stringify({ during, after })
      })`,
    );
  });

  // The older touch areas, drawn by the shared press area now: the same size as before.
  for (const density of ["default", "compact"]) {
    await r3At(group, "data-table", { width: 820, touch: true }, async (p) => {
      const r = await p.evaluate((d) => {
        document.documentElement.dataset.density = d;
        return [...document.querySelectorAll<HTMLElement>(".data-table__expand-toggle")].filter((t) => t.offsetParent)
          .map((t) => {
            const s = getComputedStyle(t, "::before");
            const cell = t.closest("td")!.getBoundingClientRect();
            const row = getComputedStyle(t.closest(".data-table")!).getPropertyValue("--data-table-row-height");
            return { w: parseFloat(s.width), h: parseFloat(s.height), cell: cell.width, tall: cell.height, row };
          });
      }, density);
      check(
        r.length > 0 && r.every((t) => t.w === 40 && t.h > 24 && t.h <= t.tall + 0.5),
        `data-table (${density}): a row's toggle answers in 40px of width and no further than its row (${
          JSON.stringify(r.slice(0, 3))
        })`,
      );
    });
    await r3At(group, "command", { width: 390, touch: true }, async (p) => {
      const r = await p.evaluate((d) => {
        document.documentElement.dataset.density = d;
        const esc = [...document.querySelectorAll<HTMLElement>(".command__esc")].find((e) => e.offsetParent)!;
        const b = esc.getBoundingClientRect();
        const row = esc.closest(".command__search")!.getBoundingClientRect();
        return { w: b.width, h: b.height, area: getComputedStyle(esc, "::before").content, row: row.height };
      }, density);
      check(
        r.w === 44 && r.h === 44 && r.area === "none",
        `command (${density}): the × is one 44px button, not a smaller one with a press area over it (${
          JSON.stringify(r)
        })`,
      );
    });
  }

  // RXA: fields, pickers, the editor.
  await reviewFieldFixes(group);
}

/** decidedReview, the fields and RXB's part: each check is one finding of the review. */
async function reviewFieldFixes(group: string): Promise<void> {
  const catalogue = "section[data-catalogue]";
  const { html, render } = await import("@tundralibs/rapid/ui");
  const { ColorPicker } = await import("../../../components/color-picker/color-picker.ts");
  const { Combobox } = await import("../../../components/combobox/combobox.ts");
  const { DatePicker } = await import("../../../components/datepicker/datepicker.ts");
  const { DateTimePicker } = await import("../../../components/datetimepicker/datetimepicker.ts");
  const { Dropzone } = await import("../../../components/dropzone/dropzone.ts");
  const { Editor } = await import("../../../components/editor/editor.ts");
  const { FormField } = await import("../../../components/form-field/form-field.ts");
  const { Input } = await import("../../../components/input/input.ts");
  const { MonthPicker } = await import("../../../components/monthpicker/monthpicker.ts");
  const { Otp } = await import("../../../components/otp/otp.ts");
  const { Select } = await import("../../../components/select/select.ts");
  const { Skeleton } = await import("../../../components/skeleton/skeleton.ts");
  const { TimePicker } = await import("../../../components/timepicker/timepicker.ts");
  type Markup = Parameters<typeof render>[0];
  const j = (value: unknown) => JSON.stringify(value);
  const today = "2026-09-14";
  const letters = ["a", "b", "c"].map((v) => ({ value: v, label: v.toUpperCase() }));

  /** Markup of this block's own at the top of the page, set up by the bundle as it arrives; its forms never leave the page. */
  const put = async (p: Page, markup: Markup) => {
    await p.evaluate((text) => {
      document.getElementById("rxa")?.remove();
      const host = document.createElement("div");
      host.id = "rxa";
      host.innerHTML = text;
      (document.querySelector("main") ?? document.body).prepend(host);
      const w = window as unknown as { rxaSubmits: number };
      w.rxaSubmits = 0;
      host.addEventListener("submit", (event) => {
        event.preventDefault();
        w.rxaSubmits++;
      });
      scrollTo({ top: 0, behavior: "instant" });
    }, render(markup));
    await pause(120);
  };
  const submits = (p: Page) => p.evaluate(() => (window as unknown as { rxaSubmits: number }).rxaSubmits);
  const focus = (p: Page, selector: string) =>
    p.$eval(selector, (el) => (el as HTMLElement).focus({ preventScroll: true }));
  const press = (p: Page, selector: string) => p.$eval(selector, (el) => (el as HTMLElement).click());
  const hear = (p: Page, type: string) =>
    p.evaluate((name) => {
      const w = window as unknown as { rxaHeard: unknown[] };
      w.rxaHeard = [];
      document.getElementById("rxa")!.addEventListener(name, (e) => w.rxaHeard.push((e as CustomEvent).detail));
    }, type);
  const heard = (p: Page) => p.evaluate(() => (window as unknown as { rxaHeard: unknown[] }).rxaHeard);
  const autosubmit = (content: Markup) =>
    html`<form data-autosubmit>${content}<a href="#x" id="rxa-out">Out</a></form>`;

  await r3At(group, "datepicker", { still: true }, async (p) => {
    // J2: Enter submits a filter bar with no button, whatever fields it holds.
    const search = html`<input class="input" type="search" name="q" id="rxa-q" aria-label="Search">`;
    const bars: [string, Markup][] = [
      ["alone", search],
      ["beside a DatePicker", html`${search}${DatePicker({ id: "rxa-d", name: "d", today })}`],
      ["beside a TimePicker", html`${search}${TimePicker({ id: "rxa-t", name: "t" })}`],
    ];
    for (const [where, content] of bars) {
      await put(p, autosubmit(content));
      await focus(p, "#rxa-q");
      await p.keyboard.type("oak");
      const typed = await submits(p);
      await p.keyboard.press("Enter");
      await pause(60);
      const n = await submits(p);
      check(typed === 0 && n === 1, `autosubmit: Enter in a search box ${where} submits ${n} times (1 expected)`);
    }
    await put(p, autosubmit(html`${search}${DatePicker({ id: "rxa-d", name: "d", today, value: "2026-12-25" })}`));
    await focus(p, "#rxa-d-day");
    await p.keyboard.type("1");
    await p.keyboard.press("Enter");
    await pause(60);
    const entered = await p.evaluate(() => (document.querySelector("#rxa-d-value") as HTMLInputElement).value);
    check(
      await submits(p) === 1 && entered === "2026-12-01",
      `autosubmit: Enter in a date's day submits ${await submits(p)} times with "${entered}" (once, 2026-12-01)`,
    );
    // …and a button of the form's own keeps the browser's rule.
    await put(p, autosubmit(html`${search}${DatePicker({ id: "rxa-d", name: "d", today })}<button>Go</button>`));
    await focus(p, "#rxa-q");
    await p.keyboard.press("Enter");
    await pause(60);
    check(await submits(p) === 1, `autosubmit: Enter in a form with a button submits ${await submits(p)} times (1)`);

    // J4: a single Combobox submits once for a pick and once for its ×; a multi one for neither.
    await put(p, autosubmit(Combobox({ id: "rxa-c", name: "c", options: letters, clearable: true })));
    await focus(p, "#rxa-c");
    await p.keyboard.type("b");
    await p.keyboard.press("Enter");
    await pause(80);
    const picked = await submits(p);
    await press(p, "#rxa [data-combobox-clear]");
    await pause(80);
    const cleared = await submits(p) - picked;
    check(
      picked === 1 && cleared === 1,
      `autosubmit: a Combobox pick submits ${picked} times, its × ${cleared} (1, 1)`,
    );
    await put(p, autosubmit(Combobox({ id: "rxa-c", name: "c", options: letters, multi: true })));
    await focus(p, "#rxa-c");
    await p.keyboard.type("b");
    await p.keyboard.press("Enter");
    await pause(80);
    check(await submits(p) === 0, "autosubmit: a multi Combobox's pick submits the form");

    // J5: the first digit of two is no date and no time.
    await put(p, DatePicker({ id: "rxa-d", name: "d", today, value: "2026-12-25" }));
    await hear(p, "datepicker:change");
    await focus(p, "#rxa-d-day");
    await p.keyboard.type("15");
    const dates = await heard(p);
    check(
      j(dates) === j([{ value: "" }, { value: "2026-12-15" }]),
      `datepicker: day 25 typed over with 15 says ${j(dates)}`,
    );
    await hear(p, "datepicker:change");
    await focus(p, "#rxa-d-day");
    await p.keyboard.type("2");
    await focus(p, "#rxa-d-year");
    const left = await heard(p);
    check(
      j(left.at(-1)) === j({ value: "2026-12-02" }),
      `datepicker: a lone 2 left in the day is the 2nd (${j(left)})`,
    );
    await put(p, TimePicker({ id: "rxa-t", name: "t", value: "09:30" }));
    await hear(p, "timepicker:change");
    await focus(p, "#rxa-t-minute");
    await p.keyboard.type("45");
    const times = await heard(p);
    check(j(times) === j([{ value: "" }, { value: "09:45" }]), `timepicker: 30 typed over with 45 says ${j(times)}`);
    await hear(p, "timepicker:change");
    await focus(p, "#rxa-t");
    await focus(p, "#rxa-t-minute");
    await p.keyboard.type("4");
    await focus(p, "#rxa-t");
    const back = await heard(p);
    check(j(back.at(-1)) === j({ value: "09:04" }), `timepicker: a lone 4 left in the minutes is 04 (${j(back)})`);
    // The first digit of a correction brings no message of its own.
    await put(
      p,
      html`<form data-validate>${
        FormField({
          id: "rxa-d",
          label: "Due",
          control: (a) => DatePicker({ ...a, name: "d", today, value: "2026-12-25" }),
        })
      }<a href="#x" id="rxa-out">Out</a></form>`,
    );
    await focus(p, "#rxa-d-day");
    await focus(p, "#rxa-out"); // left once: the field is live
    await focus(p, "#rxa-d-day");
    await p.keyboard.type("1");
    const early = await p.evaluate(() => document.querySelector("#rxa .form-field__error")?.textContent ?? "");
    check(early === "", `datepicker: the first digit of a new day is reported: "${early}"`);

    // The filter bar waits until the picker is left, then submits once.
    for (
      const [what, field, part, next] of [
        ["date", DatePicker({ id: "rxa-d", name: "d", today, value: "2026-12-25" }), "#rxa-d-day", "#rxa-d-month"],
        ["time", TimePicker({ id: "rxa-d", name: "d", value: "09:30" }), "#rxa-d-minute", "#rxa-d"],
      ] as [string, Markup, string, string][]
    ) {
      await put(p, autosubmit(field));
      await focus(p, part);
      await p.keyboard.type("1");
      await focus(p, next);
      await pause(60);
      const inside = await submits(p);
      await focus(p, "#rxa-out");
      await pause(60);
      const out = await submits(p);
      await focus(p, part);
      await p.keyboard.type("2");
      await focus(p, "#rxa-out");
      await pause(60);
      check(
        inside === 0 && out === 1 && await submits(p) === 2,
        `autosubmit: a lone digit in a ${what} submits ${inside} times between its parts, ${out} once left, ${await submits(
          p,
        )} after a second one (0, 1, 2)`,
      );
    }

    // J11, J17: a colour that may be cleared and must be given.
    const colour = (form: "validate" | "plain") =>
      html`<form ${form === "validate" ? html`data-validate` : ""}>${
        FormField({
          id: "rxa-cp",
          label: "Label colour",
          required: true,
          control: (a) =>
            ColorPicker({ ...a, name: "cp", value: "#ff0000", clearable: true, requiredMessage: "Choose a colour." }),
        })
      }<button id="rxa-go">Go</button></form>`;
    for (const form of ["validate", "plain"] as const) {
      await put(p, colour(form));
      await hear(p, "color-picker:change");
      const shown = await p.$eval("#rxa [data-color-picker-clear]", (el) => !(el as HTMLElement).hidden).catch(() =>
        false
      );
      if (!shown) {
        fail("color-picker: clearable and required shows no ×");
        continue;
      }
      await press(p, "#rxa [data-color-picker-clear]");
      const alpha = await heard(p) as { alpha: unknown }[];
      await press(p, "#rxa-go");
      await pause(60);
      const read = () =>
        p.evaluate(() => ({
          invalid: document.querySelector("#rxa-cp")!.getAttribute("aria-invalid"),
          text: document.querySelector("#rxa .form-field__error")?.textContent ?? "",
        }));
      const empty = { ...await read(), sent: await submits(p) };
      await p.$eval("#rxa-cp-field", (el) => {
        (el as HTMLInputElement).value = "#00ff00";
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
      });
      await press(p, "#rxa-go");
      await pause(60);
      const given = { ...await read(), sent: await submits(p) };
      check(
        alpha.at(-1)?.alpha === null,
        `color-picker: a cleared colour's alpha is ${j(alpha.at(-1)?.alpha)}, not null`,
      );
      check(
        empty.invalid === "true" && empty.text === "Choose a colour." && empty.sent === 0 && given.invalid === null &&
          given.text === "" && given.sent === 1,
        `color-picker: an emptied required field in a ${form} form (${j({ empty, given })})`,
      );
    }

    // RV-CSS 2: a date-time the server refused is not red once corrected.
    const refused = (control: (a: { id: string }) => Markup) =>
      html`<form data-validate>${
        FormField({ id: "rxa-w", label: "Starts", error: "That slot is taken.", control })
      }<a href="#x" id="rxa-out">Out</a></form>`;
    const frames = (p: Page) =>
      p.evaluate(() => {
        const probe = document.createElement("i");
        probe.style.color = "var(--color-danger)";
        document.getElementById("rxa")!.append(probe);
        const danger = getComputedStyle(probe).color;
        probe.remove();
        return {
          red: [...document.querySelectorAll("#rxa .datepicker__field, #rxa .timepicker__field")].map((f) =>
            getComputedStyle(f).borderTopColor === danger
          ),
          marks: document.querySelectorAll("#rxa [data-validate-group] input:not([type=hidden])[aria-invalid]").length,
          text: document.querySelector("#rxa .form-field__error")?.textContent ?? "",
        };
      });
    const corrections: [string, string, string][] = [["date", "#rxa-w-date-day", "16"], ["time", "#rxa-w-time", "11"]];
    for (const [half, part, digits] of corrections) {
      await put(p, refused((a) => DateTimePicker({ ...a, name: "w", today, value: "2026-09-20T09:00:00Z" })));
      const before = await frames(p);
      await focus(p, part);
      await p.keyboard.type(digits);
      await focus(p, "#rxa-out");
      await pause(60);
      const after = await frames(p);
      check(
        j(before.red) === "[true,true]" && j(after.red) === "[false,false]" && after.marks === 0 && after.text === "",
        `datetimepicker: refused by the server, its ${half} corrected (${j({ before, after })})`,
      );
    }
    await put(p, refused((a) => TimePicker({ ...a, name: "w", value: "09:00" })));
    const wrong = await frames(p);
    await focus(p, "#rxa-w-minute");
    await p.keyboard.type("45");
    await pause(60);
    const right = await frames(p);
    check(
      j(wrong.red) === "[true]" && j(right.red) === "[false]" && right.text === "",
      `timepicker: refused by the server, its minutes corrected (${j({ wrong, right })})`,
    );

    // RV-CSS 5: two states at once look the same on every field.
    const kinds: [string, (state: { disabled?: boolean; readonly?: boolean }) => Markup, string][] = [
      ["Input", (s) => Input({ id: "rxa-f", name: "f", value: "x", invalid: true, ...s }), "#rxa-f"],
      [
        "DatePicker",
        (s) => DatePicker({ id: "rxa-f", name: "f", today, value: today, invalid: true, ...s }),
        "#rxa .datepicker__field",
      ],
      [
        "DatePicker week",
        (s) => DatePicker({ id: "rxa-f", name: "f", today, week: true, value: "2026-W40", invalid: true, ...s }),
        "#rxa .datepicker__trigger",
      ],
      [
        "InputGroup",
        (s) => Input({ id: "rxa-f", name: "f", value: "x", suffix: "kg", invalid: true, ...s }),
        "#rxa .input-group",
      ],
      [
        "NumberInput",
        (s) => Input({ id: "rxa-f", name: "f", type: "number", value: "3", invalid: true, ...s }),
        "#rxa .number-input",
      ],
      [
        "MonthPicker",
        (s) => MonthPicker({ id: "rxa-f", name: "f", today, value: "2026-09", invalid: true, ...s }),
        "#rxa .datepicker__trigger",
      ],
      [
        "TimePicker",
        (s) => TimePicker({ id: "rxa-f", name: "f", value: "09:30", invalid: true, ...s }),
        "#rxa .timepicker__field",
      ],
      ["ColorPicker", (s) => ColorPicker({ id: "rxa-f", name: "f", invalid: true, disabled: s.disabled }), "#rxa-f"],
      [
        "Combobox",
        (s) => Combobox({ id: "rxa-f", name: "f", options: letters, invalid: true, disabled: s.disabled }),
        "#rxa .combobox__field",
      ],
      [
        "Select",
        (s) => Select({ id: "rxa-f", name: "f", options: letters, invalid: true, disabled: s.disabled }),
        "#rxa .combobox__field",
      ],
    ];
    for (const state of ["disabled", "readonly"] as const) {
      const looks: Record<string, string> = {};
      for (const [name, make, frame] of kinds) {
        if (state === "readonly" && ["ColorPicker", "Combobox", "Select"].includes(name)) continue; // none has it
        await put(p, make({ [state]: true }));
        looks[name] = await p.$eval(frame, (el) => {
          const s = getComputedStyle(el);
          return `${s.borderTopColor} on ${s.backgroundColor}`;
        });
      }
      const odd = Object.entries(looks).filter(([, look]) => look !== looks.Input);
      check(odd.length === 0, `${state} and invalid: not the Input's frame (${looks.Input}): ${j(odd)}`);
    }

    // The wrapper's focus frame: an invalid Select and Combobox stay red, a valid one takes the ring's.
    for (const [name, make] of [["Select", Select], ["Combobox", Combobox]] as const) {
      const look = async (invalid: boolean) => {
        await put(p, make({ id: "rxa-f", name: "f", options: letters, invalid, openOn: "type" } as never));
        await p.keyboard.press("Tab");
        await focus(p, "#rxa-f");
        await pause(60);
        return await p.evaluate(() => {
          const s = getComputedStyle(document.querySelector("#rxa .combobox__field")!);
          const probe = document.createElement("i");
          probe.style.color = "var(--color-danger)";
          document.body.append(probe);
          const danger = getComputedStyle(probe).color;
          probe.remove();
          return { style: s.outlineStyle, ring: s.outlineColor === danger, border: s.borderTopColor === danger };
        });
      };
      const bad = await look(true);
      const good = await look(false);
      check(
        bad.style === "solid" && bad.ring && bad.border && good.style === "solid" && !good.ring && !good.border,
        `${name}: focused, invalid is ${j(bad)} and valid ${j(good)} (red ring and border; neither)`,
      );
    }

    // L1: every part of a date is as wide as its text plus the same air, digits and letters alike.
    const air = (p: Page) =>
      p.evaluate(() =>
        [...document.querySelectorAll<HTMLInputElement>("#rxa .datepicker__part, #rxa .timepicker__part")].map(
          (part) => {
            const s = getComputedStyle(part, part.value ? null : "::placeholder");
            const probe = document.createElement("span");
            probe.style.cssText = "position:absolute;white-space:pre";
            probe.style.font = getComputedStyle(part).font;
            probe.style.fontFamily = s.fontFamily;
            probe.style.fontVariantNumeric = getComputedStyle(part).fontVariantNumeric;
            probe.textContent = part.value || part.placeholder;
            document.body.append(probe);
            const text = probe.getBoundingClientRect().width;
            probe.remove();
            return Math.round((part.getBoundingClientRect().width - text) / 2 * 10) / 10;
          },
        )
      );
    const german = { dayPlaceholder: "TT", monthPlaceholder: "MM", yearPlaceholder: "JJJJ" };
    const written: [string, Markup][] = [
      ["14/09/2026", DatePicker({ id: "rxa-d", name: "d", value: "2026-09-14" })],
      ["12/11/2026, month first", DatePicker({ id: "rxa-d", name: "d", value: "2026-12-11", format: "mm/dd/yyyy" })],
      ["2026-12-25", DatePicker({ id: "rxa-d", name: "d", value: "2026-12-25", format: "yyyy-mm-dd" })],
      ["TT.MM.JJJJ", DatePicker({ id: "rxa-d", name: "d", format: "dd.mm.yyyy", labels: german })],
      ["DD/MM/YYYY", DatePicker({ id: "rxa-d", name: "d" })],
      ["11:41", TimePicker({ id: "rxa-d", name: "d", value: "11:41" })],
      ["--:--", TimePicker({ id: "rxa-d", name: "d" })],
    ];
    for (const [name, field] of written) {
      await put(p, field);
      const sides = await air(p);
      check(
        sides.length > 1 && Math.max(...sides) - Math.min(...sides) <= 0.8 && Math.min(...sides) > 0,
        `${name}: the room beside each part is uneven or gone (${j(sides)}px)`,
      );
    }

    // Otp: its own label goes to the first cell, not to the field out of sight.
    await put(p, Otp({ id: "rxa-o", name: "o", label: "Code" }));
    await p.click("#rxa .form-field__label");
    const cell = await p.evaluate(() => document.activeElement!.id);
    check(cell === "rxa-o-1", `otp: a click on the label focuses "${cell}", not the first cell`);

    // Skeleton: a title takes a width like a line of text; without one it keeps its own.
    await put(
      p,
      html`<div>${Skeleton({ variant: "title" })}${Skeleton({ variant: "title", width: "lg" })}${
        Skeleton({ variant: "text", width: "lg" })
      }</div>`,
    );
    const bones = await p.$$eval("#rxa .skeleton", (els) => els.map((el) => el.getBoundingClientRect().width));
    const parent = await p.$eval("#rxa > div", (el) => el.getBoundingClientRect().width);
    check(
      Math.abs(bones[0] - parent * 0.6) < 1 && bones[1] === bones[2],
      `skeleton: a title is ${bones[0]} of ${parent} wide, and ${bones[1]} at width lg, where a line is ${bones[2]}`,
    );

    // Dropzone: disabled, an upload cannot be removed either.
    await put(
      p,
      Dropzone({
        id: "rxa-z",
        name: "z",
        disabled: true,
        files: [{ name: "a.pdf", removeHref: "/x" }, { name: "b.pdf", progress: 40 }],
      }),
    );
    const removes = await p.$$eval(
      "#rxa .dropzone__remove",
      (els) => els.map((el) => (el as HTMLButtonElement).disabled),
    );
    check(removes.length === 2 && removes.every(Boolean), `dropzone: disabled, its Remove buttons are ${j(removes)}`);
  });

  // RV-CSS 6: at compact density a field is lower than the 44px its parts answer in; in the cells of a
  // table's rows, a pixel or two apart, a tap on one field's parts must not land in the next row's.
  await r3At(group, "data-table", { touch: true, width: 820, still: true }, async (p) => {
    const r = await p.evaluate(() => {
      document.documentElement.dataset.density = "compact";
      const parts = [
        ...document.querySelectorAll<HTMLElement>("#cat-dt-panels :is(.datepicker__part, .timepicker__part)"),
      ];
      const lost: string[] = [];
      for (const part of parts) {
        part.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
        const b = part.getBoundingClientRect();
        for (let y = b.top + 0.5; y < b.bottom; y++) {
          const hit = document.elementFromPoint(b.left + b.width / 2, y);
          if (hit?.closest("td") !== part.closest("td")) lost.push(`${part.id} at ${Math.round(y - b.top)}px`);
        }
      }
      return { parts: parts.length, height: parts[0]?.getBoundingClientRect().height, lost };
    });
    check(
      r.parts > 3 && r.lost.length === 0,
      `data-table (compact, touch): a date's or a time's parts answer over the next row's field (${j(r)})`,
    );
  });

  // The scan's row 1: with a mouse, each strip answers in 24px and is drawn 12px high.
  await r3At(group, "color-picker", { still: true }, async (p) => {
    await put(p, ColorPicker({ id: "rxa-cp", name: "cp", alpha: true, inline: true }));
    const strips = await p.$$eval("#rxa input[type=range]", (els) =>
      els.map((el) => {
        const s = getComputedStyle(el);
        const b = el.getBoundingClientRect();
        return {
          top: b.top,
          bottom: b.bottom,
          drawn: b.height - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom),
          clip: s.backgroundClip,
          hits: [b.top + 1, b.bottom - 1].every((y) => document.elementFromPoint(b.left + 60, y) === el),
        };
      }));
    check(
      strips.length === 2 &&
        strips.every((s) =>
          s.bottom - s.top === 24 && s.drawn === 12 && s.hits &&
          s.clip.split(",").every((c) => c.trim() === "content-box")
        ) && strips[1].top >= strips[0].bottom,
      `color-picker: the hue and alpha strips answer in 24px and are 12px high (${j(strips)})`,
    );
  });

  // The scan's rows 3 and 4: an editor nothing names, and a task list's boxes.
  await r3At(group, "editor", { still: true }, async (p) => {
    await put(
      p,
      html`${Editor({ id: "rxa-e1", name: "e1", placeholder: "Leave a comment…" })}${
        Editor({ id: "rxa-e2", name: "e2" })
      }${
        Editor({ id: "rxa-e3", name: "e3", placeholder: "Hint", ariaLabel: "Reply" })
      }<label for="rxa-e4">Summary</label>${Editor({ id: "rxa-e4", name: "e4", placeholder: "Hint" })}`,
    );
    const names = await Promise.all(
      ["#rxa-e1", "#rxa-e2", "#rxa-e3", "#rxa-e4"].map((s) =>
        p.$eval(s, (el) => el.getAttribute("aria-label") ?? (el as HTMLTextAreaElement).labels[0]?.textContent)
      ),
    );
    check(
      j(names) === j(["Leave a comment…", "Editor", "Reply", "Summary"]),
      `editor: Markdown fields are named ${j(names)} (the placeholder, the default, its own name, its label)`,
    );
    const list =
      '<ul class="task-list"><li><input type="checkbox"> Plan</li><li><input type="checkbox" checked> Ship</li></ul>';
    await put(p, Editor({ id: "rxa-e", name: "e", mode: "html", value: list }));
    const read = () =>
      p.$$eval("#rxa [data-editor-surface] input[type=checkbox]", (els) =>
        els.map((el) => {
          const b = el.getBoundingClientRect();
          return {
            w: b.width,
            h: b.height,
            top: b.top,
            bottom: b.bottom,
            drawn: getComputedStyle(el, "::before").width,
            tick: getComputedStyle(el, "::after").content,
            checked: (el as HTMLInputElement).checked,
            hits: document.elementFromPoint(b.left + 2, b.top + 2) === el,
          };
        }));
    const boxes = await read();
    await p.mouse.click(
      ...(await p.$eval("#rxa [data-editor-surface] input[type=checkbox]", (el) => {
        const b = el.getBoundingClientRect();
        return [b.left + 2, b.top + 2] as [number, number];
      })),
    );
    const ticked = await read();
    check(
      boxes.length === 2 && boxes.every((b) => b.w === 24 && b.h === 24 && b.drawn === "16px" && b.hits) &&
        boxes[1].top >= boxes[0].bottom - 0.5 && boxes[0].tick === "none" && boxes[1].tick !== "none" &&
        !boxes[0].checked && ticked[0].checked && ticked[0].tick !== "none" && ticked[0].top === boxes[0].top,
      `editor: a task's box is 16px in a 24px target, and its edge ticks it (${j({ boxes, ticked })})`,
    );
  });

  // RXB: data, navigation, overlays, layouts.
  // J3: rows to tick are not the field a dialog opens on, nor is one that needs a scroll (review's modal check).
  await r3At(group, "modal", {}, async (p) => {
    const on = await p.evaluate(() => {
      const ui = (globalThis as unknown as { uiDialog: { open(el: Element): void } }).uiDialog;
      const start = (body: string) => {
        const dialog = document.createElement("dialog");
        dialog.className = "modal";
        dialog.innerHTML = `<button type="button" id="x">x</button><div class="modal__body">${body}</div>`;
        document.body.append(dialog);
        ui.open(dialog);
        const id = document.activeElement?.id;
        dialog.remove();
        return id;
      };
      const table = '<div class="data-table"><input type="checkbox" id="all"></div>';
      return [start(table), start(`${table}<input id="after">`), start('<input type="checkbox" id="agree">')];
    });
    check(
      on.join() === "x,after,agree",
      `modal: a data table's checkboxes are not a dialog's first field (${on.join()}, expected x,after,agree)`,
    );
  });

  // Row 2: a sortable column seen as cards or tiles keeps its name for a screen reader (its link takes no focus: C-08).
  for (const [name, width] of [["data-table", 390], ["explorer", 390], ["explorer", 1280]] as const) {
    await r3At(group, name, { width }, async (p) => {
      if (width === 1280) {
        await p.$$eval(".explorer", (els) => els.forEach((el) => el.setAttribute("data-view", "grid")));
        await pause(100);
      }
      const cdp = await p.createCDPSession();
      const { nodes } = await cdp.send("Accessibility.getFullAXTree");
      const heads = nodes.filter((n) => n.role?.value === "columnheader");
      const blank = heads.filter((n) => !String(n.name?.value ?? "").trim()).length;
      const links = await p.$$eval(
        ":is(.data-table--cards, .explorer) .data-table__sort",
        (els) => els.filter((el) => getComputedStyle(el).visibility === "hidden").length,
      );
      check(
        heads.length > 0 && links > 0 && blank === 0,
        `${name} (${width}): ${blank} of ${heads.length} column headers have no name for a screen reader (${links} hidden sort links)`,
      );
    });
  }

  // RV-CSS 3: what only a pointer can use stays off paper.
  for (
    const [name, sel] of [
      ["kanban", ".kanban__move"],
      ["sortable", ".sortable__moves, .sortable__handle"],
      ["card-grid", ".sortable__moves, .sortable__handle"],
    ]
  ) {
    await r3At(group, name, { print: true }, async (p) => {
      const n = await p.$$eval(
        `${catalogue} :is(${sel})`,
        (els) => [els.length, els.filter((el) => el.getClientRects().length).length],
      );
      check(n[0]! > 0 && n[1] === 0, `${name}: ${n[1]} of ${n[0]} move controls reach paper (styles/print.css)`);
    });
  }

  // RV-CSS 4: on touch the ⋮ ends where the card's title does.
  for (const [width, rtl] of [[390, false], [820, false], [820, true]] as const) {
    await r3At(group, "kanban", { width, rtl, touch: true }, async (p) => {
      const r = await p.evaluate((rtl) => {
        const cards = [...document.querySelectorAll(".kanban__card--menu")].filter((c) => c.getClientRects().length);
        return {
          n: cards.length,
          over: Math.max(...cards.map((card) => {
            const button = card.querySelector(".kanban__move > button")!;
            const b = button.getBoundingClientRect();
            const half = parseFloat(getComputedStyle(button, "::before").width) / 2;
            const t = card.firstElementChild!.getBoundingClientRect();
            const middle = b.left + b.width / 2;
            return rtl ? middle + half - t.left : t.right - (middle - half);
          })),
        };
      }, rtl);
      check(
        r.n > 0 && r.over <= 0.5,
        `kanban (${width}${rtl ? ", rtl" : ""}): the ⋮'s press area covers ${r.over}px of a card's title`,
      );
    });
  }

  // RV-CSS 7: a disabled row is grey all over in a contrast theme.
  await r3At(group, "tree", {}, async (p) => {
    const cdp = await p.createCDPSession();
    await cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "forced-colors", value: "active" }] });
    const colours = await p.evaluate(() => {
      const probe = document.createElement("i");
      probe.style.color = "GrayText";
      document.body.append(probe);
      const grey = getComputedStyle(probe).color;
      probe.remove();
      return [...document.querySelectorAll(".tree__item--disabled > .tree__row")].flatMap((row) =>
        [row, ...row.querySelectorAll(".tree__icon, .tree__badge")].map((el) =>
          getComputedStyle(el).color === grey ? "" : el.className
        )
      );
    });
    check(
      colours.length > 2 && !colours.some(Boolean),
      `tree: not GrayText in a disabled row under forced colours: ${colours.filter(Boolean).join(", ")}`,
    );
  });

  // L3: an arrow with nowhere to go is fainter than its neighbour, at both ends and after a move.
  for (const scheme of ["light", "dark"] as const) {
    await r3At(group, "sortable", { scheme }, async (p) => {
      const faint = () =>
        p.$$eval(
          "#cat-sortable-list [data-sortable-move]",
          (els) => els.map((el) => [(el as HTMLButtonElement).disabled, Number(getComputedStyle(el).opacity) < 0.8]),
        );
      const before = await faint();
      await p.$eval("#cat-sortable-list [data-sortable-move=down]", (el) => (el as HTMLElement).click());
      await pause(400);
      const after = await faint();
      check(
        [before, after].every((l) => l.filter(([off]) => off).length === 2 && l.every(([off, dim]) => off === dim)),
        `sortable (${scheme}): a move button that is off does not look it (${JSON.stringify({ before, after })})`,
      );
    });
  }

  // L2: SidebarLayout({ side: "end" }): the drawer hangs from the end side, and is swiped shut towards it.
  for (const [side, rtl] of [["start", false], ["end", false], ["start", true], ["end", true]] as const) {
    await r3Page(group, "navigation", "frames/sidebar.html", { width: 390, height: 800, touch: true }, async (p) => {
      const right = (side === "end") !== rtl;
      const where = `sidebar layout, side ${side}${rtl ? ", rtl" : ""}`;
      await p.evaluate(
        (end, rtl) => {
          document.documentElement.dir = rtl ? "rtl" : "ltr";
          document.querySelector(".layout--sidebar")!.classList.toggle("layout--sidebar-end", end);
        },
        side === "end",
        rtl,
      );
      const box = () =>
        p.$eval(".layout__body > .sidebar", (el) => {
          const r = el.getBoundingClientRect();
          const s = getComputedStyle(el);
          return {
            left: r.left,
            right: r.right,
            shown: s.visibility === "visible",
            open: el.classList.contains("is-open"),
          };
        });
      const shut = await box();
      check(
        !shut.shown && (right ? shut.left >= 390 : shut.right <= 0),
        `${where}: the closed drawer waits on the wrong side (${JSON.stringify(shut)})`,
      );
      await p.click(".layout__drawer-toggle");
      await pause(600);
      const open = await box();
      check(
        open.shown && (right ? Math.abs(open.right - 390) < 1 && open.left > 40 : Math.abs(open.left) < 1),
        `${where}: the open drawer is on the wrong side (${JSON.stringify(open)})`,
      );
      // Away from its edge it stays; towards it, it closes.
      const swipe = async (dx: number) => {
        const x = (open.left + open.right) / 2;
        await p.mouse.move(x, 700);
        await p.mouse.down();
        await p.mouse.move(x + dx, 700, { steps: 8 });
        await p.mouse.up();
        await pause(600);
        return (await box()).open;
      };
      const away = await swipe(right ? -110 : 110);
      const towards = away && await swipe(right ? 110 : -110);
      check(
        away && !towards,
        `${where}: a swipe towards its edge should close the drawer, one away from it not (${away}, ${towards})`,
      );
    });
  }

  // A toggle that asks for the fade gets it on a page that wipes.
  await r3At(group, "theme-toggle", {}, async (p) => {
    const wiped = await p.evaluate(async () => {
      document.documentElement.setAttribute("data-theme-transition", "wipe");
      let calls = 0;
      const start = document.startViewTransition.bind(document);
      document.startViewTransition = ((run: () => void) => (calls++, start(run))) as typeof start;
      const press = async (id: string) => {
        calls = 0;
        document.getElementById(id)!.click();
        await new Promise((done) => setTimeout(done, 900));
        return calls;
      };
      return [await press("cat-theme-toggle-fade"), await press("cat-theme-toggle-icon")];
    });
    check(
      wiped.join() === "0,1",
      `theme-toggle: on a page that wipes, transition "fade" must fade and a plain toggle wipe (${wiped.join()})`,
    );
  });

  // A page whose region has an id of its own still shows what names none.
  await r3At(group, "toast", {}, async (p) => {
    const shown = await p.evaluate(async () => {
      const region = document.getElementById("toast-region")!;
      document.querySelectorAll(".toast-region").forEach((el) => el !== region && el.remove());
      region.id = "my-toasts";
      const add = (markup: string) => {
        const box = document.createElement("div");
        box.innerHTML = markup;
        document.body.append(box);
        return box;
      };
      const toast = (text: string) => `<div class="toast"><div class="toast__body">${text}</div></div>`;
      const box = add(
        `<template id="rxb-t">${toast("opened")}</template><template data-toast-on="rxb:done">${
          toast("heard")
        }</template>
        <button type="button" data-toast-open="#rxb-t"></button>
        <ul><li><form data-undo="#rxb-u" data-action="?x" method="post"><button>Delete</button></form></li></ul>
        <template id="rxb-u">${toast("undo<button data-undo-restore></button>")}</template>`,
      );
      await new Promise((done) => setTimeout(done, 100));
      (box.querySelector("[data-toast-open]") as HTMLElement).click();
      document.dispatchEvent(new CustomEvent("rxb:done"));
      // deno-lint-ignore no-explicit-any
      (globalThis as any).rapid ??= { swap: () => Promise.resolve(true) };
      box.querySelector("form")!.requestSubmit();
      await new Promise((done) => setTimeout(done, 100));
      const said = [...region.querySelectorAll(".toast__body")].map((el) => el.textContent).join();
      // Taken back, so no delete is left to send as the page goes.
      region.querySelector<HTMLElement>("[data-undo-restore]")?.click();
      return said;
    });
    check(
      shown === "opened,heard,undo",
      `toast: with a region of another id, toasts that name no region are lost (shown: ${shown || "none"})`,
    );
  });

  // The time field in a table cell says its name.
  await r3At(group, "data-table", {}, async (p) => {
    const named = await p.$eval(
      "#cat-dt-panel-timepicker",
      (el) => (el.closest(".timepicker") ?? el).outerHTML.includes("A time in a cell"),
    );
    check(named, "data-table: the time field in a cell has no name (ariaLabel, not attrs)");
  });
}
