/// <reference lib="dom" />
/**
 * What downstream apps asked for, each round across several components.
 */
import type { Page } from "puppeteer-core";
import { addAxe, browser, check, fail, fileOf, pause, root } from "./harness.ts";

/**
 * Found designing A downstream website and console on 0.25.0: a sideways
 * ScrollArea must not trap a vertical wheel, ScrollSpy must read the
 * resolved scroll padding (a theme's calc() token parsed to 0), and an
 * end/start Sheet must be a bottom sheet on a phone.
 */
export async function downstreamDesignFixes(group: string): Promise<void> {
  const open = async (name: string, width: number) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width, height: 800 });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (downstream): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };

  if (group === "data") {
    // DataTable pinEnd: the last column stays at the box's end, on an opaque
    // ground in every row state and both themes, and the keyboard gets there.
    const t = await open("data-table", 1280);
    const pinnedState = (tableId: string) =>
      t.$eval(`#${tableId}`, (table) => {
        const box = table.querySelector<HTMLElement>(".data-table__scroll")!;
        box.scrollLeft = 300;
        const boxRight = box.getBoundingClientRect().left + box.clientWidth;
        const cells = [
          table.querySelector("thead th:last-child")!,
          table.querySelector(".data-table__row > td:last-child")!,
        ];
        return {
          overflow: box.scrollWidth > box.clientWidth,
          scrolled: box.scrollLeft,
          tabindex: box.getAttribute("tabindex"),
          name: box.getAttribute("aria-label"),
          cells: cells.map((cell) => {
            const rect = cell.getBoundingClientRect();
            const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
            // A selection's bulk bar covers the header row by design.
            return {
              right: Math.round(rect.right - boxRight),
              own: !!hit?.closest(".data-table__bulk") || cell.contains(hit),
            };
          }),
        };
      });
    await t.$eval("#cat-dt-pin", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    for (const id of ["cat-dt-pin", "cat-dt-pin-last"]) {
      await t.$eval(`#${id}`, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      const state = await pinnedState(id);
      check(state.overflow && state.scrolled > 0, `data: #${id} does not scroll sideways (${JSON.stringify(state)})`);
      check(state.tabindex === "0" && !!state.name, `data: #${id}'s scroll box is not a named tab stop`);
      for (const cell of state.cells) {
        check(cell.right === 0 && cell.own, `data: #${id}'s last column is not pinned (${JSON.stringify(cell)})`);
      }
    }
    // Row states, both themes: opaque, and the edge differs from the ground.
    const ground = (selector: string) =>
      t.$eval(selector, (cell) => {
        const style = getComputedStyle(cell);
        return {
          bg: style.backgroundColor,
          edge: style.borderInlineStartColor,
          width: parseFloat(style.borderInlineStartWidth),
        };
      });
    const opaque = (colour: string) => colour !== "transparent" && !/\/ 0|, 0\)$|\/ 0\.\d+\)$/.test(colour);
    const lastIn = (key: string) => `#cat-dt-pin [data-row-key="${key}"] > td:last-child`;
    for (const theme of ["light", "dark"]) {
      await t.evaluate((name) => {
        document.documentElement.dataset.theme = name;
      }, theme);
      await pause(350);
      await t.mouse.move(0, 0);
      const states: Record<string, { bg: string; edge: string; width: number }> = {
        header: await ground("#cat-dt-pin thead th:last-child"),
        plain: await ground(lastIn("1")),
        selected: await ground(lastIn("2")),
      };
      await t.hover(`#cat-dt-pin [data-row-key="1"] > td:nth-child(3)`);
      await pause(100);
      states.hover = await ground(lastIn("1"));
      for (const [name, value] of Object.entries(states)) {
        check(opaque(value.bg), `data: pinned ${name} cell is see-through in ${theme}: ${value.bg}`);
        check(value.width > 0 && value.edge !== value.bg, `data: pinned ${name} cell has no edge in ${theme}`);
      }
      check(states.plain.bg !== states.selected.bg, `data: a selected row's pinned cell ignores the tint in ${theme}`);
      check(states.plain.bg !== states.hover.bg, `data: a hovered row's pinned cell ignores the hover in ${theme}`);
    }
    await t.evaluate(() => {
      delete document.documentElement.dataset.theme;
    });
    // Keyboard: Tab into the box, arrows scroll it, a link scrolled under the
    // pinned cell comes clear on focus, the row's actions are in the order.
    await t.$eval("#cat-dt-pin .data-table__scroll", (box) => {
      box.scrollLeft = 0;
      const before = box.closest(".data-table")!.querySelector<HTMLElement>(".data-table__title");
      before?.setAttribute("tabindex", "-1");
      before?.focus();
    });
    await t.keyboard.press("Tab");
    const stop = await t.evaluate(() => document.activeElement?.classList.contains("data-table__scroll"));
    check(!!stop, "data: Tab does not reach the pinEnd scroll box");
    const outline = await t.$eval("#cat-dt-pin .data-table__scroll", (el) => getComputedStyle(el).outlineStyle);
    check(outline === "solid", `data: the focused scroll box has no ring (${outline})`);
    await t.keyboard.press("ArrowRight");
    await pause(300);
    const arrowed = await t.$eval("#cat-dt-pin .data-table__scroll", (el) => el.scrollLeft);
    check(arrowed > 0, "data: arrow keys do not scroll the pinEnd box");
    const walk: string[] = [];
    for (let i = 0; i < 12; i++) {
      await t.keyboard.press("Tab");
      await pause(250);
      const at = await t.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        const row = el.closest("[data-row-key]");
        if (!row) return { kind: "outside", clear: true };
        const pin = row.querySelector("td:last-child")!;
        const rect = el.getBoundingClientRect();
        const pinned = pin.contains(el);
        return {
          kind: pinned ? "action" : el.tagName,
          clear: pinned || rect.right <= pin.getBoundingClientRect().left + 1,
        };
      });
      walk.push(at.kind);
      check(at.clear, `data: Tab left a ${at.kind} under the pinned cell`);
      if (at.kind === "action") break;
    }
    check(walk.includes("A") && walk.includes("action"), `data: Tab did not walk a row to its actions: ${walk}`);
    // The strip still opens from a pinned kebab, inside the box.
    await t.keyboard.press("Enter");
    await pause(400);
    const strip = await t.evaluate(() => {
      const open = document.querySelector<HTMLElement>("#cat-dt-pin .data-table__row-actions:not([hidden])");
      if (!open) return null;
      const box = open.closest(".data-table__scroll")!.getBoundingClientRect();
      const rect = open.getBoundingClientRect();
      return rect.right <= box.right + 1 && rect.left >= box.left - 1;
    });
    check(strip === true, `data: a pinned row's action strip did not open inside the box (${strip})`);
    await t.keyboard.press("Escape");
    await pause(400);
    // Axe on the pinned tables, with the box scrolled.
    await addAxe(t);
    const pinAxe = await t.evaluate(async () => {
      // deno-lint-ignore no-explicit-any
      const axe = (globalThis as any).axe;
      const found: string[] = [];
      for (const id of ["cat-dt-pin", "cat-dt-pin-last", "cat-dt-pin-fits"]) {
        const result = await axe.run(`#${id}`, {
          preload: false,
          runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
        });
        // deno-lint-ignore no-explicit-any
        found.push(...result.violations.map((v: any) => `${v.id}: ${v.nodes[0].target}`));
      }
      return found;
    });
    check(pinAxe.length === 0, `data: axe on a pinEnd table: ${pinAxe}`);
    // A table that fits holds no tab stop; a table without the option has none of this.
    const others = await t.evaluate(() => {
      const fits = document.querySelector("#cat-dt-pin-fits .data-table__scroll")!;
      const plain = document.getElementById("cat-dt-1")!;
      return {
        fits: fits.getAttribute("tabindex"),
        plainTab: plain.querySelector(".data-table__scroll")!.getAttribute("tabindex"),
        plainHead: getComputedStyle(plain.querySelector("thead th:last-child")!).insetInlineEnd,
        plainEdge: getComputedStyle(plain.querySelector(".data-table__row > td:last-child")!).borderInlineStartWidth,
      };
    });
    check(others.fits === null, "data: a pinEnd table that fits keeps a dead tab stop");
    check(
      others.plainTab === null && others.plainHead === "auto" && others.plainEdge === "0px",
      `data: a table without pinEnd changed (${JSON.stringify(others)})`,
    );
    // A table that fits draws no edge; rows poking past an uncapped box are not
    // a reason for a tab stop; growing wide brings both back; a capped box that
    // overflows downwards is a tab stop with no edge.
    const fit = await t.evaluate(async () => {
      const box = document.querySelector<HTMLElement>("#cat-dt-pin-fits .data-table__scroll")!;
      const edge = () =>
        getComputedStyle(box.querySelector(".data-table__row > td:last-child")!).borderInlineStartWidth;
      const head = () => getComputedStyle(box.querySelector("thead th:last-child")!).borderInlineStartWidth;
      const settle = () => new Promise((res) => setTimeout(res, 100));
      const state = () => ({ tab: box.getAttribute("tabindex"), edge: edge(), head: head() });
      const fits = state();
      const row = box.querySelector<HTMLElement>(".data-table__row:last-child")!;
      row.style.transform = "translateY(12px)";
      const poked = box.scrollHeight > box.clientHeight + 1;
      document.dispatchEvent(new CustomEvent("rapid:swapped", { detail: { method: "get" } }));
      await settle();
      const rising = state();
      row.style.transform = "";
      const cell = box.querySelector<HTMLElement>(".data-table__row > td:first-child")!;
      const text = cell.textContent;
      cell.textContent = "wide ".repeat(400);
      await settle();
      const grown = state();
      cell.textContent = text;
      await settle();
      const shrunk = state();
      box.style.maxHeight = "40px";
      await settle();
      const capped = state();
      box.style.maxHeight = "";
      return { fits, poked, rising, grown, shrunk, capped };
    });
    check(
      fit.fits.edge === "0px" && fit.fits.head === "0px",
      `data: a pinEnd table that fits draws an edge (${JSON.stringify(fit.fits)})`,
    );
    check(
      fit.poked && fit.rising.tab === null,
      `data: rows rising in gave a fitting table a tab stop (${JSON.stringify(fit)})`,
    );
    check(
      fit.grown.tab === "0" && fit.grown.edge !== "0px",
      `data: a pinEnd table that grew wide has no stop or edge (${JSON.stringify(fit.grown)})`,
    );
    check(
      fit.shrunk.tab === null && fit.shrunk.edge === "0px",
      `data: a pinEnd table that shrank back kept its stop or edge (${JSON.stringify(fit.shrunk)})`,
    );
    check(
      fit.capped.tab === "0" && fit.capped.edge === "0px",
      `data: a capped pinEnd box is wrong (${JSON.stringify(fit.capped)})`,
    );
    await t.close();
    // Without the script nothing is measured: the edge stays, the box stays a stop.
    const plainPage = await browser.newPage();
    await plainPage.setJavaScriptEnabled(false);
    await plainPage.setViewport({ width: 1280, height: 800 });
    await plainPage.goto(`file://${root}/${fileOf("data-table")}`, { waitUntil: "load", timeout: 30000 });
    const noScript = await plainPage.$eval(
      "#cat-dt-pin-fits .data-table__row > td:last-child",
      (cell) => getComputedStyle(cell).borderInlineStartWidth,
    );
    check(noScript !== "0px", "data: without the script a pinEnd table loses its edge");
    await plainPage.close();
    // Floating panels in a sticky cell paint above the header and the next rows.
    const floats = await open("data-table", 1280);
    const painted = (selector: string) =>
      floats.$eval(selector, (el) => {
        const panel = el as HTMLElement;
        const prior = panel.style.pointerEvents;
        panel.style.pointerEvents = "auto"; // a tooltip is pointer-events: none
        const r = panel.getBoundingClientRect();
        let inside = 0;
        let total = 0;
        for (let i = 1; i < 6; i++) {
          for (let j = 1; j < 6; j++) {
            total++;
            const hit = document.elementFromPoint(r.left + r.width * i / 6, r.top + r.height * j / 6);
            if (hit && panel.contains(hit)) inside++;
          }
        }
        panel.style.pointerEvents = prior;
        return `${inside}/${total}`;
      });
    const place = (key: string, where: "middle" | "bottom") =>
      floats.$eval(`#cat-dt-float [data-row-key="${key}"] > td:last-child`, (cell, at) => {
        const r = cell.getBoundingClientRect();
        const target = at === "bottom" ? innerHeight - r.height - 4 : innerHeight / 2;
        scrollBy({ top: r.top - target, behavior: "instant" });
      }, where);
    for (const key of ["1", "3"]) {
      await place(key, "middle");
      await pause(100);
      await floats.hover(`#cat-dt-float [data-row-key="${key}"] [data-tip]`);
      await pause(400);
      const bubble = "#ui-tip";
      const tip = await painted(bubble);
      check(tip === "25/25", `data: a table tooltip on row ${key} is painted over (${tip} of the bubble shows)`);
      const arrow = await floats.$eval(bubble, (el) => getComputedStyle(el).overflow);
      check(arrow === "visible", `data: the tooltip's popover default clips its arrow (overflow ${arrow})`);
      await floats.mouse.move(0, 0);
      // The grace before it closes and its exit take about 270ms here, more on a busy machine: wait for the end.
      const gone = await floats.waitForFunction(
        (s) => !document.querySelector(s)?.matches(":popover-open"),
        { polling: 50, timeout: 3000 },
        bubble,
      ).then(() => true, () => false);
      check(gone, `data: a table tooltip on row ${key} stayed in the top layer after it left`);
    }
    for (const [key, where] of [["1", "middle"], ["1", "bottom"], ["3", "middle"], ["3", "bottom"]] as const) {
      await place(key, where);
      await pause(100);
      await floats.click(`#cat-dt-float [data-row-key="${key}"] [data-toggle]`);
      await pause(350);
      const menu = `#cat-dt-float-menu-${key} .dropdown__panel`;
      const shown = await painted(menu);
      check(shown === "25/25", `data: a Dropdown on row ${key} (${where}) is painted over (${shown})`);
      const up = await floats.$eval(menu, (el, k) => {
        const row = document.querySelector(`#cat-dt-float [data-row-key="${k}"]`)!;
        return el.getBoundingClientRect().bottom <= row.getBoundingClientRect().top + 1;
      }, key);
      if (where === "bottom") check(up, `data: a Dropdown at the viewport's foot on row ${key} did not open upward`);
      await floats.keyboard.press("Escape");
      await pause(250);
    }
    await floats.close();
    // Every other floating panel in a cell leaves the scroll box while open,
    // follows its trigger, works, and goes back to its own rule when closed.
    const cells = await open("data-table", 1280);
    const panelParts: Record<string, [string, string]> = {
      select: ["[role=combobox]", ".combobox__list"],
      combobox: ["input[role=combobox]", ".combobox__list"],
      datepicker: ["[data-datepicker-trigger]", ".datepicker__panel"],
      timepicker: ["[data-timepicker-toggle]", ".timepicker__list"],
      popover: ["[data-popover-trigger]", ".popover__panel"],
    };
    for (const [kind, [trigger, panel]] of Object.entries(panelParts)) {
      const row = `#cat-dt-panels [data-row-key="${kind}"]`;
      for (const where of ["middle", "bottom"] as const) {
        await cells.$eval(`${row} > td:last-child`, (cell, at) => {
          const r = cell.getBoundingClientRect();
          scrollBy({
            top: r.top - (at === "bottom" ? innerHeight - r.height - 4 : innerHeight / 2),
            behavior: "instant",
          });
        }, where);
        await pause(100);
        await cells.click(`${row} ${trigger}`);
        await pause(400);
        const state = await cells.$eval(`${row} ${panel}`, (el) => {
          const box = el as HTMLElement;
          const r = box.getBoundingClientRect();
          let inside = 0;
          for (let i = 1; i < 6; i++) {
            for (let j = 1; j < 6; j++) {
              const hit = document.elementFromPoint(r.left + r.width * i / 6, r.top + r.height * j / 6);
              if (hit && box.contains(hit)) inside++;
            }
          }
          return {
            hidden: box.hidden,
            position: getComputedStyle(box).position,
            shown: inside,
            inView: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth,
            top: r.top,
          };
        });
        check(
          !state.hidden && state.position === "fixed",
          `data: ${kind} (${where}) did not leave the box (${JSON.stringify(state)})`,
        );
        check(state.shown === 25, `data: ${kind} (${where}) in a cell is covered or clipped (${state.shown}/25)`);
        check(state.inView, `data: ${kind} (${where}) in a cell runs off the viewport`);
        if (where === "middle") {
          await cells.evaluate(() => scrollBy({ top: 40, behavior: "instant" }));
          await pause(150);
          const moved = await cells.$eval(`${row} ${panel}`, (el) => el.getBoundingClientRect().top);
          check(Math.abs(state.top - moved - 40) <= 2, `data: ${kind} in a cell does not follow its trigger on scroll`);
        }
        await cells.keyboard.press("Escape");
        if (kind === "popover" || kind === "datepicker") await cells.evaluate(() => document.body.click());
        await pause(350);
        const after = await cells.$eval(`${row} ${panel}`, (el) => ({
          hidden: (el as HTMLElement).hidden,
          escaped: el.classList.contains("float-escaped"),
          top: (el as HTMLElement).style.top,
        }));
        check(
          after.hidden && !after.escaped && !after.top,
          `data: ${kind} in a cell kept its escape after closing (${JSON.stringify(after)})`,
        );
      }
    }
    // They still work from there: a Select pick and a day pick land.
    await cells.$eval(
      '#cat-dt-panels [data-row-key="select"]',
      (el) => el.scrollIntoView({ block: "center", behavior: "instant" }),
    );
    await pause(100);
    await cells.click('#cat-dt-panels [data-row-key="select"] [role=combobox]');
    await pause(350);
    await cells.evaluate(() => {
      const options = document.querySelectorAll<HTMLElement>('#cat-dt-panels [data-row-key="select"] [role=option]');
      options[2].click();
    });
    await pause(300);
    const picked = await cells.$eval(
      '#cat-dt-panels [data-row-key="select"] select',
      (el) => (el as HTMLSelectElement).value,
    );
    check(picked === "Three", `data: a Select pick in a cell did not land (${picked})`);
    await cells.close();
    // The same panels outside a table are untouched.
    const plainSelect = await open("select", 1280);
    await plainSelect.$eval(
      "[data-catalogue] [role=combobox]",
      (el) => el.scrollIntoView({ block: "center", behavior: "instant" }),
    );
    await pause(100);
    await plainSelect.click("[data-catalogue] [role=combobox]");
    await pause(350);
    const plainList = await plainSelect.$eval(
      "[data-catalogue] .combobox__list:not([hidden])",
      (el) => getComputedStyle(el).position,
    );
    check(plainList === "absolute", `data: a Select outside a table changed (${plainList})`);
    await plainSelect.close();
    // A strip with more actions than fit: Close in view, fades only where there
    // is more, every action reachable by mouse and by Tab; a short strip unchanged.
    for (
      const [width, table, kebab] of [
        [1280, "cat-dt-strip", "cat-dt-strip-row-1"],
        [900, "cat-dt-strip", "cat-dt-strip-row-1"],
        [375, "cat-dt-strip", "cat-dt-strip-row-1"],
        [375, "cat-dt-strip-cards", "cat-dt-strip-card-1"],
      ] as const
    ) {
      const w = await open("data-table", width);
      const stripId = `#${kebab}-strip`;
      const where = `${table} at ${width}`;
      await w.$eval(
        `[data-row-actions="${stripId}"]`,
        (el) => el.scrollIntoView({ block: "center", behavior: "instant" }),
      );
      await pause(100);
      await w.click(`[data-row-actions="${stripId}"]`);
      await pause(350);
      const look = () =>
        w.$eval(stripId, (strip) => {
          const items = strip.querySelector<HTMLElement>(".data-table__row-actions-items")!;
          const view = items.parentElement!;
          const close = strip.querySelector<HTMLElement>("[data-row-actions-close]")!;
          const box = strip.closest(".data-table__scroll")!.getBoundingClientRect();
          const c = close.getBoundingClientRect();
          const hit = document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2);
          const fade = (end: string) =>
            getComputedStyle(view.querySelector(`[data-row-actions-more="${end}"]`)!).display;
          return {
            start: fade("start"),
            end: fade("end"),
            at: items.scrollLeft,
            room: items.scrollWidth - items.clientWidth,
            closeInView: c.right <= box.right + 1 && c.left >= box.left - 1 && c.right <= innerWidth + 1 &&
              !!hit && close.contains(hit),
          };
        });
      const first = await look();
      check(first.room > 0, `data: ${where}: the long strip's items do not overflow, so this checks nothing`);
      check(first.closeInView, `data: ${where}: Close is out of view`);
      const inRow = await w.$eval(stripId, (strip) => {
        const r = strip.getBoundingClientRect();
        const row = strip.closest("tr")!.getBoundingClientRect();
        return r.left >= row.left - 1 && r.right <= row.right + 1;
      });
      check(inRow, `data: ${where}: the strip runs past its row`);
      check(
        first.start === "none" && first.end === "flex",
        `data: ${where}: fades at the start ${JSON.stringify(first)}`,
      );
      // By mouse: chevrons alone bring every action under the pointer.
      const labels = await w.$eval(
        stripId,
        (strip) =>
          // Links, and the one that deletes: a button in a form of its own, since it posts.
          [...strip.querySelectorAll<HTMLElement>(".data-table__row-actions-items :is(a, button)")].map((a) =>
            a.textContent!.trim()
          ),
      );
      const reached = new Set<string>();
      for (let step = 0; step < 14; step++) {
        const clickable = await w.$eval(
          stripId,
          (strip) =>
            [...strip.querySelectorAll<HTMLElement>(".data-table__row-actions-items :is(a, button)")].filter((a) => {
              const r = a.getBoundingClientRect();
              const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
              return !!hit && a.contains(hit);
            }).map((a) => a.textContent!.trim()),
        );
        clickable.forEach((label) => reached.add(label));
        if ((await look()).end === "none") break;
        await w.click(`${stripId} [data-row-actions-more="end"]`);
        await pause(350);
      }
      const missed = labels.filter((label) => !reached.has(label));
      check(missed.length === 0, `data: ${where}: chevrons never bring ${missed} under the pointer`);
      const last = await look();
      check(
        last.end === "none" && last.start === "flex",
        `data: ${where}: fades at the far end ${JSON.stringify(last)}`,
      );
      check(last.closeInView, `data: ${where}: Close left the view at the far end`);
      await w.click(`${stripId} [data-row-actions-more="start"]`);
      await pause(350);
      check((await look()).at < last.at, `data: ${where}: the start chevron does not scroll back`);
      // By keyboard: Tab walks every action, each comes clear of the fades, then Close.
      // (Blur first: focusing what already has focus fires nothing.)
      await w.$eval(stripId, (strip) => {
        (document.activeElement as HTMLElement).blur();
        strip.querySelector<HTMLElement>(".data-table__row-actions-items a")!.focus();
      });
      await pause(250);
      const walked: string[] = [];
      for (let i = 0; i < labels.length + 2; i++) {
        const at = await w.evaluate(() => {
          const el = document.activeElement as HTMLElement;
          const r = el.getBoundingClientRect();
          const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return { text: el.textContent!.trim() || el.getAttribute("aria-label")!, clear: !!hit && el.contains(hit) };
        });
        walked.push(at.text);
        check(at.clear, `data: ${where}: ${at.text} is covered when Tab reaches it`);
        if (at.text === "Close actions") break;
        await w.keyboard.press("Tab");
        await pause(250);
      }
      check(
        walked.join() === [...labels, "Close actions"].join(),
        `data: ${where}: Tab walked ${walked}, not every action then Close`,
      );
      await w.close();
    }
    // A short strip neither scrolls nor fades.
    const short = await open("data-table", 1280);
    await short.$eval(
      '[data-row-actions="#cat-dt-pin-row-1-strip"]',
      (el) => el.scrollIntoView({ block: "center", behavior: "instant" }),
    );
    await short.evaluate(() =>
      document.querySelector<HTMLElement>('[data-row-actions="#cat-dt-pin-row-1-strip"]')!.click()
    );
    await pause(350);
    const fits = await short.$eval("#cat-dt-pin-row-1-strip", (strip) => {
      const items = strip.querySelector<HTMLElement>(".data-table__row-actions-items")!;
      return {
        room: items.scrollWidth - items.clientWidth,
        fades: [...strip.querySelectorAll("[data-row-actions-more]")].map((m) => getComputedStyle(m).display).join(),
      };
    });
    check(
      fits.room <= 1 && fits.fades === "none,none",
      `data: a short strip scrolls or fades (${JSON.stringify(fits)})`,
    );
    await short.close();
    // Below 768 the option does nothing: the same cards, and nothing pinned.
    const phone = await open("data-table", 375);
    const cards = await phone.evaluate(() => {
      const shape = (id: string) => {
        const table = document.getElementById(id)!;
        return [...table.querySelectorAll(".data-table__row, .data-table__row > td")].map((el) => {
          const style = getComputedStyle(el);
          const rect = el.getBoundingClientRect();
          return [
            Math.round(rect.width),
            Math.round(rect.height),
            style.position,
            style.display,
            style.borderInlineStartWidth,
            style.backgroundColor,
          ].join(" ");
        }).join("|");
      };
      const last = document.querySelector("#cat-dt-pin-last .data-table__row > td:last-child")!;
      return {
        on: shape("cat-dt-pin-cards-true"),
        off: shape("cat-dt-pin-cards-false"),
        tab: document.querySelector("#cat-dt-pin-cards-true .data-table__scroll")!.getAttribute("tabindex"),
        last: getComputedStyle(last).position,
        pageWide: document.documentElement.scrollWidth > innerWidth,
      };
    });
    check(cards.on === cards.off, "data: pinEnd changed the card layout below 768");
    check(cards.tab === null, "data: a card layout keeps a dead tab stop from pinEnd");
    check(cards.last === "static", `data: pinEnd pinned a column below 768 (${cards.last})`);
    check(!cards.pageWide, "data: the pinEnd cases widen the page at 375");
    await phone.close();

    // Stat href: the label is the link; inside a Card its hit area is the
    // whole card (a point in the card's padding resolves to the link), a
    // bare stat's is the tile. The note sits under the value.
    const p = await open("stat", 1280);
    const stat = await p.evaluate(() => {
      const hit = (el: Element, dx: number, dy: number) => {
        el.scrollIntoView({ block: "center", behavior: "instant" });
        const r = el.getBoundingClientRect();
        const at = document.elementFromPoint(r.left + dx, r.top + dy);
        return at?.closest("a")?.getAttribute("href") ?? null;
      };
      const linked = document.getElementById("cat-stat-link")!;
      const card = linked.closest(".card")!;
      const bare = document.getElementById("cat-stat-bare")!;
      const note = linked.querySelector(".stat__note")!.getBoundingClientRect();
      const val = linked.querySelector(".stat__value")!.getBoundingClientRect();
      return {
        name: linked.querySelector("a.stat__link")?.textContent?.trim(),
        cardCorner: hit(card, 4, 4),
        cardBottom: hit(card, card.getBoundingClientRect().width - 4, card.getBoundingClientRect().height - 4),
        bareValue: hit(bare.querySelector(".stat__value")!, 4, 4),
        noteBelow: note.top >= val.bottom - 1,
        unlinked: document.querySelector("#cat-stat .stat:not(.stat--link) a") === null,
      };
    });
    check(
      stat.name === "Suspended" && stat.cardCorner === "#cat-stat-suspended" &&
        stat.cardBottom === "#cat-stat-suspended" && stat.bareValue === "#cat-stat-review" && stat.noteBelow &&
        stat.unlinked,
      `data: Stat href / note (${JSON.stringify(stat)})`,
    );

    // Stat meter: under the note, as wide as the tile, above a sparkline;
    // named. On a dark ground the icon's tile stands apart from the card
    // in the neutral and accent tones, and a panel opened there goes back
    // to the page's own tile.
    const gauge = await p.evaluate(() => {
      const tile = document.getElementById("cat-stat-meter")!;
      const box = (el: Element) => el.getBoundingClientRect();
      const meter = tile.querySelector("meter")!;
      const both = document.querySelector("#cat-stat .stat--with-meter:has(.stat__spark)")!;
      const lum = (color: string) => {
        const canvas = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
        canvas.fillStyle = color;
        canvas.fillRect(0, 0, 1, 1);
        const [r, g, b] = [...canvas.getImageData(0, 0, 1, 1).data].map((v) => {
          const c = v / 255;
          return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
      };
      const ratio = (one: string, two: string) => {
        const [hi, lo] = [lum(one), lum(two)].sort((x, y) => y - x);
        return (hi! + 0.05) / (lo! + 0.05);
      };
      const ground = (el: Element) => getComputedStyle(el).backgroundColor;
      const dark = document.querySelector("#cat-stat-inverse .card")!;
      const tiles = [...dark.querySelectorAll(".stat:not(.stat--success, .stat--warning, .stat--danger, .stat--info)")]
        .map((stat) => {
          const icon = stat.querySelector(".stat__icon")!;
          return [ratio(ground(icon), ground(dark)), ratio(getComputedStyle(icon).color, ground(icon))];
        });
      const panel = document.createElement("div");
      panel.className = "dropdown__panel";
      panel.innerHTML = '<span class="stat__icon"></span>';
      dark.append(panel);
      const inPanel = ground(panel.firstElementChild!);
      panel.remove();
      return {
        below: box(meter).top >= box(tile.querySelector(".stat__note")!).bottom,
        wide: Math.abs(box(meter).width - box(tile).width) < 1,
        name: meter.getAttribute("aria-label"),
        spark: box(both.querySelector(".stat__spark")!).top >= box(both.querySelector("meter")!).bottom,
        tiles,
        page: inPanel === ground(tile.querySelector(".stat__icon")!),
      };
    });
    check(
      gauge.below && gauge.wide && gauge.name === "Storage used" && gauge.spark,
      `data: Stat meter (${JSON.stringify(gauge)})`,
    );
    check(
      gauge.tiles.length === 2 && gauge.tiles.every(([tile, icon]) => tile! >= 1.3 && icon! >= 3) && gauge.page,
      `data: an icon's tile on a dark ground (${JSON.stringify(gauge)})`,
    );
    await p.close();
  }

  if (group === "forms") {
    // Combobox without a visible label: ariaLabel names the input and the
    // listbox; labelledBy points both at the caption; a visible label
    // names the listbox through its id.
    const p = await open("combobox", 1280);
    const names = await p.evaluate(() => {
      const of = (id: string) => {
        const input = document.getElementById(id)!;
        const list = document.getElementById(`${id}-list`)!;
        return {
          input: [input.getAttribute("aria-label"), input.getAttribute("aria-labelledby")],
          list: [list.getAttribute("aria-label"), list.getAttribute("aria-labelledby")],
        };
      };
      return { scope: of("cat-cb-scope"), caption: of("cat-cb-caption"), labelled: of("cat-req-cb-one") };
    });
    const label = await p.$eval("#cat-req-cb-one-label", (el) => el.getAttribute("for")).catch(() => null);
    check(
      JSON.stringify(names.scope) === JSON.stringify({ input: ["Organisation", null], list: ["Organisation", null] }) &&
        JSON.stringify(names.caption) ===
          JSON.stringify({ input: [null, "cat-cb-caption-text"], list: [null, "cat-cb-caption-text"] }) &&
        JSON.stringify(names.labelled) ===
          JSON.stringify({ input: [null, null], list: [null, "cat-req-cb-one-label"] }) &&
        label === "cat-req-cb-one",
      `forms: Combobox ariaLabel / labelledBy (${JSON.stringify({ names, label })})`,
    );
    await p.close();
  }

  if (group === "cards") {
    const p = await open("scroll-area", 1280);
    const axes = await p.$eval("#cat-scroll-wide", (el) => {
      const cs = getComputedStyle(el);
      return { x: cs.overscrollBehaviorX, y: cs.overscrollBehaviorY };
    });
    check(
      axes.x === "contain" && axes.y === "auto",
      `cards: ScrollArea axis x contains the wrong axes (${JSON.stringify(axes)})`,
    );
    // A real wheel over the table, scrolled to its end so no other box
    // could take the wheel: the page itself must move.
    const at = await p.$eval("#cat-scroll-wide", (el) => {
      el.scrollIntoView({ block: "center", behavior: "instant" });
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, before: scrollY };
    });
    await p.mouse.move(at.x, at.y);
    await p.mouse.wheel({ deltaY: 400 });
    await pause(400);
    const after = await p.evaluate(() => scrollY);
    check(
      after > at.before + 50,
      `cards: a vertical wheel over an axis-x ScrollArea did not scroll the page (${at.before} → ${after})`,
    );
    await p.close();
  }

  if (group === "cards") {
    // Collapsible is a native <details>: an accordion row is a deep-link
    // target — open on arrival (already at DOMContentLoaded, no
    // transition), the rest of the accordion closed, a target inside the
    // row scrolled under scroll-padding-top.
    const p = await browser.newPage();
    await p.setViewport({ width: 1280, height: 800 });
    p.on("pageerror", (e) => fail(`${fileOf("collapsible")} (deep link): pageerror: ${e}`));
    await p.evaluateOnNewDocument(() => {
      document.addEventListener("DOMContentLoaded", () => {
        // Room below: the examples end the page, so it could not scroll this row to the top.
        document.body.style.paddingBottom = "100vh";
        const row = document.getElementById("cat-faq-cancel") as HTMLDetailsElement | null;
        (globalThis as { atReady?: unknown }).atReady = row && {
          open: row.open,
          animating: !!row.querySelector(".is-animating, .is-collapsed"),
        };
      });
    });
    await p.goto(`file://${root}/${fileOf("collapsible")}#cat-faq-cancel-note`, {
      waitUntil: "networkidle0",
      timeout: 30000,
    });
    await pause();
    const rows = () =>
      p.evaluate(() =>
        Object.fromEntries(
          ["refunds", "plans", "cancel"].map((k) => {
            const row = document.getElementById(`cat-faq-${k}`) as HTMLDetailsElement;
            return [k, row.matches("details.collapsible") && row.open];
          }),
        )
      );
    const land = await p.evaluate(() => ({
      ready: (globalThis as { atReady?: unknown }).atReady,
      top: document.getElementById("cat-faq-cancel-note")!.getBoundingClientRect().top,
      pad: parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0,
    }));
    const onLoad = await rows();
    check(
      onLoad.cancel && !onLoad.refunds && !onLoad.plans,
      `cards: a hash inside an accordion row did not open only that row (${JSON.stringify(onLoad)})`,
    );
    check(
      JSON.stringify(land.ready) === JSON.stringify({ open: true, animating: false }),
      `cards: the deep-linked row was not open, without a transition, by DOMContentLoaded (${
        JSON.stringify(land.ready)
      })`,
    );
    check(
      Math.abs(land.top - land.pad) < 4,
      `cards: the deep-linked target is not under scroll-padding-top (${land.top} vs ${land.pad})`,
    );
    await p.evaluate(() => (location.hash = "#cat-faq-plans"));
    await pause();
    const onChange = await rows();
    check(
      onChange.plans && !onChange.cancel && !onChange.refunds,
      `cards: hashchange to an accordion row did not open it alone (${JSON.stringify(onChange)})`,
    );

    // A click animates: the row opens at once and grows; a closing row keeps
    // `open` (and loses the turned icon) until its panel has shut; the row
    // it replaces in the accordion closes the same way.
    const click = await p.evaluate(async () => {
      const row = (id: string) => document.getElementById(id) as HTMLDetailsElement;
      const named = !!document.querySelector("details.collapsible[name]");
      const adopted = row("cat-faq-refunds").getAttribute("data-collapsible-name");
      (row("cat-faq-refunds").querySelector("summary") as HTMLElement).click();
      const during = {
        refunds: row("cat-faq-refunds").open,
        plans: row("cat-faq-plans").open,
        plansClosing: row("cat-faq-plans").classList.contains("is-closing"),
      };
      await new Promise((r) => setTimeout(r, 700));
      const after = { refunds: row("cat-faq-refunds").open, plans: row("cat-faq-plans").open };
      (row("cat-faq-refunds").querySelector("summary") as HTMLElement).click();
      const closing = row("cat-faq-refunds").open && row("cat-faq-refunds").classList.contains("is-closing");
      await new Promise((r) => setTimeout(r, 700));
      return { named, adopted, during, after, closing, shut: !row("cat-faq-refunds").open };
    });
    check(
      !click.named && click.adopted === "cat-faq",
      `cards: the accordion's native name was not adopted (${JSON.stringify(click)})`,
    );
    check(
      click.during.refunds && click.during.plans && click.during.plansClosing && click.after.refunds &&
        !click.after.plans && click.closing && click.shut,
      `cards: an accordion click did not animate open/closed (${JSON.stringify(click)})`,
    );
    await p.close();

    // Without JS the rows still open and close: <details>, natively exclusive by name.
    const nojs = await browser.newPage();
    await nojs.setJavaScriptEnabled(false);
    await nojs.setViewport({ width: 1280, height: 800 });
    await nojs.goto(`file://${root}/${fileOf("collapsible")}`, { waitUntil: "load", timeout: 30000 });
    const opened = async (id: string) => await nojs.$eval(`#${id}`, (el) => (el as HTMLDetailsElement).open);
    const names = await nojs.$$eval(
      "#cat-faq > details.collapsible",
      (rows) => rows.map((r) => r.getAttribute("name")),
    );
    await nojs.$eval("#cat-faq-plans > summary", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await nojs.click("#cat-faq-plans > summary");
    const plansOpen = await opened("cat-faq-plans");
    const refundsOpen = await opened("cat-faq-refunds");
    await nojs.click("#cat-faq-plans > summary");
    const plansShut = !(await opened("cat-faq-plans"));
    check(
      names.every((n) => n === "cat-faq") && plansOpen && !refundsOpen && plansShut,
      `cards: without JS an accordion row does not open/close natively (${
        JSON.stringify({ names, plansOpen, refundsOpen, plansShut })
      })`,
    );
    await nojs.close();
  }

  if (group === "navigation") {
    const p = await open("scrollspy", 1280);
    // A theme's calc() token: 80px. The Usage heading sits just under it.
    const current = await p.evaluate(async () => {
      document.documentElement.style.setProperty("--scroll-padding-top", "calc(64px + 1rem)");
      // Room below, so the page can scroll the heading up to it.
      document.body.style.paddingBottom = "100vh";
      const h = document.getElementById("cat-spy-usage")!;
      scrollTo({ top: h.getBoundingClientRect().top + scrollY - 82, behavior: "instant" });
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      dispatchEvent(new Event("scroll"));
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      return document.querySelector('#cat-spy-1 a[aria-current="true"]')?.getAttribute("href");
    });
    check(current === "#cat-spy-usage", `navigation: ScrollSpy ignored a calc() --scroll-padding-top (${current})`);
    await p.close();
  }

  if (group === "navigation") {
    // Sidebar head/sections/foot/navLabel and the edge collapse toggle (the
    // a downstream console's hand-written sidebar, as props).
    const p = await open("sidebar", 1280);
    const read = () =>
      p.evaluate(() => {
        const sb = document.getElementById("cat-sb-full")!;
        // On the rail a label is hidden from sight but still names its control.
        const shown = (sel: string) => {
          const el = sb.querySelector(sel) as HTMLElement | null;
          return !!el && el.getClientRects().length > 0 && el.getBoundingClientRect().width > 1;
        };
        const t = sb.querySelector(".sidebar__collapse-toggle")!.getBoundingClientRect();
        const r = sb.getBoundingClientRect();
        const groups = [...sb.querySelectorAll(".sidebar__section")].map((g) =>
          document.getElementById(g.getAttribute("aria-labelledby") ?? "")?.textContent?.trim()
        );
        return {
          nav: sb.querySelector(".sidebar__nav")!.getAttribute("aria-label"),
          groups,
          // (The flyout title's <template> is not a part anyone sees.)
          order: [...sb.children].filter((c) => c.tagName !== "TEMPLATE").map((c) => c.className.split(" ")[0]),
          edge: Math.round((t.left + t.width / 2 - r.right) * 10) / 10,
          top: Math.round(t.top - r.top),
          foot: shown(".sidebar__foot"),
          label: shown(".sidebar__label"),
          sectionLabel: shown(".sidebar__section-label"),
          // The rail shows a folded control's label as the kit tooltip, not a title.
          title: document.getElementById("cat-sb-full-create")!.getAttribute("data-tip"),
          width: Math.round(r.width),
        };
      });
    const wide = await read();
    check(
      wide.nav === "Console" && JSON.stringify(wide.groups) === JSON.stringify(["Workspace", "Help"]),
      `navigation: Sidebar navLabel/sections are not named (${JSON.stringify(wide)})`,
    );
    check(
      JSON.stringify(wide.order) ===
        JSON.stringify([
          "sidebar__brand",
          "sidebar__close",
          "sidebar__collapse-toggle",
          "sidebar__head",
          "sidebar__nav",
          "sidebar__foot",
        ]),
      `navigation: Sidebar parts are out of order (${JSON.stringify(wide.order)})`,
    );
    check(
      Math.abs(wide.edge) <= 1.5 && wide.top < 40 && wide.foot && wide.label && wide.sectionLabel && !wide.title,
      `navigation: the expanded Sidebar with an edge toggle is wrong (${JSON.stringify(wide)})`,
    );
    // The organisation switcher in the head floats free of the sidebar's scroll box.
    await p.click("#cat-sb-full-org .dropdown__trigger");
    await pause();
    const panel = await p.$eval("#cat-sb-full-org .dropdown__panel", (el) => ({
      open: !(el as HTMLElement).hidden,
      fixed: getComputedStyle(el).position,
    }));
    check(
      panel.open && panel.fixed === "fixed",
      `navigation: the Sidebar head's dropdown is clipped (${JSON.stringify(panel)})`,
    );
    await p.keyboard.press("Escape");
    await p.click("#cat-sb-full .sidebar__collapse-toggle");
    await pause(500);
    const rail = await read();
    check(
      Math.abs(rail.edge) <= 1.5 && !rail.foot && !rail.label && !rail.sectionLabel && rail.title === "Create link" &&
        rail.width < 90,
      `navigation: the collapsed rail does not fold head/foot/sections (${JSON.stringify(rail)})`,
    );
    await p.click("#cat-sb-full .sidebar__collapse-toggle");
    await pause(500);
    const back = await read();
    check(
      !back.title && back.foot,
      `navigation: expanding the Sidebar again left the rail state (${JSON.stringify(back)})`,
    );
    // A theme's layout tokens size the sidebar and its rail; the toggle draws an icon.
    const sized = await p.evaluate(async () => {
      const root = document.documentElement.style;
      const sb = document.getElementById("cat-sb-full")!;
      root.setProperty("--layout-sidebar-width", "20rem");
      root.setProperty("--layout-rail-width", "5rem");
      sb.classList.add("sidebar--collapsed");
      await new Promise((r) => setTimeout(r, 400));
      const rail = Math.round(sb.getBoundingClientRect().width);
      sb.classList.remove("sidebar--collapsed");
      await new Promise((r) => setTimeout(r, 400));
      const full = Math.round(sb.getBoundingClientRect().width);
      root.removeProperty("--layout-sidebar-width");
      root.removeProperty("--layout-rail-width");
      return { full, rail, svg: !!sb.querySelector(".sidebar__collapse-icon > svg") };
    });
    check(
      sized.full === 320 && sized.rail === 80 && sized.svg,
      `navigation: Sidebar ignores --layout-sidebar-width/--layout-rail-width or draws no chevron (${
        JSON.stringify(sized)
      })`,
    );
    await p.close();
  }

  if (group === "feedback") {
    const p = await open("sheet", 375);
    for (const side of ["end", "start"]) {
      await p.$eval(`#cat-sheet-${side}-open`, (el) => (el as HTMLElement).click());
      await pause(600);
      const r = await p.$eval(`#cat-sheet-${side} .sheet__panel`, (el) => {
        const b = el.getBoundingClientRect();
        return { left: b.left, right: b.right, top: b.top, bottom: b.bottom, vw: innerWidth, vh: innerHeight };
      });
      check(
        Math.abs(r.left) < 1 && Math.abs(r.right - r.vw) < 1 && Math.abs(r.bottom - r.vh) < 1 &&
          r.top > r.vh * 0.15 - 1,
        `feedback: the ${side} Sheet at 375 is not a bottom sheet (${JSON.stringify(r)})`,
      );
      await p.$eval(`#cat-sheet-${side} [data-sheet-close]`, (el) => (el as HTMLElement).click());
      await pause(400);
    }
    await p.close();
  }
}

/**
 * A downstream design session's asks moving to 0.27.0 (2026-10-30): a MenuItem badge
 * that stays out of the rail's tooltip and flyout title, a chart box that
 * is its height before the engine draws, Select sizes, Input inputmode.
 */
export async function designAsks(group: string): Promise<void> {
  const open = async (name: string, width: number, js = true) => {
    const p = await browser.newPage();
    await p.setJavaScriptEnabled(js);
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width, height: 800 });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (design asks): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };

  if (group === "navigation") {
    const m = await open("menu", 1280);
    const menu = await m.evaluate(() => {
      const list = document.getElementById("cat-menu-badges")!;
      const links = [...list.querySelectorAll(":scope > li > .menu__link")];
      const parent = links[2];
      const badge = parent.querySelector(".menu__badge")!.getBoundingClientRect();
      const caret = parent.querySelector(".menu__caret")!.getBoundingClientRect();
      return {
        labels: links.map((l) => l.querySelector(".menu__link-label")!.textContent!.trim()),
        badges: links.map((l) => l.querySelector(".menu__badge")?.textContent?.trim() ?? ""),
        inLabel: list.querySelector(".menu__link-label .badge") !== null,
        danger: links[1].classList.contains("menu__link--alert") &&
          !!links[1].querySelector(".badge--danger") && !links[0].classList.contains("menu__link--alert"),
        beforeCaret: badge.right <= caret.left + 1,
      };
    });
    check(
      menu.labels.join("|") === "Inbox|Incidents|Link setup|Settings" &&
        menu.badges.join("|") === "6|2 open|3|" && !menu.inLabel && menu.danger && menu.beforeCaret,
      `navigation: MenuItem badge (${JSON.stringify(menu)})`,
    );
    await m.close();

    const p = await open("sidebar", 1280);
    await p.$eval("#cat-sb-badges", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await p.click("#cat-sb-badges .sidebar__collapse-toggle");
    await pause(500);
    const rail = await p.evaluate(() => {
      const sb = document.getElementById("cat-sb-badges")!;
      const links = [...sb.querySelectorAll(".menu__list > li > .menu__link")];
      const dot = (l: Element) => getComputedStyle(l.querySelector(".menu__icon")!, "::after").content;
      return {
        collapsed: sb.classList.contains("sidebar--collapsed"),
        // Rail tips (data-tip); a parent has none, its flyout is titled instead.
        titles: links.map((l) => l.getAttribute("data-tip") ?? ""),
        badgeShown: [...sb.querySelectorAll(".menu__list > li > .menu__link > .menu__badge")].some((b) =>
          getComputedStyle(b).display !== "none"
        ),
        dots: links.map((l) => dot(l) !== "none"),
      };
    });
    await p.click("#cat-sb-badges .menu__list > li:nth-child(3) > .menu__link");
    await pause(400);
    const flyout = await p.evaluate(() => {
      const sub = document.querySelector("#cat-sb-badges .menu__sublist--flyout");
      return {
        title: sub?.querySelector(".menu__flyout-title")?.textContent?.trim(),
        badges: [...(sub?.querySelectorAll(".menu__badge") ?? [])].map((b) =>
          getComputedStyle(b).display !== "none" ? b.textContent!.trim() : ""
        ),
      };
    });
    await p.keyboard.press("Escape");
    await p.click("#cat-sb-badges .sidebar__collapse-toggle");
    await pause(400);
    check(
      rail.collapsed && rail.titles.join("|") === "Inbox|Incidents||Settings" && !rail.badgeShown &&
        rail.dots.join() === "false,true,false,false" && flyout.title === "Link setup" &&
        flyout.badges.join("|") === "2|1",
      `navigation: badges on the collapsed rail (${JSON.stringify({ rail, flyout })})`,
    );
    await p.close();
  }

  if (group === "forms") {
    const p = await open("select", 1280);
    const sizes = await p.evaluate(() =>
      ["sm", "md", "lg"].map((size) => {
        const sel = document.getElementById(`cat-sel-size-${size}`)!.closest(".select")!;
        const input = sel.parentElement!.querySelector("input.input")!;
        return {
          size,
          input: Math.round(input.getBoundingClientRect().height),
          select: Math.round(sel.querySelector(".combobox__field")!.getBoundingClientRect().height),
          font: getComputedStyle(sel.querySelector(".select__button")!).fontSize ===
            getComputedStyle(input).fontSize,
        };
      })
    );
    check(
      sizes.every((s) => s.input === s.select && s.font) && sizes[0].select < sizes[1].select &&
        sizes[1].select < sizes[2].select,
      `forms: Select size does not match Input size (${JSON.stringify(sizes)})`,
    );
    await p.close();
    const i = await open("input", 1280);
    const mode = await i.$eval("#cat-inputmode", (el) => el.getAttribute("inputmode"));
    check(mode === "numeric", `forms: Input inputmode not rendered (${mode})`);
    await i.close();
  }

  if (group === "charts") {
    // Without script the engine never draws: the box is already the 300px
    // chart plus ApexCharts' 15px parentHeightOffset, what it ends at.
    const bare = await open("chart", 1280, false);
    const before = await bare.$eval("#cat-chart-reserve", (el) => Math.round(el.getBoundingClientRect().height));
    await bare.close();
    const p = await open("chart", 1280);
    await p.waitForFunction(() => !!document.querySelector("#cat-chart-reserve .apexcharts-canvas"), {
      timeout: 15000,
    });
    await pause(300);
    const after = await p.$eval("#cat-chart-reserve", (el) => ({
      box: Math.round(el.getBoundingClientRect().height),
      canvas: Math.round(el.querySelector(".apexcharts-canvas")!.getBoundingClientRect().height),
    }));
    check(
      before === 315 && after.box === before && after.canvas === 300,
      `charts: the chart box does not reserve its height (${JSON.stringify({ before, after })})`,
    );
    await p.close();
  }
}

/**
 * The playbook review of a downstream website (2026-10-30): titles that
 * read as titles in prose and on plan cards, Reveal never hiding text by
 * default, ScrollSteps' stage agreeing with the text on screen, and a
 * Hero that fills the first screen.
 */
export async function playbookAsks(group: string): Promise<void> {
  const open = async (name: string, width: number, height = 800) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width, height });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (playbook): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };

  if (group === "cards") {
    {
      const p = await open("code", 1440);
      const rows = await p.$$eval("#cat-code-blank .code", (blocks) =>
        blocks.map((block) => {
          const lines = [...block.querySelectorAll(".code__line")];
          return {
            count: lines.length,
            heights: lines.map((l) => l.getBoundingClientRect().height),
            numbers: lines.map((l) => getComputedStyle(l, "::before").content),
            copied: lines.map((l) => l.textContent).join("\n"),
          };
        }));
      check(rows.length === 4, `cards: expected 4 blank-line code samples, found ${rows.length}`);
      for (const [i, row] of rows.entries()) {
        check(
          row.count === 3 && row.heights[1] > 0 && Math.abs(row.heights[1] - row.heights[0]) < 1,
          `cards: a blank code line collapsed in sample ${i} (${JSON.stringify(row.heights)})`,
        );
        check(!row.copied.includes("\u200b"), `cards: the blank-line filler reached the text of sample ${i}`);
      }
      check(
        rows[1]?.numbers.every((n) => n.startsWith("counter(")),
        `cards: a numbered code block lost its line numbers (${JSON.stringify(rows[1]?.numbers)})`,
      );

      const langs = await p.$$eval("#cat-code-langs .code", (blocks) =>
        blocks.map((block) => {
          const toks = (cls: string) => [...block.querySelectorAll(`.tok-${cls}`)].map((t) => t.textContent ?? "");
          const line = (text: string) =>
            [...block.querySelectorAll(".code__line")].find((l) => l.textContent?.includes(text));
          return {
            kw: toks("kw"),
            str: toks("str"),
            com: toks("com"),
            variable: toks("var"),
            fn: toks("fn"),
            attr: toks("attr"),
            tag: toks("tag"),
            type: toks("type"),
            comment2: line("never ===")?.firstElementChild?.className,
            docEnd: line('Never with ==."""')?.firstElementChild?.className,
            afterDoc: line("expected =")?.querySelector(".tok-fn")?.textContent,
            textBlock: line("multi-line text")?.firstElementChild?.className,
          };
        }));
      const [py, php, java] = langs;
      check(
        py.kw.includes("def") && py.kw.includes("return") && py.fn.includes("@webhook") && py.fn.includes("verify") &&
          py.com.some((c) => c.startsWith("# hex")) && py.variable.includes("self") && py.docEnd === "tok-str" &&
          py.afterDoc === "new" && py.str.includes('"sha256"'),
        `cards: python tokens wrong (${JSON.stringify(py)})`,
      );
      check(
        php.tag.includes("<?php") && php.kw.includes("function") && php.variable.includes("$body") &&
          php.str.includes("'sha256'") && php.comment2 === "tok-com" && php.com.some((c) => c.startsWith("// true")),
        `cards: php tokens wrong (${JSON.stringify(php)})`,
      );
      check(
        java.attr.includes("@Override") && java.kw.includes("public") && java.type.includes("MessageDigest") &&
          java.str.includes('"HmacSHA256"') && java.com.includes("// constant time") && java.textBlock === "tok-str",
        `cards: java tokens wrong (${JSON.stringify(java)})`,
      );

      const aside = await p.$eval("#cat-code-aside", (block) => {
        const header = block.querySelector(".code__header")!;
        const order = [...header.children].map((c) => c.className.split(" ")[0]);
        const style = (sel: string) => getComputedStyle(block.querySelector(sel)!);
        const copy = block.querySelector(".code__copy")!.getBoundingClientRect();
        const badge = block.querySelector(".code__aside")!.getBoundingClientRect();
        return {
          order,
          rightAligned: Math.abs(copy.right - header.getBoundingClientRect().right) < 12 && badge.right <= copy.left,
          mark: style(".tok-mark").fontWeight,
          plainWeight: style(".code__line").fontWeight,
          quiet: style(".tok-quiet").color,
          text: style(".code__line").color,
          copied: block.querySelector("[data-copy]")!.getAttribute("data-copy") ?? "",
        };
      });
      check(
        aside.order.join() === "code__title,code__aside,code__copy" && aside.rightAligned,
        `cards: code aside is not between the title and the copy button (${JSON.stringify(aside)})`,
      );
      check(
        Number(aside.mark) > Number(aside.plainWeight) && aside.quiet !== aside.text,
        `cards: tok-mark / tok-quiet draw nothing (${JSON.stringify(aside)})`,
      );
      check(
        aside.copied.includes('"id": "lnk_8Hq2"') && !aside.copied.includes("tok-"),
        `cards: marked runs reached the copied source (${aside.copied})`,
      );
      await p.close();
    }

    for (const width of [1440, 375]) {
      const p = await open("prose", width);
      const sizes = await p.$eval("#cat-prose-article", (el) => {
        const px = (sel: string) => parseFloat(getComputedStyle(el.querySelector(sel)!).fontSize);
        return { p: px("p"), h2: px("h2"), h3: px("h3"), li: px("li"), td: px("td") };
      });
      const [h2, h3] = width < 576 ? [1.5, 1.25] : [1.75, 1.35];
      check(
        Math.abs(sizes.h2 - sizes.p * h2) < 0.5 && Math.abs(sizes.h3 - sizes.p * h3) < 0.5 && sizes.li === sizes.p &&
          sizes.td === sizes.p,
        `cards: prose headings do not scale from the body, or lists/tables are smaller at ${width} (${
          JSON.stringify(sizes)
        })`,
      );
      await p.close();
    }
  }

  if (group === "marketing") {
    const pr = await open("pricing", 1440);
    const name = await pr.$eval(".pricing__name", (el) => parseFloat(getComputedStyle(el).fontSize));
    check(name >= 24, `marketing: a plan's name is not a title (${name}px)`);
    await pr.close();

    const r = await open("reveal", 1440);
    const reveal = await r.evaluate(() => {
      const start = (id: string) => {
        const el = document.getElementById(id)!;
        el.style.transition = "none";
        el.classList.remove("is-revealed");
        const o = getComputedStyle(el).opacity;
        el.classList.add("is-revealed");
        el.style.transition = "";
        return o;
      };
      return { rise: start("cat-reveal-rise"), hide: start("cat-reveal-hide"), fade: start("cat-reveal-fade") };
    });
    check(
      reveal.rise === "1" && reveal.hide === "0" && reveal.fade === "0",
      `marketing: Reveal hides text by default (${JSON.stringify(reveal)})`,
    );
    // Walk the steps 20px at a time: the current step — and its media — is
    // the one whose text is nearest the middle of the viewport (the band
    // trigger lagged ~40px behind it, a picture of the step before beside
    // text that was wholly on screen). Near-ties (< 24px apart) are skipped.
    const disagree = await r.evaluate(async () => {
      const section = document.getElementById("cat-scroll-steps")!;
      const frame = () => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
      const top = section.getBoundingClientRect().top + scrollY - innerHeight / 2;
      const end = top + section.offsetHeight;
      const bad: string[] = [];
      let sampled = 0;
      for (let y = top; y < end; y += 20) {
        scrollTo({ top: y, behavior: "instant" });
        await frame();
        const middle = innerHeight / 2;
        const ranked = [...section.querySelectorAll<HTMLElement>("[data-scroll-step]")].map((s) => {
          const b = s.querySelector(".scroll-steps__text")!.getBoundingClientRect();
          return {
            id: s.dataset.scrollStep,
            d: b.bottom < middle ? middle - b.bottom : b.top > middle ? b.top - middle : 0,
          };
        }).sort((a, b) => a.d - b.d);
        if (ranked.length > 1 && ranked[1].d - ranked[0].d < 24) continue;
        sampled++;
        const want = ranked[0].id;
        const step = section.querySelector<HTMLElement>("[data-scroll-step].is-active")?.dataset.scrollStep;
        const media = section.querySelector<HTMLElement>("[data-scroll-step-media].is-active")?.dataset
          .scrollStepMedia;
        if (step !== want || media !== want) bad.push(`${Math.round(y)}: text ${want}, step ${step}, media ${media}`);
      }
      if (sampled < 20) bad.push(`only ${sampled} positions sampled`);
      return bad;
    });
    check(disagree.length === 0, `marketing: ScrollSteps' stage disagrees with the text (${disagree.slice(0, 4)})`);
    const title = await r.$eval(
      "#cat-scroll-steps .scroll-steps__text > h3",
      (el) => parseFloat(getComputedStyle(el).fontSize),
    );
    check(title >= 28, `marketing: a ScrollSteps title is body-sized (${title}px)`);
    // ScrollSteps dim: false — a step that is not current keeps the text colour.
    const dim = await r.$eval("#cat-scroll-steps-md", (el) => {
      const [a, b] = [...el.querySelectorAll(".scroll-steps__step")];
      return getComputedStyle(a).color === getComputedStyle(b).color;
    });
    check(dim, "marketing: ScrollSteps dim: false still mutes the steps that are not current");
    await r.close();

    // ScrollSteps renders media twice: unique ids, each copy wired to itself,
    // nothing focusable that is not on screen — phone and desktop.
    for (const width of [375, 1280]) {
      const d = await open("reveal", width, 800);
      await d.$eval("#cat-scroll-steps-ids", (el) => el.scrollIntoView({ block: "start", behavior: "instant" }));
      await pause(300);
      const wiring = await d.evaluate(() => {
        const section = document.getElementById("cat-scroll-steps-ids")!;
        const ids = [...document.querySelectorAll("[id]")].map((el) => el.id);
        const stage = section.querySelector(".scroll-steps__stage")!;
        const inStage = (el: Element | null) => !!el && stage.contains(el);
        const visible = (el: Element) => {
          const box = el.getBoundingClientRect();
          return box.width > 0 && getComputedStyle(el).visibility === "visible";
        };
        const focusable = [...section.querySelectorAll<HTMLElement>("a[href],button,input,[tabindex]")]
          .filter(visible);
        return {
          dupes: [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))],
          ariaHidden: section.querySelectorAll("[aria-hidden='true'] :is(a[href],button,input,[tabindex])").length,
          label: inStage(document.getElementById(stage.querySelector("label")!.htmlFor)),
          help: inStage(document.getElementById(stage.querySelector("input")!.getAttribute("aria-describedby")!)),
          link: inStage(document.querySelector(stage.querySelector("a")!.getAttribute("href")!)),
          outside: stage.querySelectorAll("a[href='#elsewhere']").length,
          focusable: focusable.length,
          stray: focusable.filter((el) => !el.closest(".scroll-steps__media.is-active, .scroll-steps__inline-media"))
            .map((el) => el.outerHTML.slice(0, 60)),
        };
      });
      check(wiring.dupes.length === 0, `marketing: duplicate ids on the reveal page at ${width}: ${wiring.dupes}`);
      check(wiring.ariaHidden === 0, `marketing: ScrollSteps has focusable controls under aria-hidden at ${width}`);
      check(wiring.label && wiring.help && wiring.link, "marketing: a stage copy's references left the copy");
      check(wiring.outside === 2, "marketing: a reference outside the media was rewritten");
      check(wiring.focusable > 0, `marketing: ScrollSteps media has no reachable control at ${width}`);
      check(wiring.stray.length === 0, `marketing: hidden media takes focus at ${width}: ${wiring.stray}`);
      // Keyboard: Tab through the section lands only on what is on screen.
      await d.$eval("#cat-scroll-steps-ids .scroll-steps__list", (el) => {
        el.setAttribute("tabindex", "-1");
        (el as HTMLElement).focus();
      });
      const visited: boolean[] = [];
      for (let i = 0; i < 12; i++) {
        await d.keyboard.press("Tab");
        const step = await d.evaluate(() => {
          const el = document.activeElement!;
          if (!el.closest("#cat-scroll-steps-ids")) return null;
          const box = el.getBoundingClientRect();
          return box.width > 0 && box.height > 0 && getComputedStyle(el).visibility === "visible";
        });
        if (step === null) break;
        visited.push(step);
      }
      check(
        visited.length > 0 && visited.every(Boolean),
        `marketing: Tab reached something off screen in ScrollSteps at ${width}: ${visited}`,
      );
      // axe on this section at this width (aria-hidden-focus is a wcag2a rule).
      await addAxe(d);
      const axeIds = await d.evaluate(async () => {
        // deno-lint-ignore no-explicit-any
        const result = await (globalThis as any).axe.run("#cat-scroll-steps-ids", {
          preload: false,
          runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
        });
        // deno-lint-ignore no-explicit-any
        return result.violations.map((v: any) => `${v.id}: ${v.nodes[0].target}`);
      });
      check(axeIds.length === 0, `marketing: axe on ScrollSteps at ${width}: ${axeIds}`);
      await d.close();
    }

    // SiteFooter tag: a div in a layout's footer, styled the same, no nested footer.
    const foot = await open("site-footer", 1280);
    const feet = await foot.evaluate(() => {
      const div = document.getElementById("cat-footer-div")!;
      const plain = document.getElementById("cat-footer-tag")!;
      return {
        div: div.tagName,
        plain: plain.tagName,
        nested: document.querySelectorAll("footer footer").length,
        sameLook: getComputedStyle(div).borderTopWidth === getComputedStyle(plain).borderTopWidth &&
          getComputedStyle(div).backgroundColor === getComputedStyle(plain).backgroundColor,
      };
    });
    check(feet.div === "DIV" && feet.plain === "FOOTER", `marketing: SiteFooter tag ignored (${JSON.stringify(feet)})`);
    check(feet.nested === 0, "marketing: SiteFooter nests a footer in a footer");
    check(feet.sameLook, "marketing: SiteFooter looks different as a div");
    await foot.close();

    // Focus inside a fading picture moves with the step, without scrolling,
    // and comes back to the same control on the way back.
    const f = await open("reveal", 1280, 800);
    const toStep = async (step: string) => {
      await f.evaluate((want) => {
        const text = document.querySelector(`#cat-scroll-steps-ids [data-scroll-step="${want}"] .scroll-steps__text`)!;
        const box = text.getBoundingClientRect();
        scrollTo({ top: scrollY + box.top + box.height / 2 - innerHeight / 2, behavior: "instant" });
      }, step);
      await pause(150);
    };
    const focusState = () =>
      f.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        const media = el.closest<HTMLElement>("[data-scroll-step-media]");
        const active = document.querySelector<HTMLElement>("#cat-scroll-steps-ids [data-scroll-step-media].is-active")!;
        return {
          tag: el.tagName,
          class: el.className,
          media: media?.dataset.scrollStepMedia,
          step: el.dataset.scrollStep,
          current: active.dataset.scrollStepMedia,
          y: Math.round(scrollY),
        };
      });
    await toStep("0");
    const dot = '#cat-scroll-steps-ids [data-scroll-step-media="0"] .carousel__dot';
    await f.$eval(dot, (el) => (el as HTMLElement).focus({ preventScroll: true }));
    const start = await focusState();
    await toStep("1");
    const moved1 = await focusState();
    check(
      moved1.media === "1" && moved1.current === "1" && moved1.class === start.class,
      `marketing: focus did not move to the new ScrollSteps picture (${JSON.stringify(moved1)})`,
    );
    await pause(200);
    const settled = await focusState();
    check(settled.y === moved1.y, `marketing: carrying focus scrolled the page (${moved1.y} → ${settled.y})`);
    await toStep("2");
    const onStep = await focusState();
    check(
      onStep.step === "2",
      `marketing: a picture with no controls did not hand focus to its step (${JSON.stringify(onStep)})`,
    );
    await toStep("1");
    await toStep("0");
    const back = await f.evaluate((selector) => document.activeElement === document.querySelector(selector), dot);
    check(back, "marketing: scrolling back does not restore the focused ScrollSteps control");
    // Focus elsewhere stays where it is.
    await f.$eval("#cat-scroll-steps-ids h3", (el) => {
      el.setAttribute("tabindex", "-1");
      (el as HTMLElement).focus({ preventScroll: true });
    });
    await toStep("1");
    const stayed = await f.evaluate(() => document.activeElement?.tagName);
    check(stayed === "H3", `marketing: a step change moved focus that was not in a picture (${stayed})`);
    await f.close();

    // Carousel, Console v4's asks: side arrows, the stacked fallback, page scroll.
    const c = await open("carousel", 1440, 900);
    const noId = await c.$eval("#cat-carousel-no-id", (el) => {
      const inner = el.querySelector<HTMLElement>("[data-carousel]")!;
      const before = inner.querySelector("[data-carousel-slide]")!.getBoundingClientRect().left;
      inner.querySelector<HTMLElement>("[data-carousel-next]")!.click();
      return { id: inner.id, before, dots: inner.querySelectorAll(".carousel__dot").length };
    });
    check(
      noId.id === "" && noId.dots === 2,
      `marketing: a Carousel without an id is not wired (${JSON.stringify(noId)})`,
    );
    await pause(500);
    const noIdMoved = await c.$eval("#cat-carousel-no-id [data-carousel-track]", (el) => el.scrollLeft);
    check(noIdMoved > 0, "marketing: Next does nothing on a Carousel without an id");
    await c.$eval("#cat-carousel-sides", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await pause(300);
    const sides = await c.evaluate(() => {
      const root = document.getElementById("cat-carousel-sides")!;
      const track = root.querySelector(".carousel__track")!.getBoundingClientRect();
      const prev = root.querySelector(".carousel__side--prev")!.getBoundingClientRect();
      const next = root.querySelector(".carousel__side--next")!.getBoundingClientRect();
      const mid = track.top + track.height / 2;
      return {
        size: Math.round(prev.width),
        centred: Math.abs(prev.top + prev.height / 2 - mid) <= 1 && Math.abs(next.top + next.height / 2 - mid) <= 1,
        // Fully outside the slides where the viewport has the room (size +
        // gap + edge), as far out as fits otherwise, never off screen.
        outside: (track.left >= 64 ? prev.right <= track.left : prev.left >= 7) &&
          (document.documentElement.clientWidth - track.right >= 64
            ? next.left >= track.right
            : next.right <= document.documentElement.clientWidth - 7),
        grid: getComputedStyle(root.querySelector(".carousel__track")!).display,
      };
    });
    await c.click("#cat-carousel-sides .carousel__side--next");
    await pause(800);
    const moved = await c.$eval(
      "#cat-carousel-sides",
      (el) => el.querySelector('[data-carousel-to][aria-current="true"]')?.getAttribute("data-carousel-to"),
    );
    check(
      sides.size >= 44 && sides.centred && sides.outside && sides.grid !== "grid" && moved === "1",
      `marketing: Carousel controls "sides" (${JSON.stringify({ sides, moved })})`,
    );

    // Page scroll: the track follows the page; each slide holds for 80% of
    // its screen (40% each side), the outgoing slide fades while it moves;
    // the band is the pin plus one screen per later slide; slides fill the
    // frame; next and dot 1 (from above) scroll the page.
    const page = await c.evaluate(async () => {
      const root = document.getElementById("cat-carousel-page")!;
      const track = root.querySelector<HTMLElement>(".carousel__track")!;
      const slides = [...root.querySelectorAll<HTMLElement>("[data-carousel-slide]")];
      const pin = root.querySelector<HTMLElement>("[data-carousel-pin]")!;
      const frame = () => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
      const top = parseFloat(getComputedStyle(pin).top);
      const start = root.getBoundingClientRect().top + scrollY - top;
      const length = root.offsetHeight - pin.offsetHeight;
      const n = slides.length;
      const seg = length / (n - 1);
      const target = (i: number) =>
        slides[i].offsetLeft - track.offsetLeft - parseFloat(getComputedStyle(track).paddingInlineStart);
      const at = async (y: number) => {
        scrollTo({ top: y, behavior: "instant" });
        await frame();
        return {
          left: Math.round(track.scrollLeft),
          dot: root.querySelector('[data-carousel-to][aria-current="true"]')?.getAttribute("data-carousel-to"),
          pinTop: Math.round(pin.getBoundingClientRect().top),
          fade: [slides[1].style.opacity, slides[2].style.opacity],
        };
      };
      const one = await at(start + seg);
      const hold = await at(start + seg * 1.35);
      const mid = await at(start + seg * 1.5);
      const next = await at(start + seg * 1.65);
      const past = await at(start + length + 2);
      const fill = Math.abs(
        slides[0].offsetHeight - (track.clientHeight - parseFloat(getComputedStyle(track).paddingBlockStart) * 2),
      ) <= 1;
      return {
        pinned: root.hasAttribute("data-carousel-pinned"),
        band: Math.round(root.offsetHeight - (innerHeight - top) - (n - 1) * innerHeight),
        one,
        hold,
        mid,
        next,
        past: past.pinTop < Math.round(top),
        fill,
        t1: Math.round(target(1)),
        t2: Math.round(target(2)),
        top: Math.round(top),
        start: Math.round(start),
      };
    });
    await c.evaluate(() =>
      scrollTo({
        top: document.getElementById("cat-carousel-page")!.getBoundingClientRect().top + scrollY - innerHeight * 2 + 1,
        behavior: "instant",
      })
    );
    await pause(100);
    const y0 = await c.evaluate(() => scrollY);
    await c.$eval("#cat-carousel-page .carousel__side--next", (el) => (el as HTMLElement).click());
    await pause(1200);
    const afterNext = await c.evaluate(() => ({ y: Math.round(scrollY) }));
    await c.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await pause(100);
    await c.$eval('#cat-carousel-page [data-carousel-to="0"]', (el) => (el as HTMLElement).click());
    await pause(1500);
    const dot1 = await c.evaluate(() => Math.round(scrollY));
    check(
      page.pinned && Math.abs(page.band) <= 1 && Math.abs(page.one.left - page.t1) <= 1 && page.one.dot === "1" &&
        Math.abs(page.hold.left - page.t1) <= 1 && page.mid.left > page.t1 && page.mid.left < page.t2 &&
        Math.abs(Number(page.mid.fade[0]) - 0.5) < 0.1 && page.mid.fade[1] === "" &&
        Math.abs(page.next.left - page.t2) <= 1 && page.next.dot === "2" && page.one.pinTop === page.top &&
        page.past && page.fill && afterNext.y > y0 + 100 && Math.abs(dot1 - page.start) <= 2,
      `marketing: Carousel scroll "page" (${JSON.stringify({ page, y0, afterNext, dot1 })})`,
    );
    // Too short a screen for the tallest slide: a list, not a clipped pin.
    await c.setViewport({ width: 1440, height: 520 });
    await pause(400);
    const unfit = await c.$eval("#cat-carousel-page", (el) => ({
      pinned: el.hasAttribute("data-carousel-pinned"),
      grid: getComputedStyle(el.querySelector(".carousel__track")!).display,
    }));
    await c.setViewport({ width: 1440, height: 900 });
    await pause(400);
    const refit = await c.$eval("#cat-carousel-page", (el) => el.hasAttribute("data-carousel-pinned"));
    check(
      !unfit.pinned && unfit.grid === "grid" && refit,
      `marketing: Carousel scroll "page" pins a slide taller than the frame (${JSON.stringify({ unfit, refit })})`,
    );
    await c.close();

    // Stacked: below 768, under reduced motion, and without the script.
    const stackedAt = async (label: string, width: number, opts: { reduced?: boolean; js?: boolean }) => {
      const sp = await browser.newPage();
      await sp.setJavaScriptEnabled(opts.js !== false);
      if (opts.reduced) await sp.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
      await sp.setViewport({ width, height: 800 });
      await sp.goto(`file://${root}/${fileOf("carousel")}`, { waitUntil: "networkidle0", timeout: 30000 });
      const st = await sp.$eval("#cat-carousel-sides", (el) => ({
        grid: getComputedStyle(el.querySelector(".carousel__track")!).display,
        bar: getComputedStyle(el.querySelector(".carousel__bar")!).display,
        arrow: el.querySelector(".carousel__side")!.getClientRects().length === 0 ? "none" : "shown",
      }));
      const pageMode = opts.js === false ? null : await sp.$eval(
        "#cat-carousel-page",
        (el) => el.hasAttribute("data-carousel-pinned"),
      );
      check(
        st.grid === "grid" && st.bar === "none" && st.arrow === "none" && !pageMode,
        `marketing: Carousel does not stack ${label} (${JSON.stringify({ st, pageMode })})`,
      );
      await sp.close();
    };
    await stackedAt("below 768", 375, {});
    await stackedAt("under reduced motion", 1440, { reduced: true });
    await stackedAt("without the script", 1440, { js: false });

    for (const [width, height] of [[1440, 900], [375, 740]]) {
      const h = await open("hero", width, height);
      const fill = await h.evaluate(() => {
        const hero = document.getElementById("cat-hero-fill")!;
        const b = hero.getBoundingClientRect();
        const foot = hero.querySelector(".hero__footer")!.getBoundingClientRect();
        // The offset in pixels, whatever unit it is written in (a token in rem, a measured header in px).
        const probe = hero.appendChild(document.createElement("div"));
        probe.style.height = "var(--hero-fill-offset)";
        const offset = probe.getBoundingClientRect().height;
        probe.remove();
        return {
          height: Math.round(b.height),
          want: Math.round(innerHeight - offset),
          footIn: foot.bottom <= b.bottom,
        };
      });
      check(
        Math.abs(fill.height - fill.want) <= 1 && fill.footIn,
        `marketing: Hero fill is not the first screen at ${width} (${JSON.stringify(fill)})`,
      );
      await h.close();
    }
  }
}

/**
 * A downstream app's UI audit (2026-11-30): ScrollSteps
 * `transition: "fade-in"`, Reveal after a jump, Figure `clip: false`,
 * RowActions `display: "menu"`, chart legend names and integer ticks, the
 * sidebar drawer's resize and close button. One block per page.
 */
export async function auditAsks(group: string): Promise<void> {
  const open = async (name: string, width: number, height = 900, hash = "") => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width, height });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (audit): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf(name)}${hash}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };
  const frames = (p: Page, n = 2) =>
    p.evaluate((n) =>
      new Promise<void>((done) => {
        const step = (left: number) => (left ? requestAnimationFrame(() => step(left - 1)) : done());
        step(n);
      }), n);

  if (group === "marketing") {
    // Reveal: a jump straight past blocks reveals them (no observer
    // callback ever fires for a block that never intersects).
    const p = await open("reveal", 1440);
    const below = await p.$$eval(
      "[data-reveal]:not([data-reveal-repeat])",
      (els) =>
        els.filter((el) => el.getBoundingClientRect().top > innerHeight && !el.classList.contains("is-revealed"))
          .length,
    );
    await p.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
    await pause(900);
    const passed = await p.$$eval(
      "[data-reveal]:not([data-reveal-repeat])",
      (els) =>
        els.filter((el) => el.getBoundingClientRect().bottom < 0).map((el) => ({
          revealed: el.classList.contains("is-revealed"),
          opacity: getComputedStyle(el).opacity,
          transform: getComputedStyle(el).transform,
        })),
    );
    check(
      below > 0 && passed.length >= below &&
        passed.every((b) => b.revealed && b.opacity === "1" && b.transform === "none"),
      `marketing: Reveal leaves blocks a jump passed unrevealed (${JSON.stringify({ below, passed })})`,
    );
    await p.close();

    // Opened at an anchor below the blocks: they are revealed too.
    const a = await open("reveal", 1440, 900, "#cat-scroll-steps-lg");
    await pause(900);
    const above = await a.$$eval(
      "[data-reveal]:not([data-reveal-repeat])",
      (els) =>
        els.filter((el) => el.getBoundingClientRect().bottom < 0).map((el) => el.classList.contains("is-revealed")),
    );
    check(
      above.length > 0 && above.every(Boolean),
      `marketing: Reveal leaves blocks above an anchor unrevealed (${JSON.stringify(above)})`,
    );
    await a.close();

    // ScrollSteps: fade-in hides the outgoing picture at once; the default
    // crossfade still fades it out.
    const s = await open("reveal", 1440);
    const swap = async (id: string) => {
      await s.$eval(`#${id} [data-scroll-step="1"] .scroll-steps__text`, (el) => {
        const r = el.getBoundingClientRect();
        scrollBy({ top: r.top + r.height / 2 - innerHeight / 2, behavior: "instant" });
      });
      await frames(s, 3);
      return s.$eval(`#${id}`, (el) => {
        const media = [...el.querySelectorAll<HTMLElement>("[data-scroll-step-media]")];
        const style = media.map((m) => getComputedStyle(m));
        return {
          current: el.querySelector("[aria-current=step]")?.getAttribute("data-scroll-step"),
          outgoing: { opacity: Number(style[0].opacity), visibility: style[0].visibility },
          incoming: { opacity: Number(style[1].opacity), visibility: style[1].visibility },
        };
      });
    };
    // Each stage needs its section in view first, so the step observer runs.
    await s.$eval("#cat-scroll-steps-fade", (el) => el.scrollIntoView({ behavior: "instant" }));
    await pause(300);
    const fade = await swap("cat-scroll-steps-fade");
    check(
      fade.current === "1" && fade.outgoing.opacity === 0 && fade.outgoing.visibility === "hidden" &&
        fade.incoming.visibility === "visible" && fade.incoming.opacity < 1,
      `marketing: ScrollSteps fade-in still blends the outgoing picture (${JSON.stringify(fade)})`,
    );
    await s.$eval("#cat-scroll-steps", (el) => el.scrollIntoView({ behavior: "instant" }));
    await pause(300);
    const cross = await swap("cat-scroll-steps");
    check(
      cross.current === "1" && cross.outgoing.opacity > 0 && cross.outgoing.visibility === "visible",
      `marketing: ScrollSteps crossfade no longer fades the outgoing picture (${JSON.stringify(cross)})`,
    );
    await s.close();
  }

  if (group === "cards") {
    const p = await open("figure", 1440);
    const media = await p.$$eval(
      "#cat-figure-unclipped .figure__media, #cat-figure-clipped .figure__media",
      (els) =>
        els.map((el) => {
          const st = getComputedStyle(el);
          return { overflow: st.overflow, radius: st.borderTopLeftRadius, ground: st.backgroundColor };
        }),
    );
    const [bare, clipped] = media;
    check(
      bare?.overflow === "visible" && bare.radius === "0px" && bare.ground === "rgba(0, 0, 0, 0)" &&
        clipped?.overflow === "hidden" && clipped.radius !== "0px",
      `cards: Figure clip: false still clips its media (${JSON.stringify(media)})`,
    );
    await p.close();
  }

  if (group === "data") {
    const p = await open("data-table", 1440);
    await p.$eval("#cat-dt-menu", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    const kebab = "#cat-dt-menu tbody tr:first-child [data-row-actions]";
    await p.click(kebab);
    await pause(300);
    const menu = await p.$eval(kebab, (k) => {
      const panel = document.querySelector<HTMLElement>(k.getAttribute("data-row-actions")!)!;
      const kr = k.getBoundingClientRect();
      const pr = panel.getBoundingClientRect();
      const items = [...panel.querySelectorAll<HTMLElement>("a, button")];
      const danger = panel.querySelector(".data-table__row-menu-item--danger")!;
      return {
        open: !panel.hidden && k.getAttribute("aria-expanded") === "true",
        isDropdown: panel.classList.contains("dropdown__panel") && panel.hasAttribute("data-row-actions-menu"),
        role: panel.getAttribute("role"),
        label: panel.getAttribute("aria-label"),
        items: items.map((i) => i.textContent!.trim()),
        anchored: pr.top >= kr.bottom - 1 && pr.top - kr.bottom < 12 && Math.abs(pr.right - kr.right) < 12,
        inView: pr.left >= 0 && pr.right <= innerWidth,
        strips: document.querySelectorAll("#cat-dt-menu .data-table__row-actions").length,
        dangerGround: getComputedStyle(danger).backgroundColor,
      };
    });
    check(
      menu.open && menu.isDropdown && menu.role === "group" && !!menu.label?.startsWith("Actions for") &&
        menu.items.join("|") === "Edit|Duplicate|Pause|Delete" && menu.anchored && menu.inView && menu.strips === 0 &&
        menu.dangerGround === "rgba(0, 0, 0, 0)",
      `data: RowActions display "menu" is not an anchored dropdown of the items (${JSON.stringify(menu)})`,
    );
    await p.keyboard.press("Escape");
    await pause(300);
    const closed = await p.$eval(kebab, (k) => ({
      hidden: document.querySelector<HTMLElement>(k.getAttribute("data-row-actions")!)!.hidden,
      focus: document.activeElement === k,
    }));
    check(closed.hidden && closed.focus, `data: RowActions menu Escape (${JSON.stringify(closed)})`);
    // From the keyboard, focus lands on the first item.
    await p.focus(kebab);
    await p.keyboard.press("Enter");
    await pause(300);
    const first = await p.evaluate(() => document.activeElement?.textContent?.trim());
    check(first === "Edit", `data: RowActions menu opened from the keyboard focuses "${first}", not the first item`);
    await p.keyboard.press("Escape");
    await p.close();
  }

  if (group === "charts") {
    const p = await open("chart", 1440);
    await pause(1500);
    const ticks = await p.evaluate(() => {
      const scale = (id: string) => {
        // deno-lint-ignore no-explicit-any
        const el = document.getElementById(id) as any;
        const result: number[] = el?.chart?.w?.globals?.yAxisScale?.[0]?.result ?? [];
        return result;
      };
      return { counts: scale("cat-chart-counts"), visits: scale("cat-chart-iformat") };
    });
    check(
      ticks.counts.length > 1 && ticks.counts[0] === 0 && ticks.counts.every(Number.isInteger) &&
        ticks.visits.length > 1 && ticks.visits.every(Number.isInteger),
      `charts: format "integer" left fractional ticks (${JSON.stringify(ticks)})`,
    );
    const names = () =>
      p.$$eval("#cat-chart-counts .apexcharts-legend-series", (items) =>
        items.map((i) => ({
          text: i.querySelector(".apexcharts-legend-text")?.textContent,
          label: i.getAttribute("aria-label"),
        })));
    const before = await names();
    check(
      before.length === 2 &&
        before.every((n) => n.label === `${n.text} — visible. Press Enter or Space to toggle.`),
      `charts: legend toggles are not named by their series (${JSON.stringify(before)})`,
    );
    await p.click("#cat-chart-counts .apexcharts-legend-series");
    await pause(600);
    const after = await names();
    check(
      after[0]?.label === `${after[0]?.text} — hidden. Press Enter or Space to toggle.` &&
        after[1]?.label === `${after[1]?.text} — visible. Press Enter or Space to toggle.`,
      `charts: a toggled legend item lost its name (${JSON.stringify(after)})`,
    );
    await p.close();
  }

  if (group === "navigation") {
    // A desktop window narrowed past the breakpoint: the sidebar is off at
    // once, no slide over the content.
    const p = await open("sidebar", 1280);
    const desk = await p.$eval("#site-sidebar .sidebar__close", (el) => getComputedStyle(el).display);
    await p.setViewport({ width: 375, height: 800 });
    await frames(p, 2);
    const narrowed = await p.$eval("#site-sidebar", (el) => ({
      running: el.getAnimations().length,
      visibility: getComputedStyle(el).visibility,
    }));
    check(
      desk === "none" && narrowed.running === 0 && narrowed.visibility === "hidden",
      `navigation: sidebar animates across the breakpoint (${JSON.stringify({ desk, narrowed })})`,
    );
    // Opening and closing still slide; the drawer's × closes it from the
    // keyboard and hands focus back to the toggle.
    await p.click(".layout__drawer-toggle");
    await frames(p, 2);
    const opening = await p.$eval("#site-sidebar", (el) => ({
      open: el.classList.contains("is-open"),
      running: el.getAnimations().length,
    }));
    await pause(400);
    const close = await p.$eval("#site-sidebar .sidebar__close", (el) => {
      const r = el.getBoundingClientRect();
      return { shown: r.width > 0 && r.right <= innerWidth, label: el.getAttribute("aria-label") };
    });
    await p.focus("#site-sidebar .sidebar__close");
    await p.keyboard.press("Enter");
    await frames(p, 2);
    const closing = await p.$eval("#site-sidebar", (el) => ({
      open: el.classList.contains("is-open"),
      closing: el.classList.contains("is-closing"),
      running: el.getAnimations().length,
      focus: document.activeElement?.classList.contains("layout__drawer-toggle"),
    }));
    await pause(500);
    const shut = await p.$eval("#site-sidebar", (el) => ({
      closing: el.classList.contains("is-closing"),
      visibility: getComputedStyle(el).visibility,
      expanded: document.querySelector(".layout__drawer-toggle")?.getAttribute("aria-expanded"),
    }));
    check(
      opening.open && opening.running > 0 && close.shown && close.label === "Close navigation" && !closing.open &&
        closing.closing && closing.running > 0 && closing.focus && !shut.closing && shut.visibility === "hidden" &&
        shut.expanded === "false",
      `navigation: sidebar drawer open/close (${JSON.stringify({ opening, close, closing, shut })})`,
    );
    await p.close();
  }
}

/**
 * Issues #121–#125 (2026-12-02): the chart engine's style hashes for a
 * strict CSP, a confirm dialog heading per trigger, Modal resetOnClose
 * (and every kit control following a form reset), the html editor's
 * Visual / HTML source view with its sanitise step, and Select's
 * `searchable` threshold.
 */
export async function issueAsks(group: string): Promise<void> {
  const open = async (name: string) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width: 1280, height: 900 });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (issues): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };

  if (group === "charts") {
    // #121 — every <style> ApexCharts injects is covered by APEXCHARTS.styleHashes, and nothing listed is stale.
    const { APEXCHARTS } = await import("../../../components/chart/chart.ts");
    const p = await open("chart");
    await pause(2500);
    const sheets = await p.$$eval("style", (els) => els.map((el) => el.textContent ?? ""));
    const seen = new Set<string>();
    for (const text of sheets) {
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
      seen.add(`'sha256-${btoa(String.fromCharCode(...new Uint8Array(digest)))}'`);
    }
    const listed = new Set(APEXCHARTS.styleHashes);
    const unlisted = [...seen].filter((h) => !listed.has(h));
    const stale = [...listed].filter((h) => !seen.has(h));
    check(
      sheets.length > 0 && unlisted.length === 0 && stale.length === 0,
      `charts: APEXCHARTS.styleHashes is out of date for ApexCharts ${APEXCHARTS.version} (${
        JSON.stringify({ styles: sheets.length, unlisted, stale })
      })`,
    );
    await p.close();
  }

  if (group === "feedback") {
    const p = await open("modal");
    // #122 — data-confirm-title names the heading for one trigger; the next trigger gets the dialog's own back.
    const asked = async (trigger: string) => {
      await p.click(trigger);
      await pause(400);
      const state = await p.$eval("#confirm-dialog", (d) => ({
        open: (d as HTMLDialogElement).open,
        title: d.querySelector(".modal__title")?.textContent,
        text: d.querySelector("[data-confirm-text]")?.textContent,
        ok: d.querySelector("[data-confirm-ok-text]")?.textContent,
      }));
      await p.click("#confirm-dialog .modal__footer [data-modal-close]");
      await pause(500);
      return state;
    };
    const own = await asked("#cat-confirm-title");
    const plain = await asked("#cat-confirm-plain");
    check(
      own.open && own.title === "Delete this invoice?" && own.ok === "Delete" && plain.open &&
        plain.title === "Are you sure?" && plain.text === "Archive INV-2048?",
      `feedback: data-confirm-title (${JSON.stringify({ own, plain })})`,
    );

    // #123 — resetOnClose: values, the validator's state and every kit control go back to what was rendered.
    const read = () =>
      p.evaluate(() => {
        const form = document.querySelector<HTMLFormElement>("#cat-modal-reset-form")!;
        const name = form.querySelector<HTMLInputElement>("#cat-mr-name")!;
        const text = (sel: string) => form.querySelector(sel)?.textContent?.trim() ?? null;
        return {
          name: name.value,
          invalid: name.getAttribute("aria-invalid"),
          errors: form.querySelectorAll(".form-field__error").length,
          touched: form.querySelectorAll("[data-touched]").length,
          counter: text("[data-counter-for='cat-mr-name']"),
          plan: form.querySelector<HTMLSelectElement>("#cat-mr-plan-native")!.value,
          planShown: text("#cat-mr-plan [data-select-text]"),
          date: form.querySelector<HTMLInputElement>("#cat-mr-start [data-datepicker-start]")!.value,
          dateShown: [...form.querySelectorAll<HTMLInputElement>("#cat-mr-start [data-datepicker-part]")]
            .map((part) => part.value).join("/"),
          time: form.querySelector<HTMLInputElement>("#cat-mr-at-value")!.value,
          hour: form.querySelector<HTMLInputElement>("#cat-mr-at")!.value,
        };
      });
    await p.click("#cat-modal-reset-open");
    await pause(500);
    const rendered = await read();
    await p.type("#cat-mr-name", "Apollo");
    await p.$eval("#cat-mr-plan-native", (el) => {
      (el as HTMLSelectElement).value = "org";
      el.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await p.click("#cat-mr-start [data-datepicker-trigger]");
    await pause(400);
    await p.$eval('#cat-mr-start button[data-day="2026-09-20"]', (el) => (el as HTMLElement).click());
    await pause(400);
    await p.click("#cat-mr-at");
    await p.keyboard.type("1145");
    await p.$eval("#cat-mr-name", (el) => {
      (el as HTMLInputElement).value = "";
      el.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await p.click("#cat-modal-reset-form button[type=submit]");
    await pause(300);
    const edited = await read();
    check(
      edited.plan === "org" && edited.planShown === "Organisation" && edited.date === "2026-09-20" &&
        edited.time === "11:45" && edited.invalid === "true" && edited.errors === 1,
      `feedback: the form in the dialog did not take the edits this check makes (${JSON.stringify(edited)})`,
    );
    await p.click("#cat-modal-reset-form [data-modal-close]");
    await pause(700);
    await p.click("#cat-modal-reset-open");
    await pause(500);
    const again = await read();
    check(
      JSON.stringify(again) === JSON.stringify(rendered) && again.errors === 0 && again.invalid === null &&
        again.touched === 0 && again.planShown === "Team" && again.date === "2026-09-14" && again.time === "09:30" &&
        again.hour === "09",
      `feedback: Modal resetOnClose left state behind (${JSON.stringify({ rendered, again })})`,
    );
    await p.close();
  }

  if (group === "forms") {
    // #142 — uiFloat places a fixed panel against its containing block (a transformed bar makes itself
    // one), and follow() re-places it when the panel's own size changes or the bar comes to rest.
    const fl = await open("combobox");
    const floated = await fl.evaluate(async () => {
      const float = (globalThis as unknown as {
        uiFloat: {
          place: (a: Element, p: Element, o: object) => string;
          follow: (a: Element, p: Element, o: object) => () => void;
        };
      }).uiFloat;
      const settle = () => new Promise((done) => setTimeout(done, 150));
      const bar = document.createElement("div");
      bar.setAttribute("data-dropdown-clip", "");
      for (
        const [k, v] of [["position", "fixed"], ["left", "200px"], ["top", "300px"], ["width", "400px"], [
          "transform",
          "translate(30px, 40px)",
        ]]
      ) bar.style.setProperty(k, v);
      const anchor = document.createElement("button");
      anchor.textContent = "Anchor";
      const panel = document.createElement("div");
      for (const [k, v] of [["position", "fixed"], ["width", "120px"], ["height", "80px"]]) {
        panel.style.setProperty(k, v);
      }
      bar.append(anchor, panel);
      document.body.append(bar);
      const gap = (side: string) => {
        const a = anchor.getBoundingClientRect();
        const r = panel.getBoundingClientRect();
        return side === "top"
          ? { x: Math.round(r.left - a.left), y: Math.round(a.top - r.bottom) }
          : { x: Math.round(r.left - a.left), y: Math.round(r.top - a.bottom) };
      };
      float.place(anchor, panel, { side: "bottom", align: "start", offset: 4 });
      const placed = gap("bottom");
      const stop = float.follow(anchor, panel, { side: "top", align: "start", offset: 4 });
      const above = gap("top");
      panel.style.setProperty("height", "30px"); // results narrowed the list
      await settle();
      const shrunk = gap("top");
      bar.style.setProperty("transform", "none"); // the bar came to rest without one
      bar.dispatchEvent(new Event("transitionend", { bubbles: true }));
      await settle();
      const rested = gap("top");
      stop();
      bar.remove();
      return { placed, above, shrunk, rested };
    });
    const at = (g: { x: number; y: number }) => Math.abs(g.x) <= 1 && Math.abs(g.y - 4) <= 1;
    check(
      at(floated.placed) && at(floated.above) && at(floated.shrunk) && at(floated.rested),
      `forms: uiFloat under a transformed bar, and follow() on a size change (#142) (${JSON.stringify(floated)})`,
    );
    await fl.close();

    // #125 — searchable as a threshold.
    const sel = await open("select");
    const boxes = await sel.evaluate(() => ({
      few: !!document.querySelector("#cat-sel-few-list [data-combobox-search]"),
      many: !!document.querySelector("#cat-sel-many-list [data-combobox-search]"),
    }));
    check(!boxes.few && boxes.many, `forms: Select searchable threshold (${JSON.stringify(boxes)})`);
    await sel.close();

    // #124 — the html editor's HTML view, and what comes back from it.
    const ed = await open("editor");
    const view = () =>
      ed.$eval("#cat-ed-source-editor", (rootEl) => {
        const ta = rootEl.querySelector<HTMLTextAreaElement>("textarea.editor__source")!;
        const surface = rootEl.querySelector<HTMLElement>("[data-editor-surface]")!;
        const pressed = (v: string) => rootEl.querySelector(`[data-editor-view="${v}"]`)?.getAttribute("aria-pressed");
        return {
          view: rootEl.getAttribute("data-editor-view"),
          source: getComputedStyle(ta).display,
          surface: getComputedStyle(surface).display,
          visual: pressed("visual"),
          html: pressed("source"),
          tools: [...rootEl.querySelectorAll<HTMLButtonElement>(".editor__toolbar [data-editor-cmd]")].filter((b) =>
            !b.disabled
          ).length,
          text: ta.value,
          live: surface.innerHTML,
          message: rootEl.querySelector("[data-editor-message]")?.textContent ?? "",
        };
      });
    const resting = await view();
    await ed.click('#cat-ed-source-editor [data-editor-view="source"]');
    await pause();
    const inSource = await view();
    check(
      resting.view === null && resting.source === "none" && resting.visual === "true" && resting.tools > 0 &&
        inSource.view === "source" && inSource.source === "block" && inSource.surface === "none" &&
        inSource.html === "true" && inSource.tools === 0 && inSource.text.includes("<h2>Welcome</h2>"),
      `forms: the editor's HTML view (${JSON.stringify({ resting, inSource }).slice(0, 600)})`,
    );
    // Hand-written source with everything a whitelist must stop.
    const hostile = '<p>Hi <b onclick="window.__owned=1">there</b></p><script>window.__owned=2<\/script>' +
      '<img src="x" onerror="window.__owned=3"><a href="javascript:window.__owned=4">link</a>' +
      // A tag named after an Object.prototype key is not on the whitelist (it threw here once).
      '<p><constructor title="x">kept text</constructor></p>';
    await ed.$eval("#cat-ed-source-editor textarea.editor__source", (el, hostile) => {
      (el as HTMLTextAreaElement).value = hostile;
      el.dispatchEvent(new Event("input", { bubbles: true }));
      (el as HTMLTextAreaElement).focus();
    }, hostile);
    // Ctrl+B is a Markdown shortcut in markdown mode: it must leave HTML source alone.
    await ed.keyboard.down("Control");
    await ed.keyboard.press("b");
    await ed.keyboard.up("Control");
    const afterKey = (await view()).text;
    await ed.click('#cat-ed-source-editor [data-editor-view="visual"]');
    await pause(400);
    const back = await view();
    const owned = await ed.evaluate(() => (window as unknown as { __owned?: number }).__owned ?? null);
    check(
      afterKey === hostile && back.view === null && back.surface !== "none" && back.tools > 0 &&
        back.live.includes("there") && back.live.includes("kept text") && !/<constructor/i.test(back.live) &&
        !/<script|onerror|onclick|javascript:/i.test(back.live) &&
        !/<script|onerror|onclick|javascript:/i.test(back.text) && owned === null,
      `forms: hand-written HTML came back into the editor uncleaned (${
        JSON.stringify({ afterKey: afterKey === hostile, back, owned }).slice(0, 700)
      })`,
    );

    // With a sanitise route the server's answer is what comes back; a failed request keeps the HTML view.
    type Sent = { url: string; method?: string; body?: string; swap?: string | null };
    await ed.evaluate(() => {
      const w = window as unknown as { sent: unknown[]; failNext: boolean };
      w.sent = [];
      w.failNext = false;
      document.querySelector("#cat-ed-source-editor")!.setAttribute("data-editor-sanitize", "/clean");
      globalThis.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
        const headers = new Headers(init?.headers);
        w.sent.push({
          url: String(input),
          method: init?.method,
          body: String(init?.body),
          swap: headers.get("rapid-swap"),
        });
        return w.failNext
          ? Promise.reject(new Error("offline"))
          : Promise.resolve(new Response("<p>Cleaned by the <em>server</em></p>", { status: 200 }));
      };
    });
    const typeSource = async (text: string) => {
      await ed.click('#cat-ed-source-editor [data-editor-view="source"]');
      await pause();
      await ed.$eval("#cat-ed-source-editor textarea.editor__source", (el, text) => {
        (el as HTMLTextAreaElement).value = text;
        el.dispatchEvent(new Event("input", { bubbles: true }));
      }, text);
      await ed.click('#cat-ed-source-editor [data-editor-view="visual"]');
      await pause(400);
    };
    await typeSource("<p>raw <font>text</font></p>");
    const served = await view();
    const sent = await ed.evaluate(() => (window as unknown as { sent: Sent[] }).sent);
    await ed.evaluate(() => {
      (window as unknown as { failNext: boolean }).failNext = true;
    });
    await typeSource("<p>not checked</p>");
    const refused = await view();
    check(
      sent.length === 1 && sent[0].url === "/clean" && sent[0].method === "POST" && sent[0].swap === "1" &&
        new URLSearchParams(sent[0].body).get("html") === "<p>raw <font>text</font></p>" &&
        served.view === null && served.live === "<p>Cleaned by the <em>server</em></p>" &&
        refused.view === "source" && refused.text === "<p>not checked</p>" && refused.message !== "" &&
        refused.live === served.live,
      `forms: the editor's sanitise route (${JSON.stringify({ sent, served, refused }).slice(0, 800)})`,
    );

    // Paste: formatting kept through the whitelist, Ctrl/Cmd+Shift+V plain,
    // and that shortcut's mark gone once no paste followed it.
    const pasteInto = (shift: boolean, wait: number) =>
      ed.$eval(
        "#cat-ed-rich-editor",
        async (rootEl, shift, wait) => {
          const surface = rootEl.querySelector<HTMLElement>("[data-editor-surface]")!;
          surface.focus();
          surface.innerHTML = "<p><br></p>";
          const range = document.createRange();
          range.selectNodeContents(surface.firstElementChild!);
          getSelection()!.removeAllRanges();
          getSelection()!.addRange(range);
          if (shift) {
            surface.dispatchEvent(
              new KeyboardEvent("keydown", { key: "V", ctrlKey: true, shiftKey: true, bubbles: true }),
            );
          }
          await new Promise((r) => setTimeout(r, wait));
          const data = new DataTransfer();
          data.setData(
            "text/html",
            '<b>bold</b><script>alert(1)</script><span style="color:red" onclick="x()">t</span>',
          );
          data.setData("text/plain", "bold t");
          surface.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
          return surface.innerHTML;
        },
        shift,
        wait,
      );
    const rich = await pasteInto(false, 0);
    const plain = await pasteInto(true, 0);
    const stale = await pasteInto(true, 1200);
    check(
      /<(b|strong)>bold<\/(b|strong)>/.test(rich) && !/script|style=|onclick/.test(rich) &&
        !/<(b|strong)>/.test(plain) && plain.includes("bold t") && /<(b|strong)>bold/.test(stale),
      `forms: editor paste (rich ${rich}, plain ${plain}, after a stale Shift+V ${stale})`,
    );
    await ed.close();

    // #140 — Form({ layout: false }) leaves the <form> to its own class: a filter bar stays a row, a
    // one-button form sits inline and its button keeps its own width (a .form column stretched it).
    const fm = await open("form");
    const bare = await fm.evaluate(() => {
      const bar = document.querySelector<HTMLFormElement>("#cat-form-bare-bar")!;
      const out = document.querySelector<HTMLFormElement>("#cat-form-bare-out")!;
      const plain = document.querySelector<HTMLFormElement>("#cat-form-1")!;
      const button = out.querySelector<HTMLElement>("button")!;
      return {
        barClass: bar.className,
        barDirection: getComputedStyle(bar).flexDirection,
        barTall: bar.getBoundingClientRect().height,
        controlHeight: bar.querySelector<HTMLElement>("input")!.getBoundingClientRect().height,
        // One row: the bar's three controls (search, select, button) side by side, tops level.
        tops: [...bar.children].filter((el) => el.getClientRects().length > 0)
          .map((el) => Math.round(el.getBoundingClientRect().top)),
        outClass: out.className,
        outDisplay: getComputedStyle(out).display,
        buttonWidth: button.getBoundingClientRect().width,
        parentWidth: out.parentElement!.getBoundingClientRect().width,
        csrf: !!out.querySelector('input[type="hidden"][name="_csrf"]'),
        plainClass: plain.className,
      };
    });
    check(
      bare.barClass === "cat-filter-bar" && bare.barDirection === "row" &&
        bare.barTall < bare.controlHeight * 2 && bare.tops.length === 3 &&
        bare.tops.every((top) => Math.abs(top - bare.tops[0]) <= 2) &&
        bare.outClass === "cat-inline-form" && bare.outDisplay === "inline" &&
        bare.buttonWidth < bare.parentWidth / 2 &&
        bare.csrf && bare.plainClass === "form",
      `forms: Form({ layout: false }) (${JSON.stringify(bare)})`,
    );
    await fm.close();
  }
}

/**
 * 0.38 (asked by a downstream theme): a narrow card's header actions wrap
 * under the title instead of squeezing it, and Form({ saveBar }) shows its
 * bar while unsaved without moving anything, hides it again on Discard.
 */
export async function asks038(group: string): Promise<void> {
  const open = async (name: string, width = 1280) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width, height: 900 });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (0.38): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };

  if (group === "cards") {
    const p = await open("card", 390);
    const r = await p.evaluate(() => {
      const card = document.querySelector<HTMLElement>("#cat-card-wrap")!;
      const heading = card.querySelector<HTMLElement>(".card__heading")!.getBoundingClientRect();
      const actions = card.querySelector<HTMLElement>(".card__actions")!.getBoundingClientRect();
      const title = card.querySelector<HTMLElement>(".card__title")!;
      return {
        below: actions.top >= heading.bottom - 1,
        headingWidth: heading.width,
        titleFits: title.scrollWidth <= title.clientWidth + 1,
        headerFits: card.querySelector<HTMLElement>(".card__header")!.scrollWidth <= card.clientWidth + 1,
      };
    });
    if (!r.below) fail(`card: a narrow card's header actions did not wrap under the title (${JSON.stringify(r)})`);
    if (r.headingWidth < 180 || !r.titleFits || !r.headerFits) {
      fail(`card: a narrow card's title is squeezed or overflows (${JSON.stringify(r)})`);
    }
    await p.close();
  }

  if (group === "forms") {
    const p = await open("form");
    const read = () =>
      p.evaluate(() => {
        const form = document.querySelector<HTMLFormElement>("#cat-form-savebar")!;
        const bar = form.querySelector<HTMLElement>(".form-savebar")!;
        const rect = bar.getBoundingClientRect();
        return {
          visibility: getComputedStyle(bar).visibility,
          dirty: form.hasAttribute("data-dirty"),
          formHeight: form.getBoundingClientRect().height,
          inView: rect.top >= 0 && rect.bottom <= innerHeight,
          value: document.querySelector<HTMLInputElement>("#cat-form-savebar-name")!.value,
        };
      });
    await p.evaluate(() =>
      document.querySelector("#cat-form-savebar")!.scrollIntoView({ block: "center", behavior: "instant" })
    );
    const before = await read();
    await p.click("#cat-form-savebar-name");
    await p.keyboard.type(" Corp");
    await new Promise((done) => setTimeout(done, 400));
    const dirty = await read();
    const live = await p.evaluate(() => document.querySelector('[data-ui-announcer="polite"]')?.textContent ?? "");
    await p.click("#cat-form-savebar .form-savebar button[type=reset]");
    await new Promise((done) => setTimeout(done, 400));
    const after = await read();
    if (before.visibility !== "hidden" || before.dirty) {
      fail(`form: the save bar shows before any edit (${JSON.stringify(before)})`);
    }
    if (dirty.visibility !== "visible" || !dirty.dirty || !dirty.inView) {
      fail(`form: the save bar did not show, in view, after an edit (${JSON.stringify(dirty)})`);
    }
    if (Math.abs(dirty.formHeight - before.formHeight) > 0.5) {
      fail(`form: showing the save bar changed the form's height ${before.formHeight} → ${dirty.formHeight}`);
    }
    if (live !== "Unsaved changes") fail(`form: the save bar was not announced (live region "${live}")`);
    if (after.visibility !== "hidden" || after.dirty || after.value !== "Acme") {
      fail(`form: Discard did not reset the form and hide the bar (${JSON.stringify(after)})`);
    }
    await p.close();
  }

  // The second five asks: collapsible corners, pricing spotlight, markup toasts, Resend, UptimeBar.
  if (group === "cards") {
    const p = await open("collapsible");
    const r = await p.evaluate(() => {
      const radius = (el: Element) => getComputedStyle(el).borderTopLeftRadius;
      const row = document.querySelector<HTMLElement>("details.collapsible:not(.accordion *)")!;
      const acc = [...document.querySelectorAll<HTMLElement>(".accordion")].find((a) => a.children.length > 2)!;
      const rows = [...acc.querySelectorAll<HTMLElement>(":scope > .collapsible")];
      return {
        outer: parseFloat(radius(row)),
        inner: parseFloat(radius(row.querySelector(".collapsible__trigger")!)),
        first: parseFloat(radius(rows[0].querySelector(".collapsible__trigger")!)),
        middle: parseFloat(radius(rows[1].querySelector(".collapsible__trigger")!)),
      };
    });
    if (!(r.inner > 0 && r.inner < r.outer) || r.middle !== 0 || !(r.first > 0)) {
      fail(`collapsible: the trigger's corners do not sit inside the row's (${JSON.stringify(r)})`);
    }
    await p.close();
  }

  if (group === "marketing") {
    const p = await open("pricing");
    const r = await p.evaluate(() =>
      [...document.querySelectorAll("[data-pricing]")].every((t) =>
        [...t.querySelectorAll(".pricing__plan")].every((plan) => plan.hasAttribute("data-spotlight-item")) &&
        !t.querySelector(".pricing__toggle [data-spotlight-item], .pricing__toggle[data-spotlight-item]")
      )
    );
    if (!r) fail("pricing: not every plan, or not only plans, is a spotlight item");
    await p.close();
  }

  if (group === "feedback") {
    const p = await open("toast");
    const texts = () =>
      p.evaluate(() =>
        [...document.querySelectorAll("#toast-region > .toast")].map((t) =>
          t.querySelector("[data-toast-text]")!.textContent!.trim() + "|" +
          (t.querySelector(".toast__meta")?.textContent?.trim() ?? "")
        )
      );
    await p.evaluate(() => document.querySelector<HTMLElement>("#cat-toast-text")!.click());
    await p.evaluate(() =>
      document.querySelector("#cat-toast-on-copy")!.dispatchEvent(
        new CustomEvent("copy:done", { bubbles: true, detail: { text: "x" } }),
      )
    );
    await p.evaluate(() =>
      document.dispatchEvent(new CustomEvent("copy:done", { bubbles: true, detail: { text: "outside" } }))
    );
    await p.evaluate(() => document.querySelector<HTMLElement>("#cat-toast-on-app")!.click());
    const got = await texts();
    const want = [
      "Invite sent again|ada@example.com",
      "Short link copied|",
      "Saved offline: sent when you are back online|",
    ];
    if (JSON.stringify(got) !== JSON.stringify(want)) {
      fail(`toast: markup-only toasts (data-toast-body, data-toast-on + from) showed ${JSON.stringify(got)}`);
    }
    await p.close();
  }

  if (group === "actions") {
    const p = await open("resend");
    await new Promise((r) => setTimeout(r, 1200));
    const r = await p.evaluate(() => {
      const wait = document.getElementById("cat-resend-wait")!;
      const ready = document.getElementById("cat-resend-ready")!;
      return {
        wait: wait.textContent!.trim(),
        disabled: wait.getAttribute("aria-disabled"),
        ready: ready.textContent!.trim(),
        readyDisabled: ready.getAttribute("aria-disabled"),
      };
    });
    if (!/^Send again in [34]s$/.test(r.wait) || r.disabled !== "true") {
      fail(`resend: a rendered Resend is not counting down (${JSON.stringify(r)})`);
    }
    if (r.ready !== "Send a new code" || r.readyDisabled === "true") {
      fail(`resend: waiting: false should be ready at once (${JSON.stringify(r)})`);
    }
    const blocked = await p.evaluate(() => {
      let reached = false;
      const wait = document.getElementById("cat-resend-wait")!;
      document.addEventListener("click", () => (reached = true), { once: true });
      wait.click();
      return reached;
    });
    if (blocked) fail("resend: a press while waiting reached the page");
    await p.evaluate(() => document.getElementById("cat-resend-ready")!.click());
    await new Promise((r) => setTimeout(r, 300));
    const after = await p.evaluate(() => document.getElementById("cat-resend-ready")!.textContent!.trim());
    if (!/^Send again in \d+s$/.test(after)) fail(`resend: a press did not start the wait ("${after}")`);
    await p.close();
  }

  if (group === "data") {
    const p = await open("uptime-bar");
    const r = await p.evaluate(() => {
      const root = document.getElementById("cat-uptime")!;
      root.scrollIntoView({ behavior: "instant", block: "center" });
      const days = [...root.querySelectorAll<HTMLElement>(".uptime__day")];
      const detail = document.getElementById("cat-uptime-detail")!;
      const stops = days.filter((d) => d.tabIndex === 0).length;
      days[days.length - 1].focus();
      days[days.length - 1].dispatchEvent(new KeyboardEvent("keydown", { key: "Home", bubbles: true }));
      const home = document.activeElement === days[0];
      const homeText = detail.textContent;
      const warn = days.find((d) => d.classList.contains("uptime__day--warning"))!;
      warn.focus();
      const dimmed = getComputedStyle(days[days.length - 1]).opacity;
      const warnText = detail.textContent;
      (document.activeElement as HTMLElement).blur();
      return { count: days.length, stops, home, homeText, warnText, dimmed, idle: detail.textContent };
    });
    if (r.count !== 90 || r.stops !== 1 || !r.home || r.homeText !== "89 days ago · No data") {
      fail(`uptime-bar: bars, one Tab stop and Home (${JSON.stringify(r)})`);
    }
    if (r.warnText !== "Slower answers · 22 min" || r.idle !== "Hover a day for its incidents") {
      fail(`uptime-bar: the detail line did not follow focus and come back (${JSON.stringify(r)})`);
    }
    await p.setViewport({ width: 375, height: 800 });
    const phone = await p.evaluate(() =>
      [...document.querySelectorAll("#cat-uptime .uptime__day")].filter((d) => getComputedStyle(d).display !== "none")
        .length
    );
    if (phone !== 45) fail(`uptime-bar: a phone shows ${phone} bars, not the newest 45`);
    await p.close();
  }
}
