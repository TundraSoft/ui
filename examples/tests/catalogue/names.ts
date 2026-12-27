/// <reference lib="dom" />
/**
 * Names: state hooks, props, events and globals after the renames. The old ones are gone, the new ones work.
 */
import type { Page } from "puppeteer-core";
import { check, pause, r3At } from "./harness.ts";

/* ---------------------------------------------------------------------------
 * review3Renames: kit-wide renames: the old names are gone, the new ones work.
 * Owned by one builder. Nothing outside this function changes with it.
 * ------------------------------------------------------------------------- */
export async function review3Renames(group: string): Promise<void> {
  /** Counts each event name from now on; `prevent` cancels the ones the page would otherwise act on. */
  const listen = (p: Page, names: string[], prevent = false) =>
    p.evaluate(
      (list, cancel) => {
        const heard: Record<string, number> = {};
        (window as unknown as { r3Heard: Record<string, number> }).r3Heard = heard;
        for (const name of list) {
          heard[name] = 0;
          document.addEventListener(name, (event) => {
            heard[name]++;
            if (cancel) event.preventDefault();
          });
        }
      },
      names,
      prevent,
    );
  const heard = (p: Page) =>
    p.evaluate(() => ({ ...(window as unknown as { r3Heard: Record<string, number> }).r3Heard }));
  const once = async (p: Page, name: string, old: string, what: string) => {
    const seen = await heard(p);
    check(
      seen[name] === 1 && seen[old] === 0,
      `${what}: ${name} fired ${seen[name]} times (expected 1), the old ${old} ${seen[old]} times (expected 0)`,
    );
  };
  const push = (p: Page, channel: string, data: unknown) =>
    p.evaluate(
      (c, d) => document.dispatchEvent(new CustomEvent("rapid:push", { detail: { channel: c, data: d } })),
      channel,
      data,
    );

  await r3At(group, "card-stack", {}, async (p) => {
    await listen(p, ["card-stack:choose", "cardstack:choose"]);
    await p.focus("#cat-stack-event [data-card-stack-deck]");
    await p.keyboard.press("ArrowRight");
    await pause(500);
    await once(p, "card-stack:choose", "cardstack:choose", "card-stack: a card kept with the arrow key");
  });

  await r3At(group, "pull-refresh", {}, async (p) => {
    await listen(p, ["pull-refresh:refresh", "pullrefresh:refresh"]);
    await p.$eval("#cat-pull-event [data-pull-refresh-button]", (el) => (el as HTMLElement).click());
    await pause(300);
    await once(p, "pull-refresh:refresh", "pullrefresh:refresh", "pull-refresh: the refresh button");
  });

  await r3At(group, "like-button", {}, async (p) => {
    await listen(p, ["like-button:change", "like:change"]);
    await p.$eval("#cat-like-size-sm", (el) => {
      (el as HTMLElement).click();
    });
    await pause(200);
    await once(p, "like-button:change", "like:change", "like-button: a press");
  });

  await r3At(group, "split-pane", {}, async (p) => {
    await listen(p, ["split-pane:change", "split:change"]);
    await p.focus("[data-catalogue] [data-split-separator]");
    await p.keyboard.press("ArrowRight");
    await pause(100);
    await once(p, "split-pane:change", "split:change", "split-pane: an arrow key on the separator");
  });

  await r3At(group, "streaming-text", {}, async (p) => {
    await listen(p, ["streaming-text:done", "stream:done"]);
    await push(p, "cat-stream", { text: "a few words" });
    await push(p, "cat-stream", { done: true });
    await pause(100);
    await once(p, "streaming-text:done", "stream:done", "streaming-text: the end of a reply");
  });

  await r3At(group, "shortcuts", {}, async (p) => {
    await listen(p, ["shortcuts:activate", "shortcut:activate"], true);
    await p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await p.keyboard.press("c");
    await pause(200);
    await once(p, "shortcuts:activate", "shortcut:activate", "shortcuts: the key of a page action");
  });

  await r3At(group, "lock-screen", {}, async (p) => {
    await listen(p, ["lock-screen:lock", "lock:locked", "lock-screen:unlock", "lock:unlocked"]);
    await p.$eval('[data-lock-now="#cat-lock"]', (el) => (el as HTMLElement).click());
    await p.waitForSelector("#cat-lockpw-form-password", { visible: true, timeout: 5000 });
    await pause(400);
    await once(p, "lock-screen:lock", "lock:locked", "lock-screen: Lock now");
    await p.type("#cat-lockpw-form-password", "letmein");
    await p.keyboard.press("Enter");
    await p.waitForFunction(() => !(document.getElementById("cat-lock") as HTMLDialogElement).open, { timeout: 8000 });
    await pause(100);
    await once(p, "lock-screen:unlock", "lock:unlocked", "lock-screen: the right password");
  });

  // One attribute for a channel: a Presence nested in a LiveFeed follows its
  // own, and the feed never takes the stack's pushes for its own.
  await r3At(group, "live-feed", {}, async (p) => {
    const { Presence } = await import("../../../components/presence/presence.ts");
    const { render } = await import("@tundralibs/rapid/ui");
    const markup = render(Presence({ id: "r3-people", channel: "r3-room", users: [{ id: "ada", name: "Ada" }] }));
    await p.$eval("#cat-feed-auto", (el, m) => el.insertAdjacentHTML("afterbegin", m), markup);
    await pause(150);
    const read = () =>
      p.evaluate(() => ({
        items: document.querySelectorAll("#cat-feed-auto [data-live-feed-list] > *").length,
        people: document.querySelectorAll("#r3-people [data-presence-stack] > [data-presence-user]").length,
      }));
    const start = await read();
    await push(p, "r3-room", { join: { id: "bo", name: "Bo" } });
    await pause(300);
    const joined = await read();
    await push(p, "cat-feed-auto", { id: "r3-1", title: "New", text: "pushed", href: "#" });
    await pause(300);
    const added = await read();
    check(
      start.people === 1 && joined.people === 2 && joined.items === start.items,
      `data-live-channel: a push to a nested Presence's channel must reach it and not the feed around it (${
        JSON.stringify({ start, joined })
      })`,
    );
    check(
      added.items === joined.items + 1 && added.people === 2,
      `data-live-channel: a push to the feed's channel must add one item and leave the nested Presence alone (${
        JSON.stringify({ joined, added })
      })`,
    );
  });

  // The renamed words still reach the page.
  await r3At(group, "tour", { reduced: true }, async (p) => {
    const tour = await p.evaluate(() => {
      const root = document.querySelector("[data-tour]:has([data-tour-target])") as HTMLElement;
      document.querySelector<HTMLElement>(`[data-tour-start="#${root.id}"]`)?.click();
      const next = root.querySelector("[data-tour-next]") as HTMLElement;
      const progress = root.querySelector("[data-tour-progress]") as HTMLElement;
      const total = root.querySelectorAll("[data-tour-step]").length;
      const first = {
        progress: progress.textContent,
        next: next.textContent,
        spot: !!root.querySelector(".tour__spot"),
      };
      for (let i = 1; i < total; i++) next.click();
      return { total, first, last: { progress: progress.textContent, next: next.textContent } };
    });
    check(
      tour.first.progress === `1 of ${tour.total}` && tour.last.progress === `${tour.total} of ${tour.total}` &&
        tour.first.next !== tour.last.next && !!tour.last.next,
      `tour: the step count or the Next / Done words did not come from data-label-* (${JSON.stringify(tour)})`,
    );
  });
  await r3At(group, "data-table", {}, async (p) => {
    const bar = await p.evaluate(() => {
      const offer = [...document.querySelectorAll<HTMLElement>("[data-bulk-select-all]")].find((el) =>
        !el.closest("template")
      )!;
      const table = offer.closest(".data-table") as HTMLElement;
      table.querySelector<HTMLInputElement>("[data-select-all]")!.click();
      const label = offer.textContent;
      offer.click();
      const words = (name: string) => offer.getAttribute(`data-label-${name}`);
      return {
        label: label === words("select-all"),
        clear: offer.textContent === words("clear-selection"),
        all: table.querySelector("[data-bulk-count]")!.textContent === words("all-selected"),
        said: [label, offer.textContent],
      };
    });
    check(
      bar.label && bar.clear && bar.all && bar.said.every(Boolean),
      `data-table: the bulk bar's words did not come from data-label-* (${JSON.stringify(bar)})`,
    );
  });
  await r3At(group, "modal", {}, async (p) => {
    const asked = await p.evaluate(() => {
      const trigger = document.querySelector("[data-catalogue] [data-confirm-type]") as HTMLElement;
      trigger.click();
      const dialog = document.querySelector("dialog[data-confirm-dialog][open]");
      return {
        word: trigger.getAttribute("data-confirm-type"),
        text: dialog?.querySelector("[data-label-type]")?.textContent ?? "",
      };
    });
    check(
      asked.text === `Type ${asked.word} to confirm.`,
      `modal: the type-to-confirm line did not come from data-label-type (${JSON.stringify(asked)})`,
    );
  });
}

/* ---------------------------------------------------------------------------
 * decidedNames: state hooks, custom properties and script globals: one spelling each.
 * Decisions round (2026-12-25). Owned by one builder. Nothing outside this function changes with it.
 * ------------------------------------------------------------------------- */
export async function decidedNames(group: string): Promise<void> {
  /** Opens a picker by its trigger, then shuts it with Escape: `.is-open` on its root says which. */
  const opens = async (p: Page, what: string, root: string, trigger: string) => {
    const isOpen = () => p.$eval(root, (el) => el.classList.contains("is-open"));
    await p.$eval(trigger, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    const rest = await isOpen();
    await p.click(trigger);
    await pause(250);
    const open = await isOpen();
    const z = await p.$eval(root, (el) => getComputedStyle(el).zIndex);
    await p.keyboard.press("Escape");
    await pause(300);
    const shut = await isOpen();
    check(
      !rest && open && !shut && z !== "auto",
      `${group}: ${what}: .is-open should be on the root only while it is open, and lift it (${
        JSON.stringify({ rest, open, shut, z })
      })`,
    );
  };
  await r3At(group, "datepicker", { still: true }, async (p) => {
    const id = await p.evaluate(() => {
      const t = [...document.querySelectorAll<HTMLElement>(
        ".datepicker:not(.datepicker--inline, .is-open) [data-datepicker-trigger]:not(:disabled)",
      )][0];
      t.setAttribute("data-n-trigger", "");
      t.closest(".datepicker")!.setAttribute("data-n-root", "");
      return t.id;
    });
    await opens(p, `DatePicker ${id}`, "[data-n-root]", "[data-n-trigger]");
  });
  await r3At(group, "monthpicker", { still: true }, async (p) => {
    await p.evaluate(() => {
      const t = document.querySelector<HTMLElement>(
        "[data-monthpicker]:not(.datepicker--inline, .is-open) [data-monthpicker-trigger]:not(:disabled)",
      )!;
      t.setAttribute("data-n-trigger", "");
      t.closest("[data-monthpicker]")!.setAttribute("data-n-root", "");
    });
    await opens(p, "MonthPicker", "[data-n-root]", "[data-n-trigger]");
  });
  await r3At(group, "color-picker", { still: true }, async (p) => {
    await opens(p, "ColorPicker", ".color-picker:has(#cat-cp-1)", "#cat-cp-1");
    const s = await p.evaluate(() => {
      const root = (id: string) => document.getElementById(id)!.closest<HTMLElement>(".color-picker")!;
      return {
        off: root("cat-cp-disabled").classList.contains("color-picker--disabled"),
        on: root("cat-cp-1").classList.contains("color-picker--disabled"),
        // Written by the script under the property's full name.
        hue: root("cat-cp-1").style.getPropertyValue("--color-picker-hue"),
        swatch: getComputedStyle(root("cat-cp-1").querySelector(".color-picker__swatch")!, "::after").backgroundColor,
      };
    });
    check(
      s.off && !s.on && s.hue !== "",
      `${group}: ColorPicker: disabled hook and --color-picker-hue (${JSON.stringify(s)})`,
    );
  });
  await r3At(group, "transfer", { still: true }, async (p) => {
    const s = await p.evaluate(() => {
      const list = (id: string) =>
        getComputedStyle(document.querySelector(`.transfer:has(#${id}-native) .transfer__list`)!).pointerEvents;
      const root = document.querySelector("#cat-transfer-disabled")!;
      return {
        off: root.classList.contains("transfer--disabled"),
        listOff: list("cat-transfer-disabled"),
        listOn: list("cat-transfer-1"),
      };
    });
    check(
      s.off && s.listOff === "none" && s.listOn !== "none",
      `${group}: Transfer: .transfer--disabled should turn its lists off (${JSON.stringify(s)})`,
    );
  });
  await r3At(group, "timepicker", { still: true }, async (p) => {
    await opens(p, "TimePicker", ".timepicker:has(#tp-basic)", ".timepicker:has(#tp-basic) [data-timepicker-toggle]");
  });
  await r3At(group, "combobox", { still: true }, async (p) => {
    await p.evaluate(() => {
      const input = document.querySelector<HTMLElement>(
        ".combobox:not(.is-open, .combobox--disabled) .combobox__field input[role=combobox]:not(:disabled)",
      )!;
      input.setAttribute("data-n-trigger", "");
      input.closest(".combobox")!.setAttribute("data-n-root", "");
    });
    await opens(p, "Combobox", "[data-n-root]", "[data-n-trigger]");
  });
  await r3At(group, "input", { still: true }, async (p) => {
    // The group is the frame: a Select inside it draws none, open or not.
    const s = await p.evaluate(async () => {
      const button = document.getElementById("cat-ig-country")!;
      button.scrollIntoView({ block: "center", behavior: "instant" });
      button.click();
      await new Promise((r) => setTimeout(r, 200));
      const field = getComputedStyle(button.closest(".combobox__field")!);
      return {
        open: button.closest(".combobox")!.classList.contains("is-open"),
        border: field.borderTopStyle,
        shadow: field.boxShadow,
      };
    });
    check(
      s.open && s.border === "none" && s.shadow === "none",
      `${group}: InputGroup: an open Select inside it should draw no frame of its own (${JSON.stringify(s)})`,
    );
  });

  await r3At(group, "data-table", { still: true }, async (p) => {
    const read = () =>
      p.$$eval(
        "#cat-dt-detail .data-table__detail",
        (rows) => rows.map((r) => [r.classList.contains("is-open"), getComputedStyle(r).display !== "none"].join()),
      );
    const before = await read();
    await p.$eval(
      "#cat-dt-detail [data-row-expand][aria-expanded=false]",
      (el) => (el as HTMLElement).click(),
    );
    await pause(400);
    const after = await read();
    const agree = [...before, ...after].every((r) => r === "true,true" || r === "false,false");
    const count = (rows: string[]) => rows.filter((r) => r === "true,true").length;
    check(
      agree && count(before) === 1 && count(after) === 2,
      `${group}: DataTable: a detail row shows exactly while it is .is-open (${JSON.stringify({ before, after })})`,
    );
  });

  // One word for a drag, and no component answers another's.
  await r3At(group, "kanban", {}, async (p) => {
    const card = "#cat-kanban-client-card-c1";
    await p.$eval(card, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    const at = await p.$eval(card, (el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + 12 };
    });
    const read = () =>
      p.evaluate((s) => ({
        card: document.querySelector(s)!.classList.contains("is-dragging"),
        page: document.documentElement.classList.contains("is-dragging"),
        select: getComputedStyle(document.documentElement).userSelect,
      }), card);
    await p.mouse.move(at.x, at.y);
    await p.mouse.down();
    await p.mouse.move(at.x + 20, at.y + 10, { steps: 4 });
    const during = await read();
    await p.keyboard.press("Escape");
    await p.mouse.up();
    await pause(400);
    const after = await read();
    check(
      during.card && during.page && during.select === "none" && !after.card && !after.page && after.select !== "none",
      `${group}: Kanban: .is-dragging on the card and the page only while a card is dragged (${
        JSON.stringify({ during, after })
      })`,
    );
  });
  await r3At(group, "effects", {}, async (p) => {
    // A swiped row that is also a sortable item: the swipe is not a sort.
    const row = "#cat-fx-act-1";
    const at = await p.$eval(row, (el) => {
      el.setAttribute("data-sortable-item", "n");
      el.scrollIntoView({ block: "center", behavior: "instant" });
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
    const read = () =>
      p.$eval(row, (el) => {
        const s = getComputedStyle(el);
        return { dragging: el.classList.contains("is-dragging"), shadow: s.boxShadow, z: s.zIndex, cursor: s.cursor };
      });
    const rest = await read();
    await p.mouse.move(at.x, at.y);
    await p.mouse.down();
    await p.mouse.move(at.x - 40, at.y, { steps: 6 });
    const during = await read();
    await p.mouse.up();
    await pause(600);
    const after = await read();
    check(
      !rest.dragging && during.dragging && !after.dragging && during.shadow === rest.shadow && during.z === rest.z &&
        during.cursor === rest.cursor,
      `${group}: SwipeRow: a swipe is .is-dragging and takes nothing from Sortable's drag look (${
        JSON.stringify({ rest, during, after })
      })`,
    );
  });

  // The script globals, under their components' names.
  for (const name of ["status-mark", "rolling-number"]) {
    await r3At(group, name, {}, async (p) => {
      const s = await p.evaluate(() => {
        const w = globalThis as unknown as Record<string, unknown>;
        const names = "ConfirmModal LiquidGauge NotificationBell RollingNumber StatusIsland StreamingText StatusMark"
          .split(" ");
        return {
          missing: names.filter((n) => typeof w[`ui${n}`] !== "object"),
          old: "Confirm Gauge Bell Island Stream Marks Rolling".split(" ").filter((n) => `ui${n}` in w),
          // The harness buttons call a global by name: one that does not resolve does nothing.
          dead: [...document.querySelectorAll("[data-demo-call]")].map((el) => el.getAttribute("data-demo-call")!)
            .filter((call) => {
              const [global, fn] = call.split(".");
              return typeof (w[global] as Record<string, unknown> | undefined)?.[fn] !== "function";
            }),
        };
      });
      check(
        s.missing.length + s.old.length + s.dead.length === 0,
        `${group}: the script globals are named after their component (${JSON.stringify(s)})`,
      );
    });
  }
}

/* ---------------------------------------------------------------------------
 * decidedTyped: props and events renamed to match their siblings.
 * Decisions round (2026-12-25). Owned by one builder. Nothing outside this function changes with it.
 * ------------------------------------------------------------------------- */
export async function decidedTyped(group: string): Promise<void> {
  type Move = { id: string; from: string; to: string; fromIndex: number; toIndex: number; ids?: string[] };
  type Seen = { moves: Move[]; refuse: boolean; submits: number };
  /** Records `name`'s details and, once told to, cancels it. */
  const watch = (p: Page, name: string) =>
    p.evaluate((name) => {
      const w = globalThis as unknown as { typed: Seen };
      w.typed = { moves: [], refuse: false, submits: 0 };
      document.addEventListener(name, (e) => {
        w.typed.moves.push((e as CustomEvent).detail);
        if (w.typed.refuse) e.preventDefault();
      });
      document.addEventListener("submit", (e) => {
        e.preventDefault();
        w.typed.submits++;
      });
    }, name);
  const refuse = (p: Page) => p.evaluate(() => void ((globalThis as unknown as { typed: Seen }).typed.refuse = true));
  const seen = (p: Page) => p.evaluate(() => (globalThis as unknown as { typed: Seen }).typed);
  const said = async (p: Page) => {
    await pause(250);
    return await p.evaluate(() => document.querySelector("[data-ui-announcer]")?.textContent ?? "");
  };
  const keys = async (p: Page, target: string, ...pressed: ("Space" | "ArrowDown" | "ArrowRight")[]) => {
    await p.focus(target);
    for (const key of pressed) await p.keyboard.press(key);
    await pause(300);
  };

  await r3At(group, "sortable", {}, async (p) => {
    await watch(p, "sortable:change");
    const list = "cat-sortable-list";
    const order = () =>
      p.evaluate((id) => {
        const items = [...document.getElementById(id)!.children];
        return {
          dom: items.map((el) => el.getAttribute("data-sortable-item")).join(),
          posted: items.map((el) => el.querySelector<HTMLInputElement>("[data-sortable-value]")!.value).join(),
        };
      }, list);
    await p.evaluate((id) => document.getElementById(id)!.toggleAttribute("data-sortable-autosubmit", true), list);
    await keys(p, `#${list}-handle-brief`, "Space", "ArrowDown", "Space");
    const kept = { ...(await order()), ...(await seen(p)) };
    const want = {
      id: "brief",
      from: list,
      to: list,
      fromIndex: 0,
      toIndex: 1,
      ids: ["review", "brief", "build", "launch", "retro"],
    };
    check(
      JSON.stringify(kept.moves) === JSON.stringify([want]) && kept.dom === want.ids.join() &&
        kept.posted === kept.dom && kept.submits === 1,
      `sortable: sortable:change does not carry id, from, to, fromIndex, toIndex and ids (${JSON.stringify(kept)})`,
    );

    // Refused from the keyboard: back in place, inputs too, focus kept, nothing submitted.
    await refuse(p);
    await keys(p, `#${list}-handle-brief`, "Space", "ArrowDown", "ArrowDown", "Space");
    const back = {
      ...(await order()),
      ...(await seen(p)),
      said: await said(p),
      focus: await p.evaluate(() => document.activeElement?.id),
    };
    check(
      back.moves.length === 2 && back.moves[1]!.toIndex === 3 && back.dom === kept.dom && back.posted === kept.dom &&
        back.submits === 1 && back.said.endsWith("Reorder cancelled. Write the brief is back at position 2 of 5.") &&
        back.focus === `${list}-handle-brief`,
      `sortable: a cancelled keyboard move is not put back (${JSON.stringify(back)})`,
    );

    // Refused after a drag.
    const at = (selector: string) =>
      p.$eval(selector, (el) => {
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2, bottom: r.bottom };
      });
    await p.$eval(`#${list}`, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    const grip = await at(`#${list}-handle-review`);
    const last = await at(`#${list} [data-sortable-item="retro"]`);
    await p.mouse.move(grip.x, grip.y);
    await p.mouse.down();
    await p.mouse.move(grip.x, last.bottom, { steps: 12 });
    const during = (await order()).dom;
    await p.mouse.up();
    await pause(500);
    const dragged = {
      ...(await order()),
      ...(await seen(p)),
      left: await p.$$eval(
        "[data-sortable-item].is-dragging, [data-sortable-settling], html.is-dragging",
        (els) => els.length,
      ),
    };
    check(
      during !== kept.dom && dragged.moves.length === 3 && dragged.moves[2]!.id === "review" &&
        dragged.dom === kept.dom && dragged.posted === kept.dom && dragged.submits === 1 && dragged.left === 0,
      `sortable: a cancelled drag is not put back (${JSON.stringify({ during, dragged })})`,
    );
  });

  await r3At(group, "kanban", {}, async (p) => {
    await watch(p, "kanban:move");
    const columns = () =>
      p.$$eval(
        "#cat-kanban-client [data-kanban-column]",
        (els) =>
          els.map((el) =>
            [...el.querySelectorAll("[data-kanban-card]")].map((card) => card.getAttribute("data-kanban-card")).join()
          ).join(" | "),
      );
    const before = await columns();
    await refuse(p);
    await keys(p, "#cat-kanban-client-card-c1", "Space", "ArrowRight", "Space");
    const refused = { columns: await columns(), said: await said(p) };
    check(
      refused.columns === before && refused.said.includes("is back"),
      `kanban: a cancelled kanban:move is not put back (${JSON.stringify({ before, refused })})`,
    );
    const { moves } = await seen(p);
    const move = moves[0];
    check(
      moves.length === 1 && Object.keys(move!).sort().join() === "from,fromIndex,id,to,toIndex" &&
        move!.id === "c1" && move!.from === "todo" && move!.to === "doing" && move!.fromIndex === 0 &&
        Number.isInteger(move!.toIndex),
      `kanban: kanban:move does not carry id, from, to, fromIndex and toIndex (${JSON.stringify(moves)})`,
    );
  });

  await r3At(group, "tree", {}, async (p) => {
    const current = await p.$$eval('.tree [aria-current="page"]', (els) =>
      els.map((el) => ({
        text: el.textContent!.trim(),
        item: el.closest("[role=treeitem]")!.getAttribute("aria-selected"),
        stop: el.closest("[role=treeitem]")!.getAttribute("tabindex"),
      })));
    check(
      current.some((c) => c.text === "calendar.ts" && c.item === "true" && c.stop === "0"),
      `tree: the active node is not the current one (${JSON.stringify(current)})`,
    );
  });

  await r3At(group, "navbar", {}, async (p) => {
    const panel = await p.evaluate(async () => {
      const item = document.querySelector("#cat-nav-dd [data-navbar-item]")!;
      item.querySelector<HTMLElement>("[data-navbar-trigger]")!.click();
      await new Promise((r) => setTimeout(r, 300));
      const el = item.querySelector<HTMLElement>("[data-navbar-panel]")!;
      return { shown: el.offsetHeight > 0, links: el.querySelectorAll("a").length };
    });
    check(panel.shown && panel.links > 1, `navbar: a link's children do not open (${JSON.stringify(panel)})`);
  });

  await r3At(group, "menubar", {}, async (p) => {
    await p.click("#cat-menubar-1 [data-menubar-button]");
    await pause(300);
    const menu = await p.$eval("#cat-menubar-1-menu-0", (el) => ({
      shown: (el as HTMLElement).offsetHeight > 0,
      first: el.querySelector(".menu__link-label")?.textContent,
    }));
    check(menu.shown && menu.first === "New", `menubar: a menu's children do not open (${JSON.stringify(menu)})`);
  });

  for (
    const [name, id, want] of [["list-group", "cat-lg-badge", "New,0,Due"], ["tabs", "cat-tabs-badge", "New,3,Pro"]]
  ) {
    await r3At(group, name!, {}, async (p) => {
      const badges = await p.$$eval(`#${id} .badge`, (els) =>
        els.map((el) => ({
          text: el.textContent,
          drawn: getComputedStyle(el).backgroundColor !== "rgba(0, 0, 0, 0)" && el.getBoundingClientRect().width > 0,
        })));
      check(
        badges.map((b) => b.text).join() === want && badges.every((b) => b.drawn),
        `${name}: text, number and markup badges are not all drawn as badges (${JSON.stringify(badges)})`,
      );
    });
  }

  await r3At(group, "switch", {}, async (p) => {
    const word = () =>
      p.$$eval(
        "label:has(#cat-sw-state) .switch__state",
        (els) => els.filter((el) => getComputedStyle(el).display !== "none").map((el) => el.textContent).join(),
      );
    const off = await word();
    await p.click("label:has(#cat-sw-state)");
    const on = await word();
    check(off === "Off" && on === "On", `switch: showState does not follow the switch ("${off}", then "${on}")`);
  });
}
