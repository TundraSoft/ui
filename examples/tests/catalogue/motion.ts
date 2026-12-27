/// <reference lib="dom" />
/**
 * Motion: effects, gestures, and that each one ends where it should.
 */
import type { Page } from "puppeteer-core";
import { isNetworkNoise } from "../browser.ts";
import { browser, check, fail, fileOf, pause, record, root } from "./harness.ts";

/**
 * Motion round 3: the odometer lands every wheel on its digit, a fanout
 * spreads and names, a drag lift grows and leans, swipe actions open by a
 * mouse drag / keys / Tab and run on a long swipe, fold folds a deleted row
 * (and brings a failed one back), decode settles to the same markup,
 * StatusMarks draw to completion, carousel depth centres the active slide,
 * and the theme wipe flips the theme through a View Transition.
 */
export async function motionRound3(group: string): Promise<void> {
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const open = async (name: string, width = 1280) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width, height: 900 });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (round 3): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };
  const centre = (p: Page, sel: string) =>
    p.evaluate((s) => {
      const el = document.querySelector(s)!;
      el.scrollIntoView({ block: "center", behavior: "instant" });
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width };
    }, sel);
  const drag = async (p: Page, sel: string, dx: number, steps = 10) => {
    const r = await centre(p, sel);
    await p.mouse.move(r.x, r.y);
    await p.mouse.down();
    for (let i = 1; i <= steps; i++) {
      await p.mouse.move(r.x + (dx * i) / steps, r.y);
      await sleep(16);
    }
    await sleep(150); // not a flick
    await p.mouse.up();
    await sleep(600);
  };

  if (group === "data") {
    let p = await open("rolling-number");
    await centre(p, "#cat-odometer");
    await p.click('[data-demo-add="57"]');
    await sleep(80);
    const moving = await p.evaluate(() => document.querySelector("#cat-odometer")!.classList.contains("is-spinning"));
    await sleep(1800);
    const rest = await p.evaluate(() => {
      const el = document.querySelector("#cat-odometer")!;
      return {
        text: el.querySelector(".rolling-number__text")!.textContent,
        digits: [...el.querySelectorAll<HTMLElement>(".rolling-number__strip")].map((s) =>
          s.style.getPropertyValue("--digit")
        ).join(),
        spinning: el.classList.contains("is-spinning"),
      };
    });
    if (!moving || rest.text !== "1,337" || rest.digits !== "41,43,43,47" || rest.spinning) {
      fail(`rolling-number: the odometer did not turn and land on 1,337 (${JSON.stringify({ moving, rest })})`);
    }
    await p.close();

    p = await open("avatar");
    // The spread is a translate: the group keeps its width (nothing beside it
    // moves) and the last avatar travels to the end.
    const spread = () =>
      p.evaluate(() => {
        const items = document.querySelectorAll("#cat-avatar-fan .avatar-group__item");
        return {
          w: document.querySelector("#cat-avatar-fan")!.getBoundingClientRect().width,
          end: items[items.length - 1].getBoundingClientRect().right,
          names: [...document.querySelectorAll("#cat-avatar-fan .avatar-group__name")].map((n) =>
            getComputedStyle(n).opacity
          ),
        };
      });
    const before = { ...(await centre(p, "#cat-avatar-fan")), ...(await spread()) };
    const spreadOk = (r: { w: number; end: number; names: string[] }) =>
      r.end > before.end + 30 && Math.abs(r.w - before.w) < 1 && r.names.every((o) => o === "1");
    // Keyboard focus opens it on every device.
    await p.keyboard.press("Shift");
    await p.evaluate(() => document.querySelector<HTMLElement>("#cat-avatar-fan")!.focus());
    await sleep(700);
    const focused = await spread();
    if (!spreadOk(focused)) {
      fail(`avatar: the fanout did not spread and name on focus (${JSON.stringify({ before: before.w, focused })})`);
    }
    await p.evaluate(() => (document.activeElement as HTMLElement).blur());
    await sleep(700);
    // Hover opens it only where the pointer can hover (not CI's headless Linux, nor a phone).
    if (await p.evaluate(() => matchMedia("(hover: hover) and (pointer: fine)").matches)) {
      await p.mouse.move(before.x, before.y);
      await sleep(700);
      const hovered = await spread();
      if (!spreadOk(hovered)) {
        fail(`avatar: the fanout did not spread and name on hover (${JSON.stringify({ before: before.w, hovered })})`);
      }
    }
    await p.close();

    p = await open("sortable");
    const h = await centre(p, "#cat-sortable-lift [data-sortable-handle]");
    await p.mouse.move(h.x, h.y);
    await p.mouse.down();
    for (let i = 1; i <= 8; i++) {
      await p.mouse.move(h.x + i * 6, h.y + i * 12);
      await sleep(16);
    }
    await sleep(150);
    const lifted = await p.evaluate(() => {
      const it = document.querySelector<HTMLElement>("#cat-sortable-lift [data-sortable-item].is-dragging");
      if (!it) return null;
      const cs = getComputedStyle(it);
      return {
        scale: cs.scale,
        tilt: it.style.getPropertyValue("--sortable-tilt"),
        origin: cs.transformOrigin,
        pitch: it.style.getPropertyValue("--sortable-pitch-y"),
        pitched: cs.transform.startsWith("matrix3d"),
        width: it.offsetWidth,
      };
    });
    await sleep(500);
    const level = await p.evaluate(() =>
      document.querySelector<HTMLElement>("#cat-sortable-lift [data-sortable-item].is-dragging")?.style
        .getPropertyValue(
          "--sortable-tilt",
        )
    );
    await p.mouse.up();
    await sleep(500);
    const dropped = await p.evaluate(() =>
      [...document.querySelectorAll("#cat-sortable-lift [data-sortable-item]")].map((e) => getComputedStyle(e).scale)
    );
    // Held near its start and pulled down: it pivots on the pointer, the far end trails up (a negative
    // tilt) and the held end tips towards the viewer.
    if (
      !lifted || lifted.scale !== "1.03" || !(parseFloat(lifted.tilt) < 0) ||
      !(parseFloat(lifted.origin) < lifted.width / 4) || !(parseFloat(lifted.pitch) > 0) || !lifted.pitched
    ) {
      fail(`sortable: the drag lift did not grow and hang from where it is held (${JSON.stringify(lifted)})`);
    }
    if (level !== "0.00deg") fail(`sortable: the lean did not settle level when the pointer stopped (${level})`);
    if (dropped.some((v) => v !== "none")) fail(`sortable: an item kept its lift after the drop (${dropped})`);
    await p.close();
  }

  if (group === "actions") {
    const p = await open("effects");
    // Swipe actions: a mouse drag opens the end side, a click outside closes it.
    await drag(p, "#cat-fx-act-0 [data-swipe-open]", -120);
    const opened = await p.evaluate(() => {
      const row = document.querySelector("#cat-fx-act-0")!;
      return {
        side: row.getAttribute("data-swipe-opened"),
        x: Number(row.getAttribute("data-swipe-x")),
        w: row.querySelector<HTMLElement>("[data-swipe-actions-side=end]")!.offsetWidth,
      };
    });
    if (opened.side !== "end" || opened.x !== -opened.w) {
      fail(`effects: a mouse drag did not open the swipe actions (${JSON.stringify(opened)})`);
    }
    await p.mouse.click(5, 5);
    await sleep(600);
    if (await p.evaluate(() => document.querySelector("#cat-fx-act-0")!.getAttribute("data-swipe-x")) !== "0") {
      fail("effects: a click outside did not close the open swipe row");
    }
    await drag(p, "#cat-fx-act-0 [data-swipe-open]", 70, 6);
    if (
      await p.evaluate(() => document.querySelector("#cat-fx-act-0")!.getAttribute("data-swipe-opened")) !== "start"
    ) {
      fail("effects: dragging the other way did not open the start side");
    }
    // Keys: ←/→ on the focused row, one row open at a time, Escape closes.
    await p.focus("#cat-fx-act-1 [data-swipe-open]");
    await p.keyboard.press("ArrowLeft");
    await sleep(600);
    const keyed = await p.evaluate(() => [
      document.querySelector("#cat-fx-act-0")!.getAttribute("data-swipe-x"),
      document.querySelector("#cat-fx-act-1")!.getAttribute("data-swipe-opened"),
    ]);
    if (keyed[0] !== "0" || keyed[1] !== "end") fail(`effects: ArrowLeft / one-open-row failed (${keyed})`);
    await p.keyboard.press("Escape");
    await sleep(600);
    // Tab into an action opens its side.
    await p.focus("#cat-fx-act-1 [data-swipe-open]");
    await p.keyboard.press("Tab");
    await sleep(600);
    const tabbed = await p.evaluate(() => ({
      side: document.querySelector("#cat-fx-act-1")!.getAttribute("data-swipe-opened"),
      focus: document.activeElement?.textContent?.trim(),
    }));
    if (tabbed.side !== "start" || tabbed.focus !== "Pin") {
      fail(`effects: Tab into an action did not open its side (${JSON.stringify(tabbed)})`);
    }
    await p.keyboard.press("Escape");
    await sleep(600);
    // A long swipe runs the outer action (a delete that folds the row away).
    const r = await centre(p, "#cat-fx-act-2 [data-swipe-open]");
    await p.mouse.move(r.x, r.y);
    await p.mouse.down();
    for (let i = 1; i <= 30; i++) {
      await p.mouse.move(r.x - i * 25, r.y);
      await sleep(16);
    }
    const armed = await p.evaluate(() => document.querySelector("#cat-fx-act-2")!.classList.contains("is-swipe-full"));
    await p.mouse.up();
    await sleep(1600);
    if (!armed || (await p.evaluate(() => !!document.querySelector("#cat-fx-act-2")))) {
      fail(`effects: a long swipe did not arm and run the outer action (armed ${armed})`);
    }

    // Fold: the delete folds its row; a failed one comes back.
    await centre(p, "#cat-fx-fold-0");
    await p.click("#cat-fx-fold-0 button");
    await sleep(150);
    const folding = await p.evaluate(() => document.querySelector("#cat-fx-fold-0")?.classList.contains("is-folding"));
    await sleep(900);
    if (!folding || (await p.evaluate(() => !!document.querySelector("#cat-fx-fold-0")))) {
      fail(`effects: fold did not fold the deleted row away (folding ${folding})`);
    }
    await p.click("#cat-fx-fold-2 button");
    await sleep(1400);
    const back = await p.evaluate(() => {
      const el = document.querySelector<HTMLElement>("#cat-fx-fold-2")!;
      return { hidden: el.hidden, height: el.offsetHeight };
    });
    if (back.hidden || back.height < 20) {
      fail(`effects: a failed delete did not bring its row back (${JSON.stringify(back)})`);
    }

    // Decode: a visually hidden copy reads the text while it plays; the markup comes back.
    await centre(p, "#cat-fx-decode");
    const markup = await p.evaluate(() => document.querySelector("#cat-fx-decode h3")!.innerHTML);
    await p.click("#cat-fx-decode .btn");
    await sleep(120);
    const mid = await p.evaluate(() => {
      const h = document.querySelector("#cat-fx-decode h3")!;
      return {
        decoding: h.classList.contains("is-decoding"),
        reading: h.querySelector(".effect-decode__text")?.textContent,
        hidden: h.querySelector(".effect-decode__show")?.getAttribute("aria-hidden"),
      };
    });
    await sleep(1600);
    const settled = await p.evaluate(() => document.querySelector("#cat-fx-decode h3")!.innerHTML);
    if (
      !mid.decoding || mid.reading !== "Ship faster with fewer meetings" || mid.hidden !== "true" || settled !== markup
    ) {
      fail(`effects: decode (${JSON.stringify({ mid, settled, markup })})`);
    }

    // Theme wipe: a View Transition flips the theme and tidies up.
    await centre(p, "#cat-fx-wipe");
    const was = await p.evaluate(() => document.documentElement.dataset.theme ?? "");
    await p.click("#cat-fx-wipe");
    await sleep(60);
    const during = await p.evaluate(() => document.documentElement.classList.contains("theme-wiping"));
    await sleep(800);
    const now = await p.evaluate(() => ({
      theme: document.documentElement.dataset.theme,
      wiping: document.documentElement.classList.contains("theme-wiping"),
    }));
    if (!during || now.wiping || now.theme === was || !now.theme) {
      fail(`effects: the theme wipe (${JSON.stringify({ was, during, now })})`);
    }
    await p.close();
  }

  if (group === "feedback") {
    const p = await open("status-mark");
    await centre(p, "#cat-marks");
    await sleep(100);
    const drawing = await p.evaluate(() =>
      [...document.querySelectorAll("#cat-marks .status-mark")].every((m) => m.classList.contains("is-drawing"))
    );
    await sleep(1300);
    const done = await p.evaluate(() =>
      [...document.querySelectorAll("#cat-marks :is(.status-mark__ring, .status-mark__glyph)")].map((el) =>
        getComputedStyle(el).strokeDashoffset
      )
    );
    if (!drawing || done.some((o) => o !== "0px")) {
      fail(`status-mark: the marks did not draw to completion (${JSON.stringify({ drawing, done })})`);
    }
    const still = await p.evaluate(() => {
      const m = document.querySelector("#cat-marks-sizes .status-mark:last-of-type")!;
      return {
        attr: m.hasAttribute("data-status-mark"),
        off: getComputedStyle(m.querySelector(".status-mark__glyph")!).strokeDashoffset,
      };
    });
    if (still.attr || still.off !== "0px") {
      fail(`status-mark: draw: false is not simply drawn (${JSON.stringify(still)})`);
    }
    await p.close();
  }

  if (group === "marketing") {
    for (const width of [1280, 375]) {
      const p = await open("carousel", width);
      await centre(p, "#cat-carousel-depth");
      await sleep(200);
      const read = () =>
        p.evaluate(() => {
          const root = document.querySelector("#cat-carousel-depth")!;
          const ps = [...root.querySelectorAll<HTMLElement>("[data-carousel-slide]")].map((s) =>
            Number(s.style.getPropertyValue("--carousel-p"))
          );
          return {
            ps,
            active: Number(root.querySelector("[data-carousel-to][aria-current]")?.getAttribute("data-carousel-to")),
          };
        });
      const first = await read();
      await p.click("#cat-carousel-depth [data-carousel-next]");
      await sleep(800);
      const second = await read();
      const overflow = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
      if (Math.abs(first.ps[0]) > 0.05 || first.active !== 0) {
        fail(`carousel (${width}): depth's first slide is not centred (${JSON.stringify(first)})`);
      }
      if (Math.abs(second.ps[1]) > 0.05 || second.active !== 1 || !(second.ps[0] < -0.9)) {
        fail(`carousel (${width}): Next did not centre the second slide (${JSON.stringify(second)})`);
      }
      if (overflow) fail(`carousel (${width}): the depth case widens the page`);
      // Coverflow: the middle slide sharp and in front, its neighbours blurred; "tilt" and "overlap" pull them
      // in behind it (and "tilt" turns them), "side" leaves them side by side.
      for (const look of ["tilt", "overlap", "side"]) {
        const flow = await p.evaluate((id) => {
          const root = document.querySelector(id)!;
          root.scrollIntoView({ block: "center", behavior: "instant" });
          const slides = [...root.querySelectorAll<HTMLElement>("[data-carousel-slide]")];
          const look = (s: HTMLElement) => {
            const cs = getComputedStyle(s.firstElementChild!);
            return { filter: cs.filter, transform: cs.transform, z: Number(getComputedStyle(s).zIndex) };
          };
          const gap = slides[1].offsetLeft - slides[0].offsetLeft;
          const box0 = slides[0].firstElementChild!.getBoundingClientRect();
          const box1 = slides[1].firstElementChild!.getBoundingClientRect();
          return { a: look(slides[0]), b: look(slides[1]), c: look(slides[2]), gap, shown: box1.left - box0.left };
        }, `#cat-carousel-cover-${look}`);
        await sleep(100);
        const tucked = flow.shown < flow.gap * 0.8;
        const turned = flow.b.transform.startsWith("matrix3d");
        const ok = /blur\(0px\)/.test(flow.a.filter) && /blur\([1-9]/.test(flow.b.filter) &&
          flow.a.z > flow.b.z && flow.b.z > flow.c.z &&
          tucked === (look !== "side") && turned === (look === "tilt");
        if (!ok) fail(`carousel (${width}): coverflow "${look}" (${JSON.stringify(flow)})`);
      }
      await p.close();
    }
  }
}

/**
 * Round 4 effects: the clip-path indicator on Tabs and Segmented, shimmer,
 * border beam and dock magnification (effectAttrs), and Reveal's clip.
 */
export async function effectsRound4(group: string): Promise<void> {
  const open = async (name: string, opts: { width?: number; scheme?: string; reduced?: boolean } = {}) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([
      { name: "prefers-color-scheme", value: opts.scheme ?? "light" },
      { name: "prefers-reduced-motion", value: opts.reduced ? "reduce" : "no-preference" },
    ]);
    await p.setViewport({ width: opts.width ?? 1280, height: 900 });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (round 4): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };
  // The clip's box in page coordinates against the item it should frame:
  // the real selected tab / checked label, and the copy's own item.
  type ClipRead = {
    ready: boolean;
    visible: boolean;
    running: number;
    clipBox: number[];
    real: number[];
    copyItem: number[];
    aligned: boolean;
    realColor: string;
    restColor: string;
    copyColor: string;
  };
  const readClip = (p: Page, rootSel: string, realSel: string, copySel: string, restSel: string) =>
    p.evaluate(
      (rootSel, realSel, copySel, restSel): ClipRead => {
        const host = document.querySelector<HTMLElement>(rootSel)!;
        const copy = host.querySelector<HTMLElement>(copySel)!;
        const realItems = [...host.querySelectorAll<HTMLElement>(realSel)];
        const selected = host.querySelector<HTMLElement>(
          `${realSel}[aria-selected="true"], ${realSel}[aria-current="page"], .segmented__input:checked + .segmented__label`,
        )!;
        const box = (r: DOMRect) => [r.left, r.top, r.right, r.bottom].map((n) => Math.round(n * 10) / 10);
        const c = copy.getBoundingClientRect();
        const cs = getComputedStyle(copy);
        const v = (n: string) => parseFloat(cs.getPropertyValue(n)) || 0;
        const index = realItems.indexOf(selected);
        const copyItems = [...copy.children] as HTMLElement[];
        const aligned = realItems.every((el, i) => {
          const a = el.getBoundingClientRect();
          const b = copyItems[i]?.getBoundingClientRect();
          return b && Math.abs(a.left - b.left) < 0.6 && Math.abs(a.top - b.top) < 0.6 &&
            Math.abs(a.width - b.width) < 0.6 && Math.abs(a.height - b.height) < 0.6;
        });
        return {
          ready: copy.hasAttribute("data-clip-ready"),
          visible: cs.visibility === "visible" && cs.display !== "none",
          running: copy.getAnimations().filter((a) => a.playState === "running").length,
          clipBox: box(
            new DOMRect(
              c.left + v("--clip-left"),
              c.top + v("--clip-top"),
              c.width - v("--clip-left") - v("--clip-right"),
              c.height - v("--clip-top") - v("--clip-bottom"),
            ),
          ),
          real: box(selected.getBoundingClientRect()),
          copyItem: box(copyItems[index].getBoundingClientRect()),
          aligned,
          realColor: getComputedStyle(selected).color,
          restColor: getComputedStyle(host.querySelector<HTMLElement>(restSel)!).color,
          copyColor: getComputedStyle(copyItems[index]).color,
        };
      },
      rootSel,
      realSel,
      copySel,
      restSel,
    );
  const near = (a: number[], b: number[]) => a.every((n, i) => Math.abs(n - b[i]) < 1);

  if (group === "cards") {
    const p = await open("tabs");
    const pills = (): Promise<ClipRead> =>
      readClip(p, "#cat-tabs-clip-pills", ":scope > .tabs__list > .tabs__tab", ".tabs__clip", "#tab-cp-billing");
    await p.$eval("#cat-tabs-clip-pills", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    const first = await pills();
    check(
      first.ready && first.visible && first.aligned && near(first.clipBox, first.real) &&
        first.realColor === first.restColor && first.copyColor !== first.restColor,
      `tabs: the clip copy is placed over the selected pill, aligned item for item, the real tab resting under it (${
        JSON.stringify(first)
      })`,
    );
    check(
      await p.$eval(
        "#cat-tabs-clip-pills .tabs__clip",
        (el) =>
          el.getAttribute("aria-hidden") === "true" && (el as HTMLElement).inert &&
          !el.querySelector("[id], button, a, [tabindex]") && getComputedStyle(el).pointerEvents === "none",
      ),
      "tabs: the clip copy is not hidden, inert and id-free",
    );
    // A click slides the clip...
    await p.click("#tab-cp-team");
    const sliding = await pills();
    await pause(400);
    const slid = await pills();
    check(
      sliding.running > 0 && slid.running === 0 && near(slid.clipBox, slid.real) && near(slid.copyItem, slid.real),
      `tabs: a click slides the clip to the picked tab (${JSON.stringify({ sliding, slid })})`,
    );
    // ...a key jumps it: no transition runs at all.
    await p.keyboard.press("ArrowRight");
    const keyed = await pills();
    await p.keyboard.press("Home");
    const home = await pills();
    check(
      keyed.running === 0 && near(keyed.clipBox, keyed.real) && home.running === 0 && near(home.clipBox, home.real) &&
        (await p.$eval("#tab-cp-general", (el) => el.getAttribute("aria-selected"))) === "true",
      `tabs: the arrow keys and Home move the clip at once, never sliding (${JSON.stringify({ keyed, home })})`,
    );
    // Underline, vertical, right to left and TabLinks frame their tab too.
    await p.click("#tab-cu-audit");
    await p.click("#tab-cv-team");
    await p.click("#tab-cr-general");
    await pause(400);
    const under = await readClip(
      p,
      "#cat-tabs-clip",
      ":scope > .tabs__list > .tabs__tab",
      ".tabs__clip",
      "#tab-cu-general",
    );
    const vert = await readClip(
      p,
      "#cat-tabs-clip-v",
      ":scope > .tabs__list > .tabs__tab",
      ".tabs__clip",
      "#tab-cv-general",
    );
    const rtl = await readClip(
      p,
      "#cat-tabs-clip-rtl",
      ":scope > .tabs__list > .tabs__tab",
      ".tabs__clip",
      "#tab-cr-billing",
    );
    const links = await readClip(
      p,
      "#cat-tablinks-clip",
      ":scope > .tabs__list > .tabs__tab",
      ".tabs__clip",
      "#cat-tablinks-clip .tabs__tab",
    );
    for (const [name, r] of Object.entries({ under, vert, rtl, links })) {
      check(
        r.ready && r.aligned && near(r.clipBox, r.real),
        `tabs: the ${name} clip does not frame its selected tab (${JSON.stringify(r)})`,
      );
    }
    check(
      rtl.real[0] > (await p.$eval("#tab-cr-billing", (el) => el.getBoundingClientRect().left)),
      "tabs: right to left, the first tab is not on the right",
    );
    // A resize re-measures, and does not slide: below 768 the vertical list
    // turns into a strip, so its selected tab moves.
    await p.setViewport({ width: 700, height: 900 });
    await p.$eval("#cat-tabs-clip-v", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await pause(60);
    const resized = await readClip(
      p,
      "#cat-tabs-clip-v",
      ":scope > .tabs__list > .tabs__tab",
      ".tabs__clip",
      "#tab-cv-general",
    );
    check(
      resized.running === 0 && resized.aligned && near(resized.clipBox, resized.real) &&
        Math.abs(resized.real[1] - vert.real[1]) > 4,
      `tabs: after a resize the clip is not on the selected tab, or slid there (${JSON.stringify({ resized, vert })})`,
    );
    // Forced colours: the copy goes, the real selected pill shows its state.
    await p.emulateMediaFeatures([{ name: "forced-colors", value: "active" }]);
    await pause(400); // the tab's own colour transition runs into the forced colours
    const forced = await p.evaluate(() => ({
      copy: getComputedStyle(document.querySelector("#cat-tabs-clip-pills .tabs__clip")!).display,
      bg: getComputedStyle(document.querySelector("#tab-cp-general")!).backgroundColor,
      rest: getComputedStyle(document.querySelector("#tab-cp-billing")!).backgroundColor,
    }));
    check(
      forced.copy === "none" && forced.bg !== forced.rest,
      `tabs: forced colours hide the copy and keep the selected pill's own state (${JSON.stringify(forced)})`,
    );
    await p.close();

    const still = await open("tabs", { reduced: true });
    await still.$eval("#cat-tabs-clip-pills", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await still.click("#tab-cp-audit");
    const calm = await readClip(
      still,
      "#cat-tabs-clip-pills",
      ":scope > .tabs__list > .tabs__tab",
      ".tabs__clip",
      "#tab-cp-general",
    );
    check(
      calm.running === 0 && near(calm.clipBox, calm.real),
      `tabs: under reduced motion the clip moves without sliding (${JSON.stringify(calm)})`,
    );
    await still.close();
  }

  if (group === "forms") {
    const read = (p: Page, id: string, rest: string) =>
      readClip(p, id, ":scope > .segmented__item > .segmented__label", ".segmented__clip", rest);
    for (const scheme of ["light", "dark"]) {
      const p = await open("segmented", { scheme });
      await p.$eval("#cat-seg-clip", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      const first = await read(p, "#cat-seg-clip", 'label[for="cat-seg-clip-0"]');
      const tokens = await p.evaluate(() => {
        const probe = document.createElement("span");
        document.body.append(probe);
        const tone = (v: string, prop: "color" | "backgroundColor") => {
          probe.style.setProperty(prop === "color" ? "color" : "background-color", `var(${v})`);
          return getComputedStyle(probe)[prop];
        };
        const out = { text: tone("--color-text", "color"), surface: tone("--color-surface", "backgroundColor") };
        probe.remove();
        return out;
      });
      const copyBg = await p.$eval("#cat-seg-clip .segmented__clip", (el) => getComputedStyle(el).backgroundColor);
      check(
        first.ready && first.visible && first.aligned && near(first.clipBox, first.real) &&
          first.realColor === first.restColor && first.copyColor === tokens.text && copyBg === tokens.surface,
        `segmented (${scheme}): the clip copy frames the checked label in the token colours (${
          JSON.stringify({ first, tokens, copyBg })
        })`,
      );
      if (scheme === "dark") {
        await p.close();
        continue;
      }
      check(
        await p.$eval(
          "#cat-seg-clip .segmented__clip",
          (el) =>
            el.getAttribute("aria-hidden") === "true" && (el as HTMLElement).inert &&
            !el.querySelector("input, [id], [for]"),
        ),
        "segmented: the clip copy holds a control, an id or a label reference",
      );
      await p.click('label[for="cat-seg-clip-2"]');
      const sliding = await read(p, "#cat-seg-clip", 'label[for="cat-seg-clip-0"]');
      const thumbMoving = await p.$eval(
        "#cat-seg-clip",
        (el) => el.getAnimations({ subtree: true }).filter((a) => a.playState === "running").length,
      );
      await pause(400);
      const slid = await read(p, "#cat-seg-clip", 'label[for="cat-seg-clip-0"]');
      const thumb = await p.$eval("#cat-seg-clip", (el) => ({
        x: (el as HTMLElement).style.getPropertyValue("--segmented-x"),
        w: parseFloat((el as HTMLElement).style.getPropertyValue("--segmented-w")),
      }));
      check(
        sliding.running > 0 && thumbMoving >= 2 && slid.running === 0 && near(slid.clipBox, slid.real) &&
          Math.abs(thumb.w - (slid.real[2] - slid.real[0])) < 1,
        `segmented: a click slides the clip and the thumb together onto the picked label (${
          JSON.stringify({ sliding, thumbMoving, slid, thumb })
        })`,
      );
      await p.focus("#cat-seg-clip-2");
      await p.keyboard.press("ArrowRight");
      const keyed = await read(p, "#cat-seg-clip", 'label[for="cat-seg-clip-0"]');
      const keyedAll = await p.$eval(
        "#cat-seg-clip",
        (el) => el.getAnimations({ subtree: true }).filter((a) => a.playState === "running").length,
      );
      const value = await p.$eval(
        "#cat-seg-clip .segmented__input:checked",
        (el) => `${(el as HTMLInputElement).name}=${(el as HTMLInputElement).value}`,
      );
      check(
        keyed.running === 0 && keyedAll === 0 && near(keyed.clipBox, keyed.real) && value === "seg-clip=year",
        `segmented: an arrow key moves the check and the clip at once, the radio carrying the value (${
          JSON.stringify({ keyed, keyedAll, value })
        })`,
      );
      await p.click('#cat-seg-clip-rtl label[for="cat-seg-clip-rtl-2"]');
      await pause(400);
      const rtl = await read(p, "#cat-seg-clip-rtl", 'label[for="cat-seg-clip-rtl-0"]');
      const sm = await read(p, "#cat-seg-clip-sm", 'label[for="cat-seg-clip-sm-0"]');
      check(
        rtl.aligned && near(rtl.clipBox, rtl.real) && sm.aligned && near(sm.clipBox, sm.real),
        `segmented: right to left and small, the clip frames the checked label (${JSON.stringify({ rtl, sm })})`,
      );
      await p.emulateMediaFeatures([{ name: "forced-colors", value: "active" }]);
      await pause(400); // the label's own colour transition runs into the forced colours
      const forced = await p.evaluate(() => ({
        copy: getComputedStyle(document.querySelector("#cat-seg-clip .segmented__clip")!).display,
        bg: getComputedStyle(document.querySelector('label[for="cat-seg-clip-3"]')!).backgroundColor,
        rest: getComputedStyle(document.querySelector('label[for="cat-seg-clip-0"]')!).backgroundColor,
      }));
      check(
        forced.copy === "none" && forced.bg !== forced.rest,
        `segmented: forced colours hide the copy and keep the checked label's highlight (${JSON.stringify(forced)})`,
      );
      await p.close();
    }
  }

  if (group === "actions") {
    const p = await open("effects");
    // Shimmer: running where asked, plain text where a "busy" one is idle.
    const shimmer = await p.evaluate(() => {
      const anim = (id: string) =>
        document.getElementById(id)!.getAnimations().filter((a) =>
          (a as CSSAnimation).animationName === "effect-shimmer" && a.playState === "running"
        ).length;
      const probe = document.createElement("span");
      document.body.append(probe);
      const resolve = (v: string) => {
        probe.style.color = `var(${v})`;
        return getComputedStyle(probe).color;
      };
      const t = { text: resolve("--color-text"), muted: resolve("--color-text-muted") };
      probe.remove();
      return {
        on: anim("cat-fx-shimmer"),
        busy: anim("cat-fx-shimmer-busy"),
        idle: anim("cat-fx-shimmer-idle"),
        idleColor: getComputedStyle(document.getElementById("cat-fx-shimmer-idle")!).color,
        clip: getComputedStyle(document.getElementById("cat-fx-shimmer")!).backgroundClip,
        ...t,
      };
    });
    check(
      shimmer.on === 1 && shimmer.busy === 1 && shimmer.idle === 0 && shimmer.clip === "text" &&
        shimmer.idleColor === shimmer.text,
      `effects: shimmer runs on its text, and a "busy" one only inside aria-busy (${JSON.stringify(shimmer)})`,
    );
    // The resting colour clears 4.5:1 on surface and canvas, light and dark.
    for (const scheme of ["light", "dark"]) {
      await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: scheme }]);
      const ratios = await p.evaluate(() => {
        const probe = document.createElement("span");
        document.body.append(probe);
        const rgb = (v: string) => {
          probe.style.color = `var(${v})`;
          return getComputedStyle(probe).color.match(/[\d.]+/g)!.slice(0, 3).map(Number);
        };
        const lum = (c: number[]) => {
          const [r, g, b] = c.map((x) => {
            const s = x / 255;
            return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
          });
          return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        const ratio = (a: number[], b: number[]) => {
          const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
          return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100;
        };
        const host = document.getElementById("cat-fx-shimmer")!;
        const rest = getComputedStyle(host).getPropertyValue("--shimmer-rest").trim();
        const out = {
          rest,
          surface: ratio(rgb("--color-text-muted"), rgb("--color-surface")),
          canvas: ratio(rgb("--color-text-muted"), rgb("--color-canvas")),
        };
        probe.remove();
        return out;
      });
      check(
        ratios.rest !== "" && ratios.surface >= 4.5 && ratios.canvas >= 4.5,
        `effects: shimmer's resting text is under 4.5:1 in ${scheme} (${JSON.stringify(ratios)})`,
      );
    }
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);

    // Beam: a turning light that only paints.
    const beam = await p.evaluate(async () => {
      const host = document.getElementById("cat-fx-beam")!;
      const layer = host.querySelector<HTMLElement>(":scope > .effect-beam");
      const before = host.getBoundingClientRect();
      const angle = () => parseFloat(getComputedStyle(layer!).getPropertyValue("--beam-angle"));
      const a = layer ? angle() : NaN;
      await new Promise((r) => setTimeout(r, 300));
      const b = layer ? angle() : NaN;
      if (layer) layer.style.display = "none";
      const without = host.getBoundingClientRect();
      if (layer) layer.style.display = "";
      return {
        has: host.classList.contains("has-beam"),
        running: layer?.getAnimations().filter((x) => x.playState === "running").length ?? 0,
        position: layer ? getComputedStyle(layer).position : "",
        turned: Math.abs(b - a),
        same: before.width === without.width && before.height === without.height,
        sibling: host.nextElementSibling?.getBoundingClientRect().left,
      };
    });
    check(
      beam.has && beam.running === 1 && beam.position === "absolute" && beam.turned > 5 && beam.same,
      `effects: the beam turns round the border without changing the layout (${JSON.stringify(beam)})`,
    );

    // Dock: the item under the pointer grows most, its neighbours make room.
    const items = async () =>
      await p.$$eval("#cat-fx-dock > li", (list) =>
        list.map((el) => {
          const cs = getComputedStyle(el);
          return { scale: parseFloat(cs.scale) || 1, shift: parseFloat(cs.translate) || 0 };
        }));
    await p.$eval("#cat-fx-dock", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    const centres = await p.$$eval("#cat-fx-dock > li", (list) =>
      list.map((el) => {
        const r = el.getBoundingClientRect();
        return [r.left + r.width / 2, r.top + r.height / 2];
      }));
    await p.mouse.move(centres[3][0], centres[3][1] + 160);
    await p.mouse.move(centres[3][0] - 8, centres[3][1], { steps: 6 });
    await p.mouse.move(centres[3][0], centres[3][1], { steps: 3 });
    await pause(300);
    const grown = await items();
    const spread = await p.$eval(
      "#cat-fx-dock",
      (el) => parseFloat((el as HTMLElement).style.getPropertyValue("--dock-spread")),
    );
    check(
      grown[3].scale > 1.6 && grown[3].scale <= 1.75 && grown[2].scale < grown[3].scale &&
        grown[0].scale < 1.1 && grown[0].shift < -5 && grown[6].shift > 5 && Math.abs(grown[3].shift) < 4 &&
        spread > 10,
      `effects: the dock does not magnify by the pointer's distance or make room (${
        JSON.stringify({ grown, spread })
      })`,
    );
    await p.mouse.move(centres[3][0], centres[3][1] + 200, { steps: 3 });
    await pause(400);
    const settled = await items();
    check(
      settled.every((i) => i.scale === 1 && i.shift === 0),
      `effects: the dock does not settle back when the pointer leaves (${JSON.stringify(settled)})`,
    );
    // Keyboard focus shows the tip and grows nothing.
    await p.focus("#cat-fx-dock > li:nth-child(2) a");
    await p.keyboard.press("Tab");
    await pause(200);
    const focused = await p.evaluate(() => ({
      tip: document.getElementById("ui-tip")?.classList.contains("is-open") &&
        document.getElementById("ui-tip")?.textContent,
      scales: [...document.querySelectorAll("#cat-fx-dock > li")].map((el) => getComputedStyle(el).scale),
    }));
    check(
      focused.tip === "Analytics" && focused.scales.every((s) => s === "none" || s === "1"),
      `effects: keyboard focus on a dock item shows its tip without magnifying (${JSON.stringify(focused)})`,
    );
    // A touch pointer moves nothing (the same events with pointerType "mouse"
    // do: the control proves the dispatch reaches the dock).
    const poke = (type: string) =>
      p.evaluate(async (type) => {
        const dock = document.getElementById("cat-fx-dock")!;
        dock.dispatchEvent(new PointerEvent("pointerleave", { pointerType: "mouse" }));
        await new Promise((r) => setTimeout(r, 300));
        const li = dock.children[3] as HTMLElement;
        const r = li.getBoundingClientRect();
        const at = { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, pointerType: type };
        dock.dispatchEvent(new PointerEvent("pointerenter", at));
        li.dispatchEvent(new PointerEvent("pointermove", { ...at, bubbles: true }));
        await new Promise((r) => setTimeout(r, 300));
        return [...dock.children].map((el) => (el as HTMLElement).style.scale || "1");
      }, type);
    const touched = await poke("touch");
    const moused = await poke("mouse");
    check(
      touched.every((s) => s === "1") && Number(moused[3]) > 1.5,
      `effects: a touch grows the dock, or the control did not (${JSON.stringify({ touched, moused })})`,
    );
    await p.close();

    // Reduced motion: still shimmer text, a still beam, a still dock.
    const r = await open("effects", { reduced: true });
    await r.$eval("#cat-fx-dock", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    const box = await r.$eval("#cat-fx-dock > li:nth-child(4)", (el) => {
      const b = el.getBoundingClientRect();
      return [b.left + b.width / 2, b.top + b.height / 2];
    });
    await r.mouse.move(box[0], box[1] + 160);
    await r.mouse.move(box[0], box[1], { steps: 5 });
    await pause(200);
    const calm = await r.evaluate(() => {
      const shimmer = document.getElementById("cat-fx-shimmer")!;
      const layer = document.querySelector("#cat-fx-beam > .effect-beam");
      return {
        shimmer: shimmer.getAnimations().length,
        shimmerColor: getComputedStyle(shimmer).color,
        beam: layer?.getAnimations().length ?? -1,
        dock: [...document.querySelectorAll("#cat-fx-dock > li")].map((el) => getComputedStyle(el).scale),
      };
    });
    check(
      calm.shimmer === 0 && calm.shimmerColor !== "rgba(0, 0, 0, 0)" && calm.beam === 0 &&
        calm.dock.every((s) => s === "none" || s === "1"),
      `effects: under reduced motion shimmer, beam and dock stand still (${JSON.stringify(calm)})`,
    );
    await r.close();

    // No registered angle (a browser without @property): an accent border, no layer.
    const old = await browser.newPage();
    await old.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await old.evaluateOnNewDocument(() => {
      // deno-lint-ignore no-explicit-any
      (CSS as any).registerProperty = undefined;
    });
    await old.goto(`file://${root}/${fileOf("effects")}`, { waitUntil: "networkidle0", timeout: 30000 });
    const fallback = await old.evaluate(() => {
      // A kit Card: the harness's own unlayered .cat-plan border would rightly win.
      const host = document.getElementById("cat-fx-beam-fast")!;
      const probe = document.createElement("span");
      document.body.append(probe);
      probe.style.color = "var(--color-accent)";
      const accent = getComputedStyle(probe).color;
      probe.remove();
      return {
        layer: !!host.querySelector(".effect-beam"),
        has: host.classList.contains("has-beam"),
        border: getComputedStyle(host).borderTopColor,
        accent,
      };
    });
    check(
      !fallback.layer && !fallback.has && fallback.border === fallback.accent,
      `effects: without a registrable angle the beam is not an accent border (${JSON.stringify(fallback)})`,
    );
    await old.close();
  }

  if (group === "marketing") {
    const p = await open("reveal");
    const state = (id: string) =>
      p.$eval(id, (el) => ({
        revealed: el.classList.contains("is-revealed"),
        opacity: getComputedStyle(el).opacity,
        clip: getComputedStyle(el).clipPath,
        anims: el.getAnimations({ subtree: true }).filter((a) => a.playState === "running").map((a) =>
          (a as CSSAnimation).animationName
        ),
      }));
    const waiting = await state("#cat-reveal-clip-left");
    await p.$eval("#cat-reveal-clip-left", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await pause(160);
    const playing = await state("#cat-reveal-clip-left");
    await pause(1100);
    const done = await state("#cat-reveal-clip-left");
    check(
      !waiting.revealed && waiting.opacity === "0" && playing.revealed && playing.clip.startsWith("inset(") &&
        playing.anims.includes("reveal-clip") && playing.anims.includes("reveal-clip-media") &&
        done.clip === "none" && done.opacity === "1" && done.anims.length === 0,
      `reveal: a clip block uncovers as it scrolls in and keeps no clip after (${
        JSON.stringify({ waiting, playing, done })
      })`,
    );
    await p.close();

    // A jump past a block that never crossed the viewport reveals it.
    const j = await open("reveal");
    await j.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
    await pause(400);
    const jumped = await j.$$eval(
      "#cat-reveal-clip-right, #cat-reveal-clip-center",
      (list) => list.map((el) => [el.getBoundingClientRect().top < 0, el.classList.contains("is-revealed")]),
    );
    check(
      jumped.every(([above, revealed]) => above && revealed),
      `reveal: clip blocks jumped past are not revealed (${JSON.stringify(jumped)})`,
    );
    await j.close();

    const r = await open("reveal", { reduced: true });
    const calm = await r.$$eval('[data-reveal="clip"]', (list) =>
      list.map((el) => ({
        clip: getComputedStyle(el).clipPath,
        opacity: getComputedStyle(el).opacity,
        anims: el.getAnimations({ subtree: true }).length,
      })));
    check(
      calm.length >= 8 && calm.every((c) => c.clip === "none" && c.opacity === "1" && c.anims === 0),
      `reveal: under reduced motion clip blocks are simply shown (${JSON.stringify(calm)})`,
    );
    await r.close();
  }
}

/**
 * Round 4 gestures (2026-12-18): PullRefresh and CardStack, driven for
 * real — mouse drags, CDP touches on a touch-enabled page, the keyboard
 * and the buttons — with the posted fields, the event details, reduced
 * motion and a 375px page checked.
 */
export async function gesturesRound4(group: string): Promise<void> {
  if (group !== "data") return;
  type Opts = { width?: number; touch?: boolean; reduced?: boolean };
  const open = async (name: string, opts: Opts = {}) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([
      { name: "prefers-color-scheme", value: "light" },
      { name: "prefers-reduced-motion", value: opts.reduced ? "reduce" : "no-preference" },
    ]);
    await p.setViewport({
      width: opts.width ?? 1280,
      height: 900,
      hasTouch: !!opts.touch,
      isMobile: !!opts.touch,
    });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (gestures): pageerror: ${e}`));
    p.on("console", (m) => {
      if ((m.type() === "error" || m.type() === "warn") && !isNetworkNoise(m)) {
        fail(`${fileOf(name)} (gestures): console.${m.type()}: ${m.text()}`);
      }
    });
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };
  const block = async (name: string, run: () => Promise<void>) => {
    try {
      await run();
    } catch (error) {
      fail(`data: ${name} could not be driven: ${error instanceof Error ? error.message.split("\n")[0] : error}`);
    }
  };
  const center = async (p: Page, selector: string) => {
    await p.$eval(selector, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    const box = (await (await p.$(selector))!.boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + box.height / 2, top: box.y, width: box.width, height: box.height };
  };
  /** A mouse drag in `steps` moves, `gap` ms apart; `hold` ms of stillness before letting go. */
  const mouseDrag = async (
    p: Page,
    from: { x: number; y: number },
    dx: number,
    dy: number,
    o: { steps?: number; gap?: number; hold?: number; midway?: () => Promise<unknown> } = {},
  ) => {
    const steps = o.steps ?? 12;
    await p.mouse.move(from.x, from.y);
    await p.mouse.down();
    for (let i = 1; i <= steps; i++) {
      await p.mouse.move(from.x + (dx * i) / steps, from.y + (dy * i) / steps);
      if (o.gap) await pause(o.gap);
    }
    await o.midway?.();
    if (o.hold) await pause(o.hold);
    await p.mouse.up();
  };
  const touchDrag = async (
    p: Page,
    from: { x: number; y: number },
    dx: number,
    dy: number,
    o: { steps?: number; midway?: () => Promise<unknown> } = {},
  ) => {
    const steps = o.steps ?? 12;
    await p.touchscreen.touchStart(from.x, from.y);
    for (let i = 1; i <= steps; i++) {
      await p.touchscreen.touchMove(from.x + (dx * i) / steps, from.y + (dy * i) / steps);
    }
    await o.midway?.();
    await p.touchscreen.touchEnd();
  };

  /* ------------------------------------------------- PullRefresh */
  const pr = (p: Page, id: string) =>
    p.$eval(`#${id}`, (el) => {
      const content = el.querySelector<HTMLElement>(".pull-refresh__content")!;
      const cue = el.querySelector<HTMLElement>(".pull-refresh__cue")!;
      const spinner = el.querySelector<HTMLElement>(".pull-refresh__spinner")!;
      return {
        state: el.getAttribute("data-pull-refresh-state"),
        y: parseFloat((el as HTMLElement).style.getPropertyValue("--pull-refresh-y")) || 0,
        translate: getComputedStyle(content).translate,
        cueOpacity: Number(getComputedStyle(cue).opacity),
        spinner: getComputedStyle(spinner).display !== "none",
        text: el.querySelector("[data-pull-refresh-text]")!.textContent,
        status: [...document.querySelectorAll("[data-ui-announcer]")].map((e) => e.textContent).join(""),
        first: (content.querySelector("li")?.textContent ?? "").replace(/\s+/g, " ").trim(),
        scrollTop: el.querySelector<HTMLElement>(".pull-refresh__viewport")!.scrollTop,
      };
    });
  type PRState = Awaited<ReturnType<typeof pr>>;
  const vp = "#cat-pull-inbox .pull-refresh__viewport";

  await block("PullRefresh with a mouse", async () => {
    const p = await open("pull-refresh");
    await p.evaluate(() => {
      const w = window as unknown as { requests: number };
      w.requests = 0;
      document.querySelector("#cat-pull-inbox")!.addEventListener("rapid:request", () => w.requests++);
    });
    const c = await center(p, vp);
    const start = { x: c.x, y: c.top + 24 };
    // The resisting curve: the second 80px of finger travel moves the content less than the first.
    const at: number[] = [];
    const before = await pr(p, "cat-pull-inbox");
    await p.mouse.move(start.x, start.y);
    await p.mouse.down();
    for (let i = 1; i <= 8; i++) await p.mouse.move(start.x, start.y + i * 10);
    at.push((await pr(p, "cat-pull-inbox")).y);
    for (let i = 9; i <= 16; i++) await p.mouse.move(start.x, start.y + i * 10);
    const armed = await pr(p, "cat-pull-inbox");
    at.push(armed.y);
    for (let i = 17; i <= 40; i++) await p.mouse.move(start.x, start.y + i * 10);
    at.push((await pr(p, "cat-pull-inbox")).y);
    await p.mouse.up();
    await pause(120);
    const holding = await pr(p, "cat-pull-inbox");
    await pause(1300);
    const after = await pr(p, "cat-pull-inbox");
    const requests = await p.evaluate(() => (window as unknown as { requests: number }).requests);
    check(
      before.first.startsWith("Acme") && after.first.startsWith("New") && armed.state === "armed" &&
        armed.text === "Release to refresh" &&
        at[1] - at[0] < at[0] && at[2] < 2 * 64 && at[2] > at[1] && holding.state === "refreshing" &&
        holding.spinner && holding.text === "Refreshing…" && holding.y > 0 && after.state === "idle" &&
        after.y === 0 && after.status === "Updated" && requests === 1,
      `pull-refresh: a mouse pull past the line refreshes through rapid.swap, on a resisting curve, holding a spinner (${
        JSON.stringify({ before, at, armed, holding, after, requests })
      })`,
    );

    // Short of the line: back to rest, no request.
    await mouseDrag(p, start, 0, 60, { steps: 6 });
    await pause(400);
    const short = await pr(p, "cat-pull-inbox");
    const shortRequests = await p.evaluate(() => (window as unknown as { requests: number }).requests);
    check(
      short.state === "idle" && short.y === 0 && shortRequests === 1,
      `pull-refresh: a short pull settles back without a request (${JSON.stringify({ short, shortRequests })})`,
    );

    // Not at the top: a downward drag is the page's, never a pull.
    await p.$eval(vp, (el) => (el.scrollTop = 60));
    let notTop = {} as PRState;
    await mouseDrag(p, start, 0, 200, { midway: async () => (notTop = await pr(p, "cat-pull-inbox")) });
    await pause(300);
    const notTopRequests = await p.evaluate(() => (window as unknown as { requests: number }).requests);
    check(
      notTop.state === "idle" && notTop.y === 0 && notTopRequests === 1,
      `pull-refresh: a drag while scrolled down pulled (${JSON.stringify({ notTop, notTopRequests })})`,
    );
    await p.$eval(vp, (el) => (el.scrollTop = 0));

    // A sideways drag is not a pull either.
    let side = {} as PRState;
    await mouseDrag(p, start, 120, 30, { midway: async () => (side = await pr(p, "cat-pull-inbox")) });
    check(side.state === "idle", `pull-refresh: a sideways drag started a pull (${JSON.stringify(side)})`);

    // The keyboard path: Tab to Refresh, Enter.
    await p.focus("#cat-pull-inbox [data-pull-refresh-button]");
    await p.keyboard.press("Enter");
    await pause(80);
    const key = await pr(p, "cat-pull-inbox");
    await pause(1300);
    const keyAfter = await pr(p, "cat-pull-inbox");
    check(
      key.state === "refreshing" && keyAfter.status === "Updated" && keyAfter.state === "idle",
      `pull-refresh: Enter on Refresh refreshes and announces (${JSON.stringify({ key, keyAfter })})`,
    );

    // The external button, with the case's own words.
    await p.click('[data-pull-refresh-for="#cat-pull-external"]');
    await pause(80);
    const ext = await pr(p, "cat-pull-external");
    await pause(1300);
    const extAfter = await pr(p, "cat-pull-external");
    check(
      ext.state === "refreshing" && ext.text === "Fetching…" && extAfter.status === "All caught up",
      `pull-refresh: a PullRefreshButton elsewhere refreshes its region (${JSON.stringify({ ext, extAfter })})`,
    );
    await p.close();
  });

  await block("PullRefresh without the runtime", async () => {
    const p = await open("pull-refresh");
    // The event: a page that refreshes itself and calls done().
    await p.evaluate(() => {
      const w = window as unknown as { seen: string[]; marker: number };
      w.seen = [];
      w.marker = 42;
      const answer = (event: Event) => {
        const detail = (event as CustomEvent).detail;
        w.seen.push(`${(event.target as HTMLElement).id}>${detail.target.id}`);
        event.preventDefault();
        setTimeout(() => detail.done(), 300);
      };
      document.addEventListener("pull-refresh:refresh", answer, { once: true });
    });
    const c = await center(p, "#cat-pull-event .pull-refresh__viewport");
    await mouseDrag(p, { x: c.x, y: c.top + 24 }, 0, 220, { steps: 16 });
    await pause(80);
    const during = await pr(p, "cat-pull-event");
    await pause(700);
    const done = await pr(p, "cat-pull-event");
    const seen = await p.evaluate(() => (window as unknown as { seen: string[] }).seen);
    check(
      during.state === "refreshing" && seen.join() === "cat-pull-event>cat-pull-event-content" &&
        done.status === "Updated" && done.state === "idle",
      `pull-refresh: without the runtime the pull-refresh:refresh event refreshes, done() settles it (${
        JSON.stringify({ during, done, seen })
      })`,
    );
    // Nobody answers: it settles back, and the page is not reloaded.
    const url = p.url();
    await p.click("#cat-pull-event [data-pull-refresh-button]");
    await pause(700);
    const unhandled = await pr(p, "cat-pull-event");
    const marker = await p.evaluate(() => (window as unknown as { marker?: number }).marker);
    check(
      unhandled.state === "idle" && marker === 42 && p.url() === url && unhandled.status !== "Updated",
      `pull-refresh: an unanswered refresh reloaded the page or claimed success (${
        JSON.stringify({ unhandled, marker })
      })`,
    );

    // rapid.refresh(target): the region a runtime swapped in re-fetches itself.
    await p.evaluate(() => {
      const w = window as unknown as { rapid: unknown; refreshed: string[] };
      w.refreshed = [];
      w.rapid = {
        refresh(target: HTMLElement) {
          w.refreshed.push(target.id);
          target.dispatchEvent(new CustomEvent("rapid:request", { bubbles: true }));
          return new Promise((resolve) =>
            setTimeout(() => {
              target.dispatchEvent(new CustomEvent("rapid:error", { bubbles: true, detail: { status: 500 } }));
              resolve(false);
            }, 300)
          );
        },
      };
    });
    await p.click("#cat-pull-event [data-pull-refresh-button]");
    await pause(700);
    const failed = await pr(p, "cat-pull-event");
    const refreshed = await p.evaluate(() => (window as unknown as { refreshed: string[] }).refreshed);
    check(
      refreshed.join() === "cat-pull-event-content" && failed.status.includes("Could not refresh. Try again.") &&
        failed.state === "failed",
      `pull-refresh: rapid.refresh(target) runs on the content region and a rapid:error says so (${
        JSON.stringify({ refreshed, failed })
      })`,
    );
    // A region the runtime never swapped: refresh resolves false at once, the event takes over.
    await p.evaluate(() => {
      const w = window as unknown as { rapid: unknown; fell: number };
      w.fell = 0;
      w.rapid = { refresh: () => Promise.resolve(false) };
      document.addEventListener("pull-refresh:refresh", (e) => {
        w.fell++;
        e.preventDefault();
        (e as CustomEvent).detail.done();
      }, { once: true });
    });
    await p.click("#cat-pull-event [data-pull-refresh-button]");
    await pause(500);
    const fell = await p.evaluate(() => (window as unknown as { fell: number }).fell);
    check(fell === 1, `pull-refresh: rapid.refresh with nothing to re-fetch did not fall back to the event (${fell})`);
    await p.close();
  });

  await block("PullRefresh by touch", async () => {
    const p = await open("pull-refresh", { width: 390, touch: true });
    await p.evaluate(() => {
      const w = window as unknown as { blocked: boolean[] };
      w.blocked = [];
      // After ours (bubbling, on document): did the pull cancel the scroll?
      document.addEventListener("touchmove", (e) => w.blocked.push(e.defaultPrevented), { passive: true });
    });
    const c = await center(p, vp);
    const start = { x: c.x, y: c.top + 24 };
    let armed = {} as PRState;
    await touchDrag(p, start, 0, 220, { steps: 16, midway: async () => (armed = await pr(p, "cat-pull-inbox")) });
    await pause(100);
    const holding = await pr(p, "cat-pull-inbox");
    const pulled = await p.evaluate(() => (window as unknown as { blocked: boolean[] }).blocked.slice());
    await pause(1300);
    const after = await pr(p, "cat-pull-inbox");
    check(
      armed.state === "armed" && holding.state === "refreshing" && after.status === "Updated" &&
        pulled.some(Boolean),
      `pull-refresh: a finger pull past the line refreshes, cancelling the scroll while it pulls (${
        JSON.stringify({ armed, holding, after, pulled })
      })`,
    );
    // Scrolled down: the touch belongs to the scroll, nothing is cancelled.
    await p.$eval(vp, (el) => (el.scrollTop = 80));
    await p.evaluate(() => ((window as unknown as { blocked: boolean[] }).blocked = []));
    let down = {} as PRState;
    await touchDrag(p, start, 0, 160, { midway: async () => (down = await pr(p, "cat-pull-inbox")) });
    const scrolled = await p.evaluate(() => (window as unknown as { blocked: boolean[] }).blocked);
    check(
      down.state === "idle" && !scrolled.some(Boolean),
      `pull-refresh: a touch while scrolled down pulled or blocked the scroll (${JSON.stringify({ down, scrolled })})`,
    );
    await p.$eval(vp, (el) => (el.scrollTop = 0));
    // Upwards at the top: the content scrolls, never a pull.
    await p.evaluate(() => ((window as unknown as { blocked: boolean[] }).blocked = []));
    let up = {} as PRState;
    await touchDrag(p, { x: start.x, y: start.y + 150 }, 0, -120, {
      midway: async () => (up = await pr(p, "cat-pull-inbox")),
    });
    const upBlocked = await p.evaluate(() => (window as unknown as { blocked: boolean[] }).blocked);
    check(
      up.state === "idle" && !upBlocked.some(Boolean),
      `pull-refresh: an upward touch at the top was taken for a pull (${JSON.stringify({ up, upBlocked })})`,
    );
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check(overflow <= 0, `pull-refresh: the page overflows sideways at 390 (${overflow}px)`);
    await p.close();
  });

  await block("PullRefresh, page scroll and reduced motion", async () => {
    // scroll: "page": moved to the top of the page, the document is the scroller.
    const p = await open("pull-refresh", { width: 375, reduced: true });
    await p.evaluate(() => {
      const region = document.querySelector("#cat-pull-page")!;
      document.querySelector("main, .layout__content, body")!.prepend(region);
      scrollTo({ top: 0, behavior: "instant" });
    });
    const box = (await (await p.$("#cat-pull-page .pull-refresh__content"))!.boundingBox())!;
    const start = { x: box.x + box.width / 2, y: box.y + 10 };
    let pulled = {} as PRState;
    await mouseDrag(p, start, 0, 220, { steps: 16, midway: async () => (pulled = await pr(p, "cat-pull-page")) });
    await pause(500);
    const settled = await pr(p, "cat-pull-page");
    check(
      pulled.state === "armed" && pulled.y === 0 && pulled.translate === "none" && pulled.cueOpacity > 0.9 &&
        settled.state === "idle",
      `pull-refresh: page scroll at the top pulls; reduced motion keeps the content still and shows the cue (${
        JSON.stringify({ pulled, settled })
      })`,
    );
    await p.evaluate(() => scrollTo({ top: 120, behavior: "instant" }));
    const box2 = (await (await p.$("#cat-pull-page .pull-refresh__content"))!.boundingBox())!;
    let below = {} as PRState;
    await mouseDrag(p, { x: box2.x + box2.width / 2, y: Math.max(box2.y + 10, 80) }, 0, 200, {
      midway: async () => (below = await pr(p, "cat-pull-page")),
    });
    check(below.state === "idle", `pull-refresh: a page-scroll region pulled while the page was scrolled down`);
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check(overflow <= 0, `pull-refresh: the page overflows sideways at 375 (${overflow}px)`);
    await p.close();
  });

  /* --------------------------------------------------- CardStack */
  const cs = (p: Page, id: string) =>
    p.$eval(`#${id}`, (el) => {
      const cards = [...el.querySelectorAll<HTMLElement>(".card-stack__card")];
      const top = cards.find((c) => !c.hidden && !c.classList.contains("is-gone"));
      const style = top ? getComputedStyle(top) : null;
      return {
        top: top?.getAttribute("data-card-stack-card") ?? null,
        position: el.querySelector(".card-stack__position")!.textContent,
        status: document.querySelector("[data-ui-announcer]")?.textContent ?? "",
        result: (el.querySelector(".card-stack__result")?.textContent ?? "").replace(/\s+/g, " ").trim(),
        x: top ? parseFloat(top.style.getPropertyValue("--card-stack-x")) || 0 : 0,
        rotate: top ? parseFloat(top.style.getPropertyValue("--card-stack-rotate")) || 0 : 0,
        keep: top ? Number(top.style.getPropertyValue("--card-stack-keep") || 0) : 0,
        skip: top ? Number(top.style.getPropertyValue("--card-stack-skip") || 0) : 0,
        dragging: !!top?.classList.contains("is-dragging"),
        leaving: cards.filter((c) => c.classList.contains("is-leaving")).length,
        fading: cards.filter((c) => c.classList.contains("is-fading")).length,
        hiddenNow: cards.filter((c) => c.hidden).length,
        inert: cards.filter((c) => c.inert).length,
        done: !el.querySelector<HTMLElement>("[data-card-stack-done]")!.hidden,
        computedRotate: style?.rotate ?? "",
      };
    });
  const topCard = "#cat-stack-review .card-stack__card:not([hidden]):not(.is-gone) .card-stack__body";

  await block("CardStack with a mouse, the keys and the buttons", async () => {
    const p = await open("card-stack");
    const c = await center(p, topCard);
    // A drag right past a third: follows, turns (at most 15°), KEEP fades in, flies off, posts.
    let mid = await cs(p, "cat-stack-review");
    await mouseDrag(p, c, 220, 10, { steps: 14, midway: async () => (mid = await cs(p, "cat-stack-review")) });
    await pause(80);
    const flying = await cs(p, "cat-stack-review");
    await pause(500);
    const kept = await cs(p, "cat-stack-review");
    check(
      mid.dragging && mid.x > 200 && mid.rotate > 0 && mid.rotate <= 15 && mid.keep === 1 && mid.skip === 0 &&
        flying.leaving === 1 && kept.result === "Saved: keep launch" && kept.top === "docs" &&
        kept.position === "Card 2 of 5" && kept.status === "Kept Product launch page. Card 2 of 5: Docs home" &&
        kept.inert === 4,
      `card-stack: a drag past a third keeps the card, posting card + choice (${
        JSON.stringify({ mid, flying, kept })
      })`,
    );

    // A short drag held still before letting go springs back.
    const c2 = await center(p, topCard);
    await mouseDrag(p, c2, -60, 0, { steps: 6, gap: 20, hold: 200 });
    await pause(300);
    const back = await cs(p, "cat-stack-review");
    check(
      back.top === "docs" && back.x === 0 && !back.dragging && back.result === "Saved: keep launch",
      `card-stack: a short, slow drag springs back (${JSON.stringify(back)})`,
    );
    // The same distance, flicked: it leaves (speed over the last 100ms, not distance).
    await mouseDrag(p, c2, -60, 0, { steps: 6 });
    await pause(500);
    const flicked = await cs(p, "cat-stack-review");
    check(
      flicked.top === "promo-q4" && flicked.result === "Saved: skip docs",
      `card-stack: a flick skips the card however short it was (${JSON.stringify(flicked)})`,
    );

    // A vertical drag is the page's.
    let vertical = await cs(p, "cat-stack-review");
    const c3 = await center(p, topCard);
    await mouseDrag(p, c3, 6, 120, { midway: async () => (vertical = await cs(p, "cat-stack-review")) });
    await pause(200);
    const still = await cs(p, "cat-stack-review");
    check(
      !vertical.dragging && vertical.x === 0 && still.top === "promo-q4",
      `card-stack: a vertical drag moved the card (${JSON.stringify({ vertical, still })})`,
    );

    // The keyboard: ← on the focused deck skips, without an animation.
    await p.focus("#cat-stack-review [data-card-stack-deck]");
    await p.keyboard.press("ArrowLeft");
    const keyed = await cs(p, "cat-stack-review");
    await pause(400);
    const keyedAfter = await cs(p, "cat-stack-review");
    const focus = await p.evaluate(() => document.activeElement?.hasAttribute("data-card-stack-deck"));
    check(
      keyed.leaving === 0 && keyed.fading === 0 && keyed.hiddenNow === 3 && keyed.top === "hiring" &&
        keyedAfter.result === "Saved: skip promo-q4" && focus,
      `card-stack: ArrowLeft skips at once, posting, focus on the deck (${JSON.stringify({ keyed, keyedAfter })})`,
    );
    // A Keep button pressed with the mouse.
    await p.click('#cat-stack-review .card-stack__card:not([hidden]):not(.is-gone) [data-card-stack-choice="keep"]');
    await pause(500);
    const pressed = await cs(p, "cat-stack-review");
    check(
      pressed.top === "spring" && pressed.result === "Saved: keep hiring",
      `card-stack: the Keep button keeps and posts (${JSON.stringify(pressed)})`,
    );
    // The last one by ArrowRight: the end state, then Start over brings the deck back.
    await p.focus("#cat-stack-review [data-card-stack-deck]");
    await p.keyboard.press("ArrowRight");
    await pause(400);
    const end = await cs(p, "cat-stack-review");
    await p.click("#cat-stack-review [data-card-stack-reset]");
    await pause(100);
    const again = await cs(p, "cat-stack-review");
    check(
      end.done && end.top === null && end.result === "Saved: keep spring" && /All done/.test(end.status) &&
        !again.done && again.top === "launch" && again.position === "Card 1 of 5" && again.hiddenNow === 0,
      `card-stack: after the last card "All done" shows; Start over restores the deck (${
        JSON.stringify({ end, again })
      })`,
    );
    await p.close();
  });

  await block("CardStack events, touch, reduced motion and 375", async () => {
    const p = await open("card-stack", { width: 375, touch: true });
    await p.evaluate(() => {
      const w = window as unknown as { chosen: unknown[] };
      w.chosen = [];
      document.addEventListener("card-stack:choose", (e) => {
        const d = (e as CustomEvent).detail;
        w.chosen.push({ card: d.card, choice: d.choice, element: d.element.id, cancelable: e.cancelable });
      });
    });
    const sel = "#cat-stack-event .card-stack__card:not([hidden]):not(.is-gone) .card-stack__body";
    // A finger drag sideways: the event names the card and the choice, and the deck never widens the page.
    let width = 0;
    const c = await center(p, sel);
    await touchDrag(p, c, 200, 8, {
      steps: 14,
      midway: async () => (width = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)),
    });
    await pause(500);
    const after = await cs(p, "cat-stack-event");
    const chosen = await p.evaluate(() => (window as unknown as { chosen: unknown[] }).chosen);
    check(
      JSON.stringify(chosen) ===
          JSON.stringify([{
            card: "launch",
            choice: "keep",
            element: "cat-stack-event-card-launch",
            cancelable: true,
          }]) &&
        after.top === "docs" && after.status === "Saved Product launch page. Card 2 of 3: Docs home" && width <= 0,
      `card-stack: a finger swipe fires card-stack:choose and keeps the page width (${
        JSON.stringify({ chosen, after, width })
      })`,
    );
    // A vertical finger drag leaves the card alone.
    const c2 = await center(p, sel);
    await touchDrag(p, c2, 4, 140);
    await pause(300);
    const vertical = await cs(p, "cat-stack-event");
    check(vertical.top === "docs", `card-stack: a vertical finger drag decided a card (${JSON.stringify(vertical)})`);
    // Cancelled: the card stays.
    await p.evaluate(() => document.addEventListener("card-stack:choose", (e) => e.preventDefault(), { once: true }));
    await p.focus("#cat-stack-event [data-card-stack-deck]");
    await p.keyboard.press("ArrowLeft");
    await pause(200);
    const kept = await cs(p, "cat-stack-event");
    check(
      kept.top === "docs",
      `card-stack: a cancelled card-stack:choose still took the card (${JSON.stringify(kept)})`,
    );
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check(overflow <= 0, `card-stack: the page overflows sideways at 375 (${overflow}px)`);
    await p.close();

    // Reduced motion: no turn, and a decided card fades where it is.
    const r = await open("card-stack", { reduced: true });
    const rc = await center(r, topCard);
    let mid = await cs(r, "cat-stack-review");
    const decided = await record(r, () => ({
      leaving: document.querySelectorAll("#cat-stack-review .card-stack__card.is-leaving").length,
      fading: document.querySelectorAll("#cat-stack-review .card-stack__card.is-fading").length,
    }));
    await mouseDrag(r, rc, 200, 0, { midway: async () => (mid = await cs(r, "cat-stack-review")) });
    const leaving = await decided.until((s) => s.fading > 0 || s.leaving > 0);
    await pause(500);
    const gone = await cs(r, "cat-stack-review");
    check(
      mid.dragging && mid.x > 150 && mid.rotate === 0 && leaving.fading === 1 && leaving.leaving === 0 &&
        gone.top === "docs",
      `card-stack: under reduced motion the card neither turns nor flies (${JSON.stringify({ mid, leaving, gone })})`,
    );
    await r.close();
  });
}

/**
 * The five effects finished after the motion round (#06, #08, #11, #14, #22): a progress button that ends in
 * Done or Failed, a search that "/" opens, a copy icon that turns into a drawn tick, rows that swipe away, and a
 * delete that folds its row and can be undone from a ring-countdown toast.
 */
export async function effectPartials(group: string): Promise<void> {
  const open = async (name: string, width = 1280) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width, height: 900 });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (effect partials): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };
  const centre = async (p: Page, selector: string) => {
    await p.$eval(selector, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    return await p.$eval(selector, (el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, left: r.left, w: r.width, h: r.height };
    });
  };

  if (group === "actions") {
    const p = await open("button");
    // #06: the bar fills, then Done shows (its tick drawn) at the same width, then the label comes back.
    await centre(p, "#cat-btn-progress");
    const w0 = await p.$eval("#cat-btn-progress", (el) => el.getBoundingClientRect().width);
    await p.$eval("#cat-btn-progress", (el) => (el as HTMLElement).click());
    await pause(800);
    const mid = await p.$eval("#cat-btn-progress", (el) => ({
      busy: el.classList.contains("is-progressing"),
      fill: Number(getComputedStyle(el).getPropertyValue("--btn-progress")),
    }));
    await pause(1300);
    const done = await p.$eval("#cat-btn-progress", (el) => {
      const face = el.querySelector(".btn__outcome--done")!;
      return {
        state: el.getAttribute("data-button-state"),
        width: el.getBoundingClientRect().width,
        shown: getComputedStyle(face).visibility === "visible" && Number(getComputedStyle(face).opacity) > 0.5,
        label: getComputedStyle(el.querySelector(".btn__face")!).visibility,
        text: face.textContent!.trim(),
        drawn: Number.parseFloat(getComputedStyle(el.querySelector(".btn__tick polyline")!).strokeDashoffset),
        said: [...document.querySelectorAll("[data-ui-announcer]")].some((el) => el.textContent?.includes("Done")),
      };
    });
    check(
      mid.busy && mid.fill > 0 && done.state === "done" && done.shown && done.label === "hidden" &&
        done.text === "Done" && done.drawn < 0.05 && Math.abs(done.width - w0) < 0.5 && done.said,
      `actions: a progress button fills, then shows Done with a drawn tick at the same width (${
        JSON.stringify({ w0, mid, done })
      })`,
    );
    await pause(1700);
    const back = await p.$eval("#cat-btn-progress", (el) => ({
      state: el.getAttribute("data-button-state"),
      label: getComputedStyle(el.querySelector(".btn__face")!).visibility,
    }));
    check(
      !back.state && back.label === "visible",
      `actions: Done gives way to the label again (${JSON.stringify(back)})`,
    );
    // A failed request: the Failed face, the danger colour.
    await p.$eval("#cat-btn-progress-fail", (el) => (el as HTMLElement).click());
    // The page's stand-in runtime answers a URL it has no fragment for after 500ms; the face follows 200ms later.
    await pause(1300);
    const failed = await p.$eval("#cat-btn-progress-fail", (el) => ({
      state: el.getAttribute("data-button-state"),
      text: el.querySelector(".btn__outcome--failed")!.textContent!.trim(),
      shown: getComputedStyle(el.querySelector(".btn__outcome--failed")!).visibility,
      colour: getComputedStyle(el).color,
      danger: (() => {
        const probe = document.createElement("span");
        probe.style.color = "var(--color-danger)";
        document.body.append(probe);
        const c = getComputedStyle(probe).color;
        probe.remove();
        return c;
      })(),
    }));
    check(
      failed.state === "failed" && failed.text === "Failed" && failed.shown === "visible" &&
        failed.colour === failed.danger,
      `actions: a failed request shows Failed in the danger colour (${JSON.stringify(failed)})`,
    );

    // #11: the copy glyph shrinks away and the tick draws in its place; the width holds.
    await p.evaluate(() =>
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText: () => Promise.resolve() },
      })
    );
    await centre(p, "#cat-copy");
    const cw0 = await p.$eval("#cat-copy", (el) => el.getBoundingClientRect().width);
    const restTick = await p.$eval(
      "#cat-copy .btn__tick polyline",
      (el) => Number.parseFloat(getComputedStyle(el).strokeDashoffset),
    );
    await p.$eval("#cat-copy", (el) => (el as HTMLElement).click());
    await pause(700);
    const copied = await p.$eval("#cat-copy", (el) => ({
      glyph: Number(getComputedStyle(el.querySelector(".btn__copy-glyph")!).opacity),
      tick: Number.parseFloat(getComputedStyle(el.querySelector(".btn__tick polyline")!).strokeDashoffset),
      label: getComputedStyle(el.querySelector(".btn__copy-done")!).visibility,
      width: el.getBoundingClientRect().width,
    }));
    check(
      restTick > 0.9 && copied.glyph < 0.05 && copied.tick < 0.05 && copied.label === "visible" &&
        Math.abs(copied.width - cw0) < 0.5,
      `actions: CopyButton's icon turns into a drawn tick at the same width (${
        JSON.stringify({ restTick, cw0, copied })
      })`,
    );
    await pause(2600);
    const eased = await p.$eval("#cat-copy", (el) => ({
      marked: el.hasAttribute("data-copied"),
      glyph: Number(getComputedStyle(el.querySelector(".btn__copy-glyph")!).opacity),
    }));
    check(!eased.marked && eased.glyph > 0.95, `actions: the copy icon eases back (${JSON.stringify(eased)})`);
    await p.close();

    // Reduced motion: no draw, just the swap.
    const rm = await open("button");
    await rm.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
    await rm.evaluate(() =>
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText: () => Promise.resolve() },
      })
    );
    await rm.$eval("#cat-copy", (el) => (el as HTMLElement).click());
    await pause(150);
    const dash = await rm.$eval(
      "#cat-copy .btn__tick polyline",
      (el) => getComputedStyle(el).strokeDasharray,
    );
    check(dash === "none", `actions: under reduced motion the copy tick is not drawn in (${dash})`);
    await rm.close();

    // #14 on its own: SwipeRow in the effects page.
    const e = await open("effects");
    const row = "#cat-fx-swipe-0 .swipe-row__card";
    const box = await centre(e, row);
    await e.mouse.move(box.left + 30, box.y);
    await e.mouse.down();
    for (let dx = 8; dx <= box.w * 0.15; dx += 8) await e.mouse.move(box.left + 30 + dx, box.y);
    const early = await e.$eval("#cat-fx-swipe-0", (el) => ({
      progress: Number(getComputedStyle(el).getPropertyValue("--swipe-progress")),
      armed: el.classList.contains("is-swipe-armed"),
      side: el.getAttribute("data-swipe-side"),
      hint: el.querySelector("[data-swipe-hint]")!.textContent,
    }));
    for (let dx = box.w * 0.15; dx <= box.w * 0.45; dx += 8) await e.mouse.move(box.left + 30 + dx, box.y);
    const armed = await e.$eval("#cat-fx-swipe-0", (el) => ({
      armed: el.classList.contains("is-swipe-armed"),
      hint: el.querySelector("[data-swipe-hint]")!.textContent,
      ground: getComputedStyle(el.querySelector(".swipe-row__under")!, "::before").backgroundColor,
      danger: (() => {
        const probe = document.createElement("span");
        probe.style.color = "var(--color-danger)";
        document.body.append(probe);
        const c = getComputedStyle(probe).color;
        probe.remove();
        return c;
      })(),
    }));
    await e.mouse.up();
    await pause(900);
    const gone = await e.evaluate(() => ({
      row: !!document.getElementById("cat-fx-swipe-0"),
      focus: document.activeElement?.closest(".swipe-row")?.id ?? null,
    }));
    check(
      early.progress > 0 && early.progress < 1 && !early.armed && early.side === "start" &&
        early.hint === "Dismiss" && armed.armed && armed.hint === "Release to dismiss" &&
        armed.ground === armed.danger && !gone.row,
      `actions: a dragged row fills its under-layer, turns red with "Release to dismiss" past the threshold and goes (${
        JSON.stringify({ early, armed, gone })
      })`,
    );
    // Hover shows the ×; Delete on the focused row dismisses it and focus moves on.
    await e.hover("#cat-fx-swipe-1");
    await pause(300);
    const x = await e.$eval("#cat-fx-swipe-1 .swipe-row__close", (el) => Number(getComputedStyle(el).opacity));
    await e.focus("#cat-fx-swipe-1 .swipe-row__card");
    await e.keyboard.press("Delete");
    await pause(900);
    const keyed = await e.evaluate(() => ({
      row: !!document.getElementById("cat-fx-swipe-1"),
      focus: document.activeElement?.closest(".swipe-row")?.id ?? null,
    }));
    check(
      x > 0.95 && !keyed.row && keyed.focus === "cat-fx-swipe-2",
      `actions: a row's × shows on hover, and Delete dismisses the focused row (${JSON.stringify({ x, keyed })})`,
    );
    await e.close();
  }

  if (group === "navigation") {
    // #14 in a list: the × of a row with dismissAction posts; the reply removes the row.
    const p = await open("list-group");
    await centre(p, "#cat-lg-dismiss-post");
    await p.$eval("#cat-lg-dismiss-post [data-swipe-close]", (el) => (el as HTMLElement).click());
    await pause(1300);
    const posted = await p.evaluate(() => ({
      row: !!document.getElementById("cat-lg-dismiss-post"),
      rows: document.querySelectorAll("#cat-lg-dismiss > li").length,
    }));
    check(
      !posted.row && posted.rows === 3,
      `navigation: a dismissAction row posts and goes (${JSON.stringify(posted)})`,
    );
    await p.close();
  }

  if (group === "forms") {
    // #08: "/" outside a field opens and focuses the search; inside a field it is typed; empty blur folds it.
    const q = await open("input");
    const typed = await q.evaluate(() => {
      const f = document.querySelector("input[type=text], input:not([type])") as HTMLInputElement;
      f.focus();
      return f.id || f.name;
    });
    await q.keyboard.press("/");
    await pause(200);
    const inField = await q.$eval(
      "#cat-search-key",
      (el) => el.closest(".input-expand")!.classList.contains("is-open"),
    );
    await q.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await q.keyboard.press("/");
    await pause(400);
    const opened = await q.$eval("#cat-search-key", (el) => ({
      open: el.closest(".input-expand")!.classList.contains("is-open"),
      focus: document.activeElement === el,
      value: (el as HTMLInputElement).value,
      hint: getComputedStyle(el.closest(".input-expand")!.querySelector(".input-expand__key")!).display,
      shortcut: el.closest(".input-expand")!.querySelector("[aria-keyshortcuts]")?.getAttribute("aria-keyshortcuts"),
    }));
    await q.keyboard.press("Tab");
    await pause(500);
    const folded = await q.$eval("#cat-search-key", (el) => el.closest(".input-expand")!.classList.contains("is-open"));
    check(
      !inField && opened.open && opened.focus && opened.value === "" && opened.hint !== "none" &&
        opened.shortcut === "/" && !folded,
      `forms: "/" opens and focuses the search from outside a field only, and an empty blur folds it (${
        JSON.stringify({ typed, inField, opened, folded })
      })`,
    );
    await q.close();
  }

  if (group === "feedback") {
    // #22: a delete folds its row and shows a ring-countdown toast; Undo puts it back; the end of the ring posts.
    const p = await open("toast");
    await centre(p, "#cat-undo-row-1");
    await p.$eval("#cat-undo-row-1 button[type=submit]", (el) => (el as HTMLElement).click());
    await pause(500);
    const folded = await p.evaluate(() => {
      const toast = document.querySelector("#toast-region .toast--ring");
      return {
        hidden: (document.getElementById("cat-undo-row-1") as HTMLElement).hidden,
        toast: toast?.querySelector("[data-undo-text]")?.textContent ?? null,
        secs: toast?.querySelector("[data-toast-secs]")?.textContent ?? null,
        ring: toast ? getComputedStyle(toast.querySelector(".toast__ring-fill")!).animationName : null,
      };
    });
    await p.$eval("#toast-region [data-undo-restore]", (el) => (el as HTMLElement).click());
    await pause(600);
    const restored = await p.evaluate(() => {
      const rows = [...document.querySelectorAll("#cat-undo-list > li")].map((r) => r.id);
      return {
        hidden: (document.getElementById("cat-undo-row-1") as HTMLElement).hidden,
        order: rows.indexOf("cat-undo-row-1"),
        toasts: document.querySelectorAll("#toast-region .toast--ring").length,
      };
    });
    check(
      // A toast holding an action stays at least 10 s (toast.js ACTION_MIN), whatever its own time.
      folded.hidden && folded.toast === "“launch-plan.docx” deleted" && folded.secs === "10" &&
        folded.ring === "toast-ring" && !restored.hidden && restored.order === 1,
      `feedback: a delete folds its row behind a ring-countdown toast and Undo restores it in place (${
        JSON.stringify({ folded, restored })
      })`,
    );
    await p.$eval("#cat-undo-row-2 button[type=submit]", (el) => (el as HTMLElement).click());
    await p.mouse.move(2, 2);
    await pause(10800);
    const committed = await p.evaluate(() => ({
      row: !!document.getElementById("cat-undo-row-2"),
      toasts: document.querySelectorAll("#toast-region .toast--ring").length,
    }));
    check(
      !committed.row && committed.toasts === 0,
      `feedback: when the ring runs out the delete is posted and the row goes (${JSON.stringify(committed)})`,
    );
    await p.close();
  }
}

/* Motion round (2026-12-16): what each new effect must do, measured. */
export async function motionEffects(group: string): Promise<void> {
  const open = async (name: string, width = 1280) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width, height: 900 });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (motion): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };
  const centre = async (p: Page, selector: string) => {
    await p.$eval(selector, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    const box = await p.$eval(selector, (el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height };
    });
    return box;
  };

  if (group === "forms") {
    const p = await open("rating");
    // Only newly filled stars pop; the server-rendered ones never replay.
    const before = await p.evaluate(() =>
      document.getAnimations().filter((a) => (a as CSSAnimation).animationName === "ui-pop").length
    );
    await p.$eval('#cat-rating-pop label[for="cat-rating-pop-4"]', (el) => (el as HTMLElement).click());
    await pause(60);
    const pops = await p.evaluate(() =>
      document.getAnimations().filter((a) =>
        (a as CSSAnimation).animationName === "ui-pop" &&
        document.querySelector("#cat-rating-pop")?.contains((a.effect as KeyframeEffect).target as Node)
      ).length
    );
    check(
      before === 0 && pops === 2,
      `forms: rating pop plays on the two newly filled stars only (${before}, ${pops})`,
    );
    // Liquid: a pick pours into the new stars, a filled star's level is full.
    await p.$eval('#cat-rating-liquid label[for="cat-rating-liquid-4"]', (el) => (el as HTMLElement).click());
    await pause(1800);
    const levels = await p.$$eval(
      "#cat-rating-liquid .liquid__level",
      (gs) => gs.map((g) => new DOMMatrix(getComputedStyle(g).transform).f),
    );
    check(
      levels.length === 5 && levels[0] > 20 && levels[1] < 3 && levels[4] < 3,
      `forms: liquid rating fills stars 1–4 and leaves star 5 empty (${levels.join(",")})`,
    );
    const ro = await p.$$eval(
      "#cat-rating-ro-liquid .liquid__level",
      (gs) => gs.map((g) => g.getAttribute("transform")),
    );
    check(
      ro.length === 5 && ro[3] === ro[0] && ro[4] !== ro[0] && ro[4] !== "translate(0 21.7)",
      `forms: a read-only liquid rating (4.3) draws four full stars and a third of the fifth (${ro.join(" | ")})`,
    );
    await p.close();

    const q = await open("input");
    // Expanding search: folded to its button, opens on the toggle, folds when left empty.
    const width = () =>
      q.$eval("#cat-search-expand", (el) => el.closest(".input-expand")!.getBoundingClientRect().width);
    const folded = await width();
    await q.click('[aria-controls="cat-search-expand"]');
    await pause(500);
    const opened = await q.$eval("#cat-search-expand", (el) => ({
      w: el.closest(".input-expand")!.getBoundingClientRect().width,
      focus: document.activeElement === el,
    }));
    await q.keyboard.press("Escape");
    await pause(500);
    const refolded = await width();
    check(
      folded < 60 && opened.w > 150 && opened.focus && refolded < 60,
      `forms: an expanding search folds, opens focused and folds again (${folded}, ${
        JSON.stringify(opened)
      }, ${refolded})`,
    );
    // A floating label floats by transform, and turns the danger colour on an invalid field.
    const label = await q.$eval(
      "#cat-fl-2 ~ .input-float__label, .input-float:has(#cat-fl-2) .input-float__label",
      (el) => getComputedStyle(el).transform,
    ).catch(() => "none");
    check(label !== "none", `forms: a filled floating label is moved by a transform (${label})`);
    await q.close();

    const r = await open("form");
    // A submit with an empty required field shakes the field it focuses.
    const shook = await r.evaluate(async () => {
      const form = document.querySelector("form[data-validate]") as HTMLFormElement | null;
      if (!form) return "no form";
      let seen: boolean = false as boolean;
      const watch = new MutationObserver(() => {
        if (form.querySelector(".is-shaking")) seen = true;
      });
      watch.observe(form, { subtree: true, attributes: true, attributeFilter: ["class"] });
      form.requestSubmit();
      await new Promise((ok) => setTimeout(ok, 100));
      watch.disconnect();
      return seen;
    });
    check(shook === true, `forms: a vetoed submit shakes the first invalid field (${shook})`);
    await r.close();

    const s = await open("switch");
    // The switch thumb squashes wider while pressed.
    const rest = await s.$eval(".switch__thumb", (el) => el.getBoundingClientRect().width);
    const box = await centre(s, ".switch__track");
    await s.mouse.move(box.x, box.y);
    await s.mouse.down();
    await pause(300);
    const pressed = await s.$eval(".switch__thumb", (el) => el.getBoundingClientRect().width);
    await s.mouse.up();
    check(pressed > rest + 3, `forms: a pressed switch thumb squashes wider (${rest} → ${pressed})`);
    await s.close();
  }

  if (group === "actions") {
    const p = await open("button");
    await p.evaluate(() => {
      (globalThis as unknown as { holdClicks: number }).holdClicks = 0;
      document.querySelector("#cat-btn-hold")?.addEventListener("click", () => {
        (globalThis as unknown as { holdClicks: number }).holdClicks++;
      });
    });
    const box = await centre(p, "#cat-btn-hold");
    await p.mouse.click(box.x, box.y);
    await pause(200);
    const quick = await p.evaluate(() => (globalThis as unknown as { holdClicks: number }).holdClicks);
    await p.mouse.move(box.x, box.y);
    await p.mouse.down();
    await pause(500);
    const mid = await p.$eval("#cat-btn-hold .btn__hold", (el) => getComputedStyle(el).clipPath);
    await pause(1100);
    await p.mouse.up();
    await pause(200);
    const held = await p.evaluate(() => (globalThis as unknown as { holdClicks: number }).holdClicks);
    check(
      quick === 0 && held === 1 && mid !== "inset(0px 100% 0px 0px)",
      `actions: hold to confirm ignores a quick click and confirms a hold (${quick}, ${held}, ${mid})`,
    );
    // Copy keeps one width when its label turns into the tick.
    const w = await p.$eval("#cat-copy", (el) => el.getBoundingClientRect().width);
    await p.$eval("#cat-copy", (el) => el.setAttribute("data-copied", ""));
    await pause(300);
    const w2 = await p.$eval("#cat-copy", (el) => el.getBoundingClientRect().width);
    check(Math.abs(w - w2) < 1, `actions: CopyButton keeps its width when copied (${w} → ${w2})`);
    await p.close();

    const e = await open("effects");
    const rb = await centre(e, "#cat-fx-ripple");
    await e.mouse.move(rb.x - 10, rb.y);
    await e.mouse.down();
    const ripple = await e.$eval("#cat-fx-ripple", (el) => el.querySelectorAll(".effect-ripple").length);
    await e.mouse.up();
    check(ripple === 1, `actions: a press on a ripple host adds one ripple (${ripple})`);
    const mb = await centre(e, "#cat-fx-magnetic");
    await e.mouse.move(mb.x + mb.w / 2 + 10, mb.y);
    await pause(400);
    const pulled = await e.$eval("#cat-fx-magnetic", (el) => getComputedStyle(el).translate);
    check(
      pulled !== "none" && pulled !== "0px",
      `actions: a magnetic button leans towards a nearby pointer (${pulled})`,
    );
    await e.$eval("#cat-fx-glide-1", (el) => (el as HTMLElement).focus({ focusVisible: true } as FocusOptions));
    await e.keyboard.press("Tab");
    await pause(400);
    const ring = await e.evaluate(() => {
      const glide = document.querySelector(".effect-glide");
      return glide ? { on: glide.classList.contains("is-on"), danger: glide.classList.contains("is-danger") } : null;
    });
    check(
      ring?.on && ring.danger,
      `actions: the focus ring glides to the invalid field and turns red (${JSON.stringify(ring)})`,
    );
    // A floating-label field: the ring wraps it alone — the field keeps its resting
    // border inside the ring (no second, ink ring), and the label lifts.
    await e.keyboard.press("Tab");
    await pause(400);
    const float = await e.evaluate(() => {
      const glide = document.querySelector(".effect-glide")!;
      const field = document.querySelector<HTMLElement>("#cat-fx-glide-3")!;
      const rest = document.querySelector<HTMLElement>("#cat-fx-glide-1")!;
      const g = glide.getBoundingClientRect();
      const f = field.getBoundingClientRect();
      const label = field.parentElement!.querySelector(".input-float__label")!;
      return {
        focused: document.activeElement === field,
        on: glide.classList.contains("is-on"),
        danger: glide.classList.contains("is-danger"),
        wraps: g.top < f.top && g.bottom > f.bottom && g.left < f.left && g.right > f.right,
        border: getComputedStyle(field).borderTopColor === getComputedStyle(rest).borderTopColor,
        lifted: new DOMMatrix(getComputedStyle(label).transform).f < -5,
      };
    });
    check(
      float.focused && float.on && !float.danger && float.wraps && float.border && float.lifted,
      `actions: the glide wraps a floating-label field as its only focus mark (${JSON.stringify(float)})`,
    );
    await e.close();

    const l = await open("like-button");
    await l.click("#cat-like-liquid");
    await pause(1800);
    const like = await l.$eval("#cat-like-liquid", (el) => ({
      pressed: el.getAttribute("aria-pressed"),
      count: el.querySelector(".rolling-number__text")?.textContent,
      level: new DOMMatrix(getComputedStyle(el.querySelector(".liquid__level")!).transform).f,
    }));
    check(
      like.pressed === "true" && like.count === "129" && like.level < 5,
      `actions: a liquid like fills, presses and counts up (${JSON.stringify(like)})`,
    );
    await l.close();
  }

  if (group === "feedback") {
    const p = await open("toast");
    for (let i = 0; i < 3; i++) {
      await p.$eval('[data-toast-region="#cat-toast-stack"]', (el) => (el as HTMLElement).click());
      await pause(150);
    }
    await pause(400);
    const stack = await p.$eval("#cat-toast-stack", (region) => ({
      toasts: region.querySelectorAll(":scope > .toast").length,
      ys: [...region.querySelectorAll<HTMLElement>(":scope > .toast")].map((t) =>
        t.style.getPropertyValue("--toast-y")
      ),
      height: region.getBoundingClientRect().height,
    }));
    check(
      stack.toasts === 3 && new Set(stack.ys).size === 3 && stack.height < 140,
      `feedback: a stacked region lays toasts on one another (${JSON.stringify(stack)})`,
    );
    // Swipe: drag the front toast past a third of its width and it is gone.
    const front = await p.$eval("#cat-toast-stack > .toast:last-child", (el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left + 24, y: r.top + r.height / 2, w: r.width };
    });
    await p.mouse.move(front.x, front.y);
    await p.mouse.down();
    for (let dx = 8; dx <= front.w * 0.6; dx += 24) await p.mouse.move(front.x + dx, front.y);
    await p.mouse.up();
    await pause(900);
    const left = await p.$eval("#cat-toast-stack", (region) => region.querySelectorAll(":scope > .toast").length);
    check(left === 2, `feedback: a toast dragged sideways past the threshold is dismissed (${left} left)`);
    // A flick: short but fast at the end, so speed decides, not distance.
    const flickAt = await p.$eval("#cat-toast-stack > .toast:last-child", (el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left + 24, y: r.top + r.height / 2 };
    });
    await p.mouse.move(flickAt.x, flickAt.y);
    await p.mouse.down();
    for (const dx of [6, 20, 40, 60]) {
      await p.mouse.move(flickAt.x + dx, flickAt.y);
      await pause(12);
    }
    await p.mouse.up();
    await pause(900);
    const flicked = await p.$eval("#cat-toast-stack", (region) => region.querySelectorAll(":scope > .toast").length);
    check(flicked === 1, `feedback: a quick 60px flick dismisses a toast (${flicked} left)`);
    // A slow drag short of the threshold (a third of this 167px toast), held,
    // then let go: it settles back.
    const slowAt = await p.$eval("#cat-toast-stack > .toast:last-child", (el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left + 24, y: r.top + r.height / 2 };
    });
    await p.mouse.move(slowAt.x, slowAt.y);
    await p.mouse.down();
    for (let dx = 3; dx <= 36; dx += 3) {
      await p.mouse.move(slowAt.x + dx, slowAt.y);
      await pause(40);
    }
    await pause(200);
    await p.mouse.up();
    await pause(700);
    const kept = await p.$eval("#cat-toast-stack", (region) => ({
      left: region.querySelectorAll(":scope > .toast").length,
      x: (region.querySelector(":scope > .toast:last-child") as HTMLElement | null)?.style.getPropertyValue(
        "--swipe-x",
      ),
    }));
    check(kept.left === 1 && !kept.x, `feedback: a slow short drag settles back (${JSON.stringify(kept)})`);
    await p.close();

    // A bottom sheet: dragged down by its handle it closes, a little drag settles back.
    const sh = await open("sheet");
    await sh.setViewport({ width: 375, height: 800 });
    const openSheet = async () => {
      await sh.$eval('[data-sheet-open="#cat-sheet-form"]', (el) => (el as HTMLElement).click());
      await pause(500);
      return await sh.$eval("#cat-sheet-form .sheet__handle", (el) => {
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      });
    };
    const dragBy = async (at: { x: number; y: number }, to: number, step: number, wait: number) => {
      await sh.mouse.move(at.x, at.y);
      await sh.mouse.down();
      for (let dy = step; dy <= to; dy += step) {
        await sh.mouse.move(at.x, at.y + dy);
        await pause(wait);
      }
      await pause(wait > 20 ? 200 : 0);
      await sh.mouse.up();
    };
    let handle = await openSheet();
    await dragBy(handle, 40, 5, 40);
    await pause(500);
    const stays = await sh.$eval("#cat-sheet-form", (d) => ({
      open: (d as HTMLDialogElement).open,
      translate: (d.querySelector(".sheet__panel") as HTMLElement).style.translate,
    }));
    await dragBy(handle, 260, 20, 10);
    await pause(700);
    const shut = await sh.$eval("#cat-sheet-form", (d) => (d as HTMLDialogElement).open);
    handle = await openSheet();
    const fresh = await sh.$eval("#cat-sheet-form .sheet__panel", (el) => (el as HTMLElement).style.translate);
    check(
      stays.open && !stays.translate && !shut && !fresh,
      `feedback: a bottom sheet closes when dragged down and settles back from a small drag (${
        JSON.stringify({ stays, shut, fresh })
      })`,
    );
    await sh.close();

    const b = await open("notification-bell");
    await b.click('[data-demo-detail*="cat-bell"]');
    await pause(120);
    const bell = await b.$eval("#cat-bell", (el) => ({
      ringing: el.classList.contains("is-ringing"),
      badge: !(el.querySelector(".bell__badge") as HTMLElement).hidden,
      name: el.querySelector("[data-bell-name]")?.textContent,
    }));
    check(
      bell.ringing && bell.badge && bell.name === "Notifications, 1 unread",
      `feedback: a pushed count rings the bell and renames it (${JSON.stringify(bell)})`,
    );
    await b.close();

    const i = await open("status-island");
    await i.click("#cat-island-busy");
    await pause(500);
    const busy = await i.$eval("#cat-island", (el) => ({
      hidden: (el as HTMLElement).hidden,
      state: (el as HTMLElement).dataset.state,
      text: el.querySelector("[data-island-text]")?.textContent,
      w: el.getBoundingClientRect().width,
    }));
    await i.click("#cat-island-done");
    await pause(80);
    const moving = await i.$eval("#cat-island", (el) => (el as HTMLElement).style.getPropertyValue("--island-w"));
    check(
      !busy.hidden && busy.state === "busy" && busy.text === "Uploading 2 files" && moving !== "",
      `feedback: the island shows a pushed state and morphs its width to the next (${JSON.stringify(busy)}, ${moving})`,
    );
    await i.close();

    const t = await open("streaming-text");
    await t.click('[data-demo-detail*="part {n}"], [data-demo-detail*="part"]');
    await pause(80);
    const words = await t.$eval("#cat-stream", (el) => ({
      words: el.querySelectorAll(".streaming-text__word").length,
      busy: el.getAttribute("aria-busy"),
    }));
    await t.click('[data-demo-detail*="done"]');
    await pause(80);
    const done = await t.$eval("#cat-stream", (el) => ({
      words: el.querySelectorAll(".streaming-text__word").length,
      busy: el.getAttribute("aria-busy"),
    }));
    check(
      words.words > 3 && words.busy === "true" && done.words === 0 && done.busy === null,
      `feedback: pushed words arrive as spans and settle into text when done (${JSON.stringify([words, done])})`,
    );
    await t.close();
  }

  if (group === "data") {
    const g = await open("liquid-gauge");
    await g.click('[data-demo-detail*="\\"value\\":25"]');
    await pause(120);
    const gauge = await g.$eval("#cat-gauge", (el) => ({
      now: el.getAttribute("aria-valuenow"),
      text: el.getAttribute("aria-valuetext"),
      draining: el.querySelector(".liquid")!.classList.contains("is-draining"),
      detail: el.querySelector("[data-gauge-detail]")?.textContent,
    }));
    check(
      gauge.now === "25" && gauge.text === "25%" && gauge.draining && gauge.detail === "2.5 of 10 GB",
      `data: a pushed value drains the gauge and updates the meter (${JSON.stringify(gauge)})`,
    );
    await g.close();

    const r = await open("rolling-number");
    await r.click('[data-demo-detail*="999"]');
    await pause(60);
    const roll = await r.$eval("#cat-rolling", (el) => ({
      text: el.querySelector(".rolling-number__text")?.textContent,
      digits: [...el.querySelectorAll<HTMLElement>(".rolling-number__column")].map((c) =>
        c.dataset.digit ?? c.textContent
      )
        .join(""),
    }));
    check(
      roll.text === "999" && roll.digits === "999",
      `data: a pushed value rolls the digits (${JSON.stringify(roll)})`,
    );
    await r.close();

    const k = await open("skeleton");
    // The skeleton reads as a shape against the page's own ground.
    const contrast = await k.$eval(".skeleton", (el) => {
      const lum = (c: string) => {
        const [r, g, b] = (c.match(/[\d.]+/g) ?? []).map(Number);
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      return lum(getComputedStyle(document.body).backgroundColor) - lum(getComputedStyle(el).backgroundColor);
    });
    check(contrast > 10, `data: a skeleton stands out from the page (${contrast.toFixed(1)})`);
    await k.close();
  }
}
