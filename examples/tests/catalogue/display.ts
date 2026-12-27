/// <reference lib="dom" />
/**
 * Display components: charts, statistics, heatmaps, avatars, and what a server pushes to a page.
 */
import type { Page } from "puppeteer-core";
import { axePass, browser, check, entries, fail, fileOf, pause, r3At, record, root } from "./harness.ts";

/**
 * The realtime and loading components: LiveStatus and LoadingBar
 * (feedback), LiveFeed and Presence (data), LoadMore (navigation). The
 * static pages have no rAPId runtime and no live bridge, so every step
 * dispatches the events those would (`rapid:live`, `rapid:push`,
 * `rapid:request`, `rapid:swapped`, `rapid:error`) — through the cases'
 * own `data-demo-event` buttons or directly — and the swaps go through the
 * demo harness's stand-in (`[data-demo-runtime]`). The real runtime drives
 * the same cases in test-app.ts.
 */
export async function realtimeKit(group: string): Promise<void> {
  type Opts = { width?: number; js?: boolean; reduced?: boolean; before?: () => void };
  const open = async (name: string, opts: Opts = {}) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([
      { name: "prefers-color-scheme", value: "light" },
      { name: "prefers-reduced-motion", value: opts.reduced ? "reduce" : "no-preference" },
    ]);
    await p.setViewport({ width: opts.width ?? 1280, height: 900 });
    await p.setJavaScriptEnabled(opts.js !== false);
    p.on("pageerror", (e) => fail(`${fileOf(name)} (realtime): pageerror: ${e}`));
    // None of these components may open a socket: count every attempt.
    await p.evaluateOnNewDocument(() => {
      const g = globalThis as unknown as { __sockets: number; WebSocket: unknown };
      g.__sockets = 0;
      g.WebSocket = new Proxy(WebSocket, {
        construct() {
          g.__sockets++;
          throw new Error("a component opened a WebSocket");
        },
      });
    });
    if (opts.before) await p.evaluateOnNewDocument(opts.before);
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "load", timeout: 30000 });
    await pause(150);
    // A control that is missing or still hidden is a finding, not a crash:
    // the checks after it say what did not happen.
    const missing = (what: string, selector: string) => (e: Error) => {
      fail(`${fileOf(name)} (realtime): no ${what} on ${selector} (${e.message})`);
    };
    const click = p.click.bind(p);
    p.click = (selector, options) => click(selector, options).catch(missing("click", selector));
    const focus = p.focus.bind(p);
    p.focus = (selector) => focus(selector).catch(missing("focus", selector));
    return p;
  };
  /** Dispatch a CustomEvent as the runtime would: on document, or on one element. */
  const send = (p: Page, name: string, detail: unknown, selector = "") =>
    p.evaluate(
      (name, detail, selector) => {
        const target = selector ? document.querySelector(selector) : document;
        target?.dispatchEvent(new CustomEvent(name, { bubbles: true, detail: JSON.parse(detail) }));
      },
      name,
      JSON.stringify(detail),
      selector,
    );
  const sockets = (p: Page) => p.evaluate(() => (globalThis as unknown as { __sockets: number }).__sockets);
  const said = (p: Page) => p.evaluate(() => document.querySelector("[data-ui-announcer]")?.textContent ?? null);
  const overflow = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  /** Collect an event's details on `window.__seen[name]`. */
  const record = (p: Page, name: string) =>
    p.evaluate((name) => {
      const g = globalThis as unknown as { __seen: Record<string, unknown[]> };
      g.__seen ??= {};
      g.__seen[name] = [];
      document.addEventListener(name, (e) => {
        const target = e.target as Element;
        g.__seen[name]!.push({ id: target.id, ...((e as CustomEvent).detail ?? {}) });
      });
    }, name);
  const seen = (p: Page, name: string) =>
    p.evaluate(
      (name) => (globalThis as unknown as { __seen: Record<string, Record<string, unknown>[]> }).__seen[name] ?? [],
      name,
    );

  if (group === "feedback") {
    /* ---------------------------------------------------- LiveStatus */
    const status = (p: Page, id: string) =>
      p.$eval(`#${id}`, (el) => {
        const body = el.querySelector<HTMLElement>("[data-live-status-body]")!;
        const box = el.getBoundingClientRect();
        return {
          state: el.getAttribute("data-state"),
          text: body.textContent ?? "",
          shown: !body.hidden && body.getBoundingClientRect().height > 0,
          ground: getComputedStyle(body).backgroundColor,
          role: el.getAttribute("role"),
          live: el.getAttribute("aria-live"),
          width: box.width,
          height: box.height,
          right: box.right,
          closing: body.classList.contains("is-closing"),
        };
      });
    {
      const p = await open("live-status");
      await record(p, "live-status:change");
      const idle = await status(p, "cat-live-bar");
      check(
        // Not a live region itself: uiLive.announce speaks for it (heard inside an open modal too).
        !idle.shown && idle.state === null && idle.height === 0 && idle.role === null && idle.live === null,
        `feedback: LiveStatus is not an empty, silent strip while idle (${JSON.stringify(idle)})`,
      );
      const idleInline = await status(p, "cat-live-inline");
      check(
        idleInline.width === 0 && !idleInline.shown,
        `feedback: an idle inline LiveStatus takes room in its row (${JSON.stringify(idleInline)})`,
      );

      // Lost: delay 0 shows at once; the default 1500 ms delay shows nothing yet.
      await p.click("#cat-live-bar-drop");
      await pause(120);
      const lost = await status(p, "cat-live-bar");
      check(
        lost.shown && lost.state === "lost" && lost.text === "Connection lost. Reconnecting…" &&
          lost.ground !== "rgba(0, 0, 0, 0)" && lost.height > 0,
        `feedback: LiveStatus does not show a lost connection (${JSON.stringify(lost)})`,
      );
      check(
        !(await status(p, "cat-live-grace")).shown,
        "feedback: LiveStatus shows inside its delay (a blip would flash it)",
      );
      const words = await status(p, "cat-live-words");
      check(
        words.text === "Live updates paused. Trying again…",
        `feedback: LiveStatus ignores labels.lost (${words.text})`,
      );
      // The bridge says connected: false again on every failed retry: nothing changes.
      await send(p, "rapid:live", { connected: false });
      await send(p, "rapid:live", { connected: false });
      await pause(80);
      const changes = (await seen(p, "live-status:change")).filter((c) => c.id === "cat-live-bar");
      check(
        changes.length === 1 && changes[0]!.state === "lost",
        `feedback: repeated rapid:live { connected: false } re-announce (${JSON.stringify(changes)})`,
      );

      // Back: "Back online" on a different ground, and the delayed one never showed.
      await p.click("#cat-live-bar-back");
      await pause(120);
      const back = await status(p, "cat-live-bar");
      check(
        back.shown && back.state === "restored" && back.text === "Back online." && back.ground !== lost.ground,
        `feedback: LiveStatus does not say the connection is back (${JSON.stringify(back)})`,
      );
      await pause(1600);
      check(
        !(await status(p, "cat-live-grace")).shown,
        "feedback: a connection that came back inside the delay still showed LiveStatus",
      );
      await pause(400);
      const gone = await status(p, "cat-live-bar");
      check(
        !gone.shown && gone.state === null && gone.height === 0 && gone.text === "" && !gone.closing,
        `feedback: LiveStatus does not leave after "Back online" (${JSON.stringify(gone)})`,
      );
      const states = (await seen(p, "live-status:change")).filter((c) => c.id === "cat-live-bar").map((c) => c.state);
      check(
        states.join() === "lost,restored,idle",
        `feedback: live-status:change states are ${states.join()}, expected lost,restored,idle`,
      );

      // Down for longer than the default delay: it shows.
      await p.click("#cat-live-grace-drop");
      await pause(1750);
      const late = await status(p, "cat-live-grace");
      check(late.shown && late.state === "lost", `feedback: LiveStatus never shows after its delay (${late.state})`);
      await p.click("#cat-live-grace-back");
      await pause(120);

      // The browser's own offline / online, with no rAPId involved.
      await p.click("#cat-live-net-off");
      await pause(120);
      const off = await status(p, "cat-live-net");
      check(
        off.shown && off.state === "offline" && off.text === "You are offline.",
        `feedback: LiveStatus ignores the browser's offline event (${JSON.stringify(off)})`,
      );
      await p.click("#cat-live-net-on");
      await pause(120);
      check(
        (await status(p, "cat-live-net")).state === "restored",
        "feedback: LiveStatus ignores the browser's online event",
      );
      check((await sockets(p)) === 0, "feedback: LiveStatus opened a WebSocket");
      await p.close();
    }
    {
      // 375px: the inline message fits its row and the page.
      const p = await open("live-status", { width: 375 });
      await send(p, "rapid:live", { connected: false });
      await pause(150);
      const inline = await status(p, "cat-live-inline");
      check(
        inline.shown && inline.right <= 375 && (await overflow(p)) <= 0,
        `feedback: LiveStatus overflows at 375px (${JSON.stringify(inline)}, page +${await overflow(p)}px)`,
      );
      await p.close();
    }
    {
      // Reduced motion: it still shows and still leaves (no exit animation to wait on).
      const p = await open("live-status", { reduced: true });
      await send(p, "rapid:live", { connected: false });
      await pause(100);
      await send(p, "rapid:live", { connected: true });
      await pause(1750);
      const gone = await status(p, "cat-live-bar");
      check(
        !gone.shown && gone.state === null,
        `feedback: LiveStatus is stuck under reduced motion (${JSON.stringify(gone)})`,
      );
      await p.close();
    }
    {
      // rAPId 0.17 `pauseHidden`: a hidden tab's socket closed on purpose
      // is not a lost connection — no "Connection lost", and no "Back
      // online" when the tab is shown again and the socket reopens.
      const p = await open("live-status");
      await record(p, "live-status:change");
      await send(p, "rapid:live", { connected: false, paused: true });
      await pause(150);
      const paused = await status(p, "cat-live-bar");
      await send(p, "rapid:live", { connected: true });
      await pause(150);
      const resumed = await status(p, "cat-live-bar");
      const changes = (await seen(p, "live-status:change")).filter((c) => c.id === "cat-live-bar");
      check(
        !paused.shown && !resumed.shown && changes.length === 0,
        `feedback: LiveStatus treats a paused socket as lost (${
          JSON.stringify({ paused: paused.state, resumed: resumed.state, changes })
        })`,
      );
      await p.close();
    }
    {
      const p = await open("live-status", { js: false });
      const plain = await status(p, "cat-live-bar");
      check(
        !plain.shown && plain.height === 0,
        `feedback: LiveStatus shows something without script (${JSON.stringify(plain)})`,
      );
      await p.close();
    }

    /* ---------------------------------------------------- LoadingBar */
    const bar = (p: Page) =>
      p.$eval("#cat-lb", (el) => {
        const fill = el.querySelector<HTMLElement>(".loading-bar__fill")!;
        const box = el.getBoundingClientRect();
        const matrix = getComputedStyle(fill).transform;
        return {
          hidden: (el as HTMLElement).hidden,
          display: getComputedStyle(el).display,
          position: getComputedStyle(el).position,
          top: box.top,
          width: box.width,
          height: box.height,
          progress: Number((el as HTMLElement).style.getPropertyValue("--loading-bar-progress") || "0"),
          scale: matrix.startsWith("matrix(") ? Number(matrix.slice(7).split(",")[0]) : 1,
          origin: getComputedStyle(fill).transformOrigin,
          role: el.getAttribute("role"),
          name: el.getAttribute("aria-label"),
          closing: el.classList.contains("is-closing"),
        };
      });
    const req = { url: "/x", method: "GET" };
    const done = { ...req, status: 200, swap: "replace" };
    {
      const p = await open("loading-bar");
      await record(p, "loading-bar:start");
      await record(p, "loading-bar:done");
      const idle = await bar(p);
      check(
        idle.hidden && idle.display === "none" && idle.role === "progressbar" && idle.name === "Loading",
        `feedback: LoadingBar is not a hidden, named progressbar while idle (${JSON.stringify(idle)})`,
      );

      // A swap quicker than the delay shows nothing. (Both events from one
      // page task: a busy machine must not stretch the gap past the delay.)
      await p.evaluate(() => {
        const region = document.querySelector("#cat-lb-a")!;
        const detail = { url: "/x", method: "GET" };
        region.dispatchEvent(new CustomEvent("rapid:request", { bubbles: true, detail }));
        setTimeout(() => {
          const landed = { ...detail, status: 200, swap: "replace" };
          region.dispatchEvent(new CustomEvent("rapid:swapped", { bubbles: true, detail: landed }));
        }, 40);
      });
      await pause(350);
      check(
        (await bar(p)).hidden && (await seen(p, "loading-bar:start")).length === 0,
        "feedback: LoadingBar flashes for a swap quicker than its delay",
      );

      // A slow one: fixed to the top edge, full width, creeping but never past 90%.
      await p.click("#cat-lb-a-start");
      await pause(320);
      const first = await bar(p);
      check(
        !first.hidden && first.position === "fixed" && first.top === 0 && first.width === 1280 &&
          first.height > 0 && first.height <= 4 && first.progress > 0 && first.progress < 0.9,
        `feedback: LoadingBar does not show for a request in flight (${JSON.stringify(first)})`,
      );
      await pause(900);
      const later = await bar(p);
      check(
        later.progress > first.progress && later.progress <= 0.9 && Math.abs(later.scale - later.progress) < 0.15,
        `feedback: LoadingBar does not creep (${first.progress} → ${later.progress}, drawn at ${later.scale})`,
      );

      // Two in flight: it stays until the last settles, and an error settles one.
      await p.click("#cat-lb-b-start");
      await p.click("#cat-lb-a-end");
      await pause(150);
      check(!(await bar(p)).hidden, "feedback: LoadingBar hides while a second request is still in flight");
      await p.click("#cat-lb-b-fail");
      await pause(60);
      check(
        (await bar(p)).progress === 1,
        "feedback: LoadingBar does not run to the end when the last request settles",
      );
      await pause(900);
      const after = await bar(p);
      check(after.hidden && !after.closing, `feedback: LoadingBar does not hide when done (${JSON.stringify(after)})`);
      const starts = (await seen(p, "loading-bar:start")).length;
      const dones = (await seen(p, "loading-bar:done")).length;
      check(
        starts === 1 && dones === 1,
        `feedback: loading-bar:start/done fired ${starts}/${dones} times, expected 1/1`,
      );

      // A newer request on the same target supersedes the first, which ends
      // with no event: one swap must still settle the bar.
      await send(p, "rapid:request", req, "#cat-lb-a");
      await send(p, "rapid:request", { url: "/y", method: "GET" }, "#cat-lb-a");
      await pause(300);
      await send(p, "rapid:swapped", { ...done, url: "/y" }, "#cat-lb-a");
      await pause(900);
      check(
        (await bar(p)).hidden,
        "feedback: LoadingBar is stuck after a superseded request (no event ends the first)",
      );

      // An outer swap: the event fires on the replacement, the target is gone.
      await p.evaluate(() => {
        const target = document.createElement("div");
        target.id = "cat-lb-outer";
        document.body.append(target);
        target.dispatchEvent(new CustomEvent("rapid:request", { bubbles: true, detail: { url: "/z", method: "GET" } }));
      });
      await pause(300);
      check(!(await bar(p)).hidden, "feedback: LoadingBar ignores a request on a new element");
      await p.evaluate(() => {
        const next = document.createElement("div");
        document.getElementById("cat-lb-outer")!.replaceWith(next);
        const detail = { url: "/z", method: "GET", status: 200, swap: "outer" };
        next.dispatchEvent(new CustomEvent("rapid:swapped", { bubbles: true, detail }));
        next.remove();
      });
      await pause(900);
      check(
        (await bar(p)).hidden,
        "feedback: LoadingBar is stuck after an outer swap (the event fires on the replacement)",
      );

      // A background fetch inside [data-loading-bar-ignore] is not counted.
      await p.evaluate(() => {
        const quiet = document.createElement("div");
        quiet.setAttribute("data-loading-bar-ignore", "");
        quiet.id = "cat-lb-quiet";
        document.body.append(quiet);
        quiet.dispatchEvent(new CustomEvent("rapid:request", { bubbles: true, detail: { url: "/q", method: "GET" } }));
      });
      await pause(350);
      check((await bar(p)).hidden, "feedback: LoadingBar shows for a request inside [data-loading-bar-ignore]");

      // The case's own button, through the stand-in runtime: request → fragment → done.
      await p.click("#cat-lb-slow");
      await pause(500);
      check(!(await bar(p)).hidden, "feedback: LoadingBar does not show during the slow swap");
      await p.waitForFunction(() => !!document.querySelector("#cat-lb-out .cat-lb-done"), { timeout: 4000 })
        .catch(() => fail("feedback: the slow fragment never landed"));
      await pause(900);
      check((await bar(p)).hidden, "feedback: LoadingBar stays after the slow swap landed");

      // Right-to-left: the fill grows from the right edge.
      const ltr = first.origin;
      await p.evaluate(() => {
        document.documentElement.dir = "rtl";
      });
      await send(p, "rapid:request", req, "#cat-lb-a");
      await pause(300);
      const rtl = (await bar(p)).origin;
      check(
        ltr.startsWith("0px") && rtl.startsWith("1280px"),
        `feedback: LoadingBar fills from the same edge in RTL (${ltr} / ${rtl})`,
      );
      await p.close();
    }
    {
      // Reduced motion: a full bar that shows and hides, no creep.
      const p = await open("loading-bar", { reduced: true });
      await send(p, "rapid:request", req, "#cat-lb-a");
      await pause(260);
      const shown = await bar(p);
      await pause(500);
      const still = await bar(p);
      check(
        !shown.hidden && shown.progress === 1 && still.progress === 1,
        `feedback: LoadingBar creeps under reduced motion (${shown.progress} → ${still.progress})`,
      );
      await send(p, "rapid:swapped", done, "#cat-lb-a");
      // Reduced motion keeps a 150ms fade and drops the wait for the fill.
      await pause(240);
      check((await bar(p)).hidden, "feedback: LoadingBar lingers under reduced motion");
      await p.close();
    }
    {
      const p = await open("loading-bar", { js: false });
      check((await bar(p)).display === "none", "feedback: LoadingBar is visible without script");
      await p.close();
    }
  }

  if (group === "data") {
    /* ------------------------------------------------------ LiveFeed */
    const feed = (p: Page, id: string) =>
      p.$eval(`#${id}`, (el) => {
        const list = el.querySelector<HTMLElement>("[data-live-feed-list]")!;
        const button = el.querySelector<HTMLElement>("[data-live-feed-show]")!;
        const box = button.getBoundingClientRect();
        return {
          count: list.children.length,
          titles: [...list.children].map((item) => item.querySelector(".live-feed__title")?.textContent ?? ""),
          role: list.getAttribute("role"),
          name: list.getAttribute("aria-label"),
          button: !button.hidden && getComputedStyle(button).display !== "none",
          buttonText: button.textContent ?? "",
          buttonTop: box.top,
          buttonBottom: box.bottom,
          listTop: list.getBoundingClientRect().top,
          firstFocused: document.activeElement === list.firstElementChild,
          firstTop: list.firstElementChild?.getBoundingClientRect().top ?? -1,
        };
      });
    const pushTo = (p: Page, channel: string, data: unknown) => send(p, "rapid:push", { channel, data });
    {
      const p = await open("live-feed");
      await record(p, "live-feed:add");
      const start = await feed(p, "cat-feed-auto");
      check(
        start.count === 3 && start.role === "log" && start.name === "Deploys" && !start.button,
        `data: LiveFeed does not render its list as a named log (${JSON.stringify(start)})`,
      );
      // An item is also a fragment on its own (what an action route answers with).
      const lone = await p.$eval(".cat-narrow > .live-feed__item", (el) => getComputedStyle(el).columnGap);
      check(parseFloat(lone) > 0, `data: a LiveFeedItem outside a feed has no gap between its parts (${lone})`);

      // auto, at the top of the list: a push lands on top, filled as text.
      await p.click("#cat-feed-auto-push");
      await pause(80);
      const one = await feed(p, "cat-feed-auto");
      const filled = await p.$eval("#cat-feed-auto-list", (list) => {
        const item = list.firstElementChild!;
        return {
          href: item.querySelector(".live-feed__title a")?.getAttribute("href"),
          text: item.querySelector(".live-feed__text")?.textContent,
          time: item.querySelector("time")?.textContent,
          datetime: item.querySelector("time")?.getAttribute("datetime"),
          isNew: item.hasAttribute("data-live-feed-new"),
        };
      });
      check(
        one.count === 4 && one.titles[0] === "Deploy #101 finished" && !one.button &&
          filled.href === "https://example.com/deploys/101" && filled.text === "pushed over the channel" &&
          filled.time === "just now" && filled.datetime === "2026-10-01T10:00:01Z" && filled.isNew,
        `data: LiveFeed does not put a push on top, filled from its data (${JSON.stringify({ one, filled })})`,
      );
      check(
        (await feed(p, "cat-feed-manual")).count === 2,
        "data: a LiveFeed took a push for another channel",
      );

      // max 6: the oldest leave.
      for (let i = 0; i < 4; i++) await p.click("#cat-feed-auto-push");
      await pause(80);
      const capped = await feed(p, "cat-feed-auto");
      check(
        capped.count === 6 && capped.titles[0] === "Deploy #105 finished" &&
          !capped.titles.includes("Deploy #1 finished"),
        `data: LiveFeed max does not drop the oldest (${JSON.stringify(capped.titles)})`,
      );
      const adds = (await seen(p, "live-feed:add")).filter((e) => e.id === "cat-feed-auto");
      check(
        adds.length === 5 && adds.every((e) => e.count === 1),
        `data: live-feed:add fired ${adds.length} times, expected 5`,
      );

      // auto, scrolled past the top of the list: the push waits behind a
      // button that stays in view, and the list does not move.
      await p.$eval("#cat-feed-auto-list", (list) => {
        scrollTo({ top: scrollY + list.getBoundingClientRect().top + 150, behavior: "instant" });
      });
      // (Dispatched, not clicked: a click would scroll the page back up to the button.)
      await pushTo(p, "cat-feed-auto", { title: "Deploy #106 finished", text: "while you were reading", time: "now" });
      await pause(120);
      const away = await feed(p, "cat-feed-auto");
      check(
        away.count === 6 && away.titles[0] === "Deploy #105 finished" && away.button &&
          away.buttonText === "Show 1 new" && away.buttonTop >= 0 && away.buttonBottom <= 900,
        `data: LiveFeed inserts under a reader who scrolled away, or hides its button (${JSON.stringify(away)})`,
      );
      check(
        (await said(p)) === "New items waiting: 1",
        `data: LiveFeed does not announce waiting items (${await said(p)})`,
      );
      await p.click("#cat-feed-auto-new");
      await pause(700);
      const shown = await feed(p, "cat-feed-auto");
      check(
        shown.titles[0] === "Deploy #106 finished" && shown.count === 6 && !shown.button && shown.firstFocused &&
          shown.firstTop >= 0,
        `data: "Show N new" does not reveal, focus and scroll to the first item (${JSON.stringify(shown)})`,
      );

      // manual: every push waits; the button counts them and sits at the list's top edge.
      await p.$eval("#cat-feed-manual", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      await p.click("#cat-feed-manual-push");
      await p.click("#cat-feed-manual-push");
      await pause(120);
      const waiting = await feed(p, "cat-feed-manual");
      check(
        waiting.count === 2 && waiting.button && waiting.buttonText === "Show 2 new" &&
          Math.abs(waiting.buttonTop - waiting.listTop) < 40,
        `data: LiveFeed manual mode does not hold pushes behind its button (${JSON.stringify(waiting)})`,
      );
      await p.focus("#cat-feed-manual-new");
      await p.keyboard.press("Enter");
      await pause(350);
      const revealed = await feed(p, "cat-feed-manual");
      check(
        revealed.count === 4 && revealed.titles[0] === "Deploy #102 finished" && !revealed.button &&
          revealed.firstFocused,
        `data: LiveFeed manual reveal loses the items or the focus (${JSON.stringify(revealed)})`,
      );

      // append, in its own scroll box: at the top the end is out of view, so lines wait.
      await p.$eval("#cat-feed-log", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      const box = await p.$eval("#cat-feed-log-list", (list) => ({
        scrolls: list.scrollHeight > list.clientHeight,
        overflow: getComputedStyle(list).overflowY,
        tabindex: list.getAttribute("tabindex"),
      }));
      check(
        box.scrolls && box.overflow === "auto" && box.tabindex === "0",
        `data: LiveFeed scroll is not a focusable scroll box (${JSON.stringify(box)})`,
      );
      await p.click("#cat-feed-log-push");
      await pause(120);
      const held = await feed(p, "cat-feed-log");
      check(held.count === 6 && held.button, `data: LiveFeed append inserts out of view (${JSON.stringify(held)})`);
      await p.click("#cat-feed-log-new");
      await pause(500);
      await p.$eval("#cat-feed-log-list", (list) => list.scrollTo({ top: list.scrollHeight, behavior: "instant" }));
      await p.click("#cat-feed-log-push");
      await p.click("#cat-feed-log-push");
      await pause(120);
      const log = await feed(p, "cat-feed-log");
      check(
        log.count === 8 && log.titles[7] === "Deploy #103 finished" && log.titles[0] === "Step #2 finished" &&
          !log.button,
        `data: LiveFeed append does not add at the end and drop from the start (${JSON.stringify(log.titles)})`,
      );

      // action: one fetch per push, in order, although a newer request on
      // the same target aborts the one in flight.
      await p.$eval("#cat-feed-action", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      for (let i = 0; i < 3; i++) await p.click("#cat-feed-action-push");
      await p.waitForFunction(() => document.querySelectorAll("#cat-feed-action-list > *").length === 4, {
        timeout: 4000,
      })
        .catch(() => {});
      const fetched = await feed(p, "cat-feed-action");
      check(
        fetched.titles.join("|") === "Build 3 passed|Build 2 passed|Build 1 passed|Build #1 finished",
        `data: LiveFeed action loses or reorders pushes that arrive together (${JSON.stringify(fetched.titles)})`,
      );

      // empty slot.
      const emptyShown = () =>
        p.$eval("#cat-feed-empty [data-live-feed-empty]", (el) => !(el as HTMLElement).hidden && el.clientHeight > 0);
      check(await emptyShown(), "data: LiveFeed does not show its empty state");
      await p.click("#cat-feed-empty-push");
      await pause(80);
      check(!(await emptyShown()), "data: LiveFeed keeps its empty state beside the first item");

      // A push carrying markup and a javascript: link is text, and no link.
      await p.click("#cat-feed-safe-bad");
      await p.click("#cat-feed-safe-good");
      await pause(80);
      check(
        (await feed(p, "cat-feed-safe")).buttonText === "2 new comments",
        "data: LiveFeed ignores labels.show",
      );
      await p.click("#cat-feed-safe-new");
      await pause(350);
      const safe = await p.$eval("#cat-feed-safe-list", (list) => ({
        injected: list.querySelectorAll("img, script, b").length,
        pwned: document.body.dataset.pwned ?? null,
        who: [...list.querySelectorAll("[data-field=who]")].map((el) => el.textContent),
        hrefs: [...list.querySelectorAll("a")].map((a) => a.getAttribute("href")),
        times: [...list.querySelectorAll("time")].map((t) => t.getAttribute("datetime")),
      }));
      check(
        safe.injected === 0 && safe.pwned === null && safe.who.length === 2 &&
          safe.who.some((text) => text?.startsWith("<img src=x onerror=")) &&
          safe.hrefs.filter(Boolean).join() === "https://example.com/c/1" && safe.hrefs.includes(null) &&
          safe.times.includes("2026-10-01T10:00:00Z"),
        `data: LiveFeed lets push data in as markup or as a javascript: link (${JSON.stringify(safe)})`,
      );

      // live-feed:push is cancelable: an app can refuse an item.
      await p.evaluate(() => {
        document.addEventListener("live-feed:push", (e) => {
          const data = (e as CustomEvent).detail.data as { title?: string };
          if (data.title === "refuse me") e.preventDefault();
        });
      });
      const before = (await feed(p, "cat-feed-empty")).count;
      await pushTo(p, "cat-feed-empty", { title: "refuse me" });
      await pushTo(p, "cat-feed-empty", "not an object");
      await pause(80);
      const afterPush = await feed(p, "cat-feed-empty");
      check(
        afterPush.count === before + 1 && afterPush.titles[0] === "",
        `data: LiveFeed ignores a cancelled live-feed:push, or breaks on odd data (${JSON.stringify(afterPush)})`,
      );
      check((await sockets(p)) === 0, "data: LiveFeed opened a WebSocket");
      await p.close();
    }
    {
      // The channel is asked for through rAPId's live bridge when it is loaded.
      const p = await open("live-feed", {
        before: () => {
          const g = globalThis as unknown as { __channels: string[]; rapid: unknown };
          g.__channels = [];
          g.rapid = { live: { connect: (list: string[] | string) => g.__channels.push(...[list].flat()) } };
        },
      });
      const asked = await p.evaluate(() => (globalThis as unknown as { __channels: string[] }).__channels);
      check(
        asked.includes("cat-feed-auto") && asked.includes("cat-feed-manual"),
        `data: LiveFeed never calls rapid.live.connect(channel) (${JSON.stringify(asked)})`,
      );
      await p.close();
    }
    {
      // 375px: a long pushed title wraps inside the feed.
      const p = await open("live-feed", { width: 375 });
      await pushTo(p, "cat-feed-auto", {
        title: "A_very_long_identifier_with_no_spaces_at_all_".repeat(4),
        text: "and a second line that is long enough to wrap onto more than one line on a phone",
        time: "just now",
      });
      await pause(150);
      check((await overflow(p)) <= 0, `data: LiveFeed overflows at 375px by ${await overflow(p)}px`);
      await p.close();
    }
    {
      const p = await open("live-feed", { js: false });
      const plain = await feed(p, "cat-feed-auto");
      check(
        plain.count === 3 && plain.role === "log" && !plain.button,
        `data: LiveFeed without script is not the list the server rendered (${JSON.stringify(plain)})`,
      );
      await p.close();
    }

    /* ------------------------------------------------------ Presence */
    const who = (p: Page, id: string) =>
      p.$eval(`#${id}`, (el) => {
        const stack = el.querySelector<HTMLElement>("[data-presence-stack]")!;
        const people = [...stack.querySelectorAll<HTMLElement>("[data-presence-user]:not([data-presence-leaving])")];
        const more = stack.querySelector<HTMLElement>("[data-presence-more]")!;
        const none = el.querySelector<HTMLElement>("[data-presence-none]")!;
        const visible = (node: HTMLElement) => !node.hidden && node.getBoundingClientRect().width > 0;
        return {
          ids: people.map((node) => node.getAttribute("data-presence-user")),
          shown: people.filter(visible).map((node) => node.getAttribute("title")),
          more: visible(more) ? more.querySelector("[data-presence-more-count]")?.textContent ?? "" : null,
          moreLabel: more.querySelector("[data-presence-more-label]")?.textContent ?? "",
          summary: el.querySelector("[data-presence-count]")?.textContent ?? "",
          none: visible(none) ? none.textContent : null,
          stack: visible(stack),
          role: el.getAttribute("role"),
          labelledBy: el.getAttribute("aria-labelledby"),
          listRole: stack.getAttribute("role"),
        };
      });
    {
      const p = await open("presence");
      await record(p, "presence:change");
      const start = await who(p, "cat-presence-main");
      check(
        start.ids.join() === "ada,grace,alan,linus" && start.shown.length === 3 && start.more === "+1" &&
          start.moreLabel === "and 1 more: Linus Torvalds" && start.summary === "4 people here" &&
          start.role === "group" && start.labelledBy === "cat-presence-main-count" && start.listRole === "list",
        `data: Presence does not render its people, +N and summary (${JSON.stringify(start)})`,
      );

      await p.click("#cat-presence-main-join");
      await pause(150);
      const joined = await who(p, "cat-presence-main");
      check(
        joined.ids.length === 5 && joined.ids[4] === "guest-1" && joined.more === "+2" &&
          joined.moreLabel === "and 2 more: Linus Torvalds, Guest 1" && joined.summary === "5 people here",
        `data: Presence does not add someone a push brings (${JSON.stringify(joined)})`,
      );
      check((await said(p)) === "Guest 1 joined", `data: Presence does not announce a join (${await said(p)})`);

      await p.click("#cat-presence-main-leave");
      await pause(400);
      const left = await who(p, "cat-presence-main");
      check(
        left.ids.join() === "grace,alan,linus,guest-1" &&
          left.shown.join() === "Grace Hopper,Alan Turing,Linus Torvalds" &&
          left.more === "+1" && left.summary === "4 people here",
        `data: Presence does not remove someone who left and promote the next (${JSON.stringify(left)})`,
      );
      check((await said(p)) === "Ada Lovelace left", `data: Presence does not announce a leave (${await said(p)})`);

      // A second join with the same id updates; nobody is added.
      await send(p, "rapid:push", {
        channel: "cat-presence-main",
        data: { join: { id: "grace", name: "Grace B. Hopper" } },
      });
      await pause(100);
      const renamed = await who(p, "cat-presence-main");
      check(
        renamed.ids.length === 4 && renamed.shown[0] === "Grace B. Hopper",
        `data: Presence adds a second avatar for an id already here (${JSON.stringify(renamed)})`,
      );

      await p.click("#cat-presence-main-set");
      await pause(400);
      const set = await who(p, "cat-presence-main");
      check(
        set.ids.join() === "grace,kat" && set.more === null && set.summary === "2 people here" &&
          set.shown.join() === "Grace Hopper,Katherine Johnson",
        `data: Presence does not take a whole list (${JSON.stringify(set)})`,
      );

      await p.click("#cat-presence-main-clear");
      await pause(400);
      const nobody = await who(p, "cat-presence-main");
      check(
        nobody.ids.length === 0 && !nobody.stack && nobody.none === "Nobody else is here" &&
          nobody.summary === "Nobody else is here",
        `data: Presence with nobody left does not say so (${JSON.stringify(nobody)})`,
      );
      await p.click("#cat-presence-main-join");
      await pause(150);
      const alone = await who(p, "cat-presence-main");
      check(
        alone.ids.length === 1 && alone.stack && alone.none === null && alone.summary === "1 person here",
        `data: Presence does not come back from empty (${JSON.stringify(alone)})`,
      );
      // Anything else on the channel, and malformed people, are ignored.
      await send(p, "rapid:push", { channel: "cat-presence-main", data: { typing: "ada" } });
      await send(p, "rapid:push", { channel: "cat-presence-main", data: { join: { name: "No id" } } });
      await send(p, "rapid:push", { channel: "cat-presence-main", data: { leave: "nobody" } });
      await pause(80);
      check(
        (await who(p, "cat-presence-main")).ids.length === 1,
        "data: Presence reacts to a payload outside its contract",
      );
      const events = (await seen(p, "presence:change")).filter((e) => e.id === "cat-presence-main");
      check(
        events.length === 6 && events[events.length - 1]!.count === 1,
        `data: presence:change fired ${events.length} times, expected 6 (${JSON.stringify(events)})`,
      );

      // A picture is used only from an http(s) URL; a name is text.
      await p.click("#cat-presence-pic-pic");
      await p.click("#cat-presence-pic-bad");
      await pause(150);
      const pics = await p.$eval("#cat-presence-pic [data-presence-stack]", (stack) => {
        const node = (prefix: string) =>
          [...stack.querySelectorAll("[data-presence-user]")].find((el) =>
            el.getAttribute("data-presence-user")!.startsWith(prefix)
          )!;
        const good = node("pic-");
        const bad = node("bad-");
        return {
          src: good.querySelector("img")?.getAttribute("src"),
          alt: good.querySelector("img")?.getAttribute("alt"),
          badImg: bad.querySelectorAll("img, b").length,
          badTitle: bad.getAttribute("title"),
          badText: bad.querySelector(".sr-only")?.textContent,
        };
      });
      check(
        pics.src === "https://example.test/avatars/11.png" && pics.alt === "Margaret Hamilton" && pics.badImg === 0 &&
          pics.badTitle === "<b>Mallory</b>" && pics.badText === "<b>Mallory</b>",
        `data: Presence takes a javascript: picture, or a name as markup (${JSON.stringify(pics)})`,
      );

      // announce: false stays silent; its labels are the app's.
      const quietBefore = await who(p, "cat-presence-quiet");
      await p.click("#cat-presence-quiet-join");
      await pause(150);
      const quiet = await who(p, "cat-presence-quiet");
      check(
        quietBefore.summary === "3 editors" && quiet.summary === "4 editors" &&
          quiet.moreLabel.startsWith("plus 2: ") &&
          (await said(p)) !== "Editor 1 joined",
        `data: Presence announce: false still announces, or ignores labels (${JSON.stringify(quiet)}, "${await said(
          p,
        )}")`,
      );

      // Right-to-left: the overlap is on the other side and "+1" stays "+1".
      const rtl = await p.$eval("#cat-presence-rtl [data-presence-stack]", (stack) => {
        const second = stack.children[1] as HTMLElement;
        const style = getComputedStyle(second);
        const count = stack.querySelector<HTMLElement>("[data-presence-more-count]")!;
        return {
          left: style.marginLeft,
          right: style.marginRight,
          firstRight: stack.children[0]!.getBoundingClientRect().right,
          secondRight: second.getBoundingClientRect().right,
          direction: getComputedStyle(count).direction,
        };
      });
      check(
        rtl.left === "0px" && parseFloat(rtl.right) < 0 && rtl.secondRight < rtl.firstRight && rtl.direction === "ltr",
        `data: Presence does not mirror its stack in RTL (${JSON.stringify(rtl)})`,
      );
      check((await sockets(p)) === 0, "data: Presence opened a WebSocket");
      await p.close();
    }
    {
      const p = await open("presence", { width: 375 });
      for (let i = 0; i < 6; i++) await p.click("#cat-presence-main-join");
      await pause(200);
      const many = await who(p, "cat-presence-main");
      check(
        many.shown.length === 3 && many.more === "+7" && (await overflow(p)) <= 0,
        `data: Presence grows past its max or the page at 375px (${JSON.stringify(many)}, +${await overflow(p)}px)`,
      );
      await p.close();
    }
    {
      const p = await open("presence", { js: false });
      const plain = await who(p, "cat-presence-main");
      const empty = await who(p, "cat-presence-empty");
      check(
        plain.shown.length === 3 && plain.more === "+1" && plain.summary === "4 people here" &&
          empty.none === "Nobody else is here" && !empty.stack,
        `data: Presence without script is not what the server rendered (${JSON.stringify({ plain, empty })})`,
      );
      await p.close();
    }
  }

  if (group === "navigation") {
    /* ------------------------------------------------------ LoadMore */
    const list = (p: Page, name: string) =>
      p.evaluate((name) => {
        const box = document.getElementById(`cat-more-${name}-list`)!;
        const more = document.getElementById(`cat-more-${name}`);
        const link = more?.querySelector<HTMLAnchorElement>("[data-load-more-link]") ?? null;
        const spinner = more?.querySelector<HTMLElement>(".load-more__spinner") ?? null;
        const error = more?.querySelector<HTMLElement>("[data-load-more-error]") ?? null;
        const active = document.activeElement;
        return {
          items: box.querySelectorAll("[data-more-item]").length,
          more: !!more,
          tag: more?.tagName ?? null,
          parent: more?.parentElement?.tagName ?? null,
          href: link?.getAttribute("href") ?? null,
          action: link?.getAttribute("data-action") ?? null,
          target: link?.getAttribute("data-target") ?? null,
          swap: link?.getAttribute("data-swap") ?? null,
          text: link?.textContent ?? null,
          linkHeight: link?.getBoundingClientRect().height ?? 0,
          busy: more?.getAttribute("aria-busy") ?? null,
          spinner: spinner ? getComputedStyle(spinner).display !== "none" : false,
          veil: more ? getComputedStyle(more, "::after").content : "",
          error: error && !error.hidden ? error.textContent : null,
          focus: active?.getAttribute("data-more-item") ??
            (active === document.body ? "body" : active?.tagName ?? null),
        };
      }, name);
    {
      const p = await open("load-more");
      await record(p, "load-more:loaded");
      const start = await list(p, "click");
      check(
        start.items === 3 && start.tag === "DIV" && start.href === "?more=click&page=2" &&
          start.action === start.href && start.target === "#cat-more-click" && start.swap === "outer" &&
          !start.spinner && start.error === null && start.linkHeight >= 24,
        `navigation: LoadMore is not a link to the next page that swaps itself (${JSON.stringify(start)})`,
      );

      // From the keyboard: busy with a spinner, then three more in its place,
      // focus on the first of them, the load announced.
      // (The in-flight state is read in the page, as the request starts: a
      // sample taken from here could land after a quick reply on a busy machine.)
      await p.evaluate(() => {
        document.addEventListener("rapid:request", (e) => {
          const more = e.target as HTMLElement;
          (globalThis as unknown as { __flying: unknown }).__flying = {
            busy: more.getAttribute("aria-busy"),
            spinner: getComputedStyle(more.querySelector(".load-more__spinner")!).display !== "none",
            veil: getComputedStyle(more, "::after").content,
            clicks: getComputedStyle(more.querySelector("[data-load-more-link]")!).pointerEvents,
          };
        }, { once: true });
      });
      await p.focus("#cat-more-click [data-load-more-link]");
      await p.keyboard.press("Enter");
      await pause(100);
      const busy = await p.evaluate(() =>
        (globalThis as unknown as { __flying?: { busy: string; spinner: boolean; veil: string; clicks: string } })
          .__flying
      );
      check(
        busy?.busy === "true" && busy.spinner && busy.clicks === "none" &&
          (busy.veil === "none" || busy.veil === "normal"),
        `navigation: LoadMore shows no spinner while it loads, or wears the busy veil (${JSON.stringify(busy)})`,
      );
      await p.waitForFunction(() => document.querySelectorAll("#cat-more-click-list [data-more-item]").length === 6, {
        timeout: 4000,
      }).catch(() => {});
      await pause(120);
      const second = await list(p, "click");
      check(
        second.items === 6 && second.more && second.href === "?more=click&page=3" && second.busy === null &&
          !second.spinner && second.focus === "click-4",
        `navigation: LoadMore does not bring the next page in place, or drops focus (${JSON.stringify(second)})`,
      );
      check((await said(p)) === "3 more loaded", `navigation: LoadMore does not announce the load (${await said(p)})`);
      const order = await p.$$eval(
        "#cat-more-click-list > *",
        (els) => els.map((el) => el.getAttribute("data-more-item") ?? el.id).join(),
      );
      check(
        order === "click-1,click-2,click-3,click-4,click-5,click-6,cat-more-click",
        `navigation: LoadMore puts the new items in the wrong place (${order})`,
      );

      // To the end: the last page brings no LoadMore, and focus is on its first item.
      await p.click("#cat-more-click [data-load-more-link]");
      await p.waitForFunction(() => document.querySelectorAll("#cat-more-click-list [data-more-item]").length === 9, {
        timeout: 4000,
      }).catch(() => {});
      await p.click("#cat-more-click [data-load-more-link]");
      await p.waitForFunction(() => document.querySelectorAll("#cat-more-click-list [data-more-item]").length === 12, {
        timeout: 4000,
      }).catch(() => {});
      await pause(120);
      const end = await list(p, "click");
      const loaded = (await seen(p, "load-more:loaded")).filter((e) => e.id === "cat-more-click-list");
      check(
        end.items === 12 && !end.more && end.focus === "click-10" && loaded.length === 3 &&
          loaded[0]!.count === 3 && loaded[0]!.end === false && loaded[2]!.end === true,
        `navigation: LoadMore does not end its list cleanly (${JSON.stringify({ end, loaded })})`,
      );

      // as li / as tr: still a valid list and a valid table after a load.
      const li = await list(p, "items");
      check(li.tag === "LI" && li.parent === "UL", `navigation: LoadMore as li is a ${li.tag} in a ${li.parent}`);
      await p.click("#cat-more-items [data-load-more-link]");
      await p.waitForFunction(() => document.querySelectorAll("#cat-more-items-list [data-more-item]").length === 6, {
        timeout: 4000,
      }).catch(() => {});
      const kids = await p.$$eval("#cat-more-items-list > *", (els) => els.map((el) => el.tagName).join(""));
      check(kids === "LILILILILILILI", `navigation: LoadMore as li leaves ${kids} in the list`);

      const tr = await list(p, "rows");
      const span = await p.$eval("#cat-more-rows > td", (td) => (td as HTMLTableCellElement).colSpan);
      check(
        tr.tag === "TR" && tr.parent === "TBODY" && span === 2,
        `navigation: LoadMore as tr is a ${tr.tag} in a ${tr.parent} spanning ${span}`,
      );
      await p.click("#cat-more-rows [data-load-more-link]");
      await p.waitForFunction(() => document.querySelectorAll("#cat-more-rows-list [data-more-item]").length === 6, {
        timeout: 4000,
      }).catch(() => {});
      await pause(120);
      const rows = await p.$$eval(
        "#cat-more-rows-list tbody > tr",
        (els) => els.map((el) => `${el.tagName}${el.children.length}`).join(),
      );
      check(
        rows === "TR2,TR2,TR2,TR2,TR2,TR2,TR1" && (await list(p, "rows")).focus === "rows-4",
        `navigation: LoadMore as tr breaks the table body or drops focus (${rows}, ${(await list(p, "rows")).focus})`,
      );

      // auto: nothing until it nears the viewport; two loads on their own;
      // then it waits; a click starts the count again; no focus is taken.
      await p.$eval(".cat-more-scroll", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      await pause(700);
      check((await list(p, "auto")).items === 4, "navigation: LoadMore auto loads before it is near the viewport");
      const toEnd = async (expect: number) => {
        await p.$eval(".cat-more-scroll", (el) => el.scrollTo({ top: el.scrollHeight, behavior: "instant" }));
        await p.waitForFunction(
          (n) => document.querySelectorAll("#cat-more-auto-list [data-more-item]").length >= n,
          { timeout: 2500 },
          expect,
        ).catch(() => {});
        await pause(200);
        return list(p, "auto");
      };
      await p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      const auto1 = await toEnd(8);
      const auto2 = await toEnd(12);
      check(
        auto1.items === 8 && auto2.items === 12 && auto2.focus === "body",
        `navigation: LoadMore auto does not load as it scrolls into view (${auto1.items}, ${auto2.items}, focus ${auto2.focus})`,
      );
      const held = await toEnd(16);
      check(
        held.items === 12 && held.more && held.busy === null,
        `navigation: LoadMore auto ignores autoLimit (${held.items} items after the limit)`,
      );
      await p.click("#cat-more-auto [data-load-more-link]");
      await p.waitForFunction(() => document.querySelectorAll("#cat-more-auto-list [data-more-item]").length === 16, {
        timeout: 4000,
      }).catch(() => {});
      const resumed = await toEnd(20);
      check(
        resumed.items === 20 && !resumed.more,
        `navigation: a click does not start LoadMore's automatic loading again (${resumed.items} items)`,
      );

      // A failed load: the error shows and is announced, the link stays.
      await p.$eval("#cat-more-broken", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      await p.click("#cat-more-broken [data-load-more-link]");
      await pause(800);
      const broken = await list(p, "broken");
      check(
        broken.more && broken.error === "Could not load more. Try again." && broken.busy === null && !broken.spinner &&
          broken.items === 2 && (await said(p)) === "Could not load more. Try again.",
        `navigation: LoadMore does not report a failed load (${JSON.stringify(broken)}, "${await said(p)}")`,
      );

      // label, variant, labels.
      const small = await list(p, "small");
      check(small.text === "Show 2 more replies", `navigation: LoadMore ignores label (${small.text})`);
      await p.click("#cat-more-small [data-load-more-link]");
      await p.waitForFunction(() => document.querySelectorAll("#cat-more-small-list [data-more-item]").length === 4, {
        timeout: 4000,
      }).catch(() => {});
      await pause(150);
      check((await said(p)) === "2 replies added", `navigation: LoadMore ignores labels.loaded (${await said(p)})`);
      await p.close();
    }
    {
      // No runtime: auto never fetches on its own, and nothing throws.
      const p = await open("load-more", {
        before: () => {
          (globalThis as unknown as { rapid: unknown }).rapid = {};
        },
      });
      await p.$eval(".cat-more-scroll", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      await p.$eval(".cat-more-scroll", (el) => el.scrollTo({ top: el.scrollHeight, behavior: "instant" }));
      await pause(900);
      const still = await list(p, "auto");
      check(
        still.items === 4 && still.more && still.href === "?more=auto&page=2",
        `navigation: LoadMore auto does something without the rAPId runtime (${JSON.stringify(still)})`,
      );
      await p.close();
    }
    {
      const p = await open("load-more", { width: 375 });
      await p.click("#cat-more-click [data-load-more-link]");
      await pause(900);
      check((await overflow(p)) <= 0, `navigation: LoadMore overflows at 375px by ${await overflow(p)}px`);
      await p.close();
    }
    {
      // No script: a plain link to the next page; no spinner, no error line.
      const p = await open("load-more", { js: false });
      const plain = await list(p, "click");
      check(
        plain.more && plain.href === "?more=click&page=2" && !plain.spinner && plain.error === null,
        `navigation: LoadMore without script is not a plain link (${JSON.stringify(plain)})`,
      );
      await p.close();
    }
  }
}

/**
 * Round 4 gaps: the builders' open ends, closed. Heatmap weekday labels stay
 * put while the weeks scroll, before/after prints both pictures, the card
 * stack follows the writing direction, Kanban Home/End and live refresh, an
 * Inbox count-only push, the folded action strip's capped overlay and edge
 * fades, and real touch scrolling (CDP Input.dispatchTouchEvent, which goes
 * through the browser's touch pipeline, unlike DOM-dispatched events) over the kanban board, the card stack and
 * pull to refresh.
 */
export async function round4Gaps(group: string): Promise<void> {
  if (group !== "data") return;
  const open = async (name: string, width = 1280, touch = false) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width, height: 800, hasTouch: touch, isMobile: touch });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (round 4 gaps): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };
  const block = async (what: string, run: () => Promise<void>) => {
    try {
      await run();
    } catch (e) {
      fail(`round 4 gaps — ${what}: threw ${e}`);
    }
  };

  await block("heatmap weekdays", async () => {
    const p = await open("activity-heatmap", 375);
    const r = await p.evaluate(() => {
      const scroll = document.querySelector<HTMLElement>("#cat-heatmap-year .heatmap__scroll")!;
      scroll.scrollIntoView({ block: "center", behavior: "instant" });
      const days = scroll.querySelector<HTMLElement>(".heatmap__weekdays")!;
      const max = scroll.scrollWidth - scroll.clientWidth;
      const at = (x: number) => {
        scroll.scrollLeft = x;
        return Math.round(days.getBoundingClientRect().left - scroll.getBoundingClientRect().left);
      };
      // A reversed row: 0 is the newest end, the oldest is at -max.
      return { max, newest: at(0), middle: at(-max / 2), oldest: at(-max) };
    });
    if (r.max < 50) fail(`heatmap: the year should scroll sideways at 375 (overflow ${r.max}px)`);
    for (const [k, v] of Object.entries({ newest: r.newest, middle: r.middle, oldest: r.oldest })) {
      if (Math.abs(v) > 1) {
        fail(`heatmap: weekday labels should stay at the scroll box's start edge (${k}: ${v}px off)`);
      }
    }
    await p.close();
  });

  await block("before/after print", async () => {
    const p = await open("before-after");
    await p.emulateMediaType("print");
    const r = await p.evaluate(() => {
      const root = document.querySelector<HTMLElement>("#cat-ba-photo")!;
      const layers = [...root.querySelectorAll<HTMLElement>(".before-after__layer")].map((el) => {
        const b = el.getBoundingClientRect();
        return { left: Math.round(b.left), width: Math.round(b.width), clip: getComputedStyle(el).clipPath };
      });
      return { display: getComputedStyle(root).display, layers };
    });
    if (r.display !== "grid") {
      fail(`before/after: in print the two pictures should sit in a grid (display ${r.display})`);
    }
    if (r.layers.length !== 2 || r.layers[0].left === r.layers[1].left || r.layers.some((l) => l.clip !== "none")) {
      fail(`before/after: in print both pictures should show whole, side by side (${JSON.stringify(r.layers)})`);
    }
    await p.close();
  });

  await block("card stack RTL", async () => {
    const p = await open("card-stack");
    const r = await p.evaluate(() => {
      document.documentElement.dir = "rtl";
      const root = document.getElementById("cat-stack-event")!;
      const deck = root.querySelector<HTMLElement>("[data-card-stack-deck], [tabindex='0']")!;
      const picks: string[] = [];
      root.addEventListener("card-stack:choose", (e) => {
        picks.push((e as CustomEvent).detail.choice);
        e.preventDefault();
      });
      deck.focus();
      for (const key of ["ArrowLeft", "ArrowRight"]) {
        deck.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
      }
      const keep = root.querySelector<HTMLElement>(".card-stack__stamp--keep")!.getBoundingClientRect();
      const skip = root.querySelector<HTMLElement>(".card-stack__stamp--skip")!.getBoundingClientRect();
      return { picks, keepRight: keep.left > skip.left };
    });
    if (r.picks.join() !== "keep,skip") fail(`card stack: on an RTL page ← should keep and → skip (got ${r.picks})`);
    if (!r.keepRight) fail("card stack: on an RTL page the KEEP stamp should sit at the right (start) edge");
    await p.close();
  });

  await block("kanban Home/End and live", async () => {
    const p = await open("kanban");
    const order = () =>
      p.evaluate(() =>
        [
          ...document.querySelectorAll("#cat-kanban-client [data-kanban-column]")[0].querySelectorAll<HTMLElement>(
            "[data-kanban-card]",
          ),
        ].map((c) => c.id)
      );
    const before = await order();
    const first = before[0];
    await p.evaluate((id) => document.getElementById(id)!.focus(), first);
    await p.keyboard.press("Space");
    await p.keyboard.press("End");
    const atEnd = await order();
    await p.keyboard.press("Home");
    const atHome = await order();
    await p.keyboard.press("End");
    await p.keyboard.press("Escape");
    const back = await order();
    if (atEnd[atEnd.length - 1] !== first) {
      fail(`kanban: End should move the lifted card to the column's bottom (${atEnd})`);
    }
    if (atHome[0] !== first) fail(`kanban: Home should move the lifted card to the column's top (${atHome})`);
    if (back.join() !== before.join()) fail(`kanban: Escape after Home/End should put the card back (${back})`);

    const live = await p.evaluate(async (id) => {
      const board = document.getElementById("cat-kanban-client")!;
      board.setAttribute("data-live-channel", "cat-kanban-test");
      board.setAttribute("data-live-action", "/kanban/board");
      const calls: string[] = [];
      const w = window as unknown as { rapid?: Record<string, unknown> };
      w.rapid = {
        ...(w.rapid ?? {}),
        swap: (url: string, target: string, opts: { swap?: string }) => {
          calls.push(`${url} ${target} ${opts?.swap}`);
          return Promise.resolve(true);
        },
      };
      const push = (channel: string) =>
        document.dispatchEvent(new CustomEvent("rapid:push", { detail: { channel, data: {} } }));
      push("other");
      push("cat-kanban-test");
      const free = calls.length;
      // Lifted: the refresh waits.
      const card = document.getElementById(id)!;
      card.focus();
      card.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
      push("cat-kanban-test");
      const held = calls.length;
      card.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      document.dispatchEvent(new KeyboardEvent("keyup", { key: "Escape", bubbles: true }));
      await new Promise((r) => setTimeout(r, 20));
      return { free, held, after: calls.length, call: calls[0] };
    }, first);
    if (live.free !== 1 || live.call !== "/kanban/board #cat-kanban-client outer") {
      fail(
        `kanban: a push on the board's channel should swap the board outer from its live action (${
          JSON.stringify(live)
        })`,
      );
    }
    if (live.held !== 1) fail("kanban: a push while a card is lifted should wait");
    if (live.after !== 2) fail("kanban: the held refresh should go once the card is put down");
    await p.close();
  });

  await block("inbox count-only push", async () => {
    const p = await open("inbox");
    const r = await p.evaluate(async () => {
      const root = document.getElementById("cat-inbox-live")!;
      const rows = () => root.querySelectorAll("[data-inbox-item]").length;
      const before = rows();
      document.dispatchEvent(
        new CustomEvent("rapid:push", { detail: { channel: "cat-inbox-live", data: { unread: 7 } } }),
      );
      await new Promise((r) => setTimeout(r, 400));
      return { before, after: rows(), unread: root.dataset.unread };
    });
    if (r.unread !== "7") fail(`inbox: a push carrying unread: 7 should set the count (data-unread ${r.unread})`);
    if (r.after !== r.before) fail(`inbox: a count-only push should add no row (${r.before} → ${r.after})`);
    await p.close();
  });

  await block("folded strip edges", async () => {
    const p = await open("action-strip");
    const r = await p.evaluate(async () => {
      const strip = document.querySelector<HTMLElement>("#cat-as-fold")!;
      const host = document.createElement("div");
      host.setAttribute("data-dropdown-clip", "");
      host.style.cssText =
        "display:flex;justify-content:flex-start;padding-inline-start:120px;width:400px;margin:200px 0";
      strip.before(host);
      host.append(strip);
      strip.scrollIntoView({ block: "center", behavior: "instant" });
      strip.querySelector<HTMLElement>("[data-action-strip-more]")!.click();
      await new Promise((r) => setTimeout(r, 400));
      const panel = strip.querySelector<HTMLElement>(".action-strip__items")!;
      const first = {
        max: panel.style.getPropertyValue("--action-strip-max"),
        scrolls: panel.scrollWidth > panel.clientWidth + 1,
        start: panel.hasAttribute("data-more-start"),
        end: panel.hasAttribute("data-more-end"),
        inside: panel.getBoundingClientRect().left >= host.getBoundingClientRect().left - 1,
      };
      panel.scrollLeft = panel.scrollWidth;
      await new Promise((r) => setTimeout(r, 50));
      return { first, endStart: panel.hasAttribute("data-more-start"), endEnd: panel.hasAttribute("data-more-end") };
    });
    if (!r.first.max || !r.first.scrolls) {
      fail(`action strip: an overlay with too little room should be capped and scroll (${JSON.stringify(r.first)})`);
    }
    if (!r.first.inside) fail("action strip: the capped overlay should stay inside the clipping box");
    if (r.first.start || !r.first.end) {
      fail(`action strip: at the start only the end edge should fade (${JSON.stringify(r.first)})`);
    }
    if (!r.endStart || r.endEnd) fail("action strip: scrolled to the end only the start edge should fade");
    await p.close();
  });

  await block("confirm dialog fits", async () => {
    const p = await open("modal");
    const r = await p.evaluate(async () => {
      const out: Record<string, number[]> = {};
      for (const id of ["cat-confirm-plain", "cat-confirm-title"]) {
        document.getElementById(id)!.click();
        await new Promise((r) => setTimeout(r, 500));
        const d = [...document.querySelectorAll("dialog")].find((x) => x.open)!;
        out[id] = [d.scrollHeight - d.clientHeight, d.scrollWidth - d.clientWidth];
        d.close();
        await new Promise((r) => setTimeout(r, 300));
      }
      return out;
    });
    for (const [id, [h, w]] of Object.entries(r)) {
      if (h > 0 || w > 0) fail(`modal: the confirm dialog opened by #${id} overflows (${h}px down, ${w}px across)`);
    }
    await p.close();
  });

  // A real touch pan, as on a phone.
  // `min` is how far the page or a scroll box around the target must move: a
  // pull-to-refresh viewport keeps the swipe (overscroll contained on purpose,
  // the pull is its own), so there it only has to scroll its own content.
  const pans = async (name: string, selector: string, min = 50) => {
    const p = await open(name, 390, true);
    const at = await p.evaluate((s) => {
      const el = document.querySelector<HTMLElement>(s)!;
      el.scrollIntoView({ block: "center", behavior: "instant" });
      const b = el.getBoundingClientRect();
      return { x: Math.round(b.left + b.width / 2), y: Math.round(b.top + Math.min(b.height / 2, 120)) };
    }, selector);
    const where = () =>
      p.evaluate((s) => {
        let sum = globalThis.scrollY;
        for (let el: Element | null = document.querySelector(s); el; el = el.parentElement) sum += el.scrollTop;
        return sum;
      }, selector);
    const before = await where();
    // Touch points through CDP's input pipeline: touch-action, passive
    // listeners and pointercancel all play. (synthesizeScrollGesture would be
    // nicer, but it does nothing in Linux headless Chrome.)
    const cdp = await p.createCDPSession();
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: at.x, y: at.y }] });
    for (let i = 1; i <= 10; i++) {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: at.x, y: at.y - i * 20 }] });
      await new Promise((r) => setTimeout(r, 16));
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await new Promise((r) => setTimeout(r, 300));
    const after = await where();
    if (after - before < min) {
      fail(`${name}: a vertical touch pan over ${selector} should scroll (moved ${after - before}px)`);
    }
    await p.close();
  };
  await block("touch pan kanban", () => pans("kanban", "#cat-kanban-client [data-kanban-card]"));
  await block("touch pan card stack", () => pans("card-stack", "#cat-stack-review .card-stack__card"));
  await block("touch pan pull refresh", () => pans("pull-refresh", "#cat-pull-event .pull-refresh__viewport li", 20));
}

/**
 * Round 5, display rows (UI-11 … UI-41): entrances that can be
 * turned off, the DataTable fill column and frame shadow, status text on
 * an inverse ground, Empty headings, ListGroup rows with actions, the
 * alert edge knob, larger text classes, touch sizes, paragraph wrapping,
 * band backdrops and the quiet disc fills. Each check fails on 0.40.0.
 */
export async function round5Display(group: string): Promise<void> {
  const groupOf = (name: string) => entries.find((e) => e.name === name)?.group;
  type Open = { width?: number; height?: number; touch?: boolean; scheme?: "light" | "dark" };
  const at = async (name: string, opts: Open, measure: (p: Page) => Promise<void>) => {
    if (groupOf(name) !== group) return;
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: opts.scheme ?? "light" }]);
    await p.setViewport({ width: opts.width ?? 1280, height: opts.height ?? 900, hasTouch: !!opts.touch });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (round 5 display): pageerror: ${e}`));
    await p.evaluateOnNewDocument(() => {
      try {
        localStorage.clear();
      } catch { /* about:blank */ }
    });
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    await p.bringToFront();
    await measure(p).catch((e) => fail(`${group}: round 5 display, ${name} threw: ${e}`));
    await p.close();
  };
  /** WCAG contrast of two CSS colours (any syntax: a canvas turns them into sRGB). */
  const contrastIn = (p: Page, fg: string, bg: string) =>
    p.evaluate(
      (fg, bg) => {
        const ctx = document.createElement("canvas").getContext("2d")!;
        // The foreground is painted over the background, so a translucent
        // fill counts as what the eye sees.
        const rgb = (...layers: string[]) => {
          ctx.clearRect(0, 0, 1, 1);
          for (const c of layers) {
            ctx.fillStyle = c;
            ctx.fillRect(0, 0, 1, 1);
          }
          return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3);
        };
        const lum = (c: number[]) => {
          const [r, g, b] = c.map((v) => {
            const s = v / 255;
            return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
          });
          return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        const [a, b] = [lum(rgb(bg, fg)), lum(rgb(bg))];
        return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      },
      fg,
      bg,
    );

  // UI-11: entrance: false — a list below the fold never gets the rise
  // state (its bars would be invisible until scrolled to, and on paper).
  for (
    const [name, id, cls] of [
      ["uptime-bar", "cat-uptime-still", "uptime--rise"],
      ["activity-heatmap", "cat-heatmap-still", "heatmap--rise"],
    ] as const
  ) {
    await at(name, { height: 320 }, async (p) => {
      const s = await p.$eval(`#${id}`, (el, cls) => ({
        below: el.getBoundingClientRect().top > innerHeight,
        rise: el.classList.contains(cls),
        still: el.hasAttribute("data-uptime-still") || el.hasAttribute("data-heatmap-still"),
      }), cls);
      check(
        s.below && s.still && !s.rise,
        `${group}: UI-11 ${name} with entrance: false below the fold has no ${cls} (${JSON.stringify(s)})`,
      );
    });
  }

  // UI-14 / UI-15: the fill column takes the spare width and ellipsizes
  // from 768px, its title holds the whole text; the frame reads
  // --data-table-shadow (none by default).
  await at("data-table", {}, async (p) => {
    const s = await p.$eval("#cat-dt-fill", (t) => {
      const box = t.querySelector(".data-table__scroll")!;
      const cell = t.querySelector("td.data-table__cell--fill") as HTMLElement;
      const cs = getComputedStyle(cell);
      return {
        overflow: box.scrollWidth - box.clientWidth,
        cut: cell.scrollWidth > cell.clientWidth,
        ellipsis: cs.textOverflow,
        title: (cell.getAttribute("title") ?? "").length,
        text: (cell.textContent ?? "").trim().length,
        shadow: getComputedStyle(t).boxShadow,
        plain: getComputedStyle(document.getElementById("cat-dt-empty")!).boxShadow,
      };
    });
    check(
      s.overflow <= 0 && s.cut && s.ellipsis === "ellipsis" && s.title > 0 && s.title === s.text,
      `${group}: UI-14 a fill column cuts its text short inside the box, its title the whole text (${
        JSON.stringify(s)
      })`,
    );
    check(
      s.shadow !== "none" && s.plain === "none",
      `${group}: UI-15 --data-table-shadow draws the frame shadow, none by default (${s.shadow} / ${s.plain})`,
    );
  });
  await at("data-table", { width: 375, height: 800 }, async (p) => {
    const w = await p.$eval("#cat-dt-fill td.data-table__cell--fill", (c) => getComputedStyle(c).textOverflow);
    check(w !== "ellipsis", `${group}: UI-14 below 768px the fill column is a plain column (${w})`);
  });

  // UI-19: status text, a success note and a danger button on an inverse
  // band clear 4.5:1 in every sample theme, light and dark.
  await at("section", {}, async (p) => {
    for (const theme of ["base", "console", "ledger", "portal", "sunset"]) {
      await p.select("#site-theme-native", theme);
      await pause(400);
      // "unset": no choice made, on a light system (Console is dark-first there).
      for (const mode of ["light", "dark", "unset"]) {
        await p.evaluate((mode) => {
          if (mode === "unset") delete document.documentElement.dataset.theme;
          else document.documentElement.dataset.theme = mode;
        }, mode);
        await pause(250);
        const c = await p.$eval("#cat-section-status", (band) => {
          const cs = (sel: string) => getComputedStyle(band.querySelector(sel)!);
          const btn = cs(".btn--danger");
          return {
            ground: getComputedStyle(band).backgroundColor,
            error: cs(".form-field__error").color,
            ok: cs("#cat-section-status-ok").color,
            btnText: btn.color,
            btnFill: btn.backgroundColor,
          };
        });
        const ratios = {
          error: await contrastIn(p, c.error, c.ground),
          ok: await contrastIn(p, c.ok, c.ground),
          button: await contrastIn(p, c.btnText, c.btnFill),
        };
        check(
          Object.values(ratios).every((r) => r >= 4.5),
          `${group}: UI-19 ${theme} ${mode}: status text on the inverse band is 4.5:1 or better (${
            Object.entries(ratios).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(", ")
          })`,
        );
      }
    }
    await p.evaluate(() => delete document.documentElement.dataset.theme);
    await p.select("#site-theme-native", "base");
    await p.evaluate(() => localStorage.clear());
  });

  // UI-40: a band's backdrop is an image layer over its ground colour.
  await at("section", {}, async (p) => {
    const s = await p.evaluate(() => {
      const band = getComputedStyle(document.getElementById("cat-section-status")!);
      const plain = getComputedStyle(document.getElementById("cat-section-inverse")!);
      return { image: band.backgroundImage, ground: band.backgroundColor, plain: plain.backgroundImage };
    });
    check(
      s.image.includes("gradient") && s.ground !== "rgba(0, 0, 0, 0)" && s.plain === "none",
      `${group}: UI-40 --section-backdrop paints over the ground, none by default (${JSON.stringify(s)})`,
    );
  });

  // UI-41: the quiet discs show when the theme's sunken surface is the
  // canvas itself (a sunken that steps down at night lands there).
  for (
    const [name, sel] of [["compare-table", ".compare-table__mark--no"], [
      "timeline",
      ".timeline__item--neutral .timeline__marker",
    ]]
  ) {
    await at(name, { scheme: "dark" }, async (p) => {
      const s = await p.evaluate((sel) => {
        const root = document.documentElement;
        root.dataset.theme = "dark";
        root.style.setProperty("--color-surface-sunken", getComputedStyle(root).getPropertyValue("--color-canvas"));
        root.style.setProperty("--color-surface", getComputedStyle(root).getPropertyValue("--color-canvas"));
        const el = document.querySelector(sel)!;
        const under = getComputedStyle(document.body).backgroundColor;
        return { disc: getComputedStyle(el).backgroundColor, under };
      }, sel);
      const ratio = await contrastIn(p, s.disc, s.under);
      check(
        ratio > 1.1,
        `${group}: UI-41 the ${name} disc shows on a sunken that equals the canvas (${s.disc} on ${s.under}, ${
          ratio.toFixed(2)
        }:1)`,
      );
    });
  }

  // UI-23: a heading title keeps the span's look.
  await at("empty", {}, async (p) => {
    const s = await p.evaluate(() => {
      const h = document.querySelector("#cat-empty-heading h3.empty__title")!;
      const span = document.querySelector(".empty:not(.empty--inline):not(.empty--page) span.empty__title")!;
      const k = (el: Element) => {
        const cs = getComputedStyle(el);
        return [cs.fontFamily, cs.fontSize, cs.fontWeight, cs.lineHeight, cs.color].join(" | ");
      };
      return { h: k(h), span: k(span), inline: !!document.querySelector("#cat-empty-heading div.empty__body > h4") };
    });
    check(
      s.h === s.span && s.inline,
      `${group}: UI-23 headingLevel renders a heading with the span's look (${s.h} vs ${s.span}; inline ${s.inline})`,
    );
  });

  // UI-25: a link row with actions: the whole row is the link's target,
  // the actions take their own clicks, nothing interactive inside the link.
  await at("list-group", {}, async (p) => {
    const s = await p.$eval("#cat-lg-actions", (list) => {
      list.scrollIntoView({ block: "center", behavior: "instant" });
      const row = list.querySelector(".list-group__item--stretched")!;
      const meta = row.querySelector(".list-group__meta")!.getBoundingClientRect();
      const btn = row.querySelector(".list-group__actions .btn")!;
      const b = btn.getBoundingClientRect();
      const link = row.querySelector("a.list-group__link")!;
      return {
        metaHit: document.elementFromPoint(meta.left + 2, meta.top + meta.height / 2) === link,
        btnHit: document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)?.closest(".btn") === btn,
        nested: link.querySelector("a, button, input") !== null,
      };
    });
    check(
      s.metaHit && s.btnHit && !s.nested,
      `${group}: UI-25 the row's link covers the row, its actions sit above it (${JSON.stringify(s)})`,
    );
    const row = "#cat-lg-actions .list-group__item--stretched";
    const before = await p.$eval(row, (el) => getComputedStyle(el).backgroundColor);
    const b = (await (await p.$(`${row} .list-group__meta`))!.boundingBox())!;
    await p.mouse.move(b.x + 2, b.y + b.height / 2);
    await pause(250);
    const after = await p.$eval(row, (el) => getComputedStyle(el).backgroundColor);
    check(before !== after, `${group}: UI-25 the row takes the hover tint (${before} → ${after})`);
    await p.mouse.click(b.x + 2, b.y + b.height / 2);
    await pause(100);
    check(p.url().endsWith("#link-spring"), `${group}: UI-25 a click on the row follows its link (${p.url()})`);
  });

  // UI-29: the alert's side edge is its own knob.
  await at("alert", {}, async (p) => {
    const s = await p.evaluate(() => ({
      off: getComputedStyle(document.getElementById("cat-alert-edgeless")!).borderInlineStartWidth,
      on: getComputedStyle(document.querySelector(".alert:not(#cat-alert-edgeless)")!).borderInlineStartWidth,
    }));
    check(
      s.off === "0px" && s.on !== "0px",
      `${group}: UI-29 --alert-edge-width drops the edge (${JSON.stringify(s)})`,
    );
  });

  // UI-30 / UI-39: larger text classes; paragraphs wrap pretty.
  await at("timeline", {}, async (p) => {
    const s = await p.evaluate(() => {
      const probe = (cls: string, token: string) => {
        const el = document.createElement("span");
        el.className = cls;
        const ref = document.createElement("span");
        ref.style.setProperty("font-size", `var(${token})`);
        document.body.append(el, ref);
        const out = getComputedStyle(el).fontSize === getComputedStyle(ref).fontSize;
        el.remove();
        ref.remove();
        return out;
      };
      const para = document.createElement("p");
      document.body.append(para);
      // deno-lint-ignore no-explicit-any
      const wrap = (getComputedStyle(para) as any).textWrapStyle ??
        getComputedStyle(para).getPropertyValue("text-wrap-style");
      para.remove();
      return { lg: probe("text-lg", "--font-size-lg"), xl: probe("text-xl", "--font-size-xl"), wrap };
    });
    check(s.lg && s.xl, `${group}: UI-30 .text-lg / .text-xl use the large type tokens (${JSON.stringify(s)})`);
    check(s.wrap === "pretty", `${group}: UI-39 a paragraph wraps pretty (${s.wrap})`);
  });

  // UI-38: on a touch screen the default control is 44px tall and the
  // small close buttons take taps 18px from their centre; a mouse keeps 36.
  for (const touch of [false, true]) {
    await at("alert", { touch, width: touch ? 390 : 1280, height: 800 }, async (p) => {
      const s = await p.evaluate(() => {
        const btn = document.createElement("button");
        btn.className = "btn";
        btn.textContent = "Go";
        document.getElementById("main-content")!.prepend(btn);
        const close = document.querySelector(".alert__close") as HTMLElement;
        close.scrollIntoView({ block: "center", behavior: "instant" });
        const r = close.getBoundingClientRect();
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2 + 18);
        const out = {
          coarse: matchMedia("(pointer: coarse)").matches,
          height: btn.getBoundingClientRect().height,
          closeBox: Math.round(r.height),
          hit: hit?.closest(".alert__close") === close,
        };
        btn.remove();
        return out;
      });
      check(
        touch ? s.coarse && s.height === 44 && s.closeBox < 44 && s.hit : !s.coarse && s.height === 36 && !s.hit,
        `${group}: UI-38 ${touch ? "touch" : "mouse"}: control height and close-button target (${JSON.stringify(s)})`,
      );
    });
  }
}

/* ---------------------------------------------------------------------------
 * review3D: slice D: display, content, realtime.
 * Owned by one builder. Nothing outside this function changes with it.
 * ------------------------------------------------------------------------- */
export async function review3D(group: string): Promise<void> {
  type Win = {
    uiLiquidGauge: { set(el: Element, v: number, text?: string): void };
    uiRollingNumber: { set(el: Element, v: number): void };
    uiFormat: { number(spec: unknown, o: { locale: string }): (v: number) => string };
    rapid?: unknown;
    r3?: unknown;
  };
  const push = (p: Page, channel: string, data: unknown) =>
    p.evaluate(
      (c, d) => document.dispatchEvent(new CustomEvent("rapid:push", { detail: { channel: c, data: d } })),
      channel,
      data,
    );
  /** What the accessibility tree calls an element. */
  const nameOf = async (p: Page, selector: string) => {
    const root = (await p.$(selector))!;
    return ((await p.accessibility.snapshot({ root, interestingOnly: false }))?.name ?? "").replace(/\s+/g, " ").trim();
  };

  // D-03: the spoken value follows the drawn one.
  await r3At(group, "liquid-gauge", {}, async (p) => {
    const read = (sel: string) =>
      p.$eval(sel, (el) => [el.getAttribute("aria-valuenow"), el.getAttribute("aria-valuetext")].join("|"));
    const before = await read("#cat-gauge-md");
    await p.evaluate(() => {
      const w = window as unknown as Win;
      w.uiLiquidGauge.set(document.querySelector("#cat-gauge-md")!, 9);
      w.uiLiquidGauge.set(document.querySelector("#cat-gauge-sm")!, 9, "9 of 10 GB");
    });
    await push(p, "cat-gauge", { value: 25, valueText: "2.5 of 10 GB" });
    const after = [await read("#cat-gauge-md"), await read("#cat-gauge-sm"), await read("#cat-gauge")];
    check(
      before === "7|7 of 10 GB" && after.join(" ") === "9|90% 9|9 of 10 GB 25|2.5 of 10 GB",
      `review3D: a gauge's spoken value goes stale (${before} → ${after.join(" ")})`,
    );
  });

  // D-04, D-24, D-25: the calendar's toggle, its empty month, its roles.
  await r3At(group, "calendar", {}, async (p) => {
    const more = "#cat-cal-month [data-calendar-more]";
    const read = () =>
      p.$eval(more, (b) => ({
        open: b.getAttribute("aria-expanded"),
        text: b.textContent!.trim(),
        shown: [...b.parentElement!.querySelectorAll(".calendar__event")].filter((e) => e.getClientRects().length)
          .length,
        focus: document.activeElement === b,
      }));
    await p.focus(more);
    const shut = await read();
    await p.keyboard.press("Enter");
    const open = await read();
    await p.keyboard.press("Enter");
    const again = await read();
    check(
      shut.shown === 3 && open.open === "true" && open.text === "Show less" && open.shown === 5 && open.focus &&
        JSON.stringify(again) === JSON.stringify(shut),
      `review3D: "+N more" is not a toggle that keeps focus (${JSON.stringify({ shut, open, again })})`,
    );
    const none = await p.$eval("#cat-cal-none .calendar__none", (e) => e.getClientRects().length);
    check(none === 0, "review3D: the empty month's note shows beside the full grid on a wide page");
    await axePass(p, `${fileOf("calendar")} (review3D)`);
  });
  await r3At(group, "calendar", { width: 390 }, async (p) => {
    const none = await p.$eval("#cat-cal-none .calendar__none", (e) => [e.getClientRects().length, e.textContent]);
    check(none[0] === 1 && none[1] === "No events this month.", `review3D: an empty month on a phone (${none})`);
  });

  await r3At(group, "chart", {}, async (p) => {
    // D-05: the table's formatter is a second copy of uiFormat.number's rules.
    const { Chart } = await import("../../../components/chart/chart.ts");
    const { render } = await import("@tundralibs/rapid/ui");
    const formats = [
      "number",
      "integer",
      "compact",
      "percent",
      "currency:EUR",
      "currency:JPY",
      "unit:kilobyte",
      { intl: { maximumFractionDigits: 1 }, prefix: "~", suffix: " sh" },
      { suffix: "%" },
    ] as const;
    const values = [0.256, 1234.5678, 15250, -3];
    for (const format of formats) {
      const markup = String(render(Chart({ type: "bar", format, series: [{ name: "A", data: values }] })));
      const table = [...markup.matchAll(/<td>([^<]+)<\/td>/g)].map((m) => m[1]);
      const script = await p.evaluate(
        (f, vs) => vs.map((window as unknown as Win).uiFormat.number(f, { locale: "en-US" })),
        format as unknown,
        values,
      );
      check(
        table.join("|") === script.join("|"),
        `review3D: format ${JSON.stringify(format)}: the data table says ${table.join("|")}, the axis ${
          script.join("|")
        }`,
      );
    }
    // D-06
    check(
      await p.$eval(
        "#cat-chart-attrs",
        (e) => e.matches(".chart.cat-chart-own") && !!e.querySelector("svg.apexcharts-svg"),
      ),
      "review3D: a chart with a class of its own is not drawn",
    );
  });

  // G-02, X2-01, X2-02: gridlines, tooltip and menu wear the theme, and follow it both ways.
  for (const scheme of ["light", "dark"] as const) {
    await r3At(group, "chart", { scheme }, async (p) => {
      const read = async () => {
        const at = await p.$eval("#cat-chart-attrs", (el) => {
          el.scrollIntoView({ block: "center", behavior: "instant" });
          const b = el.querySelector(".apexcharts-inner")!.getBoundingClientRect();
          return { x: b.x + b.width / 2, y: b.y + b.height * 0.8 };
        });
        await p.mouse.move(at.x - 8, at.y);
        await p.mouse.move(at.x, at.y);
        await pause(400);
        return await p.$eval("#cat-chart-attrs", (el) => {
          const probe = document.createElement("i");
          el.append(probe);
          const token = (name: string) => {
            probe.style.color = `var(${name})`;
            return getComputedStyle(probe).color;
          };
          const tip = el.querySelector(".apexcharts-tooltip")!;
          const menu = getComputedStyle(el.querySelector(".apexcharts-menu")!);
          const t = getComputedStyle(tip);
          const title = getComputedStyle(tip.querySelector(".apexcharts-tooltip-title")!);
          const got = {
            grid: getComputedStyle(el.querySelector(".apexcharts-gridline")!).stroke,
            tip: [t.backgroundColor, t.color, t.borderTopColor].join(),
            title: title.backgroundColor,
            menu: [menu.backgroundColor, menu.color, menu.borderTopColor].join(),
          };
          const panel = [token("--color-surface"), token("--color-text"), token("--color-border")].join();
          const want = {
            grid: token("--color-border"),
            tip: panel,
            title: token("--color-surface-sunken"),
            menu: panel,
          };
          probe.remove();
          return { got, want, active: tip.classList.contains("apexcharts-active") };
        });
      };
      const other = scheme === "light" ? "dark" : "light";
      const first = await read();
      await p.evaluate((t) => (document.documentElement.dataset.theme = t), other);
      await pause(1500);
      const switched = await read();
      await p.evaluate((t) => (document.documentElement.dataset.theme = t), scheme);
      await pause(1500);
      const back = await read();
      for (const [when, r] of [[scheme, first], [`${scheme} → ${other}`, switched], ["and back", back]] as const) {
        check(
          r.active && JSON.stringify(r.got) === JSON.stringify(r.want),
          `review3D: a chart's gridlines, tooltip and menu in ${when} (${JSON.stringify(r)})`,
        );
      }
      check(first.want.grid !== switched.want.grid, "review3D: the theme did not change under the chart");
    });
  }

  // D-29: a chart that arrives after load, with no engine, shows its table.
  await r3At(group, "chart", {}, async (p) => {
    const shown = await p.evaluate(async () => {
      delete (window as unknown as { ApexCharts?: unknown }).ApexCharts;
      const box = document.createElement("div");
      box.innerHTML =
        `<div class="chart" id="r3-late" data-chart='{"chart":{"type":"bar"},"series":[]}'><div class="chart__data"><table><tr><td>1</td></tr></table></div></div>`;
      document.querySelector("main")!.append(box);
      await new Promise((resolve) => setTimeout(resolve, 100));
      const el = document.querySelector("#r3-late")!;
      return [el.classList.contains("chart--fallback"), el.querySelector(".chart__data")!.clientWidth > 50].join();
    });
    check(shown === "true,true", `review3D: a late chart without its engine shows nothing (${shown})`);
  });

  // D-07, D-08: the failure can be read, the button is busy meanwhile, focus stays.
  await r3At(group, "pull-refresh", {}, async (p) => {
    await p.evaluate(() => {
      const root = document.querySelector("#cat-pull-event")!;
      root.addEventListener("pull-refresh:refresh", (e) => {
        e.preventDefault();
        const { detail } = e as CustomEvent;
        setTimeout(() => detail.done(false), 400);
      });
    });
    const states = await record(p, () => {
      const el = document.querySelector("#cat-pull-event")!;
      const button = el.querySelector("[data-pull-refresh-button]")!;
      const text = el.querySelector("[data-pull-refresh-text]")!;
      return {
        state: el.getAttribute("data-pull-refresh-state"),
        words: text.textContent!.trim(),
        seen: Number(getComputedStyle(el.querySelector(".pull-refresh__cue")!).opacity) > 0.9,
        busy: button.classList.contains("btn--loading") && button.getAttribute("aria-busy") === "true",
        focus: document.activeElement === button,
      };
    });
    await p.focus("#cat-pull-event [data-pull-refresh-button]");
    await p.keyboard.press("Enter");
    const during = await states.until((s) => s.busy);
    const failed = await states.until((s) => s.state === "failed" && s.seen && !s.busy);
    await p.waitForFunction(
      () => document.querySelector("#cat-pull-event")!.getAttribute("data-pull-refresh-state") === "idle",
      { timeout: 6000, polling: 50 },
    ).catch(() => {});
    await pause(400);
    const rest = await p.$eval("#cat-pull-event", (el) => ({
      state: el.getAttribute("data-pull-refresh-state"),
      seen: Number(getComputedStyle(el.querySelector(".pull-refresh__cue")!).opacity) > 0.9,
    }));
    check(during.busy && during.focus, `review3D: the Refresh button is not busy (${JSON.stringify(during)})`);
    check(
      failed.words === "Could not refresh. Try again." && failed.seen && !failed.busy && failed.focus,
      `review3D: the failure cannot be read (${JSON.stringify(failed)})`,
    );
    check(rest.state === "idle" && !rest.seen, `review3D: the cue never settled (${JSON.stringify(rest)})`);
  });

  // D-09, D-10: one bubble per point, and the points in words.
  await r3At(group, "stat", {}, async (p) => {
    const spark = "#cat-stat-spark";
    const at = await p.$eval(`${spark} .stat__spark-hit`, (el) => {
      el.scrollIntoView({ block: "center", behavior: "instant" });
      const b = el.getBoundingClientRect();
      return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    });
    await p.mouse.move(at.x, at.y);
    await pause(700);
    const tips = await p.$eval(spark, (el) => ({
      own: el.querySelectorAll(".stat__spark-tip, title").length,
      bubble: document.querySelector("#ui-tip")?.textContent ?? "",
      points: el.querySelectorAll("ul.sr-only > li").length,
    }));
    check(
      tips.own === 0 && tips.bubble.includes("Jan") && tips.points === 12,
      `review3D: a sparkline point's tip or its list (${JSON.stringify(tips)})`,
    );
  });

  // D-15: the name says what is measured and how many days are there to walk.
  for (const [width, days] of [[1280, 90], [390, 45]] as const) {
    await r3At(group, "uptime-bar", { width }, async (p) => {
      const name = await nameOf(p, "#cat-uptime .uptime__bars");
      check(
        name === `Redirects Uptime over the last ${days} days`,
        `review3D: UptimeBar's name at ${width} is "${name}"`,
      );
    });
  }
  // D-16, D-17: arrows as the page reads, Alt+arrow left to the browser, the line follows focus.
  for (const rtl of [false, true]) {
    await r3At(group, "uptime-bar", { rtl }, async (p) => {
      const out = await p.evaluate(() => {
        const days = [...document.querySelectorAll<HTMLElement>("#cat-uptime .uptime__day")];
        const line = document.querySelector("#cat-uptime [data-uptime-detail]")!;
        const list = document.querySelector("#cat-uptime .uptime__bars")!;
        const key = (k: string, altKey = false) => {
          const e = new KeyboardEvent("keydown", { key: k, altKey, bubbles: true, cancelable: true });
          document.activeElement!.dispatchEvent(e);
          return e.defaultPrevented;
        };
        days.at(-1)!.focus();
        const alt = key("ArrowLeft", true);
        key(getComputedStyle(list).direction === "rtl" ? "ArrowRight" : "ArrowLeft");
        const at = days.indexOf(document.activeElement as HTMLElement);
        days[3].dispatchEvent(new PointerEvent("pointerover", { bubbles: true }));
        const hovered = line.textContent;
        list.dispatchEvent(new PointerEvent("pointerleave"));
        return { alt, back: days.length - 1 - at, moved: hovered !== line.textContent, line: line.textContent };
      });
      check(
        !out.alt && out.back === 1 && out.moved && out.line!.startsWith("Yesterday"),
        `review3D: UptimeBar keys or detail line${rtl ? ", right to left" : ""} (${JSON.stringify(out)})`,
      );
    });
    await r3At(group, "activity-heatmap", { rtl }, async (p) => {
      const out = await p.evaluate(() => {
        const grid = document.querySelector<HTMLElement>(".heatmap__grid")!;
        const days = [...grid.querySelectorAll<HTMLElement>(".heatmap__day")];
        const key = (k: string, altKey = false) => {
          const e = new KeyboardEvent("keydown", { key: k, altKey, bubbles: true, cancelable: true });
          document.activeElement!.dispatchEvent(e);
          return e.defaultPrevented;
        };
        days.at(-1)!.focus();
        const alt = key("ArrowLeft", true);
        key(getComputedStyle(grid).direction === "rtl" ? "ArrowRight" : "ArrowLeft");
        const captions = [...document.querySelectorAll(".heatmap:not(.heatmap--sunday) .heatmap__weekdays > span")]
          .slice(0, 7).filter((s) => getComputedStyle(s).visibility === "visible").map((s) => s.textContent!.trim());
        return { alt, week: days.length - 1 - days.indexOf(document.activeElement as HTMLElement), captions };
      });
      check(
        !out.alt && out.week === 7 && out.captions.join() === "Mon,Wed,Fri",
        `review3D: ActivityHeatmap keys or captions${rtl ? ", right to left" : ""} (${JSON.stringify(out)})`,
      );
    });
  }

  // D-19, D-22: the composer's own words for an empty send, tied to the field.
  await r3At(group, "chat", {}, async (p) => {
    const form = await p.$$eval("form[data-chat-composer]", (forms) => {
      const f = forms.find((x) => !x.querySelector<HTMLTextAreaElement>("[data-chat-input]")!.disabled)!;
      f.id ||= "r3-chat";
      return `#${f.id}`;
    });
    await p.$eval(`${form} [data-chat-send]`, (b) => b.scrollIntoView({ block: "center", behavior: "instant" }));
    const read = () =>
      p.$eval(form, (f) => {
        const input = f.querySelector<HTMLTextAreaElement>("[data-chat-input]")!;
        const line = document.getElementById(input.getAttribute("aria-describedby") ?? "");
        return {
          bubble: !(f as HTMLFormElement).noValidate,
          invalid: input.getAttribute("aria-invalid"),
          line: line && line.getClientRects().length ? line.textContent!.trim() : null,
          focus: document.activeElement === input,
        };
      });
    await p.click(`${form} [data-chat-send]`);
    const empty = await read();
    await p.keyboard.type("H");
    const typed = await read();
    check(
      !empty.bubble && empty.invalid === "true" && empty.line === "Write a message first." && empty.focus &&
        typed.invalid === null && typed.line === null,
      `review3D: an empty send (${JSON.stringify({ empty, typed })})`,
    );
  });

  // D-23, X3-06: the broken picture, the fan-out's Escape.
  await r3At(group, "avatar", { touch: true }, async (p) => {
    await pause(200);
    const face = await p.$eval("#cat-avatar-broken", (el) => ({
      img: el.querySelector("img")!.getClientRects().length,
      text: (el as HTMLElement).innerText.trim(),
    }));
    check(
      face.img === 0 && face.text.startsWith("AL"),
      `review3D: a picture that failed keeps its broken box (${JSON.stringify(face)})`,
    );
    const group = "[data-avatar-fanout]";
    await p.$eval(group, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await p.tap(group);
    const open = await p.$eval(group, (el) => el.classList.contains("is-open"));
    await p.keyboard.press("Escape");
    const shut = await p.$eval(group, (el) => !el.classList.contains("is-open"));
    check(open && shut, `review3D: the fan-out opens on a tap and Escape closes it (${open}, ${shut})`);
  });

  // D-26: punctuation on a highlighted line, in both themes.
  for (const scheme of ["light", "dark"] as const) {
    await r3At(group, "code", { scheme }, async (p) => {
      const ratio = await p.evaluate(() => {
        const el = document.querySelector(".code__line--hl .tok-punct");
        if (!el) return 0;
        const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
        const lum = (colours: string[]) => {
          for (const c of colours) {
            ctx.fillStyle = c;
            ctx.fillRect(0, 0, 1, 1);
          }
          const [r, g, b] = [...ctx.getImageData(0, 0, 1, 1).data].map((v) => {
            const s = v / 255;
            return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
          });
          return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        const ground = lum([getComputedStyle(el.closest(".code__line--hl")!).backgroundColor]);
        const ink = lum([getComputedStyle(el).color]);
        return (Math.max(ground, ink) + 0.05) / (Math.min(ground, ink) + 0.05);
      });
      check(ratio >= 4.5, `review3D: punctuation on a highlighted line, ${scheme}: ${ratio.toFixed(2)}:1`);
    });
  }

  // D-27, D-28 and the odd format.
  await r3At(group, "rolling-number", {}, async (p) => {
    const out = await p.evaluate(async () => {
      const { uiRollingNumber } = window as unknown as Win;
      const el = document.querySelector("#cat-rolling-badge")!; // 12
      el.scrollIntoView({ block: "center", behavior: "instant" });
      uiRollingNumber.set(el, 123);
      const cols = [...el.querySelectorAll(".rolling-number__column")];
      const strips = () =>
        cols.map((c) =>
          getComputedStyle(c.firstElementChild!).translate + getComputedStyle(c.firstElementChild!).transform
        );
      const start = strips();
      await new Promise((resolve) => setTimeout(resolve, 1500));
      const end = strips();
      const text = el.querySelector(".rolling-number__text")!.textContent;
      const odd = el.cloneNode(true) as HTMLElement;
      odd.id = "r3-odd";
      odd.dataset.format = '{"style":"currency"}';
      el.after(odd);
      let threw = "";
      try {
        uiRollingNumber.set(odd, 7);
      } catch (error) {
        threw = String(error);
      }
      return {
        n: cols.length,
        rolled: start[0] !== end[0],
        text,
        threw,
        odd: odd.querySelector(".rolling-number__text")!.textContent,
      };
    });
    check(
      out.n === 3 && out.rolled && out.text === "123" && !out.threw && out.odd === "7",
      `review3D: a new digit does not roll in, or an odd format throws (${JSON.stringify(out)})`,
    );
  });
  // A page in another language: the number keeps the locale it was rendered in.
  await r3At(group, "rolling-number", {}, async (p) => {
    const text = await p.evaluate(async () => {
      document.documentElement.lang = "de";
      (window as unknown as Win).uiRollingNumber.set(document.querySelector("#cat-odometer")!, 2500);
      await new Promise((resolve) => setTimeout(resolve, 100));
      return document.querySelector("#cat-odometer .rolling-number__text")!.textContent;
    });
    check(text === "2,500", `review3D: server and script format a number differently ("${text}")`);
  });
}
/**
 * Round 4 display components (2026-12-18): BeforeAfter (marketing),
 * ActivityHeatmap (data) and the keyboard-shortcut dialog (navigation),
 * each driven for real: keys, a pointer drag, the words a screen reader
 * hears, the no-script layout, forced colours, a phone width.
 */
export async function displayRound4(group: string): Promise<void> {
  const open = async (name: string, width = 1280, js = true) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width, height: 900 });
    await p.setJavaScriptEnabled(js);
    p.on("pageerror", (e) => fail(`${fileOf(name)} (round 4): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };
  const toView = (p: Page, sel: string) =>
    p.evaluate((sel) => document.querySelector(sel)!.scrollIntoView({ block: "center", behavior: "instant" }), sel);

  if (group === "marketing") {
    const p = await open("before-after");
    const read = (id: string) =>
      p.evaluate((id) => {
        const root = document.getElementById(id)!;
        const range = root.querySelector<HTMLInputElement>(".before-after__range")!;
        const box = root.getBoundingClientRect();
        const handle = root.querySelector(".before-after__handle")!.getBoundingClientRect();
        return {
          value: Number(range.value),
          text: range.getAttribute("aria-valuetext"),
          name: range.getAttribute("aria-label"),
          clip: getComputedStyle(root.querySelector(".before-after__layer--after")!).clipPath,
          handleAt: Math.round(((handle.left + handle.width / 2 - box.left) / box.width) * 100),
          handleTop: Math.round(((handle.top + handle.height / 2 - box.top) / box.height) * 100),
          pressed: root.classList.contains("is-pressed"),
          grip: getComputedStyle(root.querySelector(".before-after__grip")!).scale,
          touch: getComputedStyle(root).touchAction,
        };
      }, id);
    await toView(p, "#cat-ba-scene");
    const first = await read("cat-ba-scene");
    await p.focus("#cat-ba-scene-range");
    for (let i = 0; i < 5; i++) await p.keyboard.press("ArrowRight");
    const keyed = await read("cat-ba-scene");
    await p.keyboard.press("End");
    const end = await read("cat-ba-scene");
    await p.keyboard.press("Home");
    const home = await read("cat-ba-scene");
    if (first.value !== 50 || first.text !== "50% after" || first.name !== "Comparison" || first.handleAt !== 50) {
      fail(`before-after: the first paint is not at 50% with "50% after" (${JSON.stringify(first)})`);
    }
    if (
      keyed.value !== 55 || keyed.text !== "45% after" || keyed.clip !== "inset(0px 0px 0px 55%)" ||
      keyed.handleAt !== 55 || end.value !== 100 || end.text !== "0% after" || home.value !== 0 ||
      home.text !== "100% after"
    ) {
      fail(`before-after: the keys did not move the divider, clip and words (${JSON.stringify({ keyed, end, home })})`);
    }
    // A drag from a quarter of the way across to three quarters.
    const box = (await (await p.$("#cat-ba-scene"))!.boundingBox())!;
    const y = box.y + box.height / 2;
    await p.mouse.move(box.x + box.width * 0.25, y);
    await p.mouse.down();
    await p.mouse.move(box.x + box.width * 0.5, y, { steps: 4 });
    await pause(180);
    const mid = await read("cat-ba-scene");
    await p.mouse.move(box.x + box.width * 0.75, y, { steps: 4 });
    await p.mouse.up();
    const dropped = await read("cat-ba-scene");
    if (!mid.pressed || mid.grip !== "0.92" || Math.abs(mid.value - 50) > 1 || Math.abs(dropped.value - 75) > 1) {
      fail(
        `before-after: a pointer drag did not follow, or the grip did not press (${JSON.stringify({ mid, dropped })})`,
      );
    }
    if (dropped.pressed || dropped.text !== `${100 - dropped.value}% after` || first.touch !== "pan-y pinch-zoom") {
      fail(`before-after: after the drag (${JSON.stringify({ dropped, touch: first.touch })})`);
    }
    // Vertical: ↓ moves the divider down.
    await toView(p, "#cat-ba-vertical");
    await p.focus("#cat-ba-vertical-range");
    await p.keyboard.press("ArrowDown");
    await p.keyboard.press("PageDown");
    const vertical = await read("cat-ba-vertical");
    if (vertical.value !== 76 || vertical.clip !== "inset(76% 0px 0px)" || vertical.handleTop !== 76) {
      fail(`before-after: vertical ↓ / Page Down did not move the divider down (${JSON.stringify(vertical)})`);
    }
    // Right to left: the before picture is at the right, the clip from the right.
    await p.evaluate(() => document.documentElement.setAttribute("dir", "rtl"));
    await toView(p, "#cat-ba-photo");
    const rtl = await read("cat-ba-photo");
    if (rtl.clip !== "inset(0px 30% 0px 0px)" || rtl.handleAt !== 70) {
      fail(`before-after: in RTL the divider does not start from the right (${JSON.stringify(rtl)})`);
    }
    await p.close();

    const plain = await open("before-after", 1280, false);
    const nojs = await plain.evaluate(() => {
      const root = document.getElementById("cat-ba-scene")!;
      const [before, after] = [...root.querySelectorAll(".before-after__layer")].map((l) => l.getBoundingClientRect());
      return {
        side: before.right <= after.left + 1 && Math.abs(before.top - after.top) < 1 && after.width > 100,
        range: getComputedStyle(root.querySelector(".before-after__range")!).display,
        tags: [...root.querySelectorAll(".before-after__tag")].map((t) => t.getBoundingClientRect().width > 0),
        clip: getComputedStyle(root.querySelector(".before-after__layer--after")!).clipPath,
      };
    });
    if (!nojs.side || nojs.range !== "none" || nojs.tags.includes(false) || nojs.clip !== "none") {
      fail(
        `before-after: without script the two pictures are not side by side, whole, tagged (${JSON.stringify(nojs)})`,
      );
    }
    await plain.close();
  }

  if (group === "data") {
    const p = await open("activity-heatmap");
    await toView(p, "#cat-heatmap-year");
    const shape = await p.evaluate(() => {
      const days = [...document.querySelectorAll<HTMLElement>("#cat-heatmap-year .heatmap__day")];
      return {
        count: days.length,
        stops: days.filter((d) => d.tabIndex === 0).map((d) => days.indexOf(d)),
        last: days.at(-1)!.textContent!.trim(),
        first: days[0].textContent!.trim(),
        levels: [0, 1, 2, 3, 4].map((k) => days.some((d) => d.classList.contains(`heatmap__day--l${k}`))),
        name: document.querySelector("#cat-heatmap-year .heatmap__grid")!.getAttribute("aria-labelledby"),
        rows: getComputedStyle(document.querySelector("#cat-heatmap-year .heatmap__grid")!).gridTemplateRows
          .split(" ").length,
      };
    });
    // Weeks start on Monday unless told otherwise: Monday 15 December 2025 to Friday 18 December 2026.
    if (
      shape.count !== 369 || shape.stops.join() !== "368" ||
      !/^\d+ contributions? on 18 December 2026$|^No contributions on 18 December 2026$/
        .test(shape.last) ||
      !shape.first.endsWith("on 15 December 2025") || shape.levels.includes(false) ||
      shape.name !== "cat-heatmap-year-title" || shape.rows !== 7
    ) {
      fail(`activity-heatmap: grid shape, names or levels (${JSON.stringify(shape)})`);
    }
    const state = () =>
      p.evaluate(() => {
        const days = [...document.querySelectorAll<HTMLElement>("#cat-heatmap-year .heatmap__day")];
        const at = days.indexOf(document.activeElement as HTMLElement);
        return {
          at,
          stops: days.filter((d) => d.tabIndex === 0).length,
          detail: document.getElementById("cat-heatmap-year-detail")!.textContent,
          text: days[at]?.textContent?.trim(),
        };
      });
    await p.focus("#cat-heatmap-year .heatmap__day[tabindex='0']");
    await p.keyboard.press("ArrowLeft");
    const week = await state();
    await p.keyboard.press("ArrowUp");
    const day = await state();
    await p.keyboard.press("Home");
    const home = await state();
    await p.keyboard.press("End");
    const end = await state();
    if (
      week.at !== 361 || day.at !== 360 || home.at !== 0 || end.at !== 368 ||
      [week, day, home, end].some((s) => s.stops !== 1 || s.detail !== s.text)
    ) {
      fail(`activity-heatmap: the roving keys or the detail line (${JSON.stringify({ week, day, home, end })})`);
    }
    const cell = (await p.$$("#cat-heatmap-year .heatmap__day"))[100];
    await cell.hover();
    const hovered = await p.evaluate((el) => [
      el.textContent!.trim(),
      document.getElementById("cat-heatmap-year-detail")!.textContent,
    ], cell);
    await p.mouse.move(5, 5);
    const back = await state();
    if (hovered[0] !== hovered[1] || back.detail !== back.text) {
      fail(
        `activity-heatmap: the detail line did not follow hover and return to focus (${
          JSON.stringify({ hovered, back })
        })`,
      );
    }
    // Levels follow the given thresholds [1, 3, 6, 10].
    const wrong = await p.evaluate(() =>
      [...document.querySelectorAll("#cat-heatmap-deploys .heatmap__day")].map((d) => {
        const n = Number(/^(\d+)/.exec(d.textContent!.trim())?.[1] ?? 0);
        const want = n >= 10 ? 4 : n >= 6 ? 3 : n >= 3 ? 2 : n >= 1 ? 1 : 0;
        return d.classList.contains(`heatmap__day--l${want}`) ? "" : `${n}:${d.className}`;
      }).filter(Boolean)
    );
    if (wrong.length) fail(`activity-heatmap: counts on the wrong level (${wrong.slice(0, 5).join(", ")})`);
    // Forced colours: the five levels must still look different.
    await p.emulateMediaFeatures([{ name: "forced-colors", value: "active" }]);
    const forced = await p.evaluate(() =>
      [0, 1, 2, 3, 4].map((k) => {
        const s = getComputedStyle(document.querySelector(`#cat-heatmap-year .heatmap__day--l${k}`)!);
        return `${s.backgroundColor}|${s.backgroundImage}|${s.backgroundSize}|${s.borderTopColor}`;
      })
    );
    if (new Set(forced).size !== 5) {
      fail(`activity-heatmap: levels look alike in forced colours (${JSON.stringify(forced)})`);
    }
    await p.close();

    const phone = await open("activity-heatmap", 375);
    await toView(phone, "#cat-heatmap-year");
    const narrow = await phone.evaluate(() => {
      const scroll = document.querySelector<HTMLElement>("#cat-heatmap-year .heatmap__scroll")!;
      const box = scroll.getBoundingClientRect();
      const newest = [...scroll.querySelectorAll(".heatmap__day")].at(-1)!.getBoundingClientRect();
      return {
        page: document.documentElement.scrollWidth - innerWidth,
        scrolls: scroll.scrollWidth > scroll.clientWidth,
        newestShown: newest.left >= box.left - 1 && newest.right <= box.right + 1,
      };
    });
    if (narrow.page > 0 || !narrow.scrolls || !narrow.newestShown) {
      fail(
        `activity-heatmap: at 375 the page overflows or the grid does not start at the newest week (${
          JSON.stringify(narrow)
        })`,
      );
    }
    await phone.close();
  }

  if (group === "navigation") {
    const p = await open("shortcuts");
    const dialog = () =>
      p.evaluate(() => {
        const d = document.querySelector<HTMLDialogElement>("#cat-shortcuts-dialog")!;
        return {
          open: d.open,
          focus: document.activeElement?.id || document.activeElement?.className,
          groups: [...d.querySelectorAll<HTMLElement>(".shortcuts__group:not([hidden]) .shortcuts__heading")]
            .map((h) => h.textContent),
          rows: [...d.querySelectorAll<HTMLElement>(".shortcuts__row:not([hidden])")].map((r) =>
            `${r.querySelector(".shortcuts__label")!.textContent}=${
              [...r.querySelectorAll(".shortcut-keys > *")].map((k) => k.textContent).join(" ")
            }`
          ),
          empty: !d.querySelector<HTMLElement>("[data-shortcuts-empty]")!.hidden,
        };
      });
    await toView(p, "#cat-shortcuts-demo");
    await p.focus("#cat-shortcuts-open");
    await p.keyboard.type("?");
    const listed = await dialog();
    const wantGroups = ["Navigation", "Actions", "Lists", "Other", "Help"];
    if (
      !listed.open || !String(listed.focus).includes("shortcuts__filter") ||
      listed.groups.join() !== wantGroups.join() || !listed.rows.includes("Go to the board=g then b") ||
      !listed.rows.some((r) => /^Open the palette=(⌘|Ctrl) K$/.test(r)) ||
      !listed.rows.includes("Next / previous card=j or k") ||
      listed.rows.filter((r) => r.startsWith("Show keyboard shortcuts")).length !== 1
    ) {
      fail(`shortcuts: ? did not open the grouped list with keys drawn (${JSON.stringify(listed)})`);
    }
    // "the board", not "go to": the toast region's hotkey ("Go to the newest
    // notification", Alt+T, group Other) is on every page now and matches "go to"
    // too, and a bare "board" matches "Show keyboard shortcuts".
    await p.keyboard.type("the board");
    const filtered = await dialog();
    await p.keyboard.type("zzz");
    const none = await dialog();
    for (let i = 0; i < 12; i++) await p.keyboard.press("Backspace");
    await p.keyboard.press("Escape");
    await pause();
    const closed = await dialog();
    if (filtered.rows.length !== 1 || filtered.groups.join() !== "Navigation" || !none.empty || none.rows.length) {
      fail(`shortcuts: the filter did not narrow the list (${JSON.stringify({ filtered, none })})`);
    }
    if (closed.open || closed.focus !== "cat-shortcuts-open") {
      fail(`shortcuts: Escape did not close the list and return focus (${JSON.stringify(closed)})`);
    }

    const toasts = () => p.evaluate(() => document.querySelector("#toast-region")!.textContent ?? "");
    const checked = () => p.$eval("#cat-shortcuts-done", (el) => (el as HTMLInputElement).checked);
    // Typing in a field: nothing fires.
    await p.click("#cat-shortcuts-field");
    await p.keyboard.type("xc?gb");
    const typed = {
      value: await p.$eval("#cat-shortcuts-field", (el) => (el as HTMLInputElement).value),
      checked: await checked(),
      open: (await dialog()).open,
      toasts: await toasts(),
      hash: await p.evaluate(() => location.hash),
    };
    if (typed.value !== "xc?gb" || typed.checked || typed.open || typed.toasts.includes("New card") || typed.hash) {
      fail(`shortcuts: keys fired while typing in a field (${JSON.stringify(typed)})`);
    }
    await p.evaluate(() => (document.activeElement as HTMLElement).blur());
    await p.keyboard.down("Control");
    await p.keyboard.press("c");
    await p.keyboard.up("Control");
    const withCtrl = await toasts();
    await p.keyboard.press("c");
    await pause(400);
    const pressed = await toasts();
    await p.keyboard.press("x");
    const ticked = await checked();
    await p.keyboard.press("g");
    await pause(1200);
    await p.keyboard.press("b");
    const late = await p.evaluate(() => location.hash);
    await p.keyboard.press("g");
    await p.keyboard.press("b");
    await pause(100);
    const went = await p.evaluate(() => location.hash);
    const aria = await p.$eval("#cat-shortcuts-new", (el) => el.getAttribute("aria-keyshortcuts"));
    if (withCtrl.includes("New card")) fail("shortcuts: Ctrl+C pressed the c shortcut");
    if (!pressed.includes("New card") || !ticked) {
      fail(`shortcuts: c / x did not press their elements (${JSON.stringify({ pressed, ticked })})`);
    }
    if (late || went !== "#cat-shortcuts-board") {
      fail(`shortcuts: g then b (late: "${late}", in time: "${went}") — a late b must not count`);
    }
    if (aria !== "c") fail(`shortcuts: no aria-keyshortcuts on an activating shortcut (${aria})`);

    await p.click('[data-shortcuts-open="#cat-shortcuts-plain"]');
    const plain = await p.evaluate(() => {
      const d = document.querySelector<HTMLDialogElement>("#cat-shortcuts-plain")!;
      return {
        open: d.open,
        filter: !!d.querySelector("[data-shortcuts-filter]"),
        help: [...d.querySelectorAll(".shortcuts__label")].filter((l) => l.textContent === "Show keyboard shortcuts")
          .length,
      };
    });
    await p.keyboard.press("Escape");
    await pause();
    if (!plain.open || plain.filter || plain.help !== 1) {
      fail(`shortcuts: the filterless dialog (${JSON.stringify(plain)})`);
    }
    await p.close();
  }
}
