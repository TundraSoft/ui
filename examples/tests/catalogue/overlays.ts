/// <reference lib="dom" />
/**
 * What opens over the page or speaks up: dialogs, sheets, menus, toasts, the inbox, sign-in and locking.
 */
import type { Page } from "puppeteer-core";
import { axePass, browser, check, fail, fileOf, pause, r3At, root, scrolled } from "./harness.ts";

/**
 * Round 4: the notification Inbox (components/inbox). Open and close the
 * floating panel (Escape, outside), filter by tab, mark one row read (the
 * count everywhere, the fold, focus), mark all, a push arriving (row,
 * count, bell name, ring), the markup without the script, and 375.
 */
export async function inboxRound4(group: string): Promise<void> {
  if (group !== "feedback") return;
  const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));
  const open = async (width = 1280, js = true) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width, height: 900 });
    await p.setJavaScriptEnabled(js);
    p.on("pageerror", (e) => fail(`${fileOf("inbox")} (round 4): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf("inbox")}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };
  const toView = (p: Page, sel: string) =>
    p.evaluate((s) => document.querySelector(s)!.scrollIntoView({ block: "start", behavior: "instant" }), sel);
  /** Counts and names of one inbox, as the page shows them. */
  const state = (p: Page, id: string) =>
    p.evaluate((id) => {
      const root = document.getElementById(id)!;
      const rows = [...root.querySelectorAll<HTMLElement>("[data-inbox-item]")];
      const drawn = rows.filter((r) => r.getClientRects().length > 0);
      const panel = root.querySelector<HTMLElement>(".inbox__panel");
      return {
        view: root.dataset.view,
        unread: root.dataset.unread,
        bellName: root.querySelector("[data-bell-name]")?.textContent?.trim() ?? null,
        bellCount: root.querySelector<HTMLElement>(".bell__badge")?.hidden === false
          ? root.querySelector(".bell__badge [data-rolling-number]")?.getAttribute("data-value")
          : "hidden",
        tabCount: root.querySelector("[data-inbox-count] [data-rolling-number]")?.getAttribute("data-value") ?? null,
        tabCountShown: (root.querySelector<HTMLElement>(".tabs__count")?.getClientRects().length ?? 0) > 0,
        drawn: drawn.map((r) => r.dataset.inboxItem),
        unreadDrawn: drawn.filter((r) => r.classList.contains("is-unread")).map((r) => r.dataset.inboxItem),
        panelOpen: panel ? !panel.hidden : null,
        expanded: root.querySelector(".inbox__trigger")?.getAttribute("aria-expanded") ?? null,
        focus: document.activeElement?.id || document.activeElement?.className || null,
        emptyShown: [...root.querySelectorAll<HTMLElement>("[data-inbox-none]")]
          .filter((e) => !e.hidden).map((e) => e.dataset.inboxNone),
      };
    }, id);

  // ---- the floating panel: open, Escape, outside click
  {
    const p = await open();
    const id = "cat-inbox-float";
    await toView(p, `#${id}`);
    await p.click(`#${id} .inbox__trigger`);
    await sleep(300);
    const opened = await state(p, id);
    if (!opened.panelOpen || opened.expanded !== "true") {
      fail(`inbox: the bell did not open the panel (${JSON.stringify(opened)})`);
    }
    if (opened.view !== "unread" || opened.drawn.join() !== "n1,n2,n3") {
      fail(`inbox: the Unread tab does not show exactly the unread rows (${JSON.stringify(opened)})`);
    }
    if (opened.bellName !== "Notifications, 3 unread" || opened.bellCount !== "3" || opened.tabCount !== "3") {
      fail(`inbox: the counts are not in step on load (${JSON.stringify(opened)})`);
    }
    await p.focus(`#${id}-item-n1-link`);
    await p.keyboard.press("Escape");
    await sleep(400);
    const escaped = await state(p, id);
    if (escaped.panelOpen || escaped.expanded !== "false" || !String(escaped.focus).includes("inbox__trigger")) {
      fail(`inbox: Escape did not close the panel with focus back on the bell (${JSON.stringify(escaped)})`);
    }
    await p.click(`#${id} .inbox__trigger`);
    await sleep(300);
    await p.mouse.click(400, 880);
    await sleep(400);
    const outside = await state(p, id);
    if (outside.panelOpen) fail(`inbox: a click outside did not close the panel (${JSON.stringify(outside)})`);

    // ---- tabs filter in place
    await p.click(`#${id} .inbox__trigger`);
    await sleep(300);
    const href = await p.evaluate(() => location.href);
    await p.click(`#${id} [data-inbox-tab="all"]`);
    await sleep(150);
    const all = await state(p, id);
    const current = await p.$eval(`#${id} [data-inbox-tab="all"]`, (a) => a.getAttribute("aria-current"));
    if (
      all.view !== "all" || all.drawn.length !== 5 || current !== "page" ||
      (await p.evaluate(() => location.href)) !== href
    ) {
      fail(`inbox: the All tab did not filter in place (${JSON.stringify({ ...all, current })})`);
    }
    await p.click(`#${id} [data-inbox-tab="unread"]`);
    await sleep(150);
    const back = await state(p, id);
    if (back.view !== "unread" || back.drawn.join() !== "n1,n2,n3") {
      fail(`inbox: the Unread tab did not filter back (${JSON.stringify(back)})`);
    }

    // ---- mark one read: the row folds, focus moves on, every count follows
    const events: unknown[] = [];
    await p.exposeFunction("inboxReadSeen", (d: unknown) => events.push(d));
    await p.evaluate(() =>
      document.addEventListener("inbox:read", (e) =>
        (globalThis as unknown as { inboxReadSeen: (d: unknown) => void })
          .inboxReadSeen((e as CustomEvent).detail))
    );
    await p.focus(`#${id}-item-n1 .inbox__read-button`);
    await p.keyboard.press("Enter");
    await sleep(40);
    const folding = await p.$eval(`#${id}-item-n1`, (r) => r.classList.contains("is-folding"));
    const marked = await state(p, id);
    if (!folding) fail("inbox: a row marked read in the Unread tab did not fold away");
    if (
      marked.unread !== "2" || marked.bellName !== "Notifications, 2 unread" || marked.tabCount !== "2" ||
      marked.focus !== `${id}-item-n2-link`
    ) fail(`inbox: marking a row read did not move the counts and focus (${JSON.stringify(marked)})`);
    await sleep(700);
    const settled = await state(p, id);
    const replaced = await p.$eval(
      `#${id}-item-n1`,
      (r) => !r.classList.contains("is-unread") && !r.querySelector("form"),
    );
    if (settled.drawn.join() !== "n2,n3" || !replaced) {
      fail(
        `inbox: the read row did not leave the Unread tab, or the server's read row did not replace it (${
          JSON.stringify({ ...settled, replaced })
        })`,
      );
    }
    if (JSON.stringify(events[0]) !== JSON.stringify({ ids: ["n1"], all: false })) {
      fail(`inbox: inbox:read did not carry the row (${JSON.stringify(events)})`);
    }
    await p.close();
  }

  // ---- mark all (inline, the All tab): rows read, counts gone, the button stays focused
  {
    const p = await open();
    const id = "cat-inbox-inline";
    await toView(p, `#${id}`);
    await p.focus(`#${id} .inbox__all-button`);
    await p.keyboard.press("Enter");
    await sleep(60);
    const at = await state(p, id);
    await sleep(700);
    const after = await state(p, id);
    const button = await p.$eval(`#${id} .inbox__all-button`, (b) => ({
      disabled: b.getAttribute("aria-disabled"),
      focused: document.activeElement === b,
    }));
    if (at.unread !== "0" || at.unreadDrawn.length !== 0) {
      fail(`inbox: Mark all read did not turn every row read (${JSON.stringify(at)})`);
    }
    if (after.drawn.length !== 5 || after.unreadDrawn.length || after.tabCountShown) {
      fail(`inbox: after Mark all read the rows or the tab count are wrong (${JSON.stringify(after)})`);
    }
    if (button.disabled !== "true" || !button.focused) {
      fail(`inbox: Mark all read lost focus or stayed on (${JSON.stringify(button)})`);
    }
    await p.click(`#${id} [data-inbox-tab="unread"]`);
    await sleep(150);
    const empty = await state(p, id);
    if (empty.emptyShown.join() !== "unread") {
      fail(`inbox: the Unread tab with nothing in it shows no empty state (${JSON.stringify(empty)})`);
    }
    await p.close();
  }

  // ---- a push: lands with the panel closed, rings the bell, rolls every count; event mode marks read
  {
    const p = await open();
    const id = "cat-inbox-live";
    await toView(p, `#${id}`);
    const before = await state(p, id);
    await p.click(`#${id}-push`);
    // The stand-in runtime answers the item route after 250 ms; the ring follows the row.
    await sleep(450);
    const ringing = await p.$eval(`#${id} [data-bell]`, (b) => b.classList.contains("is-ringing"));
    await sleep(200);
    const after = await state(p, id);
    if (before.unread !== "2") fail(`inbox: the live case does not start at 2 unread (${JSON.stringify(before)})`);
    if (
      after.unread !== "3" || after.bellName !== "Notifications, 3 unread" || after.bellCount !== "3" ||
      after.tabCount !== "3"
    ) fail(`inbox: a push did not raise every count (${JSON.stringify(after)})`);
    if (!ringing) fail("inbox: a push did not ring the bell");
    await p.click(`#${id} .inbox__trigger`);
    await sleep(300);
    const opened = await state(p, id);
    if (opened.drawn[0] !== "p1") fail(`inbox: the pushed row is not at the top (${JSON.stringify(opened)})`);
    // A second push while the panel is open: the row opens its place and glows.
    await p.evaluate(
      (id) => document.dispatchEvent(new CustomEvent("rapid:push", { detail: { channel: id, data: { id: "p2" } } })),
      id,
    );
    await sleep(320);
    const arriving = await p.$eval(`#${id}-item-p2`, (r) => ({
      newClass: r.classList.contains("is-new"),
      top: r.parentElement!.firstElementChild === r,
    }));
    if (!arriving.newClass || !arriving.top) {
      fail(`inbox: a row pushed into the open panel did not arrive at the top (${JSON.stringify(arriving)})`);
    }
    // No routes: the button fires inbox:read and the row turns read.
    let fired = false;
    await p.exposeFunction("inboxLiveRead", () => (fired = true));
    await p.evaluate(() =>
      document.addEventListener(
        "inbox:read",
        () => (globalThis as unknown as { inboxLiveRead: () => void }).inboxLiveRead(),
      )
    );
    await p.click(`#${id}-item-p2 .inbox__read-button`);
    await sleep(400);
    const read = await state(p, id);
    if (!fired || read.unread !== "3" || read.drawn.includes("p2")) {
      fail(
        `inbox: an inbox without routes did not mark the row read through inbox:read (${
          JSON.stringify({ fired, ...read })
        })`,
      );
    }
    await p.close();
  }

  // ---- without the script: links, forms, the panel in the flow, CSS filtering
  {
    const p = await open(1280, false);
    const r = await p.evaluate(() => {
      const shown = (el: Element | null) => !!el && el.getClientRects().length > 0;
      const float = document.getElementById("cat-inbox-float")!;
      const inline = document.getElementById("cat-inbox-inline")!;
      const live = document.getElementById("cat-inbox-live")!;
      const caught = document.getElementById("cat-inbox-caught-up")!;
      const form = inline.querySelector<HTMLFormElement>("#cat-inbox-inline-item-n1 form.inbox__read");
      return {
        fallback: shown(float.querySelector("a.inbox__fallback[href]")),
        trigger: shown(float.querySelector(".inbox__trigger")),
        formPost: form?.method === "post" && form.getAttribute("action")!.includes("read=n1") &&
          form.querySelector<HTMLInputElement>("input[name=id]")?.value === "n1",
        formShown: shown(form?.querySelector("button") ?? null),
        nested: document.querySelectorAll("form form").length,
        allForm: shown(inline.querySelector("form.inbox__all button[type=submit]")),
        tabs: [...inline.querySelectorAll<HTMLAnchorElement>("a[data-inbox-tab]")].map((a) => a.getAttribute("href")),
        livePanel: shown(live.querySelector(".inbox__panel")),
        liveScriptButtons: shown(live.querySelector("[data-inbox-script]")),
        caughtRows: [...caught.querySelectorAll("[data-inbox-item]")].filter(shown).length,
        caughtEmpty: shown(caught.querySelector('[data-inbox-none="unread"]')),
        overflow: document.documentElement.scrollWidth - innerWidth,
      };
    });
    if (!r.fallback || r.trigger) fail(`inbox: without the script the bell is not a link (${JSON.stringify(r)})`);
    if (!r.formPost || !r.formShown || !r.allForm || r.nested) {
      fail(`inbox: without the script the forms are missing or nested (${JSON.stringify(r)})`);
    }
    if (r.tabs.join() !== "?inbox=unread,?inbox=all") fail(`inbox: the tabs are not links (${JSON.stringify(r)})`);
    if (!r.livePanel || r.liveScriptButtons) {
      fail(`inbox: without href or the script the panel is not in the flow (${JSON.stringify(r)})`);
    }
    if (r.caughtRows !== 0 || !r.caughtEmpty) {
      fail(`inbox: CSS does not filter the Unread tab without the script (${JSON.stringify(r)})`);
    }
    await toView(p, "#cat-inbox-inline");
    await p.click('#cat-inbox-inline [data-inbox-tab="all"]');
    await sleep(500);
    const search = await p.evaluate(() => location.search);
    if (search !== "?inbox=all") fail(`inbox: without the script the All tab is not a working link (${search})`);
    await p.close();
  }

  // ---- 375: no sideways overflow, the open panel inside the viewport
  {
    const p = await open(375);
    await toView(p, "#cat-inbox-float");
    await p.click("#cat-inbox-float .inbox__trigger");
    await sleep(350);
    const r = await p.evaluate(() => {
      const panel = document.querySelector("#cat-inbox-float .inbox__panel")!.getBoundingClientRect();
      return { overflow: document.documentElement.scrollWidth - innerWidth, left: panel.left, right: panel.right };
    });
    if (r.overflow > 0 || r.left < 0 || r.right > 375) {
      fail(`inbox: at 375 the page or the panel overflows (${JSON.stringify(r)})`);
    }
    await p.close();
  }
}

// UI review: feedback — live regions inside dialogs, the toast hotkey and clearance, the modal and sheet
// lifecycle (sizes, phone dock, dismissible, guard, events, alertdialog), the bell, alert ×, the busy
// veil in a scroll box, banner without JS, island speech and tour RTL keys.
export async function uiReviewFeedback(group: string): Promise<void> {
  if (group !== "feedback") return;
  const open = async (name: string, width = 1280, height = 800) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width, height });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (UI review feedback): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };
  const block = async (what: string, run: () => Promise<void>) => {
    try {
      await run();
    } catch (e) {
      fail(`UI review feedback — ${what}: threw ${e}`);
    }
  };
  const openDialog = (p: Page, id: string) =>
    p.evaluate((id) => {
      const d = document.getElementById(id) as HTMLDialogElement;
      d.scrollIntoView({ behavior: "instant" });
      const trigger = document.querySelector<HTMLElement>(`[data-modal-open="#${id}"], [data-sheet-open="#${id}"]`);
      trigger?.click();
      return d.open;
    }, id);

  await block("announcements reach a screen reader inside an open modal", async () => {
    const p = await open("modal");
    await openDialog(p, "cat-modal-1");
    await pause(400);
    const r = await p.evaluate(async () => {
      const d = document.getElementById("cat-modal-1") as HTMLDialogElement;
      (globalThis as unknown as { uiLive: { announce: (t: string, o?: object) => void } }).uiLive.announce(
        "Saved draft",
      );
      (globalThis as unknown as { uiLive: { announce: (t: string, o?: object) => void } }).uiLive.announce(
        "Upload failed",
        {
          assertive: true,
        },
      );
      await new Promise((r) => setTimeout(r, 200));
      const polite = d.querySelector(":scope > [data-ui-dialog-announcer=polite]");
      const loud = d.querySelector(":scope > [data-ui-dialog-announcer=assertive]");
      return {
        open: d.open,
        polite: polite?.textContent ?? null,
        politeLive: polite?.getAttribute("aria-live"),
        loud: loud?.textContent ?? null,
        loudLive: loud?.getAttribute("aria-live"),
        page: document.querySelector("body > [data-ui-announcer=polite]")?.textContent ?? "",
      };
    });
    if (
      !r.open || r.polite !== "Saved draft" || r.politeLive !== "polite" || r.loud !== "Upload failed" ||
      r.loudLive !== "assertive" || r.page.includes("Saved draft")
    ) {
      fail(`modal: announcements must go to the open dialog's own regions, not the inert page (${JSON.stringify(r)})`);
    }
    await p.close();
  });

  await block("modal header and footer stay in view; phone dock", async () => {
    const p = await open("modal", 375, 667);
    await openDialog(p, "cat-modal-lg");
    await pause(500);
    const r = await p.evaluate(() => {
      const d = document.getElementById("cat-modal-lg") as HTMLDialogElement;
      const body = d.querySelector<HTMLElement>(".modal__body")!;
      body.scrollTop = body.scrollHeight;
      const head = d.querySelector(".modal__header")!.getBoundingClientRect();
      const foot = d.querySelector(".modal__footer")!.getBoundingClientRect();
      const box = d.getBoundingClientRect();
      return {
        scrolls: body.scrollHeight > body.clientHeight,
        headTop: Math.round(head.top),
        footBottom: Math.round(foot.bottom),
        dialogBottom: Math.round(box.bottom),
        dialogWidth: Math.round(box.width),
        vh: innerHeight,
      };
    });
    if (!r.scrolls || r.headTop < 0 || r.footBottom > r.vh + 1) {
      fail(`modal: a long body must scroll inside header and footer at 375 (${JSON.stringify(r)})`);
    }
    if (r.dialogWidth !== 375 || Math.abs(r.dialogBottom - r.vh) > 1) {
      fail(`modal: below 576px a modal docks at the bottom, full width (${JSON.stringify(r)})`);
    }
    await p.close();
  });

  await block("dismissible:false, guard, modal:open/close events", async () => {
    const p = await open("modal");
    await p.evaluate(() => {
      const w = globalThis as unknown as { seen: string[] };
      w.seen = [];
      for (const n of ["modal:open", "modal:close"]) {
        document.addEventListener(n, (e) => w.seen.push(`${n}#${(e.target as Element).id}`));
      }
    });
    await openDialog(p, "cat-modal-guard");
    await pause(400);
    await p.keyboard.press("Escape");
    await pause(400);
    // The backdrop: a press and click on the dialog element itself, outside its box.
    await p.mouse.click(5, 5);
    await pause(400);
    const stillOpen = await p.$eval("#cat-modal-guard", (d) => (d as HTMLDialogElement).open);
    await p.focus("#cat-modal-guard-note");
    await p.keyboard.type("Half a thought");
    await p.click("#cat-modal-guard .modal__footer [data-modal-close]");
    await pause(500);
    const asked = await p.evaluate(() => ({
      guard: (document.getElementById("cat-modal-guard") as HTMLDialogElement).open,
      confirm: (document.querySelector("dialog[data-confirm-dialog]") as HTMLDialogElement).open,
      title: document.querySelector("dialog[data-confirm-dialog] .modal__title")?.textContent,
    }));
    await p.click("dialog[data-confirm-dialog] [data-confirm-ok]");
    await pause(700);
    const r = await p.evaluate(() => ({
      open: (document.getElementById("cat-modal-guard") as HTMLDialogElement).open,
      seen: (globalThis as unknown as { seen: string[] }).seen.filter((s) => s.endsWith("#cat-modal-guard")),
    }));
    if (!stillOpen) fail("modal: dismissible:false must ignore Escape and the backdrop");
    if (!asked.guard || !asked.confirm || asked.title !== "Discard changes?") {
      fail(`modal: closing a guarded dialog with unsaved input must ask first (${JSON.stringify(asked)})`);
    }
    if (r.open || r.seen.join() !== "modal:open#cat-modal-guard,modal:close#cat-modal-guard") {
      fail(`modal: Discard closes it, and modal:open / modal:close bubble once each (${JSON.stringify(r)})`);
    }
    await p.close();
  });

  await block("ConfirmModal is an alertdialog, focus on Cancel for danger", async () => {
    const p = await open("modal");
    await p.$eval("#cat-confirm-title", (b) => (b as HTMLElement).click());
    await pause(400);
    const r = await p.evaluate(() => {
      const d = document.querySelector("dialog[data-confirm-dialog]")!;
      const desc = document.getElementById(d.getAttribute("aria-describedby") ?? "");
      const f = document.activeElement as HTMLElement;
      return {
        role: d.getAttribute("role"),
        desc: desc?.textContent,
        focus: f.textContent?.trim(),
        isCancel: f.matches("[data-modal-close]:not(.modal__close)"),
      };
    });
    if (r.role !== "alertdialog" || r.desc !== "INV-2048 and its attachments go for good." || !r.isCancel) {
      fail(
        `ConfirmModal: role alertdialog, described by the question, focus on Cancel for danger (${JSON.stringify(r)})`,
      );
    }
    await p.keyboard.press("Escape");
    await pause(300);
    await p.$eval("#cat-confirm-plain", (b) => (b as HTMLElement).click());
    await pause(400);
    const ok = await p.evaluate(() => document.activeElement?.matches("[data-confirm-ok]"));
    if (!ok) fail("ConfirmModal: a non-danger confirm keeps focus on OK");
    await p.close();
  });

  await block("sheet closable:false blocks Escape and the backdrop; forced-colours edge", async () => {
    const p = await open("sheet");
    await openDialog(p, "cat-sheet-bare");
    await pause(500);
    await p.keyboard.press("Escape");
    await pause(400);
    await p.mouse.click(5, 400);
    await pause(400);
    const open1 = await p.$eval("#cat-sheet-bare", (d) => (d as HTMLDialogElement).open);
    if (!open1) fail("sheet: closable:false must ignore Escape and the backdrop");
    await p.emulateMediaFeatures([{ name: "forced-colors", value: "active" }]);
    const edge = await p.$eval("#cat-sheet-bare .sheet__panel", (el) => getComputedStyle(el).borderTopWidth);
    if (edge === "0px") fail(`sheet: the panel needs an edge in forced colours (${edge})`);
    await p.close();
  });

  await block("toast hotkey and the action floor", async () => {
    const p = await open("toast");
    await p.$eval("#cat-toast-hotkey", (b) => (b as HTMLElement).click());
    await pause(300);
    await p.focus("#cat-toast-hotkey");
    await p.keyboard.down("Alt");
    await p.keyboard.press("KeyT");
    await p.keyboard.up("Alt");
    await pause(200);
    const r = await p.evaluate(() => {
      const region = document.getElementById("toast-region")!;
      const toast = region.querySelector(".toast:last-child") as HTMLElement | null;
      return {
        focus: (document.activeElement as HTMLElement)?.textContent?.trim(),
        inRegion: region.contains(document.activeElement),
        held: region.classList.contains("is-held"),
        duration: toast?.style.getPropertyValue("--toast-duration"),
        live: region.getAttribute("aria-live"),
        listed: region.hasAttribute("data-shortcut"),
      };
    });
    if (!r.inRegion || r.focus !== "Undo" || !r.held) {
      fail(`toast: Alt+T must focus the newest toast's action and hold the clock (${JSON.stringify(r)})`);
    }
    if (r.duration !== "10000ms" || r.live !== "off" || !r.listed) {
      fail(
        `toast: an actionable toast stays ≥ 10 s, the script speaks through uiLive, the hotkey is listed (${
          JSON.stringify(r)
        })`,
      );
    }
    await p.keyboard.press("Escape");
    await pause(100);
    const back = await p.evaluate(() => document.activeElement?.id);
    if (back !== "cat-toast-hotkey") fail(`toast: Escape in the region returns focus (${back})`);
    await p.close();
  });

  await block("toast clears the consent banner and the tab bar", async () => {
    const p = await open("consent", 375, 740);
    await p.evaluate(() => localStorage.clear());
    await p.reload({ waitUntil: "networkidle0" });
    await pause(300);
    const r = await p.evaluate(async () => {
      const banner = document.querySelector<HTMLElement>("[data-consent]:not([hidden])");
      const region = document.getElementById("toast-region")!;
      const t = document.createElement("div");
      t.className = "toast";
      t.innerHTML = '<div class="toast__body">Saved</div>';
      region.append(t);
      await new Promise((r) => setTimeout(r, 300));
      const pick = banner?.querySelector<HTMLElement>("[data-consent-reject]")?.getBoundingClientRect();
      const hit = pick ? document.elementFromPoint(pick.left + pick.width / 2, pick.top + pick.height / 2) : null;
      document.documentElement.style.setProperty("--layout-tabbar-height", "64px");
      banner?.setAttribute("hidden", "");
      document.documentElement.style.removeProperty("--consent-block-size");
      await new Promise((r) => setTimeout(r, 50));
      const bottom = innerHeight - region.getBoundingClientRect().bottom;
      return { banner: !!banner, reachable: !!hit?.closest("[data-consent-reject]"), bottom: Math.round(bottom) };
    });
    if (!r.banner || !r.reachable) {
      fail(`toast: a toast must never cover the consent banner's Reject (${JSON.stringify(r)})`);
    }
    if (r.bottom < 64) fail(`toast: the region must clear --layout-tabbar-height (${JSON.stringify(r)})`);
    await p.close();
  });

  await block("bell name says the count once", async () => {
    const p = await open("notification-bell");
    const r = await p.evaluate(() => {
      const bell = document.querySelector("[data-bell]")!;
      return {
        hidden: bell.querySelector(".bell__badge")?.getAttribute("aria-hidden"),
        name: bell.querySelector("[data-bell-name]")?.textContent,
      };
    });
    if (r.hidden !== "true") fail(`bell: the badge must be aria-hidden (${JSON.stringify(r)})`);
    await p.close();
  });

  await block("alert × contrast and persistent dismissal", async () => {
    const p = await open("alert");
    const r = await p.evaluate(() => {
      // Painted, not read: a mixed ground computes to oklab().
      const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
      const parse = (c: string) => {
        ctx.fillStyle = c;
        ctx.fillRect(0, 0, 1, 1);
        return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3);
      };
      const lum = ([r, g, b]: number[]) => {
        const f = (v: number) => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
      };
      const ratio = (a: string, b: string) => {
        const [x, y] = [lum(parse(a)), lum(parse(b))].sort((m, n) => n - m);
        return (x + 0.05) / (y + 0.05);
      };
      return [...document.querySelectorAll<HTMLElement>(".alert .alert__close")].map((x) => {
        const alert = x.closest<HTMLElement>(".alert")!;
        return {
          ratio: Math.round(ratio(getComputedStyle(x).color, getComputedStyle(alert).backgroundColor) * 100) / 100,
          opacity: getComputedStyle(x).opacity,
        };
      });
    });
    const bad = r.filter((x) => x.ratio < 3 || x.opacity !== "1");
    if (!r.length || bad.length) fail(`alert: the × must clear 3:1 on its alert (${JSON.stringify(bad)})`);
    await p.$eval("#cat-alert-stored .alert__close", (b) => (b as HTMLElement).click());
    await pause(500);
    await p.reload({ waitUntil: "networkidle0" });
    const gone = await p.$("#cat-alert-stored");
    if (gone) fail("alert: storageKey keeps a dismissed alert away after a reload");
    await p.evaluate(() => localStorage.clear());
    await p.close();
  });

  await block("busy veil keeps a scroll box's position", async () => {
    const p = await open("data-table");
    const r = await p.evaluate(async () => {
      const box = [...document.querySelectorAll<HTMLElement>(".data-table__scroll")].find((b) =>
        b.scrollHeight > b.clientHeight + 40
      );
      if (!box) return null;
      box.scrollTop = 40;
      const before = box.scrollTop;
      const trigger = document.createElement("button");
      trigger.setAttribute("data-action", "#");
      trigger.setAttribute("data-target", `#${box.id || (box.id = "probe-scroll")}`);
      document.body.append(trigger);
      trigger.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
      document.getElementById(box.id)!.dispatchEvent(new CustomEvent("rapid:request", { bubbles: true }));
      await new Promise((r) => setTimeout(r, 60));
      return {
        busy: box.hasAttribute("data-busy"),
        scroll: box.hasAttribute("data-busy-scroll"),
        before,
        now: box.scrollTop,
      };
    });
    if (r && r.busy && (!r.scroll || r.now !== r.before)) {
      fail(`busy veil: a self-scrolling region must keep its scroll position (${JSON.stringify(r)})`);
    }
    await p.close();
  });

  await block("banner shows without JavaScript", async () => {
    const p = await browser.newPage();
    await p.setJavaScriptEnabled(false);
    await p.goto(`file://${root}/${fileOf("banner")}`, { waitUntil: "load" });
    const shown = await p.$eval("#cat-banner-stored", (el) => el.getBoundingClientRect().height > 0);
    if (!shown) fail("banner: a storageKey banner must show on a page without JavaScript");
    await p.close();
  });

  await block("tour arrow keys follow RTL; the card is described", async () => {
    const p = await open("tour");
    await p.evaluate(() => document.documentElement.setAttribute("dir", "rtl"));
    await p.$eval("[data-tour-start='#cat-tour-1']", (b) => (b as HTMLElement).click());
    await pause(500);
    const step = () =>
      p.evaluate(() => {
        const card = document.querySelector<HTMLElement>("#cat-tour-1 .tour__card")!;
        return {
          title: document.getElementById(card.getAttribute("aria-labelledby")?.split(" ").at(-1) ?? "")?.textContent,
          described: !!document.getElementById(card.getAttribute("aria-describedby") ?? ""),
        };
      });
    const first = await step();
    await p.keyboard.press("ArrowLeft");
    await pause(400);
    const second = await step();
    await p.keyboard.press("Escape");
    if (first.title === second.title || !first.described) {
      fail(`tour: in RTL ← is Next, and the card is described by the step (${JSON.stringify({ first, second })})`);
    }
    await p.close();
  });
}

/**
 * Round 5, sign-in and locking (UI-35, UI-36): the UnlockSequence's four
 * effects reach their end state and clean up, a refusal brings the card and
 * focus back, reduced motion moves nothing, forced colours keep the door
 * edge, right to left mirrors the doors and the dust, the no-JS render
 * posts, and the LockScreen locks on demand and when idle, holds through
 * Escape and a refusal, and unlocks with the page's own input intact.
 */
export async function round5Auth(group: string): Promise<void> {
  if (group !== "feedback") return;
  type Opts = { reduced?: boolean; rtl?: boolean; forced?: boolean; js?: boolean };
  const open = async (name: string, opts: Opts = {}) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([
      { name: "prefers-color-scheme", value: "light" },
      { name: "prefers-reduced-motion", value: opts.reduced ? "reduce" : "no-preference" },
      { name: "forced-colors", value: opts.forced ? "active" : "none" },
    ]);
    await p.setViewport({ width: 1280, height: 900 });
    if (opts.js === false) await p.setJavaScriptEnabled(false);
    p.on("pageerror", (e) => fail(`${fileOf(name)} (round 5 auth): pageerror: ${e}`));
    await p.evaluateOnNewDocument(() => {
      try {
        localStorage.clear();
      } catch { /* about:blank */ }
    });
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    await p.bringToFront();
    if (opts.rtl) await p.evaluate(() => document.documentElement.setAttribute("dir", "rtl"));
    return p;
  };
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  /** Types a password into a frame's form and submits it. */
  const submit = (p: Page, id: string, password: string) =>
    p.evaluate(
      (id, password) => {
        const frame = document.getElementById(id)!;
        frame.scrollIntoView({ block: "center", behavior: "instant" });
        const input = frame.querySelector<HTMLInputElement>('.unlock__card input[type="password"]')!;
        input.value = password;
        input.closest("form")!.requestSubmit();
      },
      id,
      password,
    );
  const read = (p: Page, id: string) =>
    p.evaluate((id) => {
      const frame = document.getElementById(id)!;
      const card = frame.querySelector<HTMLElement>(".unlock__card")!;
      const cs = getComputedStyle(card);
      const active = document.activeElement;
      return {
        state: frame.getAttribute("data-unlock"),
        say: frame.querySelector("[data-unlock-say]")!.textContent,
        dust: frame.querySelectorAll(".unlock__dust").length,
        dusted: card.classList.contains("is-dusted"),
        cardShown: cs.visibility === "visible" && cs.opacity === "1",
        focus: active === frame.querySelector(".unlock__seal")
          ? "seal"
          : active instanceof HTMLInputElement && card.contains(active)
          ? active.type
          : active?.tagName ?? "",
        alert: !frame.querySelector<HTMLElement>("[data-unlock-alert]")!.hidden,
        doors: [...frame.querySelectorAll(".unlock__door")].map((d) => getComputedStyle(d).transform),
      };
    }, id);

  // Each effect: a right password plays the opening, nothing is left behind.
  const p = await open("unlock");
  // After its arrival has played, a frame opens as any other: the doors start shut and the card shown.
  const began = await p.evaluate(async () => {
    const frame = document.getElementById("cat-unlock-arrive")!;
    frame.scrollIntoView({ block: "center", behavior: "instant" });
    const arrival = frame.getAnimations({ subtree: true }).filter((a) => a instanceof CSSAnimation);
    await Promise.all(arrival.map((a) => a.finished.catch(() => {})));
    const door = frame.querySelector(".unlock__door")!;
    const card = frame.querySelector(".unlock__card")!;
    frame.setAttribute("data-unlock", "open");
    const at = {
      door: getComputedStyle(door).transform,
      card: getComputedStyle(card).opacity,
      arrivals: arrival.length,
    };
    frame.setAttribute("data-unlock", "locked");
    return at;
  });
  check(
    /^(none|matrix\(1, 0, 0, 1, 0, 0\))$/.test(began.door) && began.card === "1",
    `unlock: after an arrival the doors and the card jump open (${JSON.stringify(began)})`,
  );
  for (const id of ["cat-unlock-doors", "cat-unlock-vanish", "cat-unlock-dust", "cat-unlock-fold"]) {
    await submit(p, id, "letmein");
    await sleep(120);
    const during = await read(p, id);
    check(
      during.state === "verifying" && during.say === "Verifying…" && during.focus === "seal",
      `unlock: ${id} did not go verifying with focus on the seal (${JSON.stringify(during)})`,
    );
    if (id === "cat-unlock-dust") {
      const dust = await p.$eval("#cat-unlock-dust", (frame) => {
        const layer = frame.querySelector<HTMLElement>(".unlock__dust");
        return layer && {
          hidden: layer.getAttribute("aria-hidden"),
          inert: layer.inert,
          tiles: layer.children.length,
          named: layer.querySelectorAll("[id], [name], [for], [data-action], [role]").length,
          cardHidden: getComputedStyle(frame.querySelector(".unlock__card")!).visibility === "hidden",
        };
      });
      check(
        dust && dust.hidden === "true" && dust.inert && dust.tiles >= 24 && dust.named === 0 && dust.cardHidden,
        `unlock: disintegrate did not cut the card into inert, aria-hidden tiles with no ids or names (${
          JSON.stringify(dust)
        })`,
      );
    }
    await sleep(2200);
    const end = await read(p, id);
    check(
      end.state === "open" && end.say === "Unlocked" && end.dust === 0 && !end.dusted && !end.cardShown,
      `unlock: ${id} did not finish open and clean (${JSON.stringify(end)})`,
    );
    if (id === "cat-unlock-doors") {
      check(
        end.doors.length === 2 && end.doors.every((t) => t !== "none" && t !== "matrix(1, 0, 0, 1, 0, 0)"),
        `unlock: the doors did not slide apart on open (${end.doors.join(" | ")})`,
      );
    }
  }

  // A refusal (422) brings the card back and focus to the password; a
  // failed request (503) does too and shows the alert; the dust is gone.
  for (
    const [id, password, alert] of [["cat-unlock-vanish", "nope", false], ["cat-unlock-dust", "offline", true]] as const
  ) {
    // "Start again" swaps a fresh frame in (the demo's stand-in reply).
    await p.$eval(`#${id}`, (frame) => {
      frame.closest(".cat-unlock")!.querySelector<HTMLElement>(".cat-unlock__tools .btn")!.click();
    });
    await sleep(400);
    await submit(p, id, password);
    await sleep(1400);
    const r = await read(p, id);
    check(
      r.state === "error" && r.say === "Still locked" && r.cardShown && r.focus === "password" && r.dust === 0 &&
        !r.dusted && r.alert === alert,
      `unlock: a ${password} refusal on ${id} did not restore the card, focus and alert (${JSON.stringify(r)})`,
    );
  }
  await axePass(p, "components/unlock.html (refused)");
  await p.close();

  // Reduced motion: the state still changes, no tiles, the seal stays put,
  // and nothing waits out the minimum.
  const rm = await open("unlock", { reduced: true });
  await submit(rm, "cat-unlock-doors", "nope");
  const seal = await rm.$eval("#cat-unlock-doors", (frame) => ({
    state: frame.getAttribute("data-unlock"),
    transform: getComputedStyle(frame.querySelector(".unlock__seal")!).transform,
  }));
  // The stand-in reply takes 300ms; with motion the frame would hold it to
  // 560ms, so at 450ms only a frame that skips the wait has refused.
  await sleep(450);
  const quick = await read(rm, "cat-unlock-doors");
  check(
    seal.transform === "none" && quick.state === "error",
    `unlock: reduced motion moved the seal or waited (${JSON.stringify(seal)}, then ${quick.state})`,
  );
  await submit(rm, "cat-unlock-dust", "letmein");
  const noDust = await rm.$eval("#cat-unlock-dust", (f) => f.querySelectorAll(".unlock__dust").length);
  check(noDust === 0, `unlock: reduced motion still cut the card into tiles (${noDust})`);
  await rm.close();

  // Right to left: the start door is on the right, opens rightwards, and
  // the dust drifts left.
  const rtl = await open("unlock", { rtl: true });
  const doors = await rtl.$eval("#cat-unlock-doors", (frame) => {
    const box = frame.getBoundingClientRect();
    const start = frame.querySelector(".unlock__door--start")!.getBoundingClientRect();
    return { right: start.left >= box.left + box.width / 2 - 1 };
  });
  await submit(rtl, "cat-unlock-dust", "letmein");
  await sleep(60);
  const drift = await rtl.$eval("#cat-unlock-dust", (frame) => {
    const xs = [...frame.querySelectorAll(".unlock__dust > *")].map((tile) => {
      const frames = tile.getAnimations()[0]?.effect instanceof KeyframeEffect
        ? (tile.getAnimations()[0].effect as KeyframeEffect).getKeyframes()
        : [];
      return parseFloat(String(frames.at(-1)?.transform ?? "").replace(/^translate\(/, ""));
    });
    return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN;
  });
  await submit(rtl, "cat-unlock-doors", "letmein");
  await sleep(2200);
  const away = await rtl.$eval(
    "#cat-unlock-doors .unlock__door--start",
    (d) => new DOMMatrix(getComputedStyle(d).transform).m41,
  );
  check(
    doors.right && drift < 0 && away > 0,
    `unlock: right to left did not mirror the doors and the dust (start door on the right: ${doors.right}, dust x ${drift}, start door moved ${away}px)`,
  );
  await rtl.close();

  // Forced colours keep the doors' meeting edge.
  const fc = await open("unlock", { forced: true });
  const edge = await fc.$eval("#cat-unlock-doors .unlock__door--start", (d) => {
    const cs = getComputedStyle(d);
    return { width: cs.borderInlineEndWidth, color: cs.borderInlineEndColor, ground: cs.backgroundColor };
  });
  check(
    parseFloat(edge.width) > 0 && edge.color !== edge.ground && edge.color !== "rgba(0, 0, 0, 0)",
    `unlock: forced colours lost the door edge (${JSON.stringify(edge)})`,
  );
  await fc.close();

  // Without script the frame is a plain form that posts, card on show.
  const nojs = await open("unlock", { js: false });
  const plain = await nojs.$eval("#cat-unlock-doors", (frame) => {
    const form = frame.querySelector("form")!;
    const card = getComputedStyle(frame.querySelector(".unlock__card")!);
    return {
      method: form.method,
      action: form.getAttribute("action"),
      shown: card.visibility === "visible" && card.opacity === "1",
      styled: frame.outerHTML.includes("style="),
    };
  });
  check(
    plain.method === "post" && !!plain.action && plain.shown && !plain.styled,
    `unlock: the no-JS render is not a plain posting form on show (${JSON.stringify(plain)})`,
  );
  await nojs.close();

  // LockScreen: lock on demand, Escape holds, a refusal keeps it, the right
  // password unlocks, focus comes back and the page's draft survived.
  const lp = await open("lock-screen");
  await lp.evaluate(() => {
    const w = window as unknown as { lockLog: string[] };
    w.lockLog = [];
    for (const t of ["lock-screen:lock", "lock-screen:unlock"]) {
      document.addEventListener(t, (e) => w.lockLog.push(`${t}:${(e as CustomEvent).detail?.reason}`));
    }
  });
  await lp.type("#cat-lock-draft", "half a sentence");
  await lp.click('[data-lock-now="#cat-lock"]');
  await sleep(500);
  const state = () =>
    lp.evaluate(() => {
      const d = document.getElementById("cat-lock") as HTMLDialogElement;
      return {
        modal: d.matches(":modal"),
        frame: d.querySelector("[data-unlock]")!.getAttribute("data-unlock"),
        focus: document.activeElement?.id || document.activeElement?.className || "",
        draft: (document.getElementById("cat-lock-draft") as HTMLInputElement).value,
        slot: d.querySelectorAll("[data-lock-slot] form").length,
        log: (window as unknown as { lockLog: string[] }).lockLog.join(","),
      };
    });
  let s = await state();
  check(
    s.modal && s.frame === "locked" && s.focus === "cat-lockpw-form-password" && s.slot === 1 &&
      s.log === "lock-screen:lock:demand",
    `lock-screen: Lock now did not open the modal with focus in a fresh form (${JSON.stringify(s)})`,
  );
  await axePass(lp, "components/lock-screen.html (locked)");
  await lp.keyboard.press("Escape");
  await lp.keyboard.press("Escape");
  await sleep(200);
  s = await state();
  check(s.modal, `lock-screen: Escape closed a locked screen (${JSON.stringify(s)})`);
  await lp.type("#cat-lockpw-form-password", "wrong");
  await lp.keyboard.press("Enter");
  await sleep(1300);
  s = await state();
  check(
    s.modal && s.frame === "error" && s.focus === "cat-lockpw-form-password",
    `lock-screen: a refusal did not keep it locked with focus on the password (${JSON.stringify(s)})`,
  );
  await lp.type("#cat-lockpw-form-password", "letmein");
  await lp.keyboard.press("Enter");
  await sleep(2200);
  s = await state();
  const back = await lp.evaluate(() => document.activeElement?.getAttribute("data-lock-now"));
  check(
    !s.modal && s.slot === 0 && s.draft === "half a sentence" && back === "#cat-lock" &&
      s.log === "lock-screen:lock:demand,lock-screen:unlock:demand",
    `lock-screen: the right password did not unlock, empty the form, return focus and keep the draft (${
      JSON.stringify({ ...s, back })
    })`,
  );

  // Idle: with nothing pressed for the limit, it locks itself.
  await lp.evaluate(() => {
    document.getElementById("cat-lock-idle")!.setAttribute("data-lock-idle", "0.002");
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await sleep(400);
  const idle = await lp.evaluate(() => ({
    modal: document.getElementById("cat-lock-idle")!.matches(":modal"),
    log: (window as unknown as { lockLog: string[] }).lockLog.at(-1),
  }));
  check(
    idle.modal && idle.log === "lock-screen:lock:idle",
    `lock-screen: an idle page did not lock itself (${JSON.stringify(idle)})`,
  );
  await lp.close();
}

/* ---------------------------------------------------------------------------
 * review3F: slice F: actions, overlays, feedback.
 * Owned by one builder. Nothing outside this function changes with it.
 * ------------------------------------------------------------------------- */
export async function review3F(group: string): Promise<void> {
  const { html, render } = await import("@tundralibs/rapid/ui");
  const { Dropdown } = await import("../../../components/dropdown/dropdown.ts");
  const { Button } = await import("../../../components/button/button.ts");
  const { SwipeRow } = await import("../../../components/effects/effects.ts");
  const { Tour } = await import("../../../components/tour/tour.ts");
  type Ui = {
    uiLive: { announce: (t: string | string[], o?: object) => void };
    uiStatusIsland: { show: (el: Element, o: object) => void };
  };
  const focused = (p: Page) =>
    p.evaluate(() => {
      const el = document.activeElement;
      return !el || el === document.body ? "body" : el.id ? `#${el.id}` : `${el.localName}.${el.className}`;
    });
  const add = (p: Page, markup: string) =>
    p.evaluate((h) => document.querySelector("main")!.insertAdjacentHTML("afterbegin", h), markup).then(() =>
      pause(100)
    );
  const dom = (p: Page, sel: string) => p.$eval(sel, (el) => (el as HTMLElement).click());
  /** Focus `sel` and press Enter: how a person at the keyboard opens it. */
  const enter = async (p: Page, sel: string, wait = 500) => {
    await p.$eval(sel, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await p.focus(sel);
    await p.keyboard.press("Enter");
    await pause(wait);
  };
  /** Counts the clicks that reach `sel` past the document's own guards. */
  const count = (p: Page, sel: string) =>
    p.$eval(sel, (el) => {
      const w = window as unknown as { r3Clicks: number };
      w.r3Clicks = 0;
      el.addEventListener("click", () => w.r3Clicks++);
    });
  const clicks = (p: Page) => p.evaluate(() => (window as unknown as { r3Clicks: number }).r3Clicks);
  /** Collects what the live regions are given from now on. */
  const listen = (p: Page) =>
    p.evaluate(() => {
      const heard: string[] = [];
      (window as unknown as { r3Heard: string[] }).r3Heard = heard;
      new MutationObserver((records) => {
        for (const r of records) {
          const live = (r.target instanceof Element ? r.target : r.target.parentElement)?.closest("[aria-live]");
          const mode = live?.getAttribute("aria-live");
          const text = live?.textContent?.trim();
          if (text && mode !== "off") heard.push(`${mode}:${text}`);
        }
      }).observe(document.body, { childList: true, subtree: true, characterData: true });
    });
  const heard = (p: Page) => p.evaluate(() => (window as unknown as { r3Heard: string[] }).r3Heard.splice(0));

  /**
   * Opens `opener` from the keyboard, closes it each way, and expects it
   * closed with focus somewhere the person can go on from.
   */
  const returns = async (
    p: Page,
    what: string,
    opener: string,
    open: string,
    ways: Record<string, (p: Page) => Promise<unknown>>,
    start: (p: Page) => Promise<unknown> = (q) => enter(q, opener),
  ) => {
    for (const [way, close] of Object.entries(ways)) {
      await start(p);
      const was = await p.evaluate((s) => !!document.querySelector(s), open);
      await close(p);
      await pause(600);
      const still = await p.evaluate((s) => !!document.querySelector(s), open);
      const at = await focused(p);
      check(
        was && !still && at !== "body",
        `${what}: closed by ${way}, focus is on ${at} (open ${was}, then ${still})`,
      );
    }
  };
  const escape = (p: Page) => p.keyboard.press("Escape");
  const outside = (p: Page) => p.mouse.click(3, 3);

  /* Modal, its confirmation */
  await r3At(group, "modal", {}, async (p) => {
    await returns(p, "modal", '[data-modal-open="#cat-modal-1"]', "#cat-modal-1:modal", {
      Escape: escape,
      "its ×": (q) => enter(q, "#cat-modal-1 .modal__close", 0),
      "the backdrop": outside,
    });

    // F-19: an untitled modal has a ×; closable: false has none, and only its buttons close it.
    await dom(p, '[data-modal-open="#cat-modal-2"]');
    await pause(400);
    check(
      await p.evaluate(() =>
        (document.querySelector("#cat-modal-2 .modal__close")?.getBoundingClientRect().width ?? 0) > 0
      ),
      "modal: an untitled dialog has no ×",
    );
    await escape(p);
    await pause(500);
    await enter(p, '[data-modal-open="#cat-modal-must"]');
    await escape(p);
    await escape(p);
    await outside(p);
    await pause(400);
    const must = await p.evaluate(() => ({
      open: document.querySelector<HTMLDialogElement>("#cat-modal-must")!.open,
      close: !!document.querySelector("#cat-modal-must .modal__close"),
    }));
    check(must.open && !must.close, `modal: closable: false must hold (${JSON.stringify(must)})`);
    await dom(p, "#cat-modal-must [data-modal-close]");
    await pause(500);

    // F-14: a held Enter opens the question and does not answer it.
    await count(p, "#cat-confirm-plain");
    await p.focus("#cat-confirm-plain");
    await p.keyboard.down("Enter");
    for (let i = 0; i < 6; i++) {
      await pause(60);
      await p.keyboard.down("Enter");
    }
    const asked = await p.evaluate(() => !!document.querySelector("dialog:modal"));
    await p.keyboard.up("Enter");
    check(asked && await clicks(p) === 0, `confirm: a held Enter answered the question (${await clicks(p)} clicks)`);
    await escape(p);
    await pause(500);

    // F-25: a `$` in the question's own words stays as typed.
    await p.$eval("#cat-confirm-type", (el) => el.setAttribute("data-confirm-type", "$& $1"));
    await dom(p, "#cat-confirm-type");
    await pause(400);
    const typed = await p.evaluate(() => document.querySelector("dialog:modal")?.textContent ?? "");
    check(
      typed.includes("$& $1"),
      `confirm: the word to type lost its $ (${typed.replace(/\s+/g, " ").slice(0, 160)})`,
    );
    await escape(p);
    await pause(500);

    // F-03: cancelled from a confirmation that a menu item asked.
    await add(
      p,
      render(Dropdown({
        id: "r3f-menu",
        trigger: "Row",
        items: [{ label: "Edit", href: "#" }, { label: "Delete", attrs: { id: "r3f-del", "data-confirm": "Sure?" } }],
      })),
    );
    await enter(p, '[data-toggle="#r3f-menu-panel"]', 300);
    await enter(p, "#r3f-del");
    await escape(p);
    await pause(600);
    check(await focused(p) !== "body", "confirm: cancelled from a menu item, focus fell to the page");
  });

  // No dialog on the page: a typed word or a hold is never replaced by the browser's plain OK.
  await r3At(group, "modal", {}, async (p) => {
    const ran = await p.evaluate(() => {
      document.querySelectorAll("dialog[data-confirm-dialog]").forEach((d) => d.remove());
      globalThis.confirm = () => true;
      globalThis.prompt = () => "wrong";
      let clicks = 0;
      const button = document.querySelector<HTMLElement>("#cat-confirm-type")!;
      button.addEventListener("click", () => clicks++);
      button.click();
      return new Promise<number>((r) => setTimeout(() => r(clicks), 200));
    });
    check(ran === 0, "confirm: with no dialog on the page, a type-to-confirm action ran on one plain OK");
  });

  // F-18: a toast's and a banner's action take a tap 44px tall.
  await r3At(group, "banner", { width: 390, height: 800, touch: true }, async (p) => {
    const hits = await p.$eval("#cat-banner .banner__action", (el) => {
      el.scrollIntoView({ block: "center", behavior: "instant" });
      const r = el.getBoundingClientRect();
      return [-20, 20].map((dy) =>
        document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2 + dy)?.closest(".banner__action") === el
      );
    });
    check(hits.every(Boolean), `banner: its action is under 44px tall for a finger (${JSON.stringify(hits)})`);
  });

  // F-01: hold, then confirm: one click arrives, and the next hold asks again.
  await r3At(group, "button", {}, async (p) => {
    const sel = "#r3f-hold";
    await add(
      p,
      render(html`${Button({ id: "r3f-hold", label: "Delete", hold: 300, attrs: { "data-confirm": "Sure?" } })}`),
    );
    await count(p, sel);
    const hold = async () => {
      const box = await (await p.$(sel))!.boundingBox();
      await p.mouse.move(box!.x + 10, box!.y + 10);
      await p.mouse.down();
      await pause(600);
      await p.mouse.up();
      await pause(400);
      return await p.evaluate(() => !!document.querySelector("dialog:modal"));
    };
    await p.$eval(sel, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    const first = await hold();
    await dom(p, "dialog:modal [data-confirm-ok]");
    await pause(600);
    const ran = await clicks(p);
    await pause(1200); // the button keeps its filled look for 1.5 s and takes no new hold until then
    const second = await hold();
    const after = await clicks(p);
    check(
      first && ran === 1 && second && after === 1,
      `hold + confirm: asked ${first}, ran ${ran} (1), asked again ${second}, ran ${after} (1)`,
    );
    await escape(p);
    await pause(500);

    // F-02: a progress button's outcome is heard; F-08: a refused copy is seen.
    await listen(p);
    await p.evaluate(() => {
      const ui = globalThis as unknown as { uiButton: { state: (el: Element, s: string) => void } };
      ui.uiButton.state(document.querySelector("#cat-btn-progress")!, "done");
    });
    await pause(400);
    const done = await heard(p);
    await p.evaluate(() => {
      const ui = globalThis as unknown as { uiButton: { state: (el: Element, s: string) => void } };
      ui.uiButton.state(document.querySelector("#cat-btn-progress-fail")!, "failed");
    });
    await pause(400);
    const failed = await heard(p);
    check(
      done.some((t) => t.startsWith("polite:")) && failed.some((t) => t.startsWith("assertive:")),
      `progress button: Done and Failed must be announced (${JSON.stringify({ done, failed })})`,
    );
    const copy = await p.evaluate(async () => {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText: () => Promise.reject(new Error("refused")) },
      });
      document.execCommand = () => false;
      const button = document.querySelector<HTMLElement>("#cat-copy")!;
      const shown = (s: string) => {
        const el = button.querySelector(s);
        const style = el && getComputedStyle(el);
        return !!style && style.display !== "none" && style.visibility === "visible";
      };
      const rest = shown(".btn__copy-failed");
      button.click();
      await new Promise((r) => setTimeout(r, 500));
      return {
        rest,
        words: shown(".btn__copy-failed"),
        cross: shown(".btn__copy-cross"),
        label: shown(".btn__copy-label"),
        text: button.querySelector(".btn__copy-failed")?.textContent?.trim(),
      };
    });
    check(
      !copy.rest && copy.words && copy.cross && !copy.label && copy.text === "Could not copy.",
      `copy: a refused copy must show its words and a cross (${JSON.stringify(copy)})`,
    );
  });

  // F-10: long button labels in a phone dialog's footer stay on screen.
  for (const name of ["modal", "sheet"]) {
    await r3At(group, name, { width: 390, height: 800, touch: true }, async (p) => {
      const opener = name === "modal" ? '[data-modal-open="#cat-modal-1"]' : '[data-sheet-open="#cat-sheet-form"]';
      await dom(p, opener);
      await pause(700);
      const boxes = await p.evaluate((n) => {
        const footer = document.querySelector(`dialog:modal .${n}__footer`)!;
        footer.innerHTML = '<button class="btn btn--outline">Abbrechen</button>' +
          '<button class="btn">Arbeitsbereich mit allen Projekten endgültig löschen lassen</button>';
        const f = footer.getBoundingClientRect();
        return [...footer.children].map((b) => {
          const r = b.getBoundingClientRect();
          return [r.left >= f.left, r.right <= f.right + 0.5, b.scrollWidth <= b.clientWidth + 1];
        });
      }, name);
      check(boxes.flat().every(Boolean), `${name}: a long footer button is cut off at 390 (${JSON.stringify(boxes)})`);
    });
  }

  await r3At(group, "sheet", {}, async (p) => {
    await returns(p, "sheet", '[data-sheet-open="#cat-sheet-end"]', "#cat-sheet-end:modal", {
      Escape: escape,
      "its ×": (q) => enter(q, "#cat-sheet-end .sheet__close", 0),
      "the backdrop": outside,
    });
  });

  /* Dropdown */
  await r3At(group, "dropdown", {}, async (p) => {
    await returns(p, "dropdown", '[data-toggle="#cat-dd-plain-panel"]', "#cat-dd-plain-panel:not([hidden])", {
      Escape: escape,
      "a press outside": outside,
    });
    await add(
      p,
      render(Dropdown({
        id: "r3f-dd",
        trigger: "Actions",
        searchable: false,
        items: [{ label: "Edit", href: "#", attrs: { id: "r3f-first" } }, { label: "Copy", href: "#" }],
      })),
    );
    const trigger = '[data-toggle="#r3f-dd-panel"]';
    await enter(p, trigger);
    const first = await p.evaluate(() => !!document.activeElement?.closest("#r3f-dd-panel li:first-child"));
    const popup = await p.$eval(trigger, (el) => el.getAttribute("aria-haspopup"));
    check(first, `dropdown: opened from the keyboard, focus is on ${await focused(p)}, not its first item`);
    check(!!popup, "dropdown: the trigger does not say it opens a popup");
    await escape(p);
    await pause(400);
    await p.click(trigger);
    await pause(400);
    check(
      await p.evaluate(() => !document.activeElement?.closest("#r3f-dd-panel")),
      "dropdown: opened with the mouse, focus must stay on the trigger",
    );
  });

  // F-09: in a clipping box, right to left, the panel hangs from the same edge as outside one.
  await r3At(group, "dropdown", { rtl: true }, async (p) => {
    const one = (id: string, align: "start" | "end") =>
      render(
        Dropdown({ id, align, trigger: "Open the menu", searchable: false, items: [{ label: "Edit", href: "#" }] }),
      );
    for (const align of ["start", "end"] as const) {
      await add(
        p,
        `<div style="padding-inline:300px">${one(`r3f-free-${align}`, align)}</div>` +
          `<div data-dropdown-clip style="padding-inline:300px;overflow:auto">${one(`r3f-clip-${align}`, align)}</div>`,
      );
      const edges: number[] = [];
      for (const id of [`r3f-free-${align}`, `r3f-clip-${align}`]) {
        await p.click(`[data-toggle="#${id}-panel"]`);
        await pause(400);
        edges.push(
          await p.evaluate(
            (i, a) => {
              const t = document.querySelector(`[data-toggle="#${i}-panel"]`)!.getBoundingClientRect();
              const r = document.querySelector(`#${i}-panel`)!.getBoundingClientRect();
              return Math.round(a === "start" ? r.right - t.right : r.left - t.left);
            },
            id,
            align,
          ),
        );
        await escape(p);
        await pause(300);
      }
      check(
        Math.abs(edges[0]) <= 1 && Math.abs(edges[1]) <= 1,
        `dropdown right to left, align ${align}: panel off its trigger's edge by ${edges[0]}px, clipped ${edges[1]}px`,
      );
    }
  });

  await r3At(group, "context-menu", {}, async (p) => {
    const card = "#cat-ctx-card";
    const open = async (q: Page) => {
      await q.$eval(card, (el) => {
        el.scrollIntoView({ block: "center", behavior: "instant" });
        const at = el.matches("a[href], button, [tabindex]")
          ? el
          : el.querySelector("a[href], button") ?? (el.setAttribute("tabindex", "0"), el);
        (at as HTMLElement).focus();
      });
      await scrolled(q);
      await q.keyboard.down("Shift");
      await q.keyboard.press("F10");
      await q.keyboard.up("Shift");
      await pause(400);
    };
    await returns(p, "context menu", card, "#cat-ctx-menu:not([hidden])", {
      Escape: escape,
      "the page scrolling": (q) => q.evaluate(() => scrollBy({ top: 80, behavior: "instant" })),
    }, open);
    // Opened from a link inside an element that takes no focus itself.
    await add(p, '<div data-context-menu="#cat-ctx-menu"><a href="#" id="r3f-in">Row</a></div>');
    await p.focus("#r3f-in");
    await p.keyboard.down("Shift");
    await p.keyboard.press("F10");
    await p.keyboard.up("Shift");
    await pause(300);
    await escape(p);
    await pause(400);
    check(
      await focused(p) === "#r3f-in",
      `context menu: focus went to ${await focused(p)}, not the link it opened from`,
    );
  });

  /* Popover */
  await r3At(group, "popover", {}, async (p) => {
    const own = await p.evaluate(() => {
      const t = document.querySelector("#cat-pop-center")!.closest("[data-popover]")!
        .querySelector("[data-popover-trigger]")!;
      t.id = "r3f-pop";
      return t.getAttribute("aria-haspopup");
    });
    check(own === "dialog", `popover: the trigger's aria-haspopup is ${own}, not dialog`);
    await returns(p, "popover", "#r3f-pop", "#cat-pop-center:not([hidden])", {
      Escape: escape,
      "a press outside": outside,
    });
    // F-21: named by the trigger that opened it.
    await enter(p, "#r3f-pop");
    const name = await p.$eval("#cat-pop-center", (el) => ({
      own: el.getAttribute("aria-label"),
      by: document.getElementById(el.getAttribute("aria-labelledby") ?? "")?.textContent?.trim(),
    }));
    check(!!(name.own || name.by), `popover: the panel has no name (${JSON.stringify(name)})`);
    // F-12: focus moving on closes it.
    for (
      let i = 0;
      i < 8 && await p.evaluate(() => !!document.activeElement?.closest("#cat-pop-center, #r3f-pop"));
      i++
    ) {
      await p.keyboard.press("Tab");
    }
    await pause(400);
    check(
      await p.$eval("#cat-pop-center", (el) => (el as HTMLElement).hidden),
      `popover: still open after focus moved on to ${await focused(p)}`,
    );
    // A detached panel takes focus from the keyboard and gives it back.
    await p.evaluate(() => {
      document.querySelector('[data-popover-trigger="#cat-pop-shared"]')!.id = "r3f-shared";
    });
    await enter(p, "#r3f-shared");
    const inside = await p.evaluate(() => !!document.activeElement?.closest("#cat-pop-shared"));
    await escape(p);
    await pause(400);
    check(
      inside && await focused(p) === "#r3f-shared",
      `popover: a detached panel opened by key: focus inside ${inside}, then on ${await focused(p)}`,
    );
  });

  /* Tooltip */
  await r3At(group, "modal", {}, async (p) => {
    // F-17: one Escape closes the bubble, the next the dialog.
    await p.$eval("#cat-modal-1 .modal__footer", (el) => {
      el.insertAdjacentHTML("beforeend", '<button class="btn" id="r3f-tip" data-tip="More about this">?</button>');
    });
    await dom(p, '[data-modal-open="#cat-modal-1"]');
    await pause(500);
    await p.hover("#r3f-tip");
    await pause(500);
    const state = () =>
      p.evaluate(() => ({
        tip: !!document.querySelector("#ui-tip.is-open:not(.is-closing)"),
        dialog: document.querySelector<HTMLDialogElement>("#cat-modal-1")!.open,
      }));
    const shown = await state();
    await escape(p);
    await pause(400);
    const once = await state();
    await escape(p);
    await pause(500);
    const twice = await state();
    check(
      shown.tip && !once.tip && once.dialog && !twice.dialog,
      `tip in a modal: Escape must close the bubble, then the dialog (${JSON.stringify({ shown, once, twice })})`,
    );
  });

  // D-02: a tap shows the tip of something a tap does not activate.
  await r3At(group, "uptime-bar", { width: 390, height: 800, touch: true }, async (p) => {
    const day = "#cat-uptime-tip [data-tip]:not(.uptime__day--older)";
    await p.$eval(day, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await pause(700);
    const open = () =>
      p.evaluate(() => {
        const tip = document.querySelector("#ui-tip.is-open:not(.is-closing)");
        return tip?.textContent ?? "";
      });
    await p.tap(day);
    await pause(400);
    const shown = await open();
    await p.touchscreen.tap(200, 5);
    await pause(500);
    const gone = await open();
    check(!!shown && !gone, `uptime day: a tap showed "${shown}", a tap elsewhere left "${gone}"`);
  });

  /* Tour */
  await r3At(group, "tour", {}, async (p) => {
    const starter = '[data-tour-start="#cat-tour-1"]';
    const running = "#cat-tour-1:not([hidden])";
    const scrim = async () => {
      await p.mouse.move(4, 4);
      await p.mouse.down();
      await p.mouse.up();
    };
    const said = () => p.$eval("#cat-tour-1 [data-tour-progress]", (el) => el.textContent?.trim() ?? "");
    await returns(p, "tour", starter, running, {
      Escape: escape,
      Skip: (q) => enter(q, "#cat-tour-1 [data-tour-skip]", 0),
      "Escape after a press on its scrim": async (q) => {
        await scrim();
        await escape(q);
      },
    });
    // F-06: the arrows too. F-04: the page stays put.
    await enter(p, starter, 900);
    const before = await said();
    await scrim();
    await p.keyboard.press("ArrowRight");
    await pause(900);
    const next = await said();
    check(before !== next, `tour: → did nothing after a press on the scrim (${before})`);
    const y = await p.evaluate(() => scrollY);
    await p.mouse.wheel({ deltaY: 300 });
    await pause(300);
    check(await p.evaluate(() => scrollY) === y, "tour: a wheel over the scrim scrolled the page behind it");
    await escape(p);
    await pause(500);
    // F-24: a step whose target is gone is not counted, and the count has no holes.
    await p.evaluate(() => document.querySelector("#cat-tour-t2")!.remove());
    await enter(p, starter, 700);
    const counts = [await said()];
    for (let i = 0; i < 2; i++) {
      await p.keyboard.press("ArrowRight");
      await pause(700);
      counts.push(await said());
    }
    const numbers = counts.map((t) => (t.match(/\d+/g) ?? []).join("/"));
    check(numbers.join() === "1/3,2/3,3/3", `tour: with one target missing it counts ${numbers.join()}`);
    // Named once by the tour and the step's own title.
    const name = await p.$eval("#cat-tour-1-card", (el) => ({
      ids: el.getAttribute("aria-labelledby")?.split(" ") ?? [],
      label: el.getAttribute("aria-label"),
    }));
    check(
      !!name.label && name.ids[0] === "cat-tour-1-card" && /-title$/.test(name.ids[1] ?? ""),
      `tour: its aria-label and its step's title must both name it (${JSON.stringify(name)})`,
    );
    await escape(p);
  });
  await r3At(group, "tour", {}, async (p) => {
    await add(
      p,
      render(html`${Tour({ id: "r3f-tour", headingLevel: 2, steps: [{ title: "Cost $& more", body: "x" }] })}`),
    );
    check(await p.$("#r3f-tour h2#r3f-tour-step-1-title") !== null, "tour: headingLevel did not set the title's level");
  });

  /* Inbox, StatusIsland, LikeButton */
  await r3At(group, "inbox", {}, async (p) => {
    check(
      await p.$eval("#cat-inbox-float .inbox__trigger", (el) => el.getAttribute("aria-haspopup")) === "dialog",
      "inbox: the bell does not say it opens a dialog",
    );
    await returns(p, "inbox", "#cat-inbox-float .inbox__trigger", "#cat-inbox-float-panel:not([hidden])", {
      Escape: escape,
      "a press outside": outside,
    });
  });
  await r3At(group, "status-island", {}, async (p) => {
    const island = "#cat-island-bottom";
    const show = (data: object) =>
      p.evaluate(
        (s, d) => (globalThis as unknown as Ui).uiStatusIsland.show(document.querySelector(s)!, d),
        island,
        data,
      ).then(() => pause(400));
    await show({ state: "busy", text: "Uploading", detail: ["a.png", "b.png"], progress: 0.42 });
    const bar = await p.$eval(`${island} [role="progressbar"]`, (el) => ({
      now: el.getAttribute("aria-valuenow"),
      hidden: (el as HTMLElement).hidden,
      named: !!(el.getAttribute("aria-label") || el.getAttribute("aria-labelledby")),
    }));
    check(bar.now === "42" && !bar.hidden && bar.named, `status island: its progress reads ${JSON.stringify(bar)}`);
    await returns(p, "status island", `${island} [data-island-toggle]`, `${island}-detail:not([hidden])`, {
      Escape: escape,
      "a press outside": outside,
    });
  });
  await r3At(group, "like-button", {}, async (p) => {
    // F-16: what the press changed goes back when the post fails.
    const read = () =>
      p.$eval("#cat-like-form", (el) => {
        const b = el.matches("button") ? el : el.querySelector("button")!;
        return [b.getAttribute("aria-pressed"), (b as HTMLButtonElement).value, b.textContent?.replace(/\s+/g, " ")];
      });
    await p.evaluate(() => {
      const el = document.querySelector("#cat-like-form")!;
      const form = el.closest("form")!;
      // Only this check's events answer the press, not the page's stand-in runtime.
      form.setAttribute("data-action", "?r3f-like");
      form.addEventListener("submit", (e) => (e.preventDefault(), e.stopPropagation()));
    });
    const before = await read();
    await dom(p, (await p.$("button#cat-like-form")) ? "#cat-like-form" : "#cat-like-form button");
    await pause(300);
    const pressed = await read();
    await p.evaluate(() => {
      const form = document.querySelector("#cat-like-form")!.closest("form")!;
      const url = form.getAttribute("data-action") ?? form.action;
      form.dispatchEvent(new CustomEvent("rapid:request", { bubbles: true, detail: { url, method: "POST" } }));
      form.dispatchEvent(new CustomEvent("rapid:error", { bubbles: true, detail: { status: 500, body: "" } }));
    });
    await pause(900);
    const after = await read();
    check(
      pressed[0] !== before[0] && after[0] === before[0] && after[1] === before[1],
      `like: a failed post was not rolled back (${JSON.stringify({ before, pressed, after })})`,
    );
  });

  /* Toast, Alert, Banner, Consent: dismissed from the keyboard */
  await r3At(group, "toast", {}, async (p) => {
    await listen(p);
    await p.evaluate(() => {
      document.querySelector("#toast-region")!.dispatchEvent(
        new CustomEvent("rapid:notice", { bubbles: true, detail: { text: "Saved <b>$&</b>", kind: "success" } }),
      );
      document.body.dispatchEvent(
        new CustomEvent("rapid:notice", { bubbles: true, detail: { text: "Not sent", kind: "error" } }),
      );
    });
    await pause(600);
    const notices = await p.$$eval("#toast-region > .toast", (els) =>
      els.map((el) =>
        [
          el.className.match(/toast--(success|danger|info|warning)/)?.[1],
          el.querySelector("[data-toast-text]")?.textContent?.trim(),
        ].join(":")
      ));
    check(
      notices.includes("success:Saved <b>$&</b>") && notices.includes("danger:Not sent"),
      `toast: rapid:notice showed ${JSON.stringify(notices)}`,
    );
    check((await heard(p)).some((t) => t.includes("Not sent")), "toast: a notice was not announced");
    await p.focus("#cat-toast-hotkey");
    await p.$eval("#toast-region > .toast:last-of-type [data-dismiss]", (el) => (el as HTMLElement).focus());
    await p.keyboard.press("Enter");
    await pause(600);
    check(await focused(p) !== "body", "toast: dismissed from the keyboard, focus fell to the page");

    // F-11: text and meta are two sentences.
    await heard(p);
    await dom(p, '[data-toast-open="#cat-toast-text-template"]');
    await pause(700);
    const parts = await p.$eval("#toast-region > .toast:last-of-type", (el) => ({
      text: el.querySelector("[data-toast-text]")?.textContent?.trim() ?? "",
      meta: el.querySelector("[data-toast-meta]")?.textContent?.trim() ?? "",
    }));
    const line = (await heard(p)).join(" | ");
    check(
      !!parts.meta && line.includes(`${parts.text.replace(/\.$/, "")}. ${parts.meta}`),
      `toast: the announcement runs its parts together (${line}; ${JSON.stringify(parts)})`,
    );
  });
  await r3At(group, "banner", {}, async (p) => {
    await enter(p, "#cat-banner-dismiss [data-dismiss]");
    check(await focused(p) !== "body", "banner: dismissed from the keyboard, focus fell to the page");
  });
  await r3At(group, "consent", {}, async (p) => {
    await p.$eval(
      "#cat-consent-banner [data-consent-reject], #cat-consent-banner button",
      (el) => (el as HTMLElement).focus(),
    );
    await p.keyboard.press("Enter");
    await pause(600);
    const left = await p.$eval("#cat-consent-banner", (el) => (el as HTMLElement).hidden);
    check(
      left && await focused(p) !== "body",
      `consent: answered by key (hidden ${left}), focus on ${await focused(p)}`,
    );
  });

  // F-22, F-23: the accent alert is its own colour; danger does not wear warning's icon.
  await r3At(group, "alert", { still: true }, async (p) => {
    const seen = await p.evaluate(() => {
      const probe = document.createElement("i");
      probe.style.color = "var(--color-accent)";
      document.body.append(probe);
      const accent = getComputedStyle(probe).color;
      const at = (tone: string) =>
        [...document.querySelectorAll(`#cat-alert .alert--${tone}`)]
          .find((el) => tone === "accent" || el.querySelector(".alert__icon svg"))!;
      const look = (tone: string) => getComputedStyle(at(tone));
      const plain = at("accent").cloneNode(true) as Element;
      plain.classList.remove("alert--accent");
      at("accent").after(plain);
      const ground = getComputedStyle(plain).backgroundColor;
      const icon = (tone: string) => at(tone).querySelector(".alert__icon svg")!.innerHTML;
      return {
        edge: look("accent").borderInlineStartColor === accent,
        ground: look("accent").backgroundColor !== ground,
        icons: icon("danger") !== icon("warning"),
      };
    });
    check(seen.edge && seen.ground, `alert: the accent tone draws no accent (${JSON.stringify(seen)})`);
    check(seen.icons, "alert: danger and warning share one icon");
  });

  /* Unlock, LockScreen */
  await r3At(group, "unlock", { reduced: true }, async (p) => {
    for (const effect of ["doors", "vanish", "dust", "fold"]) {
      const root = `#cat-unlock-${effect}`;
      const field = `${root} input[type="password"]`;
      await p.$eval(root, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      await p.focus(field);
      await p.keyboard.type("nope");
      await p.keyboard.press("Enter");
      await pause(1500);
      // Focus was in the field before the submit too, so also see the refusal itself: the field comes back empty.
      const [on, left] = await p.evaluate((s) => {
        const input = document.querySelector<HTMLInputElement>(s);
        return [document.activeElement === input, input?.value ?? null] as const;
      }, field);
      check(
        left === "",
        `unlock ${effect}, reduced motion: the wrong passphrase was not refused (field holds "${left}")`,
      );
      check(on, `unlock ${effect}, reduced motion: refused, focus is on ${await focused(p)}, not the field`);
    }
  });
  for (const reduced of [false, true]) {
    await r3At(group, "lock-screen", { reduced }, async (p) => {
      const lock = '[data-lock-now="#cat-lock"]';
      const y = () => p.evaluate(() => Math.round(scrollY));
      await enter(p, lock, 900);
      const top = await y();
      await p.mouse.move(5, 5);
      await p.mouse.wheel({ deltaY: 300 });
      await pause(200);
      check(await y() === top, "lock screen: a wheel scrolled the page behind it");
      const field = '#cat-lock input[type="password"]';
      await p.focus(field);
      await p.keyboard.type("nope");
      await p.keyboard.press("Enter");
      await pause(1800);
      check(
        await p.evaluate((s) => document.activeElement === document.querySelector(s), field),
        `lock screen (reduced ${reduced}): refused, focus is on ${await focused(p)}`,
      );
      const word = await p.$eval(
        "#cat-lock",
        (el) =>
          el.closest(".cat-case")?.querySelector("[data-demo-match]")?.getAttribute("data-demo-match") ??
            document.querySelector("[data-demo-match]")?.getAttribute("data-demo-match") ?? "",
      );
      await p.$eval(field, (el) => (el as HTMLInputElement).value = "");
      await p.focus(field);
      await p.keyboard.type(word.split("=").at(-1)!);
      await p.keyboard.press("Enter");
      await pause(3500);
      const open = await p.$eval("#cat-lock", (el) => (el as HTMLDialogElement).open);
      check(!open && await focused(p) !== "body", `lock screen: unlocked (open ${open}), focus on ${await focused(p)}`);
    });
  }

  // X1-11: a swipe action that posts asks first, by the same dialog.
  await r3At(group, "effects", {}, async (p) => {
    await add(
      p,
      render(SwipeRow({
        id: "r3f-swipe",
        item: "Draft",
        content: html`Draft`,
        actions: { end: [{ label: "Delete", tone: "info", post: "/x", confirm: "The draft goes for good." }] },
      })),
    );
    const seen = await p.evaluate(async () => {
      let sent = 0;
      document.querySelector("#r3f-swipe")!.addEventListener("submit", (e) => (e.preventDefault(), sent++));
      document.querySelector<HTMLElement>("#r3f-swipe .swipe-row__action")!.click();
      await new Promise((r) => setTimeout(r, 400));
      const dialog = document.querySelector("dialog:modal");
      const asked = !!dialog?.textContent?.includes("The draft goes for good.");
      const early = sent;
      dialog?.querySelector<HTMLElement>("[data-confirm-ok]")?.click();
      await new Promise((r) => setTimeout(r, 600));
      return { asked, early, sent };
    });
    check(
      seen.asked && seen.early === 0 && seen.sent === 1,
      `swipe action: confirm must ask, then post once (${JSON.stringify(seen)})`,
    );
  });
}

/* ---------------------------------------------------------------------------
 * decidedOverlays: dialogs, tips, menus and banners: what the owner decided.
 * Decisions round (2026-12-25). Owned by one builder. Nothing outside this function changes with it.
 * ------------------------------------------------------------------------- */
export async function decidedOverlays(group: string): Promise<void> {
  /** The id of what has focus, else its first class, else its tag. */
  const focus = (p: Page) =>
    p.evaluate(() => {
      const el = document.activeElement;
      return el?.id || el?.classList[0] || el?.tagName.toLowerCase() || "none";
    });
  const centred = (p: Page, sel: string) =>
    p.$eval(sel, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));

  // 3 (F-15): a dialog with a form opens on its first field; without one, or by touch, on its ×.
  await r3At(group, "modal", {}, async (p) => {
    const open = async (id: string) => {
      await centred(p, `[data-modal-open="#${id}"]`);
      await p.click(`[data-modal-open="#${id}"]`);
      await pause(400);
      return await focus(p);
    };
    const shut = async () => {
      await p.keyboard.press("Escape");
      await pause(400);
    };
    const plain = await open("cat-modal-1");
    check(plain === "modal__close", `modal: without a form focus should start on the ×, not ${plain}`);
    await shut();
    const first = await open("cat-modal-reset");
    check(first === "cat-mr-name", `modal: with a form focus should start on the first field, not ${first}`);
    // Closing it from that field is not leaving it empty by mistake.
    await p.$eval("#cat-modal-reset", (el) => el.removeAttribute("data-dialog-reset-on-close"));
    await p.click("#cat-modal-reset .modal__close");
    await pause(500);
    const left = await p.$eval("#cat-modal-reset", (el) => ({
      open: (el as HTMLDialogElement).open,
      errors: el.querySelectorAll(".form-field__error, [aria-invalid='true'], [data-touched]").length,
    }));
    check(
      !left.open && left.errors === 0,
      `modal: closed with × from its untouched first field, the form kept an error (${JSON.stringify(left)})`,
    );
    await p.$eval("#cat-mr-at", (el) => el.setAttribute("autofocus", ""));
    const marked = await open("cat-modal-reset");
    check(marked === "cat-mr-at", `modal: focus should start on the field marked autofocus, not ${marked}`);
    await shut();

    // From the keyboard; past a hidden, a disabled and a read-only field; the checked radio; not a field below the fold.
    const made = await p.evaluate(() => {
      const ui = (globalThis as unknown as { uiDialog: Record<string, (el: Element, o?: unknown) => void> }).uiDialog;
      const start = (body: string) => {
        const dialog = document.createElement("dialog");
        dialog.className = "modal";
        dialog.innerHTML = `<button type="button" data-modal-close>x</button><div class="modal__body">${body}</div>`;
        document.body.append(dialog);
        ui.open(dialog);
        const el = document.activeElement as HTMLElement;
        const box = dialog.querySelector(".modal__body")!.getBoundingClientRect();
        const r = el.getBoundingClientRect();
        const out = {
          id: el.id,
          seen: r.top >= box.top - 1 && r.bottom <= box.bottom + 1,
          top: dialog.querySelector(".modal__body")!.scrollTop,
        };
        dialog.remove();
        return out;
      };
      return {
        skips: start(
          '<input type="hidden"><input id="d-off" disabled><input id="d-read" readonly>' +
            '<div hidden><input id="d-hid"></div><textarea id="d-text"></textarea>',
        ).id,
        radio: start('<input type="radio" name="d-r" id="d-r1"><input type="radio" name="d-r" id="d-r2" checked>').id,
        long: start(`${"<p>Long.</p>".repeat(80)}<input id="d-low">`),
        marked: start(`${"<p>Long.</p>".repeat(80)}<input id="d-low" autofocus>`),
      };
    });
    check(
      made.skips === "d-text" && made.radio === "d-r2" && made.long.id !== "d-low" && made.long.top === 0 &&
        made.marked.id === "d-low" && made.marked.seen,
      `modal: the first field to fill in, the checked radio, the top of a long text, and an autofocus below the fold (${
        JSON.stringify(made)
      })`,
    );
  });
  for (const [name, id] of [["modal", "cat-modal-reset"], ["sheet", "cat-sheet-form"]]) {
    await r3At(group, name, { touch: true, width: 390, height: 844 }, async (p) => {
      const trigger = `[data-${name}-open="#${id}"]`;
      await centred(p, trigger);
      await p.tap(trigger);
      await pause(500);
      const on = await focus(p);
      check(on === `${name}__close`, `${name}: opened by touch focus should stay on the ×, not ${on}`);
    });
  }
  await r3At(group, "sheet", {}, async (p) => {
    await p.focus('[data-sheet-open="#cat-sheet-form"]');
    await p.keyboard.press("Enter");
    await pause(500);
    const on = await focus(p);
    check(on === "cat-sheet-name", `sheet: with a form focus should start on the first field, not ${on}`);
  });

  // 9 (F-13): a mouse click on the (i) keeps the help the hover showed.
  await r3At(group, "tooltip", {}, async (p) => {
    const trigger = '[aria-describedby="cat-tip"]';
    const shown = () => p.$eval("#cat-tip", (el) => el.classList.contains("is-open"));
    await centred(p, trigger);
    await p.hover(trigger);
    await pause(300);
    const hovered = await shown();
    await p.click(trigger);
    await pause(400);
    const clicked = await shown();
    await p.click(trigger);
    await pause(400);
    const again = await shown();
    await p.mouse.move(2, 2);
    await pause(500);
    const gone = !(await shown());
    check(
      hovered && clicked && again && gone,
      `tooltip: a mouse click should keep the InfoTip until the pointer leaves (${
        JSON.stringify({ hovered, clicked, again, gone })
      })`,
    );
    await p.click(trigger);
    await pause(400);
    const back = await shown();
    await p.keyboard.press("Escape");
    await pause(400);
    check(back && !(await shown()), "tooltip: Escape should hide an InfoTip a click kept");
  });

  // 20l: Popover, Dropdown and ContextMenu say when they open and close.
  const record = (p: Page, name: string) =>
    p.evaluate((n) => {
      const seen: string[] = [];
      (globalThis as unknown as { seen: string[] }).seen = seen;
      for (const what of ["open", "close"]) {
        document.addEventListener(`${n}:${what}`, (event) => {
          const root = event.target as HTMLElement;
          const { trigger } = (event as CustomEvent).detail;
          const expanded = trigger?.getAttribute("aria-expanded");
          seen.push(`${what} ${root.classList[0]} ${trigger?.textContent.trim().split("\n")[0]} ${expanded}`);
        });
      }
    }, name);
  /** What fired since the last call. */
  const heard = (p: Page) => p.evaluate(() => (globalThis as unknown as { seen: string[] }).seen.splice(0).join(", "));
  const expect = async (p: Page, what: string, wanted: string) => {
    await pause(350);
    const got = await heard(p);
    check(got === wanted, `${what}: expected "${wanted}", heard "${got}"`);
  };
  await r3At(group, "popover", {}, async (p) => {
    await record(p, "popover");
    const own = '[data-popover-trigger][aria-controls="cat-pop-start"]';
    // The one the server rendered open closes at the press outside it, and only then speaks.
    await centred(p, own);
    await p.click(own);
    await expect(
      p,
      "popover: opened by its trigger, the open one closing",
      "close popover Open false, open popover start true",
    );
    await p.click(own);
    await expect(p, "popover: closed by its trigger", "close popover start false");
    await p.click(own);
    await p.keyboard.press("Escape");
    await expect(p, "popover: Escape", "open popover start true, close popover start false");
    const shared = (n: number) => `[data-popover-trigger="#cat-pop-shared"]:nth-of-type(${n})`;
    await centred(p, shared(1));
    await p.click(shared(1));
    await p.$eval(shared(2), (el) => (el as HTMLElement).click());
    await expect(
      p,
      "popover: a second trigger takes the panel",
      "open popover spring-sale true, close popover spring-sale false, open popover launch-week true",
    );
  });
  await r3At(group, "dropdown", {}, async (p) => {
    await record(p, "dropdown");
    const trigger = "#cat-dd-items .dropdown__trigger";
    const opened = "open dropdown File true";
    const closed = "close dropdown File false";
    await centred(p, trigger);
    await p.click(trigger);
    await expect(p, "dropdown: opened", opened);
    await p.click(trigger);
    await expect(p, "dropdown: closed by its trigger", closed);
    const ways: Record<string, () => Promise<void>> = {
      Escape: () => p.keyboard.press("Escape"),
      "a press outside": () => p.mouse.click(5, 5),
      "a pick": () =>
        p.$eval("#cat-dd-items-panel .dropdown__body button:not([data-toggle])", (el) => (el as HTMLElement).click()),
      "focus leaving": () => p.$eval("#cat-dd-plain .dropdown__trigger", (el) => (el as HTMLElement).focus()),
    };
    for (const [how, close] of Object.entries(ways)) {
      await p.focus(trigger);
      await p.keyboard.press("ArrowDown");
      await pause(200);
      await close();
      await expect(p, `dropdown: opened by a key, closed by ${how}`, `${opened}, ${closed}`);
    }
  });
  await r3At(group, "context-menu", {}, async (p) => {
    await record(p, "context-menu");
    const card = "#cat-ctx-card";
    await p.$eval(card, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await scrolled(p);
    const name = await p.$eval(card, (el) => el.textContent!.trim().split("\n")[0]);
    await p.click(card, { button: "right" });
    await expect(p, "context menu: right-click", `open context-menu ${name} null`);
    await p.keyboard.press("Escape");
    await expect(p, "context menu: Escape", `close context-menu ${name} null`);
  });

  // 20m: the consent banner is announced when it appears by itself; focus stays put.
  await r3At(group, "consent", {}, async (p) => {
    const spoken = () =>
      p.evaluate(() => {
        const said: string[] = [];
        const live = (globalThis as unknown as { uiLive: { announce: (t: string | string[]) => void } }).uiLive;
        const real = live.announce;
        live.announce = (text) => {
          said.push([text].flat().join(" | "));
          real(text);
        };
        const old = document.querySelector("#cat-consent-banner")!;
        const fresh = old.cloneNode(true) as HTMLElement;
        fresh.removeAttribute("data-consent-ready");
        fresh.hidden = true;
        old.replaceWith(fresh);
        return new Promise<{ said: string[]; shown: boolean; polite: string; focus: string }>((done) =>
          setTimeout(() => {
            live.announce = real;
            done({
              said,
              shown: !fresh.hidden,
              polite: document.querySelector('[data-ui-announcer="polite"]')?.textContent ?? "",
              focus: document.activeElement?.tagName ?? "",
            });
          }, 300)
        );
      });
    const words = "Cookies for analytics? Acme would use a sample analytics script to count visits.";
    const first = await spoken();
    check(
      first.shown && first.said.length === 1 && first.polite === words && first.focus === "BODY",
      `consent: shown on a first visit it should be announced once, politely, focus unmoved (${JSON.stringify(first)})`,
    );
    await p.evaluate(() => localStorage.setItem("cat-consent", "denied"));
    const later = await spoken();
    check(!later.shown && !later.said.length, `consent: answered already, yet announced (${JSON.stringify(later)})`);
  });
}
