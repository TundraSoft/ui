/// <reference lib="dom" />
/**
 * Date, time, month and colour pickers, and the contract `uiPicker` holds for them.
 */
import type { Page } from "puppeteer-core";
import { browser, check, fail, fileOf, pause, r3At, root } from "./harness.ts";

/**
 * Month, year and week pickers (2026-12-02): `MonthPicker` / `YearPicker`
 * (components/monthpicker) and `DatePicker({ week: true })`. Pointer and
 * keyboard picks, the grid keys with their wrap into the next page,
 * min/max, a range of months, `required` in a validated and in a plain
 * form, names in the page's language, right-to-left, 375px, forced
 * colours, a pass without JavaScript, and the ISO week-numbering year at
 * New Year (2026-12-28…2027-01-03 is 2026-W53, 2024-12-30 is 2025-W01).
 * Throughout: focus stays inside the picker.
 */
export async function pickerAsks(group: string): Promise<void> {
  if (group !== "forms") return;
  type Options = { width?: number; js?: boolean; before?: () => void };
  const open = async (name: string, o: Options = {}) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width: o.width ?? 1280, height: 900 });
    if (o.js === false) await p.setJavaScriptEnabled(false);
    else p.on("pageerror", (e) => fail(`${fileOf(name)} (pickers): pageerror: ${e}`));
    if (o.before) await p.evaluateOnNewDocument(o.before);
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };
  // A real pointer press, on an element brought into view at once (the
  // page's smooth scroll would otherwise still be moving it). A press
  // that cannot land (the element is gone, or under a panel an earlier
  // step should have closed) is an issue to report, not a crash.
  const tap = async (p: Page, selector: string) => {
    try {
      await p.$eval(selector, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      await p.click(selector);
    } catch (error) {
      fail(`forms: pickers — could not press ${selector} (${String(error).split("\n")[0]})`);
    }
  };
  const keys = async (p: Page, ...names: string[]) => {
    for (const name of names) await p.keyboard.press(name as Parameters<Page["keyboard"]["press"]>[0]);
  };
  const say = (value: unknown) => JSON.stringify(value);

  /* ------------------------------------------- MonthPicker, YearPicker */
  const read = (p: Page, id: string) =>
    p.$eval(`#${id}`, (el) => {
      const trigger = el.querySelector<HTMLButtonElement>("[data-monthpicker-trigger]")!;
      const panel = el.querySelector<HTMLElement>("[data-monthpicker-panel]")!;
      const input = el.querySelector<HTMLInputElement>("[data-monthpicker-value]")!;
      const cells = [...el.querySelectorAll<HTMLButtonElement>("[role=gridcell]")];
      const active = document.activeElement as HTMLElement | null;
      const values = (list: HTMLButtonElement[]) => list.map((c) => c.getAttribute("data-value"));
      return {
        label: el.querySelector("[data-monthpicker-label]")!.textContent,
        value: input.value,
        end: el.querySelector<HTMLInputElement>("[data-monthpicker-end]")?.value ?? null,
        type: input.type,
        shown: getComputedStyle(input).display,
        open: !panel.hidden,
        expanded: trigger.getAttribute("aria-expanded"),
        heading: el.querySelector("[data-monthpicker-heading]")!.textContent,
        focus: !active || active === document.body
          ? "body"
          : active === trigger
          ? "trigger"
          : active.getAttribute("data-value") ?? active.getAttribute("data-monthpicker-nav") ?? active.tagName,
        inside: el.contains(active),
        selected: values(cells.filter((c) => c.getAttribute("aria-selected") === "true")),
        current: values(cells.filter((c) => c.hasAttribute("aria-current"))),
        disabled: values(cells.filter((c) => c.disabled)),
        stops: cells.filter((c) => c.tabIndex === 0).length,
        texts: cells.map((c) => c.textContent),
        names: cells.map((c) => c.getAttribute("aria-label")),
        navOff: [...el.querySelectorAll("[data-monthpicker-nav][aria-disabled=true]")].map((n) =>
          n.getAttribute("data-monthpicker-nav")
        ),
      };
    });
  /** How a picker in a FormField reports: the trigger's state and the field's error text. */
  const report = (p: Page, id: string) =>
    p.$eval(`#${id}`, (el) => {
      const trigger = el.querySelector<HTMLElement>("[aria-controls]")!;
      const input = el.querySelector<HTMLInputElement>("input")!;
      return {
        invalid: trigger.getAttribute("aria-invalid"),
        border: getComputedStyle(trigger).borderTopColor,
        error: el.closest(".form-field")!.querySelector(".form-field__error")?.textContent ?? null,
        describedBy: trigger.getAttribute("aria-describedby"),
        focused: document.activeElement === trigger,
        type: input.type,
        shown: getComputedStyle(input).display,
        message: input.validationMessage,
        value: input.value,
      };
    });

  const mp = await open("monthpicker", {
    before: () => {
      const w = window as unknown as { picks: string[] };
      w.picks = [];
      document.addEventListener("monthpicker:change", (e) => {
        const d = (e as CustomEvent).detail;
        w.picks.push(`picker ${(e.target as HTMLElement).id} ${d.value}${d.valueEnd ? `..${d.valueEnd}` : ""}`);
      });
      document.addEventListener("change", (e) => {
        const t = e.target as HTMLInputElement;
        if (t.matches?.("[data-monthpicker-value]")) w.picks.push(`field ${t.name} ${t.value}`);
      });
    },
  });
  const picks = () => mp.evaluate(() => (window as unknown as { picks: string[] }).picks.splice(0));

  // Enhanced: the native field is a hidden input, the trigger words the value.
  let m = await read(mp, "cat-mp-1");
  check(
    m.type === "hidden" && m.label === "September 2026" && !m.open && m.expanded === "false" && m.stops === 1,
    `forms: MonthPicker at rest (${say({ type: m.type, label: m.label, open: m.open, stops: m.stops })})`,
  );

  // The trigger opens the pick's year with focus on the pick; a pointer
  // pick writes the field, relabels, fires both events, closes, and
  // leaves focus on the trigger.
  await tap(mp, "#cat-mp-1 [data-monthpicker-trigger]");
  await pause();
  m = await read(mp, "cat-mp-1");
  check(
    m.open && m.expanded === "true" && m.heading === "2026" && m.focus === "2026-09" &&
      m.selected.join() === "2026-09" && m.current.join() === "2026-09" && m.texts[0] === "Jan" &&
      m.names[8] === "September 2026",
    `forms: MonthPicker opens on the pick with focus in the grid (${say(m)})`,
  );
  // While focus is in the picker a press must not take it out (Safari
  // gives a pressed button no focus): the press's default is cancelled.
  const guarded = await mp.evaluate(() => {
    const press = (el: Element) => !el.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }));
    const inside = press(document.querySelector('#cat-mp-1 [data-value="2026-05"]')!);
    const outside = press(document.querySelector("#cat-mp-bounds [data-monthpicker-trigger]")!);
    return { inside, outside };
  });
  check(
    guarded.inside && !guarded.outside,
    `forms: a press on a cell while focus is in the picker must keep focus there (${say(guarded)})`,
  );
  await tap(mp, '#cat-mp-1 [data-value="2026-03"]');
  await pause();
  m = await read(mp, "cat-mp-1");
  let fired = await picks();
  check(
    m.value === "2026-03" && m.label === "March 2026" && !m.open && m.focus === "trigger" &&
      fired.join("|") === "field m1 2026-03|picker cat-mp-1 2026-03",
    `forms: a MonthPicker pointer pick (${
      say({ value: m.value, label: m.label, open: m.open, focus: m.focus, fired })
    })`,
  );

  // Keyboard: Enter opens; the arrows move a cell and carry on into the
  // next and the previous year; PageDown/PageUp turn the year; Home/End
  // are the row's ends and Ctrl+Home the year's start; Space picks.
  const walk: [string[], string, string][] = [
    [["Enter"], "2026-03", "2026"],
    [["ArrowRight"], "2026-04", "2026"],
    [["ArrowDown"], "2026-07", "2026"],
    [["ArrowDown", "ArrowDown"], "2027-01", "2027"],
    [["ArrowLeft"], "2026-12", "2026"],
    [["ArrowUp"], "2026-09", "2026"],
    [["PageDown"], "2027-09", "2027"],
    [["Home"], "2027-07", "2027"],
    [["End"], "2027-09", "2027"],
    [["Control+Home"], "2027-01", "2027"],
    [["Control+End"], "2027-12", "2027"],
    [["PageUp", "PageUp"], "2025-12", "2025"],
    [["ArrowRight"], "2026-01", "2026"],
  ];
  for (const [press, at, heading] of walk) {
    for (const key of press) {
      if (key.startsWith("Control+")) {
        await mp.keyboard.down("Control");
        await keys(mp, key.slice(8));
        await mp.keyboard.up("Control");
      } else await keys(mp, key);
    }
    m = await read(mp, "cat-mp-1");
    check(
      m.focus === at && m.heading === heading && m.inside && m.stops === 1,
      `forms: MonthPicker ${press.join("+")} → ${at} (${say({ focus: m.focus, heading: m.heading, stops: m.stops })})`,
    );
  }
  await keys(mp, "Space");
  await pause();
  m = await read(mp, "cat-mp-1");
  fired = await picks();
  check(
    m.value === "2026-01" && m.label === "January 2026" && !m.open && m.focus === "trigger" && fired.length === 2,
    `forms: a MonthPicker keyboard pick (${
      say({ value: m.value, label: m.label, open: m.open, focus: m.focus, fired })
    })`,
  );
  // ArrowDown on the trigger opens too; Escape closes, keeps the value
  // and returns focus to the trigger.
  await keys(mp, "ArrowDown");
  await pause();
  const reopened = await read(mp, "cat-mp-1");
  await keys(mp, "ArrowRight", "Escape");
  await pause();
  m = await read(mp, "cat-mp-1");
  check(
    reopened.open && reopened.focus === "2026-01" && !m.open && m.focus === "trigger" && m.value === "2026-01",
    `forms: MonthPicker ArrowDown opens, Escape closes with focus on the trigger (${
      say({ reopened: reopened.focus, open: m.open, focus: m.focus, value: m.value })
    })`,
  );
  // Focus moving to another control closes a floating panel.
  await keys(mp, "Enter");
  await pause();
  await mp.focus("#cat-mp-bounds [data-monthpicker-trigger]");
  await pause();
  check(!(await read(mp, "cat-mp-1")).open, "forms: MonthPicker must close when focus moves to another control");

  // min/max (March 2026 to June 2027, nothing picked): focus opens on the
  // current month, cells outside are disabled, the keys stop at the
  // bounds, and a page with nothing to pick cannot be turned to — its
  // button stays focusable.
  await keys(mp, "Enter");
  await pause();
  m = await read(mp, "cat-mp-bounds");
  check(
    m.open && m.focus === "2026-09" && m.disabled.join() === "2026-01,2026-02" && m.navOff.join() === "prev",
    `forms: MonthPicker min/max on opening (${say({ focus: m.focus, disabled: m.disabled, navOff: m.navOff })})`,
  );
  await keys(mp, "ArrowUp", "ArrowUp", "ArrowUp", "PageUp", "ArrowLeft");
  m = await read(mp, "cat-mp-bounds");
  check(m.focus === "2026-03" && m.heading === "2026", `forms: MonthPicker keys stop at min (${m.focus})`);
  await keys(mp, "PageDown", "PageDown", "End");
  m = await read(mp, "cat-mp-bounds");
  check(
    m.focus === "2027-06" && m.heading === "2027" && m.navOff.join() === "next" &&
      m.disabled.join() === "2027-07,2027-08,2027-09,2027-10,2027-11,2027-12",
    `forms: MonthPicker keys stop at max (${say({ focus: m.focus, navOff: m.navOff, disabled: m.disabled })})`,
  );
  await tap(mp, '#cat-mp-bounds [data-monthpicker-nav="next"]');
  await tap(mp, '#cat-mp-bounds [data-monthpicker-nav="prev"]');
  m = await read(mp, "cat-mp-bounds");
  check(
    m.heading === "2026" && m.focus === "prev" && m.inside && m.navOff.join() === "prev" && m.open,
    `forms: MonthPicker year buttons — the off one does nothing, focus stays on the pressed one (${
      say({ heading: m.heading, focus: m.focus, navOff: m.navOff })
    })`,
  );
  await mp.$eval('#cat-mp-bounds [data-value="2026-02"]', (el) => (el as HTMLElement).click());
  m = await read(mp, "cat-mp-bounds");
  check(m.value === "" && m.label === "Pick a month", `forms: a month before min must not be picked (${m.value})`);
  await keys(mp, "Escape");
  await pause();

  // A range, inline: the first pick is the start, the next one on or
  // after it the end; the months between are marked; an inline panel
  // stays open and focus stays on the picked cell.
  const between = () =>
    mp.$$eval("#cat-mp-range .monthpicker__cell--in-range", (els) => ({
      values: els.map((e) => e.getAttribute("data-value")),
      painted: els.every((e) =>
        getComputedStyle(e).backgroundColor !==
          getComputedStyle(document.querySelector('#cat-mp-range [data-value="2026-12"]')!).backgroundColor
      ),
    }));
  m = await read(mp, "cat-mp-range");
  let mid = await between();
  check(
    m.label === "Mar 2026 – Jun 2026" && m.value === "2026-03" && m.end === "2026-06" &&
      m.selected.join() === "2026-03,2026-06" && mid.values.join() === "2026-04,2026-05" && mid.painted,
    `forms: MonthPicker range as rendered (${say({ label: m.label, selected: m.selected, mid })})`,
  );
  await tap(mp, '#cat-mp-range [data-value="2026-08"]');
  m = await read(mp, "cat-mp-range");
  check(
    m.value === "2026-08" && m.end === "" && m.label === "Aug 2026 – End month" && m.open && m.focus === "2026-08",
    `forms: a range's first pick (${say({ value: m.value, end: m.end, label: m.label, focus: m.focus })})`,
  );
  await tap(mp, '#cat-mp-range [data-value="2026-02"]');
  m = await read(mp, "cat-mp-range");
  check(m.value === "2026-02" && m.end === "", `forms: a pick before the start restarts the range (${m.value})`);
  await tap(mp, '#cat-mp-range [data-value="2026-05"]');
  m = await read(mp, "cat-mp-range");
  mid = await between();
  fired = await picks();
  check(
    m.value === "2026-02" && m.end === "2026-05" && m.label === "Feb 2026 – May 2026" && m.open &&
      m.focus === "2026-05" && mid.values.join() === "2026-03,2026-04" &&
      fired[fired.length - 1] === "picker cat-mp-range 2026-02..2026-05",
    `forms: a range's second pick (${say({ value: m.value, end: m.end, label: m.label, focus: m.focus, mid, fired })})`,
  );
  // An inline picker is page content: a click elsewhere leaves it open.
  await mp.click("h1");
  await pause();
  check((await read(mp, "cat-mp-range")).open, "forms: an inline MonthPicker must stay open on an outside click");

  // Required, in a validated form: Save with nothing picked keeps the
  // page and reports on each trigger; a pick clears its own message. The
  // slot is named for the element the error is reported on (the trigger,
  // form.js's one-owner rule), not the hidden field behind it.
  let r = await report(mp, "cat-mp-req");
  check(
    r.type === "month" && r.shown === "none" && r.invalid === null,
    `forms: a required MonthPicker's field must stay a (hidden) month input (${say(r)})`,
  );
  const restingBorder = r.border;
  const urlBefore = mp.url();
  await tap(mp, "#cat-mp-form button[type=submit]");
  await pause();
  r = await report(mp, "cat-mp-req");
  const y = await report(mp, "cat-yp-req");
  check(
    mp.url() === urlBefore && r.invalid === "true" && r.error === "Pick a billing month." && r.focused &&
      r.border !== restingBorder && (r.describedBy ?? "").includes("cat-mp-req-trigger-error") &&
      y.invalid === "true" && y.error === "Pick a tax year." && y.type === "number",
    `forms: required Month/YearPicker let an empty form through (${say({ r, y })})`,
  );
  await keys(mp, "Enter");
  await pause();
  await keys(mp, "ArrowLeft", "Enter");
  await pause();
  r = await report(mp, "cat-mp-req");
  check(
    r.invalid === null && r.error === null && r.value === "2026-08" && r.focused &&
      r.describedBy === "cat-mp-req-help",
    `forms: picking a month leaves the required error up (${say(r)})`,
  );
  await tap(mp, "#cat-yp-req [data-monthpicker-trigger]");
  await pause();
  let yp = await read(mp, "cat-yp-req");
  check(
    yp.open && yp.heading === "2016 – 2027" && yp.focus === "2026" && yp.disabled.join() === "2027",
    `forms: YearPicker with max 2026 (${say({ heading: yp.heading, focus: yp.focus, disabled: yp.disabled })})`,
  );
  await tap(mp, '#cat-yp-req [data-value="2024"]');
  await pause();
  const yAfter = await report(mp, "cat-yp-req");
  const formValid = await mp.$eval("#cat-mp-form", (f) => (f as HTMLFormElement).checkValidity());
  check(
    yAfter.invalid === null && yAfter.error === null && yAfter.value === "2024" && formValid,
    `forms: picking a year leaves the required error up (${say({ yAfter, formValid })})`,
  );

  // Required range in a plain form: the browser's own check is reported
  // on the picker, and a start without an end is not an answer.
  await tap(mp, "#cat-mp-plain button[type=submit]");
  await pause();
  r = await report(mp, "cat-mp-req-range");
  check(
    mp.url() === urlBefore && r.invalid === "true" && r.error === "Pick the months the report covers.",
    `forms: a required month range in a plain form is not reported on the picker (${say(r)})`,
  );
  await tap(mp, "#cat-mp-req-range [data-monthpicker-trigger]");
  await pause();
  await tap(mp, '#cat-mp-req-range [data-value="2026-04"]');
  await pause();
  r = await report(mp, "cat-mp-req-range");
  const stillOpen = (await read(mp, "cat-mp-req-range")).open;
  check(
    r.message === "Pick the last month too." && r.error === "Pick the last month too." && stillOpen,
    `forms: a required month range with no end counts as answered (${say({ r, stillOpen })})`,
  );
  await tap(mp, '#cat-mp-req-range [data-value="2026-06"]');
  await pause();
  r = await report(mp, "cat-mp-req-range");
  check(
    r.invalid === null && r.error === null && r.message === "" && r.focused,
    `forms: a complete required month range still shows its error (${say(r)})`,
  );

  // Server-side error, disabled, and the toolbar filter's name.
  const states = await mp.evaluate(() => {
    const q = (s: string) => document.querySelector<HTMLElement>(s)!;
    const bad = q("#cat-mp-invalid-trigger");
    const off = q("#cat-mp-disabled-trigger") as HTMLButtonElement;
    off.click();
    return {
      invalid: bad.getAttribute("aria-invalid"),
      describedBy: bad.getAttribute("aria-describedby"),
      differs: getComputedStyle(bad).borderTopColor !== getComputedStyle(q("#cat-mp-end-trigger")).borderTopColor,
      disabled: off.disabled && q("#cat-mp-disabled-panel").hidden,
      group: `${q("#cat-mp-end").getAttribute("role")}:${q("#cat-mp-end").getAttribute("aria-label")}`,
    };
  });
  check(
    states.invalid === "true" && states.describedBy === "cat-mp-invalid-error" && states.differs && states.disabled &&
      states.group === "group:Statement month",
    `forms: MonthPicker invalid / disabled / ariaLabel (${say(states)})`,
  );

  // Right to left: the grid runs from the right, and ← is "next".
  await mp.focus('#cat-mp-rtl [data-value="2026-02"]');
  const mirrored = await mp.evaluate(() => {
    const x = (v: string) => document.querySelector(`#cat-mp-rtl [data-value="${v}"]`)!.getBoundingClientRect().left;
    return x("2026-01") > x("2026-02") && x("2026-02") > x("2026-03");
  });
  await keys(mp, "ArrowLeft");
  const rtlNext = (await read(mp, "cat-mp-rtl")).focus;
  await keys(mp, "ArrowRight", "ArrowRight");
  const rtlPrev = (await read(mp, "cat-mp-rtl")).focus;
  check(
    mirrored && rtlNext === "2026-03" && rtlPrev === "2026-01",
    `forms: MonthPicker right-to-left (${say({ mirrored, rtlNext, rtlPrev })})`,
  );

  // YearPicker: twelve years to a page, the same keys, min/max.
  await tap(mp, "#cat-yp-1 [data-monthpicker-trigger]");
  await pause();
  yp = await read(mp, "cat-yp-1");
  check(
    yp.open && yp.heading === "2016 – 2027" && yp.focus === "2026" && yp.texts.join() ===
        "2016,2017,2018,2019,2020,2021,2022,2023,2024,2025,2026,2027" &&
      yp.current.join() === "2026" &&
      yp.type === "hidden",
    `forms: YearPicker opens on the pick's page (${say(yp)})`,
  );
  await keys(mp, "ArrowRight", "ArrowRight");
  const nextPage = await read(mp, "cat-yp-1");
  await keys(mp, "PageUp", "ArrowUp");
  const back = await read(mp, "cat-yp-1");
  await keys(mp, "Enter");
  await pause();
  yp = await read(mp, "cat-yp-1");
  check(
    nextPage.focus === "2028" && nextPage.heading === "2028 – 2039" && back.focus === "2013" &&
      back.heading === "2004 – 2015" && yp.value === "2013" && yp.label === "2013" && !yp.open &&
      yp.focus === "trigger",
    `forms: YearPicker keys and pick (${
      say({
        next: [nextPage.focus, nextPage.heading],
        back: [back.focus, back.heading],
        value: yp.value,
        focus: yp.focus,
      })
    })`,
  );
  yp = await read(mp, "cat-yp-inline");
  check(
    yp.disabled.join() === "2016,2017,2018,2019" && yp.navOff.join() === "prev" && yp.open,
    `forms: YearPicker min 2020 (${say({ disabled: yp.disabled, navOff: yp.navOff })})`,
  );
  await tap(mp, '#cat-yp-inline [data-monthpicker-nav="next"]');
  const turned = await read(mp, "cat-yp-inline");
  await tap(mp, '#cat-yp-inline [data-value="2029"]');
  yp = await read(mp, "cat-yp-inline");
  check(
    turned.heading === "2028 – 2039" && turned.focus === "next" && turned.navOff.join() === "next" &&
      turned.disabled.length === 9 && yp.value === "2029" && yp.open && yp.focus === "2029" &&
      yp.selected.join() === "2029",
    `forms: YearPicker page turn and inline pick (${
      say({ heading: turned.heading, focus: turned.focus, navOff: turned.navOff, value: yp.value, after: yp.focus })
    })`,
  );
  check(
    (await mp.$eval("#cat-yp-labels", (el) =>
      [
        el.querySelector("[data-monthpicker-label]")!.textContent,
        el.querySelector("[data-monthpicker-panel]")!.getAttribute("aria-label"),
        el.querySelector('[data-monthpicker-nav="prev"]')!.getAttribute("aria-label"),
      ].join("|"))) === "Any vintage|Vintages|Earlier",
    "forms: YearPicker labels are not all rendered",
  );

  // A swap elsewhere re-runs init: nothing a person did is undone.
  await mp.evaluate(() => document.body.dispatchEvent(new CustomEvent("rapid:swapped", { bubbles: true, detail: {} })));
  yp = await read(mp, "cat-yp-inline");
  m = await read(mp, "cat-mp-range");
  check(
    yp.heading === "2028 – 2039" && yp.value === "2029" && yp.focus === "2029" && m.value === "2026-02" &&
      m.label === "Feb 2026 – May 2026",
    `forms: a swap elsewhere must not reset a picker (${
      say({ heading: yp.heading, focus: yp.focus, range: m.label })
    })`,
  );

  // Names: the page's language through Intl; names set on the template
  // stay whatever the language.
  const frenchBefore = await read(mp, "cat-mp-fr");
  const expected = await mp.evaluate(() => {
    document.documentElement.lang = "fr";
    for (const id of ["cat-mp-1", "cat-mp-fr"]) {
      document.getElementById(id)!.dispatchEvent(new CustomEvent("monthpicker:refresh", { bubbles: true }));
    }
    const at = Date.UTC(2026, 0, 15);
    const format = (options: Intl.DateTimeFormatOptions) =>
      new Intl.DateTimeFormat("fr", { timeZone: "UTC", ...options }).format(at);
    return { text: format({ month: "short" }), long: format({ month: "long", year: "numeric" }) };
  });
  m = await read(mp, "cat-mp-1");
  const frenchAfter = await read(mp, "cat-mp-fr");
  check(
    expected.text !== "Jan" && m.texts[0] === expected.text && m.names[0] === expected.long &&
      m.label === expected.long,
    `forms: MonthPicker names must follow the page's language (${say({ expected, text: m.texts[0], label: m.label })})`,
  );
  check(
    frenchBefore.texts[0] === "janv." && frenchBefore.label === "août 2026" && frenchBefore.names[7] === "août 2026" &&
      frenchAfter.texts.join() === frenchBefore.texts.join() && frenchAfter.label === "août 2026",
    `forms: names set on the template must be kept (${say({ before: frenchBefore.texts, after: frenchAfter.texts })})`,
  );
  await mp.close();

  // Without Intl the names the server rendered are what a later page of
  // the grid, and the trigger, are written with.
  const plainNames = await open("monthpicker", {
    before: () => {
      (Intl as unknown as { DateTimeFormat: unknown }).DateTimeFormat = function () {
        throw new Error("no Intl here");
      };
    },
  });
  await tap(plainNames, "#cat-mp-1 [data-monthpicker-trigger]");
  await pause();
  await keys(plainNames, "PageDown", "ArrowLeft", "Enter");
  await pause();
  m = await read(plainNames, "cat-mp-1");
  check(
    m.value === "2027-08" && m.label === "August 2027" && m.texts[11] === "Dec" && m.names[11] === "December 2027",
    `forms: MonthPicker without Intl (${say({ value: m.value, label: m.label, last: m.names[11] })})`,
  );
  await plainNames.close();

  // Forced colours replace every background (the pick's fill would be the
  // page's own ground): the pick takes the system's highlight, a month
  // inside a range its border, and the current month an underline.
  const forced = await open("monthpicker");
  await forced.emulateMediaFeatures([{ name: "forced-colors", value: "active" }]);
  const contrast = await forced.evaluate(() => {
    const of = (v: string) => getComputedStyle(document.querySelector(`#cat-mp-range [data-value="${v}"]`)!);
    const probe = document.body.appendChild(document.createElement("span"));
    probe.style.color = "Highlight";
    const highlight = getComputedStyle(probe).color;
    probe.remove();
    return {
      active: matchMedia("(forced-colors: active)").matches,
      highlight,
      picked: of("2026-03").backgroundColor,
      plain: of("2026-12").backgroundColor,
      between: of("2026-04").borderTopColor,
      plainBorder: of("2026-12").borderTopColor,
      current: of("2026-09").textDecorationLine,
    };
  });
  check(
    contrast.active && contrast.picked === contrast.highlight && contrast.plain !== contrast.highlight &&
      contrast.between === contrast.highlight && contrast.plainBorder !== contrast.highlight &&
      contrast.current === "underline",
    `forms: MonthPicker's pick, range and current month must show in forced colours (${say(contrast)})`,
  );
  await forced.close();

  // 375px: a floating panel stays inside the viewport, at either edge.
  const phone = await open("monthpicker", { width: 375 });
  for (const id of ["cat-mp-1", "cat-mp-bounds", "cat-mp-end", "cat-yp-1"]) {
    await tap(phone, `#${id} [data-monthpicker-trigger]`);
    await pause(400);
    const fit = await phone.$eval(`#${id}-panel`, (el) => {
      const box = el.getBoundingClientRect();
      return {
        left: Math.round(box.left),
        right: Math.round(box.right),
        width: innerWidth,
        overflow: document.documentElement.scrollWidth - innerWidth,
        hidden: (el as HTMLElement).hidden,
      };
    });
    check(
      !fit.hidden && fit.left >= 0 && fit.right <= fit.width && fit.overflow <= 0,
      `forms: #${id} panel at 375px runs off the viewport (${say(fit)})`,
    );
    await keys(phone, "Escape");
    await pause();
  }
  await phone.close();

  // Without JavaScript the native fields are the controls: a month field
  // (a text box where the browser has none — the pattern covers that),
  // and a number field for the year; the trigger and the panel are gone.
  const bare = await open("monthpicker", { js: false });
  const native = await bare.evaluate(() => {
    const field = (id: string) => {
      const input = document.getElementById(`${id}-value`) as HTMLInputElement;
      const root = document.getElementById(id)!;
      const shown = (el: Element | null) => !!el && getComputedStyle(el).display !== "none";
      return {
        type: input.getAttribute("type"),
        name: input.name,
        value: input.value,
        min: input.min,
        max: input.max,
        step: input.step,
        pattern: input.pattern,
        placeholder: input.placeholder,
        required: input.required,
        input: shown(input),
        trigger: shown(root.querySelector("[data-monthpicker-trigger]")),
        panel: shown(root.querySelector("[data-monthpicker-panel]")),
      };
    };
    // What Firefox and desktop Safari make of type="month": a text box.
    const typed = (value: string) => {
      const input = document.getElementById("cat-mp-bounds-value") as HTMLInputElement;
      input.type = "text";
      input.value = value;
      return input.validity.patternMismatch;
    };
    const end = document.getElementById("cat-mp-range-value-end") as HTMLInputElement;
    return {
      month: field("cat-mp-1"),
      bounds: field("cat-mp-bounds"),
      required: field("cat-mp-req"),
      inline: field("cat-mp-range"),
      end: `${end.type}:${end.name}:${end.value}`,
      year: field("cat-yp-inline"),
      typed: { good: typed("2026-09"), month13: typed("2026-13"), loose: typed("2026-9"), word: typed("Sept 2026") },
    };
  });
  check(
    native.month.type === "month" && native.month.name === "m1" && native.month.value === "2026-09" &&
      native.month.input && !native.month.trigger && !native.month.panel && native.month.placeholder === "YYYY-MM" &&
      native.bounds.min === "2026-03" && native.bounds.max === "2027-06" && native.required.required &&
      native.inline.input && !native.inline.panel && native.end === "month:span_end:2026-06",
    `forms: MonthPicker without JavaScript (${say(native)})`,
  );
  check(
    !native.typed.good && native.typed.month13 && native.typed.loose && native.typed.word,
    `forms: the month field's pattern must accept YYYY-MM and nothing else (${say(native.typed)})`,
  );
  check(
    native.year.type === "number" && native.year.min === "2020" && native.year.max === "2030" &&
      native.year.step === "1" && native.year.input && !native.year.trigger && !native.year.panel,
    `forms: YearPicker without JavaScript (${say(native.year)})`,
  );
  await bare.close();

  /* ------------------------------------------------ DatePicker, by week */
  const week = (p: Page, id: string) =>
    p.$eval(`#${id}`, (el) => {
      const trigger = el.querySelector<HTMLElement>("[data-datepicker-trigger]")!;
      const input = el.querySelector<HTMLInputElement>("[data-datepicker-start]")!;
      const rows = [...el.querySelectorAll<HTMLElement>("[data-week]")];
      const active = document.activeElement as HTMLElement | null;
      return {
        label: el.querySelector("[data-datepicker-label]")!.textContent,
        value: input.value,
        type: input.type,
        open: !el.querySelector<HTMLElement>(".datepicker__panel")!.hidden,
        month: el.querySelector(".datepicker__month")!.textContent,
        head: el.querySelector(".datepicker__weekdays")!.firstElementChild!.textContent,
        rows: rows.map((row) => row.getAttribute("data-week")),
        numbers: rows.map((row) => row.querySelector(".datepicker__weeknumber")!.textContent).join(),
        pressed: [...el.querySelectorAll("button[data-day][aria-pressed=true]")].map((b) => b.getAttribute("data-day")),
        off: rows.filter((row) => [...row.querySelectorAll("button")].every((b) => b.disabled)).map((row) =>
          row.getAttribute("data-week")
        ),
        focus: !active || active === document.body
          ? "body"
          : active === trigger
          ? "trigger"
          : active.getAttribute("data-day") ?? active.tagName,
      };
    });
  const dp = await open("datepicker");
  let w = await week(dp, "cat-dp-week");
  check(
    w.type === "hidden" && w.value === "2026-W49" && w.label === "Week 49, 2026",
    `forms: week mode at rest (${say({ type: w.type, value: w.value, label: w.label })})`,
  );
  await tap(dp, "#cat-dp-week [data-datepicker-trigger]");
  await pause(400);
  w = await week(dp, "cat-dp-week");
  check(
    w.open && w.month === "December 2026" && w.head === "Wk" && w.numbers === "49,50,51,52,53" &&
      w.rows.join() === "2026-W49,2026-W50,2026-W51,2026-W52,2026-W53" &&
      w.pressed.join() === "2026-11-30,2026-12-01,2026-12-02,2026-12-03,2026-12-04,2026-12-05,2026-12-06",
    `forms: week mode shows a week-number column and the picked week (${say(w)})`,
  );
  // A day under the pointer, or holding focus, lights up its whole row.
  const rowGround = (day: string) =>
    dp.$eval(
      `#cat-dp-week button[data-day="${day}"]`,
      (el) => getComputedStyle(el.closest("[data-week]")!).backgroundColor,
    );
  const restGround = await rowGround("2026-12-23");
  await dp.hover('#cat-dp-week button[data-day="2026-12-17"]');
  const hoverGround = await rowGround("2026-12-17");
  await dp.focus('#cat-dp-week button[data-day="2026-12-23"]');
  const focusGround = await rowGround("2026-12-23");
  check(
    hoverGround !== restGround && focusGround === hoverGround,
    `forms: week mode must light up the row of a hovered or focused day (${
      say({ restGround, hoverGround, focusGround })
    })`,
  );
  // The arrows walk days and weeks, and turn the month when they run out.
  await dp.focus('#cat-dp-week button[data-day="2026-12-02"]');
  await keys(dp, "ArrowDown", "ArrowRight");
  const walked = (await week(dp, "cat-dp-week")).focus;
  await keys(dp, "ArrowUp", "ArrowUp", "ArrowUp");
  w = await week(dp, "cat-dp-week");
  check(
    walked === "2026-12-10" && w.focus === "2026-11-19" && w.month === "November 2026" && w.open,
    `forms: week mode arrow keys (${say({ walked, focus: w.focus, month: w.month })})`,
  );
  await keys(dp, "Enter");
  await pause(400);
  w = await week(dp, "cat-dp-week");
  check(
    w.value === "2026-W47" && w.label === "Week 47, 2026" && !w.open && w.focus === "trigger",
    `forms: a week picked from the keyboard (${say({ value: w.value, label: w.label, open: w.open, focus: w.focus })})`,
  );
  // The week number takes its row's week too.
  await tap(dp, "#cat-dp-week [data-datepicker-trigger]");
  await pause(400);
  await tap(dp, '#cat-dp-week [data-week="2026-W45"] .datepicker__weeknumber');
  await pause(400);
  w = await week(dp, "cat-dp-week");
  check(w.value === "2026-W45" && w.label === "Week 45, 2026", `forms: a press on the week number (${w.value})`);

  // min/max are weeks: whole rows are off, and neither the pointer nor
  // the keys get into them.
  await tap(dp, "#cat-dp-week-bounds [data-datepicker-trigger]");
  await pause(400);
  w = await week(dp, "cat-dp-week-bounds");
  await dp.$eval('#cat-dp-week-bounds button[data-day="2026-12-16"]', (el) => (el as HTMLElement).click());
  await dp.focus('#cat-dp-week-bounds button[data-day="2026-12-09"]');
  await keys(dp, "ArrowDown");
  const held = await week(dp, "cat-dp-week-bounds");
  check(
    w.off.join() === "2026-W51,2026-W52,2026-W53" && held.value === "" && held.label === "Pick a week" &&
      held.focus === "2026-12-09" && held.open,
    `forms: week mode min/max (${say({ off: w.off, value: held.value, focus: held.focus })})`,
  );
  // The same once the script has drawn the rows: November starts with
  // week 44, which is before min, and December is as the server drew it.
  await tap(dp, '#cat-dp-week-bounds [data-nav="prev"]');
  const november = await week(dp, "cat-dp-week-bounds");
  await tap(dp, '#cat-dp-week-bounds [data-nav="next"]');
  const december = await week(dp, "cat-dp-week-bounds");
  check(
    november.month === "November 2026" && november.off.join() === "2026-W44" &&
      november.numbers === "44,45,46,47,48,49" &&
      december.off.join() === "2026-W51,2026-W52,2026-W53",
    `forms: week mode min/max after a month change (${say({ november: november.off, december: december.off })})`,
  );
  await keys(dp, "Escape");
  await pause(400);

  // New Year. 28 December 2026 to 3 January 2027 is week 53 of 2026 — the
  // year is the week's, not the calendar's — and 30 December 2024 is
  // already week 1 of 2025.
  const pickDay = async (day: string) => {
    if (!(await week(dp, "cat-dp-week-ny")).open) {
      await tap(dp, "#cat-dp-week-ny [data-datepicker-trigger]");
      await pause(400);
    }
    await tap(dp, `#cat-dp-week-ny button[data-day="${day}"]`);
    await pause(400);
    return week(dp, "cat-dp-week-ny");
  };
  for (const day of ["2026-12-28", "2026-12-31", "2027-01-01", "2027-01-03"]) {
    w = await pickDay(day);
    check(
      w.value === "2026-W53" && w.label === "Week 53, 2026",
      `forms: ${day} must be picked as 2026-W53 (${w.value}, "${w.label}")`,
    );
  }
  await tap(dp, "#cat-dp-week-ny [data-datepicker-trigger]");
  await pause(400);
  w = await week(dp, "cat-dp-week-ny");
  check(
    w.month === "December 2026" &&
      w.pressed.join() === "2026-12-28,2026-12-29,2026-12-30,2026-12-31,2027-01-01,2027-01-02,2027-01-03",
    `forms: week 53 of 2026 must be shown in December 2026, across New Year (${
      say({ month: w.month, pressed: w.pressed })
    })`,
  );
  await tap(dp, '#cat-dp-week-ny [data-nav="next"]');
  w = await pickDay("2027-01-04");
  check(w.value === "2027-W01", `forms: 2027-01-04 must be picked as 2027-W01 (${w.value})`);
  await tap(dp, "#cat-dp-week-ny [data-datepicker-trigger]");
  await pause(400);
  await tap(dp, '#cat-dp-week-ny [data-nav="prev-year"]');
  await tap(dp, '#cat-dp-week-ny [data-nav="prev-year"]');
  await tap(dp, '#cat-dp-week-ny [data-nav="prev"]');
  w = await week(dp, "cat-dp-week-ny");
  check(
    w.month === "December 2024" && w.rows[w.rows.length - 1] === "2025-W01" && w.numbers === "48,49,50,51,52,1",
    `forms: December 2024 must end with week 1 of 2025 (${say({ month: w.month, rows: w.rows })})`,
  );
  w = await pickDay("2024-12-30");
  check(
    w.value === "2025-W01" && w.label === "Week 1, 2025",
    `forms: 2024-12-30 must be picked as 2025-W01 (${w.value}, "${w.label}")`,
  );
  // A week set from outside is shown in the month its Thursday is in.
  await dp.$eval(
    "#cat-dp-week",
    (el) => el.dispatchEvent(new CustomEvent("datepicker:refresh", { bubbles: true, detail: { value: "2025-W01" } })),
  );
  await tap(dp, "#cat-dp-week [data-datepicker-trigger]");
  await pause(400);
  w = await week(dp, "cat-dp-week");
  check(
    w.label === "Week 1, 2025" && w.month === "January 2025" && w.pressed[0] === "2024-12-30" &&
      w.pressed.length === 7,
    `forms: week 1 of 2025 must be shown in January 2025 (${
      say({ label: w.label, month: w.month, pressed: w.pressed })
    })`,
  );
  await keys(dp, "Escape");
  await pause(400);

  // Required, in a validated form; and the template's own wording.
  r = await report(dp, "cat-dp-week-req");
  check(
    r.type === "week" && r.shown === "none" && r.invalid === null,
    `forms: a required week picker's field must stay a (hidden) week input (${say(r)})`,
  );
  const dpUrl = dp.url();
  await tap(dp, "#cat-dp-week-form button[type=submit]");
  await pause();
  r = await report(dp, "cat-dp-week-req");
  check(
    dp.url() === dpUrl && r.invalid === "true" && r.error === "Pick a week." && r.focused,
    `forms: a required week picker lets an empty form through (${say(r)})`,
  );
  await keys(dp, "Enter");
  await pause(400);
  await tap(dp, '#cat-dp-week-req button[data-day="2026-12-02"]');
  await pause(400);
  r = await report(dp, "cat-dp-week-req");
  w = await week(dp, "cat-dp-week-req");
  check(
    r.invalid === null && r.error === null && r.value === "2026-W49" && w.label === "Wk 49 · 2026",
    `forms: picking a week leaves the required error up (${say({ r, label: w.label })})`,
  );

  // A repaint replaces the day buttons: a range's first pick must leave
  // focus on the day that was picked, not on nothing.
  await tap(dp, '#cat-dp-2 button[data-day="2026-09-10"]');
  const kept = await dp.evaluate(() => (document.activeElement as HTMLElement | null)?.getAttribute("data-day"));
  check(kept === "2026-09-10", `forms: a range's first pick drops focus (on ${kept ?? "nothing"})`);
  await dp.close();

  // Without JavaScript: a native week field, with a pattern for the
  // browsers that show a text box there.
  const bareWeek = await open("datepicker", { js: false });
  const nativeWeek = await bareWeek.evaluate(() => {
    const input = document.getElementById("cat-dp-week-value") as HTMLInputElement;
    const bounds = document.getElementById("cat-dp-week-bounds-value") as HTMLInputElement;
    const root = document.getElementById("cat-dp-week")!;
    const shown = (el: Element | null) => !!el && getComputedStyle(el).display !== "none";
    const before = {
      type: input.getAttribute("type"),
      name: input.name,
      value: input.value,
      placeholder: input.placeholder,
      min: bounds.min,
      max: bounds.max,
      input: shown(input),
      trigger: shown(root.querySelector("[data-datepicker-trigger]")),
      panel: shown(root.querySelector(".datepicker__panel")),
      date: (document.querySelector("#cat-dp-1 [data-datepicker-start]") as HTMLInputElement).getAttribute("type"),
    };
    const typed = (value: string) => {
      input.type = "text";
      input.value = value;
      return input.validity.patternMismatch;
    };
    return {
      ...before,
      typed: { good: typed("2026-W53"), week54: typed("2026-W54"), week0: typed("2026-W00"), loose: typed("2026-W5") },
    };
  });
  check(
    nativeWeek.type === "week" && nativeWeek.name === "wk" && nativeWeek.value === "2026-W49" &&
      nativeWeek.placeholder === "YYYY-Www" && nativeWeek.min === "2026-W45" && nativeWeek.max === "2026-W50" &&
      nativeWeek.input && !nativeWeek.trigger && !nativeWeek.panel && nativeWeek.date === "date",
    `forms: week mode without JavaScript (${say(nativeWeek)})`,
  );
  check(
    !nativeWeek.typed.good && nativeWeek.typed.week54 && nativeWeek.typed.week0 && nativeWeek.typed.loose,
    `forms: the week field's pattern must accept YYYY-Www and nothing else (${say(nativeWeek.typed)})`,
  );
  await bareWeek.close();
}

/**
 * UI review: pickers. One shell for every floating picker (uiPicker: flip,
 * fit, uiLayer, focus without scrolling), the DatePicker's grid keys, the
 * hovered selected day, tones, sizes, clearable, hour12, required/invalid
 * on Segmented/Switch/Rating, the B1 typed-text drop, disabled choice text.
 */
export async function uiReviewPickers(group: string): Promise<void> {
  if (group !== "forms") return;
  const open = async (name: string, width = 1280, height = 800) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width, height });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (pickers review): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };
  const block = async (what: string, run: () => Promise<void>) => {
    try {
      await run();
    } catch (e) {
      fail(`pickers review — ${what}: threw ${e}`);
    }
  };
  const settle = () => new Promise((r) => setTimeout(r, 350));
  /** Put an element `fromBottom` px above the viewport's bottom edge. */
  const nearBottom = (p: Page, selector: string, fromBottom = 60) =>
    p.evaluate(
      (sel, gap) => {
        const el = document.querySelector<HTMLElement>(sel)!;
        scrollTo({ top: el.getBoundingClientRect().bottom + scrollY - innerHeight + gap, behavior: "instant" });
      },
      selector,
      fromBottom,
    );
  const px = (p: Page, cssValue: string) =>
    p.evaluate((v) => {
      const probe = document.createElement("div");
      probe.style.height = v;
      document.body.append(probe);
      const h = probe.getBoundingClientRect().height;
      probe.remove();
      return h;
    }, cssValue);

  await block("DatePicker grid keys, Escape back to the trigger", async () => {
    const p = await open("datepicker");
    await p.evaluate(() =>
      document.querySelector("#cat-dp-1-trigger")!.scrollIntoView({ block: "center", behavior: "instant" })
    );
    await p.focus("#cat-dp-1-trigger");
    await p.keyboard.press("Enter");
    await settle();
    const day = () => p.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.day ?? "");
    const first = await day();
    if (first !== "2026-09-14") fail(`DatePicker: Enter should open with focus on the picked day (got "${first}")`);
    await p.keyboard.press("ArrowRight");
    if (await day() !== "2026-09-15") fail("DatePicker: ArrowRight should move one day");
    await p.keyboard.press("ArrowDown");
    if (await day() !== "2026-09-22") fail("DatePicker: ArrowDown should move one week");
    await p.keyboard.press("PageDown");
    if (await day() !== "2026-10-22") fail("DatePicker: PageDown should move one month");
    await p.keyboard.press("Home");
    const home = await day();
    await p.keyboard.press("End");
    const end = await day();
    if (!home || !end || new Date(end).getTime() - new Date(home).getTime() !== 6 * 86400000) {
      fail(`DatePicker: Home/End should go to the week's first and last day (${home} → ${end})`);
    }
    await p.keyboard.press("Escape");
    await settle();
    const back = await p.evaluate(() => document.activeElement?.id);
    if (back !== "cat-dp-1-trigger") fail(`DatePicker: Escape should return focus to the trigger (got ${back})`);
    await p.close();
  });

  await block("DatePicker flips above near the viewport's bottom; a hovered picked day keeps its fill", async () => {
    const p = await open("datepicker");
    await nearBottom(p, "#cat-dp-1-trigger");
    await p.click("#cat-dp-1-trigger");
    await settle();
    const r = await p.evaluate(() => {
      const root = document.getElementById("cat-dp-1")!;
      const panel = root.querySelector<HTMLElement>("[id$='-panel']")!.getBoundingClientRect();
      const picked = root.querySelector<HTMLElement>(".datepicker__day--start, .datepicker__day[aria-pressed='true']");
      return {
        above: root.classList.contains("datepicker--above"),
        top: panel.top,
        bottom: panel.bottom,
        vh: innerHeight,
        ground: picked ? getComputedStyle(picked).backgroundColor : "",
        id: picked?.dataset.day ?? "",
      };
    });
    if (!r.above || r.top < 0 || r.bottom > r.vh + 1) {
      fail(`DatePicker: a panel with no room below should flip above, inside the viewport (${JSON.stringify(r)})`);
    }
    if (r.id) {
      await p.hover(`#cat-dp-1 [data-day="${r.id}"]`);
      await settle();
      const hovered = await p.evaluate(
        (d) => getComputedStyle(document.querySelector(`#cat-dp-1 [data-day="${d}"]`)!).backgroundColor,
        r.id,
      );
      // Hover may deepen the fill to --color-primary-strong (the kit's
      // selected hover, as on a pressed Toggle); it must never drop to the
      // sunken ground under the contrast text, which hid the day (P1).
      const strong = await p.evaluate(() => {
        const probe = document.createElement("span");
        probe.style.color = "var(--color-primary-strong)";
        document.body.append(probe);
        const c = getComputedStyle(probe).color;
        probe.remove();
        return c;
      });
      if (hovered !== r.ground && hovered !== strong) {
        fail(`DatePicker: hovering the picked day repainted its fill (${r.ground} → ${hovered})`);
      }
    } else fail("DatePicker: no picked day in #cat-dp-1");
    await p.close();
  });

  await block("DatePicker weekStart, disabled dates, clear, sizes", async () => {
    const p = await open("datepicker");
    const r = await p.evaluate(() => {
      const root = document.getElementById("cat-dp-sun")!;
      const head = [...root.querySelectorAll(".datepicker__weekday")].map((w) => w.textContent!.trim()).join("");
      const off = (d: string) => root.querySelector<HTMLButtonElement>(`[data-day="${d}"]`)?.disabled;
      return {
        head,
        sat: off("2026-09-19"),
        listed: off("2026-09-17"),
        open: off("2026-09-16"),
        heights: ["cat-dp-sm", "cat-dp-md", "cat-dp-lg"].map((id) =>
          document.querySelector(`#${id} .datepicker__field`)!.getBoundingClientRect().height
        ),
        font: getComputedStyle(document.getElementById("cat-dp-md-day")!).fontSize,
      };
    });
    if (!r.head.startsWith("SM")) fail(`DatePicker weekStart sunday: the header should start S M (${r.head})`);
    if (!r.sat || !r.listed || r.open) fail(`DatePicker: disabledWeekdays/disabledDates (${JSON.stringify(r)})`);
    const want = await Promise.all(["sm", "md", "lg"].map((s) => px(p, `var(--control-height-${s})`)));
    if (r.heights.some((h, i) => Math.abs(h - want[i]) > 1)) {
      fail(`DatePicker sizes should match the control heights (${r.heights} vs ${want})`);
    }
    if (r.font !== "15px") fail(`DatePicker text should be 15px (got ${r.font})`);
    await p.click("#cat-dp-sun [data-datepicker-clear]");
    const cleared = await p.evaluate(() =>
      (document.querySelector("#cat-dp-sun [data-datepicker-start]") as HTMLInputElement | null)?.value
    );
    if (cleared) fail(`DatePicker clearable: the clear button should empty the value (got ${cleared})`);
    await p.close();
  });

  await block("Select flips above, shows its tone, clears", async () => {
    const p = await open("select");
    await nearBottom(p, "#cat-sel-tone");
    await p.click("#cat-sel-tone");
    await settle();
    const r = await p.evaluate(() => {
      const ui = document.querySelector("#cat-sel-tone")!.closest<HTMLElement>(".combobox")!;
      const list = ui.querySelector<HTMLElement>(".combobox__list")!.getBoundingClientRect();
      const z = getComputedStyle(ui).zIndex;
      return {
        above: ui.classList.contains("combobox--above"),
        top: list.top,
        bottom: list.bottom,
        vh: innerHeight,
        z,
      };
    });
    if (!r.above || r.top < 0 || r.bottom > r.vh + 1) fail(`Select: the list should flip above (${JSON.stringify(r)})`);
    await p.keyboard.press("Escape");
    await settle();
    const tone = await p.evaluate(() => {
      const ui = document.querySelector("#cat-sel-tone")!.closest(".select")!;
      const dot = ui.querySelector<HTMLElement>("[data-select-tone]")!;
      return { tone: dot.dataset.tone, shown: !dot.hidden && dot.getBoundingClientRect().width > 0 };
    });
    if (tone.tone !== "success" || !tone.shown) {
      fail(`Select: the closed value should show its tone dot (${JSON.stringify(tone)})`);
    }
    await p.click(".select:has(#cat-sel-tone) [data-select-clear]");
    const after = await p.evaluate(() => {
      const ui = document.querySelector("#cat-sel-tone")!.closest(".select")!;
      return {
        value: ui.querySelector("select")!.value,
        clear: ui.querySelector<HTMLElement>("[data-select-clear]")!.hidden,
      };
    });
    if (after.value !== "" || !after.clear) {
      fail(`Select clearable: Clear should empty the value and hide itself (${JSON.stringify(after)})`);
    }
    const heights = await p.evaluate(() =>
      ["sm", "md", "lg"].map((s) => [
        document.getElementById(`cat-sel-${s}`)!.closest(".combobox__field")!.getBoundingClientRect().height,
        document.getElementById(`cat-sel-input-${s}`)!.getBoundingClientRect().height,
      ])
    );
    if (heights.some(([a, b]) => Math.abs(a - b) > 1)) {
      fail(`Select sizes should match Inputs of the same size (${heights})`);
    }
    await p.close();
  });

  await block("Combobox tone tokens, B1 typed text dropped on leaving", async () => {
    const p = await open("combobox");
    const tokens = await p.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>(
        "#cat-cb-tone ~ * .combobox__token, .combobox:has(#cat-cb-tone) .combobox__token",
      )]
        .map((t) => [t.dataset.tone, t.classList.contains("chip"), !!t.querySelector(".combobox__tone")])
    );
    if (!tokens.length || tokens.some(([tone, chip, dot]) => !tone || !chip || !dot)) {
      fail(`Combobox: toned tokens should be chips with a dot and data-tone (${JSON.stringify(tokens)})`);
    }
    await p.evaluate(() =>
      document.querySelector("#cat-cb-create")!.scrollIntoView({ block: "center", behavior: "instant" })
    );
    await p.click("#cat-cb-create");
    await p.keyboard.type("half-typed");
    await p.keyboard.press("Tab");
    await p.keyboard.press("Tab");
    await settle();
    const left = await p.evaluate(() => (document.getElementById("cat-cb-create") as HTMLInputElement).value);
    if (left) fail(`Combobox B1: text that never became a token should go when focus leaves (got "${left}")`);
    await p.close();
  });

  await block("TimePicker hour12, flip, clear", async () => {
    const p = await open("timepicker");
    const carrier = () =>
      p.evaluate(() =>
        (document.querySelector("#tp-12")!.closest("[data-timepicker]")!.querySelector(
          "[data-timepicker-value]",
        ) as HTMLInputElement)
          .value
      );
    if (await carrier() !== "19:30") fail("TimePicker hour12: the carrier should hold 19:30");
    await p.focus("#tp-12");
    await p.keyboard.type("2");
    await p.keyboard.type("15");
    await p.keyboard.press("ArrowRight");
    await p.keyboard.type("a");
    if (await carrier() !== "02:15") fail(`TimePicker hour12: 2 15 A should post 02:15 (got ${await carrier()})`);
    await p.keyboard.press("ArrowUp");
    if (await carrier() !== "14:15") {
      fail(`TimePicker hour12: ↑ on the meridiem should flip to PM (got ${await carrier()})`);
    }
    await p.click("[data-timepicker]:has(#tp-12) [data-timepicker-clear]");
    if (await carrier() !== "") fail("TimePicker clearable: Clear should empty the time");
    await nearBottom(p, "#tp-basic");
    await p.focus("#tp-basic");
    await p.keyboard.down("Alt");
    await p.keyboard.press("ArrowDown");
    await p.keyboard.up("Alt");
    await settle();
    const r = await p.evaluate(() => {
      const root = document.querySelector("#tp-basic")!.closest("[data-timepicker]")!;
      const l = root.querySelector(".timepicker__list")!.getBoundingClientRect();
      return { above: root.classList.contains("timepicker--above"), top: l.top, bottom: l.bottom, vh: innerHeight };
    });
    if (!r.above || r.top < 0 || r.bottom > r.vh + 1) {
      fail(`TimePicker: the list should flip above (${JSON.stringify(r)})`);
    }
    await p.keyboard.press("Escape");
    await settle();
    if (await p.evaluate(() => document.activeElement?.id) !== "tp-basic") {
      fail("TimePicker: Escape should return focus to the hours");
    }
    await p.close();
  });

  await block("MonthPicker and ColorPicker open through the shell", async () => {
    const p = await open("monthpicker");
    await p.click("#cat-mp-sm-trigger");
    await settle();
    const opened = await p.evaluate(() => [
      document.getElementById("cat-mp-sm")!.hasAttribute("data-picker-open"),
      document.activeElement?.getAttribute("role"),
    ]);
    if (!opened[0] || opened[1] !== "gridcell") fail(`MonthPicker: open should move focus into the grid (${opened})`);
    await p.keyboard.press("Escape");
    await settle();
    if (await p.evaluate(() => document.activeElement?.id) !== "cat-mp-sm-trigger") {
      fail("MonthPicker: Escape should return focus");
    }
    await p.click("#cat-mp-sm [data-monthpicker-clear]");
    const v = await p.evaluate(() =>
      (document.querySelector("#cat-mp-sm [data-monthpicker-value]") as HTMLInputElement).value
    );
    if (v) fail("MonthPicker clearable: Clear should empty the month");
    await p.close();
    const c = await open("color-picker");
    await c.click("#cat-cp-1");
    await settle();
    const z = await c.evaluate(() => {
      const root = document.getElementById("cat-cp-1")!.closest<HTMLElement>("[data-color-picker]")!;
      return { open: root.classList.contains("is-open"), z: getComputedStyle(root).zIndex };
    });
    const want = await c.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue("--z-popover").trim()
    );
    if (!z.open || z.z !== want) {
      fail(`ColorPicker: an open picker should sit at --z-popover (${JSON.stringify(z)} vs ${want})`);
    }
    await c.close();
  });

  await block("Segmented, Switch, Choice, Toggle, Rating sizes", async () => {
    const p = await open("segmented", 375);
    const seg = await p.evaluate(() =>
      ["cat-seg-sm", "cat-seg-md", "cat-seg-lg"].map((id) =>
        document.getElementById(id)!.getBoundingClientRect().height
      )
    );
    const want = await Promise.all(["sm", "md", "lg"].map((s) => px(p, `var(--control-height-${s})`)));
    if (seg.some((h, i) => Math.abs(h - want[i]) > 1)) {
      fail(`Segmented sizes should match the control heights (${seg} vs ${want})`);
    }
    const fades = await p.evaluate(() => {
      const el = document.getElementById("cat-seg-long");
      return el && el.scrollWidth > el.clientWidth
        ? el.hasAttribute("data-more-start") || el.hasAttribute("data-more-end")
        : true;
    });
    if (!fades) fail("Segmented: an overflowing control should mark data-more-start/end for its fades");
    await p.close();
    const w = await open("switch");
    const tracks = await w.evaluate(() =>
      ["cat-sw-sm", "cat-sw-md", "cat-sw-lg"].map((id) =>
        document.getElementById(id)!.closest(".switch")!.querySelector(".switch__track")!.getBoundingClientRect().height
      )
    );
    if (!(tracks[0] < tracks[1] && tracks[1] < tracks[2])) fail(`Switch sizes should grow sm < md < lg (${tracks})`);
    await w.click("#cat-sw-form [type=submit]");
    await settle();
    if (await w.evaluate(() => document.getElementById("cat-sw-req")!.getAttribute("aria-invalid")) !== "true") {
      fail("Switch required: Continue with it off should mark it invalid");
    }
    await w.close();
    const ch = await open("choice");
    const r = await ch.evaluate(() => {
      const hint = document.querySelector<HTMLElement>("#cat-ch-off-hint, .choice:has(#cat-ch-off) .choice__hint")!;
      const s = getComputedStyle(hint);
      return {
        opacity: getComputedStyle(hint.closest(".choice")!).opacity,
        color: s.color,
        label: getComputedStyle(hint.previousElementSibling ?? hint).opacity,
      };
    });
    const disabled = await ch.evaluate(() => {
      const probe = document.createElement("span");
      probe.style.color = "var(--color-text-subtle)";
      document.body.append(probe);
      const c = getComputedStyle(probe).color;
      probe.remove();
      return c;
    });
    if (r.color !== disabled || r.opacity !== "1") {
      fail(
        `Choice: a disabled choice's hint should stay readable (--color-text-subtle, full opacity) (${
          JSON.stringify(r)
        })`,
      );
    }
    const boxes = await ch.evaluate(() =>
      ["cat-ch-sm", "cat-ch-md", "cat-ch-lg"].map((id) => document.getElementById(id)!.getBoundingClientRect().height)
    );
    if (!(boxes[0] < boxes[1] && boxes[1] < boxes[2])) fail(`Choice sizes should grow sm < md < lg (${boxes})`);
    await ch.close();
    const t = await open("toggle");
    const tray = await t.evaluate(() => document.getElementById("cat-toggle-tray-sm")!.getBoundingClientRect().height);
    const sm = await px(t, "var(--control-height-sm)");
    if (Math.abs(tray - sm) > 1) fail(`ToggleGroup sm: the tray should be one sm control tall (${tray} vs ${sm})`);
    await t.close();
    const ra = await open("rating");
    const target = await ra.evaluate(() => {
      const l = document.querySelector("#cat-rating-sm .rating__label")!.getBoundingClientRect();
      return Math.min(l.width, l.height);
    });
    if (target < 24) fail(`Rating sm: each star should be a 24px target (got ${target})`);
    await ra.close();
  });
}

/* ---------------------------------------------------------------------------
 * decidedDateField: the typeable date field.
 * Decisions round (2026-12-25). Owned by one builder. Nothing outside this function changes with it.
 * ------------------------------------------------------------------------- */
export async function decidedDateField(group: string): Promise<void> {
  const { html, render } = await import("@tundralibs/rapid/ui");
  const { DatePicker } = await import("../../../components/datepicker/datepicker.ts");
  const { DateTimePicker } = await import("../../../components/datetimepicker/datetimepicker.ts");
  const { FormField } = await import("../../../components/form-field/form-field.ts");
  const { Form } = await import("../../../components/form/form.ts");
  const { TimePicker } = await import("../../../components/timepicker/timepicker.ts");
  const today = "2026-09-14";
  type Markup = ReturnType<typeof DatePicker>;

  /** Put markup on the page, set up, and count what the form and the pickers say from now on. */
  const put = async (p: Page, markup: Markup) => {
    await p.evaluate((text) => {
      document.querySelector("#dd-box")?.remove();
      const box = document.createElement("div");
      box.id = "dd-box";
      box.style.cssText = "position:fixed;inset:0;z-index:9999;padding:24px;background:Canvas;overflow:auto";
      box.innerHTML = text;
      document.body.append(box);
      const w = window as unknown as { ddHeard: string[]; ddSubmits: string[] };
      w.ddHeard = [];
      w.ddSubmits = [];
      for (const name of ["datepicker:change", "datetimepicker:change"]) {
        box.addEventListener(name, (e) => w.ddHeard.push(JSON.stringify((e as CustomEvent).detail)));
      }
      box.addEventListener("submit", (e) => {
        e.preventDefault();
        const data = new FormData(e.target as HTMLFormElement) as unknown as Iterable<[string, string]>;
        w.ddSubmits.push([...data].map(([k, v]) => `${k}=${v}`).join("&"));
      });
    }, render(markup));
    await pause(60);
  };
  const heard = (p: Page) => p.evaluate(() => (window as unknown as { ddHeard: string[] }).ddHeard.splice(0).join("|"));
  const sent = (p: Page) =>
    p.evaluate(() => (window as unknown as { ddSubmits: string[] }).ddSubmits.splice(0).join("|"));
  /** The parts as they read, the value that posts, where focus is. */
  const look = (p: Page, id = "d") =>
    p.evaluate((id) => {
      const root = document.getElementById(id)!;
      const parts = [...root.querySelectorAll<HTMLInputElement>("[data-datepicker-part]")];
      return {
        parts: parts.map((el) => el.value).join("/"),
        value: [...root.querySelectorAll<HTMLInputElement>("[data-datepicker-start], [data-datepicker-end]")]
          .map((el) => el.value).join(),
        focus: document.activeElement?.id || document.activeElement?.getAttribute("data-day") || "",
        month: root.querySelector(".datepicker__month")?.textContent ?? "",
        open: root.classList.contains("is-open"),
        error: root.closest(".form-field")?.querySelector(".form-field__error")?.textContent ?? "",
      };
    }, id);
  const type = async (p: Page, selector: string, text: string) => {
    await p.focus(selector);
    await p.keyboard.type(text);
  };
  const paste = (p: Page, selector: string, text: string) =>
    p.evaluate(
      (selector, text) => {
        const el = document.querySelector<HTMLInputElement>(selector)!;
        el.focus();
        const data = new DataTransfer();
        data.setData("text", text);
        el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
      },
      selector,
      text,
    );
  const leave = async (p: Page) => {
    await p.focus("#dd-out");
    await pause(30);
  };
  const out = html`<button type="button" id="dd-out">Elsewhere</button>`;
  const same = (got: unknown, want: unknown, what: string) =>
    check(got === want, `datepicker (typed): ${what}: ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`);

  await r3At(group, "datepicker", { still: true }, async (p) => {
    // Straight through, with each separator and with none; a lone digit fills out.
    for (const text of ["25122026", "25/12/2026", "25.12.2026", "25-12-2026", "25 12 2026"]) {
      await put(p, DatePicker({ id: "d", name: "d", today }));
      await type(p, "#d-day", text);
      const at = await look(p);
      same(`${at.parts} ${at.value}`, "25/12/2026 2026-12-25", `typing ${text}`);
    }
    same(await heard(p), '{"value":"2026-12-25"}', "one datepicker:change for a typed date");
    await put(p, DatePicker({ id: "d", name: "d", today }));
    await type(p, "#d-day", "4");
    same((await look(p)).focus, "d-month", "a 4 in the day moves on");
    await p.keyboard.type("1");
    same((await look(p)).focus, "d-month", "a 1 in the month waits");
    await p.keyboard.type("/2027");
    same((await look(p)).value, "2027-01-04", "4, 1/, 2027");
    await type(p, "#d-day", "x");
    same((await look(p)).parts, "04/01/2027", "a letter changes nothing");

    // Backspace empties a part, then walks back; arrows move, step and wrap; Home and End.
    await p.focus("#d-year");
    await p.keyboard.press("Backspace");
    let at = await look(p);
    same(`${at.parts}|${at.value}|${at.focus}`, "04/01/||d-year", "Backspace on the year");
    await p.keyboard.press("Backspace");
    same((await look(p)).focus, "d-month", "Backspace on an empty part");
    await p.keyboard.press("ArrowDown");
    same((await look(p)).parts, "04/12/", "↓ on January wraps");
    await p.keyboard.press("ArrowUp");
    await p.keyboard.press("ArrowLeft");
    for (let i = 0; i < 4; i++) await p.keyboard.press("ArrowDown");
    same((await look(p)).parts, "31/01/", "↓ on day 1 wraps to the month's last");
    await p.keyboard.press("End");
    await p.keyboard.press("ArrowUp");
    at = await look(p);
    same(`${at.value}|${at.focus}`, "2026-01-31|d-year", "↑ on an empty year starts at today's");
    await p.keyboard.press("Home");
    same((await look(p)).focus, "d-day", "Home");

    // Paste: the field's own order, ISO, a named month either way round; anything else is ignored.
    for (
      const [text, want] of [
        ["25/12/2026", "2026-12-25"],
        ["1.2.2027", "2027-02-01"],
        ["25122025", "2025-12-25"],
        ["2024-02-29", "2024-02-29"],
        ["25 Dec 2026", "2026-12-25"],
        ["January 5, 2027", "2027-01-05"],
        ["next week", "2027-01-05"],
        ["25/12/26", "2027-01-05"],
      ]
    ) {
      await paste(p, "#d-month", text);
      same((await look(p)).value, want, `pasting "${text}"`);
    }

    // Three formats: the order typed changes, what posts does not.
    for (
      const [format, text] of [["mm/dd/yyyy", "12/25/2026"], ["dd.mm.yyyy", "25.12.2026"], [
        "yyyy-mm-dd",
        "2026-12-25",
      ]] as const
    ) {
      await put(
        p,
        html`<form>${DatePicker({ id: "d", name: "due", today, format })}<button id="go">Go</button></form>`,
      );
      await type(p, "#d [data-datepicker-part]", text);
      await p.click("#go");
      same(await sent(p), "due=2026-12-25", `${format} posts`);
    }

    // The calendar: a typed date turns it; a pick fills the parts and comes back; so does Escape.
    await put(p, DatePicker({ id: "d", name: "d", today }));
    await type(p, "#d-day", "25122026");
    await p.keyboard.down("Alt");
    await p.keyboard.press("ArrowDown");
    await p.keyboard.up("Alt");
    at = await look(p);
    same(`${at.open} ${at.month} ${at.focus}`, "true December 2026 2026-12-25", "Alt+↓ after typing");
    await p.keyboard.press("Escape");
    at = await look(p);
    same(`${at.open} ${at.focus}`, "false d-year", "Escape returns to the part that opened it");
    await p.keyboard.press("F4");
    await p.keyboard.press("ArrowLeft");
    await p.keyboard.press("Enter");
    at = await look(p);
    same(`${at.open} ${at.parts} ${at.value} ${at.focus}`, "false 24/12/2026 2026-12-24 d-day", "a pick");
    await pause(250);
    await p.click("#d-trigger");
    await type(p, "#d-day", "03022027");
    same((await look(p)).month, "February 2027", "a date typed while the calendar is open turns it");
  });

  await r3At(group, "datepicker", { still: true }, async (p) => {
    // Each message, once the field is left and not before; it goes as soon as the date is right.
    const field = (props: Partial<Parameters<typeof DatePicker>[0]>) =>
      html`${
        Form({
          validate: true,
          content: html`${
            FormField({
              id: "d",
              label: "Due",
              control: (a) => DatePicker({ ...a, name: "due", today, clearable: true, ...props }),
            })
          }<button id="go">Go</button><button type="reset" id="undo">Reset</button>`,
        })
      }${out}`;
    const rules: [string, Partial<Parameters<typeof DatePicker>[0]>, string, string][] = [
      ["required", { required: true }, "", "Enter a date."],
      ["requiredMessage", { required: true, requiredMessage: "When?" }, "", "When?"],
      ["half typed", {}, "2512", "Enter a full date."],
      ["a two-digit year", {}, "251226", "Enter a full date."],
      ["31 February", {}, "31022026", "That date does not exist."],
      ["day 35", {}, "35122026", "That date does not exist."],
      ["month 19", {}, "01192026", "That date does not exist."],
      ["before min", { min: "2026-12-01" }, "25112026", "Pick 1 Dec 2026 or later."],
      ["after max", { max: "2027-12-31" }, "01012028", "Pick 31 Dec 2027 or earlier."],
      ["a closed weekday", { disabledWeekdays: [0] }, "20092026", "That day is not available."],
      ["a closed date", { disabledDates: ["2026-09-17"] }, "17092026", "That day is not available."],
      ["its own words", { messages: { impossible: "No such day." } }, "31022026", "No such day."],
    ];
    for (const [what, props, text, want] of rules) {
      await put(p, field(props));
      await p.focus("#d-day");
      if (text) await p.keyboard.type(text);
      const typing = (await look(p)).error;
      await leave(p);
      const left = await look(p);
      same(`${typing}|${left.error}`, `|${want}`, what);
      const kept = text === "01192026" ? "01/19/2026" : text === "35122026" ? "35/12/2026" : left.parts;
      same(left.parts, kept, `${what}: the number stays as typed`);
      await p.click("#go");
      same(await sent(p), "", `${what}: a refused date is not sent`);
    }
    await put(p, field({ required: true }));
    await leave(p);
    await p.click("#go");
    // (form.js holds messages until the press on Go has ended.)
    await pause(60);
    same((await look(p)).focus, "d-day", "a refused submit focuses the first part");
    await p.keyboard.type("2512202");
    same((await look(p)).error, "Enter a date.", "the message keeps its words while the date is typed");
    await p.keyboard.type("6");
    same((await look(p)).error, "", "and goes with the last digit");
    await p.click("#go");
    same(await sent(p), "due=2026-12-25", "a right date is sent");

    // The ×, a reset.
    await put(p, field({ value: "2026-09-16" }));
    await p.click("#d [data-datepicker-clear]");
    let at = await look(p);
    same(`${at.parts}|${at.value}|${at.focus}`, "//||d-day", "the × empties the field");
    check(
      await p.$eval("#d [data-datepicker-clear]", (el) => (el as HTMLElement).hidden),
      "datepicker (typed): the × stays on an empty field",
    );
    await p.keyboard.type("3102");
    check(
      await p.$eval("#d [data-datepicker-clear]", (el) => !(el as HTMLElement).hidden),
      "datepicker (typed): no × on a half-typed date",
    );
    await leave(p);
    await p.click("#undo");
    await pause(60);
    at = await look(p);
    same(`${at.parts}|${at.value}|${at.error}`, "16/09/2026|2026-09-16|", "a reset");

    // A server-side error goes once the date is edited into another right one, whichever part was typed in.
    await put(p, field({ value: "2026-09-16", invalid: true }));
    await type(p, "#d-year", "2027");
    check(
      await p.$eval("#d", (el) => !el.querySelector("[aria-invalid], .datepicker__field--invalid")),
      "datepicker (typed): a server's error stays on a corrected date",
    );

    // Read-only: shown and posted, nothing typed, nothing to open.
    await put(p, field({ value: "2026-09-16", readonly: true }));
    await type(p, "#d-day", "25");
    await p.keyboard.press("ArrowUp");
    same((await look(p)).parts, "16/09/2026", "read-only");
    check(!(await p.$("#d-trigger")), "datepicker (typed): a read-only field has a calendar button");

    // calendar: false: every rule, no button, no key that opens anything.
    await put(p, field({ calendar: false, max: "2026-09-14" }));
    await type(p, "#d-day", "15092026");
    await p.keyboard.press("F4");
    await leave(p);
    at = await look(p);
    same(`${at.open} ${at.error}`, "false Pick 14 Sep 2026 or earlier.", "calendar: false");

    // A Form that submits itself waits until the field is left.
    await put(
      p,
      html`${Form({ autosubmit: true, content: DatePicker({ id: "d", name: "due", today }) })}${out}`,
    );
    await type(p, "#d-day", "25122026");
    await pause(40);
    const early = await sent(p);
    await leave(p);
    same(`${early}|${await sent(p)}`, "|due=2026-12-25", "autosubmit");
  });

  await r3At(group, "datepicker", { still: true }, async (p) => {
    // A range: typed through, pasted whole, its own messages.
    const range = (props = {}) =>
      html`${
        Form({
          validate: true,
          content: html`${
            FormField({
              id: "d",
              label: "Stay",
              control: (a) => DatePicker({ ...a, name: "stay", range: true, today, ...props }),
            })
          }<button id="go">Go</button>`,
        })
      }${out}`;
    await put(p, range());
    await type(p, "#d-day", "05/12/202609/12/2026");
    same((await look(p)).value, "2026-12-05,2026-12-09", "a range typed through");
    await p.click("#go");
    same(await sent(p), "stay=2026-12-05&stay_end=2026-12-09", "a range posts");
    await paste(p, "#d-day", "1/12/2026 – 3/12/2026");
    same((await look(p)).value, "2026-12-01,2026-12-03", "a range pasted whole");
    for (
      const [what, props, first, second, want] of [
        ["end before start", {}, "05122026", "01122026", "The end date is before the start date."],
        ["no start", {}, "", "01122026", "Enter the start date."],
        ["no end", { required: true }, "05122026", "", "Enter the end date."],
      ] as const
    ) {
      await put(p, range(props));
      await type(p, "#d-day", first);
      await type(p, "#d-end-day", second);
      await leave(p);
      same((await look(p)).error, want, `a range with ${what}`);
    }

    // Escape after the first pick drops the half range, a second one closes.
    await put(p, range({ value: "2026-09-08", valueEnd: "2026-09-10" }));
    await p.click("#d-trigger");
    await p.click('#d [data-day="2026-09-21"]');
    const half = await look(p);
    await p.keyboard.press("Escape");
    const back = await look(p);
    await p.keyboard.press("Escape");
    const shut = await look(p);
    same(
      [half.value, half.open, back.value, back.parts, back.open, shut.value, shut.open].join(" "),
      "2026-09-21, true 2026-09-08,2026-09-10 08/09/2026/10/09/2026 true 2026-09-08,2026-09-10 false",
      "Escape after the first pick of a range",
    );
    await put(p, range());
    await p.click("#d-trigger");
    await p.click('#d [data-day="2026-09-21"]');
    await p.click('#d [data-day="2026-09-23"]');
    const whole = await look(p);
    same(`${whole.value} ${whole.open} ${whole.focus}`, "2026-09-21,2026-09-23 false d-day", "a range picked");

    // What a screen reader hears.
    const tree = await p.accessibility.snapshot({ root: (await p.$("#d"))!, interestingOnly: false });
    const names: string[] = [];
    const walk = (node: typeof tree) => {
      if (node?.role === "spinbutton") names.push(node.name ?? "");
      node?.children?.forEach(walk);
    };
    walk(tree);
    same(
      names.join("; "),
      "Stay Start date Day; Stay Start date Month; Stay Start date Year; " +
        "Stay End date Day; Stay End date Month; Stay End date Year",
      "the parts' names",
    );
    // A plain <label> outside a FormField names every part too.
    await put(p, html`<label for="d">Due</label>${DatePicker({ id: "d", name: "d", today })}`);
    same(
      await p.$$eval("#d [data-datepicker-part]", (els) => els.map((el) => el.getAttribute("aria-labelledby")).join()),
      "d-label d-day,d-label d-month,d-label d-year",
      "a plain label",
    );
    await p.click("label[for=d]");
    same((await look(p)).focus, "d-day", "a click on the label");
  });

  // Right to left: the frame mirrors, the date does not.
  await r3At(group, "datepicker", { rtl: true, still: true }, async (p) => {
    await put(p, DatePicker({ id: "d", name: "d", today, value: "2026-12-25" }));
    const at = await p.evaluate(() => {
      const x = (id: string) => document.getElementById(id)!.getBoundingClientRect().left;
      return { parts: x("d-day") < x("d-month") && x("d-month") < x("d-year"), button: x("d-trigger") < x("d-day") };
    });
    check(at.parts && at.button, `datepicker (typed): right to left (${JSON.stringify(at)})`);
    await p.focus("#d-day");
    await p.keyboard.press("ArrowRight");
    same((await look(p)).focus, "d-month", "→ on a right-to-left page");
  });
  // A time too, with AM/PM after it: only the field's frame, × and glyph mirror.
  for (const page of ["timepicker", "datetimepicker"]) {
    await r3At(group, page, { rtl: true, still: true }, async (p) => {
      await put(
        p,
        page === "timepicker"
          ? TimePicker({ id: "t", name: "t", value: "09:30", hour12: true, clearable: true })
          : DateTimePicker({ id: "t", name: "t", value: "2026-12-25T09:30:00Z", clearable: true }),
      );
      const at = await p.evaluate((id) => {
        const x = (el: Element | null) => el?.getBoundingClientRect().left ?? NaN;
        const hour = document.getElementById(id)!;
        const field = hour.closest(".timepicker__field")!;
        const [sep, toggle, meridiem, clear] = [
          ".timepicker__sep",
          ".timepicker__toggle",
          ".timepicker__meridiem",
          ".timepicker__clear",
        ].map((s) => field.querySelector(s));
        const minute = document.getElementById(`${id}-minute`);
        return {
          parts: x(hour) < x(sep) && x(sep) < x(minute) && (!meridiem || x(minute) < x(meridiem)),
          end: x(toggle) < x(hour) && (!clear || (x(toggle) < x(clear) && x(clear) < x(hour))),
        };
      }, page === "timepicker" ? "t" : "t-time");
      check(at.parts && at.end, `${page}: a time is not drawn hour first right to left (${JSON.stringify(at)})`);
    });
  }

  // On a touch screen the × takes room beside the time, not before it.
  await r3At(group, "timepicker", { rtl: true, width: 390, touch: true, still: true }, async (p) => {
    const starts: number[] = [];
    for (const clearable of [false, true]) {
      await put(p, TimePicker({ id: "t", name: "t", value: "09:30", clearable }));
      starts.push(
        await p.$eval(
          "#t-minute",
          (el) => el.closest(".timepicker__field")!.getBoundingClientRect().right - el.getBoundingClientRect().right,
        ),
      );
    }
    check(
      Math.abs(starts[0] - starts[1]) < 0.6,
      `timepicker: right to left on touch, the × moves the time off its start (${starts.join(" / ")}px)`,
    );
  });

  // A dialog that starts with a date opens on the date's first part.
  await r3At(group, "datepicker", { still: true }, async (p) => {
    const { Modal } = await import("../../../components/modal/modal.ts");
    for (const picker of [DatePicker({ id: "d", name: "d", today }), DateTimePicker({ id: "d", name: "d" })]) {
      await put(
        p,
        html`<button id="opens" data-modal-open="#dd-modal">Open</button>${
          Modal({ id: "dd-modal", title: "Book", body: html`<form>${picker}</form>` })
        }`,
      );
      await p.click("#opens");
      await pause(150);
      const at = await p.evaluate(() => document.activeElement?.id);
      check(
        at === "d-day" || at === "d-date-day",
        `datepicker (typed): a dialog opens on #${at}, not on the first part`,
      );
      await p.evaluate(() => (document.getElementById("dd-modal") as HTMLDialogElement).close());
    }
  });

  // A page in another language: the month is said in it, and pasted in it.
  await r3At(group, "datepicker", { still: true }, async (p) => {
    await p.evaluate(() => document.documentElement.setAttribute("lang", "fr"));
    await put(p, DatePicker({ id: "d", name: "d", today, value: "2026-12-25" }));
    same(await p.$eval("#d-month", (el) => el.getAttribute("aria-valuetext")), "12, décembre", "a French month");
    await paste(p, "#d-day", "3 février 2027");
    same((await look(p)).value, "2027-02-03", "a French date pasted");
  });

  // Touch: a number keypad, 16px, the field's height for each part, 44px for the buttons, and no keypad after a tap.
  await r3At(group, "datepicker", { width: 390, touch: true, still: true }, async (p) => {
    await put(p, DatePicker({ id: "d", name: "d", today, value: "2026-09-14", clearable: true }));
    const at = await p.evaluate(() => {
      const root = document.getElementById("d")!;
      const field = root.querySelector(".datepicker__field")!.getBoundingClientRect();
      const box = (s: string) => root.querySelector(s)!.getBoundingClientRect();
      const parts = [...root.querySelectorAll<HTMLElement>("[data-datepicker-part]")];
      return {
        keypad: parts.every((el) => el.inputMode === "numeric"),
        font: parts.every((el) => parseFloat(getComputedStyle(el).fontSize) >= 16),
        high: parts.every((el) => el.getBoundingClientRect().height >= field.height - 3) && field.height >= 44,
        toggle: Math.round(box("#d-trigger").width),
        clear: Math.round(box("[data-datepicker-clear]").width),
        apart: box("[data-datepicker-clear]").right <= box("#d-trigger").left + 0.5,
      };
    });
    same(
      JSON.stringify(at),
      JSON.stringify({ keypad: true, font: true, high: true, toggle: 44, clear: 44, apart: true }),
      "on a phone",
    );
    await p.tap("#d-trigger");
    await p.tap('#d [data-day="2026-09-21"]');
    await pause(60);
    const after = await look(p);
    same(`${after.parts} ${after.focus}`, "21/09/2026 d-trigger", "after a tap on a day no part has focus");
    // A narrow range: the end drops to a line of its own, nothing runs out.
    await p.setViewport({ width: 320, height: 800, hasTouch: true });
    await put(p, DatePicker({ id: "d", name: "d", today, range: true, value: "2026-09-14", valueEnd: "2026-09-20" }));
    const fits = await p.evaluate(() => {
      const field = document.querySelector("#d .datepicker__field")!;
      return field.scrollWidth <= field.clientWidth + 4 &&
        document.getElementById("d-end-day")!.getBoundingClientRect().top >
          document.getElementById("d-day")!.getBoundingClientRect().top + 20;
    });
    check(fits, "datepicker (typed): a range at 320 does not wrap its end date");
  });

  // Forced colours keep the part with focus visible.
  await r3At(group, "datepicker", { still: true }, async (p) => {
    const cdp = await p.createCDPSession();
    await cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "forced-colors", value: "active" }] });
    await put(p, DatePicker({ id: "d", name: "d", today }));
    await p.focus("#d-month");
    same(await p.$eval("#d-month", (el) => getComputedStyle(el).outlineStyle), "solid", "focus in forced colours");
  });

  // Without the script: the browser's own field, with the rules, and nothing of ours.
  await r3At(group, "datepicker", { js: false }, async (p) => {
    const shows = await p.$eval("#cat-dp-range", (root) => {
      const on = (s: string) => [...root.querySelectorAll(s)].filter((el) => el.getClientRects().length).length;
      const native = root.querySelector<HTMLInputElement>("[data-datepicker-start]")!;
      return [
        on(".datepicker__native"),
        on(".datepicker__field, .datepicker__panel"),
        native.type,
        native.min,
        native.required,
      ]
        .join();
    });
    same(shows, "2,0,date,2026-09-02,true", "no script");
  });

  // The date half of a date and time.
  await r3At(group, "datetimepicker", { still: true }, async (p) => {
    const moment = (props = {}) =>
      html`${
        Form({
          validate: true,
          content: html`${
            FormField({
              id: "w",
              label: "When",
              control: (a) => DateTimePicker({ ...a, name: "when", today, clearable: true, ...props }),
            })
          }<button id="go">Go</button><button type="reset" id="undo">Reset</button>`,
        })
      }${out}`;
    const whole = () => p.$eval("#w [data-datetime-value]", (el) => (el as HTMLInputElement).value);
    const said = () =>
      p.$eval("#w", (el) => el.closest(".form-field")!.querySelector(".form-field__error")?.textContent ?? "");
    await put(p, moment());
    await type(p, "#w-date-day", "25122026");
    await type(p, "#w-time", "0930");
    same(await whole(), "2026-12-25T09:30:00Z", "a typed date and time");
    const events = await heard(p);
    check(
      events.startsWith('{"value":"2026-12-25"}|') && events.endsWith('|{"value":"2026-12-25T09:30:00Z"}'),
      `datetimepicker: the events of a typed date and time (${events})`,
    );
    await p.click("#w [data-datepicker-clear]");
    same(`${await whole()}|${(await look(p, "w-date")).focus}`, "|w-date-day", "its ×");

    await put(p, moment({ required: true }));
    await p.focus("#w-date-day");
    await p.focus("#w-time");
    same(await said(), "", "an empty date on the way to the time");
    await leave(p);
    same(await said(), "Enter a date.", "a missing date, once the control is left");
    await type(p, "#w-date-day", "31022026");
    await leave(p);
    same(await said(), "That date does not exist.", "an impossible date beside a time");
    await type(p, "#w-date-day", "28");
    await p.click("#go");
    check(
      /^Enter (a time|hours)/.test(await said()),
      `datetimepicker: the missing time is not asked for ("${await said()}")`,
    );
    await put(p, moment({ value: "2026-09-20T08:00:00Z" }));
    await type(p, "#w-date-day", "2");
    await p.keyboard.press("Backspace");
    await p.click("#undo");
    await pause(60);
    same(`${await whole()} ${(await look(p, "w-date")).parts}`, "2026-09-20T08:00:00Z 20/09/2026", "its reset");
  });
}

/* ---------------------------------------------------------------------------
 * refactorPickers: the picker contract held in uiPicker.
 * Refactor round (2026-12-26). Owned by one builder. Nothing outside this function changes with it.
 * ------------------------------------------------------------------------- */
export async function refactorPickers(group: string): Promise<void> {
  const { html, render } = await import("@tundralibs/rapid/ui");
  const { ColorPicker } = await import("../../../components/color-picker/color-picker.ts");
  const { Combobox } = await import("../../../components/combobox/combobox.ts");
  const { DatePicker } = await import("../../../components/datepicker/datepicker.ts");
  const { DateTimePicker } = await import("../../../components/datetimepicker/datetimepicker.ts");
  const { MonthPicker } = await import("../../../components/monthpicker/monthpicker.ts");
  const { Select } = await import("../../../components/select/select.ts");
  const { TimePicker } = await import("../../../components/timepicker/timepicker.ts");
  const today = "2026-09-14";
  const options = ["a", "b"].map((v) => ({ value: v, label: v.toUpperCase() }));
  const at = { id: "rp", name: "rp", clearable: true };

  await r3At(group, "datepicker", { still: true }, async (p) => {
    const put = async (text: string) => {
      await p.evaluate((markup) => {
        document.getElementById("rp-host")?.remove();
        const host = document.createElement("div");
        host.id = "rp-host";
        host.innerHTML = markup;
        (document.querySelector("main") ?? document.body).prepend(host);
        scrollTo({ top: 0, behavior: "instant" });
      }, text);
      await pause(80);
    };

    // The shared parts, asked directly.
    await put(
      '<dialog open id="rp-box" tabindex="-1"><div id="rp-root" data-rp><button id="rp-field"></button>' +
        '<button id="rp-x" hidden>×</button><div id="rp-panel" hidden></div>' +
        '<input id="rp-date" type="date" min="2026-09-01" value="2026-09-14">' +
        '<input id="rp-must" type="date" value="2026-09-14" data-validate-proxy="#rp-field"></div></dialog>' +
        '<button id="rp-other"></button>',
    );
    const got = await p.evaluate(() => {
      type Picker = {
        clearable: (selector: string, o: unknown) => (root: Element, filled: unknown) => void;
        left: (root: Element, event: unknown) => string;
        blocked: (root: Element, trigger: Element | null) => boolean;
        keep: (input: Element) => boolean;
        open: (root: Element, o: unknown) => void;
        close: (root: Element, o: unknown) => void;
      };
      const { uiPicker } = globalThis as unknown as { uiPicker: Picker };
      const by = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
      const [root, x, field, panel] = [by("rp-root"), by<HTMLButtonElement>("rp-x"), by("rp-field"), by("rp-panel")];
      const trigger = field as HTMLButtonElement;
      let off = false;
      let cleared = 0;
      const show = uiPicker.clearable("[data-rp]", {
        button: "#rp-x",
        off: () => off,
        clear: () => cleared++,
        focus: () => field,
      });
      const shown = (filled: boolean, stopped: boolean, disabled: boolean) => {
        off = stopped;
        x.disabled = disabled;
        show(root, filled);
        return !x.hidden;
      };
      const shows = [
        shown(true, false, false),
        shown(false, false, false),
        shown(true, true, false),
        shown(true, false, true),
      ];
      off = true;
      x.disabled = false;
      x.click();
      const refused = cleared;
      off = false;
      x.click();
      const focused = document.activeElement === field;

      const left = [root, field, null, by("rp-box"), by("rp-other")]
        .map((relatedTarget) => uiPicker.left(root, { relatedTarget }));

      const shell = { panel, trigger };
      const opens = () => {
        uiPicker.open(root, shell);
        const open = !panel.hidden;
        uiPicker.close(root, { ...shell, animate: false });
        return open;
      };
      const open = [opens()];
      trigger.disabled = true;
      open.push(opens());
      trigger.disabled = false;
      root.setAttribute("data-timepicker-readonly", "");
      open.push(opens());

      const kept = ["rp-date", "rp-must"].map((id) => {
        const input = by<HTMLInputElement>(id);
        return [uiPicker.keep(input), input.type, input.value, input.getAttribute("data-initial")].join(" ");
      });
      return { shows, refused, cleared, focused, left, open, kept };
    });
    const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
    check(
      same(got.shows, [true, false, false, false]),
      `uiPicker.clearable: the × shows ${got.shows} for filled, empty, field off, button disabled (only the first)`,
    );
    check(
      got.refused === 0 && got.cleared === 1 && got.focused,
      `uiPicker.clearable: ${got.refused} clears while off, ${got.cleared} in all (0, 1); focus on the field: ${got.focused}`,
    );
    check(
      same(got.left, ["", "", "away", "away", "on"]),
      `uiPicker.left: ${JSON.stringify(got.left)} for the root, a part, nothing, a box around, another control`,
    );
    check(same(got.open, [true, false, false]), `uiPicker.open: ${got.open} for enabled, disabled, read-only`);
    check(
      same(got.kept, ["true hidden 2026-09-14 2026-09-14", "false date 2026-09-14 2026-09-14"]),
      `uiPicker.keep: ${JSON.stringify(got.kept)} for a plain field and a required one's`,
    );

    // Every picker's ×, open or shut: gone with the value, the panel shut, focus on the field.
    const pickers: [string, Parameters<typeof render>[0], string][] = [
      ["Select", Select({ ...at, options, placeholder: "Pick", value: "b" }), "#rp"],
      ["Combobox", Combobox({ ...at, options, value: "b" }), "#rp"],
      ["DatePicker", DatePicker({ ...at, today, value: today }), "#rp-day"],
      ["MonthPicker", MonthPicker({ ...at, today, value: "2026-03" }), "#rp-trigger"],
      ["TimePicker", TimePicker({ ...at, value: "09:30" }), "#rp"],
      ["DateTimePicker", DateTimePicker({ ...at, today, value: "2026-09-20T09:30:00Z" }), "#rp-date-day"],
      ["ColorPicker", ColorPicker({ ...at, value: "#ff0000" }), "#rp"],
    ];
    const hook = '#rp-host button[class$="__clear"]';
    for (const [name, markup, field] of pickers) {
      for (const open of [false, true]) {
        await put(render(html`<form>${markup}</form>`));
        const before = await p.evaluate(
          (x, open) => {
            const button = document.querySelector<HTMLElement>(x);
            const trigger = '[role="combobox"], [data-timepicker-toggle], button[aria-expanded]';
            if (open) document.querySelector<HTMLElement>(`#rp-host :is(${trigger})`)?.click();
            return {
              shown: !!button && !button.hidden,
              open: !!document.querySelector("#rp-host [data-picker-open]"),
            };
          },
          hook,
          open,
        );
        await p.$eval(hook, (el) => (el as HTMLElement).click());
        await pause(30);
        const after = await p.evaluate(
          (x, field) => ({
            gone: document.querySelector<HTMLElement>(x)!.hidden,
            open: !!document.querySelector("#rp-host [data-picker-open]"),
            value: String(new FormData(document.querySelector<HTMLFormElement>("#rp-host form")!).get("rp") ?? ""),
            focus: document.activeElement?.matches(field) ?? false,
          }),
          hook,
          field,
        );
        check(before.shown && before.open === open, `${name}: a filled field shows no ×, or its panel is not as set`);
        check(
          after.gone && !after.open && after.value === "" && after.focus,
          `${name}: after its × (panel ${open ? "open" : "shut"}) ${JSON.stringify(after)}`,
        );
      }
    }
  });
}
