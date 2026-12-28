/// <reference lib="dom" />
/**
 * Collections that are picked up, moved and edited in place: Sortable, InlineEdit, Kanban, cards.
 */
import type { KeyInput, Page } from "puppeteer-core";
import { isNetworkNoise } from "../browser.ts";
import { browser, check, fail, fileOf, pause, r3At, r3Page, record, root } from "./harness.ts";

/**
 * Sortable and InlineEdit (2026-12-02). Sortable: a real mouse drag that
 * changes DOM order and the posted order, a tall item passing short ones
 * both ways, every way a drag is abandoned (Escape, pointercancel, a lost
 * capture, the window losing focus) leaving nothing behind, the keyboard
 * with its announcements, the row / grid / right-to-left layouts, table
 * rows, edge scrolling, autosubmit, a swapped-in list, a finger, reduced
 * motion and a page without the script. InlineEdit: open / save / cancel /
 * Escape and where focus goes, the pending and failed states from the
 * runtime's events, native constraints through form.js, the blur modes,
 * a form-less one inside a form, and the plain form without the script.
 */
export async function editingBatch(group: string): Promise<void> {
  if (group !== "data") return;

  type Opts = { width?: number; height?: number; js?: boolean; touch?: boolean; reduced?: boolean };
  /** What the pages record for the checks (on `globalThis`, in the page). */
  type Sent = { form: string; fields: string };
  type Probe = {
    pid?: number;
    changes: { ids: string[]; id: string; from: string; to: string; fromIndex: number; toIndex: number }[];
    submits: Sent[];
    events: string[];
    fakeRuntime?: boolean;
  };
  const open = async (name: string, opts: Opts = {}) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([
      { name: "prefers-color-scheme", value: "light" },
      { name: "prefers-reduced-motion", value: opts.reduced ? "reduce" : "no-preference" },
    ]);
    await p.setJavaScriptEnabled(opts.js !== false);
    await p.setViewport({
      width: opts.width ?? 1280,
      height: opts.height ?? 900,
      hasTouch: !!opts.touch,
      isMobile: !!opts.touch,
    });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (editing): pageerror: ${e}`));
    p.on("console", (m) => {
      if ((m.type() === "error" || m.type() === "warn") && !isNetworkNoise(m)) {
        fail(`${fileOf(name)} (editing): console.${m.type()}: ${m.text()}`);
      }
    });
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };

  /** A step that throws is a failure to report, not a crashed suite. */
  const block = async (name: string, run: () => Promise<void>) => {
    try {
      await run();
    } catch (error) {
      fail(`data: ${name} could not be driven: ${error instanceof Error ? error.message.split("\n")[0] : error}`);
    }
  };

  /* ------------------------------------------------ sortableOrder() */
  {
    const { sortableOrder } = await import("../../../components/sortable/sortable.ts");
    const form = new FormData();
    for (const id of ["a", "b", "c"]) form.append("order", id);
    const down = new URLSearchParams("order=a&order=b&order=c&order-down=a");
    const got = [
      sortableOrder(form).join(),
      sortableOrder(down).join(),
      sortableOrder({ order: ["a", "b", "c"], "order-up": "c" }).join(),
      sortableOrder({ order: ["a", "b", "c"], "order-up": "a" }).join(),
      sortableOrder({ step: "only" }, "step").join(),
    ];
    check(
      got.join("|") === "a,b,c|b,a,c|a,c,b|a,b,c|only",
      `data: sortableOrder() reads the posted order wrongly (${got.join("|")})`,
    );
  }

  /* ------------------------------------------------------- the markup */
  {
    const { render } = await import("@tundralibs/rapid/ui");
    const { SortableHandle, SortableList } = await import("../../../components/sortable/sortable.ts");
    const { InlineEdit } = await import("../../../components/inline-edit/inline-edit.ts");
    const twoClasses = /<[a-z][a-z0-9-]*\s[^>]*?\bclass="[^"]*"[^>]*?\sclass="[^"]*"/;
    const handle = render(SortableHandle({ label: "Row <1>", value: "r1", attrs: { class: "own" } }));
    const list = render(
      SortableList({
        id: "l",
        attrs: { class: "own", "data-kind": "x" },
        items: [{ id: "a", label: "A & B", attrs: { class: "mine" } }],
      }),
    );
    const edit = render(
      InlineEdit({
        id: "t",
        name: "title",
        value: '"<b>',
        attrs: { class: "own" },
        inputAttrs: { class: "mine", type: "email" },
      }),
    );
    const bare = render(InlineEdit({ id: "b", name: "title", form: false }));
    check(
      handle === handle.trim() && edit === edit.trim() && bare === bare.trim(),
      "data: SortableHandle / InlineEdit emit whitespace around their markup",
    );
    check(
      !twoClasses.test(handle + list + edit) && /class="sortable__handle js-only own"/.test(handle) &&
        /aria-label="Reorder Row &lt;1&gt;"/.test(handle) && /class="sortable sortable--vertical own"/.test(list) &&
        /data-kind="x"/.test(list) && /class="sortable__item mine"/.test(list) &&
        /data-sortable-label="A &amp; B"/.test(list) && /class="inline-edit inline-edit--md own"/.test(edit) &&
        /class="input inline-edit__input mine"/.test(edit) && /type="email"/.test(edit) &&
        /value="&quot;&lt;b&gt;"/.test(edit) && !edit.includes("<b>"),
      `data: Sortable / InlineEdit attrs and escaping (${handle} ${list.slice(0, 200)} ${edit.slice(0, 300)})`,
    );
    check(
      /^<form /.test(edit) && /method="post"/.test(edit) && /data-validate=""/.test(edit) && /^<div /.test(bare) &&
        !/<form|method=|data-validate=/.test(bare),
      `data: InlineEdit form: false still renders a form (${bare.slice(0, 200)})`,
    );
  }

  /* ---------------------------------------------------------- Sortable */
  const ids = (p: Page, sel: string) =>
    p.$eval(
      sel,
      (el) => [...el.querySelectorAll("[data-sortable-item]")].map((i) => i.getAttribute("data-sortable-item")).join(),
    );
  const posted = (p: Page, form: string, name: string) =>
    p.$eval(form, (el, name) => new FormData(el as HTMLFormElement).getAll(name).join(), name);
  const show = (p: Page, sel: string) =>
    p.$eval(sel, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  const rectOf = (p: Page, sel: string) =>
    p.$eval(sel, (el) => {
      const r = el.getBoundingClientRect();
      return {
        x: r.left + r.width / 2,
        y: r.top + r.height / 2,
        top: r.top,
        bottom: r.bottom,
        left: r.left,
        right: r.right,
      };
    });
  /** Presses `grip` and moves until the centre of `item` is at (x, y); the button stays down. */
  const carry = async (p: Page, grip: string, item: string, x: number, y: number, steps = 12) => {
    const g = await rectOf(p, grip);
    const it = await rectOf(p, item);
    await p.mouse.move(g.x, g.y);
    await p.mouse.down();
    await p.mouse.move(g.x + (x - it.x), g.y + (y - it.y), { steps });
  };
  /** Nothing of a drag is left on the page. */
  const residue = (p: Page) =>
    p.evaluate(() => ({
      sorting: document.documentElement.classList.contains("is-dragging"),
      select: getComputedStyle(document.documentElement).userSelect,
      marked: document.querySelectorAll(
        "[data-sortable-item].is-dragging, [data-sortable-lifted], [data-sortable-active], [aria-pressed=true][data-sortable-handle]",
      ).length,
      captured: [...document.querySelectorAll("[data-sortable-handle]")].some((h) =>
        h.hasPointerCapture((globalThis as unknown as Probe).pid ?? 1)
      ),
    }));
  const clean = (r: Awaited<ReturnType<typeof residue>>) =>
    !r.sorting && r.select !== "none" && r.marked === 0 && !r.captured;
  // A move is said once the arrows rest, and the announcer speaks a beat later.
  const status = async (p: Page) => {
    await pause(250);
    return await p.evaluate(() => document.querySelector("[data-ui-announcer]")?.textContent ?? "");
  };
  /** Records sortable:change details, the pointer id in use, and (trapped) submits. */
  const instrument = (p: Page) =>
    p.evaluate(() => {
      const w = globalThis as unknown as Probe;
      w.changes = [];
      w.submits = [];
      document.addEventListener("sortable:change", (e) => w.changes.push((e as CustomEvent).detail));
      document.addEventListener("pointerdown", (e) => (w.pid = e.pointerId), true);
      document.addEventListener("submit", (e) => {
        e.preventDefault();
        const form = e.target as HTMLFormElement;
        w.submits.push({
          form: form.id,
          fields: [...new FormData(form).entries()].map(([k, v]) => `${k}=${v}`).join("&"),
        });
      });
    });
  const recorded = (p: Page) =>
    p.evaluate(() => ({
      changes: (globalThis as unknown as Probe).changes,
      submits: (globalThis as unknown as Probe).submits,
    }));

  await block("Sortable", async () => {
    const p = await open("sortable");
    await instrument(p);
    const list = "#cat-sortable-list";
    await show(p, list);
    const handle = (id: string) => `#cat-sortable-list-handle-${id}`;
    const item = (id: string) => `${list} [data-sortable-item="${id}"]`;

    // A click on a handle is a click, not a drag: it lifts the item for
    // the arrow keys like Space would, and a second click drops it.
    const press = await rectOf(p, handle("brief"));
    await p.mouse.click(press.x, press.y);
    const clicked = {
      order: await ids(p, list),
      said: await status(p),
      pressed: await p.$eval(handle("brief"), (el) => el.getAttribute("aria-pressed")),
      focus: await p.evaluate(() => document.activeElement?.id),
      ...(await residue(p)),
    };
    await p.mouse.click(press.x, press.y);
    const unclicked = { said: await status(p), ...(await residue(p)), changes: (await recorded(p)).changes.length };
    check(
      clicked.order === "brief,review,build,launch,retro" && !clicked.sorting && clicked.select !== "none" &&
        clicked.pressed === "true" && clicked.said === "Write the brief lifted. Position 1 of 5." &&
        clicked.focus === "cat-sortable-list-handle-brief" &&
        unclicked.said === "Write the brief dropped at position 1 of 5." && clean(unclicked) &&
        unclicked.changes === 0 && (await ids(p, list)) === "brief,review,build,launch,retro",
      `data: a click on a sortable handle is not a lift (${JSON.stringify({ clicked, unclicked })})`,
    );
    // A press elsewhere puts a lifted item back.
    await p.mouse.click(press.x, press.y);
    await p.keyboard.press("ArrowDown");
    const away = await rectOf(p, "#cat-sortable-form button[type=submit]:not([name])");
    await p.mouse.move(away.x + 200, away.y);
    await p.mouse.down();
    await p.mouse.up();
    await pause(300);
    const outside = { order: await ids(p, list), ...(await residue(p)) };
    check(
      outside.order === "brief,review,build,launch,retro" && clean(outside),
      `data: a press outside a lifted sortable item does not put it back (${JSON.stringify(outside)})`,
    );

    // A real mouse drag: the item follows the pointer, the page stops
    // selecting, and the drop is real DOM order — and the posted order.
    const from = await rectOf(p, handle("brief"));
    const build = await rectOf(p, item("build"));
    await p.mouse.move(from.x, from.y);
    await p.mouse.down();
    await p.mouse.move(from.x, from.y + 12, { steps: 3 });
    const lifted = await residue(p);
    const self = await rectOf(p, item("brief"));
    await p.mouse.move(from.x, from.y + 12 + (build.y + 6 - self.y), { steps: 12 });
    const during = await p.$eval(`${list} [data-sortable-item].is-dragging`, (el) => ({
      id: el.getAttribute("data-sortable-item"),
      translate: getComputedStyle(el).translate,
      inline: el.getAttribute("style") ?? "",
      order: [...el.parentElement!.children].map((c) => c.getAttribute("data-sortable-item")).join(),
    })).catch(() => null);
    await p.mouse.up();
    await pause(400);
    const dropped = {
      order: await ids(p, list),
      posted: await posted(p, "#cat-sortable-form", "order"),
      ...(await residue(p)),
      ...(await recorded(p)),
    };
    check(
      lifted.sorting && lifted.select === "none" && during?.id === "brief" && !!during.translate &&
        during.translate !== "none" && !during.translate.startsWith("0px 0px") &&
        /--sortable-y:/.test(during.inline) && !/translate\s*:/.test(during.inline) &&
        during.order === "review,build,brief,launch,retro",
      `data: a dragged sortable item does not follow the pointer (${JSON.stringify({ lifted, during })})`,
    );
    check(
      dropped.order === "review,build,brief,launch,retro" && dropped.posted === dropped.order && clean(dropped) &&
        dropped.changes.length === 1 && dropped.changes[0]?.id === "brief" && dropped.changes[0]?.fromIndex === 0 &&
        dropped.changes[0]?.toIndex === 2 && dropped.changes[0]?.ids.join() === dropped.order &&
        dropped.submits.length === 0,
      `data: a sortable drop does not commit DOM order and the posted order (${JSON.stringify(dropped)})`,
    );

    // Different heights: the tall item goes to the very end and back to the
    // very start (its edge, not its centre, passes a short neighbour).
    const tall = await rectOf(p, handle("review"));
    const bounds = await rectOf(p, list);
    await p.mouse.move(tall.x, tall.y);
    await p.mouse.down();
    await p.mouse.move(tall.x, bounds.bottom + 30, { steps: 16 });
    await p.mouse.up();
    await pause(400);
    const atEnd = await ids(p, list);
    const again = await rectOf(p, handle("review"));
    await p.mouse.move(again.x, again.y);
    await p.mouse.down();
    await p.mouse.move(again.x, bounds.top - 30, { steps: 16 });
    await p.mouse.up();
    await pause(400);
    const atStart = await ids(p, list);
    check(
      atEnd === "build,brief,launch,retro,review" && atStart === "review,build,brief,launch,retro",
      `data: a tall sortable item cannot pass short ones to the ends (${atEnd} → ${atStart})`,
    );

    // Every way a drag is abandoned puts the item back and leaves nothing behind.
    const abandon = async (how: string, act: () => Promise<unknown>) => {
      const before = await ids(p, list);
      const count = (await recorded(p)).changes.length;
      const end = await rectOf(p, item("retro"));
      await carry(p, handle("build"), item("build"), end.x, end.y);
      const moved = await ids(p, list);
      await act();
      await pause(400);
      const after = { order: await ids(p, list), ...(await residue(p)), changes: (await recorded(p)).changes.length };
      await p.mouse.up();
      await pause(50);
      check(
        moved !== before && after.order === before && clean(after) && after.changes === count &&
          (await ids(p, list)) === before,
        `data: a sortable drag abandoned by ${how} is not undone (${JSON.stringify({ before, moved, after })})`,
      );
    };
    await abandon("Escape", () => p.keyboard.press("Escape"));
    await abandon("pointercancel", () =>
      p.evaluate(() => {
        document.dispatchEvent(
          new PointerEvent("pointercancel", { pointerId: (globalThis as unknown as Probe).pid, bubbles: true }),
        );
      }));
    await abandon("a lost pointer capture", async () => {
      await p.evaluate(() => {
        const handle = document.querySelector("[data-sortable-item].is-dragging [data-sortable-handle]");
        handle?.releasePointerCapture((globalThis as unknown as Probe).pid ?? 1);
      });
      // The browser reports a lost capture with the pointer's next event.
      const at = await rectOf(p, item("retro"));
      await p.mouse.move(at.x + 3, at.y + 3);
    });
    await abandon("the window losing focus", () => p.evaluate(() => globalThis.dispatchEvent(new Event("blur"))));

    // Keyboard: Space lifts, arrows move, Space drops, each step announced.
    const kb = handle("build");
    const described = await p.$eval(kb, (el) => ({
      name: el.getAttribute("aria-label"),
      pressed: el.getAttribute("aria-pressed"),
      help: document.getElementById(el.getAttribute("aria-describedby") ?? "")?.textContent ?? "",
      tag: el.tagName,
      touch: getComputedStyle(el).touchAction,
      itemTouch: getComputedStyle(el.closest("[data-sortable-item]")!).touchAction,
    }));
    check(
      described.tag === "BUTTON" && described.name === "Reorder Build" && described.pressed === "false" &&
        described.help.startsWith("Press Space or Enter to lift") && described.touch === "none" &&
        described.itemTouch === "auto",
      `data: sortable handle is not a described button that alone owns the touch (${JSON.stringify(described)})`,
    );
    const changesBefore = (await recorded(p)).changes.length;
    await p.focus(kb);
    await p.keyboard.press("Space");
    await pause(60);
    const said = [await status(p)];
    const up = await p.$eval(kb, (el) => ({
      pressed: el.getAttribute("aria-pressed"),
      lifted: el.closest("[data-sortable-item]")!.hasAttribute("data-sortable-lifted"),
      ring: getComputedStyle(el.closest("[data-sortable-item]")!).outlineStyle,
    }));
    await p.keyboard.press("ArrowDown");
    await pause(60);
    said.push(await status(p));
    const stepped = { order: await ids(p, list), focus: await p.evaluate(() => document.activeElement?.id) };
    await p.keyboard.press("ArrowDown");
    await p.keyboard.press("Space");
    await pause(400);
    said.push(await status(p));
    const kbDrop = {
      order: await ids(p, list),
      posted: await posted(p, "#cat-sortable-form", "order"),
      focus: await p.evaluate(() => document.activeElement?.id),
      ...(await residue(p)),
      changes: (await recorded(p)).changes,
    };
    check(
      up.pressed === "true" && up.lifted && up.ring === "solid" &&
        said[0] === "Build lifted. Position 2 of 5." && said[1] === "Build moved to position 3 of 5." &&
        said[2] === "Build dropped at position 4 of 5." && stepped.order === "review,brief,build,launch,retro" &&
        stepped.focus === "cat-sortable-list-handle-build",
      `data: sortable keyboard lift and move (${JSON.stringify({ up, said, stepped })})`,
    );
    check(
      kbDrop.order === "review,brief,launch,build,retro" && kbDrop.posted === kbDrop.order &&
        kbDrop.focus === "cat-sortable-list-handle-build" && clean(kbDrop) &&
        kbDrop.changes.length === changesBefore + 1 && kbDrop.changes.at(-1)?.fromIndex === 1 &&
        kbDrop.changes.at(-1)?.toIndex === 3,
      `data: sortable keyboard drop (${JSON.stringify(kbDrop)})`,
    );
    // Escape puts it back and says so; so does focus leaving; Home / End jump.
    await p.keyboard.press("Enter");
    await p.keyboard.press("Home");
    await pause(60);
    const home = await ids(p, list);
    await p.keyboard.press("Escape");
    await pause(400);
    const undone = { order: await ids(p, list), said: await status(p), ...(await residue(p)) };
    await p.keyboard.press("Enter");
    await p.keyboard.press("End");
    await pause(60);
    const end = await ids(p, list);
    await p.keyboard.press("Tab");
    await pause(400);
    const left = { order: await ids(p, list), said: await status(p), ...(await residue(p)) };
    check(
      home === "build,review,brief,launch,retro" && undone.order === "review,brief,launch,build,retro" &&
        undone.said.endsWith("Reorder cancelled. Build is back at position 4 of 5.") && clean(undone) &&
        end === "review,brief,launch,retro,build" && left.order === undone.order &&
        left.said.endsWith("Reorder cancelled. Build is back at position 4 of 5.") &&
        clean(left) && (await recorded(p)).changes.length === changesBefore + 1,
      `data: sortable Escape / focus leaving does not restore the order (${
        JSON.stringify({ home, undone, end, left })
      })`,
    );

    // labels: the wording is the caller's.
    await show(p, "#cat-sortable-labels");
    await p.focus("#cat-sortable-labels-handle-track1");
    const own = [
      await p.$eval(
        "#cat-sortable-labels-handle-track1",
        (el) =>
          `${el.getAttribute("aria-label")}|${
            document.getElementById(el.getAttribute("aria-describedby")!)?.textContent
          }`,
      ),
    ];
    await p.keyboard.press("Space");
    await pause(60);
    own.push(await status(p));
    await p.keyboard.press("ArrowDown");
    await pause(60);
    own.push(await status(p));
    await p.keyboard.press("Escape");
    await pause(300);
    own.push(await status(p));
    check(
      own.join("#") ===
        "Move Intro|Space picks up, arrows move, Space puts down, Escape undoes.#Picked up Intro, 1 of 3.#Intro is now 2 of 3.#Intro went back to 1 of 3.",
      `data: sortable labels are not the caller's wording (${own.join("#")})`,
    );

    // No handle: the item itself is the grip, for the pointer and the keyboard.
    const whole = "#cat-sortable-whole";
    await show(p, whole);
    const grab = await p.$eval(`${whole} [data-sortable-item="p1"]`, (el) => ({
      tab: el.getAttribute("tabindex"),
      grab: el.hasAttribute("data-sortable-grab"),
      handles: el.querySelectorAll("[data-sortable-handle]").length,
      described: !!document.getElementById(el.getAttribute("aria-describedby") ?? ""),
    }));
    const p3 = await rectOf(p, `${whole} [data-sortable-item="p3"]`);
    await carry(p, `${whole} [data-sortable-item="p1"]`, `${whole} [data-sortable-item="p1"]`, p3.x, p3.y + 4);
    await p.mouse.up();
    await pause(400);
    const wholeDrag = await ids(p, whole);
    await p.focus(`${whole} [data-sortable-item="p1"]`);
    await p.keyboard.press("Enter");
    await p.keyboard.press("ArrowUp");
    await p.keyboard.press("Enter");
    await pause(400);
    const wholeKeys = { order: await ids(p, whole), said: await status(p), ...(await residue(p)) };
    check(
      grab.tab === "0" && grab.grab && grab.handles === 0 && grab.described && wholeDrag === "p2,p3,p1,p4" &&
        wholeKeys.order === "p2,p1,p3,p4" && wholeKeys.said.endsWith("Reliability dropped at position 2 of 4.") &&
        clean(wholeKeys),
      `data: a handle-less sortable item is not its own grip (${JSON.stringify({ grab, wholeDrag, wholeKeys })})`,
    );

    // A row: sideways drag, kept to the row's axis.
    const row = "#cat-sortable-row";
    await show(p, row);
    const c3 = await rectOf(p, `${row} [data-sortable-item="col3"]`);
    await carry(p, "#cat-sortable-row-handle-col1", `${row} [data-sortable-item="col1"]`, c3.x + 10, c3.y + 60);
    const axis = await p.$eval(`${row} [data-sortable-item].is-dragging`, (el) => getComputedStyle(el).translate).catch(
      () => "",
    );
    await p.mouse.up();
    await pause(400);
    const rowOrder = await ids(p, row);
    check(
      rowOrder === "col2,col3,col1,col4" && /^-?[\d.]+px( 0px)?$/.test(axis) && !axis.startsWith("0px"),
      `data: horizontal sortable drag (${rowOrder}, translate ${axis})`,
    );
    // Right to left: the row is mirrored, so are the arrow keys.
    const rtl = "#cat-sortable-rtl";
    await show(p, rtl);
    const mirrored = await p.$eval(rtl, (el) => {
      const [a, b] = [...el.querySelectorAll("[data-sortable-item]")].map((i) => i.getBoundingClientRect().left);
      return a > b;
    });
    await p.focus("#cat-sortable-rtl-handle-rtl1");
    await p.keyboard.press("Space");
    await p.keyboard.press("ArrowLeft");
    await pause(60);
    const rtlKey = await ids(p, rtl);
    await p.keyboard.press("ArrowRight");
    await p.keyboard.press("Escape");
    await pause(300);
    const r3 = await rectOf(p, `${rtl} [data-sortable-item="rtl3"]`);
    await carry(p, "#cat-sortable-rtl-handle-rtl1", `${rtl} [data-sortable-item="rtl1"]`, r3.x - 10, r3.y);
    await p.mouse.up();
    await pause(400);
    const rtlDrag = await ids(p, rtl);
    check(
      mirrored && rtlKey === "rtl2,rtl1,rtl3,rtl4" && rtlDrag === "rtl2,rtl3,rtl1,rtl4",
      `data: right-to-left sortable row (${JSON.stringify({ mirrored, rtlKey, rtlDrag })})`,
    );

    // A grid: a tile moves freely and takes the nearest place; ↓ moves a row.
    const grid = "#cat-sortable-grid";
    await show(p, grid);
    const cols = await p.$eval(grid, (el) => {
      const tops = [...el.querySelectorAll("[data-sortable-item]")].map((i) => i.getBoundingClientRect().top);
      return tops.filter((t) => Math.abs(t - tops[0]!) < 2).length;
    });
    const tLast = await rectOf(p, `${grid} [data-sortable-item="tile8"]`);
    await carry(p, "#cat-sortable-grid-handle-tile1", `${grid} [data-sortable-item="tile1"]`, tLast.x, tLast.y, 14);
    await p.mouse.up();
    await pause(400);
    const gridDrag = await ids(p, grid);
    await p.focus("#cat-sortable-grid-handle-tile2");
    await p.keyboard.press("Space");
    await p.keyboard.press("ArrowDown");
    await p.keyboard.press("Space");
    await pause(400);
    const gridKey = (await ids(p, grid)).split(",").indexOf("tile2");
    check(
      cols >= 2 && cols < 8 && gridDrag === "tile2,tile3,tile4,tile5,tile6,tile7,tile8,tile1" && gridKey === cols,
      `data: sortable grid (${JSON.stringify({ cols, gridDrag, gridKey })})`,
    );

    // Table rows: the DataTable is the container, a row is the item, and
    // the hidden inputs — pointed at a form elsewhere — post in row order.
    const rows = "#cat-sortable-rows";
    await show(p, rows);
    const s3 = await rectOf(p, `${rows} tr[data-sortable-item="s3"]`);
    await carry(p, "#cat-sortable-rows-handle-s1", `${rows} tr[data-sortable-item="s1"]`, s3.x, s3.y + 4);
    const rowDrag = await p.$eval(`${rows} tr.is-dragging`, (el) => ({
      translate: getComputedStyle(el).translate,
      parent: el.parentElement!.tagName,
    })).catch(() => null);
    await p.mouse.up();
    await pause(400);
    const table = {
      order: await ids(p, rows),
      posted: await posted(p, "#cat-sortable-rows-form", "step"),
      cells: await p.$$eval(`${rows} tbody tr`, (trs) => trs.map((tr) => tr.children[1]!.textContent!.trim()).join()),
      ...(await residue(p)),
    };
    check(
      rowDrag?.parent === "TBODY" && !!rowDrag.translate && rowDrag.translate !== "none" &&
        table.order === "s2,s3,s1,s4" && table.posted === table.order &&
        table.cells === "Run the migration,Smoke test,Freeze the branch,Announce" && clean(table),
      `data: sortable table rows (${JSON.stringify({ rowDrag, table })})`,
    );

    // Near the edge of its scroll box the box scrolls, and the item goes with it.
    const scroll = "#cat-sortable-scroll";
    await show(p, "#cat-sortable-box");
    const boxRect = await rectOf(p, "#cat-sortable-box");
    const sh = await rectOf(p, "#cat-sortable-scroll-handle-stop1");
    await p.mouse.move(sh.x, sh.y);
    await p.mouse.down();
    await p.mouse.move(sh.x, boxRect.bottom - 8, { steps: 8 });
    await pause(900);
    const scrolled = await p.$eval("#cat-sortable-box", (el) => el.scrollTop);
    await p.mouse.up();
    await pause(400);
    const stop = (await ids(p, scroll)).split(",").indexOf("stop1");
    check(
      scrolled > 40 && stop > 4,
      `data: sortable does not scroll its box at the edge (scrollTop ${scrolled}, index ${stop})`,
    );

    // autosubmit: a drop that changed the order submits the form, once.
    await show(p, "#cat-sortable-auto");
    const submitsBefore = (await recorded(p)).submits.length;
    await p.focus("#cat-sortable-auto-handle-fav1");
    await p.keyboard.press("Space");
    await p.keyboard.press("Space"); // lifted and dropped where it was: nothing to submit
    await pause(60);
    const idle = (await recorded(p)).submits.length;
    await p.keyboard.press("Space");
    await p.keyboard.press("ArrowDown");
    await p.keyboard.press("Space");
    await pause(100);
    const auto = (await recorded(p)).submits.slice(submitsBefore);
    check(
      idle === submitsBefore && auto.length === 1 && auto[0]?.form === "cat-sortable-auto-form" &&
        auto[0]?.fields === "favourite=fav2&favourite=fav1&favourite=fav3",
      `data: sortable autosubmit (${JSON.stringify({ idle: idle - submitsBefore, auto })})`,
    );

    // disabled: handles are off and nothing drags.
    await show(p, "#cat-sortable-off");
    const offHandle = await rectOf(p, "#cat-sortable-off-handle-lock1");
    const offLast = await rectOf(p, '#cat-sortable-off [data-sortable-item="lock3"]');
    await p.mouse.move(offHandle.x, offHandle.y);
    await p.mouse.down();
    await p.mouse.move(offHandle.x, offLast.y, { steps: 8 });
    const offMid = await residue(p);
    await p.mouse.up();
    const off = {
      order: await ids(p, "#cat-sortable-off"),
      disabled: await p.$$eval(
        "#cat-sortable-off [data-sortable-handle]",
        (els) => els.every((el) => (el as HTMLButtonElement).disabled),
      ),
      posted: await p.$$eval(
        "#cat-sortable-off [data-sortable-value]",
        (els) => els.map((el) => (el as HTMLInputElement).value).join(),
      ),
    };
    check(
      off.order === "lock1,lock2,lock3" && off.disabled && off.posted === off.order && !offMid.sorting,
      `data: a disabled sortable still drags (${JSON.stringify({ off, offMid })})`,
    );

    // After a swap replaced the list: the new markup is wired and works.
    await show(p, "#cat-sortable-labels");
    await p.evaluate(() => {
      const old = document.querySelector("#cat-sortable-labels")!;
      const fresh = old.cloneNode(true) as HTMLElement;
      // What the server would send: none of the script's own marks.
      fresh.removeAttribute("data-sortable-ready");
      fresh.removeAttribute("data-sortable-help");
      fresh.querySelectorAll("[data-sortable-handle]").forEach((h) => {
        h.removeAttribute("aria-describedby");
        h.removeAttribute("aria-pressed");
      });
      old.replaceWith(fresh);
      fresh.dispatchEvent(new CustomEvent("rapid:swapped", { bubbles: true, detail: { method: "post" } }));
    });
    const rewired = await p.$eval("#cat-sortable-labels-handle-track1", (el) => ({
      pressed: el.getAttribute("aria-pressed"),
      help: document.getElementById(el.getAttribute("aria-describedby") ?? "")?.textContent,
    }));
    const swLast = await rectOf(p, '#cat-sortable-labels [data-sortable-item="track3"]');
    await carry(
      p,
      "#cat-sortable-labels-handle-track1",
      '#cat-sortable-labels [data-sortable-item="track1"]',
      swLast.x,
      swLast.y + 6,
    );
    await p.mouse.up();
    await pause(400);
    const swapped = { order: await ids(p, "#cat-sortable-labels"), ...(await residue(p)) };
    check(
      rewired.pressed === "false" && !!rewired.help?.startsWith("Space picks up") &&
        swapped.order === "track2,track3,track1" && clean(swapped),
      `data: a sortable list swapped in is not re-initialised (${JSON.stringify({ rewired, swapped })})`,
    );
    // A swap that takes the list away mid-drag leaves nothing behind.
    const gone = await rectOf(p, "#cat-sortable-labels-handle-track2");
    await p.mouse.move(gone.x, gone.y);
    await p.mouse.down();
    await p.mouse.move(gone.x, gone.y + 30, { steps: 4 });
    await p.evaluate(() => {
      const old = document.querySelector("#cat-sortable-labels")!;
      const holder = old.parentElement!;
      old.remove();
      holder.dispatchEvent(new CustomEvent("rapid:swapped", { bubbles: true, detail: { method: "post" } }));
    });
    const orphan = await residue(p);
    await p.mouse.up();
    check(
      clean(orphan),
      `data: a sortable list swapped away mid-drag leaves the page marked (${JSON.stringify(orphan)})`,
    );
    await p.close();
  });

  // Reduced motion: the order changes, nothing slides.
  await block("Sortable motion", async () => {
    const p = await open("sortable", { reduced: true });
    await show(p, "#cat-sortable-list");
    await p.focus("#cat-sortable-list-handle-brief");
    await p.keyboard.press("Space");
    await p.keyboard.press("ArrowDown");
    const still = await p.$eval("#cat-sortable-list", (el) => ({
      order: [...el.querySelectorAll("[data-sortable-item]")].map((i) => i.getAttribute("data-sortable-item")).join(),
      // The slides are script animations; reset.css's 0.01ms transitions are not motion.
      running: [...el.children].reduce(
        (n, c) => n + c.getAnimations().filter((a) => !(a instanceof CSSTransition)).length,
        0,
      ),
    }));
    await p.keyboard.press("Escape");
    check(
      still.order === "review,brief,build,launch,retro" && still.running === 0,
      `data: sortable still slides under reduced motion (${JSON.stringify(still)})`,
    );
    await p.close();
    // …and with motion allowed the neighbours do slide.
    const m = await open("sortable");
    await show(m, "#cat-sortable-list");
    // Slowed down, so counting the slides is not a race.
    await m.$eval("#cat-sortable-list", (el) => (el as HTMLElement).style.setProperty("--sortable-duration", "3s"));
    await m.focus("#cat-sortable-list-handle-brief");
    await m.keyboard.press("Space");
    await m.keyboard.press("ArrowDown");
    const sliding = await m.$eval(
      "#cat-sortable-list",
      (el) =>
        [...el.children].reduce(
          (n, c) => n + c.getAnimations().filter((a) => !(a instanceof CSSTransition)).length,
          0,
        ),
    );
    check(sliding >= 2, `data: sortable neighbours do not slide (FLIP) when an item moves (${sliding} animations)`);
    await m.close();
  });

  // A finger, at 375px: the handle drags at once; a handle-less item
  // lifts after a press-and-hold, and a quick swipe on it is not a drag.
  await block("Sortable touch", async () => {
    const p = await open("sortable", { width: 375, height: 800, touch: true });
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check(overflow <= 0, `data: sortable page overflows a phone by ${overflow}px`);
    const list = "#cat-sortable-list";
    await show(p, list);
    const from = await rectOf(p, "#cat-sortable-list-handle-brief");
    const to = await rectOf(p, `${list} [data-sortable-item="build"]`);
    const target = await p.$eval("#cat-sortable-list-handle-brief", (el) => {
      const r = el.getBoundingClientRect();
      return Math.min(r.width, r.height);
    });
    const pageY = await p.evaluate(() => scrollY);
    await p.touchscreen.touchStart(from.x, from.y);
    for (let i = 1; i <= 10; i++) await p.touchscreen.touchMove(from.x, from.y + ((to.y + 8 - from.y) * i) / 10);
    const midTouch = await residue(p);
    await p.touchscreen.touchEnd();
    await pause(400);
    const touched = {
      order: await ids(p, list),
      scrolled: (await p.evaluate(() => scrollY)) - pageY,
      ...(await residue(p)),
    };
    check(
      target >= 24 && midTouch.sorting && touched.order === "review,build,brief,launch,retro" &&
        touched.scrolled === 0 &&
        clean(touched),
      `data: sortable touch drag on a handle (${JSON.stringify({ target, midTouch, touched })})`,
    );
    const whole = "#cat-sortable-whole";
    await show(p, whole);
    const a = await rectOf(p, `${whole} [data-sortable-item="p1"]`);
    const b = await rectOf(p, `${whole} [data-sortable-item="p3"]`);
    // A swipe: the finger moves at once.
    await p.touchscreen.touchStart(a.x, a.y);
    for (let i = 1; i <= 6; i++) await p.touchscreen.touchMove(a.x, a.y + ((b.y - a.y) * i) / 6);
    const swipe = await residue(p);
    await p.touchscreen.touchEnd();
    await pause(200);
    const swiped = await ids(p, whole);
    await p.close();
    // A hold, then the move, on a page of its own: the swipe's momentum can go on after a pause that looks like rest,
    // and carries the item away from the point the finger is put down on.
    const h = await open("sortable", { width: 375, height: 800, touch: true });
    await show(h, whole);
    const a2 = await rectOf(h, `${whole} [data-sortable-item="p1"]`);
    const b2 = await rectOf(h, `${whole} [data-sortable-item="p3"]`);
    await h.touchscreen.touchStart(a2.x, a2.y);
    // The page counts the 300ms of the hold from the touch reaching it.
    await h.waitForFunction(() => document.documentElement.classList.contains("is-dragging"), {
      polling: 50,
      timeout: 5000,
    }).catch(() => {});
    const held = await residue(h);
    for (let i = 1; i <= 8; i++) await h.touchscreen.touchMove(a2.x, a2.y + ((b2.y + 6 - a2.y) * i) / 8);
    await h.touchscreen.touchEnd();
    await pause(400);
    const holdDrag = { order: await ids(h, whole), ...(await residue(h)) };
    check(
      !swipe.sorting && swiped === "p1,p2,p3,p4" && held.sorting && holdDrag.order === "p2,p3,p1,p4" && clean(holdDrag),
      `data: sortable handle-less touch (swipe vs hold) (${JSON.stringify({ swipe, swiped, held, holdDrag })})`,
    );
    await h.close();
  });

  // Without the script: no handles, Move up / Move down submit buttons, and
  // the order inputs are all there to post.
  await block("Sortable without JavaScript", async () => {
    const p = await open("sortable", { js: false });
    const plain = await p.evaluate(() => {
      const shown = (el: Element | null) => !!el && (el as HTMLElement).offsetParent !== null;
      const list = document.querySelector("#cat-sortable-list")!;
      const steps = [...list.querySelectorAll<HTMLButtonElement>(".sortable__moves button")];
      const form = document.querySelector<HTMLFormElement>("#cat-sortable-form")!;
      return {
        handles: [...document.querySelectorAll("[data-sortable-handle]")].filter(shown).length,
        steps: steps.filter(shown).map((b) => `${b.type}:${b.name}=${b.value}${b.disabled ? ":off" : ""}`),
        named: steps[1]?.getAttribute("aria-label"),
        posted: new FormData(form).getAll("order").join(),
        withStep: new FormData(form, steps[1]).get("order-down"),
        rows: new FormData(document.querySelector<HTMLFormElement>("#cat-sortable-rows-form")!).getAll("step").join(),
        noFallback: [...document.querySelectorAll("#cat-sortable-labels .sortable__moves")].filter(shown).length,
      };
    });
    check(
      plain.handles === 0 && plain.steps.length === 10 && plain.steps[0] === "submit:order-up=brief:off" &&
        plain.steps[1] === "submit:order-down=brief" && plain.steps[9] === "submit:order-down=retro:off" &&
        plain.named === "Move Write the brief down" && plain.posted === "brief,review,build,launch,retro" &&
        plain.withStep === "brief" && plain.rows === "s1,s2,s3,s4" && plain.noFallback === 0,
      `data: sortable without JavaScript (${JSON.stringify(plain)})`,
    );
    await p.close();
  });

  /* -------------------------------------------------------- InlineEdit */
  const state = (p: Page, id: string) =>
    p.$eval(`#${id}`, (root) => {
      const shown = (el: Element | null) => !!el && (el as HTMLElement).offsetParent !== null;
      const input = root.querySelector<HTMLInputElement | HTMLTextAreaElement>("[data-inline-edit-input]")!;
      const text = root.querySelector<HTMLButtonElement>("[data-inline-edit-open]")!;
      const active = document.activeElement;
      return {
        editing: root.hasAttribute("data-editing"),
        text: shown(text),
        input: shown(input),
        save: shown(root.querySelector("[data-inline-edit-save]")),
        cancel: shown(root.querySelector("[data-inline-edit-cancel]")),
        value: input.value,
        shownValue: root.querySelector("[data-inline-edit-value]")!.textContent,
        empty: root.querySelector("[data-inline-edit-value]")!.hasAttribute("data-empty"),
        focus: active === input ? "input" : active === text ? "text" : active?.tagName ?? "",
        selected: active === input && "selectionStart" in input ? `${input.selectionStart}-${input.selectionEnd}` : "",
        error: root.querySelector(".form-field__error")?.textContent ?? "",
        invalid: input.getAttribute("aria-invalid"),
        proxy: input.getAttribute("data-validate-proxy"),
        saving: root.hasAttribute("data-saving"),
        busy: root.getAttribute("aria-busy"),
        readOnly: input.readOnly,
        loading: !!root.querySelector("[data-inline-edit-save].btn--loading"),
      };
    });
  /** Submits are recorded, not navigated; `inline-edit:*` events too. */
  const trap = (p: Page) =>
    p.evaluate(() => {
      const w = globalThis as unknown as Probe;
      w.submits = [];
      w.events = [];
      for (const type of ["inline-edit:open", "inline-edit:cancel", "inline-edit:save"]) {
        document.addEventListener(type, (e) =>
          w.events.push(`${type.split(":")[1]}:${JSON.stringify((e as CustomEvent).detail)}`));
      }
      // Bubbling on document, like the rAPId runtime: with `window.fakeRuntime`
      // it also emits the runtime's rapid:request on the form's target.
      document.addEventListener("submit", (e) => {
        e.preventDefault();
        const form = e.target as HTMLFormElement;
        w.submits.push({
          form: form.id,
          fields: [...new FormData(form).entries()].map(([k, v]) =>
            `${k}=${v}`
          ).join("&"),
        });
        if (!w.fakeRuntime) {
          return;
        }
        const target = document.querySelector(form.getAttribute("data-target") ?? "") ?? form;
        target.dispatchEvent(
          new CustomEvent("rapid:request", { bubbles: true, detail: { url: form.action, method: "POST" } }),
        );
      });
    });
  const trapped = (p: Page) =>
    p.evaluate(() => ({
      submits: (globalThis as unknown as Probe).submits,
      events: (globalThis as unknown as Probe).events,
    }));
  /** Replaces the focused field's text by typing. */
  const type = async (p: Page, text: string) => {
    await p.evaluate(() => (document.activeElement as HTMLInputElement).select?.());
    await p.keyboard.press("Backspace");
    if (text) await p.keyboard.type(text);
  };

  await block("InlineEdit", async () => {
    const p = await open("inline-edit");
    await trap(p);

    // Reads as text; the text is a button that opens the field.
    await show(p, "#cat-ie-md");
    const idle = await state(p, "cat-ie-md");
    const named = await p.$eval("#cat-ie-md", (root) => ({
      tag: root.tagName,
      method: root.getAttribute("method"),
      button: root.querySelector("[data-inline-edit-open]")!.textContent,
      field: root.querySelector("[data-inline-edit-input]")!.getAttribute("aria-label"),
      icon: !!root.querySelector("[data-inline-edit-open] svg"),
    }));
    check(
      !idle.editing && idle.text && !idle.input && !idle.save && !idle.cancel && idle.proxy === "#cat-ie-md-text" &&
        named.tag === "FORM" && named.method === "post" && named.button === "Edit Client: Northwind Traders" &&
        named.field === "Client" && named.icon,
      `data: InlineEdit at rest is not text you can press (${JSON.stringify({ idle, named })})`,
    );
    await p.click("#cat-ie-md-text");
    const opened = await state(p, "cat-ie-md");
    check(
      opened.editing && !opened.text && opened.input && opened.save && opened.cancel && opened.focus === "input" &&
        opened.selected === "0-17" && opened.proxy === null,
      `data: InlineEdit does not open its field (${JSON.stringify(opened)})`,
    );
    // Escape: the value comes back, focus returns to the text.
    await type(p, "Contoso");
    await p.keyboard.press("Escape");
    const escaped = await state(p, "cat-ie-md");
    check(
      !escaped.editing && escaped.value === "Northwind Traders" && escaped.shownValue === "Northwind Traders" &&
        escaped.focus === "text" && escaped.text && !escaped.input,
      `data: InlineEdit Escape does not restore the value and the focus (${JSON.stringify(escaped)})`,
    );
    // Cancel: the same, by button (opened from the keyboard this time).
    await p.keyboard.press("Enter");
    await type(p, "Fabrikam");
    await p.click("#cat-ie-md [data-inline-edit-cancel]");
    const cancelled = await state(p, "cat-ie-md");
    check(
      !cancelled.editing && cancelled.value === "Northwind Traders" && cancelled.focus === "text",
      `data: InlineEdit Cancel does not restore the value and the focus (${JSON.stringify(cancelled)})`,
    );
    // Enter saves: the form itself submits, with the field's value.
    await p.click("#cat-ie-md-text");
    await type(p, "Contoso");
    await p.keyboard.press("Enter");
    const saved = await trapped(p);
    check(
      saved.submits.length === 1 && saved.submits[0]?.form === "cat-ie-md" &&
        saved.submits[0]?.fields === "title=Contoso" &&
        saved.events.join("|") ===
          'open:{"name":"title","value":"Northwind Traders"}|cancel:{"name":"title","value":"Northwind Traders"}|' +
            'open:{"name":"title","value":"Northwind Traders"}|cancel:{"name":"title","value":"Northwind Traders"}|' +
            'open:{"name":"title","value":"Northwind Traders"}|save:{"name":"title","value":"Contoso","previous":"Northwind Traders"}',
      `data: InlineEdit Enter does not submit the form (${JSON.stringify(saved)})`,
    );
    await p.keyboard.press("Escape");

    // Sizes: sm reads smaller than md, lg as a title; the controls follow.
    const sizes = await p.evaluate(() =>
      ["sm", "md", "lg"].map((size) => {
        const root = document.querySelector(`#cat-ie-${size}`)!;
        const text = root.querySelector("[data-inline-edit-value]")!;
        return { font: parseFloat(getComputedStyle(text).fontSize), weight: getComputedStyle(text).fontWeight };
      })
    );
    check(
      sizes[0]!.font < sizes[1]!.font && sizes[1]!.font < sizes[2]!.font && Number(sizes[2]!.weight) >= 600,
      `data: InlineEdit sizes (${JSON.stringify(sizes)})`,
    );

    // The pending state, from the runtime's own events — then the reply
    // replaces the component and focus goes to the new text.
    await show(p, "#cat-ie-rapid");
    await p.evaluate(() => ((globalThis as unknown as Probe).fakeRuntime = true));
    const rapidIdle = await p.$eval("#cat-ie-rapid", (root) => ({
      csrf: root.querySelector<HTMLInputElement>('input[type=hidden][name="_csrf"]')?.value,
      button: root.querySelector("[data-inline-edit-open]")!.textContent,
      save: root.querySelector("[data-inline-edit-save]")!.textContent,
      label: root.querySelector("label")?.textContent,
    }));
    // The visible label opens the editor too (its field is not drawn while shut).
    await p.click("#cat-ie-rapid label");
    const byLabel = await state(p, "cat-ie-rapid");
    await type(p, "Artemis");
    await p.keyboard.press("Enter");
    const pending = await state(p, "cat-ie-rapid");
    const sent = (await trapped(p)).submits.at(-1);
    check(
      rapidIdle.csrf === "catalogue-token" && rapidIdle.button === "Rename Project name: Apollo" &&
        rapidIdle.save === "Rename" && rapidIdle.label === "Project name" && byLabel.editing &&
        byLabel.focus === "input",
      `data: InlineEdit label, csrfToken and labels (${JSON.stringify({ rapidIdle, byLabel })})`,
    );
    check(
      pending.saving && pending.busy === "true" && pending.readOnly && pending.loading && pending.editing &&
        sent?.fields === "_csrf=catalogue-token&project=Artemis",
      `data: InlineEdit shows no pending state on rapid:request (${JSON.stringify({ pending, sent })})`,
    );
    await p.evaluate(() => {
      const old = document.querySelector("#cat-ie-rapid")!;
      const fresh = old.cloneNode(true) as HTMLElement;
      // The server's reply: the component at rest, with the saved value.
      for (const name of ["data-editing", "data-saving", "aria-busy"]) fresh.removeAttribute(name);
      const input = fresh.querySelector<HTMLInputElement>("[data-inline-edit-input]")!;
      input.setAttribute("value", "Artemis");
      input.removeAttribute("readonly");
      input.removeAttribute("data-validate-proxy");
      fresh.querySelector("[data-inline-edit-save]")!.classList.remove("btn--loading");
      fresh.querySelector("[data-inline-edit-value]")!.textContent = "Artemis";
      old.replaceWith(fresh);
      fresh.dispatchEvent(new CustomEvent("rapid:swapped", { bubbles: true, detail: { status: 200, method: "POST" } }));
    });
    const replaced = await state(p, "cat-ie-rapid");
    check(
      !replaced.editing && !replaced.saving && replaced.busy === null && replaced.shownValue === "Artemis" &&
        replaced.focus === "text" && replaced.proxy === "#cat-ie-rapid-text",
      `data: InlineEdit after the reply swapped in (${JSON.stringify(replaced)})`,
    );
    // A failed request: the editor stays open, says so, and a retry is not blocked. The press on the label is over
    // for form.js too (a timer of its own, which Chrome holds back while input arrives): it keeps the checks of a
    // press still under way for later.
    await p.evaluate(() => new Promise((r) => setTimeout(r, 0)));
    await p.keyboard.press("Enter");
    await type(p, "Gemini");
    await p.keyboard.press("Enter");
    await p.$eval(
      "#cat-ie-rapid",
      (root) =>
        root.dispatchEvent(new CustomEvent("rapid:error", { bubbles: true, detail: { status: 500, body: "" } })),
    );
    const failed = await state(p, "cat-ie-rapid");
    const retries = (await trapped(p)).submits.length;
    await p.keyboard.press("Enter");
    const retried = { count: (await trapped(p)).submits.length, ...(await state(p, "cat-ie-rapid")) };
    await p.$eval(
      "#cat-ie-rapid",
      (root) => root.dispatchEvent(new CustomEvent("rapid:error", { bubbles: true, detail: { status: 0, body: "" } })),
    );
    await p.keyboard.type("x");
    const edited = await state(p, "cat-ie-rapid");
    await p.keyboard.press("Escape");
    const after = await state(p, "cat-ie-rapid");
    check(
      failed.editing && !failed.saving && !failed.readOnly && !failed.loading && failed.busy === null &&
        failed.error === "The name was not saved." && failed.invalid === "true" && failed.focus === "input" &&
        failed.value === "Gemini" && retried.count === retries + 1 && retried.saving && retried.error === "" &&
        edited.error === "" && edited.value === "Geminix" && !after.editing && after.value === "Artemis" &&
        after.error === "",
      `data: InlineEdit after rapid:error (${JSON.stringify({ failed, retried, edited, after })})`,
    );
    // A save that fails in the same task as the click on Save, so before form.js counts that press as over: the message
    // waits for the press, and shows.
    const failNow = () =>
      p.evaluate(() =>
        addEventListener("submit", () =>
          document.querySelector("#cat-ie-rapid")!.dispatchEvent(
            new CustomEvent("rapid:error", { bubbles: true, detail: { status: 0, body: "" } }),
          ), { once: true })
      );
    const slotText = "#cat-ie-rapid .form-field__error";
    await p.click("#cat-ie-rapid-text");
    await type(p, "Gemini");
    await failNow();
    await p.click("#cat-ie-rapid [data-inline-edit-save]");
    await p.waitForSelector(slotText, { timeout: 2000 }).catch(() => {});
    const instant = await state(p, "cat-ie-rapid");
    check(
      instant.editing && !instant.saving && instant.error === "The name was not saved." && instant.invalid === "true" &&
        instant.focus === "input" && instant.value === "Gemini",
      `data: InlineEdit says nothing when a save fails at once (${JSON.stringify(instant)})`,
    );
    // The failure comes while something else is being pressed: the message shows once that press is over. An editor
    // left meanwhile (Escape) keeps no message.
    const failPressed = async (escape: boolean) => {
      await p.keyboard.press("Enter");
      await p.mouse.move(2, 2);
      await p.mouse.down();
      await p.$eval(
        "#cat-ie-rapid",
        (root) =>
          root.dispatchEvent(new CustomEvent("rapid:error", { bubbles: true, detail: { status: 0, body: "" } })),
      );
      if (escape) await p.keyboard.press("Escape");
      await p.mouse.up();
      if (!escape) await p.waitForSelector(slotText, { timeout: 2000 }).catch(() => {});
      await p.evaluate(() => new Promise((r) => setTimeout(r, 50)));
      return state(p, "cat-ie-rapid");
    };
    const held = await failPressed(false);
    const left = await failPressed(true);
    check(
      held.editing && held.error === "The name was not saved." && held.invalid === "true" && !left.editing &&
        left.error === "" && left.value === "Artemis",
      `data: InlineEdit when a save fails during a press (${JSON.stringify({ held, left })})`,
    );
    await p.evaluate(() => ((globalThis as unknown as Probe).fakeRuntime = false));

    // Native constraints, reported by form.js in the field's own slot.
    await show(p, "#cat-ie-required");
    await p.click("#cat-ie-required-text");
    const maxLength = await p.$eval(
      "#cat-ie-required-input",
      (el) => `${(el as HTMLInputElement).maxLength}|${(el as HTMLInputElement).required}`,
    );
    await type(p, "");
    const before = (await trapped(p)).submits.length;
    await p.keyboard.press("Enter");
    const missing = { count: (await trapped(p)).submits.length - before, ...(await state(p, "cat-ie-required")) };
    await p.keyboard.type("ACME!");
    const pattern = await state(p, "cat-ie-required");
    const slot = await p.$eval("#cat-ie-required", (root) => {
      const error = root.querySelector(".form-field__error")!;
      return {
        id: error.id,
        inField: error.parentElement!.classList.contains("inline-edit__field"),
        described: root.querySelector("[data-inline-edit-input]")!.getAttribute("aria-describedby"),
        novalidate: root.hasAttribute("novalidate"),
      };
    });
    await p.keyboard.press("Escape");
    const cleared = await state(p, "cat-ie-required");
    check(
      maxLength === "12|true" && missing.count === 0 && missing.editing && missing.error === "A handle is required." &&
        missing.invalid === "true" && missing.focus === "input" &&
        pattern.error === "Lowercase letters and digits only." && slot.id === "cat-ie-required-input-error" &&
        slot.inField && slot.described === slot.id && slot.novalidate && !cleared.editing && cleared.value === "acme" &&
        cleared.error === "" && cleared.invalid === null && cleared.focus === "text",
      `data: InlineEdit native constraints (${JSON.stringify({ maxLength, missing, pattern, slot, cleared })})`,
    );

    // The server's error: rendered open; Cancel goes back to what is stored.
    await show(p, "#cat-ie-error");
    const rejected = await state(p, "cat-ie-error");
    await p.click("#cat-ie-error [data-inline-edit-cancel]");
    const backed = await state(p, "cat-ie-error");
    check(
      rejected.editing && rejected.input && rejected.value === "spring sale" &&
        rejected.error === "A slug cannot contain spaces." && rejected.invalid === "true" && !backed.editing &&
        backed.value === "spring-sale" && backed.shownValue === "spring-sale" && backed.error === "" &&
        backed.invalid === null && backed.focus === "text",
      `data: InlineEdit server error and savedValue (${JSON.stringify({ rejected, backed })})`,
    );

    // blur: save / cancel / keep.
    const blurOut = async (id: string, text: string | null) => {
      await show(p, `#${id}`);
      await p.click(`#${id}-text`);
      if (text !== null) await type(p, text);
      const count = (await trapped(p)).submits.length;
      await p.click("h1");
      await pause(80);
      return { sent: (await trapped(p)).submits.slice(count), ...(await state(p, id)) };
    };
    const blurSave = await blurOut("cat-ie-blur-save", "Final");
    await p.$eval("#cat-ie-blur-save", (root) => {
      (root.querySelector("[data-inline-edit-input]") as HTMLInputElement).value = "Draft";
      root.querySelector<HTMLButtonElement>("[data-inline-edit-cancel]")!.click();
    });
    const blurSame = await blurOut("cat-ie-blur-save", null);
    const blurCancel = await blurOut("cat-ie-blur-cancel", "Final");
    const blurKeep = await blurOut("cat-ie-blur-keep", "Final");
    check(
      blurSave.sent.length === 1 && blurSave.sent[0]?.fields === "label=Final" && blurSame.sent.length === 0 &&
        !blurSame.editing && blurCancel.sent.length === 0 && !blurCancel.editing && blurCancel.value === "Draft" &&
        blurCancel.focus !== "text" && blurKeep.sent.length === 0 && blurKeep.editing && blurKeep.value === "Final",
      `data: InlineEdit blur modes (${JSON.stringify({ blurSave, blurSame, blurCancel, blurKeep })})`,
    );
    await p.$eval("#cat-ie-blur-keep [data-inline-edit-cancel]", (el) => (el as HTMLButtonElement).click());

    // multiline: Enter is a line, Ctrl+Enter saves; the text keeps its lines.
    await show(p, "#cat-ie-notes");
    const lines = await p.$eval("#cat-ie-notes [data-inline-edit-value]", (el) => ({
      space: getComputedStyle(el).whiteSpace,
      tall: el.getBoundingClientRect().height > parseFloat(getComputedStyle(el).lineHeight) * 1.5,
    }));
    await p.click("#cat-ie-notes-text");
    const area = await p.$eval("#cat-ie-notes-input", (el) => `${el.tagName}:${document.activeElement === el}`);
    const count = (await trapped(p)).submits.length;
    await p.keyboard.press("Enter");
    await p.keyboard.type("Done");
    const typed = (await trapped(p)).submits.length - count;
    await p.keyboard.down("Control");
    await p.keyboard.press("Enter");
    await p.keyboard.up("Control");
    const multi = (await trapped(p)).submits.slice(count);
    await p.keyboard.press("Escape");
    check(
      lines.space === "pre-line" && lines.tall && area === "TEXTAREA:true" && typed === 0 && multi.length === 1 &&
        /the day before\.\r?\nDone$/.test(multi[0]?.fields ?? ""),
      `data: InlineEdit multiline (${JSON.stringify({ lines, area, typed, multi })})`,
    );

    // placeholder: an empty value reads as the invitation; icons name themselves; disabled does not open.
    const misc = await p.evaluate(() => {
      const empty = document.querySelector("#cat-ie-empty [data-inline-edit-value]")!;
      const cell = document.querySelector("#cat-ie-cell-l1")!;
      const off = document.querySelector("#cat-ie-off")!;
      return {
        placeholder: empty.textContent,
        empty: empty.hasAttribute("data-empty"),
        quiet: getComputedStyle(empty).color !==
          getComputedStyle(document.querySelector("#cat-ie-md [data-inline-edit-value]")!).color,
        cellForm: cell.tagName === "FORM" && cell.closest("td") !== null &&
          cell.parentElement!.closest("form") === null,
        icons: [...cell.querySelectorAll(".inline-edit__actions button")].map((b) =>
          `${b.getAttribute("aria-label")}:${b.textContent!.trim()}`
        ).join(),
        offButton: off.querySelector<HTMLButtonElement>("[data-inline-edit-open]")!.disabled,
        offField: off.querySelector<HTMLInputElement>("[data-inline-edit-input]")!.disabled,
      };
    });
    check(
      misc.placeholder === "Add a tagline" && misc.empty && misc.quiet && misc.cellForm &&
        misc.icons === "Save:,Cancel:" &&
        misc.offButton && misc.offField,
      `data: InlineEdit placeholder / icons / disabled (${JSON.stringify(misc)})`,
    );
    await show(p, "#cat-ie-empty");
    await p.click("#cat-ie-empty-text");
    await p.keyboard.type("Fast links");
    await p.click("#cat-ie-empty [data-inline-edit-save]");
    const filled = (await trapped(p)).submits.at(-1);
    check(
      filled?.fields === "tagline=Fast links",
      `data: InlineEdit Save button does not submit (${JSON.stringify(filled)})`,
    );
    await p.keyboard.press("Escape");

    // form: false — no form of its own; the form around it posts it, and a
    // constraint that fails while the editor is shut is reported on the text.
    await show(p, "#cat-ie-form");
    const bare = await p.$eval("#cat-ie-inform", (root) => ({
      tag: root.tagName,
      forms: document.querySelectorAll("#cat-ie-form form").length,
      owner: (root.querySelector("[data-inline-edit-input]") as HTMLInputElement).form?.id,
      save: (root.querySelector("[data-inline-edit-save]") as HTMLButtonElement).type,
    }));
    await p.click("#cat-ie-inform-text");
    await type(p, "Countess Lovelace");
    const formCount = (await trapped(p)).submits.length;
    await p.keyboard.press("Enter");
    const outer = (await trapped(p)).submits.slice(formCount);
    await p.keyboard.press("Escape");
    await p.$eval("#cat-ie-inform-input", (el) => ((el as HTMLInputElement).value = ""));
    await p.click("#cat-ie-form button[type=submit]:not([data-inline-edit-save])");
    await pause(100);
    const shut = await p.$eval("#cat-ie-inform", (root) => ({
      error: root.querySelector(".form-field__error")?.textContent ?? "",
      marked: root.querySelector("[data-inline-edit-open]")!.getAttribute("aria-invalid"),
      focus: document.activeElement === root.querySelector("[data-inline-edit-open]"),
      underline: getComputedStyle(root.querySelector("[data-inline-edit-value]")!).textDecorationLine,
    }));
    const blocked = (await trapped(p)).submits.length - formCount - outer.length;
    await p.click("#cat-ie-inform-text");
    const moved = await p.$eval("#cat-ie-inform", (root) => ({
      input: root.querySelector("[data-inline-edit-input]")!.getAttribute("aria-invalid"),
      text: root.querySelector("[data-inline-edit-open]")!.getAttribute("aria-invalid"),
    }));
    await p.keyboard.press("Escape");
    check(
      bare.tag === "DIV" && bare.forms === 0 && bare.owner === "cat-ie-form" && bare.save === "submit" &&
        outer.length === 1 && outer[0]?.form === "cat-ie-form" &&
        outer[0]?.fields === "email=ada@example.com&display-name=Countess Lovelace" && blocked === 0 &&
        shut.error !== "" && shut.marked === "true" && shut.focus && shut.underline === "underline" &&
        moved.input === "true" && moved.text === null,
      `data: InlineEdit form: false (${JSON.stringify({ bare, outer, blocked, shut, moved })})`,
    );
    await p.close();
  });

  // A phone: the open editor wraps inside 375px.
  await block("InlineEdit at 375px", async () => {
    const p = await open("inline-edit", { width: 375, height: 800 });
    await show(p, "#cat-ie-lg");
    await p.click("#cat-ie-lg-text");
    await show(p, "#cat-ie-notes");
    await p.click("#cat-ie-notes-text");
    const phone = await p.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - innerWidth,
      inside: [...document.querySelectorAll("#cat-ie-lg input, #cat-ie-lg button, #cat-ie-notes textarea")].every(
        (el) => {
          const r = el.getBoundingClientRect();
          return r.width === 0 || (r.left >= 0 && r.right <= innerWidth);
        },
      ),
      target: Math.min(
        ...[...document.querySelectorAll(".inline-edit__text")].filter((el) => (el as HTMLElement).offsetParent).map((
          el,
        ) => el.getBoundingClientRect().height),
      ),
    }));
    check(
      phone.overflow <= 0 && phone.inside && phone.target >= 24,
      `data: InlineEdit at 375px (${JSON.stringify(phone)})`,
    );
    await p.close();
  });

  // Without the script: the form as it is — the field and Save, posting.
  await block("InlineEdit without JavaScript", async () => {
    const p = await open("inline-edit", { js: false });
    const plain = await p.evaluate(() => {
      const shown = (el: Element | null) => !!el && (el as HTMLElement).offsetParent !== null;
      const root = document.querySelector<HTMLFormElement>("#cat-ie-rapid")!;
      return {
        text: [...document.querySelectorAll("[data-inline-edit-open]")].filter(shown).length,
        cancel: [...document.querySelectorAll("[data-inline-edit-cancel]")].filter(shown).length,
        fields: [...document.querySelectorAll("[data-inline-edit-input]")].filter(shown).length,
        all: document.querySelectorAll("[data-inline-edit-input]").length,
        saves: [...document.querySelectorAll("[data-inline-edit-save]")].filter(shown).length,
        method: root.method,
        action: root.getAttribute("action"),
        posted: [...new FormData(root).entries()].map(([k, v]) => `${k}=${v}`).join("&"),
        saveType: root.querySelector<HTMLButtonElement>("[data-inline-edit-save]")!.type,
        required: root.querySelector<HTMLInputElement>("[data-inline-edit-input]")!.required,
        label: root.querySelector("label")!.htmlFor === root.querySelector("[data-inline-edit-input]")!.id,
        error: shown(document.querySelector("#cat-ie-error .form-field__error")),
      };
    });
    check(
      plain.text === 0 && plain.cancel === 0 && plain.fields === plain.all && plain.saves === plain.all &&
        plain.method === "post" && plain.action === "?rename" &&
        plain.posted === "_csrf=catalogue-token&project=Apollo" && plain.saveType === "submit" && plain.required &&
        plain.label && plain.error,
      `data: InlineEdit without JavaScript is not a plain posting form (${JSON.stringify(plain)})`,
    );
    await p.close();
  });
}

/**
 * The "Cards and card menus" round (2026-12-17): a card's ⋮ menu that a
 * right-click, Shift+F10 and the menu key open too; Card({ status }) in
 * every tone, in RTL and in forced colours; Card({ select }) as the card's
 * label; edit in place (CardEdit, a morphing swap, focus in and back,
 * Escape); tilt on a clickable card; CardGrid's bulk bar (count, select
 * all, posted fields, nothing moving) and keyboard reorder; 375px.
 */
export async function cardMocks(group: string): Promise<void> {
  if (group !== "cards") return;
  const open = async (name: string, width = 1280, media: { name: string; value: string }[] = []) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }, ...media]);
    await p.setViewport({ width, height: 900 });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (cards): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };
  const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));
  /** The centre of an element's box (scrolled into view first), for a real pointer press. */
  const centre = (p: Page, sel: string) =>
    p.$eval(sel, (el) => {
      el.scrollIntoView({ block: "center", behavior: "instant" });
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });

  {
    // 1 — one menu: the ⋮, a right-click on the card and Shift+F10 inside it open the same Dropdown.
    const p = await open("card");
    const at = await centre(p, "#cat-card-menu .card__body");
    await p.mouse.click(at.x, at.y, { button: "right" });
    await sleep(250);
    const right = await p.evaluate(() => {
      const panel = document.querySelector<HTMLElement>("#cat-card-menu-menu-panel")!;
      const trigger = document.querySelector<HTMLElement>("#cat-card-menu [data-row-actions]")!;
      return {
        open: !panel.hidden,
        expanded: trigger.getAttribute("aria-expanded"),
        focus: panel.contains(document.activeElement) ? document.activeElement!.textContent?.trim() : null,
        // Destructive items are POST forms that ask first.
        deleteForm: (() => {
          const del = [...panel.querySelectorAll("button")].find((b) => b.textContent?.trim() === "Delete");
          const form = del?.closest("form");
          return Boolean(form && form.method === "post" && del?.hasAttribute("data-confirm"));
        })(),
      };
    });
    check(
      right.open && right.expanded === "true" && right.focus === "Open",
      `card menu: a right-click on the card opens its ⋮ menu with focus on the first item (${JSON.stringify(right)})`,
    );
    check(right.deleteForm, "card menu: Delete is a POST form with data-confirm");
    await p.keyboard.press("Escape");
    await sleep(300);
    const closed = await p.evaluate(() => ({
      hidden: document.querySelector<HTMLElement>("#cat-card-menu-menu-panel")!.hidden,
      back: document.activeElement?.matches("#cat-card-menu [data-row-actions]") ?? false,
    }));
    check(closed.hidden && closed.back, `card menu: Escape closes it, focus back on the ⋮ (${JSON.stringify(closed)})`);

    // Shift+F10 from the title link of a linked card, and the menu key.
    await p.focus("#cat-card-menu-link .card__title-link");
    await p.keyboard.down("Shift");
    await p.keyboard.press("F10");
    await p.keyboard.up("Shift");
    await sleep(250);
    const shifted = await p.evaluate(() => {
      const panel = document.querySelector<HTMLElement>("#cat-card-menu-link-menu-panel")!;
      return { open: !panel.hidden, inside: panel.contains(document.activeElement) };
    });
    check(
      shifted.open && shifted.inside,
      `card menu: Shift+F10 inside the card opens it, focus in it (${JSON.stringify(shifted)})`,
    );
    await p.keyboard.press("Escape");
    await sleep(300);
    const menuKey = await p.evaluate(async () => {
      const link = document.querySelector<HTMLElement>("#cat-card-menu-link .card__title-link")!;
      link.focus();
      const e = new KeyboardEvent("keydown", { key: "ContextMenu", bubbles: true, cancelable: true });
      link.dispatchEvent(e);
      await new Promise((done) => setTimeout(done, 250));
      const panel = document.querySelector<HTMLElement>("#cat-card-menu-link-menu-panel")!;
      const opened = !panel.hidden && panel.contains(document.activeElement);
      document.activeElement?.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
      );
      // An icon strip shows every action from 768px: nothing hidden to open, the browser keeps its menu.
      const strip = document.querySelector<HTMLElement>("#cat-card-icons .card__body")!;
      const ctx = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
      strip.dispatchEvent(ctx);
      return { prevented: e.defaultPrevented, opened, iconsPrevented: ctx.defaultPrevented };
    });
    check(menuKey.prevented && menuKey.opened, `card menu: the menu key opens it too (${JSON.stringify(menuKey)})`);
    check(!menuKey.iconsPrevented, "card menu: a card whose icons are all shown leaves the browser's own menu");
    await p.close();

    // On a phone the icon strip folds into one kebab, which a right-click opens.
    const phone = await open("card", 375);
    const strip = await phone.evaluate(async () => {
      const body = document.querySelector<HTMLElement>("#cat-card-icons .card__body")!;
      body.scrollIntoView({ block: "center", behavior: "instant" });
      const ctx = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
      body.dispatchEvent(ctx);
      await new Promise((done) => setTimeout(done, 400));
      const sheet = document.querySelector<HTMLDialogElement>("dialog[data-action-sheet]");
      const strip = document.querySelector<HTMLElement>("#cat-card-icons .action-strip")!;
      return {
        prevented: ctx.defaultPrevented,
        opened: sheet ? sheet.open : strip.classList.contains("action-strip--expanded"),
        overflow: document.documentElement.scrollWidth - innerWidth,
      };
    });
    check(
      strip.prevented && strip.opened,
      `card menu at 375: a right-click opens the folded actions (${JSON.stringify(strip)})`,
    );
    check(strip.overflow <= 0, `card at 375: the page is ${strip.overflow}px too wide`);
    await phone.close();
  }

  {
    // 6 — status: the edge is the tone's colour at the start edge, the words are there too.
    const p = await open("card");
    const read = () =>
      p.evaluate(() =>
        ["success", "warning", "danger", "info", "neutral"].map((tone) => {
          const card = document.querySelector<HTMLElement>(`#cat-card-status-${tone}`)!;
          const cs = getComputedStyle(card);
          const probe = document.createElement("span");
          const token = { neutral: "--color-text-subtle" }[tone] ?? `--color-${tone}`;
          probe.style.color = `var(${token})`;
          card.append(probe);
          const want = getComputedStyle(probe).color;
          probe.remove();
          return {
            tone,
            left: parseFloat(cs.borderLeftWidth),
            right: parseFloat(cs.borderRightWidth),
            colour: cs.borderLeftColor === want,
            rightColour: cs.borderRightColor === want,
            words: card.textContent?.replace(/\s+/g, " ").trim(),
            badge: Boolean(card.querySelector(".badge.card__status")),
          };
        })
      );
    const ltr = await read();
    for (const s of ltr) {
      check(
        s.left === 4 && s.right === 1 && s.colour,
        `card status ${s.tone}: a 4px edge in its tone at the start (${JSON.stringify(s)})`,
      );
    }
    check(
      ltr.find((s) => s.tone === "success")?.words?.includes("Live") &&
        ltr.find((s) => s.tone === "neutral")?.words?.includes("Paused") &&
        !ltr.find((s) => s.tone === "neutral")?.badge,
      `card status: the state is in words, as a badge or screen-reader text (${
        JSON.stringify(ltr.map((s) => s.words))
      })`,
    );
    await p.evaluate(() => document.documentElement.setAttribute("dir", "rtl"));
    const rtl = await read();
    check(
      rtl.every((s) => s.right === 4 && s.left === 1 && s.rightColour),
      `card status in RTL: the edge moves to the right (${JSON.stringify(rtl.map((s) => [s.left, s.right]))})`,
    );
    await p.close();
    const forced = await open("card", 1280, [{ name: "forced-colors", value: "active" }]);
    const edge = await forced.$eval(
      "#cat-card-status-danger",
      (el) => parseFloat(getComputedStyle(el).borderLeftWidth),
    );
    check(edge >= 6, `card status in forced colours: the edge stays a thick border (${edge}px)`);
    await forced.close();
  }

  {
    // Select: a card that is no link is its checkbox's label.
    const p = await open("card");
    // The footer sits above the stretched label (its controls keep their clicks): press the header's text.
    const head = await centre(p, "#cat-card-select .card__subtitle");
    await p.mouse.click(head.x, head.y);
    await sleep(50);
    const picked = await p.$eval("#cat-card-select", (card) => ({
      checked: card.querySelector<HTMLInputElement>("[data-card-select]")!.checked,
      selected: card.classList.contains("card--selected"),
    }));
    check(picked.checked && picked.selected, `card select: a click on the card ticks it (${JSON.stringify(picked)})`);
    await p.close();
  }

  {
    // 3 — edit in place: Edit swaps the card for its form (a View Transition morph), Save swaps it back.
    const p = await open("card");
    const settle = () =>
      p.evaluate(async () => {
        await new Promise((done) => setTimeout(done, 350));
        // deno-lint-ignore no-explicit-any
        await (document as any).activeViewTransition?.finished.catch(() => {});
      });
    const edit = await centre(p, "#cat-card-edit [data-card-edit]");
    const name = await p.$eval(
      "#cat-card-edit",
      (el) => (el as HTMLElement).style.getPropertyValue("view-transition-name"),
    );
    await p.mouse.click(edit.x, edit.y);
    await settle();
    const form = await p.evaluate(() => {
      const f = document.querySelector<HTMLFormElement>("#cat-card-edit")!;
      return {
        tag: f.tagName,
        morph: f.style.getPropertyValue("view-transition-name"),
        focus: document.activeElement?.id,
        swap: f.dataset.swap,
        inForm: Boolean(f.parentElement?.closest("form")),
      };
    });
    check(
      name === "morph-cat-card-edit" && form.tag === "FORM" && form.morph === name && form.swap === "outer" &&
        !form.inForm,
      `card edit: Edit swaps the card for its form, both named for the morph (${name}, ${JSON.stringify(form)})`,
    );
    check(form.focus === "cat-card-edit-name", `card edit: focus moves to the form's first field (${form.focus})`);
    await p.$eval("#cat-card-edit-name", (el) => ((el as HTMLInputElement).value = ""));
    await p.type("#cat-card-edit-name", "Acme Group");
    await p.keyboard.press("Enter");
    await settle();
    const saved = await p.evaluate(() => {
      const card = document.querySelector<HTMLElement>("#cat-card-edit")!;
      return {
        tag: card.tagName,
        title: card.querySelector(".card__title")?.textContent?.trim(),
        focus: document.activeElement?.matches("#cat-card-edit [data-card-edit]") ?? false,
      };
    });
    check(
      saved.tag === "DIV" && saved.title === "Acme Group" && saved.focus,
      `card edit: Save swaps the card back with the new name, focus on Edit (${JSON.stringify(saved)})`,
    );
    await p.keyboard.press("Enter"); // Edit again, from the keyboard
    await settle();
    await p.keyboard.press("Escape");
    await settle();
    const cancelled = await p.evaluate(() => ({
      tag: document.querySelector("#cat-card-edit")!.tagName,
      focus: document.activeElement?.matches("#cat-card-edit [data-card-edit]") ?? false,
    }));
    check(
      cancelled.tag === "DIV" && cancelled.focus,
      `card edit: Escape cancels back to the card (${JSON.stringify(cancelled)})`,
    );
    await p.close();
  }

  {
    // 5 — tilt on a clickable card: the hover lift is a translate, so the tilt's transform survives it.
    const p = await open("card");
    const box = await p.$eval("#cat-card-tilt", (el) => {
      el.scrollIntoView({ block: "center", behavior: "instant" });
      const r = el.getBoundingClientRect();
      return { x: r.left, y: r.top, w: r.width, h: r.height };
    });
    // The tilt follows the pointer's speed and fades at rest, while the lift takes its own time: read as they pass.
    const states = await record(p, () => {
      const el = document.querySelector("#cat-card-tilt")!;
      const cs = getComputedStyle(el);
      return {
        transform: cs.transform,
        translate: cs.translate,
        shine: el.classList.contains("is-tilting"),
        // The lift is for a fine pointer that hovers.
        fine: matchMedia("(hover: hover) and (pointer: fine)").matches,
      };
    });
    // Stay inside: a point on the right edge is outside the card and ends the hover.
    for (let i = 1; i <= 7; i++) await p.mouse.move(box.x + (box.w * i) / 8, box.y + box.h / 2, { steps: 1 });
    type Tilt = { transform: string; translate: string; shine: boolean; fine: boolean };
    const both = (s: Tilt) =>
      s.transform.startsWith("matrix3d") && s.shine &&
      (s.fine ? /^0px -[\d.]+px$/.test(s.translate) : s.translate === "none");
    const lifted = (s: Tilt) => s.translate === (s.fine ? "0px -2px" : "none");
    const t = await states.until(both);
    const end = await states.until(lifted);
    check(
      both(t) && lifted(end),
      `card tilt: the card tilts (transform) while lifted (translate) under the pointer (${
        JSON.stringify({ t, end })
      })`,
    );
    await p.close();
  }

  {
    // 2 — selectable cards with a bulk bar: the DataTable's idiom.
    const p = await open("card-grid");
    const at = await centre(p, "#cat-cg-bulk-launch .card__subtitle");
    const before = await p.evaluate(() => {
      const grid = document.querySelector<HTMLElement>("#cat-cg-bulk")!;
      const bar = grid.querySelector<HTMLElement>("[data-card-grid-bar]")!;
      const all = bar.querySelector<HTMLElement>("[data-card-grid-all]")!;
      return {
        active: bar.classList.contains("is-active"),
        all: all.checkVisibility() ? all.textContent : null,
        actions: bar.querySelector<HTMLElement>(".card-grid__actions")!.checkVisibility(),
        top: document.querySelector("#cat-cg-bulk-launch")!.getBoundingClientRect().top,
        inForm: [...grid.querySelectorAll(".card")].some((c) => c.closest("form")),
        joined: [...grid.querySelectorAll<HTMLInputElement>("[data-card-select]")].every((b) =>
          b.form?.id === "cat-cg-bulk-bulk"
        ),
      };
    });
    check(
      !before.active && before.all === "Select 6 on this page" && !before.actions,
      `card grid: at rest the bar offers Select all and nothing else (${JSON.stringify(before)})`,
    );
    check(
      !before.inForm && before.joined,
      "card grid: the cards are in no form; their boxes join the bulk form by `form`",
    );
    await p.mouse.click(at.x, at.y);
    await sleep(80);
    const one = await p.evaluate(() => {
      const bar = document.querySelector<HTMLElement>("#cat-cg-bulk [data-card-grid-bar]")!;
      return {
        active: bar.classList.contains("is-active"),
        count: bar.querySelector("[data-card-grid-count]")!.textContent,
        ink: getComputedStyle(bar).backgroundColor,
        top: document.querySelector("#cat-cg-bulk-launch")!.getBoundingClientRect().top,
        selected: document.querySelector("#cat-cg-bulk-launch")!.classList.contains("card--selected"),
      };
    });
    check(
      one.active && one.count === "1 selected" && one.selected && one.ink !== "rgba(0, 0, 0, 0)",
      `card grid: ticking a card turns the bar to ink with the count (${JSON.stringify(one)})`,
    );
    check(
      Math.abs(one.top - before.top) < 1,
      `card grid: nothing moves when the bar turns active (${before.top} → ${one.top})`,
    );
    await p.click("#cat-cg-bulk [data-card-grid-all]");
    await sleep(50);
    const all = await p.evaluate(() => {
      const bar = document.querySelector<HTMLElement>("#cat-cg-bulk [data-card-grid-bar]")!;
      return {
        count: bar.querySelector("[data-card-grid-count]")!.textContent,
        allHidden: bar.querySelector<HTMLElement>("[data-card-grid-all]")!.hidden,
        focus: document.activeElement?.matches("[data-card-grid-clear]") ?? false,
      };
    });
    check(
      all.count === "6 selected" && all.allHidden && all.focus,
      `card grid: Select all ticks all six (${JSON.stringify(all)})`,
    );
    const posted = await p.evaluate(() => {
      const form = document.querySelector<HTMLFormElement>("#cat-cg-bulk-bulk")!;
      let fields: [string, string][] = [];
      form.addEventListener("submit", (e) => {
        fields = [...new FormData(form, e.submitter).entries()].map(([k, v]) => [k, String(v)]);
        e.preventDefault();
      }, { once: true });
      form.querySelector<HTMLButtonElement>("button[value='tag']")!.click();
      return { fields, method: form.method, swap: form.dataset.swap, target: form.dataset.target };
    });
    const selected = posted.fields.filter(([k]) => k === "selected").map(([, v]) => v);
    check(
      selected.join(",") === "launch,price,web26,docs,jobs,up" &&
        posted.fields.some(([k, v]) => k === "op" && v === "tag") &&
        posted.method === "post" && posted.swap === "outer" && posted.target === "#cat-cg-bulk",
      `card grid: the bulk form posts selected + op and swaps the grid (${JSON.stringify(posted)})`,
    );
    await p.click("#cat-cg-bulk [data-card-grid-clear]");
    await sleep(50);
    const cleared = await p.evaluate(() => ({
      active: document.querySelector("#cat-cg-bulk [data-card-grid-bar]")!.classList.contains("is-active"),
      ticked: document.querySelectorAll("#cat-cg-bulk [data-card-select]:checked").length,
      focus: document.activeElement?.matches("[data-card-grid-all]") ?? false,
    }));
    check(
      !cleared.active && cleared.ticked === 0 && cleared.focus,
      `card grid: Clear unticks all, focus on Select all (${JSON.stringify(cleared)})`,
    );

    // A server-rendered selection shows the bar at once; a card with selectable: false has no box.
    const all2 = await p.evaluate(() => ({
      active: document.querySelector("#cat-cg-all [data-card-grid-bar]")!.classList.contains("is-active"),
      count: document.querySelector("#cat-cg-all [data-card-grid-count]")!.textContent,
      system: Boolean(document.querySelector("#cat-cg-all-system [data-card-select]")),
    }));
    check(
      all2.active && all2.count === "1 group selected" && !all2.system,
      `card grid: rendered selection and opt-out (${JSON.stringify(all2)})`,
    );
    // Right-click a grid card: its own menu.
    const spot = await centre(p, "#cat-cg-all-docs .card__subtitle");
    await p.mouse.click(spot.x, spot.y, { button: "right" });
    await sleep(250);
    const gridMenu = await p.evaluate(() => {
      const panel = document.querySelector<HTMLElement>("#cat-cg-all-docs-menu-panel")!;
      return { open: !panel.hidden, inside: panel.contains(document.activeElement) };
    });
    check(
      gridMenu.open && gridMenu.inside,
      `card grid: a right-click on a card opens that card's menu (${JSON.stringify(gridMenu)})`,
    );
    await p.keyboard.press("Escape");

    // 4 — reorder from the keyboard, across and down the grid.
    const order = () =>
      p.$$eval("#cat-cg-sort [data-sortable-value]", (els) => els.map((el) => (el as HTMLInputElement).value));
    const start = await order();
    await p.focus("#cat-cg-sort-handle-clicks");
    await p.keyboard.press("Space");
    await p.keyboard.press("ArrowRight");
    await p.keyboard.press("Space");
    await sleep(400);
    const across = await order();
    const cols = await p.$eval(
      "#cat-cg-sort .card-grid__items",
      (el) => getComputedStyle(el).gridTemplateColumns.split(" ").length,
    );
    await p.focus("#cat-cg-sort-handle-clicks");
    await p.keyboard.press("Space");
    await p.keyboard.press("ArrowDown");
    await p.keyboard.press("Space");
    await sleep(400);
    const down = await order();
    const focus = await p.evaluate(() => document.activeElement?.id);
    check(
      start[0] === "clicks" && across[1] === "clicks" && across[0] === "countries" &&
        down.indexOf("clicks") === 1 + cols &&
        focus === "cat-cg-sort-handle-clicks",
      `card grid sortable: Space + arrows move a card across and down a row (${cols} columns; ${start} → ${across} → ${down}; focus ${focus})`,
    );
    await p.close();

    // 375: one column, nothing sideways.
    const phone = await open("card-grid", 375);
    const narrow = await phone.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - innerWidth,
      cols: getComputedStyle(document.querySelector("#cat-cg-bulk .card-grid__items")!).gridTemplateColumns.split(" ")
        .length,
    }));
    check(
      narrow.overflow <= 0 && narrow.cols === 1,
      `card grid at 375: one column, no overflow (${JSON.stringify(narrow)})`,
    );
    await phone.close();
  }
}

/**
 * Round 4: the Kanban board. A pointer drag across columns (DOM order,
 * counts, the event's detail, the placeholder and target mid-drag), the
 * keyboard (lift, move, drop, cancel, a refused move) with the live text,
 * the server board's posted fields, a WIP limit clearing, the no-script
 * move menus (present, hidden with the script, shown without it) and the
 * phone layout.
 */
export async function kanbanRound4(group: string): Promise<void> {
  if (group !== "data") return;
  const open = async (width = 1280, js = true) => {
    const p = await browser.newPage();
    await p.setJavaScriptEnabled(js);
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width, height: 900 });
    p.on("pageerror", (e) => fail(`${fileOf("kanban")} (round 4): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf("kanban")}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };
  const p = await open();
  const centre = (selector: string) =>
    p.evaluate((s) => {
      const el = document.querySelector<HTMLElement>(s)!;
      el.scrollIntoView({ block: "center", behavior: "instant" });
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, bottom: r.bottom };
    }, selector);
  const board = (id: string) =>
    p.evaluate((id) => {
      const root = document.getElementById(id)!;
      return [...root.querySelectorAll<HTMLElement>("[data-kanban-column]")].map((col) => ({
        id: col.dataset.kanbanColumn,
        cards: [...col.querySelectorAll<HTMLElement>("[data-kanban-card]")].map((c) => c.dataset.kanbanCard),
        count: col.querySelector("[data-kanban-count-text]")!.textContent,
        spoken: col.querySelector("[data-kanban-count-spoken]")!.textContent,
        over: col.hasAttribute("data-over"),
        empty: !col.querySelector<HTMLElement>("[data-kanban-empty]")!.hidden,
      }));
    }, id);
  // A move is said once the arrows rest, and the announcer speaks a beat later.
  const live = async () => {
    await pause(250);
    return await p.evaluate(() => document.querySelector("[data-ui-announcer]")?.textContent ?? "");
  };
  await p.evaluate(() => {
    const w = globalThis as unknown as { kanbanMoves: unknown[]; kanbanRefuse: boolean };
    w.kanbanMoves = [];
    document.addEventListener("kanban:move", (e) => {
      w.kanbanMoves.push((e as CustomEvent).detail);
      if (w.kanbanRefuse) e.preventDefault();
    });
  });
  const moves = () => p.evaluate(() => (globalThis as unknown as { kanbanMoves: unknown[] }).kanbanMoves);

  /** Drags `card` by mouse to just below `below`, checking the drag mid-way. */
  const dragTo = async (card: string, below: string) => {
    const from = await centre(card);
    await p.mouse.move(from.x, from.y);
    await p.mouse.down();
    await p.mouse.move(from.x + 3, from.y + 1); // under the threshold: still a press
    const press = await p.$eval(card, (el) => el.classList.contains("is-dragging"));
    // The goal is measured again at every step: the gap opening moves the cards below it.
    const goal = () =>
      p.evaluate((s) => {
        const r = document.querySelector(s)!.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.bottom + 12 };
      }, below);
    for (let i = 1; i <= 12; i++) {
      const to = await goal();
      await p.mouse.move(from.x + ((to.x - from.x) * i) / 12, from.y + ((to.y - from.y) * i) / 12);
    }
    for (let i = 0; i < 3; i++) {
      const to = await goal();
      await p.mouse.move(to.x, to.y);
      await pause(60);
    }
    await pause(80);
    const mid = await p.evaluate((s) => {
      const el = document.querySelector<HTMLElement>(s)!;
      const ph = document.querySelector("[data-kanban-placeholder]");
      return {
        dragging: el.classList.contains("is-dragging"),
        fixed: getComputedStyle(el).position,
        placeholderIn: ph?.closest<HTMLElement>("[data-kanban-column]")?.dataset.kanbanColumn ?? null,
        target: document.querySelector<HTMLElement>("[data-kanban-target]")?.dataset.kanbanColumn ?? null,
      };
    }, card);
    await p.mouse.up();
    await pause(320);
    const after = await p.evaluate((s) => ({
      dragging: document.querySelector(s)!.classList.contains("is-dragging"),
      placeholders: document.querySelectorAll("[data-kanban-placeholder]").length,
    }), card);
    return { press, mid, after };
  };

  // Pointer: "Write the migration guide" from To do to the end of In progress.
  const drag = await dragTo("#cat-kanban-client-card-c1", "#cat-kanban-client-card-c5");
  const afterDrag = await board("cat-kanban-client");
  const dragMoves = await moves();
  if (
    drag.press || !drag.mid.dragging || drag.mid.fixed !== "fixed" || drag.mid.placeholderIn !== "doing" ||
    drag.mid.target !== "doing" || drag.after.dragging || drag.after.placeholders !== 0
  ) {
    fail(`kanban: a pointer drag did not follow, mark and land (${JSON.stringify(drag)})`);
  }
  if (
    JSON.stringify(afterDrag[0].cards) !== '["c2","c3"]' || JSON.stringify(afterDrag[1].cards) !== '["c4","c5","c1"]' ||
    afterDrag[0].count !== "2" || afterDrag[1].count !== "3" || afterDrag[1].spoken !== "Cards: 3" ||
    JSON.stringify(dragMoves) !== JSON.stringify([{ id: "c1", from: "todo", to: "doing", fromIndex: 0, toIndex: 2 }])
  ) {
    fail(
      `kanban: a drag across columns left the wrong order, counts or event (${
        JSON.stringify({ afterDrag, dragMoves })
      })`,
    );
  }
  if (!(await live()).startsWith("Write the migration guide dropped in In progress, position 3 of 3")) {
    fail(`kanban: the pointer drop was not announced ("${await live()}")`);
  }

  // Keyboard: lift "Audit focus rings…", → to In progress, ↓ once, drop.
  await p.focus("#cat-kanban-client-card-c2");
  const said: string[] = [];
  for (const key of [" ", "ArrowRight", "ArrowDown", " "] as KeyInput[]) {
    await p.keyboard.press(key);
    said.push(await live());
  }
  const afterKeys = await board("cat-kanban-client");
  const keyMove = (await moves()).at(-1);
  const focusKept = await p.evaluate(() => document.activeElement?.id);
  const expected = [
    "Audit focus rings in forced colours lifted. To do, position 1 of 2.",
    "Moved Audit focus rings in forced colours to In progress, position 1 of 4.",
    "Moved Audit focus rings in forced colours to In progress, position 2 of 4.",
    "Audit focus rings in forced colours dropped in In progress, position 2 of 4.",
  ];
  if (JSON.stringify(said) !== JSON.stringify(expected)) {
    fail(`kanban: the keyboard steps were announced wrongly (${JSON.stringify(said)})`);
  }
  if (
    JSON.stringify(afterKeys[1].cards) !== '["c4","c2","c5","c1"]' || afterKeys[0].count !== "1" ||
    JSON.stringify(keyMove) !== JSON.stringify({ id: "c2", from: "todo", to: "doing", fromIndex: 0, toIndex: 1 }) ||
    focusKept !== "cat-kanban-client-card-c2"
  ) {
    fail(
      `kanban: a keyboard move left the wrong order, count, event or focus (${
        JSON.stringify({ afterKeys, keyMove, focusKept })
      })`,
    );
  }

  // Escape puts it back; a refused move goes back too.
  await p.focus("#cat-kanban-client-card-c3");
  await p.keyboard.press(" ");
  await p.keyboard.press("ArrowRight");
  const away = (await board("cat-kanban-client"))[0];
  await p.keyboard.press("Escape");
  const cancelled = await live();
  const home = await board("cat-kanban-client");
  if (
    away.cards.length !== 0 || !away.empty || JSON.stringify(home[0].cards) !== '["c3"]' || home[0].empty ||
    !cancelled.endsWith("Move cancelled. Pin ApexCharts 7.5 is back in To do, position 1 of 1.")
  ) {
    fail(`kanban: Escape did not put the lifted card back (${JSON.stringify({ away, home, cancelled })})`);
  }
  await p.evaluate(() => ((globalThis as unknown as { kanbanRefuse: boolean }).kanbanRefuse = true));
  await p.keyboard.press(" ");
  await p.keyboard.press("ArrowRight");
  await p.keyboard.press(" ");
  const refused = await board("cat-kanban-client");
  const refusedSaid = await live();
  await p.evaluate(() => ((globalThis as unknown as { kanbanRefuse: boolean }).kanbanRefuse = false));
  if (
    JSON.stringify(refused[0].cards) !== '["c3"]' || refused[1].count !== "4" ||
    !refusedSaid.includes("Move cancelled")
  ) {
    fail(`kanban: a refused kanban:move did not send the card back (${JSON.stringify({ refused, refusedSaid })})`);
  }
  // A locked card neither lifts nor drags.
  const locked = await p.$eval("#cat-kanban-client-card-c6", (el) => el.hasAttribute("tabindex"));
  if (locked) fail("kanban: a locked card is focusable for a lift");

  // The server board: a drop posts card / from / column / index (the static stand-in echoes them).
  await dragTo("#cat-kanban-server-card-c1", "#cat-kanban-server-card-c7");
  await pause(400);
  const posted = await p.$eval("#cat-kanban-posted", (el) => el.textContent!.replace(/\s+/g, " ").trim());
  if (posted !== "Posted card=c1 from=todo column=done index=2") {
    fail(`kanban: the server board did not post the move's fields ("${posted}")`);
  }

  // WIP: Review is over 4/3; moving one card to Ready clears it.
  const wipBefore = await board("cat-kanban-wip");
  const overShown = await p.$eval("#cat-kanban-wip-col-review .kanban__over", (el) => getComputedStyle(el).display);
  await p.focus("#cat-kanban-wip-card-w6");
  for (const key of [" ", "ArrowLeft", " "] as KeyInput[]) await p.keyboard.press(key);
  const wipAfter = await board("cat-kanban-wip");
  if (
    !wipBefore[1].over || overShown === "none" || wipBefore[1].count !== "4 / 3" || wipAfter[1].over ||
    wipAfter[1].count !== "3 / 3" || wipAfter[0].count !== "3 / 5" || wipAfter[0].spoken !== "Cards: 3 of 5"
  ) {
    fail(`kanban: the WIP limit mark did not follow the count (${JSON.stringify({ wipBefore, overShown, wipAfter })})`);
  }

  // The Move menus: one per movable card, in its corner; a board with an action posts them without the script.
  const menus = await p.evaluate(() => {
    const server = document.getElementById("cat-kanban-server")!;
    const menus = [...server.querySelectorAll<HTMLElement>(".kanban__move")];
    const form = menus[0]?.querySelector<HTMLFormElement>("form");
    return {
      count: menus.length,
      cards: server.querySelectorAll("[data-kanban-card]:not([data-kanban-locked])").length,
      display: menus.map((m) => getComputedStyle(m).display),
      method: form?.getAttribute("method"),
      fields: form ? [...new FormData(form).keys()] : [],
      buttons: form ? [...form.querySelectorAll("button[name=column]")].map((b) => (b as HTMLButtonElement).value) : [],
      client: document.querySelectorAll("#cat-kanban-client .kanban__move").length,
    };
  });
  if (
    menus.count === 0 || menus.count !== menus.cards || menus.display.some((d) => d === "none") ||
    menus.method !== "post" || !menus.fields.includes("card") || !menus.fields.includes("from") ||
    menus.buttons.length !== 3 || menus.client !== 6
  ) {
    fail(`kanban: the Move menus are missing or wrong (${JSON.stringify(menus)})`);
  }
  await p.close();

  const nojs = await open(1280, false);
  const plain = await nojs.$$eval(
    "#cat-kanban-server .kanban__move",
    (els) => els.map((el) => getComputedStyle(el).display),
  );
  if (!plain.length || plain.some((d) => d === "none")) {
    fail(`kanban: without the script the move menus do not show (${JSON.stringify(plain)})`);
  }
  await nojs.close();

  // A phone: no page overflow, the board scrolls sideways a column at a time.
  const phone = await open(375);
  const narrow = await phone.evaluate(() => {
    const track = document.querySelector<HTMLElement>("#cat-kanban-client [data-kanban-columns]")!;
    return {
      overflow: document.documentElement.scrollWidth - innerWidth,
      scrolls: track.scrollWidth > track.clientWidth,
      snap: getComputedStyle(track).scrollSnapType,
    };
  });
  if (narrow.overflow > 0 || !narrow.scrolls || !narrow.snap.includes("mandatory")) {
    fail(`kanban: at 375 the board overflows the page or does not scroll by column (${JSON.stringify(narrow)})`);
  }
  await phone.close();
}

/* ---------------------------------------------------------------------------
 * review3C: slice C: data and collections.
 * Owned by one builder. Nothing outside this function changes with it.
 * ------------------------------------------------------------------------- */
export async function review3C(group: string): Promise<void> {
  /** Records what is announced from now on (`uiLive.announce`), whatever the region. */
  const listen = (p: Page) =>
    p.evaluate(() => {
      // deno-lint-ignore no-explicit-any
      const w = globalThis as any;
      w.r3Said = [];
      const real = w.uiLive.announce;
      w.uiLive.announce = (text: string | string[], opts: unknown) => {
        w.r3Said.push([text].flat().join(" | "));
        return real(text, opts);
      };
    });
  const said = (p: Page) => p.evaluate(() => (globalThis as unknown as { r3Said: string[] }).r3Said);
  const active = (p: Page) =>
    p.evaluate(() => {
      const el = document.activeElement as HTMLElement;
      return el === document.body ? "body" : el.id || el.getAttribute("aria-label") || el.textContent!.trim();
    });
  const centre = (p: Page, selector: string) =>
    p.$eval(selector, (el) => {
      el.scrollIntoView({ block: "center", behavior: "instant" });
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });

  // C-01, C-10, C-11: a filter hides the grid's cells, unticks them, and the bar counts and says what is left.
  await r3At(group, "card-grid", {}, async (p) => {
    await listen(p);
    const grid = "#cat-cg-bulk";
    const rest = await p.evaluate((sel) => {
      const el = document.querySelector(sel)!;
      const scope = el.parentElement!;
      scope.setAttribute("data-filter-scope", "");
      scope.insertAdjacentHTML("afterbegin", '<input id="r3-q" type="search" data-table-search>');
      // A caller that marked its cards itself: the card is part of its cell, not an item more.
      el.querySelectorAll(".card").forEach((card) => card.setAttribute("data-filter-item", ""));
      el.querySelectorAll<HTMLInputElement>("[data-card-select], .card__select-input").forEach((box) =>
        !box.checked && box.click()
      );
      return {
        cards: el.querySelectorAll(".card-grid__item").length,
        offer: el.querySelector("[data-card-grid-all]")?.textContent?.trim(),
      };
    }, grid);
    await pause(450);
    const all = await said(p);
    await p.type("#r3-q", "launch");
    await pause(600);
    const left = await p.evaluate((sel) => {
      const el = document.querySelector(sel)!;
      const form = el.querySelector("form") as HTMLFormElement;
      return {
        shown: [...el.querySelectorAll<HTMLElement>(".card-grid__item")].filter((li) => li.offsetHeight > 0).length,
        posted: [...new FormData(form)].filter(([name]) => name === "selected").length,
        count: el.querySelector("[data-card-grid-count]")?.textContent?.trim(),
      };
    }, grid);
    check(
      rest.offer === `Select ${rest.cards} on this page`,
      `card-grid: select all does not say which (${rest.offer})`,
    );
    check(all.includes(`${rest.cards} selected`), `card-grid: the selection is not announced (${all})`);
    check(
      left.shown > 0 && left.shown < rest.cards && left.posted === left.shown &&
        left.count === `${left.shown} selected`,
      `card-grid: filtered cards keep their cell or stay ticked and posted (${JSON.stringify(left)})`,
    );
    const words = await said(p);
    check(words.includes(`${left.shown} selected`), `card-grid: the filtered selection is not said (${words})`);
  });

  // C-03: a held arrow answers one card.
  await r3At(group, "card-stack", {}, async (p) => {
    await listen(p);
    await p.focus("#cat-stack-event [data-card-stack-deck]");
    await p.keyboard.down("ArrowRight");
    for (let i = 0; i < 4; i++) {
      await pause(350);
      await p.keyboard.down("ArrowRight");
    }
    await p.keyboard.up("ArrowRight");
    await pause(500);
    const position = await p.$eval("#cat-stack-event-position", (el) => el.textContent!.trim());
    check(/^Card 2 /.test(position), `card-stack: a held arrow answered more than one card (${position})`);
    const words = await said(p);
    check(
      words.length === 1 && / \| Card 2 of 3: /.test(words[0]),
      `card-stack: the answer is not said once (${words})`,
    );
  });

  // C-04, C-16, C-17: a live board keeps its markup when it speaks; a pointer drop and a cancel are said.
  await r3At(group, "kanban", {}, async (p) => {
    await listen(p);
    const help = await p.$eval("#cat-kanban-client-help", (el) => el.textContent!);
    check(/Home and End/.test(help), `kanban: the instructions leave out Home and End (${help})`);
    await p.evaluate(() => {
      const board = document.querySelector("#cat-kanban-client")!;
      board.setAttribute("data-live-channel", "r3-board");
      document.body.append(board);
    });
    await p.focus("#cat-kanban-client-card-c1");
    await p.keyboard.press("Space");
    await p.keyboard.press("ArrowRight");
    await pause(250);
    await p.keyboard.press("Escape");
    await pause(100);
    const cards = await p.$$eval("#cat-kanban-client [data-kanban-card]", (els) => els.length);
    const words = await said(p);
    check(cards === 7, `kanban: a live board in <body> erased its cards when it spoke (${cards} of 7 left)`);
    check(words.length === 3, `kanban: lift, move and cancel are not each said once (${JSON.stringify(words)})`);
  });
  await r3At(group, "sortable", {}, async (p) => {
    await listen(p);
    const drag = async (end: "drop" | "cancel") => {
      const at = await centre(p, "#cat-sortable-lift-handle-l1");
      await p.mouse.move(at.x, at.y);
      await p.mouse.down();
      for (let y = 20; y <= 120; y += 20) await p.mouse.move(at.x, at.y + y);
      if (end === "cancel") await p.keyboard.press("Escape");
      await p.mouse.up();
      await pause(500);
      return (await said(p)).at(-1) ?? "";
    };
    const cancelled = await drag("cancel");
    const dropped = await drag("drop");
    check(/cancel|back/i.test(cancelled), `sortable: a cancelled drag is not said (${cancelled || "nothing"})`);
    check(/ dropped at position \d/.test(dropped), `sortable: a pointer drop is not said (${dropped || "nothing"})`);
  });

  await r3At(group, "data-table", {}, async (p) => {
    // C-05: a hidden column leaves the totals under their own headings.
    const foot = await p.evaluate(async () => {
      const table = document.querySelector("#cat-dt-cols")!;
      const cols = [...table.querySelectorAll("thead tr:first-child th")];
      const col = table.querySelector<HTMLInputElement>("[data-col-toggle]:checked")!;
      const key = col.getAttribute("data-col-toggle");
      const tfoot = document.createElement("tfoot");
      tfoot.innerHTML = `<tr>${
        cols.map((th) => `<td data-col="${th.getAttribute("data-col") ?? ""}">x</td>`).join("")
      }</tr>`;
      table.querySelector("table")!.append(tfoot);
      col.click();
      await new Promise((done) => setTimeout(done, 100));
      return tfoot.querySelector<HTMLElement>(`[data-col="${key}"]`)!.hidden;
    });
    check(foot, "data-table: a hidden column stays in the totals row");

    // C-09: Clear selection hides the button pressed; focus goes to select-all.
    const clear = async (selector: string) => {
      await p.$eval("#invoices [data-select-row]", (el) => (el as HTMLElement).click());
      await p.$eval(selector, (el) => (el as HTMLElement).focus());
      await p.keyboard.press("Enter");
      await pause(60);
      return await p.evaluate(() => document.activeElement?.matches("#invoices [data-select-all]"));
    };
    check(await clear("#invoices [data-bulk-clear]"), `data-table: Clear drops focus (${await active(p)})`);

    // C-09: Try again goes away with its notice; focus returns to what is tried again.
    const retried = await p.evaluate(() => {
      const table = document.querySelector("#cat-dt-review")!;
      const link = table.querySelector<HTMLElement>(".data-table__sort")!;
      const stay = (event: Event) => event.preventDefault();
      addEventListener("click", stay);
      link.click();
      table.dispatchEvent(new CustomEvent("rapid:error", { bubbles: true, detail: { status: 500, body: "" } }));
      const retry = table.querySelector<HTMLElement>("[data-table-retry]")!;
      const offered = !retry.hidden;
      retry.focus();
      retry.click();
      removeEventListener("click", stay);
      return { offered, back: document.activeElement === link };
    });
    check(retried.offered && retried.back, `data-table: Try again drops focus (${JSON.stringify(retried)})`);

    // C-12: the offer changes its name, so it is no toggle as well.
    const offer = await p.evaluate(() => {
      const table = document.querySelector("#cat-dt-adv")!;
      table.querySelector<HTMLElement>("[data-select-all]")!.click();
      const button = table.querySelector<HTMLElement>("[data-bulk-select-all]")!;
      const before = button.textContent!.trim();
      button.click();
      const out = { before, after: button.textContent!.trim(), pressed: button.getAttribute("aria-pressed") };
      button.focus();
      button.click();
      return { ...out, focus: document.activeElement?.matches("#cat-dt-adv [data-select-all]") };
    });
    check(
      /^Select all [\d,]+ matching$/.test(offer.before) && offer.after !== offer.before && offer.pressed === null &&
        offer.focus,
      `data-table: select all matching, its words, state or focus (${JSON.stringify(offer)})`,
    );

    // C-13 and the exit through uiMotion: focus leaving a strip shuts it; Escape on the kebab does too.
    const opener = "#cat-dt-strip [data-row-actions]";
    const open = async () => {
      await p.$eval(opener, (el) => (el as HTMLElement).focus());
      await p.keyboard.press("Enter");
      await pause(300);
    };
    const shut = () =>
      p.$eval(opener, (el) =>
        el.getAttribute("aria-expanded") === "false" &&
        document.querySelector<HTMLElement>(el.getAttribute("data-row-actions")!)!.hidden);
    await open();
    const was = !(await shut());
    await p.$eval("#cat-dt-1 [data-table-search]", (el) => (el as HTMLElement).focus({ preventScroll: true }));
    await pause(500);
    check(was && await shut(), "data-table: a row strip stays open when focus leaves it");
    await open();
    await p.$eval(opener, (el) => (el as HTMLElement).focus());
    await p.keyboard.press("Escape");
    await pause(500);
    check(await shut(), "data-table: Escape on the kebab leaves its strip open");
    // Opened again in the middle of its exit, it is open and usable.
    await open();
    await p.evaluate((sel) => {
      const kebab = document.querySelector<HTMLElement>(sel)!;
      kebab.click();
      kebab.click();
    }, opener);
    await pause(500);
    check(!(await shut()), "data-table: a strip reopened during its exit ends up shut");
    await p.keyboard.press("Escape");

    // C-14: no destructive sample is a link or a form that does not ask.
    const silent = await p.$$eval(
      ".data-table__row-actions .btn--danger, .data-table__row-menu-item--danger, [data-bulk-bar] .btn--danger",
      (els) => els.filter((el) => /delete|remove/i.test(el.textContent!) && !el.hasAttribute("data-confirm")).length,
    );
    check(silent === 0, `data-table: ${silent} destructive samples act without asking`);

    // C-18: every heading cell says it heads its column.
    const bare = await p.evaluate(() =>
      [...document.querySelectorAll('.data-table thead th:not(:empty):not([scope="col"])')].filter((th) =>
        !th.closest(".data-table__filters")
      ).length
    );
    check(bare === 0, `data-table: ${bare} heading cells without scope`);
  });

  // The lead's knob: a ghost button on a hovered row shows its own hover, in both palettes.
  for (const scheme of ["light", "dark"] as const) {
    await r3At(group, "data-table", { scheme, still: true }, async (p) => {
      const at = await centre(p, "#cat-dt-1 [data-row-actions]");
      await p.mouse.move(at.x, at.y);
      await pause(60);
      const c = await p.$eval("#cat-dt-1 [data-row-actions]", (el) => ({
        button: getComputedStyle(el).backgroundColor,
        cell: getComputedStyle(el.closest("td")!).backgroundColor,
        hover: el.matches(":hover"),
      }));
      check(
        c.hover && c.button !== c.cell && !/, 0\)$/.test(c.button),
        `data-table: ${scheme}: a hovered row's ghost button has no ground of its own (${JSON.stringify(c)})`,
      );
    });
  }

  // On a touch screen the bulk bar covers the taller header exactly, and what sticks under it follows.
  await r3At(group, "data-table", { touch: true, width: 1024 }, async (p) => {
    const m = await p.evaluate(() => {
      document.querySelector<HTMLElement>("#invoices [data-select-row]")!.click();
      const box = (sel: string) => document.querySelector(sel)!.getBoundingClientRect();
      const bar = box("#invoices [data-bulk-bar]");
      const head = box("#invoices thead th");
      const filters = document.querySelector("#orders .data-table__filters > *")!;
      const first = box("#orders thead tr:first-child th");
      return {
        head: head.height,
        off: Math.abs(bar.top - head.top) + Math.abs(bar.height - head.height),
        filters: parseFloat(getComputedStyle(filters).top) - first.height,
      };
    });
    check(
      m.head === 44 && m.off < 1 && Math.abs(m.filters) < 1,
      `data-table: touch: the bulk bar or the filter row is off the header (${JSON.stringify(m)})`,
    );
  });

  // C-09: a row trimmed from under focus hands it to the row at that end; a failed swap's retry hands it back.
  await r3At(group, "data-table", {}, async (p) => {
    const trimmed = await p.evaluate(async () => {
      const table = document.querySelector("#cat-grid-live")!;
      const body = table.querySelector("tbody")!;
      const max = Number(table.getAttribute("data-live-max"));
      const row = () => body.querySelector("tr[data-row-key]")!;
      while (body.querySelectorAll("tr[data-row-key]").length < max) {
        const copy = row().cloneNode(true) as HTMLElement;
        copy.setAttribute("data-row-key", `r3-${body.children.length}`);
        body.append(copy);
      }
      const last = [...body.querySelectorAll("tr[data-row-key]")].at(-1)!;
      last.querySelector("td")!.innerHTML = '<a href="#x" id="r3-last">last</a>';
      document.getElementById("r3-last")!.focus({ preventScroll: true });
      document.querySelector<HTMLElement>("#cat-grid-live-new")!.click(); // no focus moves with it
      await new Promise((done) => setTimeout(done, 1500));
      return { gone: !last.isConnected, onBody: document.activeElement === document.body };
    });
    check(trimmed.gone && !trimmed.onBody, `data-table: a trimmed row drops focus (${JSON.stringify(trimmed)})`);
  });

  // C-08: in tiles and phone cards the sort links are out of sight, so out of the tab order.
  const reachable = (p: Page, table: string) =>
    p.$$eval(`${table} .data-table__sort`, (links) =>
      links.filter((el) => {
        (el as HTMLElement).focus({ preventScroll: true });
        return document.activeElement === el;
      }).length);
  await r3At(group, "data-table", { width: 390 }, async (p) => {
    const n = await p.evaluate(() => document.querySelectorAll(".data-table--cards .data-table__sort").length);
    const got = await reachable(p, ".data-table--cards");
    check(n > 0 && got === 0, `data-table: ${got} of ${n} sort links nobody sees take focus on a phone`);
  });
  await r3At(group, "explorer", {}, async (p) => {
    const n = await p.evaluate(() => {
      const root = document.querySelector("#cat-explorer-files")!;
      root.setAttribute("data-view", "grid");
      return root.querySelectorAll(".data-table__sort").length;
    });
    const got = await reachable(p, "#cat-explorer-files");
    check(n > 0 && got === 0, `explorer: ${got} of ${n} sort links nobody sees take focus in the tile view`);
    await p.$eval("#cat-explorer-files", (el) => el.setAttribute("data-view", "list"));

    // C-07: a checkbox is named by the file. C-22: names show as the kit's tooltip.
    const names = await p.evaluate(() => {
      const root = document.querySelector("#cat-explorer-files")!;
      return {
        unnamed: [...root.querySelectorAll("[data-select-row]")].filter((box) => {
          const label = box.closest("tr")!.querySelector(".explorer__label")!.textContent!.trim();
          return !box.getAttribute("aria-label")!.includes(label);
        }).map((box) => box.getAttribute("aria-label")),
        titles:
          root.querySelectorAll(".explorer__view[title], .explorer__quick [title], .explorer__quick[title]").length,
        tips: root.querySelectorAll(".explorer__view[data-tip]").length,
        silent: [...document.querySelectorAll('.btn--danger, [class*="item--danger"]')].filter((el) =>
          /delete/i.test(el.textContent!) && !el.hasAttribute("data-confirm")
        ).length,
      };
    });
    check(names.unnamed.length === 0, `explorer: checkboxes not named by the file (${names.unnamed})`);
    check(names.titles === 0 && names.tips === 2, `explorer: icon buttons still use title (${JSON.stringify(names)})`);
    check(names.silent === 0, `explorer: ${names.silent} destructive samples act without asking`);
  });
  // The phone's folder picker is a layer: Escape shuts it with focus on its summary.
  await r3At(group, "explorer", { width: 390 }, async (p) => {
    const picker = "#cat-explorer-files .explorer__picker";
    await p.$eval(`${picker} summary`, (el) => (el as HTMLElement).focus());
    await p.keyboard.press("Enter");
    await pause(100);
    await p.$eval(`${picker} a`, (el) => (el as HTMLElement).focus());
    await p.keyboard.press("Escape");
    await pause(100);
    const s = await p.$eval(picker, (el) => ({
      open: (el as HTMLDetailsElement).open,
      back: document.activeElement === el.querySelector("summary"),
    }));
    check(!s.open && s.back, `explorer: Escape in the folder picker (${JSON.stringify(s)})`);
  });

  // C-14 on the admin tables.
  await r3Page(group, "data", "admin/tables.html", {}, async (p) => {
    const silent = await p.$$eval(
      ".btn--danger",
      (els) =>
        els.filter((el) => /remove|refund|deactivate/i.test(el.textContent!) && !el.hasAttribute("data-confirm"))
          .length,
    );
    check(silent === 0, `admin tables: ${silent} destructive actions act without asking`);
  });
}
