/// <reference lib="dom" />
/**
 * Actions: buttons, action strips, swipe rows, tips, and the demo site's stand-ins for a server's answer.
 */
import { readTextFile } from "@tundralibs/compat/file";
import type { Page } from "puppeteer-core";
import { axePass, browser, check, fail, fileOf, pause, root } from "./harness.ts";

/**
 * Static demos that used to show nothing (2026-12-17): on the demo site
 * there is no rAPId runtime, so Button({ progress }) never filled, a full
 * hold had no visible result and confetti on success had no case. The
 * harness's stand-in runtime now reports an upload (`data-demo-progress`),
 * a hold opens a toast, and a save that succeeds bursts while one that
 * fails does not.
 */
export async function staticDemoResults(group: string): Promise<void> {
  if (group !== "actions") return;
  const open = async (name: string) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width: 1280, height: 900 });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (static demos): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };
  const centre = async (p: Page, selector: string) => {
    await p.$eval(selector, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    return await p.$eval(selector, (el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
  };
  const toasts = (p: Page, text: string) =>
    p.$$eval("#toast-region .toast", (els, text) => els.filter((el) => el.textContent?.includes(text)).length, text);

  {
    const p = await open("button");
    // Progress: the stand-in reports the upload in steps; the bar rises, then the reply lands.
    const seen = await p.evaluate(async () => {
      const button = document.querySelector("#cat-btn-progress") as HTMLElement;
      const values: number[] = [];
      const read = () => {
        const v = parseFloat(button.style.getPropertyValue("--btn-progress"));
        if (!Number.isNaN(v) && v !== values[values.length - 1]) values.push(v);
      };
      button.click();
      const progressing = button.classList.contains("is-progressing");
      for (let t = 0; t < 2400; t += 40) {
        read();
        await new Promise((ok) => setTimeout(ok, 40));
      }
      return { values, progressing };
    });
    const rising = seen.values.every((v, i) => i === 0 || v > seen.values[i - 1]);
    check(
      seen.progressing && seen.values.length >= 4 && rising && seen.values[seen.values.length - 1] === 1,
      `actions: the progress button fills from the stand-in's rapid:progress (${JSON.stringify(seen)})`,
    );
    const landed = await p.$eval("#cat-btn-progress-out", (el) => el.textContent?.trim() ?? "");
    check(
      landed.startsWith("Loaded."),
      `actions: the progress button's reply lands after the upload (${JSON.stringify(landed)})`,
    );

    // Hold: a short press shows nothing, a full hold shows the toast.
    const box = await centre(p, "#cat-btn-hold");
    await p.mouse.move(box.x, box.y);
    await p.mouse.down();
    await pause(300);
    await p.mouse.up();
    await pause(300);
    const short = await toasts(p, "Project deleted.");
    await p.mouse.down();
    await pause(1600);
    await p.mouse.up();
    await pause(300);
    const full = await toasts(p, "Project deleted.");
    check(
      short === 0 && full === 1,
      `actions: a short press on a hold button shows no toast and a full hold shows one (${short}, ${full})`,
    );
    await p.close();
  }

  {
    const p = await open("effects");
    // Burst on success: confetti after the stand-in swaps the reply in, none after an error.
    await p.evaluate(() => {
      const w = globalThis as unknown as { bursts: number };
      w.bursts = 0;
      new MutationObserver((records) => {
        for (const r of records) {
          for (const n of r.addedNodes) if ((n as Element).classList?.contains("effect-burst")) w.bursts++;
        }
      }).observe(document.body, { childList: true });
    });
    const bursts = () => p.evaluate(() => (globalThis as unknown as { bursts: number }).bursts);
    const okBox = await centre(p, "#cat-fx-burst-ok");
    await p.mouse.click(okBox.x, okBox.y);
    const early = await bursts();
    await pause(800);
    const after = await bursts();
    const saved = await toasts(p, "Saved.");
    const failBox = await centre(p, "#cat-fx-burst-fail");
    await p.mouse.click(failBox.x, failBox.y);
    await pause(800);
    const failed = (await bursts()) - after;
    check(
      early === 0 && after === 1 && saved === 1 && failed === 0,
      `actions: a success burst fires only when the save succeeds (before ${early}, after ${after}, toast ${saved}, failed ${failed})`,
    );
    await p.close();
  }
}

/**
 * Round 4: ActionStrip({ collapse }) — the icons folded behind the ⋮ from
 * 768px, a swipe out over the row or card, and the same option threaded
 * through RowActions, Card, CardGrid and Explorer.
 */
export async function actionCollapseRound4(group: string): Promise<void> {
  if (!["actions", "data", "cards"].includes(group)) return;
  const open = async (
    name: string,
    { width = 1280, reduce = false, js = true, touch = false }: {
      width?: number;
      reduce?: boolean;
      js?: boolean;
      touch?: boolean;
    } = {},
  ) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([
      { name: "prefers-color-scheme", value: "light" },
      { name: "prefers-reduced-motion", value: reduce ? "reduce" : "no-preference" },
    ]);
    await p.setJavaScriptEnabled(js);
    await p.setViewport({ width, height: 900, hasTouch: touch });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (round 4 collapse): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };
  const center = (p: Page, sel: string) =>
    p.evaluate((s) => {
      const el = document.querySelector(s)!;
      el.scrollIntoView({ block: "center", behavior: "instant" });
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }, sel);
  const press = async (p: Page, sel: string) => {
    const at = await center(p, sel);
    await p.mouse.click(at.x, at.y);
  };
  /** A strip's state: open, its kebab, its items' boxes and whether they are at rest. */
  const state = (p: Page, id: string) =>
    p.evaluate((id) => {
      const strip = document.getElementById(id)!;
      const more = strip.querySelector<HTMLElement>("[data-action-strip-more]")!;
      const items = strip.querySelector<HTMLElement>(".action-strip__items")!;
      const buttons = [...strip.querySelectorAll<HTMLElement>(".action-strip__item")];
      const box = (el: Element) => {
        const r = el.getBoundingClientRect();
        return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) };
      };
      return {
        expanded: more.getAttribute("aria-expanded"),
        controls: more.getAttribute("aria-controls") === items.id,
        name: more.textContent?.trim(),
        haspopup: more.getAttribute("aria-haspopup"),
        open: strip.classList.contains("is-open"),
        visible: getComputedStyle(items).visibility,
        moreDisplay: getComputedStyle(more).display,
        items: box(items),
        more: box(more),
        rest: buttons.every((b) => {
          const cs = getComputedStyle(b);
          return Number(cs.opacity) === 1 && (cs.translate === "none" || /^0px/.test(cs.translate));
        }),
        running: buttons.some((b) => b.getAnimations().some((a) => a.playState === "running")),
        focus: document.activeElement === more ? "more" : buttons.indexOf(document.activeElement as HTMLElement),
      };
    }, id);

  if (group === "actions") {
    // Markup: the server's starting state is in the HTML, not set by the script.
    const markup = await readTextFile(`demo/${fileOf("action-strip")}`);
    const folded = markup.match(/<div\s+class="action-strip action-strip--collapse" id="cat-as-fold"[^>]*>/)?.[0] ??
      "";
    const opened = markup.match(
      /class="action-strip action-strip--collapse action-strip--start-expanded is-open" id="cat-as-fold-open"/,
    );
    const openKebab = /aria-expanded="true" aria-controls="cat-as-fold-open-items"/.test(markup);
    if (!folded.includes('data-action-strip-collapse="click"') || !opened || !openKebab) {
      fail(
        `action-strip: the collapse markup does not carry its starting state (${
          JSON.stringify({ folded, opened: !!opened, openKebab })
        })`,
      );
    }

    let p = await open("action-strip");
    const label = await p.evaluate(() => {
      const r = document.querySelector("#cat-as-fold")!.previousElementSibling!.getBoundingClientRect();
      return { x: r.left, w: r.width };
    });
    const closed = await state(p, "cat-as-fold");
    if (
      closed.expanded !== "false" || !closed.controls || closed.name !== "Actions for spring-sale" ||
      closed.visible !== "hidden" || closed.moreDisplay === "none" || closed.haspopup !== null
    ) fail(`action-strip collapse: closed by default with a named kebab (${JSON.stringify(closed)})`);

    // A pointer press expands it: the swipe runs (transform, staggered, ≤ 250ms) and settles.
    await press(p, "#cat-as-fold [data-action-strip-more]");
    const motion = await p.evaluate(() => {
      const strip = document.querySelector("#cat-as-fold")!;
      const anims = strip.querySelector(".action-strip__items")!.getAnimations({ subtree: true }) as CSSAnimation[];
      const items = anims.filter((a) => a.animationName === "action-strip-item-in");
      const end = Math.max(...anims.map((a) => Number(a.effect!.getComputedTiming().endTime)));
      const delays = items.map((a) => Number(a.effect!.getTiming().delay));
      return {
        names: [...new Set(anims.map((a) => a.animationName))],
        moves: items.length > 0 && items.every((a) => {
          a.pause();
          a.currentTime = 0;
          const t = getComputedStyle((a.effect as KeyframeEffect).target!).translate;
          a.play();
          return /^\d/.test(t) && parseFloat(t) > 0;
        }),
        end,
        staggered: new Set(delays).size > 1,
      };
    });
    // The ground's sweep is the shared ui-sweep-in keyframes (styles/motion.css) since the CSS round.
    if (!motion.names.includes("ui-sweep-in") || !motion.moves || motion.end > 250 || !motion.staggered) {
      fail(
        `action-strip collapse: the icons swipe out from the ⋮, staggered, within 250ms (${JSON.stringify(motion)})`,
      );
    }
    await pause(400);
    const shown = await state(p, "cat-as-fold");
    const labelAfter = await p.evaluate(() => {
      const r = document.querySelector("#cat-as-fold")!.previousElementSibling!.getBoundingClientRect();
      return { x: r.left, w: r.width };
    });
    if (
      shown.expanded !== "true" || shown.visible !== "visible" || !shown.rest || shown.running ||
      shown.items.x + shown.items.w > shown.more.x + 1 || shown.more.x !== closed.more.x ||
      Math.abs(label.x - labelAfter.x) > 0.5 || Math.abs(label.w - labelAfter.w) > 0.5 || shown.focus !== "more"
    ) {
      fail(
        `action-strip collapse: a press expands it before the ⋮ and nothing beside it moves (${
          JSON.stringify({ shown, label, labelAfter })
        })`,
      );
    }
    // An outside press folds it.
    await p.mouse.click(5, 5);
    await pause(300);
    const outside = await state(p, "cat-as-fold");
    if (outside.open || outside.expanded !== "false" || outside.visible !== "hidden") {
      fail(`action-strip collapse: an outside press folds it (${JSON.stringify(outside)})`);
    }

    // Keyboard: Enter focuses the first icon, → walks, Escape folds and returns focus.
    await p.focus("#cat-as-fold [data-action-strip-more]");
    await p.keyboard.press("Enter");
    await pause(60);
    const kOpen = await state(p, "cat-as-fold");
    await p.keyboard.press("ArrowRight");
    const kWalk = await state(p, "cat-as-fold");
    await p.keyboard.press("End");
    const kEnd = await state(p, "cat-as-fold");
    // Escape closes one thing at a time: the focused icon's tip first, then the strip.
    await pause(600);
    const tipShown = () => p.evaluate(() => !!document.querySelector("#ui-tip")?.matches(":popover-open"));
    const tipBefore = await tipShown();
    await p.keyboard.press("Escape");
    await pause(300);
    const kTip = { ...(await state(p, "cat-as-fold")), tip: await tipShown() };
    await p.keyboard.press("Escape");
    await pause(300);
    const kShut = await state(p, "cat-as-fold");
    if (
      kOpen.focus !== 0 || kWalk.focus !== 1 || kEnd.focus !== 3 || !tipBefore || kTip.tip || !kTip.open ||
      kTip.focus !== 3 || kShut.open || kShut.focus !== "more"
    ) {
      fail(
        `action-strip collapse: keyboard open, arrows, Escape closes the tip, then folds back to the ⋮ (${
          JSON.stringify({ kOpen, kWalk, kEnd, tipBefore, kTip, kShut })
        })`,
      );
    }

    // Focus leaving folds it.
    await p.keyboard.press("Enter");
    await pause(60);
    await p.keyboard.down("Shift");
    await p.keyboard.press("Tab");
    await p.keyboard.up("Shift");
    await pause(300);
    const left = await state(p, "cat-as-fold");
    if (left.open) fail(`action-strip collapse: focus leaving the strip folds it (${JSON.stringify(left)})`);

    // Running an action folds it (Copy link: no confirmation).
    await press(p, "#cat-as-fold [data-action-strip-more]");
    await pause(300);
    await press(p, "#cat-as-fold [data-copy]");
    await pause(300);
    const ran = await state(p, "cat-as-fold");
    if (ran.open) fail(`action-strip collapse: running an action folds it (${JSON.stringify(ran)})`);

    // One open at a time.
    await press(p, "#cat-as-fold [data-action-strip-more]");
    await pause(300);
    await press(p, "#cat-as-fold-hover [data-action-strip-more]");
    await pause(300);
    const one = [await state(p, "cat-as-fold"), await state(p, "cat-as-fold-hover")];
    if (one[0].open || !one[1].open) {
      fail(`action-strip collapse: only one strip open at a time (${JSON.stringify(one)})`);
    }
    await p.mouse.click(5, 5);
    await pause(300);

    // Start expanded: the ⋮ folds it in place, nothing moves, and unfolds it again.
    const s0 = await state(p, "cat-as-fold-open");
    await press(p, "#cat-as-fold-open [data-action-strip-more]");
    await pause(300);
    const s1 = await state(p, "cat-as-fold-open");
    await p.mouse.click(5, 5);
    const s1b = await state(p, "cat-as-fold-open");
    await press(p, "#cat-as-fold-open [data-action-strip-more]");
    await pause(400);
    const s2 = await state(p, "cat-as-fold-open");
    if (
      !s0.open || s0.expanded !== "true" || s0.visible !== "visible" || s1.open || s1.visible !== "hidden" ||
      s1.more.x !== s0.more.x || s1.items.x !== s0.items.x || s1b.open || !s2.open || !s2.rest
    ) {
      fail(
        `action-strip collapse: a strip that starts expanded folds and unfolds in place (${
          JSON.stringify({ s0, s1, s2 })
        })`,
      );
    }
    await p.close();

    // Hover: a fine pointer resting on the card opens it; leaving folds it.
    p = await open("action-strip");
    const body = await center(p, "#cat-as-fold-hover");
    const card = await p.evaluate(() => {
      const r = document.querySelector("#cat-as-fold-hover")!.closest(".card")!.querySelector(".card__body")!
        .getBoundingClientRect();
      return { x: r.left + 20, y: r.top + r.height / 2 };
    });
    void body;
    await p.mouse.move(card.x, card.y, { steps: 3 });
    await pause(400);
    const hOpen = await state(p, "cat-as-fold-hover");
    await p.mouse.move(5, 5, { steps: 3 });
    await pause(700);
    const hShut = await state(p, "cat-as-fold-hover");
    if (!hOpen.open || hShut.open) {
      fail(`action-strip collapse: hover opens on rest and folds after leaving (${JSON.stringify({ hOpen, hShut })})`);
    }
    await p.close();
    // …and a touch does not.
    p = await open("action-strip", { touch: true });
    const tap = await p.evaluate(() => {
      const el = document.querySelector("#cat-as-fold-hover")!.closest(".card")!.querySelector(".card__body")!;
      el.scrollIntoView({ block: "center", behavior: "instant" });
      const r = el.getBoundingClientRect();
      return { x: r.left + 20, y: r.top + r.height / 2 };
    });
    await p.touchscreen.tap(tap.x, tap.y);
    await pause(500);
    const touched = await state(p, "cat-as-fold-hover");
    if (touched.open) {
      fail(`action-strip collapse: a touch on the card does not expand it (${JSON.stringify(touched)})`);
    }
    await p.close();

    // 375: the same ⋮ opens the ActionSheet.
    p = await open("action-strip", { width: 375 });
    const narrow = await state(p, "cat-as-fold");
    await press(p, "#cat-as-fold [data-action-strip-more]");
    await pause(450);
    const sheet = await p.evaluate(() => {
      const d = document.querySelector<HTMLDialogElement>("#action-sheet")!;
      return { open: d.open, title: d.querySelector(".sheet__title")?.textContent };
    });
    if (!sheet.open || sheet.title !== "Actions for spring-sale" || narrow.haspopup !== "dialog") {
      fail(`action-strip collapse: at 375 the ⋮ opens the ActionSheet (${JSON.stringify({ narrow, sheet })})`);
    }
    await p.close();

    // Reduced motion: a fade, no movement.
    p = await open("action-strip", { reduce: true });
    await press(p, "#cat-as-fold [data-action-strip-more]");
    const calm = await p.evaluate(() => {
      const anims = document.querySelector("#cat-as-fold .action-strip__items")!.getAnimations({
        subtree: true,
      }) as CSSAnimation[];
      return anims.map((a) => ({
        name: a.animationName,
        moves: (a.effect as KeyframeEffect).getKeyframes().some((k) => k.transform || k.translate || k.clipPath),
      }));
    });
    if (!calm.some((a) => a.name === "ui-fade-in") || calm.some((a) => a.moves)) {
      fail(`action-strip collapse: reduced motion fades and does not slide (${JSON.stringify(calm)})`);
    }
    await p.close();

    // RTL: the icons lie to the ⋮'s left in LTR, to its right in RTL, and slide the other way.
    p = await open("action-strip");
    await p.evaluate(() => document.documentElement.setAttribute("dir", "rtl"));
    await press(p, "#cat-as-fold [data-action-strip-more]");
    const rtl = await p.evaluate(() => {
      const strip = document.querySelector("#cat-as-fold")!;
      const a = strip.querySelector(".action-strip__item")!.getAnimations()[0];
      let from = "";
      if (a) {
        a.pause();
        a.currentTime = 0;
        from = getComputedStyle(strip.querySelector(".action-strip__item")!).translate;
        a.play();
      }
      return { from };
    });
    await pause(400);
    const rtlState = await state(p, "cat-as-fold");
    if (!rtl.from.startsWith("-") || rtlState.items.x < rtlState.more.x + rtlState.more.w - 1) {
      fail(
        `action-strip collapse: in RTL the strip opens to the ⋮'s right and slides the other way (${
          JSON.stringify({ rtl, rtlState })
        })`,
      );
    }
    await p.close();

    // No script: the icons show, the ⋮ is hidden.
    p = await open("action-strip", { js: false });
    const plain = await p.evaluate(() => {
      const strip = document.querySelector("#cat-as-fold")!;
      return {
        items: getComputedStyle(strip.querySelector(".action-strip__items")!).visibility,
        position: getComputedStyle(strip.querySelector(".action-strip__items")!).position,
        more: getComputedStyle(strip.querySelector("[data-action-strip-more]")!).display,
      };
    });
    if (plain.items !== "visible" || plain.more !== "none" || plain.position !== "static") {
      fail(`action-strip collapse: without the script the icons show and the ⋮ is hidden (${JSON.stringify(plain)})`);
    }
    await p.close();

    // axe with a strip open.
    p = await open("action-strip");
    await press(p, "#cat-as-fold [data-action-strip-more]");
    await pause(400);
    await axePass(p, `${fileOf("action-strip")} (collapse open)`);
    await p.close();
  }

  if (group === "data") {
    let p = await open("data-table");
    const cell = (sel: string) =>
      p.evaluate((s) => {
        const r = document.querySelector(s)!.getBoundingClientRect();
        return [Math.round(r.left + scrollX), Math.round(r.top + scrollY), Math.round(r.width), Math.round(r.height)]
          .join(",");
      }, sel);
    const amount = '#cat-dt-fold tr[data-row-key="2"] td:nth-child(3)';
    const at1 = await center(p, "#cat-dt-fold-2-icons [data-action-strip-more]");
    const before = await cell(amount);
    const rowBefore = await cell('#cat-dt-fold tr[data-row-key="2"]');
    await p.mouse.click(at1.x, at1.y);
    await pause(400);
    const dt = await state(p, "cat-dt-fold-2-icons");
    const over = await p.evaluate(() => {
      const items = document.querySelector("#cat-dt-fold-2-icons .action-strip__items")!.getBoundingClientRect();
      const hit = document.elementFromPoint(items.left + 12, items.top + items.height / 2);
      return !!hit?.closest("#cat-dt-fold-2-icons");
    });
    if (
      !dt.open || !dt.rest || (await cell(amount)) !== before ||
      (await cell('#cat-dt-fold tr[data-row-key="2"]')) !== rowBefore || !over
    ) {
      fail(
        `data-table collapse: the row's icons swipe out over its cells and no cell moves (${
          JSON.stringify({ dt, before, over })
        })`,
      );
    }
    // Another row's ⋮ folds the first.
    await press(p, "#cat-dt-fold-3-icons [data-action-strip-more]");
    await pause(300);
    if ((await state(p, "cat-dt-fold-2-icons")).open) fail("data-table collapse: one row's strip open at a time");
    await p.mouse.click(5, 5);
    await pause(300);

    // pinEnd + compact: the strip stays inside its 28px row, above the cells under it.
    const pinRow = '#cat-dt-fold-pin tr[data-row-key="2"]';
    // Measured after the one scroll into view: scrolling a sticky cell into view again moves the box sideways.
    const at2 = await center(p, "#cat-dt-fold-pin-2-icons [data-action-strip-more]");
    const pinBefore = await cell(pinRow);
    await p.mouse.click(at2.x, at2.y);
    await pause(400);
    const pin = await p.evaluate((rowSel) => {
      const row = document.querySelector(rowSel)!.getBoundingClientRect();
      const strip = document.querySelector("#cat-dt-fold-pin-2-icons")!;
      const items = strip.querySelector(".action-strip__items")!.getBoundingClientRect();
      const first = strip.querySelector(".action-strip__item")!.getBoundingClientRect();
      const hit = document.elementFromPoint(first.left + first.width / 2, first.top + first.height / 2);
      return {
        inside: items.top >= row.top - 1 && items.bottom <= row.bottom + 1,
        height: Math.round(row.height),
        above: !!hit?.closest(".action-strip__item"),
      };
    }, pinRow);
    const pinAfter = await cell(pinRow);
    if (!pin.inside || !pin.above || pinAfter !== pinBefore || pin.height > 32) {
      fail(
        `data-table collapse: in a pinEnd compact table the strip stays in its row, above the cells (${
          JSON.stringify({ ...pin, pinBefore, pinAfter })
        })`,
      );
    }
    await p.mouse.click(5, 5);
    await pause(300);
    // Hover mode opens on rest over the row.
    const rest = await center(p, '#cat-dt-fold-pin tr[data-row-key="1"] td:nth-child(4)');
    await p.mouse.move(rest.x, rest.y, { steps: 3 });
    await pause(400);
    const hovered = await state(p, "cat-dt-fold-pin-1-icons");
    if (!hovered.open) fail(`data-table collapse: hover opens a row's strip on rest (${JSON.stringify(hovered)})`);
    await p.mouse.move(5, 5);
    await pause(600);

    // Start expanded: folding keeps every cell where it was.
    const amt = '#cat-dt-fold-open tr[data-row-key="1"] td:nth-child(2)';
    const at3 = await center(p, "#cat-dt-fold-open-1-icons [data-action-strip-more]");
    const open0 = await cell(amt);
    const e0 = await state(p, "cat-dt-fold-open-1-icons");
    await p.mouse.click(at3.x, at3.y);
    await pause(300);
    const e1 = await state(p, "cat-dt-fold-open-1-icons");
    if (!e0.open || e0.expanded !== "true" || e1.open || (await cell(amt)) !== open0) {
      fail(`data-table collapse: a row that starts expanded folds in place (${JSON.stringify({ e0, e1 })})`);
    }
    await p.close();

    // Explorer: a right-click on a row expands its folded strip, focus on the first icon; Shift+F10 too.
    p = await open("explorer");
    const row = await center(p, '#cat-explorer-icons tr[data-row-key="budget"] td:nth-child(2)');
    await p.mouse.click(row.x, row.y, { button: "right" });
    await pause(300);
    const ctx = await state(p, "cat-explorer-icons-act-budget-icons");
    await p.focus(
      '#cat-explorer-icons tr[data-row-key="brand"] a, #cat-explorer-icons tr[data-row-key="brand"] button',
    );
    await p.keyboard.down("Shift");
    await p.keyboard.press("F10");
    await p.keyboard.up("Shift");
    await pause(300);
    const f10 = await state(p, "cat-explorer-icons-act-brand-icons");
    const firstGone = await state(p, "cat-explorer-icons-act-budget-icons");
    if (!ctx.open || ctx.focus !== 0 || !f10.open || f10.focus !== 0 || firstGone.open) {
      fail(
        `explorer collapse: right-click / Shift+F10 expands the row's strip, focus on its first icon (${
          JSON.stringify({ ctx, f10, firstGone })
        })`,
      );
    }
    await p.close();
  }

  if (group === "cards") {
    let p = await open("card");
    const title = () =>
      p.evaluate(() => {
        const r = document.querySelector("#cat-card-fold .card__title")!.getBoundingClientRect();
        return `${Math.round(r.left)},${Math.round(r.width)}`;
      });
    const t0 = await title();
    await press(p, "#cat-card-fold-icons [data-action-strip-more]");
    await pause(400);
    const c1 = await state(p, "cat-card-fold-icons");
    if (!c1.open || !c1.rest || (await title()) !== t0) {
      fail(`card collapse: the ⋮ swipes the icons out over the header, the title stays put (${JSON.stringify(c1)})`);
    }
    await p.mouse.click(5, 5);
    await pause(300);
    const body = await center(p, "#cat-card-fold .card__body");
    await p.mouse.click(body.x, body.y, { button: "right" });
    await pause(300);
    const c2 = await state(p, "cat-card-fold-icons");
    if (!c2.open || c2.focus !== 0) {
      fail(
        `card collapse: a right-click on the card expands its strip, focus on the first icon (${JSON.stringify(c2)})`,
      );
    }
    await p.close();

    p = await open("card-grid");
    await press(p, "#cat-cg-fold-launch-icons [data-action-strip-more]");
    await pause(300);
    await press(p, "#cat-cg-fold-price-icons [data-action-strip-more]");
    await pause(300);
    const grid = [
      await state(p, "cat-cg-fold-launch-icons"),
      await state(p, "cat-cg-fold-price-icons"),
      await state(p, "cat-cg-fold-web26-icons"),
    ];
    if (grid[0].open || !grid[1].open || !grid[2].open || grid[2].expanded !== "true") {
      fail(
        `card-grid collapse: one card's strip out at a time, a card that starts expanded stays so (${
          JSON.stringify(grid)
        })`,
      );
    }
    await p.close();
  }
}

/**
 * A downstream app's shared-UI asks (2026-12-16): the Combobox create form, the
 * ActionStrip and its one ActionSheet, InfoTip / data-tip / the warm
 * tooltip, a Popover opened from a trigger elsewhere, the confirm dialog's
 * type / hold / trigger-text options, and the compact flush DataTable.
 */
export async function downstreamAsks(group: string): Promise<void> {
  const open = async (name: string, width = 1280) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width, height: 900 });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (downstream): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };

  if (group === "forms") {
    const p = await open("combobox");
    const r = await p.evaluate(async () => {
      const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));
      const input = document.querySelector<HTMLInputElement>("#cat-cb-create")!;
      const root = input.closest<HTMLElement>("[data-combobox]")!;
      const panel = document.querySelector<HTMLElement>("#cat-cb-create-create")!;
      const fieldsetOff = panel.querySelector("fieldset")!.disabled;
      input.scrollIntoView({ block: "center", behavior: "instant" });
      input.focus();
      input.value = "Retro board";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      await sleep(250);
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
      await sleep(300);
      const opened = !panel.hidden;
      const name = document.querySelector<HTMLInputElement>("#cat-cb-create-new-name")!;
      const prefilled = name.value;
      const focused = document.activeElement === name;
      const native = document.querySelector<HTMLSelectElement>("#cat-cb-create-new-kind-native")!;
      native.value = "campaign";
      native.dispatchEvent(new Event("select:refresh", { bubbles: true }));
      panel.querySelector<HTMLElement>("[data-combobox-create-save]")!.click();
      await sleep(700);
      const tokens = [...root.querySelectorAll(".combobox__token")].map((t) => ({
        lead: t.querySelector(".combobox__token-lead")?.textContent?.trim(),
        values: [...t.querySelectorAll<HTMLInputElement>("input[type=hidden]")].map((h) => `${h.name}=${h.value}`),
      }));
      const reset = name.value === "" && native.value === native.querySelector<HTMLOptionElement>("option[selected]")
            ?.value;
      // Remove the new token: its option is offered again.
      root.querySelector<HTMLElement>('[data-combobox-remove="campaign:retro-board"]')?.click();
      await sleep(100);
      input.focus();
      input.value = "Retro";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      await sleep(250);
      const offered = [...root.querySelectorAll<HTMLElement>("[role=option]:not([hidden])")].some((o) =>
        o.textContent?.includes("Retro board") && !o.textContent.includes("Create")
      );
      // Escape closes the panel and returns to the field.
      root.querySelector<HTMLElement>("[data-combobox-create-open]")!.click();
      await sleep(250);
      (document.activeElement as HTMLElement).dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
      );
      await sleep(400);
      return {
        opened,
        prefilled,
        focused,
        fieldsetOff,
        tokens,
        reset,
        offered,
        escaped: panel.hidden,
        back: document.activeElement === input,
      };
    });
    check(
      r.opened && r.prefilled === "Retro board" && r.focused,
      `combobox: Enter on Create opens the create form, prefilled and focused (${JSON.stringify(r)})`,
    );
    check(r.fieldsetOff, "combobox: the create fields stay disabled at rest (a no-JS form never posts them)");
    const made = r.tokens.find((t) => t.values.includes("tags=campaign:retro-board"));
    check(
      made?.lead === "Campaign",
      `combobox: the callback's value and lead chip land on the token (${JSON.stringify(r.tokens)})`,
    );
    check(r.reset, "combobox: the create fields go back to their rendered values after a save");
    check(r.offered, "combobox: a created option stays in the list once its token is removed");
    check(r.escaped && r.back, "combobox: Escape closes the create form and focus returns to the field");
    await p.close();
  }

  if (group === "forms") {
    // A box rendered checked does not pop as the page loads; one a person
    // checks does, once.
    const p = await open("choice");
    const r = await p.evaluate(async () => {
      const pops = () => document.getAnimations().filter((a) => (a as CSSAnimation).animationName === "ui-pop").length;
      const atLoad = pops();
      const box = document.querySelector<HTMLInputElement>("#cat-ch-n1")!;
      box.click(); // off
      box.click(); // on again: a person's check
      await new Promise((done) => setTimeout(done, 20));
      return { atLoad, picked: pops(), popping: box.classList.contains("is-popping") };
    });
    check(
      r.atLoad === 0 && r.picked === 1 && r.popping,
      `choice: the pop answers a person's check, never a box rendered checked (${JSON.stringify(r)})`,
    );
    await p.close();
  }

  if (group === "actions") {
    // A context menu opened at the viewport's right edge is pushed left and
    // grows from the click, not from its own top left corner.
    const cm = await open("context-menu");
    const origin = await cm.evaluate(async () => {
      const card = document.querySelector<HTMLElement>("#cat-ctx-card")!;
      card.scrollIntoView({ block: "center", behavior: "instant" });
      const r = card.getBoundingClientRect();
      const x = innerWidth - 6;
      card.dispatchEvent(
        new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: x, clientY: r.top + 10 }),
      );
      await new Promise((done) => setTimeout(done, 50));
      const panel = document.querySelector<HTMLElement>("#cat-ctx-menu")!;
      const [ox] = panel.style.getPropertyValue("--context-menu-origin").split(" ").map(parseFloat);
      return { ox, width: panel.offsetWidth, left: panel.offsetLeft, x };
    });
    check(
      // The panel keeps a margin from the edge, so a click closer to it than
      // that lies just outside: the origin is then the panel's nearest edge.
      origin.ox > origin.width / 2 &&
        Math.abs(origin.left + origin.ox - Math.min(origin.x, origin.left + origin.width)) <= 1,
      `actions: a context menu pushed off the right edge grows from the click (${JSON.stringify(origin)})`,
    );
    await cm.close();

    // Reduced motion keeps the fade of a panel and drops its movement.
    const rm = await browser.newPage();
    await rm.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
    await rm.setViewport({ width: 1280, height: 900 });
    await rm.goto(`file://${root}/${fileOf("dropdown")}`, { waitUntil: "networkidle0", timeout: 30000 });
    const fade = await rm.evaluate(async () => {
      const read = (panel: Element) =>
        panel.getAnimations().map((a) => ({
          name: (a as CSSAnimation).animationName,
          ms: Number((a.effect as KeyframeEffect).getTiming().duration),
          moves: (a.effect as KeyframeEffect).getKeyframes().some((k) => k.transform || k.translate || k.scale),
        }));
      const trigger = document.querySelector<HTMLElement>("#cat-dd-plain .dropdown__trigger")!;
      trigger.scrollIntoView({ block: "center", behavior: "instant" });
      trigger.click();
      await new Promise((done) => setTimeout(done, 20));
      const panel = document.querySelector(".dropdown__panel:not([hidden])")!;
      const opening = read(panel);
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      await new Promise((done) => setTimeout(done, 20));
      const closing = read(panel);
      await new Promise((done) => setTimeout(done, 300));
      return { opening, closing, hidden: (panel as HTMLElement).hidden };
    });
    // The panel's keyframes only: reduced motion cuts transitions to 0.01ms
    // rather than removing them, and under load one can still be listed.
    const [inAnim] = fade.opening.filter((a) => a.name);
    const [outAnim] = fade.closing.filter((a) => a.name);
    check(
      inAnim?.ms === 150 && !inAnim.moves && outAnim?.ms === 150 && !outAnim.moves && fade.hidden,
      `motion: under reduced motion a dropdown fades in and out in 150ms and does not move (${JSON.stringify(fade)})`,
    );
    await rm.close();

    // ActionStrip: icons on a desktop, one kebab and the shared sheet on a phone.
    let p = await open("action-strip");
    const wide = await p.$eval("#cat-as-row", (el) => ({
      items: getComputedStyle(el.querySelector(".action-strip__items")!).display,
      more: getComputedStyle(el.querySelector(".action-strip__more")!).display,
      tips: [...el.querySelectorAll("[data-tip]")].map((b) => b.getAttribute("data-tip")),
      names: [...el.querySelectorAll(".sr-only")].map((s) => s.textContent),
    }));
    check(
      wide.items === "flex" && wide.more === "none" && wide.tips.length === 4 && wide.names.includes("Delete link"),
      `action-strip: icons with names and tips from 768px (${JSON.stringify(wide)})`,
    );
    await p.close();
    p = await open("action-strip", 375);
    const phone = await p.evaluate(async () => {
      const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));
      const strip = document.querySelector<HTMLElement>("#cat-as-row")!;
      const more = strip.querySelector<HTMLElement>("[data-action-strip-more]")!;
      const items = getComputedStyle(strip.querySelector(".action-strip__items")!).display;
      more.focus();
      more.click();
      await sleep(450);
      const sheet = document.querySelector<HTMLDialogElement>("#action-sheet")!;
      const title = sheet.querySelector(".sheet__title")?.textContent;
      const rows = [...sheet.querySelectorAll(".action-sheet__item")].map((b) => b.textContent?.trim());
      const ruled = !!sheet.querySelector(".action-sheet__sep");
      sheet.querySelector<HTMLElement>(".action-sheet__item--danger")!.click();
      await sleep(600);
      const ask = document.querySelector<HTMLDialogElement>("dialog[data-confirm-dialog]")!;
      const asked = ask.open && !sheet.open;
      const ok = ask.querySelector("[data-confirm-ok-text]")?.textContent;
      ask.querySelector<HTMLElement>("[data-modal-close]")!.click();
      await sleep(600);
      return { items, title, rows, ruled, asked, ok, back: document.activeElement === more };
    });
    check(phone.items === "none", "action-strip: the icons hide below 768px");
    check(
      phone.title === "Actions for spring-sale" && phone.rows.join("|") === "Open|Copy link|Edit|Delete link" &&
        phone.ruled,
      `action-strip: the sheet is named for the strip and lists its items, danger after a rule (${
        JSON.stringify(phone)
      })`,
    );
    check(
      phone.asked && phone.ok === "Delete link",
      `action-strip: a pick runs the item: its confirmation asks, OK says the action (${JSON.stringify(phone)})`,
    );
    check(phone.back, "action-strip: focus returns to the kebab after the confirmation closes");
    await p.close();

    // Tooltip: the data-tip bubble, the warm window, adopted titles, InfoTip.
    p = await open("tooltip");
    const boxes = await p.$$eval("#cat-tip-row [data-tip]", (els) =>
      els.map((el) => {
        el.scrollIntoView({ block: "center", behavior: "instant" });
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      }));
    await p.mouse.move(boxes[0].x, boxes[0].y);
    await pause(400);
    const first = await p.$eval(
      "#ui-tip",
      (t) => ({ text: t.textContent, instant: t.classList.contains("is-instant") }),
    );
    await p.mouse.move(boxes[1].x, boxes[1].y, { steps: 4 });
    await pause(30);
    const second = await p.$eval("#ui-tip", (t) => ({
      text: t.textContent,
      open: t.classList.contains("is-open"),
      instant: t.classList.contains("is-instant"),
    }));
    check(
      first.text === "Edit" && !first.instant,
      `tooltip: data-tip shows the shared bubble after the delay (${JSON.stringify(first)})`,
    );
    check(
      second.text === "Copy" && second.open && second.instant,
      `tooltip: the next tip within the warm window shows at once, no fade (${JSON.stringify(second)})`,
    );
    await p.mouse.move(5, 5);
    await pause(700);
    await p.mouse.move(boxes[2].x, boxes[2].y);
    await pause(30);
    const cold = await p.$eval("#ui-tip", (t) => t.classList.contains("is-open") && t.textContent === "Download");
    check(!cold, "tooltip: once the warm window has passed, the delay applies again");
    const adopted = await p.$eval("#cat-tip-adopt", (el) => ({
      titles: el.querySelectorAll("[title], title").length,
      badge: el.querySelector(".badge")?.getAttribute("aria-description"),
      rect: el.querySelector("rect")?.getAttribute("role") + ":" + el.querySelector("rect")?.getAttribute("aria-label"),
    }));
    check(
      adopted.titles === 0 && adopted.badge === "Paused since 2 Dec" && adopted.rect === "img:Mon · 12",
      `tooltip: data-tip-adopt moves titles into tips and keeps their words for assistive technology (${
        JSON.stringify(adopted)
      })`,
    );
    // A key press makes the next focus a keyboard one (:focus-visible).
    await p.keyboard.press("Shift");
    const info = await p.evaluate(async () => {
      const b = document.querySelector<HTMLButtonElement>(".info-tip__button")!;
      b.focus();
      await new Promise((done) => setTimeout(done, 100));
      return {
        type: b.type,
        named: b.getAttribute("aria-label"),
        described: document.getElementById(b.getAttribute("aria-describedby") ?? "")?.classList.contains("is-open"),
      };
    });
    check(
      info.type === "button" && info.named === "About unique clicks" && info.described,
      `tooltip: InfoTip is a named button that shows its bubble on focus (${JSON.stringify(info)})`,
    );
    await p.close();

    // Popover opened from triggers elsewhere: one panel, moved to the trigger that asked.
    p = await open("popover");
    const pop = await p.evaluate(async () => {
      const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));
      const panel = document.querySelector<HTMLElement>("#cat-pop-shared")!;
      const [a, b] = [...document.querySelectorAll<HTMLElement>('[data-popover-trigger="#cat-pop-shared"]')];
      a.scrollIntoView({ block: "center", behavior: "instant" });
      const centre = (el: Element) => {
        const r = el.getBoundingClientRect();
        return r.left + r.width / 2;
      };
      a.click();
      await sleep(400);
      const underA = Math.abs(centre(panel) - centre(a)) < 2;
      b.click();
      await sleep(400);
      const underB = !panel.hidden && Math.abs(centre(panel) - centre(b)) < 2;
      const expanded = [a.getAttribute("aria-expanded"), b.getAttribute("aria-expanded")].join();
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      await sleep(400);
      return { underA, underB, expanded, closed: panel.hidden, back: document.activeElement === b };
    });
    check(
      pop.underA && pop.underB && pop.expanded === "false,true" && pop.closed && pop.back,
      `popover: a detached panel opens under the trigger that asked and moves to the next (${JSON.stringify(pop)})`,
    );
    await p.close();
  }

  if (group === "feedback") {
    const p = await open("modal");
    const r = await p.evaluate(async () => {
      const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));
      const ask = document.querySelector<HTMLDialogElement>("dialog[data-confirm-dialog]")!;
      const ok = ask.querySelector<HTMLButtonElement>("[data-confirm-ok]")!;
      const cancel = async () => {
        ask.querySelector<HTMLElement>("[data-modal-close]")!.click();
        await sleep(500);
      };
      document.querySelector<HTMLElement>("#cat-confirm-type")!.click();
      await sleep(300);
      const input = ask.querySelector<HTMLInputElement>("[data-confirm-type-input]")!;
      const typed = {
        shown: !ask.querySelector<HTMLElement>("[data-confirm-type-field]")!.hidden,
        focused: document.activeElement === input,
        off: ok.disabled,
        label: ask.querySelector("[data-confirm-ok-text]")?.textContent,
      };
      input.value = "acm";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      const stillOff = ok.disabled;
      input.value = "acme";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      const on = !ok.disabled;
      await cancel();
      document.querySelector<HTMLElement>("#cat-confirm-hold")!.click();
      await sleep(300);
      const hold = { attr: ok.getAttribute("data-hold-confirm"), cls: ok.classList.contains("btn--hold") };
      await cancel();
      document.querySelector<HTMLElement>("#cat-confirm-bare")!.click();
      await sleep(300);
      const bare = {
        text: ask.querySelector<HTMLElement>("[data-confirm-text]")!.hidden,
        hold: ok.hasAttribute("data-hold-confirm"),
        typeHidden: ask.querySelector<HTMLElement>("[data-confirm-type-field]")!.hidden,
        label: ask.querySelector("[data-confirm-ok-text]")?.textContent,
      };
      await cancel();
      return { typed, stillOff, on, hold, bare };
    });
    check(
      r.typed.shown && r.typed.focused && r.typed.off && r.stillOff && r.on && r.typed.label === "Delete workspace",
      `modal: data-confirm-type keeps OK off until the word is typed, and OK says the trigger's words (${
        JSON.stringify(r)
      })`,
    );
    check(
      r.hold.attr === "1200" && r.hold.cls,
      `modal: data-confirm-hold makes OK a hold button (${JSON.stringify(r.hold)})`,
    );
    check(
      r.bare.text && !r.bare.hold && r.bare.typeHidden && r.bare.label === "Sign out everywhere",
      `modal: an empty question shows the heading alone and the last trigger's options do not linger (${
        JSON.stringify(r.bare)
      })`,
    );
    await p.close();
  }

  if (group === "data") {
    const p = await open("data-table");
    const r = await p.$eval("#cat-dt-card", (t) => {
      const cs = getComputedStyle(t);
      const td = t.querySelector("tbody td")!.getBoundingClientRect();
      const button = t.querySelector(".action-strip__item")!.getBoundingClientRect();
      return {
        border: cs.borderTopWidth,
        ground: cs.backgroundColor,
        bodyPadding: getComputedStyle(t.parentElement!).paddingTop,
        row: td.height,
        button: Math.round(button.height),
      };
    });
    check(
      r.border === "0px" && r.ground === "rgba(0, 0, 0, 0)" && r.bodyPadding === "0px",
      `data-table: in a flush card the table has no frame of its own (${JSON.stringify(r)})`,
    );
    check(
      // Subpixel layout can add half a pixel (28.5 at DPR 1).
      Math.abs(r.row - 28) <= 0.5 && r.button >= 24,
      `data-table: compact rows are 28px and their icon buttons keep a 24px target (${JSON.stringify(r)})`,
    );
    await p.close();
  }
}

/** UI review, actions group: buttons, like, action strip, FAB, tooltip, popover, swipe rows. */
export async function uiReviewActions(group: string): Promise<void> {
  if (group !== "actions") return;
  const open = async (name: string, width = 1280, opts: { touch?: boolean; dark?: boolean } = {}) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: opts.dark ? "dark" : "light" }]);
    await p.setViewport({ width, height: 800, hasTouch: !!opts.touch, isMobile: !!opts.touch });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (UI review actions): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };
  const block = async (what: string, run: () => Promise<void>) => {
    try {
      await run();
    } catch (e) {
      fail(`UI review actions — ${what}: threw ${e}`);
    }
  };
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const centre = (p: Page, sel: string) =>
    p.$eval(sel, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));

  await block("danger hover", async () => {
    for (const dark of [false, true]) {
      const p = await open("button", 1280, { dark });
      const sel = ".btn--danger:not(:disabled):not(.btn--loading)";
      await centre(p, sel);
      const strong = await p.evaluate(() => {
        const probe = document.createElement("span");
        probe.style.color = "var(--color-danger-strong)";
        document.body.append(probe);
        const c = getComputedStyle(probe).color;
        probe.remove();
        return c;
      });
      await p.hover(sel);
      await wait(300);
      const bg = await p.$eval(sel, (el) => getComputedStyle(el).backgroundColor);
      if (bg !== strong) {
        fail(`button: a danger button should hover to --color-danger-strong (${bg} vs ${strong}, dark ${dark})`);
      }
      await p.close();
    }
  });

  await block("disabled variants and loading", async () => {
    const p = await open("button");
    const r = await p.evaluate(() => {
      const cs = (id: string) => getComputedStyle(document.getElementById(id)!);
      const loading = document.getElementById("cat-btn-loading")!;
      return {
        ghost: cs("cat-btn-off-ghost").backgroundColor,
        subtle: cs("cat-btn-off-subtle").backgroundColor,
        outline: [cs("cat-btn-off-outline").borderColor, cs("cat-btn-off-primary").borderColor],
        loading: [loading.getAttribute("aria-disabled"), loading.getAttribute("aria-busy"), loading.textContent],
      };
    });
    if (r.ghost !== "rgba(0, 0, 0, 0)" || r.subtle !== "rgba(0, 0, 0, 0)") {
      fail(`button: disabled ghost and subtle should stay transparent (${r.ghost}, ${r.subtle})`);
    }
    if (r.outline[0] === r.outline[1]) {
      fail(`button: a disabled outline button should keep its own frame (${r.outline[0]})`);
    }
    if (r.loading[0] !== "true" || r.loading[1] !== "true" || !/Loading…/.test(r.loading[2] ?? "")) {
      fail(
        `button: a loading button should be aria-disabled + aria-busy and read "Loading…" (${r.loading.join(" | ")})`,
      );
    }
    await p.evaluate(() => {
      const b = document.getElementById("cat-btn-loading")!;
      (window as unknown as { loadingClicks: number }).loadingClicks = 0;
      b.addEventListener("click", () => (window as unknown as { loadingClicks: number }).loadingClicks++);
      b.focus();
    });
    await p.keyboard.press("Enter");
    await p.keyboard.press("Space");
    await p.click("#cat-btn-loading");
    const clicks = await p.evaluate(() => (window as unknown as { loadingClicks: number }).loadingClicks);
    if (clicks !== 0) fail(`button: a loading button should ignore clicks and keys (${clicks} reached it)`);
    const name = (await p.accessibility.snapshot({ root: (await p.$("#cat-btn-icon-name"))! }))?.name;
    if (name !== "Delete invoice INV-2048") fail(`button: ariaLabel should name an icon-only button (${name})`);
    const hidden = await p.$eval("#cat-btn-icon-name .sr-only", (el) => el.getBoundingClientRect().width <= 1);
    if (!hidden) fail("button: an icon-only label should be visually hidden");
    const hold = (await p.accessibility.snapshot({ root: (await p.$("#cat-btn-hold"))! }))?.name;
    const desc = await p.$eval("#cat-btn-hold", (el) => {
      const ids = (el.getAttribute("aria-describedby") ?? "").split(/\s+/);
      return ids.map((id) => document.getElementById(id)?.textContent ?? "").join(" ");
    });
    if (hold !== "Delete project" || !/hold/i.test(desc)) {
      fail(`button: the hold hint belongs in the description, not the name (name "${hold}", description "${desc}")`);
    }
    const groups = await p.evaluate(() =>
      ["cat-btn-group", "cat-btn-group-sm", "cat-btn-group-lg", "cat-btn-group-v"].map((id) => {
        const g = document.getElementById(id)!;
        const kids = [...g.children].map((c) => c.getBoundingClientRect());
        return {
          id,
          role: g.getAttribute("role"),
          name: g.getAttribute("aria-label"),
          h: Math.round(kids[0].height),
          stacked: kids[1].top >= kids[0].bottom - 2,
        };
      })
    );
    for (const g of groups) {
      if (g.role !== "group" || !g.name) fail(`button: ${g.id} should be a named role="group"`);
    }
    const [plain, sm, lg, v] = groups;
    if (!(sm.h < plain.h && lg.h > plain.h)) {
      fail(`button: ButtonGroup size should size its buttons (${sm.h}/${plain.h}/${lg.h})`);
    }
    if (!v.stacked || plain.stacked) {
      fail("button: ButtonGroup vertical should stack its buttons, horizontal should not");
    }
    await p.close();
  });

  await block("action sheet disabled items", async () => {
    const p = await open("action-strip", 375);
    await p.click("#cat-as-off .action-strip__more");
    await wait(500);
    const items = await p.evaluate(() =>
      [...document.querySelectorAll<HTMLButtonElement>(".action-sheet__item")].map((b) => ({
        text: b.textContent?.trim(),
        disabled: b.disabled,
        cursor: getComputedStyle(b).cursor,
        focused: document.activeElement === b,
      }))
    );
    const off = items.filter((i) => i.disabled);
    if (off.length !== 2 || off.some((i) => i.cursor !== "not-allowed" || i.focused)) {
      fail(
        `action-strip: the sheet should copy disabled items dimmed and skip them for focus (${JSON.stringify(items)})`,
      );
    }
    await p.close();
  });

  await block("like button", async () => {
    const p = await open("like-button");
    const r = await p.evaluate(() => {
      const b = document.getElementById("cat-like-off") as HTMLButtonElement;
      b.click();
      const h = (s: string) => document.getElementById(`cat-like-size-${s}`)!.getBoundingClientRect().height;
      return { disabled: b.disabled, pressed: b.getAttribute("aria-pressed"), sizes: [h("sm"), h("md"), h("lg")] };
    });
    if (!r.disabled || r.pressed !== "false") {
      fail(`like-button: a disabled like should ignore presses (${JSON.stringify(r)})`);
    }
    if (!(r.sizes[0] < r.sizes[1] && r.sizes[1] < r.sizes[2])) fail(`like-button: sizes should grow (${r.sizes})`);
    await p.close();
  });

  await block("fab", async () => {
    const p = await open("fab");
    await centre(p, "#cat-fab-dial");
    await p.focus("#cat-fab-dial");
    await p.keyboard.press("Enter");
    await wait(300);
    const opened = await p.evaluate(() => ({
      expanded: document.getElementById("cat-fab-dial")!.getAttribute("aria-expanded"),
      focus: document.activeElement?.textContent?.trim(),
    }));
    await p.keyboard.press("ArrowUp");
    const next = await p.evaluate(() => document.activeElement?.textContent?.trim());
    await p.keyboard.press("Escape");
    await wait(400);
    const closed = await p.evaluate(() => ({
      hidden: document.getElementById("cat-fab-dial-menu")!.hidden,
      focus: document.activeElement?.id,
    }));
    if (opened.expanded !== "true" || opened.focus !== "New invoice" || next !== "Upload") {
      fail(
        `fab: the dial should open on Enter with focus on the first action, ↑ to the next (${
          JSON.stringify([opened, next])
        })`,
      );
    }
    if (!closed.hidden || closed.focus !== "cat-fab-dial") {
      fail(`fab: Escape should close the dial and return focus to its button (${JSON.stringify(closed)})`);
    }
    await p.evaluate(() => scrollTo(0, 0));
    await wait(100);
    await p.evaluate(() => scrollTo(0, 600));
    await wait(200);
    await p.evaluate(() => scrollTo(0, 1200));
    await wait(400);
    const hid = await p.$eval("#cat-fab-fixed", (el) => el.classList.contains("fab--hidden"));
    await p.focus("#cat-fab-fixed");
    await wait(400);
    const shown = await p.$eval("#cat-fab-fixed", (el) => Number(getComputedStyle(el).opacity));
    if (hid && shown < 0.9) fail(`fab: a FAB hidden on scroll must show again when it takes focus (opacity ${shown})`);
    const geo = await p.evaluate(() => {
      const el = document.createElement("button");
      el.className = "fab fab--center";
      document.body.append(el);
      document.documentElement.dir = "rtl";
      const r = el.getBoundingClientRect();
      document.documentElement.dir = "ltr";
      document.documentElement.style.setProperty("--layout-tabbar-height", "60px");
      const lifted = innerHeight - el.getBoundingClientRect().bottom;
      document.documentElement.style.removeProperty("--layout-tabbar-height");
      const rest = innerHeight - el.getBoundingClientRect().bottom;
      el.remove();
      return { mid: r.left + r.width / 2, half: innerWidth / 2, lift: lifted - rest };
    });
    if (Math.abs(geo.mid - geo.half) > 2) {
      fail(`fab: a centred FAB should be centred in RTL (${geo.mid} vs ${geo.half})`);
    }
    if (Math.abs(geo.lift - 60) > 1) {
      fail(`fab: the FAB should sit above --layout-tabbar-height (lifted ${geo.lift}px)`);
    }
    await p.close();
  });

  await block("tooltip hoverable and Escape", async () => {
    const p = await open("tooltip");
    await centre(p, "#cat-tip-big");
    await p.hover("#cat-tip-big");
    await wait(400);
    const bub = await p.$eval("#ui-tip", (el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
    await p.mouse.move(bub.x, bub.y, { steps: 8 });
    await wait(400);
    const still = await p.$eval("#ui-tip", (el) => el.classList.contains("is-open"));
    if (!still) fail("tooltip: the bubble should stay open while the pointer is on it (WCAG 1.4.13)");
    await p.keyboard.press("Escape");
    await wait(400);
    const after = await p.$eval("#ui-tip", (el) => el.classList.contains("is-open"));
    if (after) fail("tooltip: Escape should hide the bubble (WCAG 1.4.13)");
    await p.mouse.move(1270, 790);
    await centre(p, '[aria-describedby="cat-tip"]');
    await p.hover('[aria-describedby="cat-tip"]');
    await wait(300);
    const ib = await p.$eval("#cat-tip", (el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
    await p.mouse.move(ib.x, ib.y, { steps: 8 });
    await wait(400);
    if (!(await p.$eval("#cat-tip", (el) => el.classList.contains("is-open")))) {
      fail("tooltip: an InfoTip bubble should stay open while the pointer is on it");
    }
    await p.close();
  });

  await block("popover edge", async () => {
    const p = await open("popover", 390);
    const edges = await p.evaluate(async () => {
      const out: [string, number, number][] = [];
      for (const t of document.querySelectorAll<HTMLElement>("[data-popover-trigger]")) {
        t.scrollIntoView({ block: "center", behavior: "instant" });
        t.click();
        await new Promise((r) => setTimeout(r, 400));
        const panel = document.getElementById(t.getAttribute("aria-controls")!)!;
        const b = panel.getBoundingClientRect();
        if (b.width) out.push([panel.id, Math.round(b.left), Math.round(innerWidth - b.right)]);
        document.body.click();
        await new Promise((r) => setTimeout(r, 300));
      }
      return out;
    });
    for (const [id, l, r] of edges) {
      if (l < 15 || r < 15) {
        fail(`popover: #${id} at 390 should keep 16px off the viewport edge (left ${l}, right ${r})`);
      }
    }
    await p.close();
  });

  await block("swipe row on touch", async () => {
    const p = await open("effects", 375, { touch: true });
    const r = await p.evaluate(() => {
      const size = (el: Element | null) => el ? el.getBoundingClientRect().width : 0;
      return {
        toggle: size(document.querySelector("[data-swipe-toggle]")),
        close: size(document.querySelector(".swipe-row__close")),
      };
    });
    if (r.toggle < 24 || r.close < 24) {
      fail(`effects: a swipe row needs visible non-swipe controls on touch (⋮ ${r.toggle}px, × ${r.close}px)`);
    }
    const t = await p.$("[data-swipe-toggle]");
    if (t) {
      await t.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      await t.tap();
      await wait(600);
      const state = await t.evaluate((el) => [
        el.getAttribute("aria-expanded"),
        el.closest("[data-swipe-actions]")?.getAttribute("data-swipe-opened"),
      ]);
      if (state[0] !== "true" || !state[1]) fail(`effects: the swipe row's ⋮ should open its actions (${state})`);
      await t.tap();
      await wait(600);
      const shut = await t.evaluate((el) => el.getAttribute("aria-expanded"));
      if (shut !== "false") fail("effects: a second tap on the ⋮ should close the actions");
    }
    await p.close();
  });
}
