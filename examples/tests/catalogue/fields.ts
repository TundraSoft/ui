/// <reference lib="dom" />
/**
 * Fields: inputs, their contract with `FormField`, one-time codes, sliders and progress.
 */
import { ensureDir, writeFile, writeTextFile } from "@tundralibs/compat/file";
import type { Page } from "puppeteer-core";
import { applyRowOp, rowOpFrom, rowsFrom } from "../../../shared/compose.ts";
import { isNetworkNoise } from "../browser.ts";
import { browser, check, fail, fileOf, outDir, pause, r3At, record, root } from "./harness.ts";

/**
 * The range Slider and the Progress family (2026-12-02). Slider `range`:
 * two native inputs on one track — both values and the span painted
 * between them, thumbs that meet and never cross (not even for a listener
 * of the page), thumbs stacked mid-track and at either end, the keyboard,
 * a press on the track, a unit, a scale, RTL, disabled, a form reset,
 * 375px, and a page without the script. Progress: the fill each tone
 * paints (read off the screen: the engines' pseudo-elements have no
 * computed style to ask), sizes, label and value, indeterminate with and
 * without reduced motion, stripes, RTL, forced colours; ProgressRing's
 * arc; Meter's three readings.
 */
export async function rangeAndProgress(group: string): Promise<void> {
  const open = async (name: string, width = 1280, js = true) => {
    const p = await browser.newPage();
    await p.setJavaScriptEnabled(js);
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width, height: 900 });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (range and progress): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };

  if (group === "forms") {
    const p = await open("slider");
    const state = (id: string, on: Page = p) =>
      on.$eval(`#${id}`, (from) => {
        const root = from.closest<HTMLElement>("[data-slider]")!;
        const to = root.querySelector<HTMLInputElement>("[data-slider-to]")!;
        return {
          from: Number((from as HTMLInputElement).value),
          to: Number(to.value),
          span: `${root.style.getPropertyValue("--slider-from")} ${root.style.getPropertyValue("--slider-to")}`,
          out: root.querySelector("[data-slider-output]")?.textContent ?? "",
          pinned: root.getAttribute("data-slider-pinned") ?? "",
          spoken: [from, to].map((input) => input.getAttribute("aria-valuetext") ?? ""),
        };
      });
    /** The viewport point of a value on a slider's track. */
    const pointAt = (id: string, value: number, on: Page = p) =>
      on.$eval(`#${id}`, async (from, value) => {
        const input = from as HTMLInputElement;
        const track = input.parentElement!;
        // Measure once the page has stopped moving. A focus() earlier in the
        // block starts a smooth scroll (the reset's html:focus-within), and an
        // instant scrollIntoView does not stop it: the press then landed where
        // the thumb had been (Chrome 159 on Linux, every run). Timers, not
        // frames: a page behind another tab gets no frames.
        for (let i = 0, last = NaN; i < 60; i++) {
          track.scrollIntoView({ block: "center", behavior: "instant" });
          await new Promise((done) => setTimeout(done, 32));
          if (scrollY === last) break;
          last = scrollY;
        }
        const box = track.getBoundingClientRect();
        let part = (value - Number(input.min)) / (Number(input.max) - Number(input.min));
        if (getComputedStyle(input).direction === "rtl") part = 1 - part;
        return { x: box.left + part * box.width, y: box.top + box.height / 2 };
      }, value);
    const under = (id: string, value: number, on: Page = p) =>
      pointAt(id, value, on).then(({ x, y }) => on.evaluate((x, y) => document.elementFromPoint(x, y)?.id ?? "", x, y));
    /** A real drag: press at one value, move in steps, let go at another. */
    const drag = async (id: string, start: number, end: number, on: Page = p) => {
      const a = await pointAt(id, start, on);
      const b = await pointAt(id, end, on);
      await on.mouse.move(a.x, a.y);
      await on.mouse.down();
      for (let i = 1; i <= 10; i++) await on.mouse.move(a.x + ((b.x - a.x) * i) / 10, a.y);
      await on.mouse.up();
    };

    // On load: both values, the span painted between them, two named fields.
    const load = await state("cat-sl-range");
    const painted = await p.$eval("#cat-sl-range", (from) => {
      const root = from.closest<HTMLElement>("[data-slider]")!;
      const track = from.parentElement!.getBoundingClientRect();
      const centre = (selector: string) => {
        const box = root.querySelector(selector)!.getBoundingClientRect();
        return ((box.left + box.width / 2 - track.left) / track.width) * 100;
      };
      const fill = root.querySelector(".slider__fill")!.getBoundingClientRect();
      const to = root.querySelector<HTMLInputElement>("[data-slider-to]")!;
      return {
        thumbs: [centre(".slider__thumb--from"), centre(".slider__thumb--to")].map(Math.round),
        fill: [fill.left - track.left, fill.right - track.left].map((x) => Math.round((x / track.width) * 100)),
        names: [(from as HTMLInputElement).name, to.name].join(),
        ids: [from.id, to.id].join(),
        types: [(from as HTMLInputElement).type, to.type].join(),
        opacity: [from, to].map((input) => getComputedStyle(input).opacity).join(),
        single: root.style.getPropertyValue("--slider-pct"),
        group: `${from.parentElement!.getAttribute("role")}:${from.parentElement!.getAttribute("aria-labelledby")}`,
        labelled: [from, to].map((input) =>
          (input.getAttribute("aria-labelledby") ?? "").split(" ").map((id) => document.getElementById(id)?.textContent)
            .join(" ")
        ).join("|"),
      };
    });
    check(
      load.from === 20 && load.to === 80 && load.span === "20.00% 80.00%" && load.out === "20 – 80" &&
        painted.thumbs.join() === "20,80" && painted.fill.join() === "20,80" && painted.names === "price,price_end" &&
        painted.ids === "cat-sl-range,cat-sl-range-end" && painted.types === "range,range" &&
        painted.opacity === "0,0" && painted.single === "" && painted.group === "group:cat-sl-range-label" &&
        painted.labelled === "Price From|Price To",
      `forms: range Slider on load (${JSON.stringify({ load, painted })})`,
    );
    // Each painted thumb has its own native thumb under it, and nothing but the thumbs takes a press.
    const hit = [await under("cat-sl-range", 20), await under("cat-sl-range", 80), await under("cat-sl-range", 50)];
    check(
      hit.join() === "cat-sl-range,cat-sl-range-end,",
      `forms: range Slider thumbs do not take the pointer where they are painted (${hit})`,
    );

    // What a listener of the page sees: never crossed values, and slider:change with both.
    await p.evaluate(() => {
      const seen = { crossed: 0, detail: "" };
      Object.assign(window, { rangeSeen: seen });
      document.querySelectorAll("[data-slider-range]").forEach((root) => {
        root.addEventListener("input", () => {
          const [a, b] = ["[data-slider-from]", "[data-slider-to]"].map((s) =>
            Number(root.querySelector<HTMLInputElement>(s)!.value)
          );
          if (a > b) seen.crossed++;
        });
      });
      document.addEventListener("slider:change", (event) => {
        seen.detail = JSON.stringify((event as CustomEvent).detail);
      });
    });
    const seen = () =>
      p.evaluate(() => (window as unknown as { rangeSeen: { crossed: number; detail: string } }).rangeSeen);

    // A drag moves one thumb and the span with it.
    await drag("cat-sl-range", 20, 50);
    const moved = await state("cat-sl-range");
    check(
      moved.from === 50 && moved.to === 80 && moved.span === "50.00% 80.00%" && moved.out === "50 – 80" &&
        (await seen()).detail === '{"value":50,"valueEnd":80}',
      `forms: range Slider drag (${JSON.stringify({ moved, seen: await seen() })})`,
    );
    // Dragged past the other thumb it stops on it; letting go over the track beyond moves nothing else.
    await drag("cat-sl-range", 50, 95);
    const met = await state("cat-sl-range");
    check(
      met.from === 80 && met.to === 80 && met.span === "80.00% 80.00%" && (await seen()).crossed === 0,
      `forms: range Slider thumbs cross, or one jumps (${JSON.stringify({ met, seen: await seen() })})`,
    );
    // Stacked mid-track, the press cannot choose a thumb: the direction does.
    await drag("cat-sl-range", 80, 40);
    const pulledDown = await state("cat-sl-range");
    await drag("cat-sl-range", 80, 20); // the upper thumb, down onto the lower one
    const metAgain = await state("cat-sl-range");
    await drag("cat-sl-range", 40, 70);
    const pulledUp = await state("cat-sl-range");
    check(
      pulledDown.from === 40 && pulledDown.to === 80 && metAgain.from === 40 && metAgain.to === 40 &&
        pulledUp.from === 40 && pulledUp.to === 70 && (await seen()).crossed === 0,
      `forms: range Slider stacked thumbs (${JSON.stringify({ pulledDown, metAgain, pulledUp, seen: await seen() })})`,
    );

    // Met at an end of the track: the thumb that can still move is the one under the pointer.
    const top = { state: await state("cat-sl-top"), under: await under("cat-sl-top", 100) };
    await drag("cat-sl-top", 100, 60);
    const topAfter = await state("cat-sl-top");
    const bottom = { state: await state("cat-sl-bottom"), under: await under("cat-sl-bottom", 0) };
    await drag("cat-sl-bottom", 0, 35);
    const bottomAfter = await state("cat-sl-bottom");
    check(
      top.state.pinned === "to" && top.under === "cat-sl-top" && topAfter.from === 60 && topAfter.to === 100 &&
        topAfter.pinned === "" && bottom.state.pinned === "from" && bottom.under === "cat-sl-bottom-end" &&
        bottomAfter.from === 0 && bottomAfter.to === 35,
      `forms: range Slider thumbs met at an end (${JSON.stringify({ top, topAfter, bottom, bottomAfter })})`,
    );

    // The keyboard is the browser's; the stop is ours. The ring is on the focused thumb only.
    await p.focus("#cat-sl-range");
    await p.keyboard.press("ArrowRight");
    await p.keyboard.press("ArrowRight");
    const stepped = await state("cat-sl-range");
    await p.keyboard.press("End");
    const ended = await state("cat-sl-range");
    const rings = await p.$eval("#cat-sl-range", (from) => {
      const root = from.closest("[data-slider]")!;
      return [".slider__thumb--from", ".slider__thumb--to"].map((s) =>
        getComputedStyle(root.querySelector(s)!).outlineStyle
      ).join();
    });
    await p.keyboard.press("Tab");
    const tabbed = await p.evaluate(() => document.activeElement?.id);
    await p.keyboard.press("Home");
    const homed = await state("cat-sl-range");
    await p.keyboard.press("ArrowRight");
    const nudged = await state("cat-sl-range");
    check(
      stepped.from === 42 && stepped.to === 70 && ended.from === 70 && ended.to === 70 && rings === "solid,none" &&
        tabbed === "cat-sl-range-end" && homed.from === 70 && homed.to === 70 && nudged.to === 71 &&
        nudged.span === "70.00% 71.00%",
      `forms: range Slider keyboard (${JSON.stringify({ stepped, ended, rings, tabbed, homed, nudged })})`,
    );

    // minGap, a unit, and the thumbs' own names.
    const gapLoad = await state("cat-sl-gap");
    await drag("cat-sl-gap", 6, 40);
    const gapHeld = await state("cat-sl-gap");
    await p.focus("#cat-sl-gap-end");
    await p.keyboard.press("Home");
    const gapKey = await state("cat-sl-gap");
    check(
      gapLoad.out === "6 people to 21 people" && gapLoad.spoken.join() === "6 people,21 people" &&
        gapHeld.from === 16 &&
        gapHeld.to === 21 && gapHeld.out === "16 people to 21 people" && gapHeld.spoken[0] === "16 people" &&
        gapKey.from === 16 && gapKey.to === 21,
      `forms: range Slider minGap and unit (${JSON.stringify({ gapLoad, gapHeld, gapKey })})`,
    );

    // format() ran on the server: its words are there until a thumb moves, then the number is.
    const formatted = await state("cat-sl-format");
    const far = await pointAt("cat-sl-format", 900);
    await p.mouse.click(far.x, far.y);
    const clickedHigh = await state("cat-sl-format");
    const near = await pointAt("cat-sl-format", 50);
    await p.mouse.click(near.x, near.y);
    const clickedLow = await state("cat-sl-format");
    const focused = await p.evaluate(() => document.activeElement?.id);
    check(
      formatted.out === "$200 – $650" && formatted.spoken.join() === "$200,$650" && clickedHigh.from === 200 &&
        clickedHigh.to === 900 && clickedHigh.out === "200 – 900" && clickedHigh.spoken.join() === "," &&
        clickedLow.from === 50 && clickedLow.to === 900 && focused === "cat-sl-format",
      `forms: range Slider format and a press on the track (${
        JSON.stringify({ formatted, clickedHigh, clickedLow, focused })
      })`,
    );

    // A scale: a notch on every step (the track's ends stand for the first and the last), both labels in the
    // output, both marked under the track.
    const scale = () =>
      p.$eval("#cat-sl-steps", (from) => {
        const root = from.closest("[data-slider]")!;
        const track = from.parentElement!.getBoundingClientRect();
        const ticks = [...root.querySelectorAll(".slider__tick")];
        return {
          ticks: ticks.map((tick) => {
            const box = tick.getBoundingClientRect();
            return Math.round(((box.left + box.width / 2 - track.left) / track.width) * 100);
          }).join(),
          drawn: ticks.filter((tick) => {
            const box = tick.getBoundingClientRect();
            return box.width > 0 && box.height > 0 && getComputedStyle(tick).visibility === "visible";
          }).length,
          active: [...root.querySelectorAll(".slider__scale-item--active")].map((item) => item.textContent).join(),
        };
      });
    const scaleLoad = { ...(await state("cat-sl-steps")), ...(await scale()) };
    await drag("cat-sl-steps", 3, 4);
    const scaleMoved = { ...(await state("cat-sl-steps")), ...(await scale()) };
    check(
      scaleLoad.ticks === "0,25,50,75,100" && scaleLoad.drawn === 3 && scaleLoad.out === "S – L" &&
        scaleLoad.active === "S,L" &&
        scaleLoad.spoken.join() === "S,L" && scaleMoved.to === 4 && scaleMoved.out === "S – XL" &&
        scaleMoved.active === "S,XL" && scaleMoved.spoken.join() === "S,XL" && scaleMoved.span === "25.00% 100.00%",
      `forms: range Slider with a scale (${JSON.stringify({ scaleLoad, scaleMoved })})`,
    );

    // RTL: the lower thumb is on the right, a drag to the left raises it, the span stays between the two.
    const rtlBox = await p.$eval("#cat-sl-rtl", (from) => {
      const root = from.closest("[data-slider]")!;
      const left = (s: string) => Math.round(root.querySelector(s)!.getBoundingClientRect().left);
      const fill = root.querySelector(".slider__fill")!.getBoundingClientRect();
      const mid = (s: string) => {
        const box = root.querySelector(s)!.getBoundingClientRect();
        return box.left + box.width / 2;
      };
      return {
        fromRight: left(".slider__thumb--from") > left(".slider__thumb--to"),
        between: Math.abs(fill.left - mid(".slider__thumb--to")) < 1 &&
          Math.abs(fill.right - mid(".slider__thumb--from")) < 1,
      };
    });
    const rtlUnder = await under("cat-sl-rtl", 20);
    const before = await pointAt("cat-sl-rtl", 20);
    const after = await pointAt("cat-sl-rtl", 40);
    await drag("cat-sl-rtl", 20, 40);
    const rtlDragged = await state("cat-sl-rtl");
    const high = await pointAt("cat-sl-rtl", 90);
    await p.mouse.click(high.x, high.y);
    const rtlClicked = await state("cat-sl-rtl");
    check(
      rtlBox.fromRight && rtlBox.between && rtlUnder === "cat-sl-rtl" && after.x < before.x && rtlDragged.from === 40 &&
        rtlDragged.to === 60 && rtlClicked.to === 90 && rtlClicked.span === "40.00% 90.00%",
      `forms: range Slider in RTL (${JSON.stringify({ rtlBox, rtlUnder, rtlDragged, rtlClicked })})`,
    );

    // Disabled: nothing moves it, and it does not look live.
    await drag("cat-sl-off", 30, 50);
    const off = await pointAt("cat-sl-off", 90);
    await p.mouse.click(off.x, off.y);
    const locked = {
      ...(await state("cat-sl-off")),
      fill: await p.$eval(
        "#cat-sl-off",
        (from) => getComputedStyle(from.closest("[data-slider]")!.querySelector(".slider__fill")!).backgroundColor,
      ),
      live: await p.$eval(
        "#cat-sl-range",
        (from) => getComputedStyle(from.closest("[data-slider]")!.querySelector(".slider__fill")!).backgroundColor,
      ),
    };
    check(
      locked.from === 30 && locked.to === 70 && locked.fill !== locked.live,
      `forms: a disabled range Slider (${JSON.stringify(locked)})`,
    );

    // In a FormField: the pair is named, the value sits on the label's line, and a reset puts everything back.
    const field = await p.$eval("#cat-sl-window", (from) => {
      const root = from.closest("[data-slider]")!;
      const label = root.parentElement!.querySelector(".form-field__label")!.getBoundingClientRect();
      const out = root.querySelector("[data-slider-output]")!.getBoundingClientRect();
      return {
        group: `${from.parentElement!.getAttribute("role")}:${from.parentElement!.getAttribute("aria-label")}`,
        sameLine: Math.abs((out.top + out.bottom) / 2 - (label.top + label.bottom) / 2) < 4,
        posted: [...new FormData(from.closest("form")!).entries()].map((pair) => pair.join("=")).join("&"),
      };
    });
    await drag("cat-sl-window", 10, 12);
    const changedField = await state("cat-sl-window");
    await p.click("#cat-sl-form button[type=reset]");
    await pause(100);
    const resetField = await state("cat-sl-window");
    check(
      field.group === "group:Delivery window" && field.sameLine && field.posted === "window=10&window_end=14" &&
        changedField.from === 12 && changedField.out === "12 h – 14 h" && resetField.from === 10 &&
        resetField.to === 14 && resetField.span === "16.67% 50.00%" && resetField.out === "10 h – 14 h",
      `forms: range Slider in a form (${JSON.stringify({ field, changedField, resetField })})`,
    );
    await p.close();

    // 375px: nothing overflows, and a thumb still drags.
    const phone = await open("slider", 375);
    const phoneOverflow = await phone.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    await drag("cat-sl-range", 20, 50, phone);
    const phoneMoved = await state("cat-sl-range", phone);
    check(
      phoneOverflow <= 0 && phoneMoved.from === 50 && phoneMoved.to === 80,
      `forms: range Slider at 375px (${JSON.stringify({ phoneOverflow, phoneMoved })})`,
    );
    await phone.close();

    // No script: two plain native ranges, stacked and labelled; nothing painted claims a value.
    const plain = await open("slider", 1280, false);
    const bare = await plain.$eval("#cat-sl-gap", (from) => {
      const root = from.closest("[data-slider]")!;
      const to = root.querySelector<HTMLInputElement>("[data-slider-to]")!;
      const labels = [...root.querySelectorAll<HTMLLabelElement>(".slider__thumb-label")];
      const shown = (el: Element) => {
        const box = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        return box.width > 0 && box.height > 0 && style.visibility === "visible" && style.opacity === "1";
      };
      const row = (a: Element, b: Element) => {
        const [x, y] = [a.getBoundingClientRect(), b.getBoundingClientRect()];
        return x.right <= y.left && x.top < y.bottom && y.top < x.bottom;
      };
      return {
        inputs: [from, to].map(shown).join(),
        position: getComputedStyle(from).position,
        appearance: getComputedStyle(from).appearance,
        stacked: to.getBoundingClientRect().top >= from.getBoundingClientRect().bottom - 1,
        labels: labels.map((label) => (shown(label) ? `${label.textContent}>${label.htmlFor}` : "hidden")).join(),
        beside: row(labels[0], from) && row(labels[1], to),
        painted: [".slider__track", ".slider__fill", ".slider__thumb--from", ".slider__thumb--to"].map((s) =>
          getComputedStyle(root.querySelector(s)!).display
        ).join(),
        output: getComputedStyle(root.querySelector("[data-slider-output]")!).display,
        overflow: document.documentElement.scrollWidth - innerWidth,
      };
    });
    // Still a control: the browser's own keys move it.
    await plain.focus("#cat-sl-gap");
    await plain.keyboard.press("ArrowRight");
    const bareValue = await plain.$eval("#cat-sl-gap", (from) => (from as HTMLInputElement).value);
    const bareField = await plain.$eval("#cat-sl-window", (from) => {
      const root = from.closest("[data-slider]")!;
      const label = root.parentElement!.querySelector(".form-field__label")!.getBoundingClientRect();
      return from.parentElement!.getBoundingClientRect().top >= label.bottom - 1;
    });
    check(
      bare.inputs === "true,true" && bare.position === "static" && bare.appearance === "auto" && bare.stacked &&
        bare.labels === "Smallest team>cat-sl-gap,Largest team>cat-sl-gap-end" && bare.beside &&
        bare.painted === "none,none,none,none" && bare.output === "none" && bare.overflow <= 0 && bareValue === "7" &&
        bareField,
      `forms: range Slider without the script (${JSON.stringify({ bare, bareValue, bareField })})`,
    );
    await plain.close();
  }

  if (group === "data") {
    const p = await open("progress");
    /** Colours painted inside an element, at fractions of its box, read from a screenshot of it. */
    const paintedAt = async (selector: string, points: [number, number][], on: Page = p): Promise<number[][]> => {
      const el = (await on.$(selector))!;
      await el.evaluate((node) => node.scrollIntoView({ block: "center", behavior: "instant" }));
      const png = await el.screenshot({ encoding: "base64" });
      return on.evaluate(
        async (png, points) => {
          const img = new Image();
          img.src = `data:image/png;base64,${png}`;
          await img.decode();
          const canvas = document.createElement("canvas");
          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;
          const ctx = canvas.getContext("2d")!;
          ctx.drawImage(img, 0, 0);
          return points.map(([x, y]) =>
            [
              ...ctx.getImageData(
                Math.min(canvas.width - 1, Math.floor(canvas.width * x)),
                Math.min(canvas.height - 1, Math.floor(canvas.height * y)),
                1,
                1,
              ).data,
            ].slice(0, 3)
          );
        },
        png,
        points,
      );
    };
    /** A colour (a token, or a system colour) as the browser resolves it. */
    const colour = (value: string, on: Page = p) =>
      on.evaluate((value) => {
        const probe = document.createElement("span");
        probe.style.setProperty("color", value);
        document.body.append(probe);
        const rgb = (getComputedStyle(probe).color.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
        probe.remove();
        return rgb;
      }, value);
    const same = (a: number[], b: number[]) => a.length === 3 && a.every((v, i) => Math.abs(v - b[i]) <= 6);
    const track = await colour("var(--color-border)");

    // Tones: the fill is the tone's colour, the rest of the track is not.
    const tones: Record<string, string> = {
      neutral: "--color-secondary",
      success: "--color-success",
      warning: "--color-warning",
      danger: "--color-danger",
      info: "--color-info",
      accent: "--color-accent",
    };
    for (const [tone, token] of Object.entries(tones)) {
      const want = await colour(`var(${token})`);
      const [fill, rest] = await paintedAt(`#cat-pg-${tone}`, [[0.3, 0.5], [0.8, 0.5]]);
      check(
        same(fill, want) && same(rest, track) && !same(fill, track),
        `data: Progress tone ${tone} paints ${fill} on ${rest}, expected ${want} on ${track}`,
      );
    }
    const [plainFill] = await paintedAt("#cat-pg-label", [[0.1, 0.5]]);
    check(
      same(plainFill, await colour("var(--color-primary)")),
      `data: Progress without a tone paints ${plainFill}, expected the primary colour`,
    );

    // Sizes, label and value, the bare element.
    const bars = await p.evaluate(() => {
      const bar = (id: string) => document.getElementById(id) as HTMLProgressElement;
      const box = (el: Element) => el.getBoundingClientRect();
      const wrap = (id: string) => bar(id).closest(".progress-field")!;
      const value = (id: string) => wrap(id).querySelector(".progress-field__value")!;
      const label = (id: string) => wrap(id).querySelector(".progress-field__label")!;
      const oneLine = (...els: Element[]) =>
        els.every((el, i) =>
          i === 0 || (box(els[i - 1]).right <= box(el).left + 1 && box(el).top < box(els[0]).bottom)
        );
      return {
        heights: ["sm", "md", "lg"].map((size) => box(bar(`cat-pg-${size}`)).height).join(),
        named: [bar("cat-pg-label").labels.length, wrap("cat-pg-label").tagName, label("cat-pg-label").textContent]
          .join(),
        above: box(label("cat-pg-label")).bottom <= box(bar("cat-pg-label")).top,
        value: `${value("cat-pg-label").textContent}|${value("cat-pg-label").getAttribute("aria-hidden")}`,
        format: `${value("cat-pg-format").textContent}|${bar("cat-pg-format").getAttribute("aria-valuetext")}`,
        inline: oneLine(label("cat-pg-inline"), bar("cat-pg-inline"), value("cat-pg-inline")),
        valueOnly: `${wrap("cat-pg-value").tagName}|${oneLine(bar("cat-pg-value"), value("cat-pg-value"))}|${
          bar("cat-pg-value").getAttribute("aria-label")
        }`,
        bare: `${bar("cat-pg-bare").parentElement!.classList.contains("progress-field")}|${
          bar("cat-pg-bare").getAttribute("aria-label")
        }|${bar("cat-pg-bare").value}/${bar("cat-pg-bare").max}`,
        overflow: document.documentElement.scrollWidth - innerWidth,
      };
    });
    check(
      bars.heights === "4,8,12" && bars.named === "1,LABEL,Uploading" && bars.above && bars.value === "32%|true" &&
        bars.format === "7.2 of 10 GB|7.2 of 10 GB" && bars.inline && bars.valueOnly === "SPAN|true|Battery" &&
        bars.bare === "false|Import progress|55/100" && bars.overflow <= 0,
      `data: Progress sizes, label and value (${JSON.stringify(bars)})`,
    );

    // Stripes: two colours along the fill. RTL: the fill grows from the right.
    const stripes = await paintedAt(
      "#cat-pg-striped",
      Array.from({ length: 24 }, (_, i): [number, number] => [0.05 + i * 0.025, 0.5]),
    );
    const bands = new Set(stripes.map((rgb) => rgb.map((v) => Math.round(v / 24)).join()));
    const [rtlStart, rtlEnd] = await paintedAt("#cat-pg-rtl", [[0.1, 0.5], [0.9, 0.5]]);
    const primary = await colour("var(--color-primary)");
    check(bands.size >= 2, `data: a striped Progress paints one colour (${[...bands]})`);
    check(
      same(rtlEnd, primary) && same(rtlStart, track),
      `data: Progress in RTL fills from the left (${rtlStart} … ${rtlEnd})`,
    );

    // Indeterminate: no value, and it is moving. Under reduced motion it still is, more slowly.
    const busy = () =>
      p.evaluate(async () => {
        const read = () =>
          ["cat-pg-busy", "cat-ring-busy"].map((id) => {
            const el = document.getElementById(id)!;
            const mover = el.matches("progress") ? el : el.querySelector(".progress-ring__svg")!;
            const animation = mover.getAnimations()[0] as CSSAnimation | undefined;
            const timing = animation?.effect?.getComputedTiming();
            return {
              name: animation?.animationName ?? "",
              running: animation?.playState === "running",
              ms: Number(timing?.duration ?? 0),
              endless: timing?.iterations === Infinity,
              at: getComputedStyle(mover).backgroundPositionX + getComputedStyle(mover).transform,
              valueless: !el.hasAttribute("value") && !el.hasAttribute("aria-valuenow"),
              indeterminate: el.matches("progress") ? el.matches(":indeterminate") : true,
            };
          });
        const first = read();
        await new Promise((done) => setTimeout(done, 250));
        return read().map((now, i) => ({ ...now, moved: now.at !== first[i].at, at: undefined }));
      });
    const moving = await busy();
    await p.emulateMediaFeatures([
      { name: "prefers-color-scheme", value: "light" },
      { name: "prefers-reduced-motion", value: "reduce" },
    ]);
    const reduced = await busy();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    check(
      moving.map((m) => m.name).join() === "progress-travel,progress-ring-turn" &&
        moving.every((m) => m.running && m.endless && m.moved && m.valueless && m.indeterminate && m.ms > 0) &&
        reduced.every((r, i) => r.running && r.endless && r.moved && r.ms > moving[i].ms),
      `data: indeterminate Progress and ProgressRing (${JSON.stringify({ moving, reduced })})`,
    );

    // ProgressRing: the arc is an attribute against pathLength, the ring says so in ARIA, and it is painted that long.
    const ring = await p.evaluate(() => {
      const el = (id: string) => document.getElementById(id)!;
      const arc = (id: string) => el(id).querySelector<SVGCircleElement>(".progress-ring__arc");
      const md = el("cat-ring-md");
      return {
        aria: ["role", "aria-valuemin", "aria-valuemax", "aria-valuenow", "aria-label"].map((name) =>
          md.getAttribute(name)
        ).join(),
        arc: ["pathLength", "stroke-dasharray", "r", "stroke-width"].map((name) =>
          arc("cat-ring-md")!.getAttribute(name)
        )
          .join("|"),
        drawn: getComputedStyle(arc("cat-ring-md")!).strokeDasharray,
        centre: md.querySelector(".progress-ring__value")!.textContent,
        sizes: ["sm", "md", "lg"].map((size) =>
          el(`cat-ring-${size}`).querySelector(".progress-ring__dial")!.getBoundingClientRect().width
        ).join(),
        empty: arc("cat-ring-empty") === null,
        full: arc("cat-ring-full")!.getAttribute("stroke-dasharray"),
        words: `${el("cat-ring-format").getAttribute("aria-valuetext")}|${
          el("cat-ring-format").querySelector(".progress-ring__value")!.textContent
        }|${el("cat-ring-format").getAttribute("aria-label")}`,
        thin: arc("cat-ring-thin")!.getAttribute("stroke-width"),
        inlineStyle: document.querySelectorAll(".progress-ring [style], .progress-ring[style]").length,
      };
    });
    // 62% from twelve o'clock, clockwise: three and six o'clock are on the arc, nine is bare track.
    const [three, six, nine] = await paintedAt("#cat-ring-lg .progress-ring__dial", [[0.96, 0.5], [0.5, 0.96], [
      0.04,
      0.5,
    ]]);
    const success = await colour("var(--color-success)");
    const [toneArc] = await paintedAt("#cat-ring-success .progress-ring__dial", [[0.96, 0.5]]);
    check(
      ring.aria === "progressbar,0,100,62,Storage, md" && ring.arc === "100|62 100|46|8" &&
        ring.drawn.replace(/px/g, "") === "62, 100" && ring.centre === "62%" && ring.sizes === "40,64,96" &&
        ring.empty && ring.full === "100 100" && ring.words === "3/5|3/5|Steps done" && ring.thin === "4" &&
        ring.inlineStyle === 0 && same(three, primary) && same(six, primary) && same(nine, track) &&
        same(toneArc, success),
      `data: ProgressRing (${JSON.stringify({ ring, three, six, nine, toneArc })})`,
    );

    // Meter: a native meter, and the fill is the colour of the part of the range the value is in.
    const meters = await p.evaluate(() => {
      const meter = document.getElementById("cat-meter-good") as HTMLMeterElement;
      return {
        tag: meter.tagName,
        range: [meter.min, meter.low, meter.high, meter.optimum, meter.max, meter.value].join(),
        named: `${meter.labels.length}|${
          meter.closest(".progress-field")!.querySelector(".progress-field__value")!.textContent
        }`,
        heights: ["sm", "md", "lg"].map((size) =>
          document.getElementById(`cat-meter-${size}`)!.getBoundingClientRect().height
        ).join(),
        words: document.getElementById("cat-meter-disk")!.getAttribute("aria-valuetext"),
      };
    });
    check(
      meters.tag === "METER" && meters.range === "0,30,70,90,100,85" && meters.named === "1|85" &&
        meters.heights === "4,8,12" && meters.words === "91 of 100 GB, nearly full",
      `data: Meter (${JSON.stringify(meters)})`,
    );
    for (
      const [id, token] of [
        ["cat-meter-good", "--color-success"],
        ["cat-meter-mid", "--color-warning"],
        ["cat-meter-poor", "--color-danger"],
        ["cat-meter-disk", "--color-danger"],
      ]
    ) {
      const want = await colour(`var(${token})`);
      // The second point is a pixel under the top edge: Chromium draws the fill in the middle half
      // of the box unless its inner grid is given one row.
      const [fill, edge, rest] = await paintedAt(`#${id}`, [[0.05, 0.5], [0.05, 0.2], [0.97, 0.5]]);
      check(
        same(fill, want) && same(edge, want) && same(rest, track),
        `data: Meter #${id} paints ${fill} (${edge} at its top edge) on ${rest}, expected ${want} on ${track}`,
      );
    }

    // Forced colours: an edge round the track, and one system colour for every fill (a tone is not a
    // system colour), still told apart from the track it runs on.
    await p.emulateMediaFeatures([
      { name: "prefers-color-scheme", value: "light" },
      { name: "forced-colors", value: "active" },
    ]);
    const forced = {
      edge: await p.$eval("#cat-pg-success", (el) => getComputedStyle(el).borderTopWidth),
      success: await paintedAt("#cat-pg-success", [[0.3, 0.5], [0.8, 0.5]]),
      danger: await paintedAt("#cat-pg-danger", [[0.3, 0.5]]),
      meter: await paintedAt("#cat-meter-poor", [[0.05, 0.5], [0.9, 0.5]]),
      good: await paintedAt("#cat-meter-good", [[0.05, 0.5]]),
      ring: await paintedAt("#cat-ring-lg .progress-ring__dial", [[0.96, 0.5], [0.04, 0.5]]),
    };
    check(
      forced.edge === "1px" && same(forced.success[0], forced.danger[0]) &&
        !same(forced.success[0], forced.success[1]) && same(forced.meter[0], forced.success[0]) &&
        same(forced.good[0], forced.meter[0]) && !same(forced.meter[0], forced.meter[1]) &&
        !same(forced.ring[0], forced.ring[1]),
      `data: Progress under forced colours (${JSON.stringify(forced)})`,
    );
    await p.close();

    const phone = await open("progress", 375);
    const phoneOverflow = await phone.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check(phoneOverflow <= 0, `data: the progress page overflows by ${phoneOverflow}px at 375px`);
    await phone.close();
  }
}

/**
 * The forms batch: Repeater, FileInput, ChoiceCard and Choice's hint /
 * error / indeterminate / select-all. Each on its own page, with script
 * and without, at 1280 and 375, and inside `Form({ validate })`.
 */
export async function formsBatch(group: string): Promise<void> {
  if (group !== "forms") return;
  const open = async (name: string, width = 1280, js = true) => {
    const p = await browser.newPage();
    await p.setJavaScriptEnabled(js);
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width, height: 900 });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (forms batch): pageerror: ${e}`));
    p.on("console", (m) => {
      if (m.type() === "error" && !isNetworkNoise(m)) fail(`${fileOf(name)} (forms batch): console: ${m.text()}`);
    });
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };
  const show = (p: Page, selector: string) =>
    p.$eval(selector, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  const overflow = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  const json = JSON.stringify;
  // A step that cannot run (a row that never appeared, a button that never
  // showed) is reported like any failed check, and the other sections go on.
  const section = async (name: string, run: () => Promise<void>) => {
    try {
      await run();
    } catch (error) {
      fail(`${name}: the forms batch could not finish: ${error instanceof Error ? error.message : error}`);
    }
  };

  /* ---------------------------------------------- the handler's helpers */
  {
    // What a no-script post looks like to a handler, and what it renders next.
    const body = {
      "lines-count": "3",
      "lines-0-desc": "Design",
      "lines-0-qty": "2",
      "lines-2-desc": "Print",
      "lines-op": "remove:1",
      "lines-9-desc": "past the count",
      "lines-x-desc": "not a row",
      lines: ["a", "b"],
      "phones-0": "111",
      "phones-4": "222",
    };
    const rows = rowsFrom(body, "lines");
    check(
      json(rows) === json([{ desc: "Design", qty: "2" }, {}, { desc: "Print" }]),
      `repeater: rowsFrom does not read flat indexed names (${json(rows)})`,
    );
    check(
      json(rowsFrom(body, "phones")) === json([{ value: "111" }, { value: "222" }]),
      `repeater: rowsFrom without a count does not close the rows up (${json(rowsFrom(body, "phones"))})`,
    );
    check(
      rowsFrom({ "lines-count": "999999999" }, "lines", { max: 5 }).length === 5,
      "repeater: rowsFrom trusts a posted count past its max",
    );
    const op = rowOpFrom(body, "lines");
    check(json(op) === json({ type: "remove", index: 1 }), `repeater: rowOpFrom (${json(op)})`);
    check(rowOpFrom({ "lines-op": "drop:1" }, "lines") === undefined, "repeater: rowOpFrom accepts an unknown op");
    const blank = {};
    check(
      json(applyRowOp(rows, op, { blank })) === json([{ desc: "Design", qty: "2" }, { desc: "Print" }]),
      "repeater: applyRowOp remove",
    );
    check(applyRowOp(rows, { type: "add" }, { blank, max: 3 }).length === 3, "repeater: applyRowOp add ignores max");
    check(
      applyRowOp([blank], { type: "remove", index: 0 }, { blank, min: 1 }).length === 1,
      "repeater: applyRowOp remove ignores min",
    );
    check(
      json(applyRowOp(["a", "b", "c"], { type: "up", index: 2 }, { blank: "" })) === json(["a", "c", "b"]) &&
        json(applyRowOp(["a", "b", "c"], { type: "down", index: 0 }, { blank: "" })) === json(["b", "a", "c"]) &&
        json(applyRowOp(["a", "b"], { type: "up", index: 0 }, { blank: "" })) === json(["a", "b"]),
      "repeater: applyRowOp up / down",
    );
  }

  /* ------------------------------------------------------------ Repeater */
  await section("repeater", async () => {
    const p = await open("repeater");
    await p.evaluate(() => {
      // deno-lint-ignore no-explicit-any
      const w = globalThis as any;
      w.__rp = [];
      document.addEventListener("repeater:change", (e) => {
        const d = (e as CustomEvent).detail;
        w.__rp.push(`${d.type}:${d.index}:${d.count}`);
      });
    });
    const state = (id: string) =>
      p.$eval(`#${id}`, (root) => {
        const rows = [...root.querySelectorAll<HTMLElement>(":scope > [data-repeater-rows] > [data-repeater-row]")];
        const add = root.querySelector<HTMLElement>("[data-repeater-add]")!;
        const note = root.querySelector<HTMLElement>('[data-repeater-note="max"]');
        const active = document.activeElement as HTMLElement | null;
        return {
          count: (root.querySelector("[data-repeater-count]") as HTMLInputElement).value,
          indices: rows.map((r) => r.getAttribute("data-repeater-index")).join(","),
          labels: rows.map((r) => r.getAttribute("aria-label")).join("|"),
          names: rows.map((r) =>
            [...r.querySelectorAll<HTMLInputElement>("input[name], select[name]")].map((f) => f.name).join("+")
          ).join("|"),
          values: rows.map((r) => r.querySelector<HTMLInputElement>("input:not([type=hidden])")?.value ?? "").join("|"),
          // Every label still points at a field of its own row.
          wired: rows.every((r) =>
            [...r.querySelectorAll("label[for]")].every((l) =>
              r.querySelector(`#${CSS.escape(l.getAttribute("for")!)}`)
            )
          ),
          removeValues: rows.map((r) => r.querySelector<HTMLButtonElement>("[data-repeater-remove]")!.value).join(","),
          removeLabels: rows.map((r) => r.querySelector("[data-repeater-remove]")!.getAttribute("aria-label")).join(
            "|",
          ),
          removeOff: rows.map((r) => r.querySelector("[data-repeater-remove]")!.getAttribute("aria-disabled") ?? "")
            .join(","),
          numbers: rows.map((r) => r.querySelector("[data-repeater-number]")?.textContent ?? "").join(","),
          addOff: add.getAttribute("aria-disabled"),
          addWhy: add.getAttribute("aria-describedby"),
          noteShown: note ? !note.hidden && note.getBoundingClientRect().height > 0 : false,
          focus: active?.id || active?.getAttribute("aria-label") || active?.textContent?.trim() || "",
          status: document.querySelector('[data-ui-announcer="polite"]')?.textContent ?? "",
          // deno-lint-ignore no-explicit-any
          events: ((globalThis as any).__rp as string[]).join(" "),
        };
      });
    const url = p.url();

    // Add: a clone of the template row, numbered, focused; nothing is posted.
    await show(p, "#cat-rp-lines");
    await p.click("#cat-rp-lines [data-repeater-add]");
    await pause();
    let s = await state("cat-rp-lines");
    check(
      s.count === "3" && s.indices === "0,1,2" && s.labels === "Line 1|Line 2|Line 3" &&
        s.names.endsWith("lines-2-desc+lines-2-qty+lines-2-price") && s.wired &&
        s.removeValues === "remove:0,remove:1,remove:2" &&
        s.focus === "lines-2-desc" && s.events === "add:2:3" && p.url() === url,
      `repeater: Add does not clone, number and focus a row (${json(s)})`,
    );
    // max: the button stays focusable, says it is unavailable and why.
    await p.click("#cat-rp-lines [data-repeater-add]");
    await pause();
    await p.click("#cat-rp-lines [data-repeater-add]");
    await pause();
    s = await state("cat-rp-lines");
    const maxNote = await p.$eval("#cat-rp-lines-max", (el) => el.textContent!.trim());
    check(
      s.count === "4" && s.addOff === "true" && s.addWhy === "cat-rp-lines-max" && s.noteShown &&
        maxNote === "An invoice holds 4 lines at most." &&
        (await p.$eval(
          "#cat-rp-lines [data-repeater-add]",
          (el) => !(el as HTMLButtonElement).disabled && (el as HTMLButtonElement).tabIndex === 0,
        )),
      `repeater: Add at max is not aria-disabled with its reason (${json(s)}, ${maxNote})`,
    );

    // Remove: the row leaves, the rest close up, focus lands in the next row.
    await p.type("#lines-2-desc", "Third");
    await p.type("#lines-3-desc", "Fourth");
    await p.click('#cat-rp-lines [data-repeater-row][data-repeater-index="1"] [data-repeater-remove]');
    await pause(400);
    s = await state("cat-rp-lines");
    check(
      s.count === "3" && s.indices === "0,1,2" && s.values === "Design sprint|Third|Fourth" &&
        s.names ===
          "lines-0-desc+lines-0-qty+lines-0-price|lines-1-desc+lines-1-qty+lines-1-price|lines-2-desc+lines-2-qty+lines-2-price" &&
        s.wired && s.removeLabels === "Remove line 1|Remove line 2|Remove line 3" && s.focus === "lines-1-desc" &&
        s.status === "Line 2 removed." && s.addOff === null && !s.noteShown && s.events.endsWith("remove:1:3"),
      `repeater: Remove does not renumber, refocus and announce (${json(s)})`,
    );
    // The last row's Remove sends focus to Add.
    await p.click('#cat-rp-lines [data-repeater-row][data-repeater-index="2"] [data-repeater-remove]');
    await pause(400);
    s = await state("cat-rp-lines");
    check(s.count === "2" && s.focus === "Add line", `repeater: removing the last row does not focus Add (${json(s)})`);
    // min: Remove turns unavailable, with the reason, and does nothing.
    await p.click('#cat-rp-lines [data-repeater-row][data-repeater-index="1"] [data-repeater-remove]');
    await pause(400);
    const lastRemove = '#cat-rp-lines [data-repeater-row][data-repeater-index="0"] [data-repeater-remove]';
    const minWhy = await p.$eval(lastRemove, (el) => {
      const why = document.getElementById(el.getAttribute("aria-describedby") ?? "");
      return `${el.getAttribute("aria-disabled")}|${why?.textContent?.trim()}`;
    });
    await p.click(lastRemove);
    await pause(400);
    s = await state("cat-rp-lines");
    check(
      s.count === "1" && s.removeOff === "true" && minWhy === "true|An invoice needs at least 1 line.",
      `repeater: Remove at min is not held with its reason (${json(s)}, ${minWhy})`,
    );

    // Reorder: the rows swap, the indices follow the new order, the pressed button keeps focus.
    await show(p, "#cat-rp-steps");
    await p.focus('#cat-rp-steps [data-repeater-row][data-repeater-index="1"] [data-repeater-up]');
    await p.keyboard.press("Enter");
    await pause();
    s = await state("cat-rp-steps");
    const upOff = await p.$eval(
      "#cat-rp-steps",
      (root) =>
        [...root.querySelectorAll("[data-repeater-up], [data-repeater-down]")].map((b) =>
          b.getAttribute("aria-disabled") ?? "-"
        ).join(","),
    );
    check(
      s.values === "Review|Draft|Publish" && s.names === "steps-0|steps-1|steps-2" && s.numbers === "1,2,3" &&
        s.wired &&
        s.focus === "Move step 1 up" && upOff === "true,-,-,-,-,true" &&
        s.status === "Step 2 moved to position 1." && s.events.endsWith("move:0:3"),
      `repeater: move up does not swap, renumber and keep focus (${json(s)}, ${upOff})`,
    );
    await p.click('#cat-rp-steps [data-repeater-row][data-repeater-index="0"] [data-repeater-down]');
    await pause();
    s = await state("cat-rp-steps");
    check(s.values === "Draft|Review|Publish", `repeater: move down does not swap back (${json(s)})`);

    // A delegated component in a cloned row works: the Select's ids were rewritten with the row's.
    await show(p, "#cat-rp-invites");
    await p.click("#cat-rp-invites [data-repeater-add]");
    await pause();
    await p.click("#invites-0-role");
    await pause();
    await p.click('#invites-0-role-list [role="option"][data-value="admin"]');
    await pause();
    const picked = await p.evaluate(() => ({
      native: (document.getElementById("invites-0-role-native") as HTMLSelectElement | null)?.value,
      name: (document.getElementById("invites-0-role-native") as HTMLSelectElement | null)?.name,
      shown: document.querySelector("#invites-0-role [data-select-text]")?.textContent?.trim(),
      leftover: document.querySelector("#cat-rp-invites [data-repeater-rows]")!.innerHTML.includes("__i__"),
    }));
    check(
      picked.native === "admin" && picked.name === "invites-0-role" && picked.shown === "Admin" && !picked.leftover,
      `repeater: a Select in a cloned row does not work (${json(picked)})`,
    );

    // In a validated form: Add posts nothing and validates nothing; a row's fields are checked on submit.
    await show(p, "#cat-rp-form");
    await p.click("#cat-rp-items [data-repeater-add]");
    await pause();
    const quiet = await p.$$eval("#cat-rp-form .form-field__error", (els) => els.length);
    // From the keyboard: the new row's field has focus, and its blur message
    // would move the button between a pointer's press and release.
    await p.focus('#cat-rp-form button[type="submit"]:not([name]):not([tabindex])');
    await p.keyboard.press("Enter");
    await pause();
    const invalid = await p.evaluate(() => {
      const field = (id: string) => {
        const el = document.getElementById(id) as HTMLInputElement;
        const error = document.getElementById(`${id}-error`);
        return `${el.getAttribute("aria-invalid")}:${error?.textContent}:${el.getAttribute("aria-describedby")}`;
      };
      return { first: field("items-0-name"), second: field("items-1-name"), focus: document.activeElement?.id };
    });
    check(
      quiet === 0 && p.url() === url && invalid.focus === "items-0-name" &&
        invalid.first === "true:Name the item.:items-0-name-error" &&
        invalid.second === "true:Name the item.:items-1-name-error",
      `repeater: rows in a validated form are not checked like fields (${json({ quiet, ...invalid })})`,
    );
    // Removing a row carries the next row's state with it: value, error slot and wiring renumbered together.
    await p.type("#items-1-name", "Tent");
    await p.click('#cat-rp-items [data-repeater-row][data-repeater-index="0"] [data-repeater-remove]');
    await pause(400);
    const carried = await p.evaluate(() => {
      const el = document.getElementById("items-0-name") as HTMLInputElement;
      return {
        value: el.value,
        invalid: el.getAttribute("aria-invalid"),
        rows: document.querySelectorAll("#cat-rp-items [data-repeater-rows] > [data-repeater-row]").length,
        strays: document.querySelectorAll('#cat-rp-items [id^="items-1-"]').length,
      };
    });
    check(
      carried.value === "Tent" && carried.invalid === null && carried.rows === 1 && carried.strays === 0,
      `repeater: a removal in a validated form leaves stale ids or state (${json(carried)})`,
    );
    // Enter in a row's field submits the form itself: not Add, not a row's Remove.
    await p.focus("#items-0-name");
    await Promise.all([p.waitForNavigation({ waitUntil: "load" }), p.keyboard.press("Enter")]);
    const sent = new URL(p.url()).searchParams;
    check(
      sent.get("items-count") === "1" && sent.get("items-0-name") === "Tent" && !sent.has("items-op"),
      `repeater: Enter in a row does not submit the form as a whole (${p.url()})`,
    );
    await p.close();

    // Without script: the buttons are real submits that carry the op, past the browser's own validation.
    const n = await open("repeater", 1280, false);
    await show(n, "#cat-rp-form");
    await Promise.all([n.waitForNavigation({ waitUntil: "load" }), n.click("#cat-rp-items [data-repeater-add]")]);
    const posted = Object.fromEntries(new URL(n.url()).searchParams);
    const next = applyRowOp(rowsFrom(posted, "items"), rowOpFrom(posted, "items"), { blank: {}, max: 5 });
    check(
      posted["items-op"] === "add" && posted["items-count"] === "1" && posted["items-0-qty"] === "1" &&
        json(next) === json([{ name: "", qty: "1" }, {}]),
      `repeater: without script Add does not post the rows and the op (${n.url()})`,
    );
    await show(n, "#cat-rp-steps");
    const plain = await n.$eval("#cat-rp-steps", (root) => {
      const buttons = [...root.querySelectorAll<HTMLButtonElement>("[data-repeater-rows] button")];
      return {
        submits: buttons.every((b) => b.type === "submit" && b.name === "steps-op" && b.formNoValidate),
        values: buttons.slice(0, 3).map((b) => b.value).join(","),
        rows: root.querySelectorAll("[data-repeater-rows] > [data-repeater-row]").length,
        // The template row is inert: none of its fields are in the document.
        templated: document.querySelectorAll('[name*="__i__"]').length,
      };
    });
    check(
      plain.submits && plain.values === "up:0,down:0,remove:0" && plain.rows === 3 && plain.templated === 0,
      `repeater: the no-script markup is not plain submit buttons (${json(plain)})`,
    );
    // Enter without script: the hidden default button submits the form, no op.
    await show(n, "#cat-rp-form");
    await n.type("#items-0-name", "Stove");
    await Promise.all([n.waitForNavigation({ waitUntil: "load" }), n.keyboard.press("Enter")]);
    const entered = new URL(n.url()).searchParams;
    check(
      entered.get("items-0-name") === "Stove" && !entered.has("items-op"),
      `repeater: without script Enter presses a row button (${n.url()})`,
    );
    await n.close();

    // A phone: a row is a card with its buttons under the fields; nothing runs off the side.
    const m = await open("repeater", 375);
    await show(m, "#cat-rp-steps");
    const card = await m.$eval("#cat-rp-steps [data-repeater-row]", (row) => {
      const fields = row.querySelector("[data-repeater-fields]")!.getBoundingClientRect();
      const actions = row.querySelector("[data-repeater-actions]")!.getBoundingClientRect();
      const button = row.querySelector("[data-repeater-remove]")!.getBoundingClientRect();
      return {
        stacked: actions.top >= fields.bottom - 1,
        framed: getComputedStyle(row).borderTopWidth !== "0px",
        target: Math.min(button.width, button.height),
      };
    });
    check(
      card.stacked && card.framed && card.target >= 24 && (await overflow(m)) <= 0,
      `repeater: the phone layout (${json(card)}, overflow ${await overflow(m)})`,
    );
    await m.close();

    // uiInit: a row cloned in the browser sets up its date picker, time
    // picker and slider like the rendered row (they used to stay inert).
    const sp = await open("repeater");
    const shifts = () =>
      sp.evaluate(() =>
        [...document.querySelectorAll("#cat-rp-shifts [data-repeater-row]")].map((row) => ({
          day: (row.querySelector("input.datepicker__native") as HTMLInputElement | null)?.type ?? "missing",
          dayInitial: row.querySelector("[data-datepicker-start]")?.hasAttribute("data-initial") ?? false,
          time: (row.querySelector("[data-timepicker] input[name]") as HTMLInputElement | null)?.type ?? "missing",
          slider: (row.querySelector("[data-slider]") as HTMLElement | null)?.style.getPropertyValue("--slider-pct") ??
            "missing",
        }))
      );
    const before = await shifts();
    await sp.evaluate(() => (document.querySelector("#cat-rp-shifts [data-repeater-add]") as HTMLElement).click());
    const after = await shifts();
    const focus = await sp.evaluate(() => {
      const a = document.activeElement as HTMLElement | null;
      return a && a !== document.body && a.closest("#cat-rp-shifts [data-repeater-row]:last-of-type")
        ? getComputedStyle(a).display !== "none" && (a as HTMLInputElement).type !== "hidden"
        : false;
    });
    check(
      after.length === 2 && after.every((r) => r.day === "hidden" && r.dayInitial && r.time === "hidden" && r.slider),
      `repeater: a new row's pickers and slider set themselves up (before ${json(before)}, after ${json(after)})`,
    );
    check(focus, "repeater: focus lands on a visible field of the new row");
    // A FormField label names, and focuses, the date picker's first part (it
    // points at the picker's root, which a label cannot reach by itself).
    const labelled = await sp.evaluate(() =>
      ["shifts-0-day", "shifts-1-day"].map((id) => {
        const label = document.querySelector<HTMLLabelElement>(`label[for="${id}"]`)!;
        const first = document.getElementById(`${id}-day`)!;
        label.click();
        return {
          by: first.getAttribute("aria-labelledby"),
          labelId: label.id,
          focused: document.activeElement === first,
        };
      })
    );
    check(
      labelled.every((l) => l.labelId && l.by === `${l.labelId} ${l.labelId.replace(/-label$/, "")}-day` && l.focused),
      `label-control: a FormField label names and focuses a date picker's first part (${json(labelled)})`,
    );
    // Markup any script inserts is set up too, not only a Repeater's rows.
    const inserted = await sp.evaluate(async () => {
      const box = document.createElement("div");
      box.innerHTML = '<input type="checkbox" data-indeterminate id="uiinit-probe">';
      document.body.append(box);
      await new Promise((r) => setTimeout(r, 0));
      const ok = (document.getElementById("uiinit-probe") as HTMLInputElement).indeterminate;
      box.remove();
      return ok;
    });
    check(inserted, "uiInit: a checkbox a script inserts gets its indeterminate state");
    await sp.close();
  });

  /* ----------------------------------------------------------- FileInput */
  await section("file-input", async () => {
    const dir = `${outDir}/files`;
    await ensureDir(dir);
    const png = Uint8Array.from(
      atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="),
      (c) => c.charCodeAt(0),
    );
    await writeFile(`${dir}/photo.png`, png);
    await writeTextFile(`${dir}/note.txt`, "a note\n");
    await writeTextFile(`${dir}/second.txt`, "another\n");
    await writeTextFile(`${dir}/form.pdf`, "%PDF-1.4 small\n");
    await writeTextFile(`${dir}/big.pdf`, "%PDF-1.4\n" + "x".repeat(20 * 1024));
    const pick = async (p: Page, id: string, ...names: string[]) => {
      const input = await p.$(`#${id}`);
      // deno-lint-ignore no-explicit-any
      await (input as any).uploadFile(...names.map((name) => `${dir}/${name}`));
      await pause(120);
    };

    const p = await open("file-input");
    await p.evaluate(() => {
      // deno-lint-ignore no-explicit-any
      const w = globalThis as any;
      w.__fi = [];
      w.__revoked = [];
      const revoke = URL.revokeObjectURL.bind(URL);
      URL.revokeObjectURL = (url: string) => {
        w.__revoked.push(url);
        revoke(url);
      };
      document.addEventListener("file-input:change", (e) => {
        const d = (e as CustomEvent).detail;
        w.__fi.push(`${d.files.map((f: { name: string }) => f.name).join("+")}:${d.removed}`);
      });
    });
    const face = (id: string) =>
      p.$eval(`#${id}`, (el) => {
        const input = el as HTMLInputElement;
        const root = input.closest<HTMLElement>("[data-file-input]")!;
        const shown = (sel: string) => {
          const node = root.querySelector<HTMLElement>(sel);
          return !!node && getComputedStyle(node).display !== "none" && node.getBoundingClientRect().width > 0;
        };
        const faceBox = root.querySelector(".file-input__face")!.getBoundingClientRect();
        const box = input.getBoundingClientRect();
        const img = root.querySelector<HTMLImageElement>("[data-file-preview] img");
        return {
          name: root.querySelector("[data-file-name]")?.textContent ?? "",
          filled: root.hasAttribute("data-filled"),
          choose: shown(".file-input__choose"),
          change: shown(".file-input__change"),
          clear: shown("[data-file-clear]"),
          files: input.files!.length,
          // The real control lies over the face, invisible, and is what a click hits.
          over: Math.abs(box.left - faceBox.left) < 2 && Math.abs(box.width - faceBox.width) < 2 &&
            Math.abs(box.height - faceBox.height) < 2 && getComputedStyle(input).opacity === "0",
          hit: document.elementFromPoint(faceBox.left + faceBox.width / 2, faceBox.top + faceBox.height / 2) === input,
          message: input.validationMessage,
          invalid: input.getAttribute("aria-invalid"),
          required: input.required,
          flag: root.querySelector<HTMLInputElement>("[data-file-remove]")?.checked ?? null,
          img: img && !img.hidden ? img.getAttribute("src")!.slice(0, 5) : "",
          placeholder: shown(".file-input__placeholder"),
          focus: document.activeElement === input,
          // deno-lint-ignore no-explicit-any
          events: ((globalThis as any).__fi as string[]).join(" "),
        };
      });

    await show(p, "#cat-fi-md");
    let f = await face("cat-fi-md");
    check(
      f.name === "No file chosen" && !f.filled && f.choose && !f.change && !f.clear && f.over && f.hit,
      `file-input: the face is not a cover over the native input (${json(f)})`,
    );
    await pick(p, "cat-fi-md", "note.txt");
    f = await face("cat-fi-md");
    check(
      f.name === "note.txt" && f.filled && !f.choose && f.change && f.clear && f.files === 1 &&
        f.events === "note.txt:false",
      `file-input: a pick does not reach the face (${json(f)})`,
    );
    await p.click("#cat-fi-md-field [data-file-clear]");
    await pause(120);
    f = await face("cat-fi-md");
    check(
      f.name === "No file chosen" && !f.filled && !f.clear && f.files === 0 && f.focus && f.events.endsWith(":false") &&
        f.events.split(" ").length === 2,
      `file-input: clear does not empty the input and keep focus (${json(f)})`,
    );

    // Several files read as a count; a wrong type and an over-size file become custom validities.
    await show(p, "#cat-fi-docs");
    await pick(p, "cat-fi-docs", "note.txt", "second.txt");
    f = await face("cat-fi-docs");
    check(f.name === "2 files" && f.files === 2 && f.message === "", `file-input: several files (${json(f)})`);
    await pick(p, "cat-fi-docs", "note.txt", "photo.png");
    f = await face("cat-fi-docs");
    check(
      f.message === "photo.png is not an accepted file type.",
      `file-input: a file outside accept is not refused (${json(f)})`,
    );

    // preview: the picked picture from an object URL, revoked when it goes.
    for (const kind of ["image", "avatar"]) {
      const id = `cat-fi-${kind}`;
      await show(p, `#${id}`);
      await pick(p, id, "photo.png");
      f = await face(id);
      const drawn = await p.$eval(`#${id}-field [data-file-preview] img`, async (el) => {
        const img = el as HTMLImageElement;
        if (!img.complete) await new Promise((done) => img.addEventListener("load", done, { once: true }));
        const frame = img.parentElement!;
        return {
          src: img.src,
          loaded: img.naturalWidth > 0,
          round: parseFloat(getComputedStyle(frame).borderTopLeftRadius) >= frame.getBoundingClientRect().width / 2,
        };
      });
      check(
        f.img === "blob:" && !f.placeholder && drawn.loaded && drawn.round === (kind === "avatar"),
        `file-input: preview ${kind} does not show the picked image (${json({ ...f, ...drawn })})`,
      );
      await p.click(`#${id}-field [data-file-clear]`);
      await pause(120);
      f = await face(id);
      // deno-lint-ignore no-explicit-any
      const revoked = await p.evaluate((src) => ((globalThis as any).__revoked as string[]).includes(src), drawn.src);
      check(
        f.img === "" && f.placeholder && revoked,
        `file-input: preview ${kind} keeps the picture or its object URL after a clear (${json({ ...f, revoked })})`,
      );
    }

    // A stored file: shown, not required again, removable through the <name>-remove flag.
    await show(p, "#cat-fi-stored");
    f = await face("cat-fi-stored");
    check(
      f.name === "contract-2026.pdf" && f.filled && f.clear && f.change && !f.required && f.flag === false,
      `file-input: a stored file is not shown as the field's value (${json(f)})`,
    );
    await p.click("#cat-fi-stored-field [data-file-clear]");
    await pause(120);
    f = await face("cat-fi-stored");
    check(
      f.name === "No file chosen" && !f.filled && f.flag === true && f.required && f.events.endsWith(":true"),
      `file-input: Remove does not flag the stored file (${json(f)})`,
    );
    await pick(p, "cat-fi-stored", "form.pdf");
    f = await face("cat-fi-stored");
    check(f.name === "form.pdf" && f.flag === false, `file-input: a new pick keeps the remove flag (${json(f)})`);
    await show(p, "#cat-fi-stored-avatar");
    f = await face("cat-fi-stored-avatar");
    const before = f.img;
    await p.click("#cat-fi-stored-avatar-field [data-file-clear]");
    await pause(120);
    f = await face("cat-fi-stored-avatar");
    check(
      before === "data:" && f.img === "" && f.placeholder && f.flag === true && !f.clear,
      `file-input: an avatar's Remove does not drop the stored picture (${json({ before, ...f })})`,
    );

    // In a validated form: missing, wrong type, too large, then fine.
    await show(p, "#cat-fi-form");
    const url = p.url();
    await p.click('#cat-fi-form button[type="submit"]');
    await pause();
    const slot = () =>
      p.$eval("#cat-fi-form .form-field", (field) => {
        const input = field.querySelector<HTMLInputElement>("input[type=file]")!;
        const faceEl = field.querySelector<HTMLElement>(".file-input__face")!;
        const error = field.querySelector<HTMLElement>(":scope > .form-field__error");
        return {
          error: error?.textContent ?? "",
          invalid: input.getAttribute("aria-invalid"),
          described: input.getAttribute("aria-describedby"),
          framed: !!error && getComputedStyle(faceEl).borderTopColor === getComputedStyle(error).color,
          help: field.querySelector<HTMLElement>(".form-field__help")?.hidden,
        };
      });
    let v = await slot();
    check(
      p.url() === url && v.error.length > 0 && v.invalid === "true" && v.framed && v.help === true &&
        !!v.described?.includes("cat-fi-req-error"),
      `file-input: a missing required file is not reported in the field (${json(v)})`,
    );
    await pick(p, "cat-fi-req", "photo.png");
    v = await slot();
    check(
      v.error === "photo.png is not a PDF." && v.invalid === "true",
      `file-input: wrong type in a form (${json(v)})`,
    );
    await pick(p, "cat-fi-req", "big.pdf");
    v = await slot();
    check(
      v.error === "big.pdf is 20 KB; the limit is 10 KB." && v.invalid === "true",
      `file-input: too large in a form (${json(v)})`,
    );
    await p.click('#cat-fi-form button[type="submit"]');
    await pause();
    check(p.url() === url, "file-input: a form submits a file over maxSize");
    await pick(p, "cat-fi-req", "form.pdf");
    v = await slot();
    check(
      v.error === "" && v.invalid === null && !v.framed && v.help === false,
      `file-input: a good file does not clear the error (${json(v)})`,
    );
    await p.close();

    // Without script: the native control, plainly; a checkbox removes the stored file.
    const n = await open("file-input", 1280, false);
    const bare = await n.evaluate(() => {
      const input = document.getElementById("cat-fi-md") as HTMLInputElement;
      const root = input.closest("[data-file-input]")!;
      const flag = document.querySelector<HTMLInputElement>('#cat-fi-stored-field input[name="contract-remove"]')!;
      const box = input.getBoundingClientRect();
      return {
        native: getComputedStyle(input).opacity === "1" && box.width > 40 && box.height > 10,
        face: getComputedStyle(root.querySelector(".file-input__face")!).display,
        clear: getComputedStyle(document.querySelector("#cat-fi-stored-field [data-file-clear]")!).display,
        flag: flag.type === "checkbox" && flag.value === "1" && flag.getBoundingClientRect().width > 0,
        flagText: flag.closest("label")!.textContent!.trim(),
      };
    });
    await (await n.$("#cat-fi-md") as unknown as { uploadFile(path: string): Promise<void> }).uploadFile(
      `${dir}/note.txt`,
    );
    const kept = await n.$eval("#cat-fi-md", (el) => (el as HTMLInputElement).files!.length);
    check(
      bare.native && bare.face === "none" && bare.clear === "none" && bare.flag &&
        bare.flagText === "Remove contract-2026.pdf" && kept === 1,
      `file-input: without script it is not the plain native control (${json({ ...bare, kept })})`,
    );
    await n.close();

    const m = await open("file-input", 375);
    const fits = await m.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>("#cat-file-input [data-file-input]")].every((root) => {
        const box = root.getBoundingClientRect();
        return box.right <= innerWidth + 1 && box.left >= 0;
      })
    );
    check(fits && (await overflow(m)) <= 0, `file-input: runs off a 375px page (overflow ${await overflow(m)})`);
    await m.close();
  });

  /* ---------------------------------------------------------- ChoiceCard */
  await section("choice-card", async () => {
    const p = await open("choice-card");
    const card = (id: string) =>
      p.$eval(`#${id}`, (el) => {
        const input = el as HTMLInputElement;
        const box = input.nextElementSibling as HTMLElement;
        const mark = box.querySelector<HTMLElement>(".choice-card__mark > *")!;
        const style = getComputedStyle(box);
        const label = input.closest("label")!.getBoundingClientRect();
        const own = input.getBoundingClientRect();
        return {
          checked: input.checked,
          border: style.borderTopColor,
          outline: `${style.outlineStyle} ${style.outlineWidth}`,
          mark: getComputedStyle(mark).opacity,
          // The input covers its card: real, focusable, the thing a click lands on.
          covers: Math.abs(own.width - label.width) < 1 && Math.abs(own.height - label.height) < 1 &&
            getComputedStyle(input).opacity === "0" && input.tabIndex === 0,
          focused: document.activeElement === input,
          name: input.labels?.[0] === input.closest("label") &&
            document.getElementById(input.getAttribute("aria-labelledby") ?? "")?.textContent,
          described: (input.getAttribute("aria-describedby") ?? "").split(" ").map((id) =>
            document.getElementById(id)?.textContent ?? "?"
          ).join("|"),
        };
      });
    const danger = await p.$eval("#cat-cc-error-error", (el) => getComputedStyle(el).color);

    // One card: the whole card is the label; checked is drawn by shape as well as colour.
    await show(p, "#cat-cc-plan");
    let off = await card("cat-cc-plan-0");
    let on = await card("cat-cc-plan-1");
    check(
      off.covers && !off.checked && on.checked && off.border !== on.border && off.mark === "0" && on.mark === "1" &&
        on.name === "Team" && on.described === "Unlimited workspaces and roles.|$12 / seat",
      `choice-card: checked is not drawn off the input, or the card is not its label (${json({ off, on })})`,
    );
    const starter = await p.$("#cat-cc-plan-0 + .choice-card__box .choice-card__description");
    await starter!.click();
    await pause(160);
    off = await card("cat-cc-plan-1");
    on = await card("cat-cc-plan-0");
    check(
      on.checked && !off.checked && on.mark === "1",
      `choice-card: a click on the card's text does not pick it (${json(on)})`,
    );
    // Radios: the arrow keys move the choice natively, and focus shows on the card.
    await p.focus("#cat-cc-plan-0");
    await p.keyboard.press("ArrowRight");
    await pause(160);
    on = await card("cat-cc-plan-1");
    check(
      on.checked && on.focused && on.outline.startsWith("solid") && parseFloat(on.outline.split(" ")[1]) >= 2,
      `choice-card: an arrow key does not move the choice, or focus is not drawn (${json(on)})`,
    );
    // Checkboxes: Space toggles; a disabled card takes no click.
    await show(p, "#cat-cc-addons");
    await p.focus("#cat-cc-addons-3");
    await p.keyboard.press("Space");
    await p.$eval("#cat-cc-addons-2", (el) => (el.nextElementSibling as HTMLElement).click());
    const boxes = await p.$$eval(
      "#cat-cc-addons input",
      (els) => els.map((el) => (el as HTMLInputElement).checked).join(","),
    );
    check(boxes === "true,true,false,true", `choice-card: checkbox cards (${boxes})`);

    // The group: a fieldset named by its legend, described by its hint or error; an error frames every card.
    const group = await p.evaluate(() => {
      const plan = document.getElementById("cat-cc-plan") as HTMLFieldSetElement;
      const bad = document.getElementById("cat-cc-error")!;
      const tops = [...plan.querySelectorAll(".choice-card")].map((c) => Math.round(c.getBoundingClientRect().top));
      const error = document.getElementById("cat-cc-error-error")!;
      const cards = bad.querySelector(".choice-card-group__cards")!;
      return {
        tag: plan.tagName,
        role: plan.getAttribute("role"),
        legend: plan.querySelector("legend")!.textContent,
        described: document.getElementById(plan.getAttribute("aria-describedby")!)?.textContent,
        row: new Set(tops).size,
        errorDescribed: bad.getAttribute("aria-describedby"),
        frames: [...bad.querySelectorAll(".choice-card__box")].map((b) => getComputedStyle(b).borderTopColor),
        // Drawn under the cards though it comes first in the markup.
        under: error.getBoundingClientRect().top >= cards.getBoundingClientRect().bottom - 1,
        hint: document.getElementById("cat-cc-error-hint")!.hidden,
        required: bad.getAttribute("aria-required"),
      };
    });
    check(
      group.tag === "FIELDSET" && group.role === "radiogroup" && group.legend === "Plan" &&
        group.described === "You can change plans at any time." && group.row === 1 &&
        group.errorDescribed === "cat-cc-error-error cat-cc-error-hint" && group.frames.length === 4 &&
        group.frames.every((c) => c === danger) && group.under && group.hint && group.required === "true",
      `choice-card: the group is not a described fieldset, or its error does not frame the cards (${json(group)})`,
    );

    // A required radio set in a validated form: one message for the set, gone with the first pick.
    await show(p, "#cat-cc-form");
    const url = p.url();
    await p.click('#cat-cc-form button[type="submit"]');
    await pause();
    const report = () =>
      p.$eval("#cat-cc-req", (set) => {
        const errors = [...set.querySelectorAll<HTMLElement>(".form-field__error")];
        const cards = set.querySelector(".choice-card-group__cards")!;
        return {
          errors: errors.length,
          text: errors[0]?.textContent ?? "",
          under: errors[0] ? errors[0].getBoundingClientRect().top >= cards.getBoundingClientRect().bottom - 1 : false,
          frames: [...set.querySelectorAll(".choice-card__box")].map((b) => getComputedStyle(b).borderTopColor),
          hint: set.querySelector<HTMLElement>(".form-field__help")!.hidden,
          focus: document.activeElement?.id,
        };
      });
    let r = await report();
    check(
      p.url() === url && r.errors === 1 && r.text.length > 0 && r.under && r.frames.every((c) => c === danger) &&
        r.hint && r.focus === "cat-cc-req-0",
      `choice-card: a required set is not reported once, under the cards (${json(r)})`,
    );
    await p.keyboard.press("ArrowRight");
    await pause();
    r = await report();
    check(
      r.errors === 0 && !r.hint && r.frames.every((c) => c !== danger) && r.focus === "cat-cc-req-1",
      `choice-card: a pick leaves the set's error or a card's danger frame behind (${json(r)})`,
    );
    await p.close();

    // A phone stacks the cards; from 576 two to a row; nothing runs off the side.
    const m = await open("choice-card", 375);
    const stacked = await m.$eval("#cat-cc-plan", (set) => {
      const boxes = [...set.querySelectorAll(".choice-card")].map((c) => c.getBoundingClientRect());
      return new Set(boxes.map((b) => Math.round(b.top))).size === boxes.length &&
        boxes.every((b) => b.right <= innerWidth && b.height >= 24);
    });
    check(
      stacked && (await overflow(m)) <= 0,
      `choice-card: cards do not stack at 375 (overflow ${await overflow(m)})`,
    );
    await m.close();
  });

  /* -------------------------------------------------------------- Choice */
  await section("choice", async () => {
    const p = await open("choice");
    // hint / error: under the label, in its column; the label alone is the name.
    const described = await p.evaluate(() => {
      const read = (id: string) => {
        const input = document.getElementById(id) as HTMLInputElement;
        const label = document.getElementById(`${id}-label`)!;
        const texts = (input.getAttribute("aria-describedby") ?? "").split(" ").filter(Boolean).map((ref) =>
          document.getElementById(ref)!
        );
        const shown = texts.filter((t) => !t.hidden);
        return {
          name: document.getElementById(input.getAttribute("aria-labelledby")!)?.textContent,
          described: texts.map((t) => t.textContent).join("|"),
          invalid: input.getAttribute("aria-invalid"),
          under: shown.every((t) =>
            t.getBoundingClientRect().top >= label.getBoundingClientRect().bottom - 1 &&
            Math.abs(t.getBoundingClientRect().left - label.getBoundingClientRect().left) < 1
          ),
          shown: shown.map((t) => t.textContent).join("|"),
        };
      };
      return { hint: read("cat-ch-hint"), error: read("cat-ch-error") };
    });
    check(
      described.hint.name === "Product news" && described.hint.described === "One email a month, no more." &&
        described.hint.invalid === null && described.hint.under &&
        described.error.described === "Accept the terms to continue.|You can read them first." &&
        described.error.shown === "Accept the terms to continue." && described.error.invalid === "true" &&
        described.error.under,
      `choice: hint / error are not wired under the label (${json(described)})`,
    );

    // indeterminate: a property the script sets, drawn as a dash, gone with the first change.
    const mixed = () =>
      p.$eval("#cat-ch-mixed", (el) => {
        const box = el as HTMLInputElement;
        const style = getComputedStyle(box);
        return {
          mixed: box.indeterminate,
          checked: box.checked,
          hook: box.hasAttribute("data-indeterminate"),
          // The dash is the mark's SVG line, drawn in (stroke-dashoffset 0) while indeterminate.
          dash: style.appearance === "none" &&
            getComputedStyle(box.parentElement!.querySelector(".choice__dash")!).strokeDashoffset === "0px",
        };
      });
    let dash = await mixed();
    check(dash.mixed && dash.dash && !dash.checked, `choice: indeterminate is not set and drawn (${json(dash)})`);
    await p.click("#cat-ch-mixed");
    await pause(400); // the dash undraws over a short transition
    dash = await mixed();
    check(
      !dash.mixed && dash.checked && !dash.hook && !dash.dash,
      `choice: indeterminate outlives a change (${json(dash)})`,
    );

    // selectAll: the parent reflects its boxes and sets them.
    await p.evaluate(() => {
      // deno-lint-ignore no-explicit-any
      const w = globalThis as any;
      w.__ch = [];
      document.addEventListener("choice:change", (e) => {
        const d = (e as CustomEvent).detail;
        w.__ch.push(`${d.checked}:${d.count}/${d.total}`);
      });
    });
    const all = () =>
      p.evaluate(() => {
        const parent = document.getElementById("cat-ch-all") as HTMLInputElement;
        const boxes = [...document.querySelectorAll<HTMLInputElement>('input[name="cat-ch-notify"]')];
        // deno-lint-ignore no-explicit-any
        const events = ((globalThis as any).__ch as string[]).join(" ");
        return `${parent.checked}/${parent.indeterminate}/${boxes.map((b) => (b.checked ? 1 : 0)).join("")} ${events}`;
      });
    const start = await all();
    await p.click("#cat-ch-all");
    const checkedAll = await all();
    await p.click("#cat-ch-n2");
    const some = await all();
    await p.click("#cat-ch-all");
    await p.click("#cat-ch-all");
    const none = await all();
    check(
      start === "false/true/100 " && checkedAll === "true/false/111 true:3/3" &&
        some === "false/true/101 true:3/3 false:2/3" && none.startsWith("false/false/000 "),
      `choice: selectAll does not set and reflect its boxes (${json({ start, checkedAll, some, none })})`,
    );

    // In a validated form: the browser's rule, reported under the label, cleared by the tick.
    await show(p, "#cat-ch-form");
    const url = p.url();
    await p.click('#cat-ch-form button[type="submit"]');
    await pause();
    const agree = () =>
      p.$eval("#cat-ch-agree", (el) => {
        const label = document.getElementById("cat-ch-agree-label")!.getBoundingClientRect();
        const error = el.closest("label")!.querySelector<HTMLElement>(".form-field__error");
        const box = error?.getBoundingClientRect();
        return {
          error: error?.textContent ?? "",
          placed: !!box && box.top >= label.bottom - 1 && Math.abs(box.left - label.left) < 1,
          invalid: el.getAttribute("aria-invalid"),
          hint: document.getElementById("cat-ch-agree-hint")!.hidden,
        };
      });
    let a = await agree();
    check(
      p.url() === url && a.error === "Tick the box to go on." && a.placed && a.invalid === "true" && a.hint,
      `choice: a required box in a validated form is not reported under its label (${json(a)})`,
    );
    await p.click("#cat-ch-agree");
    a = await agree();
    check(
      a.error === "" && a.invalid === null && !a.hint,
      `choice: ticking the box does not clear the error (${json(a)})`,
    );
    await p.close();

    // Without script the box is what the server rendered: unchecked, no dash.
    const n = await open("choice", 1280, false);
    const plain = await n.$eval("#cat-ch-mixed", (el) => {
      const box = el as HTMLInputElement;
      const mark = box.parentElement!.querySelector(".choice__mark")!;
      const offset = (sel: string) => getComputedStyle(mark.querySelector(sel)!).strokeDashoffset;
      return {
        mixed: box.matches(":indeterminate"),
        checked: box.checked,
        drawn: offset(".choice__dash") !== "0px" && offset(".choice__tick") !== "0px",
      };
    });
    check(
      !plain.mixed && !plain.checked && plain.drawn,
      `choice: without script an indeterminate box is not a plain unchecked one (${json(plain)})`,
    );
    await n.close();
  });
}

/** Otp result states (checking / ok / bad) and a Select that fits a narrow cell. */
export async function otpStates(group: string): Promise<void> {
  if (group !== "forms") return;
  const open = async (name: string, reduced = false) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([
      { name: "prefers-color-scheme", value: "light" },
      { name: "prefers-reduced-motion", value: reduced ? "reduce" : "no-preference" },
    ]);
    await p.setViewport({ width: 1280, height: 900 });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (otp states): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

  const p = await open("otp");
  const fire = (state: string) =>
    p.evaluate((s) =>
      document.getElementById("cat-otp-states-1")!.closest("[data-otp]")!.dispatchEvent(
        new CustomEvent(`otp:${s}`, { bubbles: true }),
      ), state);
  const states = () => {
    const root = document.getElementById("cat-otp-states-1")!.closest<HTMLElement>("[data-otp]")!;
    const cells = [...root.querySelectorAll<HTMLInputElement>(".otp__cell")];
    return {
      state: root.getAttribute("data-otp-state"),
      live: root.querySelector("[data-otp-live]")!.textContent,
      readOnly: cells.every((c) => c.readOnly),
      values: cells.map((c) => c.value).join(""),
      carrier: root.querySelector<HTMLInputElement>(".otp__value")!.value,
      shift: cells[0].style.getPropertyValue("--otp-shift"),
      tick: getComputedStyle(root.querySelector(".otp__done")!).opacity,
      focused: document.activeElement === cells[0],
    };
  };
  const read = () => p.evaluate(states);
  await fire("checking");
  await sleep(150);
  let r = await read();
  if (r.state !== "checking" || !r.readOnly || r.live !== "Checking the code") {
    fail(`otp: otp:checking did not set the state, lock the cells and announce (${JSON.stringify(r)})`);
  }
  await fire("ok");
  await sleep(700);
  r = await read();
  if (r.state !== "ok" || !r.shift || parseFloat(r.shift) <= 0 || r.tick !== "1" || r.live !== "Code accepted") {
    fail(`otp: otp:ok did not close the cells in and show the tick (${JSON.stringify(r)})`);
  }
  const shaking = await record(p, states);
  await fire("bad");
  r = await shaking.until((s) => s.state === "bad" && s.live === "That code did not work. Try again.");
  if (r.state !== "bad" || r.values !== "482913" || r.live !== "That code did not work. Try again.") {
    fail(`otp: otp:bad cleared before its shake, or was not announced (${JSON.stringify(r)})`);
  }
  await sleep(900);
  r = await read();
  if (r.state !== null || r.values !== "" || r.carrier !== "" || r.readOnly || !r.focused) {
    fail(
      `otp: after the shake the cells and carrier were not cleared with focus on the first cell (${JSON.stringify(r)})`,
    );
  }
  const rendered = await p.evaluate(() => {
    const root = document.getElementById("cat-otp-bad-1")!.closest("[data-otp]")!;
    return {
      state: root.getAttribute("data-otp-state"),
      values: [...root.querySelectorAll<HTMLInputElement>(".otp__cell")].map((c) => c.value).join(""),
    };
  });
  if (rendered.state !== null || rendered.values !== "") {
    fail(`otp: a rendered state: "bad" did not play and clear (${JSON.stringify(rendered)})`);
  }
  await p.close();

  const q = await open("otp", true);
  await q.evaluate(() =>
    document.getElementById("cat-otp-states-1")!.closest("[data-otp]")!.dispatchEvent(
      new CustomEvent("otp:bad", { bubbles: true }),
    )
  );
  await sleep(80);
  const quick = await q.evaluate(() => {
    const root = document.getElementById("cat-otp-states-1")!.closest("[data-otp]")!;
    return {
      state: root.getAttribute("data-otp-state"),
      values: [...root.querySelectorAll<HTMLInputElement>(".otp__cell")].map((c) => c.value).join(""),
    };
  });
  if (quick.state !== null || quick.values !== "") {
    fail(`otp: under reduced motion a refusal did not clear at once (${JSON.stringify(quick)})`);
  }
  await q.close();

  const s = await open("select");
  const fit = await s.evaluate(() => {
    const cell = document.getElementById("cat-sel-narrow")!;
    const box = cell.getBoundingClientRect();
    const sels = [...cell.querySelectorAll<HTMLElement>(".select")].map((e) => e.getBoundingClientRect());
    return {
      cell: box.width,
      inside: sels.every((r) => r.left >= box.left - 0.5 && r.right <= box.right + 0.5),
      apart: sels[0].right <= sels[1].left,
      overflow: cell.scrollWidth > cell.clientWidth + 1,
    };
  });
  if (!fit.inside || !fit.apart || fit.overflow || fit.cell > 321) {
    fail(`select: two Selects in a narrow cell overflow or overlap (${JSON.stringify(fit)})`);
  }
  await s.close();

  // A checkbox whose label wraps keeps its drawn tick the box's size: the mark is a flex item
  // beside a long label and shrank to about 10px of an 18px box (found downstream at 390px).
  const c = await open("choice");
  const mark = await c.evaluate(() => {
    const first = document.querySelector<HTMLElement>(".choice:has(.choice__mark)")!;
    const probe = first.cloneNode(true) as HTMLElement;
    probe.querySelectorAll("[id]").forEach((e) => e.removeAttribute("id"));
    probe.querySelector<HTMLInputElement>(".choice__input")!.checked = true;
    const text = [...probe.children].find((e) => !e.matches(".choice__input, .choice__mark"))!;
    text.textContent = "I agree to the Terms of service and the Data processing terms of this account";
    const box = document.createElement("div");
    box.style.setProperty("width", "200px");
    box.append(probe);
    document.body.append(box);
    const input = probe.querySelector(".choice__input")!.getBoundingClientRect();
    const m = probe.querySelector(".choice__mark")!.getBoundingClientRect();
    const out = { input: input.width, mark: m.width, left: m.left - input.left, lines: text.getClientRects().length };
    box.remove();
    return out;
  });
  if (Math.abs(mark.mark - mark.input) > 0.5 || Math.abs(mark.left) > 0.5) {
    fail(`choice: a wrapping label shrank or moved the drawn tick (${JSON.stringify(mark)})`);
  }
  await c.close();
}

/**
 * UI review: fields — the one field contract, composite errors, the error
 * summary, FloatingInput over wrapped variants, NumberInput stepping from the
 * current value (downstream ask B3), the html Editor's required/label wiring and
 * toolbar, Otp and Dropzone required, FormGrid/FormActions in narrow rooms.
 */
export async function uiReviewFields(group: string): Promise<void> {
  if (group !== "forms") return;
  const open = async (name: string, width = 1280) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width, height: 900 });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (UI review: fields): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };
  const block = async (what: string, run: () => Promise<void>) => {
    try {
      await run();
    } catch (e) {
      fail(`UI review: fields — ${what}: threw ${e}`);
    }
  };

  await block("NumberInput decimals and string values (money fields)", async () => {
    const p = await open("number-input");
    const r = await p.evaluate(async () => {
      const price = document.querySelector<HTMLInputElement>("#cat-ni-price")!;
      const str = document.querySelector<HTMLInputElement>("#cat-ni-string")!;
      const out: Record<string, unknown> = { priceShown: price.value, stringShown: str.value };
      const up = (f: HTMLInputElement) =>
        f.closest("[data-number-input]")!.querySelector<HTMLButtonElement>('[data-number-step="up"]')!.click();
      up(price);
      await new Promise((r) => setTimeout(r, 30));
      out.priceStepped = price.value;
      up(str);
      await new Promise((r) => setTimeout(r, 30));
      out.stringStepped = str.value;
      price.focus();
      price.value = "7.5";
      price.blur();
      out.pricePadded = price.value;
      return out;
    });
    if (r.priceShown !== "19.00") fail(`NumberInput decimals: 2 should render 19 as "19.00" (got ${r.priceShown})`);
    if (r.priceStepped !== "19.50") fail(`NumberInput decimals: 2 should step to "19.50" (got ${r.priceStepped})`);
    if (r.pricePadded !== "7.50") fail(`NumberInput decimals: 2 should pad a typed 7.5 on blur (got ${r.pricePadded})`);
    if (r.stringShown !== "19.00") fail(`NumberInput: a string value should keep its zeros (got ${r.stringShown})`);
    if (r.stringStepped !== "19.01") fail(`NumberInput: "19.00" + 0.01 should give "19.01" (got ${r.stringStepped})`);
    await p.close();
  });

  await block("NumberInput steps from the current value (B3)", async () => {
    const p = await open("number-input");
    const r = await p.evaluate(async () => {
      const field = document.querySelector<HTMLInputElement>("#cat-ni-step")!;
      const root = field.closest<HTMLElement>("[data-number-input]")!;
      const up = root.querySelector<HTMLButtonElement>('[data-number-step="up"], .number-input__step--up')!;
      field.scrollIntoView({ block: "center", behavior: "instant" });
      const out: Record<string, unknown> = { stepAttr: field.getAttribute("step"), valid600: field.validity.valid };
      up.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button: 0 }));
      up.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, button: 0 }));
      up.click();
      await new Promise((r) => setTimeout(r, 50));
      out.afterPlus = field.value;
      field.focus();
      field.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true, cancelable: true }));
      out.afterArrow = field.value;
      field.value = "99800";
      field.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true, cancelable: true }));
      out.clamped = field.value;
      field.value = "500";
      field.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }));
      out.floor = field.value;
      const snap = document.querySelector<HTMLInputElement>("#cat-ni-snap")!;
      snap.focus();
      snap.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true, cancelable: true }));
      const snapRoot = snap.closest<HTMLElement>("[data-number-input]")!;
      snapRoot.querySelector<HTMLButtonElement>('[data-number-step="up"], .number-input__step--up')!.click();
      await new Promise((r) => setTimeout(r, 50));
      out.snap = snap.value;
      out.snapStep = snap.getAttribute("step");
      const ro = document.querySelector<HTMLInputElement>("#cat-ni-ro")!;
      out.roSteppers = [...ro.closest("[data-number-input]")!.querySelectorAll("button")].every((b) => b.disabled);
      out.roBg = getComputedStyle(ro.closest(".number-input")!).backgroundColor;
      out.plainBg = getComputedStyle(document.querySelector("#cat-ni-md")!.closest(".number-input")!).backgroundColor;
      return out;
    });
    if (r.stepAttr !== "any" || !r.valid600) {
      fail(
        `NumberInput: a step is an increment, the native field must take any value (step=${r.stepAttr}, 600 valid: ${r.valid600})`,
      );
    }
    if (r.afterPlus !== "1600") {
      fail(`NumberInput: + on 600 with min 1, step 1000 should give 1600 (got ${r.afterPlus})`);
    }
    if (r.afterArrow !== "2600") fail(`NumberInput: ArrowUp should step the same way as + (got ${r.afterArrow})`);
    if (r.clamped !== "100000") fail(`NumberInput: a step past max should clamp to it (got ${r.clamped})`);
    if (r.floor !== "1") fail(`NumberInput: a step below min should clamp to it (got ${r.floor})`);
    if (r.snap !== "1001" || r.snapStep !== "1000") {
      fail(
        `NumberInput snap: the native grid from min should hold (600 → 1001, step 1000; got ${r.snap}, step ${r.snapStep})`,
      );
    }
    if (!r.roSteppers) fail("NumberInput readonly: the steppers should be disabled");
    if (r.roBg === r.plainBg) fail(`NumberInput readonly: the frame should look read-only (${r.roBg})`);
    await p.close();
  });

  await block("Input: composite errors, frames, delegation, readonly, FloatingInput", async () => {
    const p = await open("input");
    const r = await p.evaluate(async () => {
      const out: Record<string, unknown> = {};
      // A composite email field: the domain Select's check must not wipe the local part's error.
      const form = document.querySelector<HTMLFormElement>("#cat-invite form, form#cat-invite")!;
      const email = document.querySelector<HTMLInputElement>("#inv-email")!;
      email.value = "";
      form.requestSubmit();
      await new Promise((r) => setTimeout(r, 300));
      const field = email.closest(".form-field")!;
      const slot = field.querySelector<HTMLElement>(".form-field__error");
      out.compositeError = slot?.textContent?.trim() ?? "";
      out.describedOk = (email.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean)
        .every((id) => document.getElementById(id));
      // Tab past the domain Select: its group's blur must leave the error.
      const select = field.querySelector<HTMLSelectElement>("select")!;
      select.dispatchEvent(new Event("change", { bubbles: true }));
      email.closest(".form-field")!.querySelector<HTMLElement>("[role=combobox]")?.focus();
      document.body.focus();
      await new Promise((r) => setTimeout(r, 100));
      out.compositeKept = field.querySelector(".form-field__error")?.textContent?.trim() ?? "";
      out.groupBorder = getComputedStyle(email.closest(".input-group")!).borderTopColor;
      out.danger = (() => {
        const probe = document.createElement("span");
        probe.style.color = "var(--color-danger)";
        document.body.append(probe);
        const c = getComputedStyle(probe).color;
        probe.remove();
        return c;
      })();
      // The addon Select fills its addon.
      const addon = document.querySelector("#inv-email-domain")!.closest<HTMLElement>(".input-group__addon")!;
      out.addonH = addon.getBoundingClientRect().height;
      out.selectH = document.querySelector("#inv-email-domain")!.getBoundingClientRect().height;
      // Delegation.
      out.num = Boolean(document.querySelector("#cat-in-num")?.closest(".number-input"));
      out.bare = !document.querySelector("#cat-in-bare")?.closest(".number-input");
      out.file = Boolean(document.querySelector("#cat-in-file")?.closest(".file-input"));
      out.color = Boolean(document.querySelector("#cat-in-color")?.closest(".color-picker"));
      out.range = Boolean(document.querySelector("#cat-in-range")?.closest(".slider"));
      // Readonly.
      const ro = document.querySelector<HTMLElement>("#cat-in-ro")!;
      const plain = document.querySelector<HTMLElement>("#cat-fl-1")!;
      out.roBg = getComputedStyle(ro).backgroundColor;
      out.plainBg = getComputedStyle(plain).backgroundColor;
      out.roGroupBg =
        getComputedStyle(document.querySelector("#cat-in-ro-g")!.closest(".input-group")!).backgroundColor;
      out.roDescribed = ro.getAttribute("aria-describedby");
      // FloatingInput over a password, a search and a suffix: the label lifts off the value.
      out.floats = {} as Record<string, boolean>;
      for (const id of ["cat-fl-pw", "cat-fl-search", "cat-fl-suffix", "cat-fl-email"]) {
        const input = document.querySelector<HTMLInputElement>(`#${id}`)!;
        const label = input.closest(".input-float")!.querySelector<HTMLElement>(".input-float__label")!;
        const before = label.getBoundingClientRect().top;
        input.focus();
        input.value = "hello";
        input.dispatchEvent(new Event("input", { bubbles: true }));
        input.blur();
        await new Promise((r) => setTimeout(r, 400));
        (out.floats as Record<string, boolean>)[id] = label.getBoundingClientRect().top < before - 4;
      }
      out.prefixStatic = document.querySelector("#cat-fl-prefix")!.closest(".input-float")!
        .classList.contains("input-float--static");
      // The clear button is the kit's icon.
      out.clearIcon = Boolean(document.querySelector("[data-input-clear-button] svg"));
      return out;
    });
    if (!r.compositeError) {
      fail("Input: a composite email field's error should show after submit (the domain Select wiped it)");
    }
    if (!r.describedOk) fail("Input: aria-describedby on the email local part points at a missing id");
    if (!r.compositeKept) fail("Input: leaving the domain Select should not wipe the local part's error");
    if (r.groupBorder !== r.danger) {
      fail(`Input: an invalid grouped control should turn the group's frame red (${r.groupBorder} vs ${r.danger})`);
    }
    if ((r.selectH as number) < (r.addonH as number) - 4) {
      fail(`Input: a Select in an addon should fill it (${r.selectH} in ${r.addonH})`);
    }
    for (const k of ["num", "bare", "file", "color", "range"]) {
      if (!r[k]) fail(`Input: type delegation failed for ${k}`);
    }
    if (r.roBg === r.plainBg || r.roGroupBg === r.plainBg) {
      fail(`Input readonly: a read-only field should look read-only (${r.roBg} / ${r.roGroupBg} vs ${r.plainBg})`);
    }
    if (r.roDescribed !== "cat-in-ro-note") fail(`Input describedBy: expected cat-in-ro-note, got ${r.roDescribed}`);
    for (const [id, ok] of Object.entries(r.floats as Record<string, boolean>)) {
      if (!ok) fail(`FloatingInput: the label of #${id} should float above the value once filled`);
    }
    if (!r.prefixStatic) fail("FloatingInput: a prefix leaves no room inside, the label should stack above it");
    if (!r.clearIcon) fail("Input search: the clear button should draw the x icon");
    await p.close();
  });

  await block("form.js: placement, focused invalid, quiet live regions, error summary", async () => {
    const p = await open("form");
    const r = await p.evaluate(async () => {
      const out: Record<string, unknown> = {};
      // Outside a FormField the error goes after the wrapper, not inside it.
      const host = document.createElement("div");
      host.innerHTML =
        '<form data-validate action="#x"><div class="input-group"><span class="input-group__addon">$</span>' +
        '<input class="input" id="ui-rf-amount" name="amount" required></div><button id="ui-rf-go">Go</button></form>';
      document.querySelector("main")!.append(host);
      await new Promise((r) => setTimeout(r, 50));
      host.querySelector("form")!.requestSubmit();
      await new Promise((r) => setTimeout(r, 100));
      const err = host.querySelector(".form-field__error");
      out.placedOutside = Boolean(err) && !err!.closest(".input-group");
      // The validate form: the focused invalid field stays red.
      const form = document.querySelector<HTMLFormElement>("#cat-validate")!;
      form.scrollIntoView({ block: "start", behavior: "instant" });
      form.requestSubmit();
      await new Promise((r) => setTimeout(r, 300));
      const focused = document.activeElement as HTMLElement;
      out.focusedInvalid = focused.getAttribute("aria-invalid");
      const danger = getComputedStyle(document.querySelector(".form-field__error")!).color;
      out.focusedBorder = getComputedStyle(focused).borderTopColor;
      out.danger = danger;
      // Typing a still-wrong value does not rewrite the message.
      const slot = document.getElementById(`${focused.id}-error`);
      let writes = 0;
      const typing = focused instanceof HTMLInputElement && focused.type !== "checkbox";
      if (typing) {
        // The first character may change the message (required → format); the next ones do not.
        (focused as HTMLInputElement).value += "!";
        focused.dispatchEvent(new Event("input", { bubbles: true }));
      }
      if (slot) {
        new MutationObserver((m) => writes += m.length).observe(slot, {
          childList: true,
          characterData: true,
          subtree: true,
        });
      }
      if (typing) {
        for (const ch of "!!!") {
          (focused as HTMLInputElement).value += ch;
          focused.dispatchEvent(new Event("input", { bubbles: true }));
        }
      }
      await new Promise((r) => setTimeout(r, 100));
      out.writes = writes;
      out.slotRole = slot?.getAttribute("role") ?? slot?.getAttribute("aria-live");
      // The error summary names fields and links to them.
      const summary = document.querySelector<HTMLElement>("#cat-form-summary [data-form-errors]")!;
      const names = [...summary.querySelectorAll(".form-errors__name")].map((n) => n.textContent?.trim());
      const hrefs = [...summary.querySelectorAll<HTMLAnchorElement>(".form-errors__link")].map((a) =>
        a.getAttribute("href")
      );
      out.names = names;
      out.hrefs = hrefs;
      summary.querySelectorAll<HTMLAnchorElement>(".form-errors__link")[1]?.click();
      await new Promise((r) => setTimeout(r, 50));
      out.linked = document.activeElement?.id;
      summary.querySelectorAll<HTMLAnchorElement>(".form-errors__link")[2]?.click();
      await new Promise((r) => setTimeout(r, 50));
      out.linkedHidden = document.activeElement?.id;
      return out;
    });
    if (!r.placedOutside) {
      fail("form.js: outside a FormField the error should go after the control's wrapper, not inside it");
    }
    if (r.focusedInvalid !== "true") fail("form.js: submit should focus the first invalid field");
    if (r.focusedBorder !== r.danger) {
      fail(`Input: a focused invalid field should stay red (${r.focusedBorder} vs ${r.danger})`);
    }
    if ((r.writes as number) > 0) fail(`form.js: the error slot was rewritten ${r.writes} times with the same text`);
    const names = r.names as string[];
    const hrefs = r.hrefs as string[];
    if (names[0] !== "Email" || names[1] !== "Confirm password" || names[2] !== "Owner") {
      fail(`FormErrorAlert: the items should name their fields by label (${JSON.stringify(names)})`);
    }
    if (hrefs[0] !== "#cat-fs-email" || hrefs[1] !== "#cat-fs-confirm" || hrefs[2] !== "#cat-fs-owner") {
      fail(`FormErrorAlert: the items should link to their fields (${JSON.stringify(hrefs)})`);
    }
    if (r.linked !== "cat-fs-confirm") fail(`FormErrorAlert: a link should focus its field (focus on ${r.linked})`);
    if (r.linkedHidden !== "cat-fs-owner") {
      fail(
        `FormErrorAlert: a field named on a hidden input should link to its visible control (focus on ${r.linkedHidden})`,
      );
    }
    await p.close();
  });

  await block("FormField / FormGrid / FormActions / FormFieldset", async () => {
    const p = await open("form-field", 375);
    const r = await p.evaluate(() => {
      const actions = document.querySelector<HTMLElement>("#cat-ff-actions")!;
      const narrow = document.querySelector<HTMLElement>("#cat-ff-narrow .form-grid")!;
      const lefts = [...narrow.children].map((c) => Math.round(c.getBoundingClientRect().left));
      const legend = document.querySelector("#cat-ffs-address legend, #cat-ffs-address .form-fieldset__legend");
      const fs = document.querySelector<HTMLElement>("#cat-ffs-address")!;
      return {
        actionsIn: [...actions.children].every((b) => b.getBoundingClientRect().left >= 0),
        oneColumn: new Set(lefts).size === 1,
        noOverflow: narrow.scrollWidth <= narrow.clientWidth + 1,
        legend: legend?.textContent?.trim(),
        fieldset: fs.tagName,
        described: (fs.getAttribute("aria-describedby") ?? "").split(/\s+/).every((id) =>
          id && document.getElementById(id)
        ),
        optional: document.querySelector("#cat-ff-opt")!.closest(".form-field")!.querySelector(".form-field__optional")
          ?.textContent?.trim(),
        required: document.querySelector<HTMLInputElement>("#cat-ff-req")!.required,
      };
    });
    if (!r.actionsIn) fail("FormActions: buttons should wrap at 375, not run off the start edge");
    if (!r.oneColumn || !r.noOverflow) fail("FormGrid: a 320px container should give one column with no overflow");
    if (r.fieldset !== "FIELDSET" || !String(r.legend).startsWith("Billing address") || !r.described) {
      fail(`FormFieldset: expected a fieldset with its legend and description wired (${JSON.stringify(r)})`);
    }
    if (r.optional !== "(optional)") fail(`FormField optional: expected the "(optional)" marker (${r.optional})`);
    if (!r.required) fail("FormField required: the control function should receive required");
    await p.setViewport({ width: 1280, height: 900 });
    const h = await p.evaluate(() => {
      const f = document.querySelector("#cat-ff-h1")!.closest<HTMLElement>(".form-field")!;
      const label = f.querySelector("label")!.getBoundingClientRect();
      const control = document.querySelector("#cat-ff-h1")!.getBoundingClientRect();
      return { beside: label.right <= control.left + 1 && Math.abs(label.top - control.top) < 20 };
    });
    if (!h.beside) fail("FormField layout horizontal: the label should sit beside the control from 768px");
    await p.close();
  });

  await block("Textarea: autosize floor and maxRows", async () => {
    const p = await open("textarea");
    const r = await p.evaluate(async () => {
      const auto = document.querySelector<HTMLTextAreaElement>("#cat-ta-auto")!;
      const capped = document.querySelector<HTMLTextAreaElement>("#cat-ta-max")!;
      capped.value = Array.from({ length: 12 }, (_, i) => `line ${i}`).join("\n");
      capped.dispatchEvent(new Event("input", { bubbles: true }));
      await new Promise((r) => setTimeout(r, 100));
      const counter = document.querySelector("#cat-ta-cnt-counter");
      return {
        floor: auto.getBoundingClientRect().height,
        cappedH: capped.getBoundingClientRect().height,
        cappedScroll: capped.scrollHeight,
        overflow: getComputedStyle(capped).overflowY,
        live: counter?.getAttribute("aria-live"),
        described: document.querySelector("#cat-ta-cnt")!.getAttribute("aria-describedby"),
        small: getComputedStyle(document.querySelector("#cat-ta-sm")!).fontSize !==
          getComputedStyle(document.querySelector("#cat-ta-lg")!).fontSize,
      };
    });
    if (r.floor < 35) fail(`Textarea autosize: an empty box should be at least an input's height (${r.floor}px)`);
    if (r.cappedH >= r.cappedScroll || r.overflow !== "auto") {
      fail(
        `Textarea maxRows: past four lines the box should stop and scroll (${r.cappedH} / ${r.cappedScroll}, ${r.overflow})`,
      );
    }
    if (r.live !== "off" || !String(r.described).includes("cat-ta-cnt-counter")) {
      fail(`Textarea counter: not a live region per keystroke, linked by aria-describedby (${r.live}, ${r.described})`);
    }
    if (!r.small) fail("Textarea size: sm and lg should differ");
    await p.close();
  });

  await block("Editor: required, label, toolbar", async () => {
    const p = await open("editor");
    const r = await p.evaluate(async () => {
      const out: Record<string, unknown> = {};
      const surface = document.querySelector<HTMLElement>("#cat-ed-req-surface")!;
      const label = document.querySelector<HTMLLabelElement>('label[for="cat-ed-req"]')!;
      surface.scrollIntoView({ block: "center", behavior: "instant" });
      out.labelledBy = surface.getAttribute("aria-labelledby");
      out.labelId = label.id;
      label.click();
      out.labelFocus = document.activeElement === surface;
      document.querySelector<HTMLButtonElement>("#cat-ed-req-go")!.click();
      await new Promise((r) => setTimeout(r, 300));
      out.invalid = surface.getAttribute("aria-invalid");
      // The field's own slot: the editor's link form has a message slot of its own further in.
      out.error = document.querySelector("#cat-ed-req")!.closest(".form-field")!
        .querySelector(":scope > .form-field__error")?.textContent?.trim();
      out.focused = document.activeElement === surface;
      out.posted = location.search.includes("editor");
      const bar = document.querySelector<HTMLElement>("#cat-ed-req")!.closest(".editor")!
        .querySelector<HTMLElement>(".editor__toolbar")!;
      const stops = [...bar.querySelectorAll<HTMLElement>("button")].filter((b) =>
        b.tabIndex >= 0 && b.getClientRects().length && !b.closest(".combobox__list")
      );
      out.stops = stops.length;
      stops[0]?.focus();
      stops[0]?.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }));
      out.moved = document.activeElement !== stops[0] && bar.contains(document.activeElement);
      const dis = document.querySelector("#cat-ed-dis")!.closest(".editor")!.querySelector<HTMLElement>(
        ".editor__tool:disabled",
      );
      out.disabledOpacity = dis ? Number(getComputedStyle(dis).opacity) : 1;
      return out;
    });
    if (!r.labelId || !String(r.labelledBy).split(/\s+/).includes(String(r.labelId))) {
      fail(`Editor: the FormField label should name the surface (aria-labelledby ${r.labelledBy})`);
    }
    if (!r.labelFocus) fail("Editor: a click on the FormField label should focus the surface");
    if (r.invalid !== "true" || !r.error || !r.focused || r.posted) {
      fail(`Editor required: an empty submit should report on the surface (${JSON.stringify(r)})`);
    }
    if (r.stops !== 1) fail(`Editor toolbar: one tab stop expected, found ${r.stops}`);
    if (!r.moved) fail("Editor toolbar: ArrowRight should move between tools");
    if ((r.disabledOpacity as number) >= 1) fail("Editor: a disabled tool should look disabled");
    await p.setViewport({ width: 375, height: 800 });
    const bar = await p.evaluate(() =>
      document.querySelector<HTMLElement>("#note")!.closest(".editor")!
        .querySelector<HTMLElement>(".editor__toolbar")!.getBoundingClientRect().height
    );
    if (bar > 52) fail(`Editor at 375: the toolbar should be one scrolling row (${bar}px tall)`);
    await p.close();
  });

  await block("Otp and Dropzone required; Dropzone accept/maxSize; card grouping shared", async () => {
    const p = await open("otp");
    const otp = await p.evaluate(async () => {
      document.querySelector<HTMLButtonElement>("#cat-otp-req-go")!.click();
      await new Promise((r) => setTimeout(r, 300));
      const cell = document.querySelector<HTMLElement>("#cat-otp-req-1")!;
      return {
        invalid: cell.getAttribute("aria-invalid"),
        error: document.getElementById("cat-otp-req-error")?.textContent?.trim() ??
          cell.closest(".otp")!.parentElement!.querySelector(".form-field__error")?.textContent?.trim(),
        posted: location.search.includes("otp"),
        ring: (() => {
          const c = document.querySelector<HTMLElement>("#cat-otp-inv-1")!;
          return getComputedStyle(c).boxShadow;
        })(),
      };
    });
    if (otp.invalid !== "true" || otp.error !== "Enter the code we sent you." || otp.posted) {
      fail(`Otp required: an empty submit should report on the first cell (${JSON.stringify(otp)})`);
    }
    await p.close();

    const d = await open("dropzone");
    const dz = await d.evaluate(async () => {
      const input = document.querySelector<HTMLInputElement>("#cat-dz-req-input")!;
      document.querySelector<HTMLButtonElement>("#cat-dz-req-go")!.click();
      await new Promise((r) => setTimeout(r, 300));
      const field = input.closest(".form-field")!;
      const empty = field.querySelector(".form-field__error")?.textContent?.trim();
      const dt = new DataTransfer();
      dt.items.add(new File(["zip"], "archive.zip", { type: "application/zip" }));
      input.files = dt.files;
      input.dispatchEvent(new Event("change", { bubbles: true }));
      const wrong = input.validationMessage;
      const big = new DataTransfer();
      big.items.add(new File([new Uint8Array(2 * 1024 * 1024)], "huge.png", { type: "image/png" }));
      input.files = big.files;
      input.dispatchEvent(new Event("change", { bubbles: true }));
      const tooBig = input.validationMessage;
      const badge = document.querySelector<HTMLElement>(".dropzone__file-icon")!;
      return {
        empty,
        wrong,
        tooBig,
        frame: getComputedStyle(input.closest(".dropzone__area")!).borderTopStyle,
        attr: input.closest(".dropzone")!.getAttribute("data-cat"),
        badge: parseFloat(getComputedStyle(badge).fontSize),
      };
    });
    if (dz.empty !== "Add at least one screenshot.") {
      fail(`Dropzone required: expected the required message (${dz.empty})`);
    }
    if (!/archive\.zip/.test(dz.wrong)) fail(`Dropzone accept: a dropped .zip should be refused (${dz.wrong})`);
    if (!/huge\.png/.test(dz.tooBig)) fail(`Dropzone maxSize: a 2 MB file should be refused (${dz.tooBig})`);
    if (dz.frame !== "solid") fail(`Dropzone: an invalid area should show the danger frame (${dz.frame})`);
    if (dz.attr !== "dropzone-contract") fail("Dropzone attrs: expected the caller's attribute on the root");
    if (dz.badge < 11) fail(`Dropzone: the file-type badge is ${dz.badge}px (floor 11)`);
    await d.close();

    const c = await open("card-fields");
    const card = await c.evaluate(() => {
      const input = document.querySelector<HTMLInputElement>("#card-number")!;
      input.value = "378282246310005";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      // deno-lint-ignore no-explicit-any
      const shared = (globalThis as any).uiCard?.group("378282246310005");
      return { field: input.value, shared };
    });
    if (card.field !== "3782 822463 10005" || card.shared !== card.field) {
      fail(`CardFields: the grouping should be uiCard's (field ${card.field}, uiCard ${card.shared})`);
    }
    await c.close();
  });
}

/* ---------------------------------------------------------------------------
 * review3Fields: the field contract: every field control takes and honours the same props.
 * Owned by one builder. Nothing outside this function changes with it.
 * ------------------------------------------------------------------------- */
export async function review3Fields(group: string): Promise<void> {
  const where = `${group}: field contract`;
  type Field = { key: string; label: string; focus: string | null; ids: string[] };
  /** Names Chrome computes for elements, by selector. */
  const namesOf = async (p: Page, selectors: string[]): Promise<Record<string, string>> => {
    const cdp = await p.createCDPSession();
    const { root: dom } = await cdp.send("DOM.getDocument", { depth: 0 });
    const names: Record<string, string> = {};
    for (const selector of selectors) {
      const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: dom.nodeId, selector });
      const { nodes } = await cdp.send("Accessibility.getPartialAXTree", { nodeId, fetchRelatives: false });
      names[selector] = String(nodes[0]?.name?.value ?? "").replace(/\s+/g, " ").trim();
    }
    await cdp.detach();
    return names;
  };
  const judge = (p: Page, fields: Field[], mode: string) =>
    namesOf(p, fields.flatMap((f) => f.ids.map((id) => `[data-r3="${id}"]`))).then((names) => {
      for (const f of fields) {
        const said = f.ids.map((id) => names[`[data-r3="${id}"]`]);
        // A radio is named by its own option; its group carries the field's label.
        check(
          said.some((name) => name.startsWith(f.label)) &&
            said.every((name) => name.split(f.label).length <= 2),
          `${where} (${mode}): ${f.key} is not named "${f.label}…" once (${JSON.stringify(said)})`,
        );
      }
    });

  // With the script: a click on the label lands in the control, which it names.
  await r3At(group, "form-field", { still: true }, async (p) => {
    const fields: Field[] = await p.evaluate(() => {
      let n = 0;
      const mark = (el: Element) => (el.setAttribute("data-r3", String(++n)), String(n));
      return [...document.querySelectorAll<HTMLElement>("#cat-ff-all .form-field")]
        .filter((field) => field.querySelector(":scope > label[id^='cat-ff-all-']"))
        .map((field) => {
          const label = field.querySelector<HTMLLabelElement>(":scope > label")!;
          (document.activeElement as HTMLElement | null)?.blur();
          label.click();
          const on = document.activeElement as HTMLElement;
          const inside = field.contains(on) && on !== field;
          const groups: Element[] = [];
          for (let el = inside ? on.parentElement : null; el && el !== field; el = el.parentElement) {
            if (el.matches("[role=group], [role=radiogroup]")) groups.push(el);
          }
          return {
            key: label.htmlFor.replace("cat-ff-all-", ""),
            label: label.textContent!.trim(),
            focus: inside ? on.id || on.className : null,
            // A label on a button presses it: the Select and the colour picker open, focus goes into the panel.
            ids: inside ? [label.control?.matches("button") ? label.control : on, ...groups].map(mark) : [],
          };
        });
    });
    check(fields.length === 28, `${where}: 28 controls in #cat-ff-all (${fields.length})`);
    for (const f of fields) check(f.focus, `${where}: a click on "${f.label}" does not reach the ${f.key} control`);
    await judge(p, fields, "script");
  });

  // Without it: the native field on show has the label's name.
  await r3At(group, "form-field", { js: false }, async (p) => {
    const fields: Field[] = await p.evaluate(() => {
      let n = 0;
      const mark = (el: Element) => (el.setAttribute("data-r3", String(++n)), String(n));
      return [...document.querySelectorAll<HTMLElement>("#cat-ff-all .form-field")]
        .filter((field) => field.querySelector(":scope > label[id^='cat-ff-all-']"))
        .map((field) => {
          const label = field.querySelector<HTMLLabelElement>(":scope > label")!;
          const shown = [...field.querySelectorAll<HTMLElement>("input:not([type=hidden]), select, textarea")]
            .filter((el) => el.getClientRects().length && getComputedStyle(el).visibility !== "hidden");
          const group = shown[0]?.closest("[role=group], [role=radiogroup]");
          return {
            key: label.htmlFor.replace("cat-ff-all-", ""),
            label: label.textContent!.trim(),
            focus: shown[0]?.id ?? null,
            ids: [...shown.slice(0, 2), ...(group && field.contains(group) ? [group] : [])].map(mark),
          };
        });
    });
    // A toggle group is buttons only: nothing to fill in without the script.
    await judge(p, fields.filter((f) => f.key !== "toggle"), "no script");
  });

  // Read-only pickers show their value and never open or change.
  await r3At(group, "form-field", { still: true }, async (p) => {
    const read = () =>
      p.evaluate(() => ({
        open: document.querySelectorAll(
          "#cat-ff-readonly :is(.datepicker__panel, .timepicker__list, .monthpicker__panel):not([hidden])",
        ).length,
        expanded: document.querySelectorAll('#cat-ff-readonly [aria-expanded="true"]').length,
        values: ["date", "month", "time"].map((t) =>
          document.querySelector<HTMLInputElement>(`#cat-ff-readonly [name="ro_${t}"]`)?.value
        ),
      }));
    const before = await read();
    for (const id of ["cat-ff-ro-date-day", "cat-ff-ro-month-trigger", "cat-ff-ro-time"]) {
      await p.evaluate(
        (sel) => document.getElementById(sel)?.scrollIntoView({ block: "center", behavior: "instant" }),
        id,
      );
      await p.click(`#${id}`);
      for (const key of ["ArrowDown", "ArrowUp", "ArrowUp", "F4", "7", "Backspace"] as const) {
        await p.keyboard.press(key);
      }
      const after = await read();
      check(
        after.open === 0 && after.expanded === 0 && JSON.stringify(after.values) === JSON.stringify(before.values) &&
          before.values.every(Boolean),
        `${where}: the read-only #${id} opened or changed (${JSON.stringify({ before, after })})`,
      );
    }
  });

  // An invalid slider, colour picker and toggle group wear the danger colour, and drop it with the attribute.
  await r3At(group, "form-field", { still: true }, async (p) => {
    const seen = await p.evaluate(() => {
      const probe = document.createElement("i");
      probe.style.color = "var(--color-danger)";
      document.body.append(probe);
      const danger = getComputedStyle(probe).color;
      const at = (id: string) => document.getElementById(`cat-ff-all-${id}`)!;
      const look = (on: Element, paint: Element, prop: "borderTopColor" | "outlineColor") => {
        const rest = getComputedStyle(paint)[prop];
        on.setAttribute("aria-invalid", "true");
        const bad = getComputedStyle(paint)[prop];
        on.removeAttribute("aria-invalid");
        return bad === danger && rest !== danger && (prop !== "outlineColor" || bad !== rest);
      };
      const slider = at("slider");
      return {
        slider: look(slider, slider.parentElement!.querySelector(".slider__thumb")!, "borderTopColor"),
        color: look(at("color"), at("color"), "borderTopColor"),
        toggle: look(at("toggle"), at("toggle"), "outlineColor"),
      };
    });
    for (const [name, ok] of Object.entries(seen)) {
      check(ok, `${where}: an invalid ${name} is not in the danger colour`);
    }
  });
}
