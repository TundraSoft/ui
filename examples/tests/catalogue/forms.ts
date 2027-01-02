/// <reference lib="dom" />
/**
 * Forms as a whole: validation, errors, stored values, guards, and the words fields print.
 */
import type { Page } from "puppeteer-core";
import { addAxe, type AxeViolation, browser, check, entries, fail, fileOf, pause, r3At, root } from "./harness.ts";

/**
 * Built-in text as labels, and markup that is drawn once (2026-12-02).
 * What a script writes it words from the markup: a date picker's month
 * names, word order and placeholders, a combobox's token wording and
 * match count, a counter. A day cell and a token are clones of the empty
 * one the template rendered into a `<template>`. Month names follow the
 * page's language only while they are the untouched English ones on a
 * page that declares another language.
 */
export async function labelsAndTemplates(group: string): Promise<void> {
  if (group !== "forms") return;
  const open = async (name: string, before?: () => void) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width: 1280, height: 900 });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (labels): pageerror: ${e}`));
    if (before) await p.evaluateOnNewDocument(before);
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };
  const say = (value: unknown) => JSON.stringify(value);

  /* ------------------------------------------------------ DatePicker */
  const dp = await open("datepicker");
  // A month the script draws is made of clones of the template's cell.
  const drawn = await dp.evaluate(() => {
    const picker = document.getElementById("cat-dp-1")!;
    const blank = picker.querySelector<HTMLTemplateElement>("template[data-datepicker-day]")?.content
      .querySelector("[data-day]");
    blank?.setAttribute("data-probe", "");
    picker.querySelector<HTMLElement>('[data-nav="next"]')!.click();
    const cells = [
      ...picker.querySelectorAll<HTMLButtonElement>(
        ".datepicker__days > .datepicker__row > .datepicker__cell > [data-day]",
      ),
    ];
    return {
      template: !!blank,
      cells: cells.length,
      cloned: cells.filter((c) => c.hasAttribute("data-probe") && c.type === "button" && c.matches(".datepicker__day"))
        .length,
      heading: picker.querySelector(".datepicker__month")!.textContent,
      first: picker.querySelector('[data-day="2026-10-01"]')?.getAttribute("aria-label"),
      outside: picker.querySelectorAll(".datepicker__day--outside").length,
    };
  });
  check(
    drawn.template && drawn.cells === 35 && drawn.cloned === 35 && drawn.heading === "October 2026" &&
      drawn.first === "1 October 2026" && drawn.outside === 4,
    `forms: DatePicker must draw a month from the template's day cell (${say(drawn)})`,
  );
  // The names, the word order and the messages are the root's labels.
  const worded = await dp.evaluate(() => {
    const picker = document.getElementById("cat-dp-1")!;
    const list = (prefix: string) => Array.from({ length: 12 }, (_, i) => `${prefix}${i + 1}`).join("|");
    picker.setAttribute("data-datepicker-fixed-names", "");
    picker.setAttribute("data-label-months", list("M"));
    picker.setAttribute("data-label-months-short", list("m"));
    picker.setAttribute("data-label-day", "{month}/{day}/{year}");
    picker.setAttribute("data-label-date", "{year} {month} {day}");
    picker.setAttribute("data-label-heading", "{year}: {month}");
    picker.querySelector<HTMLElement>('[data-nav="next"]')!.click();
    const heading = picker.querySelector(".datepicker__month")!.textContent;
    const day = picker.querySelector<HTMLElement>('[data-day="2026-11-05"]')!;
    const name = day.getAttribute("aria-label");
    day.click();
    const month = picker.querySelector('[data-datepicker-part="month"]')!.getAttribute("aria-valuetext");
    picker.setAttribute("data-datepicker-min", "2026-11-06");
    picker.setAttribute("data-label-min", "Pas avant {min}");
    picker.dispatchEvent(new CustomEvent("datepicker:refresh", { bubbles: true }));
    const early = picker.querySelector<HTMLInputElement>("[data-datepicker-part]")!.validationMessage;
    return { heading, name, month, early };
  });
  check(
    worded.heading === "2026: M11" && worded.name === "M11/5/2026" && worded.month === "11, M11" &&
      worded.early === "Pas avant 2026 m11 6",
    `forms: DatePicker must word what it writes from its data-label-* (${say(worded)})`,
  );
  const ranged = await dp.evaluate(() => {
    const picker = document.getElementById("cat-dp-2")!;
    picker.setAttribute("data-datepicker-required", "");
    picker.setAttribute("data-label-end-missing", "Fin ?");
    picker.querySelector<HTMLElement>('[data-day="2026-09-10"]')!.click();
    return picker.querySelector<HTMLInputElement>("[data-datepicker-part]")!.validationMessage;
  });
  check(ranged === "Fin ?", `forms: a range's missing end must use data-label-end-missing (${ranged})`);
  // Week mode: the row is a clone too, its number cell first.
  const weekly = await dp.evaluate(() => {
    const picker = document.getElementById("cat-dp-week")!;
    picker.querySelector<HTMLTemplateElement>("template[data-datepicker-week]")?.content.querySelector("[data-week]")
      ?.setAttribute("data-probe", "");
    picker.querySelector<HTMLElement>('[data-nav="next"]')!.click();
    const rows = [...picker.querySelectorAll<HTMLElement>(".datepicker__days > [data-week]")];
    return {
      rows: rows.length,
      cloned: rows.filter((r) => r.hasAttribute("data-probe")).length,
      shape: rows.every((r) =>
        r.firstElementChild?.matches(".datepicker__weeknumber[aria-hidden]") &&
        r.querySelectorAll("button[data-day]").length === 7 && /^\d+$/.test(r.firstElementChild.textContent ?? "")
      ),
      name: picker.querySelector('[data-day="2027-01-01"]')?.getAttribute("aria-label"),
    };
  });
  check(
    weekly.rows === 5 && weekly.cloned === 5 && weekly.shape && weekly.name === "1 January 2027, Week 53, 2026",
    `forms: week mode must draw its rows from the template's row (${say(weekly)})`,
  );
  await dp.close();

  // A page in another language: the untouched names follow it (Intl), on
  // load and from then on; names that were set stay. An English page keeps
  // the template's names whatever Intl would say ("Sep", not en-GB's "Sept").
  const asFrench = () => {
    new MutationObserver((_, observer) => {
      if (!document.documentElement) return;
      document.documentElement.lang = "fr";
      observer.disconnect();
    }).observe(document, { childList: true });
  };
  const fr = await open("datepicker", asFrench);
  const french = await fr.evaluate(() => {
    const format = (options: Intl.DateTimeFormatOptions, at: number) =>
      new Intl.DateTimeFormat("fr", { timeZone: "UTC", ...options }).format(at);
    const picker = document.getElementById("cat-dp-1")!;
    const read = () => ({
      heading: picker.querySelector(".datepicker__month")!.textContent,
      month: picker.querySelector('[data-datepicker-part="month"]')!.getAttribute("aria-valuetext"),
      day: picker.querySelector('[data-day="2026-09-14"]')?.getAttribute("aria-label"),
      weekdays: [...picker.querySelectorAll(".datepicker__weekday")].map((el) => el.textContent).join(""),
    });
    const loaded = read();
    // Names set by the template are kept whatever the language.
    picker.setAttribute("data-datepicker-fixed-names", "");
    picker.querySelector<HTMLElement>('[data-nav="next"]')!.click();
    const fixed = picker.querySelector(".datepicker__month")!.textContent;
    return {
      lang: document.documentElement.lang,
      loaded,
      fixed,
      expected: {
        heading: format({ month: "long", year: "numeric" }, Date.UTC(2026, 8, 15)),
        month: `9, ${format({ month: "long" }, Date.UTC(2026, 8, 14))}`,
        day: format({ day: "numeric", month: "long", year: "numeric" }, Date.UTC(2026, 8, 14)),
        weekdays: Array.from({ length: 7 }, (_, i) => format({ weekday: "narrow" }, Date.UTC(2001, 0, 1 + i))).join(""),
      },
    };
  });
  check(
    french.lang === "fr" && french.expected.heading !== "September 2026" &&
      say(french.loaded) === say(french.expected) && french.fixed === "October 2026",
    `forms: DatePicker names must follow the page's language until they are set (${say(french)})`,
  );
  await fr.close();
  const gb = await open("datepicker", () => {
    new MutationObserver((_, observer) => {
      if (!document.documentElement) return;
      document.documentElement.lang = "en-GB";
      observer.disconnect();
    }).observe(document, { childList: true });
  });
  const british = await gb.evaluate(() => {
    const picker = document.getElementById("cat-dp-1")!;
    const said = () => {
      picker.setAttribute("data-datepicker-min", "2026-09-21");
      picker.dispatchEvent(new CustomEvent("datepicker:refresh", { bubbles: true }));
      const text = picker.querySelector<HTMLInputElement>("[data-datepicker-part]")!.validationMessage;
      picker.removeAttribute("data-datepicker-min");
      picker.dispatchEvent(new CustomEvent("datepicker:refresh", { bubbles: true }));
      return text;
    };
    const before = said();
    picker.querySelector<HTMLElement>('[data-day="2026-09-20"]')!.click();
    return {
      lang: document.documentElement.lang,
      before,
      after: [...picker.querySelectorAll<HTMLInputElement>("[data-datepicker-part]")].map((el) => el.value).join("/"),
      heading: picker.querySelector(".datepicker__month")!.textContent,
    };
  });
  check(
    british.lang === "en-GB" && british.before === "Pick 21 Sep 2026 or later." && british.after === "20/09/2026" &&
      british.heading === "September 2026",
    `forms: an English page keeps the template's month names (${say(british)})`,
  );
  await gb.close();

  /* ------------------------------------------- Combobox, tag fields */
  const cb = await open("combobox");
  const token = await cb.evaluate(async () => {
    const field = document.getElementById("cat-cb-3")!.closest<HTMLElement>("[data-combobox]")!;
    const input = field.querySelector<HTMLInputElement>("[role=combobox]")!;
    const blank = field.querySelector<HTMLTemplateElement>("template[data-combobox-token]")?.content
      .querySelector(".combobox__token");
    blank?.setAttribute("data-probe", "");
    const before = field.querySelectorAll(".combobox__field .combobox__token").length;
    const rendered = field.querySelector(".combobox__field .combobox__token");
    field.setAttribute("data-label-remove", "Retirer {label}");
    input.focus();
    await new Promise((r) => setTimeout(r, 300));
    const option = [...field.querySelectorAll<HTMLElement>('[role="option"]')].find((o) =>
      o.getAttribute("aria-selected") === "false" && !o.hidden && o.getAttribute("aria-disabled") !== "true"
    )!;
    const label = option.querySelector(".combobox__option-label")!.textContent!.trim();
    const value = option.getAttribute("data-value");
    option.click();
    const tokens = [...field.querySelectorAll<HTMLElement>(".combobox__field .combobox__token")];
    const made = tokens[tokens.length - 1];
    const shape = (el: Element | null | undefined) =>
      el ? [...el.children].map((c) => `${c.tagName}.${c.className}:${c.getAttribute("type") ?? ""}`).join(" ") : "";
    return {
      template: !!blank,
      added: tokens.length - before,
      cloned: made.hasAttribute("data-probe"),
      text: made.textContent!.trim() === label,
      remove: made.querySelector("button")?.getAttribute("aria-label") === `Retirer ${label}`,
      icon: !!made.querySelector("button > svg"),
      posts: made.querySelector<HTMLInputElement>("input[type=hidden]")?.value === value &&
        made.querySelector<HTMLInputElement>("input[type=hidden]")?.name === "three",
      twin: made.querySelectorAll("input").length,
      same: shape(made) === shape(rendered),
    };
  });
  check(
    token.template && token.added === 1 && token.cloned && token.text && token.remove && token.icon && token.posts &&
      token.twin === 1 && token.same,
    `forms: a picked token must be a clone of the template's, worded by data-label-remove (${say(token)})`,
  );
  // The hint bar's count is worded by the count's own labels.
  const counted = await cb.evaluate(async () => {
    const field = document.getElementById("cat-cb-1")!.closest<HTMLElement>("[data-combobox]")!;
    const input = field.querySelector<HTMLInputElement>("[role=combobox]")!;
    const count = field.querySelector<HTMLElement>(".combobox__count")!;
    const first = field.querySelector('[role="option"] .combobox__option-label')!.textContent!.trim();
    count.setAttribute("data-label-match-one", "{n} résultat");
    count.setAttribute("data-label-match-other", "{n} résultats");
    const type = async (text: string) => {
      input.focus();
      input.value = text;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      await new Promise((r) => setTimeout(r, 400));
      return count.textContent;
    };
    return { none: await type("zzzz"), one: await type(first) };
  });
  check(
    counted.none === "0 résultats" && counted.one === "1 résultat",
    `forms: the combobox count must use data-label-match-one / -other (${say(counted)})`,
  );
  const tag = await cb.evaluate(async () => {
    const field = document.getElementById("cat-tags")!.closest<HTMLElement>("[data-combobox]")!;
    const input = field.querySelector<HTMLInputElement>("[data-combobox-entry]")!;
    const blank = field.querySelector<HTMLTemplateElement>("template[data-combobox-token]")?.content
      .querySelector(".combobox__token");
    blank?.setAttribute("data-probe", "");
    const before = field.querySelectorAll(".combobox__field .combobox__token").length;
    input.focus();
    input.value = "labelled";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    await new Promise((r) => setTimeout(r, 200));
    const tokens = [...field.querySelectorAll<HTMLElement>(".combobox__field .combobox__token")];
    const made = tokens[tokens.length - 1];
    return {
      template: !!blank,
      added: tokens.length - before,
      cloned: !!made?.hasAttribute("data-probe"),
      text: made?.textContent?.trim(),
      remove: made?.querySelector("button")?.getAttribute("aria-label"),
      inputs: made?.querySelectorAll("input").length,
      value: made?.querySelector<HTMLInputElement>("input[type=hidden]")?.value,
    };
  });
  check(
    tag.template && tag.added === 1 && tag.cloned && tag.text === "labelled" && tag.remove === "Remove labelled" &&
      tag.inputs === 1 && tag.value === "labelled",
    `forms: a typed tag must be a clone of the template's token (${say(tag)})`,
  );
  await cb.close();

  /* ----------------------------------------------------------- Input */
  const field = await open("input");
  const counter = await field.evaluate(() => {
    const control = document.getElementById("cat-cnt-1") as HTMLInputElement;
    const live = document.querySelector<HTMLElement>('[data-counter-for="cat-cnt-1"]')!;
    const type = (text: string) => {
      control.value = text;
      control.dispatchEvent(new Event("input", { bubbles: true }));
      return live.textContent;
    };
    const plain = type("abc");
    live.setAttribute("data-label-counter", "{n} sur {max}");
    return { plain, worded: type("abcd") };
  });
  check(
    counter.plain === "3 / 40" && counter.worded === "4 sur 40",
    `forms: the counter must be worded by data-label-counter (${say(counter)})`,
  );
  await field.close();
}

/**
 * Round 5, forms and behaviours (downstream UI-05, UI-12, UI-22, UI-24, UI-26,
 * UI-27, UI-28, UI-34, UI-37): a combobox drops text that picked nothing,
 * a FormField's label names the no-script native controls, the save bar's
 * Cancel link, filter groups, show-by-value panels, the print button, and
 * the pricing table's yearly line and level heads.
 */
export async function round5Forms(group: string): Promise<void> {
  const groupOf = (name: string) => entries.find((e) => e.name === name)?.group;
  type Open = { width?: number; js?: boolean; print?: boolean };
  const at = async (name: string, opts: Open, measure: (p: Page) => Promise<void>) => {
    if (groupOf(name) !== group) return;
    const p = await browser.newPage();
    await p.emulateMediaFeatures([
      { name: "prefers-reduced-motion", value: "reduce" },
      { name: "prefers-color-scheme", value: "light" },
    ]);
    await p.setViewport({ width: opts.width ?? 1280, height: 900 });
    if (opts.js === false) await p.setJavaScriptEnabled(false);
    p.on("pageerror", (e) => fail(`${fileOf(name)} (round 5 forms): pageerror: ${e}`));
    p.on("dialog", (d) => d.accept());
    await p.evaluateOnNewDocument(() => {
      try {
        localStorage.clear();
      } catch { /* about:blank */ }
    });
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    await p.bringToFront();
    if (opts.print) await p.emulateMediaType("print");
    await measure(p).catch((e) => fail(`${group}: round 5 forms, ${name} threw: ${e}`));
    await p.close();
  };
  const field = (p: Page, id: string) =>
    p.$eval(`#${id}`, (input) => {
      const root = input.closest("[data-combobox]")!;
      return {
        text: (input as HTMLInputElement).value,
        value: root.querySelector<HTMLInputElement>("[data-combobox-value]")?.value ?? null,
        tokens: root.querySelectorAll(".combobox__field .combobox__token").length,
      };
    });
  const typeIn = async (p: Page, id: string, text: string) => {
    await p.$eval(`#${id}`, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await p.click(`#${id}`);
    // Backspace on an empty multi field would take its last token.
    if (await p.$eval(`#${id}`, (el) => ((el as HTMLInputElement).select(), (el as HTMLInputElement).value !== ""))) {
      await p.keyboard.press("Backspace");
    }
    if (text) await p.keyboard.type(text);
  };

  // UI-05: text that picked nothing does not stay once focus leaves.
  await at("combobox", {}, async (p) => {
    await typeIn(p, "cat-cb-1", "Gra");
    await p.keyboard.press("Enter");
    let f = await field(p, "cat-cb-1");
    check(
      f.text === "Grace" && f.value === "g",
      `UI-05: the single combobox did not pick Grace (${JSON.stringify(f)})`,
    );
    await typeIn(p, "cat-cb-1", "xyz");
    await p.keyboard.press("Tab");
    f = await field(p, "cat-cb-1");
    check(
      f.text === "Grace" && f.value === "g",
      `UI-05: a single combobox should put back its pick when typed text picked nothing and Tab left (${
        JSON.stringify(f)
      })`,
    );
    // A press on something that takes no focus.
    await typeIn(p, "cat-cb-1", "qqq");
    await p.mouse.click(5, 450);
    f = await field(p, "cat-cb-1");
    check(
      f.text === "Grace" && f.value === "g",
      `UI-05: a single combobox should put back its pick after a click elsewhere (${JSON.stringify(f)})`,
    );
    // The exact label of an option is that option.
    await typeIn(p, "cat-cb-1", "ada");
    await p.keyboard.press("Tab");
    f = await field(p, "cat-cb-1");
    check(
      f.text === "Ada" && f.value === "a",
      `UI-05: typed text equal to a label should pick it (${JSON.stringify(f)})`,
    );
    // Emptied on purpose: empty stays empty, and later junk empties too.
    await typeIn(p, "cat-cb-1", "");
    await p.keyboard.press("Tab");
    await typeIn(p, "cat-cb-1", "nope");
    await p.keyboard.press("Tab");
    f = await field(p, "cat-cb-1");
    check(f.text === "" && f.value === "", `UI-05: a cleared single combobox should stay empty (${JSON.stringify(f)})`);
    // Multi, not creatable: the text box empties; the tokens stay.
    await typeIn(p, "cat-cb-3", "zz");
    await p.keyboard.press("Tab");
    f = await field(p, "cat-cb-3");
    check(
      f.text === "" && f.tokens === 2,
      `UI-05: a multi combobox should empty its text on Tab (${JSON.stringify(f)})`,
    );
    await typeIn(p, "cat-cb-3", "zz");
    await p.mouse.click(5, 450);
    f = await field(p, "cat-cb-3");
    check(
      f.text === "" && f.tokens === 2,
      `UI-05: a multi combobox should empty its text on a click elsewhere (${JSON.stringify(f)})`,
    );
  });

  // UI-12 / UI-34: without the script, the label names the native controls.
  await at("form-field", { js: false }, async (p) => {
    // The page as a no-script visitor has it; scripts back on only to run axe.
    await p.setJavaScriptEnabled(true);
    await addAxe(p);
    const found = await p.evaluate(async () => {
      // deno-lint-ignore no-explicit-any
      const axe = (globalThis as any).axe;
      const result = await axe.run("#cat-ff-natives", {
        preload: false,
        runOnly: { type: "rule", values: ["select-name", "label", "aria-input-field-name"] },
        resultTypes: ["violations"],
      });
      return (result.violations as AxeViolation[]).map((v) =>
        `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`
      );
    });
    check(found.length === 0, `UI-12: axe finds unnamed native controls with scripting off: ${found.join(" | ")}`);
    const cdp = await p.createCDPSession();
    await cdp.send("DOM.enable");
    await cdp.send("Accessibility.enable");
    const { root: doc } = await cdp.send("DOM.getDocument");
    const nameOf = async (selector: string) => {
      const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: doc.nodeId, selector });
      const { nodes } = await cdp.send("Accessibility.getPartialAXTree", { nodeId, fetchRelatives: false });
      return String(nodes[0]?.name?.value ?? "");
    };
    const names = {
      select: await nameOf("#cat-ff-nat-select-native"),
      time: await nameOf("#cat-ff-nat-time-value"),
      date: await nameOf("#cat-ff-nat-date-value"),
      dtTime: await nameOf("#cat-ff-nat-dt-time-value"),
    };
    check(
      names.select === "Rule location" && names.time === "Send at" && names.date === "Starts on" &&
        names.dtTime === "Publish",
      `UI-12: the no-script native controls should be named by their field's label (${JSON.stringify(names)})`,
    );
    const described = await p.$eval("#cat-ff-nat-select-native", (el) => el.getAttribute("aria-describedby"));
    check(
      described === "cat-ff-nat-select-help",
      `UI-34: the native select should be described by the help (${described})`,
    );
  });
  await at("form-field", {}, async (p) => {
    const button = await p.$eval("#cat-ff-nat-select", (el) => el.getAttribute("aria-describedby"));
    check(
      button === "cat-ff-nat-select-help",
      `UI-34: the Select's button should be described by the help (${button})`,
    );
  });

  // UI-24, UI-26, UI-27 on the Form page.
  await at("form", {}, async (p) => {
    // The save bar's Cancel link: no Discard, and following it clears the unsaved mark.
    await p.$eval("#cat-form-savebar-cancel-name", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await p.click("#cat-form-savebar-cancel-name");
    await p.keyboard.type(" Lovelace");
    const bar = await p.$eval("#cat-form-savebar-cancel", (form) => ({
      dirty: form.hasAttribute("data-dirty"),
      reset: !!form.querySelector("[data-form-savebar] [type=reset]"),
      cancel: form.querySelector("[data-form-savebar-cancel]")?.getAttribute("href") ?? null,
    }));
    check(
      bar.dirty && !bar.reset && bar.cancel === "#cat-form",
      `UI-24: the save bar should show a Cancel link instead of Discard (${JSON.stringify(bar)})`,
    );
    // A real press: it moves focus off the field first (its `change` lands
    // before the click), as it does for a person.
    // Once the bar has finished coming in (a moving target takes the press on the bar).
    await p.waitForFunction(
      () =>
        !document.querySelector("#cat-form-savebar-cancel [data-form-savebar]")!.getAnimations({ subtree: true })
          .length,
      { timeout: 3000 },
    );
    await p.click("#cat-form-savebar-cancel [data-form-savebar-cancel]");
    check(
      !(await p.$eval("#cat-form-savebar-cancel", (f) => f.hasAttribute("data-dirty"))),
      "UI-24: following Cancel should clear the unsaved mark, so leaving does not ask",
    );

    // UI-26: a filter group goes when none of its items matches.
    await p.evaluate(() => {
      const host = document.createElement("div");
      host.id = "r5-filter";
      host.setAttribute("data-filter-scope", "");
      host.innerHTML = `<input type="search" data-table-search aria-label="Search">
        <section data-filter-group id="r5-g1"><h3>Billing</h3><p data-filter-item>Refunds</p><p data-filter-item>Invoices</p></section>
        <section data-filter-group id="r5-g2"><h3>Links</h3><p data-filter-item>Custom domains</p></section>`;
      document.getElementById("main-content")!.append(host);
    });
    const search = async (text: string) =>
      await p.$eval("#r5-filter input", (input, text) => {
        (input as HTMLInputElement).value = text;
        input.dispatchEvent(new Event("input", { bubbles: true }));
        return ["r5-g1", "r5-g2"].map((id) => document.getElementById(id)!.hidden);
      }, text);
    const one = await search("domain");
    const none = await search("zzz");
    const all = await search("");
    check(
      JSON.stringify([one, none, all]) === JSON.stringify([[true, false], [true, true], [false, false]]),
      `UI-26: a [data-filter-group] should hide while none of its items is visible (domain/zzz/none: ${
        JSON.stringify([one, none, all])
      })`,
    );

    // The filter says its count half a second after the last search: heard and wiped here, so that it is not taken
    // for something the panels below said.
    await p.waitForFunction(
      () => [...document.querySelectorAll("[data-ui-announcer]")].some((el) => /result/i.test(el.textContent ?? "")),
      { polling: 50, timeout: 5000 },
    );
    await p.$$eval("[data-ui-announcer]", (els) => els.forEach((el) => el.textContent = ""));
    // UI-27: show by value.
    const state = () =>
      p.evaluate(() => {
        const shown = (id: string) => !document.getElementById(id)!.hidden;
        const off = (name: string) => document.querySelector<HTMLInputElement>(`[name="${name}"]`)!.disabled;
        return {
          card: shown("cat-show-card"),
          invoice: shown("cat-show-invoice"),
          other: shown("cat-show-region-other"),
          gift: shown("cat-show-gift-note"),
          remind: shown("cat-show-remind-when"),
          cardOff: off("card_name"),
          poOff: off("po"),
          countryOff: off("country"),
          valid: document.querySelector<HTMLFormElement>("#cat-show-when")!.checkValidity(),
        };
      });
    const first = await state();
    check(
      first.card && !first.invoice && !first.other && !first.gift && !first.remind && !first.cardOff && first.poOff &&
        first.countryOff,
      `UI-27: the panels should open as their controls stand (${JSON.stringify(first)})`,
    );
    await p.$eval("#cat-show-pay-invoice", (el) => (el as HTMLElement).click());
    const invoice = await state();
    check(
      !invoice.card && invoice.invoice && invoice.cardOff && !invoice.poOff && invoice.valid,
      `UI-27: picking Invoice should swap the panels and take the hidden required field out of validation (${
        JSON.stringify(invoice)
      })`,
    );
    // A kit Select: pick through its list.
    await p.$eval("#cat-show-region", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await p.click("#cat-show-region");
    await p.waitForSelector("#cat-show-region-list:not([hidden])", { timeout: 3000 });
    await p.$eval("#cat-show-region-list [data-value='other']", (el) => (el as HTMLElement).click());
    const other = await state();
    check(
      other.other && !other.countryOff && !other.valid,
      `UI-27: picking "Somewhere else" in a kit Select should show the required Country field (${
        JSON.stringify(other)
      })`,
    );
    await p.$eval("#cat-show-gift", (el) => (el as HTMLElement).click());
    await p.$eval("#cat-show-remind", (el) => (el as HTMLElement).click());
    const ticked = await state();
    check(
      ticked.gift && ticked.remind,
      `UI-27: a checkbox and a switch should show their panels (${JSON.stringify(ticked)})`,
    );
    await p.$eval("#cat-show-when", (f) => (f as HTMLFormElement).reset());
    await new Promise((r) => setTimeout(r, 100));
    const reset = await state();
    check(
      reset.card && !reset.invoice && !reset.other && !reset.gift && !reset.remind && !reset.cardOff,
      `UI-27: a reset should bring the panels back to the rendered values (${JSON.stringify(reset)})`,
    );
    const announced = await p.evaluate(() =>
      [...document.querySelectorAll("[aria-live], [role=status]")].filter((el) =>
        !el.closest("[hidden]") && /result/i.test(el.textContent ?? "")
      ).map((el) => `${el.id || el.className}: ${el.textContent}`)
    );
    check(!announced.length, `UI-27: a show-by-value change should announce nothing (${announced.join(" | ")})`);
  });
  await at("form", { js: false }, async (p) => {
    const hidden = await p.$$eval("[data-show-when]", (els) => els.filter((el) => (el as HTMLElement).hidden).length);
    check(hidden === 0, `UI-27: without the script every panel shows (${hidden} hidden)`);
  });

  // UI-28: the print button.
  await at("button", {}, async (p) => {
    await p.evaluate(() => {
      // deno-lint-ignore no-explicit-any
      (globalThis as any).__printed = 0;
      // deno-lint-ignore no-explicit-any
      globalThis.print = () => void (globalThis as any).__printed++;
    });
    await p.$eval("#cat-btn-print", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await p.click("#cat-btn-print");
    // deno-lint-ignore no-explicit-any
    const printed = await p.evaluate(() => (globalThis as any).__printed);
    check(printed === 1, `UI-28: a click on [data-print-page] should call print() once (${printed})`);
    await p.emulateMediaType("print");
    const onPaper = await p.$eval("#cat-btn-print", (el) => getComputedStyle(el).display);
    check(onPaper === "none", `UI-28: the print button should be left off paper (${onPaper})`);
  });

  // UI-37 / UI-22: the yearly line, and prices level across a row.
  await at("pricing", {}, async (p) => {
    const read = () =>
      p.$$eval("#cat-pricing-billed .pricing__plan", (plans) =>
        plans.map((plan) => {
          const line = plan.querySelector<HTMLElement>("[data-pricing-billed]");
          // What is read: the rolling number's own reading, not its digit strips.
          const words = (el: HTMLElement) => {
            const copy = el.cloneNode(true) as HTMLElement;
            copy.querySelectorAll(".rolling-number__digits").forEach((d) => d.remove());
            return copy.textContent!.replace(/\s+/g, " ").trim();
          };
          // Measured from the row's top: the recommended plan stands out of it, its parts do not.
          const top = plan.parentElement!.getBoundingClientRect().top;
          return {
            line: line ? (getComputedStyle(line).display === "none" ? "hidden" : words(line)) : null,
            amountTop: Math.round(plan.querySelector(".pricing__amount")!.getBoundingClientRect().top - top),
            actionTop: Math.round(plan.querySelector(".pricing__action")!.getBoundingClientRect().top - top),
          };
        }));
    await p.$eval("#cat-pricing-billed", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    const monthly = await read();
    check(
      JSON.stringify(monthly.map((m) => m.line)) === JSON.stringify([null, "hidden", "hidden"]),
      `UI-37: the yearly line should be hidden on Monthly, and absent on a free plan (${JSON.stringify(monthly)})`,
    );
    check(
      new Set(monthly.map((m) => m.amountTop)).size === 1 && new Set(monthly.map((m) => m.actionTop)).size === 1,
      `UI-22: prices and actions should be level across the row however descriptions wrap (${JSON.stringify(monthly)})`,
    );
    await p.$eval("#cat-pricing-billed [data-pricing-period][value=yearly]", (el) => (el as HTMLElement).click());
    await new Promise((r) => setTimeout(r, 300));
    const yearly = await read();
    check(
      yearly[1].line === "$456 billed yearly" && yearly[2].line === "$564.00 billed yearly",
      `UI-37: on Yearly each plan should say what the year costs (amountYearly × 12 × seats) (${
        JSON.stringify(yearly)
      })`,
    );
    await p.$eval("#cat-billed-seats", (el) => {
      (el as HTMLInputElement).value = "3";
      el.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await p.waitForFunction(
      () =>
        document.querySelector("#cat-pricing-billed .pricing__plan:nth-child(2) [data-pricing-billed]")!
          .getAttribute("aria-atomic") && document.querySelector(
            "#cat-pricing-billed .pricing__plan:nth-child(2) [data-pricing-billed] [data-rolling-number]",
          )!.getAttribute("data-value") === "684",
      { timeout: 3000 },
    ).catch(() => fail("UI-37: the yearly line should follow the seat count (2 → 3 seats: $684)"));
  });
  await at("pricing", { js: false }, async (p) => {
    const line = await p.$eval(
      "#cat-pricing-billed .pricing__plan:nth-child(3) [data-pricing-billed]",
      (el) => getComputedStyle(el).display,
    );
    check(line !== "none", `UI-37: without the script the yearly line should show under the two prices (${line})`);
  });
}

/* ---------------------------------------------------------------------------
 * review3A: slice A: fields and forms.
 * Owned by one builder. Nothing outside this function changes with it.
 * ------------------------------------------------------------------------- */
export async function review3A(group: string): Promise<void> {
  type Handle = import("puppeteer-core").ElementHandle<Element>;
  /**
   * The reset contract: whatever a person did to a form, its reset button
   * puts back what it posts and what it shows. Takes the component pages to
   * walk; on a page with controls outside any form, they get one. Every
   * control is changed by a real key, click or pick.
   */
  async function resetContract(names: string[]): Promise<void> {
    type State = { data: string[]; shown: string[]; text: string };
    /** The forms of the page, controls that belong to none tied to one of the test's own. */
    const prepare = (p: Page) =>
      p.evaluate(() => {
        // Nothing here may leave the page: a code completed by typing submits its form.
        for (const type of ["submit", "click"]) {
          addEventListener(type, (event) => {
            if (type === "submit" || (event.target as Element).closest?.("a[href]")) {
              event.preventDefault();
              event.stopImmediatePropagation();
            }
          }, true);
        }
        const section = document.querySelector("[data-catalogue]")!;
        // A message the server rendered is about the values it came with: a reset drops it by design.
        section.querySelectorAll(".form-field__error").forEach((el) => {
          const help = el.parentElement!.querySelector<HTMLElement>(":scope > .form-field__help");
          if (help) help.hidden = false;
          el.remove();
        });
        const loose = [...section.querySelectorAll<HTMLInputElement>("input, select, textarea")]
          .filter((el) => !el.form && !el.hasAttribute("form") && !el.closest("[data-editor-surface]"));
        if (loose.length) {
          const own = document.createElement("form");
          own.id = "r3-loose";
          section.append(own);
          loose.forEach((el) => el.setAttribute("form", own.id));
        }
        const forms = [...section.querySelectorAll("form")].filter((f) =>
          [...f.elements].some((el) => el.matches("input:not([type=hidden]), select, textarea"))
        );
        forms.forEach((form, i) => {
          form.setAttribute("data-r3-form", String(i));
          let reset = [...form.elements].find((el) => el.matches("button[type=reset]"));
          if (!reset || !reset.getClientRects().length) {
            reset = document.createElement("button");
            reset.setAttribute("type", "reset");
            reset.textContent = "Reset";
            form.append(reset);
          }
          reset.setAttribute("data-r3-reset", String(i));
        });
        return forms.length;
      });
    const state = (p: Page, i: number): Promise<State> =>
      p.evaluate((n) => {
        const form = document.querySelector<HTMLFormElement>(`[data-r3-form="${n}"]`)!;
        const controls = [...form.elements].filter((el): el is HTMLInputElement =>
          el.matches("input, select, textarea") && !el.closest("[data-editor-surface]")
        );
        const shown = controls.filter((el) => el.getClientRects().length).map((el) =>
          `${el.id || el.name} (${el.type}) ${el.checked ? "checked " : ""}${el.value}${
            el.type === "number" ? "" : ` ${el.validationMessage}`
          }`
        );
        const roots = form.id === "r3-loose"
          ? [
            ...new Set(
              controls.map((el) =>
                el.closest("[data-dropzone], [data-file-input], [data-editor], .form-field, .cat-case")
              ),
            ),
          ]
          : [form];
        for (const root of roots) {
          root?.querySelectorAll("[data-editor-surface]").forEach((el) => shown.push(el.innerHTML));
          root?.querySelectorAll("[data-select-text]").forEach((el) => {
            if (!el.closest(".editor__toolbar")) shown.push(el.textContent ?? "");
          });
        }
        // An editor's toolbar names the caret's line, which a reset does not put back.
        const words = (el: Element) => (el as HTMLElement).innerText.replace(/\s+/g, " ").trim();
        const visible = (el: Element | null) =>
          !el
            ? ""
            : [...el.querySelectorAll(".editor__toolbar")].reduce((t, bar) => t.replace(words(bar), ""), words(el));
        return {
          data: [...new FormData(form)].map(([k, v]) => `${k}=${typeof v === "string" ? v : v.name}`),
          shown,
          text: roots.map(visible).join(" | "),
        };
      }, i);

    for (const name of names) {
      await r3At(group, name, { still: true }, async (p) => {
        const count = await prepare(p);
        await pause(200);
        check(count > 0, `reset contract: ${name} has no form to reset`);
        for (let i = 0; i < count; i++) {
          const before = await state(p, i);
          const controls = await p.evaluateHandle((n) => {
            const form = document.querySelector<HTMLFormElement>(`[data-r3-form="${n}"]`)!;
            const usable = (el: Element) => el.getClientRects().length > 0 && !el.matches(":disabled, [readonly]");
            const extra = form.id === "r3-loose"
              ? document.querySelectorAll("[data-catalogue] [data-editor-surface]")
              : form.querySelectorAll("[data-editor-surface]");
            return [...form.elements, ...extra].filter((el) =>
              usable(el) && el.matches(
                "input:not([type=hidden]), select, textarea, button[role=combobox], [data-editor-surface], [data-number-step=up]",
              ) && !el.closest(".editor__toolbar, [data-editor-popover]")
            );
          }, i);
          for (const handle of (await controls.getProperties()).values()) {
            const el = handle.asElement() as Handle | null;
            if (!el) continue;
            const kind = await el.evaluate((c) => {
              if (!c.isConnected || !c.getClientRects().length) return "";
              c.scrollIntoView({ block: "center", behavior: "instant" });
              if (c.matches("[role=combobox]")) return "pick";
              if (c.matches("button")) return "press";
              return c.matches("textarea, [data-editor-surface]") ? "text" : (c as HTMLInputElement).type;
            });
            if (!kind) continue;
            if (kind === "file") {
              await (el as import("puppeteer-core").ElementHandle<HTMLInputElement>).uploadFile(`${root}/deno.json`);
            } else if (kind === "checkbox" || kind === "radio" || kind === "press") {
              await el.evaluate((c) => (c as HTMLElement).click());
            } else {
              await el.evaluate((c) => (c as HTMLElement).focus());
              if (kind === "range") await p.keyboard.press("ArrowLeft");
              else if (kind === "pick") {
                for (const key of ["ArrowDown", "ArrowDown", "Enter"]) await p.keyboard.press(key as "Enter");
                // A multi list stays open after a pick and would cover what is under it, the reset button included.
                if (await el.evaluate((c) => c.getAttribute("aria-expanded") === "true")) {
                  await p.keyboard.press("Escape");
                }
              } else {
                // Over what is there: a digit fits every mask, a letter every text.
                await el.evaluate((c) => (c as HTMLInputElement).select?.());
                await p.keyboard.type(kind === "number" || kind === "tel" ? "7" : "3a", { delay: 0 });
              }
              await el.evaluate((c) => (c as HTMLElement).blur());
            }
          }
          // Rows of a Repeater: one more, then the first one away.
          for (const selector of ["[data-repeater-add]", "[data-repeater-remove]"]) {
            await p.evaluate(
              (n, s) => {
                document.querySelectorAll<HTMLElement>(`[data-r3-form="${n}"] [data-repeater]`).forEach((r) =>
                  r.querySelector<HTMLElement>(s)?.click()
                );
              },
              i,
              selector,
            );
            await pause(250);
          }
          await p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
          await pause(150);
          const during = await state(p, i);
          check(
            JSON.stringify(during) !== JSON.stringify(before),
            `reset contract: ${name}, form ${i}: nothing the test did changed the form`,
          );
          await p.evaluate((n) => {
            document.querySelector(`[data-r3-reset="${n}"]`)!.scrollIntoView({ block: "center", behavior: "instant" });
          }, i);
          await p.click(`[data-r3-reset="${i}"]`);
          await pause(350);
          await p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
          const after = await state(p, i);
          const diff = (a: string[], b: string[]) =>
            JSON.stringify([a.filter((x, n) => b[n] !== x).slice(0, 4), b.filter((x, n) => a[n] !== x).slice(0, 4)]);
          check(
            before.data.join("&") === after.data.join("&"),
            `reset contract: ${name}, form ${i} posts something else after a reset: ${diff(before.data, after.data)}`,
          );
          check(
            before.shown.join("\n") === after.shown.join("\n"),
            `reset contract: ${name}, form ${i} shows something else after a reset: ${diff(before.shown, after.shown)}`,
          );
          check(
            before.text === after.text,
            `reset contract: ${name}, form ${i} reads differently after a reset: ${
              diff(before.text.split(" "), after.text.split(" "))
            }`,
          );
        }
      });
    }
  }
  await resetContract([
    "input",
    "textarea",
    "number-input",
    "otp",
    "card-fields",
    "file-input",
    "dropzone",
    "editor",
    "form",
    "repeater",
    // The choices and pickers the walk can change by a key or a click. The
    // ones it cannot (a calendar, a colour panel, two lists, a pressed
    // button) have a reset check of their own: review3B and issueAsks.
    "select",
    "combobox",
    "choice",
    "choice-card",
    "switch",
    "segmented",
    "rating",
    "slider",
    "timepicker",
    "datetimepicker",
  ]);
  const { html, render } = await import("@tundralibs/rapid/ui");
  const { Button } = await import("../../../components/button/button.ts");
  const { CardFields } = await import("../../../components/card-fields/card-fields.ts");
  const { Dropzone } = await import("../../../components/dropzone/dropzone.ts");
  const { Editor } = await import("../../../components/editor/editor.ts");
  const { Form } = await import("../../../components/form/form.ts");
  const { FormField } = await import("../../../components/form-field/form-field.ts");
  const { Input } = await import("../../../components/input/input.ts");
  const { NumberInput } = await import("../../../components/number-input/number-input.ts");
  const { Otp } = await import("../../../components/otp/otp.ts");
  const { Repeater } = await import("../../../components/repeater/repeater.ts");
  type Markup = Parameters<typeof render>[0];
  const json = (v: unknown) => JSON.stringify(v);
  /** The markup in a box of the page's own, over everything else; submits are counted and stay here. */
  const put = async (p: Page, markup: Markup) => {
    await p.evaluate((text) => {
      const w = window as unknown as { r3Submits: number; r3Bound?: boolean };
      w.r3Submits = 0;
      if (!w.r3Bound) {
        w.r3Bound = true;
        document.addEventListener("submit", (event) => {
          w.r3Submits++;
          event.preventDefault();
        });
      }
      document.querySelector("#r3-box")?.remove();
      const box = document.createElement("div");
      box.id = "r3-box";
      box.className = "cat-case";
      box.innerHTML = text;
      document.querySelector("[data-catalogue]")!.prepend(box);
      // No smooth scroll still running under a click.
      document.documentElement.style.scrollBehavior = "auto";
      box.scrollIntoView({ block: "start", behavior: "instant" });
    }, render(markup));
    await pause(120);
  };
  const submits = (p: Page) => p.evaluate(() => (window as unknown as { r3Submits: number }).r3Submits);
  const value = (p: Page, selector: string) => p.$eval(selector, (el) => (el as HTMLInputElement).value);
  const focused = (p: Page) => p.evaluate(() => document.activeElement?.id || document.activeElement?.className || "");
  const problem = (p: Page, selector: string) => p.$eval(selector, (el) => (el as HTMLInputElement).validationMessage);
  const said = (p: Page) => p.evaluate(() => document.querySelector('[data-ui-announcer="polite"]')?.textContent ?? "");
  /** A field's text replaced by what is typed. */
  const retype = async (p: Page, selector: string, text: string) => {
    await p.$eval(selector, (el) => {
      (el as HTMLInputElement).focus();
      (el as HTMLInputElement).select();
    });
    await p.keyboard.type(text);
  };

  await r3At(group, "form", { still: true }, async (p) => {
    // A-01: the blur that takes the error line away waits for the press on Save to end.
    await put(
      p,
      Form({
        validate: true,
        attrs: { id: "r3-f" },
        content: html`${
          FormField({
            id: "r3-mail",
            label: "Email",
            error: "That address is taken.",
            control: Input({ id: "r3-mail", name: "mail", type: "email", value: "a@b.co", invalid: true }),
          })
        }${Button({ type: "submit", label: "Save", attrs: { id: "r3-save" } })}`,
      }),
    );
    await p.click("#r3-mail");
    await p.click("#r3-save");
    await pause(80);
    const left = await p.$$eval("#r3-f .form-field__error", (els) => els.length);
    check(
      await submits(p) === 1 && left === 0,
      `form: a press on Save from a field with an error (${await submits(p)} submits, ${left} errors left)`,
    );
    // Announced through the page's announcer.
    await put(p, Form({ saveBar: true, content: Input({ id: "r3-g", name: "g", value: "x" }) }));
    await p.click("#r3-g");
    await p.keyboard.type("y");
    await pause(150);
    check((await said(p)).includes("Unsaved changes"), `form: the save bar is not announced ("${await said(p)}")`);
  });

  await r3At(group, "input", { still: true }, async (p) => {
    // A-09, A-27, X3-02.
    await put(
      p,
      html`<form>${Input({ id: "r3-day", name: "day", mask: "time" })}${
        Input({ id: "r3-yen", name: "yen", mask: "currency", maskCurrency: "JPY" })
      }${
        Input({ id: "r3-bhd", name: "bhd", mask: "currency", maskCurrency: "BHD" })
      }<button type="reset" id="r3-reset">Reset</button></form>`,
    );
    await retype(p, "#r3-day", "01");
    const half = await problem(p, "#r3-day");
    await retype(p, "#r3-day", "0102");
    const whole = await problem(p, "#r3-day");
    check(half === "Complete this field." && whole === "", `input: a half-typed mask (${json({ half, whole })})`);
    await retype(p, "#r3-yen", "1234");
    await retype(p, "#r3-bhd", "1.2345");
    await p.evaluate(() => (document.activeElement as HTMLElement).blur());
    const money = [await value(p, "#r3-yen"), await value(p, "#r3-bhd")];
    check(!/[.,]\d\d$/.test(money[0]) && /1\.234$/.test(money[1]), `input: currency decimals (${json(money)})`);
    // A-25: the small group's corners are the small control's.
    await put(p, html`${Input({ id: "r3-s", size: "sm", prefix: "€" })}${Input({ id: "r3-s2", size: "sm" })}`);
    const radii = await p.evaluate(() =>
      [document.querySelector("#r3-s")!.closest(".input-group")!, document.querySelector("#r3-s2")!].map((el) =>
        getComputedStyle(el).borderRadius
      )
    );
    check(radii[0] === radii[1], `input: a small group's radius (${json(radii)})`);
  });

  await r3At(group, "number-input", { still: true, touch: true }, async (p) => {
    // A-21, A-25.
    await put(
      p,
      html`${NumberInput({ id: "r3-n", name: "n", value: 2 })}${NumberInput({ id: "r3-ns", name: "ns", size: "sm" })}${
        Input({ id: "r3-is", size: "sm" })
      }${NumberInput({ id: "r3-nl", name: "nl", size: "lg" })}${Input({ id: "r3-il", size: "lg" })}`,
    );
    await p.tap("#r3-box [data-number-step=up]");
    await pause(80);
    check(
      await value(p, "#r3-n") === "3" && await focused(p) !== "r3-n",
      `number-input: a tap on the stepper (${await value(p, "#r3-n")}, focus "${await focused(p)}")`,
    );
    const sizes = await p.evaluate(() =>
      ["ns", "is", "nl", "il"].map((id) => getComputedStyle(document.querySelector(`#r3-${id}`)!).fontSize)
    );
    check(sizes[0] === sizes[1] && sizes[2] === sizes[3], `number-input: the font size of a size (${json(sizes)})`);
  });

  await r3At(group, "otp", { still: true }, async (p) => {
    await put(p, Otp({ id: "r3-o", name: "o", mode: "alphanumeric", length: 4 }));
    await p.focus("#r3-o-1");
    await p.keyboard.press("End");
    const end = await focused(p);
    await p.keyboard.press("Home");
    const names = await p.$eval("#r3-o-2", (el) => el.getAttribute("aria-label"));
    check(
      end === "r3-o-4" && await focused(p) === "r3-o-1" && names === "Character 2 of 4",
      `otp: Home, End and the cell's name (${json([end, await focused(p), names])})`,
    );
    await p.$eval("#r3-o", (el) => el.setAttribute("data-otp-state", "checking"));
    await pause(30);
    const busy = await p.$eval("#r3-o .otp__cells", (el) => el.getAttribute("aria-busy"));
    check(busy === "true", `otp: aria-busy while checking is "${busy}"`);
  });

  await r3At(group, "card-fields", { still: true }, async (p) => {
    // A-11.
    await put(p, CardFields({ name: "r3c" }));
    const expiry = "#r3-box [data-card-expiry]";
    const read: string[] = [];
    for (const text of ["12/2049", "1249", "12/2020", "13/49"]) {
      await retype(p, expiry, text);
      read.push(`${await value(p, expiry)} ${await problem(p, expiry)}`.trim());
    }
    check(
      json(read) === json(["12/49", "12/49", "12/20 This card has expired.", "13/49 Enter MM/YY."]),
      `card-fields: the expiry date (${json(read)})`,
    );
  });

  await r3At(group, "dropzone", { still: true }, async (p) => {
    // A-08.
    await put(p, html`<form>${Dropzone({ id: "r3-d", name: "d", multiple: true })}</form>`);
    const input = (await p.$("#r3-d input[type=file]")) as import("puppeteer-core").ElementHandle<HTMLInputElement>;
    await input.uploadFile(`${root}/deno.json`, `${root}/package.json`);
    await pause(80);
    const rows = () =>
      p.$$eval(
        "#r3-d [data-dropzone-picked]",
        (els) =>
          els.map((el) =>
            `${el.querySelector(".dropzone__file-name")!.textContent}|${
              el.querySelector(".dropzone__remove")!.getAttribute("aria-label")
            }`
          ),
      );
    const picked = await rows();
    await p.click("#r3-d .dropzone__remove");
    await pause(80);
    const kept = await p.$eval(
      "#r3-d input[type=file]",
      (el) => [...(el as HTMLInputElement).files!].map((f) => f.name),
    );
    check(
      json(picked) === json(["deno.json|Remove deno.json", "package.json|Remove package.json"]) &&
        json(await rows()) === json(["package.json|Remove package.json"]) && json(kept) === json(["package.json"]) &&
        await focused(p) === "dropzone__remove" && await submits(p) === 0,
      `dropzone: picked files (${json({ picked, rows: await rows(), kept, focus: await focused(p) })})`,
    );
  });

  await r3At(group, "repeater", { still: true }, async (p) => {
    // The page's announcer says it.
    await put(
      p,
      html`<form>${
        Repeater({ id: "r3-r", name: "r", rows: [{}, {}], row: (i) => Input({ name: `r-${i}-a`, ariaLabel: "A" }) })
      }</form>`,
    );
    await p.click("#r3-r [data-repeater-remove]");
    await pause(400);
    check((await said(p)).includes("Row 1 removed."), `repeater: a removed row is not announced ("${await said(p)}")`);
  });

  await r3At(group, "editor", { still: true }, async (p) => {
    const at = "#r3-e";
    // A-06: Tab indents a list and still lets go.
    await put(p, html`${Editor({ id: "r3-e", name: "e", value: "- item" })}<button id="r3-next">Next</button>`);
    await p.click(at);
    await p.keyboard.press("End");
    await p.keyboard.press("Tab");
    const indented = await value(p, at);
    await p.keyboard.press("Escape");
    await p.keyboard.press("Tab");
    const out = await focused(p);
    await p.focus(at);
    for (let i = 0; i < 2; i++) {
      await p.keyboard.down("Shift");
      await p.keyboard.press("Tab");
      await p.keyboard.up("Shift");
    }
    const back = await focused(p);
    const help = await p.$eval(
      at,
      (el) => document.getElementById(el.getAttribute("aria-describedby")!)?.textContent ?? "",
    );
    check(
      indented === "  - item" && out !== "r3-e" && back !== "r3-e" && await value(p, at) === "- item" &&
        help.includes("Escape"),
      `editor: Tab in a list (${json({ indented, out, back, value: await value(p, at), help })})`,
    );

    // A-17, A-18 in markdown.
    await p.$eval(at, (el) => {
      (el as HTMLTextAreaElement).value = "see here now";
      (el as HTMLTextAreaElement).focus();
      (el as HTMLTextAreaElement).setSelectionRange(4, 8);
    });
    const url = "#r3-e-editor [data-editor-field=url]";
    const link = async () => {
      await p.keyboard.down("Control");
      await p.keyboard.press("k");
      await p.keyboard.up("Control");
      await pause(50);
    };
    await link();
    await p.keyboard.press("Escape");
    await pause(50);
    const spot = await p.$eval(at, (el) => {
      const ta = el as HTMLTextAreaElement;
      return [document.activeElement === ta, ta.selectionStart, ta.selectionEnd];
    });
    check(json(spot) === "[true,4,8]", `editor: Escape from a link form opened in the text (${json(spot)})`);
    await p.click('#r3-e-editor .editor__toolbar [data-editor-cmd="link"]');
    await p.keyboard.press("Escape");
    const tool = await p.evaluate(() => document.activeElement?.getAttribute("data-editor-cmd"));
    check(tool === "link", `editor: Escape from a link form opened by its tool goes to "${tool}"`);
    await p.focus(at);
    await link();
    const told: string[] = [];
    for (const text of ["", "javascript:alert(1)", "nowhere"]) {
      if (text) await retype(p, url, text);
      await p.keyboard.press("Enter");
      told.push(
        await p.$eval("#r3-e-url-error", (el) => {
          const field = document.querySelector("#r3-e-editor [data-editor-field=url]")!;
          return `${(el as HTMLElement).innerText}|${field.getAttribute("aria-invalid")}|${
            field === document.activeElement
          }`;
        }),
      );
    }
    await retype(p, url, "example.com/a");
    await p.keyboard.press("Enter");
    await pause(50);
    const wrong = "Enter an address that starts with https:// or /.|true|true";
    check(
      json(told) === json(["Enter an address.|true|true", wrong, wrong]) &&
        await value(p, at) === "see [here](https://example.com/a) now",
      `editor: the link form's address (${json(told)}, "${await value(p, at)}")`,
    );

    // A-19: past the limit the form does not submit and it is said once.
    await put(
      p,
      Form({
        validate: true,
        content: html`${Editor({ id: "r3-e", name: "e", value: "twelve chars", maxLength: 14 })}${
          Editor({ id: "r3-h", name: "h", mode: "html", value: "<p>short</p>", maxLength: 10 })
        }${Button({ type: "submit", label: "Save", attrs: { id: "r3-save" } })}`,
      }),
    );
    await p.click(at);
    await p.$eval(at, (el) => (el as HTMLTextAreaElement).select());
    await p.click('#r3-e-editor [data-editor-cmd="bold"]');
    await pause(120);
    const over = [await problem(p, at), await said(p)];
    await p.click("#r3-save");
    const held = await submits(p);
    await p.click('#r3-e-editor [data-editor-cmd="bold"]');
    const under = await problem(p, at);
    await p.click("#r3-h-surface");
    await p.keyboard.type(" and longer");
    const rich = await problem(p, "#r3-h");
    await p.click("#r3-save");
    await pause(50);
    check(
      over[0] === "Use 14 characters or fewer." && over[1].includes(over[0]) && held === 0 && under === "" &&
        rich === "Use 10 characters or fewer." && await submits(p) === 0 && await focused(p) === "r3-h-surface",
      `editor: text past maxLength (${json({ over, held, under, rich, focus: await focused(p) })})`,
    );

    // A-12 and A-17 in html mode.
    await put(p, Editor({ id: "r3-h", name: "h", mode: "html", value: "<p>one</p>" }));
    const surface = "#r3-h-surface";
    await p.click(`${surface} p`);
    await p.click('#r3-h-editor [data-editor-cmd="ul"]');
    await p.keyboard.press("End");
    await p.keyboard.type("x");
    const list = await value(p, "#r3-h");
    check(list === "<ul><li>onex</li></ul>", `editor: a list in the submitted HTML (${list})`);
    await link();
    await p.keyboard.press("Escape");
    await pause(50);
    await p.keyboard.type("y");
    const typedOn = await value(p, "#r3-h");
    check(typedOn === "<ul><li>onexy</li></ul>", `editor: typing after Escape from the link form (${typedOn})`);
    await link();
    await retype(p, "#r3-h-editor [data-editor-field=url]", "javascript:alert(1)");
    await p.keyboard.press("Enter");
    check(!(await value(p, "#r3-h")).includes("javascript"), "editor: a script address became a link");

    // X3-09: a waiting draft goes out with the page; the browser asks only after a failed save.
    await put(p, Editor({ id: "r3-e", name: "e", autosave: { action: "/r3-draft", delay: 60000 } }));
    const calls = await p.evaluate(async () => {
      const sent: string[] = [];
      let ok = true;
      const real = globalThis.fetch;
      globalThis.fetch = ((u: string, init: RequestInit) => {
        sent.push(`${u} ${init.body} ${init.keepalive === true}`);
        return Promise.resolve(new Response("", { status: ok ? 200 : 500 }));
      }) as typeof fetch;
      const ta = document.querySelector<HTMLTextAreaElement>("#r3-e")!;
      const type = (text: string) => {
        ta.value = text;
        ta.dispatchEvent(new Event("input", { bubbles: true }));
      };
      const asks = () => !dispatchEvent(new Event("beforeunload", { cancelable: true }));
      const settle = () => new Promise((done) => setTimeout(done, 80));
      const asked = [];
      type("draft");
      asked.push(asks());
      dispatchEvent(new Event("pagehide"));
      await settle();
      dispatchEvent(new Event("pagehide")); // saved: nothing more to send
      ok = false;
      ta.closest("[data-editor]")!.setAttribute("data-editor-autosave-delay", "0");
      type("draft 2");
      await settle();
      asked.push(asks());
      ok = true;
      document.querySelector<HTMLElement>("#r3-e-editor [data-editor-save-retry]")!.click();
      await settle();
      asked.push(asks());
      globalThis.fetch = real;
      return { sent, asked };
    });
    check(
      json(calls) === json({
        sent: ["/r3-draft e=draft true", "/r3-draft e=draft+2 false", "/r3-draft e=draft+2 false"],
        asked: [false, true, false],
      }),
      `editor: leaving with an unsaved draft (${json(calls)})`,
    );
  });

  await r3At(group, "editor", { still: true, width: 375 }, async (p) => {
    // A-16: the phone toolbar's edge says there is more.
    await put(p, Editor({ id: "r3-e", name: "e" }));
    const bar = "#r3-e-editor .editor__toolbar";
    const read = () =>
      p.$eval(
        bar,
        (el) =>
          `${el.hasAttribute("data-more-start")},${el.hasAttribute("data-more-end")},${
            getComputedStyle(el).maskImage !== "none"
          }`,
      );
    const first = await read();
    await p.$eval(bar, (el) => (el.scrollLeft = el.scrollWidth));
    await pause(80);
    const last = await read();
    await p.$eval(bar, (el) => (el.scrollLeft = 0));
    await pause(80);
    await p.click("#r3-e-level");
    await pause(80);
    const list = await p.$eval("#r3-e-level-list", (el) => {
      const box = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(box.left + 20, box.top + box.height / 2));
    });
    check(
      first === "false,true,true" && last === "true,false,true" && list,
      `editor: the phone toolbar's edges (${json({ first, last, list })})`,
    );
  });
}

/* ---------------------------------------------------------------------------
 * review3J: what the second review found in scripts and templates.
 * Owned by one builder. Nothing outside this function changes with it.
 * ------------------------------------------------------------------------- */
export async function review3J(group: string): Promise<void> {
  // A theme switch redraws a chart with the x labels it had, both ways.
  await r3At(group, "chart", {}, async (p) => {
    const read = () =>
      p.evaluate(() =>
        Object.fromEntries(
          ["line", "area", "format", "xformat", "hformat", "iformat", "summary"].map((id) => [
            id,
            [...document.querySelectorAll(`#cat-chart-${id} .apexcharts-xaxis-label`)]
              .map((label) => label.querySelector("title")?.textContent ?? label.textContent).join("|"),
          ]),
        )
      );
    const flip = async (theme: string) => {
      await p.evaluate((t) => {
        document.documentElement.dataset.theme = t;
      }, theme);
      await pause(2500);
    };
    await pause(800);
    const drawn = await read();
    for (const [id, labels] of Object.entries(drawn)) check(labels, `chart: #cat-chart-${id} drew no x labels`);
    for (const theme of ["dark", "light"]) {
      await flip(theme);
      const now = await read();
      for (const id of Object.keys(drawn)) {
        check(
          now[id] === drawn[id],
          `chart: switching to ${theme} changed #cat-chart-${id}'s x labels (${drawn[id]} → ${now[id]})`,
        );
      }
    }
  });

  // A keydown with no `key` (an autofill tool's) is not an error: r3Open fails on any page error.
  await r3At(group, "input", {}, async (p) => {
    await p.evaluate(() => {
      const field = document.querySelector("input[type=text]")!;
      field.dispatchEvent(new Event("keydown", { bubbles: true }));
      document.body.dispatchEvent(new Event("keydown", { bubbles: true }));
    });
    await pause(50);

    // A disabled masked field posts nothing, and its hidden value follows `disabled`.
    const { Input } = await import("../../../components/input/input.ts");
    const { render } = await import("@tundralibs/rapid/ui");
    const field = (name: string, disabled: boolean) =>
      render(Input({ mask: "currency", id: `r3j-${name}`, name, value: "12.50", disabled }));
    const posted = await p.evaluate(async (markup) => {
      document.querySelector("main")!.insertAdjacentHTML("afterbegin", `<form id="r3j-mask">${markup}</form>`);
      await new Promise((r) => setTimeout(r, 100));
      const form = document.getElementById("r3j-mask") as HTMLFormElement;
      const sent = () => [...new FormData(form)].map(([k, v]) => `${k}=${v}`).join("&");
      const first = sent();
      const off = document.getElementById("r3j-off") as HTMLInputElement;
      off.disabled = false;
      off.dispatchEvent(new Event("input", { bubbles: true }));
      return { first, enabled: sent() };
    }, field("on", false) + field("off", true));
    check(
      posted.first === "on=12.50" && posted.enabled === "on=12.50&off=12.50",
      `input: a disabled masked field must post nothing until it is enabled (${JSON.stringify(posted)})`,
    );
  });

  // A press with another button, or one whose end is never heard, does not hold a check back.
  await r3At(group, "form", {}, async (p) => {
    const { Form } = await import("../../../components/form/form.ts");
    const { FormField } = await import("../../../components/form-field/form-field.ts");
    const { Input } = await import("../../../components/input/input.ts");
    const { html, render } = await import("@tundralibs/rapid/ui");
    const markup = render(Form({
      id: "r3j-press",
      validate: true,
      content: html`${
        ["a", "b", "c", "d"].map((id) =>
          FormField({
            id: `r3j-${id}`,
            label: id,
            control: Input({ id: `r3j-${id}`, name: id, required: true }),
          })
        )
      }`,
    }));
    const states = await p.evaluate(async (markup) => {
      document.querySelector("main")!.insertAdjacentHTML("afterbegin", markup);
      const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
      await wait(100);
      const at = (id: string) => document.getElementById(`r3j-${id}`)!;
      const down = (el: Element, button: number) =>
        el.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button }));
      const blurred = async (id: string) => {
        at(id).focus();
        at(id).blur();
        await wait(60);
        return at(id).getAttribute("aria-invalid");
      };
      const out: Record<string, string | null> = {};
      down(at("a"), 2);
      out.rightClick = await blurred("a");
      down(at("b"), 0);
      out.held = await blurred("b"); // a primary press still holds it
      at("b").dispatchEvent(new MouseEvent("contextmenu", { bubbles: true }));
      await wait(60);
      out.contextmenu = at("b").getAttribute("aria-invalid");
      down(at("c"), 0);
      await blurred("c");
      dispatchEvent(new Event("blur"));
      await wait(60);
      out.windowBlur = at("c").getAttribute("aria-invalid");
      down(at("d"), 0);
      await blurred("d");
      at("d").dispatchEvent(new PointerEvent("pointercancel", { bubbles: true }));
      await wait(60);
      out.cancelled = at("d").getAttribute("aria-invalid");
      return out;
    }, markup);
    check(
      states.held === null && states.rightClick === "true" && states.contextmenu === "true" &&
        states.windowBlur === "true" && states.cancelled === "true",
      `form: a press that never ends holds the field checks back (${JSON.stringify(states)})`,
    );
  });

  // DateTimePicker and TimePicker: what an empty one says, and that leaving one is no edit.
  await r3At(group, "datetimepicker", {}, async (p) => {
    const { Button } = await import("../../../components/button/button.ts");
    const { DateTimePicker } = await import("../../../components/datetimepicker/datetimepicker.ts");
    const { Form } = await import("../../../components/form/form.ts");
    const { FormField } = await import("../../../components/form-field/form-field.ts");
    const { TimePicker } = await import("../../../components/timepicker/timepicker.ts");
    const { html, render } = await import("@tundralibs/rapid/ui");
    const form = render(Form({
      id: "r3j-when",
      validate: true,
      guard: true,
      content: html`${
        FormField({
          id: "r3j-w",
          label: "Publish",
          control: (a) =>
            DateTimePicker({
              ...a,
              id: "r3j-w",
              name: "w",
              required: true,
              requiredMessage: "Choose when to publish.",
              today: "2026-12-02",
            }),
        })
      }${
        FormField({
          id: "r3j-t",
          label: "Start",
          control: (a) => TimePicker({ ...a, id: "r3j-t", name: "t", required: true, requiredMessage: "Start when?" }),
        })
      }${Button({ id: "r3j-go", label: "Save", type: "submit" })}`,
    }));
    await p.evaluate((markup) => {
      document.querySelector("main")!.insertAdjacentHTML("afterbegin", markup);
      document.getElementById("r3j-when")!.scrollIntoView({ block: "center", behavior: "instant" });
    }, form);
    await pause(150);
    const state = () =>
      p.evaluate(() => {
        const at = document.getElementById("r3j-when")!;
        const says = (sel: string) =>
          [...(at.querySelector(sel)?.closest(".form-field")?.querySelectorAll(".form-field__error") ?? [])]
            .map((e) => e.textContent).join("|");
        return { dirty: at.hasAttribute("data-dirty"), when: says("#r3j-w"), start: says("#r3j-t") };
      });
    // By keyboard through both, touching nothing.
    await p.focus("#r3j-w-date-trigger");
    for (let i = 0; i < 12; i++) {
      await p.keyboard.press("Tab");
      if (await p.evaluate(() => document.activeElement?.id === "r3j-go")) break;
    }
    await pause(100);
    const left = await state();
    check(
      left.when === "Choose when to publish." && left.start === "Start when?",
      `datetimepicker: an empty required picker must say so when it is left (${JSON.stringify(left)})`,
    );
    check(!left.dirty, "timepicker/datetimepicker: leaving an untouched picker marks a guarded form unsaved");

    await p.keyboard.press("Enter");
    await pause(100);
    const sent = await state();
    check(
      sent.when === "Choose when to publish.",
      `datetimepicker: an empty submit must show requiredMessage (${JSON.stringify(sent)})`,
    );
    await p.click("#r3j-w-date-trigger");
    await pause();
    await p.click("#r3j-w-date [data-day='2026-12-10']");
    await pause();
    await p.focus("#r3j-go");
    await p.keyboard.press("Enter");
    await pause(100);
    const dated = await state();
    check(
      dated.when === "Enter a time." && dated.dirty,
      `datetimepicker: a date without a time asks for the time, and a pick is an edit (${JSON.stringify(dated)})`,
    );
  });
}

/* ---------------------------------------------------------------------------
 * decidedFields: fields and pickers: what the owner decided.
 * Decisions round (2026-12-25). Owned by one builder. Nothing outside this function changes with it.
 * ------------------------------------------------------------------------- */
export async function decidedFields(group: string): Promise<void> {
  const { html, render } = await import("@tundralibs/rapid/ui");
  const { Combobox } = await import("../../../components/combobox/combobox.ts");
  const { DateTimePicker } = await import("../../../components/datetimepicker/datetimepicker.ts");
  const { Form } = await import("../../../components/form/form.ts");
  const { FormField } = await import("../../../components/form-field/form-field.ts");
  const { Input } = await import("../../../components/input/input.ts");
  const { Select } = await import("../../../components/select/select.ts");
  const { TimePicker } = await import("../../../components/timepicker/timepicker.ts");
  const { Transfer } = await import("../../../components/transfer/transfer.ts");
  type Markup = Parameters<typeof render>[0];
  const j = (value: unknown) => JSON.stringify(value);

  const put = async (p: Page, markup: Markup) => {
    await p.evaluate((text) => {
      const host = document.createElement("div");
      host.id = "d4f";
      host.innerHTML = text;
      (document.querySelector("main") ?? document.body).prepend(host);
    }, render(markup));
    await pause(120);
  };
  const focus = (p: Page, selector: string) =>
    p.$eval(selector, (el) => {
      el.scrollIntoView({ block: "center", behavior: "instant" });
      (el as HTMLElement).focus();
    });
  const posted = (p: Page): Promise<Record<string, string>> =>
    p.$eval("#d4f form", (form) =>
      Object.fromEntries(
        new FormData(form as HTMLFormElement) as unknown as Iterable<[string, string]>,
      ));
  const error = (p: Page, id: string) =>
    p.$eval(
      `#${id}`,
      (el) => el.closest(".form-field")!.querySelector(".form-field__error")?.textContent?.trim() ?? "",
    );

  /* 5: the split email and phone fields take a whole value */
  await r3At(group, "input", {}, async (p) => {
    await put(
      p,
      Form({
        validate: true,
        content: html`${
          FormField({
            id: "m",
            label: "Email",
            control: (a) => Input({ ...a, name: "m", type: "email", domains: ["acme.com", "acme.co", "acme.io"] }),
          })
        }${
          FormField({
            id: "one",
            label: "One",
            control: (a) => Input({ ...a, name: "one", type: "email", domains: ["acme.com"] }),
          })
        }${
          FormField({
            id: "t",
            label: "Phone",
            control: (a) =>
              Input({
                ...a,
                name: "t",
                type: "tel",
                countries: [{ code: "+1", label: "US" }, { code: "+44", label: "UK" }, { code: "+1242", label: "BS" }],
              }),
          })
        }`,
      }),
    );
    await p.evaluate(() => {
      const seen: string[] = [];
      (globalThis as unknown as { d4f: string[] }).d4f = seen;
      document.addEventListener("change", (e) => {
        const el = e.target as HTMLSelectElement;
        if (el.matches(".select__native")) seen.push(el.value);
      });
    });
    const paste = async (id: string, text: string) => {
      await focus(p, `#${id}`);
      await p.$eval(`#${id}`, (el, v) => {
        (el as HTMLInputElement).value = v;
        el.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertFromPaste" }));
      }, text);
      await pause(40);
    };
    const shown = (id: string) =>
      p.$eval(`#${id}`, (el) => el.closest(".input-group")!.querySelector("[data-select-text]")!.textContent!.trim());

    await paste("m", " Me@ACME.io ");
    await paste("one", "you@acme.com");
    await paste("t", "+44 20 7946 0958");
    const whole: Record<string, string> = { ...await posted(p), domain: await shown("m"), code: await shown("t") };
    const changes = await p.evaluate(() => (globalThis as unknown as { d4f: string[] }).d4f.join());
    check(
      whole.m === "Me" && whole["m-domain"] === "acme.io" && whole.domain === "acme.io" && whole.one === "you" &&
        whole.t === "20 7946 0958" && whole["t-country"] === "+44" && whole.code.startsWith("+44") &&
        changes === "acme.io,+44",
      `forms: a pasted whole address or number is not split into its two fields (${j({ whole, changes })})`,
    );
    await paste("t", "+1-242-555-0100");
    const bahamas = await posted(p);
    check(
      bahamas["t-country"] === "+1242" && bahamas.t === "555-0100",
      `forms: a pasted number takes the longest code that fits (${j(bahamas)})`,
    );

    await paste("m", "me@other.org");
    await paste("t", "+33 1 23 45 67 89");
    const kept: Record<string, string> = { ...await posted(p), mail: await error(p, "m"), tel: await error(p, "t") };
    check(
      kept.m === "me@other.org" && kept["m-domain"] === "acme.io" && kept.mail.includes("acme.com, acme.co, acme.io") &&
        kept.t === "+33 1 23 45 67 89" && kept["t-country"] === "+1242" && kept.tel.includes("not in the list"),
      `forms: a domain or a code that is not offered is not kept and explained (${j(kept)})`,
    );

    // Typed: "me@acme.co" on the way to "me@acme.com" is not split until the field is left.
    await p.$eval("#m", (el) => (el as HTMLInputElement).value = "");
    await focus(p, "#m");
    await p.keyboard.type("me@acme.com");
    const during = await p.$eval("#m", (el) => (el as HTMLInputElement).value);
    await p.keyboard.press("Tab");
    await pause(60);
    const typed: Record<string, string> = { ...await posted(p), error: await error(p, "m") };
    check(
      during === "me@acme.com" && typed.m === "me" && typed["m-domain"] === "acme.com" && typed.error === "",
      `forms: a typed whole address is not split when the field is left (${j({ during, typed })})`,
    );
    // Put back by a reset: the refusal goes too.
    await paste("m", "me@other.org");
    await p.$eval("#d4f form", (el) => (el as HTMLFormElement).reset());
    await pause(80);
    const clean = await p.$eval("#m", (el) => (el as HTMLInputElement).validationMessage);
    check(clean === "", `forms: a reset leaves the refused domain's message behind (${clean})`);
  });

  /* 20a: the password's strength is said once the typing pauses */
  await r3At(group, "input", {}, async (p) => {
    await put(p, Input({ id: "pw", name: "pw", type: "password", strength: true }));
    await p.evaluate(() => {
      const said: string[] = [];
      (globalThis as unknown as { d4f: string[] }).d4f = said;
      const live = (globalThis as unknown as { uiLive: { announce: (t: string) => void } }).uiLive;
      const real = live.announce;
      live.announce = (t) => {
        said.push(t.replace(/\s+/g, " ").trim());
        real(t);
      };
    });
    const said = () => p.evaluate(() => (globalThis as unknown as { d4f: string[] }).d4f.join(" | "));
    await focus(p, "#pw");
    await p.keyboard.type("abc");
    await pause(1000);
    const first = await said();
    await p.keyboard.type("de");
    await pause(1000);
    const same = await said();
    await p.keyboard.type("X7!kqzmRvw", { delay: 20 });
    const typing = await said();
    await pause(1000);
    const last = await said();
    check(
      first === "Password strength: Too weak" && same === first && typing === first &&
        last === `${first} | Password strength: Good`,
      `forms: the password strength is not announced once per level after a pause (${j([first, same, typing, last])})`,
    );
  });

  /* 20d: an impossible time stays as typed and is reported */
  await r3At(group, "timepicker", {}, async (p) => {
    const field = (id: string, control: (a: { id?: string }) => Markup) => FormField({ id, label: id, control });
    await put(
      p,
      Form({
        validate: true,
        content: html`${field("a", () => TimePicker({ id: "a", name: "a", value: "09:30" }))}${
          field("h", () => TimePicker({ id: "h", name: "h", hour12: true }))
        }<button type="button" id="after">After</button>`,
      }),
    );
    const read = (id: string) =>
      p.evaluate((x) => {
        const el = (s: string) => document.getElementById(`${x}${s}`) as HTMLInputElement;
        return `${el("").value}:${el("-minute").value}=${el("-value").value}`;
      }, id);
    await focus(p, "#a");
    await p.keyboard.type("2575");
    const typed = { value: await read("a"), early: await error(p, "a") };
    const spokenAs = await p.$eval("#a", (el) => [el.getAttribute("aria-valuenow"), el.getAttribute("aria-valuetext")]);
    await focus(p, "#after");
    await pause(60);
    const left = { value: await read("a"), error: await error(p, "a") };
    check(
      typed.value === "25:75=" && typed.early === "" && left.value === "25:75=" &&
        left.error === "That time does not exist." && j(spokenAs) === '[null,"25"]',
      `forms: an impossible time is changed or not reported (${j({ typed, left, spokenAs })})`,
    );
    await focus(p, "#a");
    await p.keyboard.press("ArrowUp");
    await focus(p, "#a-minute");
    await p.keyboard.press("ArrowDown");
    await pause(60);
    const stepped = { value: await read("a"), error: await error(p, "a") };
    await p.keyboard.press("ArrowUp");
    const wrapped = await read("a");
    check(
      stepped.value === "00:59=00:59" && stepped.error === "" && wrapped === "00:00=00:00",
      `forms: the arrows do not step an impossible time back into the range, and wrap in it (${
        j({ stepped, wrapped })
      })`,
    );
    const paste = (id: string, text: string) =>
      p.$eval(`#${id}`, (el, t) => {
        const data = new DataTransfer();
        data.setData("text", t);
        el.dispatchEvent(new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData: data }));
      }, text);
    await paste("a", "24:10");
    const pasted = await read("a");
    await focus(p, "#h");
    await p.keyboard.type("1330");
    const twelve = await read("h");
    await focus(p, "#after");
    await pause(60);
    const said = await error(p, "h");
    await paste("h", "2:30 pm");
    const good = await read("h");
    check(
      pasted === "24:10=" && twelve === "13:30=" && said === "That time does not exist." && good === "02:30=14:30",
      `forms: a pasted or 12-hour impossible time (${j({ pasted, twelve, said, good })})`,
    );
  });
  await r3At(group, "datetimepicker", {}, async (p) => {
    await put(p, DateTimePicker({ id: "w", name: "w", value: "2026-09-14T09:30:00Z" }));
    await focus(p, "#w-time");
    await p.keyboard.type("2575");
    const now = await p.evaluate(() => ({
      whole: document.querySelector<HTMLInputElement>("#d4f [data-datetime-value]")!.value,
      why: (document.querySelector("#w-time") as HTMLInputElement).validationMessage,
    }));
    check(
      now.whole === "" && now.why === "That time does not exist.",
      `forms: a DateTimePicker's impossible time is not what it reports (${j(now)})`,
    );
  });

  /* 20f: option lists stop at their ends */
  const letters = ["a", "b", "c", "d"].map((v) => ({ value: v, label: v.toUpperCase(), disabled: v === "d" }));
  const walk = async (p: Page, scope: string, keys: string[]) => {
    const trail: string[] = [];
    for (const key of keys) {
      await p.keyboard.press(key as "ArrowDown");
      trail.push(
        await p.$eval(scope, (el) => {
          const all = [...el.querySelectorAll<HTMLElement>('[role="option"]')].filter((o) =>
            !o.hidden && o.getAttribute("aria-disabled") !== "true"
          );
          return String(all.findIndex((o) => o.hasAttribute("data-active"))) + `/${all.length}`;
        }),
      );
    }
    return trail.join(" ");
  };
  await r3At(group, "select", {}, async (p) => {
    await put(
      p,
      html`${Select({ id: "s", name: "s", options: letters, value: "b" })}${
        Combobox({ id: "c", name: "c", options: letters })
      }`,
    );
    await focus(p, "#s");
    await p.keyboard.press("Enter");
    await pause(80);
    const select = await walk(p, "#s-list", ["ArrowDown", "ArrowDown", "Home", "ArrowUp", "End", "ArrowDown"]);
    await p.keyboard.press("Escape");
    await focus(p, "#c");
    const combo = await walk(p, "#c-list", [
      "ArrowDown",
      "ArrowUp",
      "ArrowDown",
      "ArrowDown",
      "ArrowDown",
    ]);
    check(
      select === "2/3 2/3 0/3 0/3 2/3 2/3" && combo === "0/3 0/3 1/3 2/3 2/3",
      `forms: a Select's or Combobox's arrows go past the ends of the list (${select}; ${combo})`,
    );
  });
  await r3At(group, "command", {}, async (p) => {
    const input = ".command--inline .command__input";
    await focus(p, input);
    const n = await p.$eval(".command--inline", (el) => el.querySelectorAll('[role="option"]:not([hidden])').length);
    // (Home and End are the caret's while there is text in the box.)
    await p.$eval(input, (el) => {
      (el as HTMLInputElement).value = "";
      el.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const top = await walk(p, ".command--inline", ["ArrowUp", "End", "ArrowDown", "Home"]);
    const last = top.split(" ")[1]!;
    check(
      n > 2 && top === `0/${last.split("/")[1]} ${last} ${last} 0/${last.split("/")[1]}` && !last.startsWith("0/"),
      `navigation: the command palette's arrows go past the ends of the list (${top})`,
    );
  });

  await r3At(group, "editor", {}, async (p) => {
    const box = await p.evaluate(() =>
      `#${document.querySelector("#cat-ed-suggest-md-slash")!.closest("[data-editor]")!.querySelector("textarea")!.id}`
    );
    await focus(p, box);
    await p.$eval(box, (el) => {
      (el as HTMLTextAreaElement).value = "";
    });
    await p.keyboard.type("/");
    await pause(150);
    const slash = await walk(p, "#cat-ed-suggest-md-slash", ["ArrowUp", "ArrowDown", "ArrowUp", "ArrowUp"]);
    check(slash === "0/12 1/12 0/12 0/12", `forms: the editor's slash list goes past its first option (${slash})`);
  });

  /* 13b, 20c: an invalid Transfer's frame, and its type-ahead */
  await r3At(group, "transfer", { still: true }, async (p) => {
    const people = ["Ada", "Alan", "Barbara", "Grace"].map((v) => ({ value: v, label: v }));
    await put(
      p,
      html`${Input({ id: "ref", name: "ref", invalid: true })}${
        Transfer({ id: "bad", name: "bad", options: people, invalid: true })
      }${
        Form({
          validate: true,
          content: html`${
            FormField({
              id: "need",
              label: "Need",
              control: () => Transfer({ id: "need", name: "need", options: people, required: true, searchable: false }),
            })
          }<button id="go" class="btn">Go</button>`,
        })
      }`,
    );
    const frames = (id: string) =>
      p.$$eval(`#${id} .transfer__list`, (els) => els.map((el) => getComputedStyle(el).borderTopColor).join("|"));
    const danger = await p.$eval("#ref", (el) => getComputedStyle(el).borderTopColor);
    const both = `${danger}|${danger}`;
    const server = await frames("bad");
    const rest = await frames("need");
    await focus(p, "#go");
    await p.keyboard.press("Enter");
    await pause(80);
    const reported = await frames("need");
    await focus(p, "#need .transfer__item");
    const walked: string[] = [];
    for (const key of ["b", "g", "a", "a"]) {
      await pause(key === "a" ? 700 : 650);
      await p.keyboard.press(key as "b");
      walked.push(await p.evaluate(() => document.activeElement!.getAttribute("data-value") ?? ""));
    }
    await p.keyboard.press("Enter");
    await focus(p, "#go");
    await pause(80);
    const fixed = await frames("need");
    check(
      server === both && rest !== both && reported === both && fixed === rest,
      `forms: an invalid Transfer does not show the danger frame on its lists (${
        j({ danger, server, rest, reported, fixed })
      })`,
    );
    check(
      walked.join() === "Barbara,Grace,Ada,Alan",
      `forms: a letter in a Transfer's list does not go to the next name that starts with it (${walked.join()})`,
    );
    await p.keyboard.press("Tab");
    await focus(p, "#need-target .transfer__item");
    await p.keyboard.press("z");
    const stays = await p.evaluate(() => document.activeElement!.getAttribute("data-value"));
    check(stays === "Alan", `forms: a letter with no match moves the focus in a Transfer's list (${stays})`);
  });
}

/* ---------------------------------------------------------------------------
 * decidedFollowUps: follow-ups to the decided items (stored values, guards, density, no-script sort, WebKit time).
 * Decisions round (2026-12-25). Owned by one builder. Nothing outside this function changes with it.
 * ------------------------------------------------------------------------- */
export async function decidedFollowUps(group: string): Promise<void> {
  const { html, render } = await import("@tundralibs/rapid/ui");
  const { Button } = await import("../../../components/button/button.ts");
  const { Editor } = await import("../../../components/editor/editor.ts");
  const { Form } = await import("../../../components/form/form.ts");
  const { FormField } = await import("../../../components/form-field/form-field.ts");
  const { Input } = await import("../../../components/input/input.ts");
  const { Modal } = await import("../../../components/modal/modal.ts");
  const json = (v: unknown) => JSON.stringify(v);
  const put = async (p: Page, markup: Parameters<typeof render>[0]) => {
    await p.evaluate((text) => {
      document.querySelector("#d4u")?.remove();
      const box = document.createElement("div");
      box.id = "d4u";
      box.className = "cat-case";
      box.innerHTML = text;
      document.querySelector("[data-catalogue]")!.prepend(box);
      document.documentElement.style.scrollBehavior = "auto";
      box.scrollIntoView({ block: "center", behavior: "instant" });
    }, render(markup));
    await pause(120);
  };

  /* 1: a stored value that is not offered shows whole, and is reported */
  await r3At(group, "input", {}, async (p) => {
    const field = (id: string, type: string, value: string, invalid = false) =>
      FormField({
        id,
        label: id,
        control: (a) =>
          Input({
            ...a,
            name: id,
            type,
            value,
            invalid,
            domains: ["acme.com", "acme.io"],
            countries: [{ code: "+1" }, { code: "+44" }],
          }),
      });
    await put(
      p,
      Form({
        id: "d4u-form",
        validate: true,
        content: html`${field("m", "email", "ada@other.example")}${field("t", "tel", "+33 1 23 45 67 89")}${
          field("n", "email", "bob@other.example", true)
        }${Button({ label: "Save", type: "submit" })}`,
      }),
    );
    const read = () =>
      p.evaluate(() =>
        ["m", "t", "n"].map((id) => {
          const el = document.getElementById(id) as HTMLInputElement;
          const said = el.closest(".form-field")!.querySelector(".form-field__error")?.textContent ?? "";
          return [el.value, el.getAttribute("aria-invalid"), said];
        })
      );
    const before = await read();
    await p.click("#d4u-form button[type=submit]");
    await pause(80);
    const after = await read();
    check(
      json(before) ===
          '[["ada@other.example",null,""],["+33 1 23 45 67 89",null,""],["bob@other.example","true",""]]' &&
        after[0][0] === "ada@other.example" && after[0][2]!.includes("acme.com, acme.io") &&
        after[1][0] === "+33 1 23 45 67 89" && after[1][2]!.includes("not in the list") &&
        after[2][2] === after[0][2] && after.every((f) => f[1] === "true"),
      `follow-ups 1: a stored address or number that is not offered (${json({ before, after })})`,
    );
  });

  // A domain matches whatever its case: stored, pasted, typed; here "Acme.org" is what is offered.
  await r3At(group, "input", {}, async (p) => {
    await put(
      p,
      Input({ id: "m", name: "m", type: "email", domains: ["first.com", "Acme.org"], value: "Me@ACME.ORG" }),
    );
    const read = () =>
      p.evaluate(() =>
        ["m", "m-domain-native"].map((id) => (document.getElementById(id) as HTMLInputElement).value).join("@")
      );
    const got = [await read()];
    for (const how of ["insertFromPaste", "insertText"]) {
      await p.evaluate((inputType) => {
        const other = document.getElementById("m-domain-native") as HTMLSelectElement;
        other.value = "first.com";
        const el = document.getElementById("m") as HTMLInputElement;
        el.value = "you@aCmE.oRg";
        el.dispatchEvent(new InputEvent("input", { bubbles: true, inputType }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
      }, how);
      got.push(await read());
    }
    check(
      got.join() === "Me@Acme.org,you@Acme.org,you@Acme.org",
      `follow-ups 1: a domain in another case, stored, pasted, typed (${got})`,
    );
  });

  /* 2: without the script a whole value passes the field's own pattern */
  await r3At(group, "input", { js: false }, async (p) => {
    const passes = (id: string, values: string[]) =>
      p.$eval(id, (el, list) =>
        list.map((value) => {
          (el as HTMLInputElement).value = value;
          return (el as HTMLInputElement).checkValidity();
        }).join(), values);
    const mail = await passes("#cat-em-1", ["me", "me@acme.com", "me@", "me@a b", "me@a@b"]);
    const tel = await passes("#cat-tel-1", ["20 7946 0958", "+44 20 7946 0958", "+1 (242) 555-0100", "+", "abcd"]);
    check(
      mail === "true,true,false,false,false" && tel === "true,true,true,false,false",
      `follow-ups 2: what the split fields accept without the script (${json({ mail, tel })})`,
    );
  });

  /* 3: an autosave quiets a guarded dialog, unless another field changed */
  await r3At(group, "modal", { still: true }, async (p) => {
    await p.evaluate(() => {
      const real = globalThis.fetch;
      globalThis.fetch = ((url: string, init: RequestInit) =>
        String(url).includes("d4u-draft") ? Promise.resolve(new Response("")) : real(url, init)) as typeof fetch;
    });
    for (const mode of ["markdown", "html"] as const) {
      await put(
        p,
        html`<button type="button" id="d4u-open" data-modal-open="#d4u-modal">Open</button>${
          Modal({
            id: "d4u-modal",
            title: "Note",
            guard: true,
            body: html`${Input({ id: "d4u-title", name: "title" })}${
              Editor({ id: "d4u-e", name: "e", mode, autosave: { action: "/d4u-draft", delay: 150 } })
            }`,
          })
        }`,
      );
      const text = mode === "html" ? "#d4u-e-surface" : "#d4u-e";
      const openIt = async () => {
        await p.$eval("#d4u-open", (el) => (el as HTMLElement).click());
        await pause(400);
        await p.click(text);
      };
      /** Close by the ×: "closed", or "asked" (and then stay). */
      const shut = async () => {
        await p.click("#d4u-modal .modal__close");
        await pause(400);
        const asked = await p.evaluate(() =>
          (document.querySelector("dialog[data-confirm-dialog]") as HTMLDialogElement).open
        );
        if (asked) {
          await p.keyboard.press("Escape");
          await pause(400);
        }
        const open = await p.$eval("#d4u-modal", (el) => (el as HTMLDialogElement).open);
        return asked ? "asked" : open ? "open" : "closed";
      };
      await openIt();
      await p.keyboard.type("draft");
      const early = await shut();
      await p.click(text);
      await p.keyboard.type("x");
      await pause(400);
      const saved = await shut();
      await openIt();
      await p.click("#d4u-title");
      await p.keyboard.type("T");
      await p.click(text);
      await p.keyboard.type("y");
      await pause(400);
      const other = await shut();
      check(
        early === "asked" && saved === "closed" && other === "asked",
        `follow-ups 3 (${mode}): a guarded dialog before, after an autosave, and with another field changed (${
          json({ early, saved, other })
        })`,
      );
    }
  });

  /* 4: "Sort by" without the script is a disclosure of the header's URLs */
  for (const [width, js] of [[390, false], [1280, false], [390, true]] as const) {
    await r3At(group, "explorer", { js, width }, async (p) => {
      const table = "#cat-explorer-files-table";
      const shown = await p.$$eval(
        `${table} :is(.data-table__sort-fold, .data-table__sort-pick)`,
        (els) => els.filter((el) => el.getClientRects().length).map((el) => el.className).join(),
      );
      if (js || width > 768) {
        check(!shown.includes("fold"), `follow-ups 4: at ${width}, script ${js}, the no-script Sort by shows`);
        return;
      }
      check(!shown.includes("pick"), "follow-ups 4: the Sort by Select shows without the script");
      await p.$eval(`${table} .data-table__sort-fold`, (el) => el.scrollIntoView({ block: "center" }));
      await p.click(`${table} .data-table__sort-fold > summary`);
      await pause(300);
      const s = await p.$eval(table, (t) => {
        const links = [...t.querySelectorAll<HTMLAnchorElement>(".data-table__sort-fold a")];
        const box = t.querySelector(".data-table__sort-fold .dropdown__panel")!.getBoundingClientRect();
        return {
          links: links.filter((a) => a.getClientRects().length).map((a) =>
            `${a.textContent!.trim()}=${a.getAttribute("href")}${a.getAttribute("aria-current") === "true" ? "*" : ""}`
          ),
          columns: t.querySelectorAll("thead .data-table__sort").length,
          fits: box.left >= 0 && box.right <= innerWidth,
        };
      });
      check(
        s.links.length === 2 * s.columns && s.fits && s.links[0] === "Name, ascending=?sort=name&dir=asc*" &&
          s.links[1] === "Name, descending=?sort=name&dir=desc" && s.links.filter((l) => l.endsWith("*")).length === 1,
        `follow-ups 4: the no-script Sort by (${json(s)})`,
      );
    });
  }

  // Inside a caller's form the fields after the table still belong to that form.
  await r3At(group, "data-table", { width: 390 }, async (p) => {
    const { DataTable } = await import("../../../components/data-table/data-table.ts");
    await put(
      p,
      Form({
        id: "d4u-form",
        content: html`${
          DataTable<{ id: string }>({
            id: "d4u-table",
            responsive: "cards",
            columns: [{ key: "id", label: "Id", sortable: true }],
            rows: [{ id: "1" }],
            rowKey: (r) => r.id,
            buildSortHref: (key, dir) => `?sort=${key}&dir=${dir}`,
          })
        }${Input({ id: "d4u-after", name: "after" })}${Button({ label: "Save", type: "submit" })}`,
      }),
    );
    const owners = await p.evaluate(() => [
      (document.getElementById("d4u-after") as HTMLInputElement).form?.id,
      [...document.querySelectorAll<HTMLButtonElement>("#d4u button[type=submit]")].map((b) => b.form?.id).join(),
      document.querySelectorAll("#d4u form").length,
    ]);
    check(
      json(owners) === '["d4u-form","d4u-form",1]',
      `follow-ups 4: the fields after a sortable table left their form (${json(owners)})`,
    );
  });

  /* 5: rows that follow density, unchanged at the default */
  for (
    const [page, row, open, want] of [
      ["timepicker", ".timepicker__slot", ".timepicker__list", [24, 27.5, 32]],
      ["transfer", ".transfer__item", "", [25.5, 30, 34.5]],
      ["datepicker", ".datepicker__preset", ".datepicker__panel", [25.5, 30, 34.5]],
      ["datepicker", ".datepicker__apply", ".datepicker__panel", [25.5, 30, 34.5]],
      ["breadcrumb", ".breadcrumb__menu-link", "details", [30.6, 36, 41.4]],
    ] as const
  ) {
    await r3At(group, page, { still: true }, async (p) => {
      if (open) {
        await p.$$eval(open, (els) =>
          els.forEach((el) => {
            el.removeAttribute("hidden");
            if (el.matches("details")) el.setAttribute("open", "");
          }));
        await pause(400);
      }
      const got: number[] = [];
      for (const density of ["compact", "default", "comfortable"]) {
        got.push(
          await p.evaluate(
            (sel, d) => {
              document.documentElement.dataset.density = d;
              const el = [...document.querySelectorAll<HTMLElement>(sel)].find((x) => x.getClientRects().length);
              return el?.getBoundingClientRect().height ?? 0;
            },
            row,
            density,
          ),
        );
      }
      check(
        got.every((h, i) => Math.abs(h - want[i]!) < 0.6),
        `follow-ups 5: ${row} at compact, default, comfortable is ${got}, not ${want}`,
      );
    });
  }

  /* 7 and 8: a clearable date through Input, and a birth date the browser fills in */
  await r3At(group, "datepicker", {}, async (p) => {
    await put(
      p,
      html`<input id="d4u-name">${
        Input({ id: "d4u-born", name: "born", type: "date", autocomplete: "bday", clearable: true })
      }`,
    );
    await p.focus("#d4u-name");
    // As a browser's autofill writes: each part's value and its events, focus elsewhere.
    const filled = await p.evaluate(() => {
      for (const [part, value] of [["day", "7"], ["month", "1"], ["year", "1990"]]) {
        const el = document.getElementById(`d4u-born-${part}`) as HTMLInputElement;
        el.value = value;
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
      }
      const v = (id: string) => (document.getElementById(id) as HTMLInputElement).value;
      return [v("d4u-born-value"), v("d4u-born-day"), v("d4u-born-month"), document.activeElement?.id];
    });
    await p.click("#d4u .datepicker__clear");
    const cleared = await p.$eval("#d4u-born-value", (el) => (el as HTMLInputElement).value);
    check(
      json(filled) === '["1990-01-07","07","01","d4u-name"]' && cleared === "",
      `follow-ups 7, 8: a filled-in birth date and its × (${json({ filled, cleared })})`,
    );
  });
}
