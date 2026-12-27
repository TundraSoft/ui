/// <reference lib="dom" />
/**
 * Choosing from a list: Select, Combobox, tag fields, choices, and the closed field every picker shares.
 */
import type { Page } from "puppeteer-core";
import { axePass, browser, check, fail, fileOf, pause, r3At, root } from "./harness.ts";

/**
 * Creatable Combobox and tag fields (2026-12-02): a "Create …" row for text
 * that names nothing yet — on the page and from the route —, what is
 * posted for a created value, tokens from Enter, a separator, a paste, an
 * IME, a blur and a submit, the rules a tag is refused by and where the
 * reason shows, the keyboard between tokens, reset, right-to-left, a
 * phone's width, the page without its script and what a screen reader is
 * told.
 */
export async function tokenFields(group: string): Promise<void> {
  if (group !== "forms") return;
  const { render } = await import("@tundralibs/rapid/ui");
  const { Combobox, ComboboxList } = await import("../../../components/combobox/combobox.ts");
  const file = fileOf("combobox");

  /** What the page records: the component's events and every submit that got through. */
  const record = () => {
    const w = window as unknown as { __ev: string[]; __subs: string[] };
    w.__ev = [];
    w.__subs = [];
    for (const type of ["combobox:create", "combobox:change", "combobox:pick"]) {
      document.addEventListener(type, (e) => {
        const d = (e as CustomEvent).detail;
        const id = (e.target as HTMLElement).querySelector("input[id]")?.id;
        w.__ev.push(
          `${type.slice(9)}@${id}:${d.values?.join("|") ?? d.value}${d.created ? "*" : ""}`,
        );
      });
    }
    // Bubbling, on the document: reached only by a submit nothing stopped.
    document.addEventListener("submit", (e) => {
      const form = e.target as HTMLFormElement;
      e.preventDefault();
      const data = new FormData(form) as unknown as Iterable<[string, string]>;
      w.__subs.push(`${form.id}?${[...data].map(([k, v]) => `${k}=${v}`).join("&")}`);
    });
  };
  type Options = { width?: number; js?: boolean; fragments?: Record<string, string> };
  const open = async (o: Options = {}) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width: o.width ?? 1280, height: 900 });
    if (o.js === false) await p.setJavaScriptEnabled(false);
    else {
      p.on("pageerror", (e) => fail(`${file} (tokens): pageerror: ${e}`));
      await p.evaluateOnNewDocument(record);
    }
    // A stand-in for the runtime: the fragment the route would send for ?q=.
    if (o.fragments) {
      await p.evaluateOnNewDocument((fragments: Record<string, string>) => {
        const w = window as unknown as { rapid: unknown; __swaps: string[] };
        w.__swaps = [];
        w.rapid = {
          swap: (url: string, target: string) =>
            new Promise((done) => {
              const q = new URL(url, location.href).searchParams.get("q") ?? "";
              w.__swaps.push(q);
              setTimeout(() => {
                const el = document.querySelector(target);
                if (!el || !(q in fragments)) return done(false);
                el.innerHTML = fragments[q];
                done(true);
              }, 20);
            }),
        };
      }, o.fragments);
    }
    await p.goto(`file://${root}/${file}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };
  const events = (p: Page) =>
    p.evaluate(() => {
      const w = window as unknown as { __ev: string[] };
      return w.__ev.splice(0);
    });
  const submits = (p: Page) =>
    p.evaluate(() => {
      const w = window as unknown as { __subs: string[] };
      return w.__subs.splice(0);
    });
  /** Everything a step can change, read off the field whose text box is `#id`. */
  const state = (p: Page, id: string) =>
    p.evaluate((id) => {
      const input = document.getElementById(id) as HTMLInputElement;
      const box = input.closest("[data-combobox]")!;
      const list = document.getElementById(`${id}-list`);
      const seen = (el: Element | null) => !!el && (el as HTMLElement).offsetParent !== null;
      const at = document.activeElement;
      return {
        tokens: [...box.querySelectorAll(".combobox__token")].map((t) => t.textContent!.trim()),
        posted: [...box.querySelectorAll<HTMLInputElement>("input[name]")].filter((i) => !i.disabled).map((i) =>
          `${i.name}=${i.value}`
        ),
        text: input.value,
        open: !!list && !list.hidden,
        rows: list
          ? [...list.querySelectorAll('[role="option"]:not(.combobox__empty)')].filter(seen).map((r) =>
            r.hasAttribute("data-combobox-create")
              ? `+${r.querySelector(".combobox__option-label")!.textContent}`
              : r.getAttribute("data-value")
          )
          : [],
        active: list?.querySelector("[data-active]")?.getAttribute("data-value") ?? null,
        notes: list ? [...list.querySelectorAll(".combobox__empty")].filter(seen).map((n) => n.textContent) : [],
        focus: at === input
          ? "box"
          : at?.hasAttribute("data-combobox-remove")
          ? `x:${at.getAttribute("data-combobox-remove")}`
          : at?.tagName,
        error: box.querySelector(".form-field__error")?.textContent ?? null,
        invalid: input.getAttribute("aria-invalid"),
        message: input.validationMessage,
        status: document.querySelector("[data-ui-announcer]")?.textContent ?? null,
        summary: box.querySelector("[data-combobox-selected]")?.textContent ?? null,
      };
    }, id);
  /** Focus the text box (centred, so nothing sticky covers it) and optionally type. */
  const into = async (p: Page, id: string, text = "") => {
    await p.$eval(`#${id}`, (el) => {
      el.scrollIntoView({ block: "center", behavior: "instant" });
      (el as HTMLElement).focus();
    });
    if (text) await p.keyboard.type(text);
  };
  const clear = (p: Page, id: string) =>
    p.$eval(`#${id}`, (el) => {
      (el as HTMLInputElement).value = "";
      el.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "deleteContentBackward" }));
    });
  const clickIn = (p: Page, selector: string) => p.$eval(selector, (el) => (el as HTMLElement).click());
  const paste = (p: Page, id: string, text: string) =>
    p.$eval(`#${id}`, (el, text) => {
      const data = new DataTransfer();
      data.setData("text/plain", text);
      const event = new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true });
      el.dispatchEvent(event);
      return event.defaultPrevented;
    }, text);
  const j = JSON.stringify;

  /* ------------------------------------------- Combobox({ tags }) */
  const p = await open();
  // The text box held the list; the script made tokens of it and posts them.
  const start = await state(p, "cat-tags");
  check(
    start.tokens.join() === "design,ops" && start.posted.join() === "tags=design,tags=ops" && start.text === "" &&
      start.summary === "2 added: design, ops." && !start.open,
    `forms: Combobox tags does not turn its list into tokens (${j(start)})`,
  );
  // Enter and a typed comma each end a token; the page hears of both.
  await into(p, "cat-tags", "urgent");
  await p.keyboard.press("Enter");
  await p.keyboard.type("Q4 launch, ");
  await pause(120);
  const typed = await state(p, "cat-tags");
  const typedEvents = await events(p);
  check(
    typed.tokens.join() === "design,ops,urgent,Q4 launch" && typed.text === "" && typed.focus === "box" &&
      typed.status!.endsWith("Q4 launch added.") && typed.summary === "4 added: design, ops, urgent, Q4 launch." &&
      typedEvents.join() ===
        "create@cat-tags:urgent,change@cat-tags:design|ops|urgent,create@cat-tags:Q4 launch,change@cat-tags:design|ops|urgent|Q4 launch",
    `forms: Combobox tags Enter / separator (${j({ typed, typedEvents })})`,
  );
  // A duplicate, however it is cased, adds nothing: its token is outlined and named.
  await p.keyboard.type("  DESIGN");
  await p.keyboard.press("Enter");
  await pause(120);
  const dup = await state(p, "cat-tags");
  const dupOutline = await p.$eval(
    "#cat-tags",
    (el) => getComputedStyle(el.closest("[data-combobox]")!.querySelector(".combobox__token")!).outlineStyle,
  );
  check(
    dup.tokens.length === 4 && dup.text === "" && dup.status!.endsWith("design is already added.") &&
      dupOutline === "solid" && (await events(p)).length === 0,
    `forms: Combobox tags takes a duplicate (${j({ dup, dupOutline })})`,
  );
  // A pasted list: split on the separator and on line breaks, trimmed,
  // de-duplicated against itself and against the tokens. One word is the browser's paste.
  const single = await paste(p, "cat-tags", "plain");
  const listed = await paste(p, "cat-tags", "alpha,  beta\nALPHA, ops,\tgamma ,");
  await pause(120);
  const pasted = await state(p, "cat-tags");
  check(
    !single && listed && pasted.tokens.slice(4).join() === "alpha,beta,gamma" && pasted.text === "" &&
      pasted.status!.endsWith("3 added."),
    `forms: Combobox tags paste (${j({ single, listed, pasted })})`,
  );
  await events(p);
  // Backspace in the empty box selects the last token (its button has
  // focus, the token wears the ring); a second one removes it, politely.
  await p.keyboard.press("Backspace");
  const selected = await state(p, "cat-tags");
  const ring = await p.$eval("#cat-tags", (el) => {
    const tokens = el.closest("[data-combobox]")!.querySelectorAll(".combobox__token");
    return getComputedStyle(tokens[tokens.length - 1]).outlineStyle;
  });
  await p.keyboard.press("Backspace");
  await pause(120);
  const removed = await state(p, "cat-tags");
  check(
    selected.tokens.length === 7 && selected.focus === "x:gamma" && ring === "solid" &&
      removed.tokens.length === 6 && !removed.tokens.includes("gamma") && removed.focus === "box" &&
      removed.status!.endsWith("gamma removed.") && (await events(p)).join() ===
        "change@cat-tags:design|ops|urgent|Q4 launch|alpha|beta",
    `forms: Combobox tags Backspace selects, then removes (${j({ selected, ring, removed })})`,
  );
  // The arrows walk from the start of the box onto the tokens and back;
  // Delete on a token removes it. A click on a token's × leaves focus in the box.
  await p.keyboard.press("ArrowLeft");
  const onLast = (await state(p, "cat-tags")).focus;
  await p.keyboard.press("ArrowLeft");
  const onPrev = (await state(p, "cat-tags")).focus;
  await p.keyboard.press("ArrowRight");
  await p.keyboard.press("ArrowRight");
  const backInBox = (await state(p, "cat-tags")).focus;
  await p.keyboard.press("ArrowLeft");
  await p.keyboard.press("Delete");
  const deleted = await state(p, "cat-tags");
  await p.click('#cat-tags-label ~ .combobox__anchor [data-combobox-remove="urgent"]');
  await pause(120);
  const clicked = await state(p, "cat-tags");
  check(
    onLast === "x:beta" && onPrev === "x:alpha" && backInBox === "box" && deleted.focus === "box" &&
      !deleted.tokens.includes("beta") && clicked.tokens.join() === "design,ops,Q4 launch,alpha" &&
      clicked.focus === "box" && clicked.status!.endsWith("urgent removed."),
    `forms: Combobox tags keyboard between tokens (${j({ onLast, onPrev, backInBox, deleted, clicked })})`,
  );
  // A finger tap on × (as Safari sends it: the click carries no
  // pointerType): focus goes to a neighbouring token, not into the box —
  // that would raise the keyboard over the field.
  await p.$eval('#cat-tags-label ~ .combobox__anchor [data-combobox-remove="alpha"]', (el) => {
    (el as HTMLElement).focus();
    const at = { bubbles: true, cancelable: true, pointerType: "touch", isPrimary: true };
    el.dispatchEvent(new PointerEvent("pointerdown", at));
    el.dispatchEvent(new PointerEvent("pointerup", at));
    el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 }));
  });
  const tapped = await state(p, "cat-tags");
  check(
    tapped.tokens.join() === "design,ops,Q4 launch" && tapped.focus === "x:Q4 launch",
    `forms: Combobox tags, a tap on a token's × moves focus into the box (${j(tapped)})`,
  );
  await pause(1100); // the pointer type is remembered for a second
  // An IME: nothing becomes a token while it composes — not on its comma,
  // not on the Enter that confirms a candidate — and the text it commits does.
  await into(p, "cat-tags");
  const cdp = await p.createCDPSession();
  await cdp.send("Input.imeSetComposition", { text: "にほん,", selectionStart: 4, selectionEnd: 4 });
  await p.$eval("#cat-tags", (el) =>
    el.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Enter", keyCode: 229, isComposing: true, bubbles: true, cancelable: true }),
    ));
  await pause(120);
  const composing = await state(p, "cat-tags");
  await cdp.send("Input.insertText", { text: "日本," });
  await pause(200);
  const composed = await state(p, "cat-tags");
  await cdp.detach();
  check(
    composing.tokens.length === 3 && composing.text === "にほん," &&
      composed.tokens.join() === "design,ops,Q4 launch,日本" &&
      composed.text === "",
    `forms: Combobox tags during an IME composition (${j({ composing, composed })})`,
  );
  // Text left in the box is a tag when focus moves on.
  await into(p, "cat-tags", "left behind");
  await p.keyboard.press("Tab");
  await pause(120);
  const blurred = await state(p, "cat-tags");
  check(
    blurred.tokens[blurred.tokens.length - 1] === "left behind" && blurred.text === "",
    `forms: Combobox tags does not keep text on blur (${j(blurred)})`,
  );

  // The rules, in a validated form: a refused tag stays in the box and the
  // reason is the field's error (form.js), in the danger colour.
  const resting = await p.$eval(
    "#cat-tags-rules",
    (el) => getComputedStyle(el.closest(".combobox__field")!).borderTopColor,
  );
  await into(p, "cat-tags-rules", "Not Valid");
  await p.keyboard.press("Enter");
  await pause(120);
  const badPattern = await state(p, "cat-tags-rules");
  const refusedBorder = await p.$eval(
    "#cat-tags-rules",
    (el) => getComputedStyle(el.closest(".combobox__field")!).borderTopColor,
  );
  await clear(p, "cat-tags-rules");
  await p.keyboard.type("a-very-long-label,");
  await pause(120);
  const tooLong = await state(p, "cat-tags-rules");
  await clear(p, "cat-tags-rules");
  const edited = await state(p, "cat-tags-rules");
  await paste(p, "cat-tags-rules", "one, two, Three!, four, five");
  await pause(120);
  const overMax = await state(p, "cat-tags-rules");
  check(
    badPattern.tokens.join() === "bug" && badPattern.text === "Not Valid" &&
      badPattern.error === "“Not Valid” is not a valid tag." && badPattern.invalid === "true" &&
      badPattern.focus === "box" && refusedBorder !== resting &&
      tooLong.tokens.join() === "bug" && tooLong.text === "a-very-long-label" &&
      tooLong.error === "A tag can be at most 12 characters long." &&
      edited.error === null && edited.invalid === null &&
      overMax.tokens.join() === "bug,one,two,four" && overMax.text === "Three!, five" &&
      overMax.error === "“Three!” is not a valid tag.",
    `forms: Combobox tags refusals in Form({ validate }) (${
      j({ badPattern, refusedBorder, resting, tooLong, edited, overMax })
    })`,
  );
  await clear(p, "cat-tags-rules");
  await p.keyboard.type("five");
  await p.keyboard.press("Enter");
  await pause(120);
  const full = await state(p, "cat-tags-rules");
  // Submitting with a refused tag in the box is stopped; with a good one
  // it is added on the way out and every token is posted.
  await clickIn(p, "#cat-tags-form-go");
  await pause(120);
  const stopped = await submits(p);
  await clickIn(p, '#cat-tags-form [data-combobox-remove="four"]');
  await clickIn(p, "#cat-tags-form-go");
  await pause(120);
  const sent = await submits(p);
  check(
    full.error === "No more than 4 tags." && full.text === "five" && stopped.length === 0 &&
      sent.join() === "cat-tags-form?labels=bug&labels=one&labels=two&labels=five",
    `forms: Combobox tags max, and text committed at submit (${j({ full, stopped, sent })})`,
  );
  // Required: no token, no submit — and the reason. Reset: what the page came with.
  for (const tag of ["bug", "one", "two", "five"]) await clickIn(p, `#cat-tags-form [data-combobox-remove="${tag}"]`);
  await clickIn(p, "#cat-tags-form-go");
  await pause(120);
  const needed = { ...(await state(p, "cat-tags-rules")), subs: await submits(p) };
  await clickIn(p, "#cat-tags-form-reset");
  await pause(120);
  const reset = await state(p, "cat-tags-rules");
  check(
    needed.subs.length === 0 && needed.error === "Add at least one tag." && needed.focus === "box" &&
      reset.tokens.join() === "bug" && reset.posted.join() === "labels=bug" && reset.text === "" &&
      reset.error === null && reset.message === "",
    `forms: Combobox tags required and reset (${j({ needed, reset })})`,
  );

  // A plain form: the reason is the box's validity (the browser reports
  // it), nothing invalid gets out, and a fixed tag does.
  await clickIn(p, "#cat-tags-plain-go");
  await pause(120);
  const plainEmpty = { ...(await state(p, "cat-tags-plain-rules")), subs: await submits(p) };
  await into(p, "cat-tags-plain-rules", "Nope!");
  await p.keyboard.press("Enter");
  await pause(120);
  const plainRefused = await state(p, "cat-tags-plain-rules");
  const plainInvalid = await p.$eval("#cat-tags-plain-rules", (el) => el.matches(":invalid"));
  await clear(p, "cat-tags-plain-rules");
  await p.keyboard.type("Still no!");
  await clickIn(p, "#cat-tags-plain-go");
  await pause(120);
  const plainStopped = { ...(await state(p, "cat-tags-plain-rules")), subs: await submits(p) };
  await clear(p, "cat-tags-plain-rules");
  await p.keyboard.type("fixed");
  await clickIn(p, "#cat-tags-plain-go");
  await pause(120);
  const plainSent = await submits(p);
  check(
    plainEmpty.subs.length === 0 && plainEmpty.message === "Add at least one tag." &&
      plainRefused.tokens.length === 0 && plainRefused.text === "Nope!" &&
      plainRefused.message === "“Nope!” is not a valid tag." && plainInvalid && plainRefused.error === null &&
      plainStopped.subs.length === 0 && plainStopped.text === "Still no!" &&
      plainStopped.message === "“Still no!” is not a valid tag." &&
      plainSent.join() === "cat-tags-plain?labels=fixed",
    `forms: Combobox tags in a plain form (${j({ plainEmpty, plainRefused, plainInvalid, plainStopped, plainSent })})`,
  );

  // Suggestions: shut until something is typed; picked ones are left out;
  // the list ends with a row that adds the text, highlighted when alone.
  await events(p);
  await into(p, "cat-tags-suggest");
  const sugShut = await state(p, "cat-tags-suggest");
  await p.keyboard.type("de");
  await pause();
  const sugOpen = await state(p, "cat-tags-suggest");
  await p.keyboard.press("ArrowDown");
  await p.keyboard.press("Enter");
  await pause();
  const sugPicked = await state(p, "cat-tags-suggest");
  await p.keyboard.type("typescript");
  await pause();
  const sugTaken = await state(p, "cat-tags-suggest");
  await clear(p, "cat-tags-suggest");
  await p.keyboard.type("Rust");
  await pause();
  const sugNew = await state(p, "cat-tags-suggest");
  await p.keyboard.press("Enter");
  await pause();
  const sugAdded = await state(p, "cat-tags-suggest");
  const sugEvents = await events(p);
  check(
    !sugShut.open && sugOpen.open && sugOpen.rows.join() === 'Deno,Design systems,+Add "de"' &&
      sugOpen.active === null && sugPicked.tokens.join() === "TypeScript,Deno" && !sugPicked.open &&
      sugPicked.text === "" && sugTaken.rows.length === 0 && sugTaken.notes.join() === "Already selected." &&
      sugNew.rows.join() === '+Add "Rust"' && sugNew.active === "Rust" && sugNew.notes.length === 0 &&
      sugAdded.tokens.join() === "TypeScript,Deno,Rust" &&
      sugAdded.posted.join() === "skills=TypeScript,skills=Deno,skills=Rust" &&
      sugEvents.filter((e) => e.startsWith("create")).join() === "create@cat-tags-suggest:Rust",
    `forms: Combobox tags suggestions (${j({ sugShut, sugOpen, sugPicked, sugTaken, sugNew, sugAdded, sugEvents })})`,
  );

  // Other separators, other words, no token on blur.
  await into(p, "cat-tags-sep");
  await p.click("#cat-tags-sep"); // a press opens it; a script's focus does not
  await pause();
  const sepFocus = await state(p, "cat-tags-sep");
  await p.keyboard.type("grace@acme.io;a,b ");
  await pause(120);
  const sep = await state(p, "cat-tags-sep");
  const sepName = await p.$eval(
    "#cat-tags-sep-list",
    (el) => el.closest("[data-combobox]")!.querySelector('[data-combobox-remove="a,b"]')!.getAttribute("aria-label"),
  );
  await p.keyboard.type("later");
  await p.keyboard.press("Tab");
  await pause();
  const sepBlur = await state(p, "cat-tags-sep");
  check(
    sepFocus.open && sepFocus.rows.join() === "grace@acme.io,alan@acme.io" &&
      sep.tokens.join() === "ada@acme.io,grace@acme.io,a,b" && sep.status!.endsWith("a,b is in.") &&
      sep.summary === "3 recipients: ada@acme.io, grace@acme.io, a,b." && sepName === "Drop a,b" &&
      sepBlur.tokens.length === 3 && sepBlur.text === "later" && !sepBlur.open,
    `forms: Combobox tags separators / labels / addOnBlur: false (${j({ sepFocus, sep, sepName, sepBlur })})`,
  );

  // Disabled: tokens to read, nothing to post, nothing to remove. A
  // server-rendered error shows on the tokens it was sent.
  const off = await p.evaluate(() => {
    const input = document.getElementById("cat-tags-off") as HTMLInputElement;
    const box = input.closest("[data-combobox]")!;
    (box.querySelector("[data-combobox-remove]") as HTMLElement).click();
    return {
      disabled: input.disabled,
      tokens: box.querySelectorAll(".combobox__token").length,
      live: [...box.querySelectorAll<HTMLInputElement | HTMLButtonElement>("input, button")].filter((e) => !e.disabled)
        .length,
      cursor: getComputedStyle(input).cursor,
    };
  });
  const err = await state(p, "cat-tags-err");
  check(
    off.disabled && off.tokens === 2 && off.live === 0 && off.cursor === "not-allowed" &&
      err.tokens.join() === "ok,Not Valid!" && err.error === "“Not Valid!” is not a valid tag." &&
      err.invalid === "true",
    `forms: Combobox tags disabled / server error (${j({ off, err })})`,
  );

  // Right to left: tokens run from the right, the text sits at the inline
  // start of a token, and the arrow towards the tokens is the right one.
  const rtl = await p.evaluate(() => {
    const input = document.getElementById("cat-tags-rtl") as HTMLInputElement;
    const field = input.closest(".combobox__field")!;
    const tokens = [...field.querySelectorAll<HTMLElement>(".combobox__token")];
    const xs = tokens.map((t) => t.getBoundingClientRect().left);
    const style = getComputedStyle(tokens[0]);
    return {
      descending: xs.every((x, i) => i === 0 || x < xs[i - 1]),
      startsRight: field.getBoundingClientRect().right - tokens[0].getBoundingClientRect().right < 16,
      boxLeftOfTokens: input.getBoundingClientRect().right <= xs[xs.length - 1],
      pad: parseFloat(style.paddingRight) > parseFloat(style.paddingLeft),
      buttonLeftOfText: tokens[0].querySelector("button")!.getBoundingClientRect().left - xs[0] < 8,
    };
  });
  await into(p, "cat-tags-rtl");
  await p.keyboard.press("ArrowLeft");
  const rtlStay = (await state(p, "cat-tags-rtl")).focus;
  await p.keyboard.press("ArrowRight");
  const rtlLast = (await state(p, "cat-tags-rtl")).focus;
  await p.keyboard.press("ArrowRight");
  const rtlPrev = (await state(p, "cat-tags-rtl")).focus;
  await p.keyboard.press("ArrowLeft");
  await p.keyboard.press("ArrowLeft");
  const rtlBack = (await state(p, "cat-tags-rtl")).focus;
  check(
    rtl.descending && rtl.startsRight && rtl.boxLeftOfTokens && rtl.pad && rtl.buttonLeftOfText &&
      rtlStay === "box" && rtlLast === "x:urgent" && rtlPrev === "x:ops" && rtlBack === "box",
    `forms: Combobox tags right to left (${j({ rtl, rtlStay, rtlLast, rtlPrev, rtlBack })})`,
  );

  // What a screen reader is given: the box named and described by what it
  // holds, every token's button named for its token, a polite status.
  const ax = async (selector: string) => {
    const handle = await p.$(selector);
    const node = await p.accessibility.snapshot({ root: handle!, interestingOnly: false });
    return { role: node?.role, name: node?.name, description: node?.description };
  };
  const axBox = await ax("#cat-tags");
  const axCombo = await ax("#cat-tags-suggest");
  const axChip = await ax('#cat-tags-label ~ .combobox__anchor [data-combobox-remove="design"]');
  const axStatus = await p.evaluate(() => {
    const status = document.querySelector("[data-ui-announcer]")!;
    return {
      role: status.getAttribute("role"),
      tag: status.tagName,
      hiddenFromAT: status.closest("[aria-hidden], [hidden]") !== null,
    };
  });
  check(
    axBox.role === "textbox" && axBox.name === "Tags" && /^\d+ added: design, ops, /.test(axBox.description ?? "") &&
      axCombo.role === "combobox" && axCombo.name === "Skills" &&
      axCombo.description === "3 added: TypeScript, Deno, Rust." &&
      axChip.role === "button" && axChip.name === "Remove design" &&
      axStatus.role === "status" && !axStatus.hiddenFromAT,
    `forms: Combobox tags in the accessibility tree (${j({ axBox, axCombo, axChip, axStatus })})`,
  );

  // A field that arrives after load without a swap (cloned, inserted by
  // a script) is set up as it arrives (uiInit's observer): its text box
  // gives up the name the picks now carry.
  await p.evaluate(
    (markup) => {
      document.getElementById("cat-tags")!.closest(".cat-case__body")!.insertAdjacentHTML("beforeend", markup);
    },
    render(
      Combobox({
        multi: true,
        creatable: true,
        tags: true,
        options: [],
        id: "cat-tags-late",
        name: "late",
        label: "Arrived late",
        value: ["one", "two"],
      }),
    ),
  );
  const lateBefore = await p.$eval(
    "#cat-tags-late",
    (el) => `${(el as HTMLInputElement).name}=${(el as HTMLInputElement).value}`,
  );
  await into(p, "cat-tags-late", "three,");
  await pause(120);
  const late = await state(p, "cat-tags-late");
  check(
    lateBefore === "=" && late.tokens.join() === "one,two,three" &&
      late.posted.join() === "late=one,late=two,late=three" && late.text === "",
    `forms: a tag field inserted after load is not set up as it arrives (${j({ lateBefore, late })})`,
  );

  /* ------------------------------- #143: Enter takes the match typing left */
  // Typing highlights a match (the APG's automatic selection), so Enter
  // picks it — it used to pick nothing and let a form around submit. The
  // arrows still move the highlight; an emptied text highlights nothing.
  await into(p, "cat-req-cb-one", "Add");
  await pause();
  const oneMatch = await state(p, "cat-req-cb-one");
  await p.keyboard.press("Enter");
  await pause();
  const onePicked = await state(p, "cat-req-cb-one");
  await clear(p, "cat-req-cb-one");
  await p.keyboard.type("an");
  await pause();
  const twoMatches = await state(p, "cat-req-cb-one");
  await p.keyboard.press("ArrowDown");
  const moved = await state(p, "cat-req-cb-one");
  await p.keyboard.press("Enter");
  await pause();
  const secondPicked = await state(p, "cat-req-cb-one");
  await clear(p, "cat-req-cb-one");
  await pause();
  const emptied = await state(p, "cat-req-cb-one");
  await p.keyboard.press("Escape");
  check(
    oneMatch.rows.join() === "addis-ababa" && oneMatch.active === "addis-ababa" &&
      onePicked.posted.includes("owner=addis-ababa") && onePicked.text === "Addis Ababa" && !onePicked.open &&
      twoMatches.rows.join() === "anchorage,auckland" && twoMatches.active === "anchorage" &&
      moved.active === "auckland" && secondPicked.posted.includes("owner=auckland") &&
      emptied.active === null,
    `forms: Combobox Enter on the match typing leaves (#143) (${
      j({ oneMatch, onePicked, twoMatches, moved, secondPicked, emptied })
    })`,
  );

  /* ------------------------------------------------ creatable Combobox */
  // Single. Text no option has is offered as the last row — highlighted
  // when it is the only one —, an option's own label is not, and taking
  // the row makes the text the value, marked as new.
  await events(p);
  await into(p, "cat-cb-new");
  await p.click("#cat-cb-new"); // a press opens it; a script's focus does not
  await pause();
  const newFocus = await state(p, "cat-cb-new");
  await p.keyboard.type("Acc");
  await pause();
  const newPartial = await state(p, "cat-cb-new");
  await p.keyboard.type("ra");
  await pause();
  const newExact = await state(p, "cat-cb-new");
  await clear(p, "cat-cb-new");
  await p.keyboard.type(" Zanzibar ");
  await pause();
  const newOffer = await state(p, "cat-cb-new");
  const createRow = await p.$eval("#cat-cb-new-list [data-combobox-create]", (el) => ({
    role: el.getAttribute("role"),
    id: el.id,
    owner: document.getElementById("cat-cb-new")!.getAttribute("aria-activedescendant"),
    ground: getComputedStyle(el).backgroundColor,
    plain: getComputedStyle(el.parentElement!).backgroundColor,
  }));
  await p.keyboard.press("Enter");
  await pause();
  const newMade = await state(p, "cat-cb-new");
  const newEvents = await events(p);
  check(
    newFocus.open && newFocus.rows.length === 6 && newPartial.rows.join() === 'accra,+Create "Acc"' &&
      newPartial.active === null && newExact.rows.join() === "accra" && newExact.active === "accra" &&
      newOffer.rows.join() === '+Create "Zanzibar"' && newOffer.active === "Zanzibar" && newOffer.notes.length === 0 &&
      createRow.role === "option" && createRow.owner === createRow.id && createRow.ground !== createRow.plain &&
      !newMade.open && newMade.text === "Zanzibar" && newMade.posted.join() === "city=Zanzibar,city-new=Zanzibar" &&
      // The field focus came from says its own change as it is left; only this field's events count here.
      newEvents.filter((e) => e.includes("@cat-cb-new:")).join() ===
        "create@cat-cb-new:Zanzibar,pick@cat-cb-new:Zanzibar*,change@cat-cb-new:Zanzibar",
    `forms: creatable Combobox, single (${
      j({ newFocus, newPartial, newExact, newOffer, createRow, newMade, newEvents })
    })`,
  );
  // The arrows reach the row past the options; a click takes it; an
  // option picked afterwards is no longer "new".
  await clear(p, "cat-cb-new");
  await p.keyboard.type("Ath");
  await pause();
  await p.keyboard.press("ArrowDown");
  await p.keyboard.press("ArrowDown");
  const newArrow = await state(p, "cat-cb-new");
  await clickIn(p, "#cat-cb-new-list [data-combobox-create]");
  await pause();
  const newClicked = await state(p, "cat-cb-new");
  await clear(p, "cat-cb-new");
  await p.keyboard.type("Athens");
  await pause();
  await p.keyboard.press("ArrowDown");
  await p.keyboard.press("Enter");
  await pause();
  const newOption = await state(p, "cat-cb-new");
  check(
    newArrow.active === "Ath" && newClicked.posted.join() === "city=Ath,city-new=Ath" &&
      newOption.posted.join() === "city=athens,city-new=" && newOption.text === "Athens",
    `forms: creatable Combobox, the row by arrow and click (${j({ newArrow, newClicked, newOption })})`,
  );
  await events(p);

  // Multi. A created value is a token posted twice (the value, and again
  // as new); text that is a token already is not offered again.
  const manyStart = await state(p, "cat-cb-new-many");
  await into(p, "cat-cb-new-many", "zanzibar");
  await pause();
  const manyTaken = await state(p, "cat-cb-new-many");
  await clear(p, "cat-cb-new-many");
  await p.keyboard.type("Lagos");
  await pause();
  await p.keyboard.press("Enter");
  await pause();
  const manyMade = await state(p, "cat-cb-new-many");
  const manyEvents = await events(p);
  check(
    manyStart.tokens.join() === "Accra,Zanzibar" &&
      manyStart.posted.join() === "stops=accra,stops=Zanzibar,stops-new=Zanzibar" &&
      manyStart.summary === "2 selected: Accra, Zanzibar." && manyTaken.rows.length === 0 &&
      manyMade.tokens.join() === "Accra,Zanzibar,Lagos" &&
      manyMade.posted.slice(3).join() === "stops=Lagos,stops-new=Lagos" && manyMade.text === "" &&
      manyMade.status!.endsWith("Lagos added.") &&
      manyEvents.join() === "create@cat-cb-new-many:Lagos,change@cat-cb-new-many:accra|Zanzibar|Lagos",
    `forms: creatable Combobox, multi (${j({ manyStart, manyTaken, manyMade, manyEvents })})`,
  );
  await p.keyboard.press("Escape");

  // Required, in a validated form: typed text is not a value until the row
  // is taken. openOn "type": shut until typed. Reset: the rendered picks.
  await into(p, "cat-cb-new-owner");
  await clear(p, "cat-cb-new-owner");
  await p.keyboard.type("Someone new");
  await pause();
  await p.keyboard.press("Escape");
  await clickIn(p, "#cat-cb-new-form-go");
  await pause();
  const reqBlocked = { ...(await state(p, "cat-cb-new-owner")), subs: await submits(p) };
  await into(p, "cat-cb-new-owner");
  await p.keyboard.press("ArrowDown");
  await p.keyboard.press("Enter");
  await pause();
  const reqMade = await state(p, "cat-cb-new-owner");
  await into(p, "cat-cb-new-teams");
  const teamsShut = await state(p, "cat-cb-new-teams");
  await p.keyboard.type("Platform");
  await pause();
  const teamsOpen = await state(p, "cat-cb-new-teams");
  await p.keyboard.press("Enter");
  await pause();
  const teamsMade = await state(p, "cat-cb-new-teams");
  await clickIn(p, "#cat-cb-new-form-go");
  await pause();
  const reqSent = await submits(p);
  await clickIn(p, "#cat-cb-new-form-reset");
  await pause();
  const resetOwner = await state(p, "cat-cb-new-owner");
  const resetTeams = await state(p, "cat-cb-new-teams");
  check(
    reqBlocked.subs.length === 0 && reqBlocked.error === "Please select an item in the list." &&
      reqBlocked.posted.join() === "owner=,owner-new=" && reqMade.error === null &&
      reqMade.posted.join() === "owner=Someone new,owner-new=Someone new" &&
      !teamsShut.open && teamsOpen.open && teamsOpen.rows.join() === '+Create "Platform"' &&
      teamsMade.tokens.join() === "Platform" && !teamsMade.open &&
      reqSent.join() ===
        "cat-cb-new-form?owner=Someone new&owner-new=Someone new&teams=Platform&teams-new=Platform" &&
      resetOwner.text === "Accra" && resetOwner.posted.join() === "owner=accra,owner-new=" &&
      resetTeams.tokens.length === 0 && resetTeams.message === "Add at least one team.",
    `forms: creatable Combobox required / openOn type / reset (${
      j({ reqBlocked, reqMade, teamsShut, teamsOpen, teamsMade, reqSent, resetOwner, resetTeams })
    })`,
  );

  // Disabled: nothing posted, nothing to click. A server-rendered error
  // and the help text it stands in for.
  const cbOff = await p.evaluate(() => {
    const input = document.getElementById("cat-cb-new-off") as HTMLInputElement;
    const box = input.closest("[data-combobox]")!;
    (box.querySelector("[data-combobox-remove]") as HTMLElement).click();
    box.querySelector<HTMLElement>(".combobox__field")!.click();
    const err = document.getElementById("cat-cb-new-err") as HTMLInputElement;
    const errBox = err.closest("[data-combobox]")!;
    return {
      disabled: input.disabled,
      tokens: box.querySelectorAll(".combobox__token").length,
      posted: [...box.querySelectorAll<HTMLInputElement>("input[name]")].filter((i) => !i.disabled).length,
      open: !document.getElementById("cat-cb-new-off-list")!.hidden,
      error: errBox.querySelector(".form-field__error")?.textContent,
      describedBy: err.getAttribute("aria-describedby"),
      helpShown: (errBox.querySelector(".form-field__help") as HTMLElement).offsetParent !== null,
      value: err.value,
    };
  });
  check(
    cbOff.disabled && cbOff.tokens === 2 && cbOff.posted === 0 && !cbOff.open &&
      cbOff.error === "We do not deliver to Atlantis." && cbOff.describedBy === "cat-cb-new-err-error" &&
      !cbOff.helpShown && cbOff.value === "Atlantis",
    `forms: Combobox disabled / error (${j(cbOff)})`,
  );
  // Where colours are forced the highlighted row and a token lose their
  // ground: an outline marks them instead.
  await into(p, "cat-cb-new", " or somewhere new");
  await pause();
  const media = await p.createCDPSession();
  await media.send("Emulation.setEmulatedMedia", { features: [{ name: "forced-colors", value: "active" }] });
  const forced = await p.evaluate(() => {
    const outline = (el: Element) => getComputedStyle(el).outlineStyle;
    const tokens = document.getElementById("cat-cb-new-many")!.closest("[data-combobox]")!;
    return {
      on: matchMedia("(forced-colors: active)").matches,
      row: outline(document.querySelector("#cat-cb-new-list [data-active]")!),
      token: outline(tokens.querySelector(".combobox__token")!),
    };
  });
  await media.detach();
  check(
    forced.on && forced.row === "solid" && forced.token === "solid",
    `forms: Combobox under forced colours (${j(forced)})`,
  );
  await p.close();

  /* ---------------------------------------------- a server-swapped list */
  // The route renders the row (it knows what exists). The tokens are the
  // page's: they survive every swap, tick the rows that came back, and a
  // row for text that is a token already is not shown.
  const city = (label: string) => ({ value: label.toLowerCase(), label });
  const frag = (query: string, labels: string[], create?: string) =>
    render(ComboboxList({ id: "cat-cb-new-many", query, options: labels.map(city), create }));
  const s = await open({
    fragments: {
      "": frag("", ["Accra", "Amsterdam", "Athens"]),
      a: frag("a", ["Accra", "Amsterdam", "Athens"]),
      Zanzibar: frag("Zanzibar", [], "Zanzibar"),
      Lag: frag("Lag", [], "Lag"),
      Lagos: frag("Lagos", [], "Lagos"),
    },
  });
  await s.$eval("#cat-cb-new-many", (el) => {
    el.setAttribute("data-combobox-action", "/stops");
    el.setAttribute("data-combobox-target", "#cat-cb-new-many-list");
  });
  await into(s, "cat-cb-new-many", "a");
  await pause(400);
  const swapped = await state(s, "cat-cb-new-many");
  const ticked = await s.$eval(
    "#cat-cb-new-many-list [data-value=accra]",
    (el) => `${el.getAttribute("aria-selected")}/${el.hasAttribute("data-combobox-tucked")}`,
  );
  await clear(s, "cat-cb-new-many");
  await s.keyboard.type("Zanzibar");
  await pause(400);
  const swappedTaken = await state(s, "cat-cb-new-many");
  await clear(s, "cat-cb-new-many");
  await s.keyboard.type("Lag");
  await pause(400);
  const swappedOffer = await state(s, "cat-cb-new-many");
  // The next keystroke: the row on show answers the old text, and goes at once.
  await s.keyboard.type("o");
  const stale = await state(s, "cat-cb-new-many");
  await s.keyboard.type("s");
  await pause(400);
  await s.keyboard.press("Enter");
  await pause(400);
  const swappedMade = await state(s, "cat-cb-new-many");
  const swaps = await s.evaluate(() => (window as unknown as { __swaps: string[] }).__swaps);
  check(
    swapped.tokens.join() === "Accra,Zanzibar" && swapped.rows.join() === "amsterdam,athens" &&
      ticked === "true/true" &&
      swappedTaken.tokens.length === 2 && swappedTaken.rows.length === 0 &&
      swappedTaken.notes.join() === "No matches." &&
      swappedOffer.rows.join() === '+Create "Lag"' && swappedOffer.active === "Lag" &&
      stale.rows.length === 0 && stale.active === null &&
      swappedMade.tokens.join() === "Accra,Zanzibar,Lagos" &&
      swappedMade.posted.join() === "stops=accra,stops=Zanzibar,stops-new=Zanzibar,stops=Lagos,stops-new=Lagos" &&
      swaps.includes("Lagos") && !swaps.includes("La"),
    `forms: creatable Combobox with a server-swapped list (${
      j({ swapped, ticked, swappedTaken, swappedOffer, stale, swappedMade, swaps })
    })`,
  );
  await s.close();

  /* --------------------------------------------------------- 375px */
  // Tokens wrap inside the field; a token longer than the field breaks
  // inside itself; adding more never widens the page.
  const m = await open({ width: 375 });
  await into(m, "cat-tags-narrow", "one more, and another one, third");
  await m.keyboard.press("Enter");
  await pause(120);
  const narrow = await m.evaluate(() => {
    const input = document.getElementById("cat-tags-narrow") as HTMLInputElement;
    const field = input.closest<HTMLElement>(".combobox__field")!;
    const box = field.getBoundingClientRect();
    const tokens = [...field.querySelectorAll<HTMLElement>(".combobox__token")].map((t) => t.getBoundingClientRect());
    return {
      page: document.documentElement.scrollWidth - innerWidth,
      field: field.scrollWidth - field.clientWidth,
      tokens: tokens.length,
      inside: tokens.every((t) => t.left >= box.left - 0.5 && t.right <= box.right + 0.5),
      lines: new Set(tokens.map((t) => Math.round(t.top))).size,
      wrappedToken: tokens[0].height > tokens[1].height * 1.5,
      boxWidth: Math.round(input.getBoundingClientRect().width),
      target: Math.round(field.querySelector("button")!.getBoundingClientRect().width),
    };
  });
  check(
    narrow.page <= 0 && narrow.field <= 0 && narrow.tokens === 7 && narrow.inside && narrow.lines >= 3 &&
      narrow.wrappedToken && narrow.boxWidth >= 96 && narrow.target >= 24,
    `forms: Combobox tags at 375px (${j(narrow)})`,
  );
  await m.close();

  /* ----------------------------------------------------- without JS */
  // One text box holding the separated list, named for the field: that is
  // what posts. A creatable Combobox posts its text box as <name>-new and
  // keeps its value inputs out of it.
  const n = await open({ js: false });
  const bare = await n.evaluate(() => {
    const posts = (form: string) =>
      [...(new FormData(document.getElementById(form) as HTMLFormElement) as unknown as Iterable<[string, string]>)]
        .map(([k, v]) => `${k}=${v}`).join("&");
    const tags = document.getElementById("cat-tags") as HTMLInputElement;
    const rules = document.getElementById("cat-tags-rules") as HTMLInputElement;
    const single = document.getElementById("cat-cb-new") as HTMLInputElement;
    return {
      tags: `${tags.name}=${tags.value}`,
      tokens: document.querySelectorAll("#cat-tags-label ~ .combobox__anchor .combobox__token").length,
      shown: tags.offsetParent !== null && tags.getBoundingClientRect().width > 120,
      required: rules.required,
      sep: (document.getElementById("cat-tags-sep") as HTMLInputElement).value,
      listShut: document.getElementById("cat-tags-suggest-list")!.hidden,
      form: posts("cat-tags-form"),
      single: single.name,
      creatableForm: posts("cat-cb-new-form"),
    };
  });
  check(
    bare.tags === "tags=design, ops" && bare.tokens === 0 && bare.shown && bare.required &&
      bare.sep === "ada@acme.io" &&
      bare.listShut && bare.form === "labels=bug" && bare.single === "city-new" &&
      bare.creatableForm === "owner-new=Accra&teams-new=",
    `forms: Combobox tags / creatable Combobox without JS (${j(bare)})`,
  );
  await n.close();
}

/** `select:refresh` after a script refills the native options rebuilds the list; `disabled` follows. */
export async function selectRefill(group: string): Promise<void> {
  if (group !== "forms") return;
  const p = await browser.newPage();
  await p.setViewport({ width: 1280, height: 900 });
  p.on("pageerror", (e) => fail(`${fileOf("select")} (refill): pageerror: ${e}`));
  await p.goto(`file://${root}/${fileOf("select")}`, { waitUntil: "networkidle0", timeout: 30000 });
  const sel = await p.$eval("[data-select]:has(.select__native:not([disabled]))", (el) => {
    el.setAttribute("data-probe-refill", "");
    return "[data-probe-refill]";
  });
  await p.$eval(`${sel} .select__native`, (n) => {
    const native = n as HTMLSelectElement;
    native.replaceChildren(
      new Option("Random", "random"),
      new Option("Words", "words"),
      Object.assign(new Option("Custom (Pro)", "custom"), { disabled: true }),
    );
    native.value = "words";
    native.dispatchEvent(new Event("select:refresh", { bubbles: true }));
  });
  const after = await p.$eval(sel, (el) => ({
    labels: [...el.querySelectorAll(".combobox__option:not(.combobox__option--create)")].map((o) =>
      (o.querySelector(".combobox__option-label")?.textContent ?? "").trim()
    ),
    disabled: [...el.querySelectorAll(".combobox__option[aria-disabled='true']")].map((o) =>
      o.getAttribute("data-value")
    ),
    text: el.querySelector("[data-select-text]")?.textContent?.trim(),
    selected: el.querySelector(".combobox__option[aria-selected='true']")?.getAttribute("data-value"),
  }));
  if (after.labels.join("|") !== "Random|Words|Custom (Pro)") {
    fail(`select: refill did not rebuild the list (${after.labels})`);
  }
  if (after.disabled.join() !== "custom") fail(`select: refill lost a disabled option (${after.disabled})`);
  if (after.text !== "Words" || after.selected !== "words") {
    fail(`select: refill did not show the value (${JSON.stringify(after)})`);
  }
  // A pick from the rebuilt list reaches the native control.
  await p.$eval(sel, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  await p.click(`${sel} [role=combobox]`);
  await new Promise((r) => setTimeout(r, 300));
  await p.click(`${sel} .combobox__option[data-value="random"]`);
  await new Promise((r) => setTimeout(r, 300));
  const picked = await p.$eval(`${sel} .select__native`, (n) => (n as HTMLSelectElement).value);
  if (picked !== "random") fail(`select: a pick from the rebuilt list set the native value to "${picked}"`);
  // disabled follows the native control.
  const dis = await p.$eval(sel, (el) => {
    const native = el.querySelector<HTMLSelectElement>(".select__native")!;
    native.disabled = true;
    native.dispatchEvent(new Event("select:refresh", { bubbles: true }));
    const off = (el.querySelector("[role=combobox]") as HTMLButtonElement).disabled;
    native.disabled = false;
    native.dispatchEvent(new Event("select:refresh", { bubbles: true }));
    return { off, on: !(el.querySelector("[role=combobox]") as HTMLButtonElement).disabled };
  });
  if (!dis.off || !dis.on) fail(`select: the button did not follow the native disabled (${JSON.stringify(dis)})`);
  await p.close();
}

/** A Select at an input group's end opens its list from that end; one at the start, from the start. */
export async function inputGroupLists(group: string): Promise<void> {
  if (group !== "forms") return;
  const p = await browser.newPage();
  await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
  await p.setViewport({ width: 1280, height: 900 });
  p.on("pageerror", (e) => fail(`${fileOf("input")} (input-group lists): pageerror: ${e}`));
  await p.goto(`file://${root}/${fileOf("input")}`, { waitUntil: "networkidle0", timeout: 30000 });
  const groups = await p.$$eval(".input-group:has(.select)", (gs) =>
    gs.map((g, i) => {
      g.setAttribute("data-probe", String(i));
      const sel = g.querySelector(".select")!;
      const gr = g.getBoundingClientRect();
      const sr = sel.getBoundingClientRect();
      return { i, atEnd: Math.abs(sr.right - gr.right) < 4, atStart: Math.abs(sr.left - gr.left) < 4 };
    }));
  let ends = 0, starts = 0;
  for (const g of groups) {
    if (!g.atEnd && !g.atStart) continue;
    const sel = `.input-group[data-probe="${g.i}"]`;
    await p.$eval(sel, (e) => e.scrollIntoView({ block: "center", behavior: "instant" }));
    await p.click(`${sel} [role=combobox]`);
    await new Promise((r) => setTimeout(r, 350));
    const m = await p.$eval(sel, (e) => {
      const list = e.querySelector<HTMLElement>(".combobox__list")!;
      const lr = list.getBoundingClientRect();
      const gr = e.getBoundingClientRect();
      return { open: !list.hidden, listLeft: lr.left, listRight: lr.right, groupLeft: gr.left, groupRight: gr.right };
    });
    await p.keyboard.press("Escape");
    await new Promise((r) => setTimeout(r, 250));
    if (!m.open) continue;
    if (g.atEnd) {
      ends++;
      if (m.listRight > m.groupRight + 1.5) {
        fail(`input: an end select's list hangs past the group (${JSON.stringify(m)})`);
      }
    } else {
      starts++;
      if (m.listLeft < m.groupLeft - 1.5) {
        fail(`input: a start select's list hangs before the group (${JSON.stringify(m)})`);
      }
    }
  }
  if (!ends || !starts) fail(`input: expected input groups with a select at each end (ends ${ends}, starts ${starts})`);
  await p.close();
}

/* ---------------------------------------------------------------------------
 * review3B: slice B: choices and pickers.
 * Owned by one builder. Nothing outside this function changes with it.
 * ------------------------------------------------------------------------- */
export async function review3B(group: string): Promise<void> {
  const { html, render } = await import("@tundralibs/rapid/ui");
  const { Choice, ChoiceGroup } = await import("../../../components/choice/choice.ts");
  const { ColorPicker } = await import("../../../components/color-picker/color-picker.ts");
  const { Combobox } = await import("../../../components/combobox/combobox.ts");
  const { DatePicker } = await import("../../../components/datepicker/datepicker.ts");
  const { DateTimePicker } = await import("../../../components/datetimepicker/datetimepicker.ts");
  const { Form } = await import("../../../components/form/form.ts");
  const { FormField } = await import("../../../components/form-field/form-field.ts");
  const { Modal } = await import("../../../components/modal/modal.ts");
  const { MonthPicker } = await import("../../../components/monthpicker/monthpicker.ts");
  const { Rating } = await import("../../../components/rating/rating.ts");
  const { Segmented } = await import("../../../components/segmented/segmented.ts");
  const { Select } = await import("../../../components/select/select.ts");
  const { Slider } = await import("../../../components/slider/slider.ts");
  const { Switch } = await import("../../../components/switch/switch.ts");
  const { TimePicker } = await import("../../../components/timepicker/timepicker.ts");
  const { Toggle, ToggleGroup } = await import("../../../components/toggle/toggle.ts");
  const { Transfer } = await import("../../../components/transfer/transfer.ts");
  type Markup = Parameters<typeof render>[0];
  const j = (value: unknown) => JSON.stringify(value);

  /** Markup of this block's own at the top of the page, set up by the bundle as it arrives. */
  const put = async (p: Page, markup: Markup) => {
    await p.evaluate((text) => {
      const host = document.createElement("div");
      host.id = "r3b";
      host.innerHTML = text;
      (document.querySelector("main") ?? document.body).prepend(host);
    }, render(markup));
    await pause(120);
  };
  const press = async (p: Page, selector: string) => {
    await p.$eval(selector, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await p.click(selector);
  };
  const focus = (p: Page, selector: string) =>
    p.$eval(selector, (el) => {
      el.scrollIntoView({ block: "center", behavior: "instant" });
      (el as HTMLElement).focus();
    });
  // (By key: a message shown on blur moves the button from under a pointer.)
  const submit = async (p: Page) => {
    await focus(p, "#go");
    await p.keyboard.press("Enter");
  };
  const value = (p: Page, selector: string) => p.$eval(selector, (el) => (el as HTMLInputElement).value);
  const at = (p: Page) =>
    p.evaluate(() => {
      const el = document.activeElement!;
      return el.id || el.getAttribute("data-day") || el.getAttribute("data-value") || el.getAttribute("aria-label") ||
        el.textContent?.trim() || el.tagName;
    });
  const spoken = (p: Page) => p.$eval("[data-ui-announcer]", (el) => el.textContent ?? "");
  const reset = async (p: Page, form = "#r3b form") => {
    await p.$eval(form, (el) => (el as HTMLFormElement).reset());
    await pause(80);
  };
  const letters = ["a", "b", "c", "d"].map((v) => ({ value: v, label: v.toUpperCase() }));
  const chosen = letters.map((o) => ({ ...o, selected: o.value === "b" }));
  const today = "2026-09-14";

  /* Every change event: once per change, with its value, never on a reset.
     [event, what is on the page, how a person changes it, the detail]. */
  const changes: [string, Markup, (p: Page) => Promise<void>, Record<string, unknown>][] = [
    ["select:change", Select({ id: "e", name: "e", options: letters, value: "a" }), async (p) => {
      await focus(p, "#e");
      await p.keyboard.type("c");
      await p.keyboard.press("Enter");
    }, { value: "c" }],
    ["combobox:change", Combobox({ id: "e", name: "e", options: letters }), async (p) => {
      await press(p, "#e");
      await p.keyboard.type("b");
      await p.keyboard.press("Enter");
    }, { value: "b" }],
    ["combobox:change", Combobox({ id: "e", name: "e", options: letters, multi: true }), async (p) => {
      await press(p, "#e");
      await p.keyboard.type("b");
      await p.keyboard.press("Enter");
    }, { values: ["b"] }],
    ["datepicker:change", DatePicker({ id: "e", name: "e", today, value: today }), async (p) => {
      await press(p, "#e [data-datepicker-trigger]");
      await press(p, '#e [data-day="2026-09-16"]');
    }, { value: "2026-09-16" }],
    ["datepicker:change", DatePicker({ id: "e", name: "e", today, value: today, range: true }), async (p) => {
      await press(p, "#e [data-datepicker-trigger]");
      await press(p, '#e [data-day="2026-09-20"]');
    }, { value: "2026-09-14", valueEnd: "2026-09-20" }],
    ["monthpicker:change", MonthPicker({ id: "e", name: "e", today, value: "2026-03" }), async (p) => {
      await press(p, "#e [data-monthpicker-trigger]");
      await press(p, '#e [data-value="2026-05"]');
    }, { value: "2026-05" }],
    ["monthpicker:change", MonthPicker({ id: "e", name: "e", today, value: "2026-03", range: true }), async (p) => {
      await press(p, "#e [data-monthpicker-trigger]");
      await press(p, '#e [data-value="2026-05"]');
    }, { value: "2026-03", valueEnd: "2026-05" }],
    ["timepicker:change", TimePicker({ id: "e", name: "e", value: "09:30" }), async (p) => {
      await focus(p, "#e");
      await p.keyboard.press("ArrowUp");
    }, { value: "10:30" }],
    [
      "datetimepicker:change",
      DateTimePicker({ id: "e", name: "e", today, value: "2026-09-14T09:00:00Z" }),
      async (p) => {
        await focus(p, "#e-time");
        await p.keyboard.press("ArrowUp");
      },
      { value: "2026-09-14T10:00:00Z" },
    ],
    [
      "datetimepicker:change",
      DateTimePicker({ id: "e", name: "e", today, presets: [{ label: "P", value: "2026-09-20T08:00:00Z" }] }),
      (p) => press(p, "#e [data-datetime-preset]"),
      { value: "2026-09-20T08:00:00Z" },
    ],
    ["rating:change", Rating({ id: "e", name: "e", value: 2 }), async (p) => {
      await focus(p, "#e-2");
      await p.keyboard.press("ArrowRight");
    }, { value: 3 }],
    ["toggle:change", Toggle({ id: "e", name: "e", value: "x", label: "X" }), (p) => press(p, "#e"), {
      pressed: true,
      value: "x",
    }],
    ["transfer:change", Transfer({ id: "e", name: "e", options: chosen }), async (p) => {
      await focus(p, '#e [data-value="a"]');
      await p.keyboard.press("Enter");
    }, { values: ["a", "b"] }],
  ];
  await r3At(group, "select", {}, async (p) => {
    for (const [name, markup, act, want] of changes) {
      await p.evaluate(() => document.getElementById("r3b")?.remove());
      await put(p, html`<form>${markup}</form>`);
      await p.evaluate((type) => {
        const w = window as unknown as { heard: unknown[]; stop?: () => void };
        w.stop?.();
        w.heard = [];
        const on = (event: Event) => w.heard.push((event as CustomEvent).detail);
        document.addEventListener(type, on);
        w.stop = () => document.removeEventListener(type, on);
      }, name);
      const heard = () => p.evaluate(() => (window as unknown as { heard: unknown[] }).heard);
      await act(p);
      await pause(60);
      const got = await heard();
      check(
        j(got) === j([want]),
        `forms: ${name} must fire once per change with its value (${j(got)}, want ${j(want)})`,
      );
      await reset(p);
      check((await heard()).length === got.length, `forms: ${name} must not fire for a form reset`);
    }
  });

  // The native control says `input`, then `change`, as a browser's select does (X3-15).
  await r3At(group, "select", {}, async (p) => {
    await put(
      p,
      html`<form>${Select({ id: "s", name: "s", options: letters })}${
        Select({ id: "dis", name: "dis", options: [{ ...letters[0] }, { ...letters[1], disabled: true }, letters[2]] })
      }</form>`,
    );
    await p.evaluate(() => {
      const seen: string[] = [];
      (window as unknown as { seen: string[] }).seen = seen;
      for (const type of ["input", "change", "select:change"]) {
        document.getElementById("s-native")!.closest("[data-select]")!
          .addEventListener(type, (event) => {
            if ((event.target as Element).matches("select, [data-select]")) seen.push(type);
          });
      }
    });
    await focus(p, "#s");
    await p.keyboard.type("b");
    await p.keyboard.press("Enter");
    await pause(50);
    const seen = await p.evaluate(() => (window as unknown as { seen: string[] }).seen);
    check(
      j(seen) === j(["input", "change", "select:change"]),
      `forms: a Select pick fires input, change, select:change (${j(seen)})`,
    );
    // The arrows pass over a disabled option (B-23).
    await press(p, "#dis");
    await p.keyboard.press("ArrowDown");
    const active = await p.$eval("#dis-list [data-active]", (el) => el.getAttribute("data-value"));
    check(active === "c", `forms: ↓ in a Select must skip the disabled option (${active})`);
  });

  /* Reset of a Combobox: what the form posts, what each field shows and
     says is invalid, and the words on the page, as they were at first. */
  await r3At(group, "combobox", { still: true }, async (p) => {
    const nameField =
      html`<input class="input" aria-label="Name" data-combobox-create-text name="label" value="As rendered">`;
    await put(
      p,
      html`
        <form
          data-validate>${Combobox({ id: "one", name: "one", label: "One", options: letters, value: "b" })}${Combobox({
            id: "need",
            name: "need",
            label: "Need",
            options: letters,
            required: true,
          })}${Combobox({
            id: "many",
            name: "many",
            label: "Many",
            options: letters,
            multi: true,
            creatable: true,
            value: ["c", "New", "a"],
          })}${Combobox({
            id: "some",
            name: "some",
            label: "Some",
            options: letters,
            multi: true,
            required: true,
          })}${Combobox({
            id: "made",
            name: "made",
            label: "Made",
            options: letters,
            multi: true,
            creatable: true,
            createForm: nameField,
          })}${Combobox({ id: "text", name: "text", label: "Text", options: letters })}${Combobox({
            id: "sought",
            name: "sought",
            label: "Sought",
            options: letters,
            query: "zzz",
          })}${Select({ id: "sel", name: "sel", ariaLabel: "Sel", options: letters, value: "b" })}</form>${Combobox({
            id: "away",
            name: "away",
            label: "Away",
            options: letters,
            multi: true,
            value: ["a"],
          })}
      `,
    );
    // One tied to the form from outside it, too.
    await p.evaluate(() => {
      const form = document.querySelector("#r3b form")!;
      form.id = "r3b-form";
      document.querySelectorAll("#away, #r3b > .combobox .combobox__token input").forEach((el) =>
        el.setAttribute("form", form.id)
      );
      const w = window as unknown as { r3bHeard: string[] };
      w.r3bHeard = [];
      for (const type of ["combobox:change", "select:change"]) {
        document.addEventListener(type, () => w.r3bHeard.push(type));
      }
    });
    const read = () =>
      p.evaluate(() => {
        const form = document.querySelector<HTMLFormElement>("#r3b form")!;
        return {
          posts: [...new FormData(form) as unknown as Iterable<[string, string]>].map((e) => e.join("=")).join("&"),
          shows: [...form.elements].filter((el) => el.matches("input, select") && el.getClientRects().length)
            .map((el) => {
              const c = el as HTMLInputElement;
              return `${c.id}:${c.value}:${c.checked}:${c.validationMessage}:${c.getAttribute("aria-invalid")}`;
            }).join("|"),
          marks: [...document.querySelectorAll("#r3b [role=option][aria-selected=true]")].map((el) => el.id).join(),
          text: document.querySelector<HTMLElement>("#r3b")!.innerText.replace(/\s+/g, " ").trim(),
        };
      });
    const loaded = await read();
    const take = async (id: string, key: string) => {
      await press(p, `#${id}`);
      await p.$eval(`#${id}`, (el) => (el as HTMLInputElement).select());
      await p.keyboard.type(key);
      await p.keyboard.press("Enter");
      await p.keyboard.press("Escape");
      // (Not after the create form: opened again while it still fades out, it must stay.)
      if (id !== "made") await pause(250);
    };
    await take("one", "d");
    await take("need", "a");
    await p.click('#r3b [data-combobox-remove="New"]');
    await take("many", "Fresh");
    await take("some", "b");
    await take("away", "b");
    await focus(p, "#sel");
    await p.keyboard.type("d");
    await p.keyboard.press("Enter");
    await take("made", "Mine"); // opens the create form, and Escape shuts it
    await press(p, "#made");
    await p.keyboard.type("Mine");
    await p.keyboard.press("Enter");
    await pause(80);
    const creating = await p.$eval("#made-create", (el) => !(el as HTMLElement).hidden);
    await p.$eval("#text", (el) => (el as HTMLElement).focus());
    await p.keyboard.type("nob");
    const changed = await read();
    await p.evaluate(() => (window as unknown as { r3bHeard: string[] }).r3bHeard.splice(0));
    await reset(p);
    await pause(300);
    const after = await read();
    const rest = await p.evaluate(() => ({
      heard: (window as unknown as { r3bHeard: string[] }).r3bHeard,
      open: [
        ...document.querySelectorAll(
          "#r3b .combobox.is-open [role=combobox], #r3b .combobox--creating [role=combobox]",
        ),
      ]
        .map((el) => el.id),
      panel: document.querySelector<HTMLElement>("#made-create")!.hidden,
      field: document.querySelector<HTMLInputElement>("#made-create [name=label]")!.value,
      errors: [...document.querySelectorAll("#r3b .form-field__error")].filter((el) =>
        el.getClientRects().length
      ).length,
    }));
    check(
      creating && (["posts", "shows", "marks", "text"] as const).every((k) => loaded[k] !== changed[k]),
      `forms: the Combobox reset check must change everything first (${creating}, ${j(changed)})`,
    );
    // The page's "zzz" was a search that found nothing, not a pick: it goes.
    const want = { ...loaded, shows: loaded.shows.replace("sought:zzz:", "sought::") };
    check(j(after) === j(want), `forms: a Combobox after a reset is what it was (${j(want)} → ${j(after)})`);
    check(
      j(rest) === j({ heard: [], open: [], panel: true, field: "As rendered", errors: 0 }),
      `forms: a Combobox's reset is quiet, shuts its list and create form (${j(rest)})`,
    );
  });

  /* Type-ahead over two words: the Space is a letter while typing goes on,
     and the Space key otherwise. */
  await r3At(group, "select", {}, async (p) => {
    const cities = ["Newark", "New Delhi", "New York"].map((label) => ({ value: label, label }));
    await put(
      p,
      html`${Select({ id: "city", name: "city", ariaLabel: "City", options: cities, searchable: false })}${
        Transfer({ id: "x", name: "x", options: cities })
      }`,
    );
    const now = () => p.$eval("#city", (el) => `${el.textContent?.trim()}:${el.getAttribute("aria-expanded")}`);
    await focus(p, "#city");
    await p.keyboard.type("new y");
    const typed = await now();
    await pause(700);
    await p.keyboard.press("Space");
    await pause(80);
    const spaced = await now();
    check(
      typed === "New York:false" && spaced === "New York:true",
      `forms: "new y" on a closed Select picks New York, and a later Space opens it (${typed}, ${spaced})`,
    );
    await p.keyboard.press("Escape");
    await focus(p, '#x [data-value="Newark"]');
    await p.keyboard.type("new y");
    const marked = await p.$$eval("#x [aria-selected=true]", (all) => all.length);
    const on = await at(p);
    check(
      on === "New York" && marked === 0,
      `forms: "new y" in a Transfer goes to New York, marking nothing (${on}, ${marked})`,
    );
  });

  /* Reset (B-01, X3-08, X3-03) */
  await r3At(group, "rating", {}, async (p) => {
    await put(
      p,
      html`<form>${ColorPicker({ id: "c", name: "c", value: "#3b82f6" })}${
        Toggle({ id: "t", name: "t", value: "1", label: "T", pressed: true })
      }${Segmented({ id: "s", name: "s", ariaLabel: "S", options: letters, value: "a" })}${
        Rating({ id: "r", name: "r", value: 2 })
      }${Transfer({ id: "x", name: "x", options: chosen })}</form>`,
    );
    const read = () =>
      p.evaluate(() => {
        const form = document.querySelector<HTMLFormElement>("#r3b form")!;
        return {
          posts: [...new FormData(form) as unknown as Iterable<[string, string]>].map((e) => e.join("=")).join("&"),
          text: document.getElementById("c-text")!.textContent,
          pressed: document.getElementById("t")!.getAttribute("aria-pressed"),
          thumb: getComputedStyle(document.getElementById("s")!).getPropertyValue("--segmented-x"),
          rating: document.getElementById("r")!.dataset.ratingValue,
          target: [...document.querySelectorAll('#x [data-transfer-list="target"] .transfer__item')]
            .map((li) => li.getAttribute("data-value")).join(),
        };
      });
    const before = await read();
    await press(p, "#c");
    await focus(p, "#c-panel [data-color-picker-area]");
    await p.keyboard.press("ArrowDown");
    await p.keyboard.press("Escape");
    await press(p, "#t");
    await press(p, 'label[for="s-2"]');
    await press(p, 'label[for="r-5"]');
    await focus(p, '#x [data-value="a"]');
    await p.keyboard.press("Enter");
    await pause(80);
    const changed = await read();
    await reset(p);
    const after = await read();
    const same = Object.keys(before).filter((k) =>
      before[k as keyof typeof before] === changed[k as keyof typeof changed]
    );
    check(same.length === 0, `forms: the reset check must change every control first (${same.join()})`);
    // (The rating's value attribute is written on the first change.)
    check(
      j({ ...before, rating: "2" }) === j({ ...after }),
      `forms: a reset must put every picker back (${j(before)} → ${j(after)})`,
    );
  });

  /* Combobox focus (B-02), a failed search (B-18), counted words */
  await r3At(group, "combobox", {}, async (p) => {
    await put(
      p,
      html`<button type="button" id="open" data-modal-open="#m">Open</button>${
        Modal(
          { id: "m", title: "M", body: Combobox({ id: "in", name: "in", label: "In", options: letters }) } as never,
        )
      }${Combobox({ id: "f", name: "f", label: "F", options: letters, hint: "Any letter." })}${
        Combobox({ id: "srv", name: "srv", label: "Srv", options: letters, action: "/nowhere" })
      }`,
    );
    const isOpen = (id: string) => p.$eval(`#${id}`, (el) => el.getAttribute("aria-expanded"));
    await focus(p, "#f");
    await pause(50);
    const byScript = await isOpen("f");
    await p.evaluate(() => (document.activeElement as HTMLElement).blur());
    await press(p, "#f");
    await pause(50);
    const byPress = await isOpen("f");
    await p.keyboard.press("Escape");
    await focus(p, "#open");
    for (let i = 0; i < 4 && (await at(p)) !== "f"; i++) await p.keyboard.press("Tab");
    await pause(50);
    const byTab = await isOpen("f");
    check(
      byScript === "false" && byPress === "true" && byTab === "true",
      `forms: a Combobox opens for a press or Tab, not for a script's focus (${j({ byScript, byPress, byTab })})`,
    );
    await p.keyboard.press("Escape");
    const described = await p.$eval(
      "#f",
      (el) =>
        (el.getAttribute("aria-describedby") ?? "").split(" ").map((id) => document.getElementById(id)?.textContent)
          .join(),
    );
    check(described.includes("Any letter."), `forms: a Combobox's hint must describe it (${described})`);

    // The runtime answers `false` for a request that failed.
    await p.evaluate(() => {
      (window as unknown as { rapid: unknown }).rapid = { swap: () => Promise.resolve(false) };
    });
    await press(p, "#srv");
    await p.keyboard.type("zz");
    await pause(700);
    const failed = await p.evaluate(() => {
      const list = document.getElementById("srv-list")!;
      const rows = [...list.querySelectorAll<HTMLElement>('[role="option"]')].filter((el) => el.offsetParent);
      return {
        rows: rows.map((el) => el.textContent!.trim()),
        busy: !!document.querySelector("#r3b [aria-busy=true]"),
        said: document.querySelector("[data-ui-announcer]")!.textContent,
      };
    });
    check(
      j(failed.rows) === j(["Could not search. Try again."]) && !failed.busy &&
        failed.said === "Could not search. Try again.",
      `forms: a failed server search must say so and stop looking busy (${j(failed)})`,
    );
  });

  /* Colour picker: the value as written (B-04), focus out (B-10), disabled (B-05) */
  await r3At(group, "color-picker", {}, async (p) => {
    await put(
      p,
      html`<form>${ColorPicker({ id: "c", name: "c", value: "rgb(1 2 3 / 0.55)", format: "rgb", alpha: true })}${
        ColorPicker({ id: "off", name: "off", value: "#3b82f6", inline: true, disabled: true })
      }<button type="button" id="next">Next</button></form>`,
    );
    const input = '#r3b input[name="c"]';
    const kept = await value(p, input);
    await press(p, "#c");
    await focus(p, "#c-panel [data-color-picker-area]");
    await p.keyboard.press("ArrowUp");
    const moved = await value(p, input);
    check(
      kept === "rgb(1 2 3 / 0.55)" && moved !== kept && moved.endsWith("/ 0.55)"),
      `forms: ColorPicker must keep the value it was given, and two decimals of alpha (${kept} → ${moved})`,
    );
    await p.keyboard.press("Escape");
    await pause(320);
    await press(p, "#c");
    const shown = await p.$eval("#c", (el) => el.getAttribute("aria-expanded"));
    await p.$eval("#next", (el) => (el as HTMLElement).focus());
    await pause(300);
    const shut = await p.$eval("#c", (el) => el.getAttribute("aria-expanded"));
    check(
      shown === "true" && shut === "false" && (await at(p)) === "next",
      `forms: ColorPicker must close when focus leaves it (${shown}, ${shut}, ${await at(p)})`,
    );
    const off = await p.evaluate(() => {
      const root = document.getElementById("off")!;
      const area = root.querySelector<HTMLElement>("[data-color-picker-area]")!;
      const was = root.querySelector<HTMLInputElement>("[name=off]")!.value;
      area.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
      return {
        stops: [...root.querySelectorAll<HTMLInputElement>("input, button, [tabindex]")]
          .filter((el) => el.offsetParent && !el.disabled && el.tabIndex >= 0).length,
        kept: root.querySelector<HTMLInputElement>("[name=off]")!.value === was,
      };
    });
    check(off.stops === 0 && off.kept, `forms: a disabled inline ColorPicker takes no Tab stop and no key (${j(off)})`);
  });

  /* Toggle: disabled posts nothing (B-05), one Tab stop, arrows both ways */
  for (const rtl of [false, true]) {
    await r3At(group, "toggle", { rtl }, async (p) => {
      await put(
        p,
        html`<form>${Toggle({ id: "off", name: "off", value: "1", label: "Off", pressed: true, disabled: true })}
          <button type="button" id="before">Before</button>${
          ToggleGroup({ id: "g", ariaLabel: "G", items: letters.map((o) => ({ ...o, disabled: o.value === "b" })) })
        }<button type="button" id="after">After</button></form>`,
      );
      const posted = await p.$eval(
        "#r3b form",
        (form) =>
          [...new FormData(form as HTMLFormElement) as unknown as Iterable<[string, string]>].map((e) => e.join("="))
            .join(),
      );
      check(posted === "", `forms: a disabled pressed Toggle must post nothing (${posted})`);
      const walk: string[] = [];
      await focus(p, "#before");
      for (
        const key of [
          "Tab",
          rtl ? "ArrowLeft" : "ArrowRight",
          "End",
          rtl ? "ArrowRight" : "ArrowLeft",
          "Tab",
          "Shift+Tab",
        ]
      ) {
        if (key === "Shift+Tab") {
          await p.keyboard.down("Shift");
          await p.keyboard.press("Tab");
          await p.keyboard.up("Shift");
        } else await p.keyboard.press(key as "Tab");
        walk.push(await at(p));
      }
      check(
        walk.map((id) => id.replace(/^g-/, "")).join() === "a,c,d,c,after,c" || walk.join() === "A,C,D,C,after,C",
        `forms: ToggleGroup is one Tab stop walked by the arrows${rtl ? " (right to left)" : ""} (${walk.join()})`,
      );
    });

    /* Arrow keys in every other widget that moves with them: towards the end of the line is next. */
    await r3At(group, "rating", { rtl }, async (p) => {
      const next = rtl ? "ArrowLeft" : "ArrowRight";
      const back = rtl ? "ArrowRight" : "ArrowLeft";
      const way = rtl ? " (right to left)" : "";
      await put(
        p,
        html`<form>${Rating({ id: "r", name: "r", value: 2, clearable: true })}${
          DatePicker({ id: "d", name: "d", today, value: today, inline: true, open: true })
        }${MonthPicker({ id: "m", name: "m", today, value: "2026-03", inline: true, open: true })}${
          Combobox({ id: "c", name: "c", options: letters, multi: true, value: ["a", "b"] })
        }</form>`,
      );
      const rated = () => p.$eval("#r", (el) => el.querySelector<HTMLInputElement>(":checked")?.value ?? "");
      const trail: string[] = [];
      await focus(p, "#r-2");
      for (const key of [next, back, back, back, "End", next, "Home", "ArrowUp", "ArrowDown", "Delete"]) {
        await p.keyboard.press(key as "Home");
        trail.push(await rated());
      }
      check(trail.join() === "3,2,1,1,5,5,1,2,1,", `forms: Rating keys${way} (${trail.join()})`);

      await focus(p, '#d [data-day="2026-09-14"]');
      await p.keyboard.press(next);
      const day = await at(p);
      await p.keyboard.press("End");
      const end = await at(p);
      await focus(p, '#m [data-value="2026-03"]');
      await p.keyboard.press(next);
      const month = await at(p);
      check(
        day === "2026-09-15" && end === "2026-09-20" && month === "2026-04",
        `forms: the date and month grids' arrows${way} (${day}, ${end}, ${month})`,
      );

      await focus(p, "#c");
      await p.keyboard.press(back);
      const last = await p.evaluate(() => document.activeElement!.getAttribute("data-combobox-remove"));
      await p.keyboard.press(back);
      const first = await p.evaluate(() => document.activeElement!.getAttribute("data-combobox-remove"));
      check(last === "b" && first === "a", `forms: the Combobox's tokens' arrows${way} (${last}, ${first})`);
    });
  }

  /* Names and spoken values (B-08, B-09, minors) */
  await r3At(group, "switch", {}, async (p) => {
    await put(
      p,
      html`${Switch({ id: "w", name: "w", label: "Backups", hint: "Runs nightly." })}${
        Slider(
          { id: "l", name: "l", label: "L", min: 0, max: 2, value: 1, scale: ["Low", "Mid", "High"] } as never,
        )
      }${Slider({ id: "u", name: "u", label: "U", min: 0, max: 9, value: 2, unit: "GB" })}${
        ChoiceGroup({
          id: "g",
          label: "Colour",
          items: [Choice({ type: "radio", name: "k", value: "1", label: "Red" })],
        })
      }`,
    );
    const ax = async (selector: string) => {
      const node = await p.accessibility.snapshot({ root: (await p.$(selector))!, interestingOnly: false });
      return { role: node?.role, name: node?.name, description: node?.description, text: node?.valuetext };
    };
    const sw = await ax("#w");
    check(
      sw.role === "switch" && sw.name === "Backups" && sw.description === "Runs nightly.",
      `forms: a Switch is a switch, and its hint describes it (${j(sw)})`,
    );
    await focus(p, "#u");
    await p.keyboard.press("ArrowRight");
    const unit = await p.$eval("#u", (el) => el.getAttribute("aria-valuetext"));
    check(unit === "3 GB", `forms: a Slider speaks its unit (${unit})`);
    const choices = await ax("#g");
    check(
      choices.role === "group" && choices.name === "Colour",
      `forms: a labelled ChoiceGroup is a named group (${j(choices)})`,
    );
  });

  /* Transfer: focus and the announcement (B-21), disabled (B-05) */
  await r3At(group, "transfer", {}, async (p) => {
    await put(
      p,
      html`${Transfer({ id: "x", name: "x", options: letters })}${
        Transfer({ id: "off", name: "off", options: chosen, disabled: true })
      }`,
    );
    await focus(p, '#x [data-transfer-move="all-to-target"]');
    await p.keyboard.press("Enter");
    await pause(120);
    const now = await at(p);
    const said = await spoken(p);
    check(
      now === "a" && /^4 items moved to .+\.$/.test(said),
      `forms: a Transfer's move keeps the focus and is announced (${now}, ${said})`,
    );
    const stops = await p.$$eval(
      "#off *",
      (all) => (all as HTMLInputElement[]).filter((el) => el.tabIndex >= 0 && !el.disabled && el.offsetParent).length,
    );
    check(stops === 0, `forms: a disabled Transfer has no Tab stop (${stops})`);
  });

  /* Time: the page keys stay inside the bounds (B-22); Enter held is one press */
  await r3At(group, "timepicker", {}, async (p) => {
    await put(
      p,
      html`${TimePicker({ id: "a", name: "a", value: "09:00", min: "08:30", max: "09:20", step: 30 })}${
        TimePicker({ id: "n", name: "n", value: "23:50", step: 30 })
      }${TimePicker({ id: "pm", name: "pm", value: "15:00", step: 30, hour12: true })}`,
    );
    const go = async (id: string, key: "PageUp" | "PageDown") => {
      await focus(p, `#${id}`);
      await p.keyboard.press(key);
      return await value(p, `#${id}-value`);
    };
    const got = [
      await go("a", "PageUp"),
      await go("a", "PageDown"),
      await go("a", "PageDown"),
      await go("n", "PageUp"),
      await go("pm", "PageUp"),
    ];
    check(
      got.join() === "09:20,08:50,08:30,23:59,15:30",
      `forms: PageUp / PageDown in a TimePicker stop at min, max and midnight (${got.join()})`,
    );
  });
  // A tap on a slot leaves focus on the toggle, not in a field that raises the keyboard (B-07).
  await r3At(group, "timepicker", { width: 390, height: 800, touch: true }, async (p) => {
    await put(p, TimePicker({ id: "a", name: "a", value: "09:00" }));
    await p.$eval("#a", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await p.tap("#r3b [data-timepicker-toggle]");
    await pause(350);
    await p.tap("#a-slot-0930");
    await pause(350);
    const after = await p.evaluate(() => ({
      value: document.querySelector<HTMLInputElement>("#a-value")!.value,
      toggle: document.activeElement!.matches("[data-timepicker-toggle]"),
    }));
    check(after.value === "09:30" && after.toggle, `forms: a tapped time slot puts focus on the toggle (${j(after)})`);
  });

  /* Dates: the grid's roles and axe (B-12), the ends of min–max (B-14), the words (B-16) */
  await r3At(group, "datepicker", {}, async (p) => {
    await put(
      p,
      Form({
        id: "f",
        validate: true,
        content: html`
          ${FormField({
            id: "d",
            label: "Day",
            control: DatePicker({ id: "d", name: "d", today, required: true, min: "2026-08-20", max: "2026-10-10" }),
          })}${FormField({
            id: "m",
            label: "Month",
            control: MonthPicker({ id: "m", name: "m", today, required: true }),
          })}<button
            id="go">Go</button>
        `,
      }),
    );
    const grid = await p.$eval("#d [role=grid]", (el) => ({
      rows: el.querySelectorAll("[role=row]").length,
      heads: [...el.querySelectorAll("[role=columnheader]")].map((h) => h.textContent).join(""),
      cells: el.querySelectorAll("[role=row] > [role=gridcell] > [data-day]").length,
      name: document.getElementById(el.getAttribute("aria-labelledby") ?? "")?.textContent,
      orphans: [...el.querySelectorAll("[role=gridcell]")].filter((c) =>
        !c.parentElement!.matches("[role=row]")
      ).length,
    }));
    check(
      grid.rows === 6 && grid.heads === "MTWTFSS" && grid.cells === 35 && grid.name === "September 2026" &&
        grid.orphans === 0,
      `forms: a DatePicker's month is a grid of rows and cells (${j(grid)})`,
    );
    const navs = () =>
      p.$$eval(
        "#d [data-nav]",
        (all) => all.map((el) => `${el.getAttribute("data-nav")}:${el.getAttribute("aria-disabled") ?? ""}`).join(),
      );
    const start = await navs();
    await press(p, "#d [data-datepicker-trigger]");
    await press(p, '#d [data-nav="next"]');
    const end = await navs();
    await press(p, '#d [data-nav="next"]');
    const heading = await p.$eval("#d .datepicker__month", (el) => el.textContent!.trim());
    check(
      start === "prev-year:true,prev:,next:,next-year:true" &&
        end === "prev-year:true,prev:,next:true,next-year:true" &&
        heading === "October 2026",
      `forms: a DatePicker's nav stops at min and max (${start} / ${end} / ${heading})`,
    );
    await p.keyboard.press("Escape");
    await submit(p);
    await pause(60);
    const errors = await p.$$eval("#f .form-field__error", (all) => all.map((el) => el.textContent).join("|"));
    check(errors === "Enter a date.|Pick a month.", `forms: required pickers say what to pick (${errors})`);
  });
  // With a panel open: the render pass reads these pages untouched, where a
  // floating calendar and a time list are hidden from axe.
  for (const name of ["datepicker", "datetimepicker", "input"]) {
    await r3At(group, name, { still: true }, async (p) => {
      const opened = await p.evaluate(async () => {
        const trigger = [...document.querySelectorAll<HTMLButtonElement>(
          ".datepicker:not(.datepicker--inline) [data-datepicker-trigger]",
        )].find((el) => el.getClientRects().length && !el.disabled);
        trigger?.scrollIntoView({ block: "center", behavior: "instant" });
        trigger?.click();
        await new Promise((r) => setTimeout(r, 400));
        return !!trigger?.closest(".datepicker")?.querySelector(".datepicker__panel:not([hidden])");
      });
      check(opened, `${name}: no floating calendar opened for the axe pass`);
      await axePass(p, `${fileOf(name)} (calendar open)`);
    });
  }
  await r3At(group, "timepicker", { still: true }, async (p) => {
    const opened = await p.evaluate(async () => {
      const toggle = [...document.querySelectorAll<HTMLButtonElement>("[data-timepicker-toggle]")]
        .find((el) => el.getClientRects().length && !el.disabled);
      toggle?.scrollIntoView({ block: "center", behavior: "instant" });
      toggle?.click();
      await new Promise((r) => setTimeout(r, 400));
      return !!toggle?.closest(".timepicker")?.querySelector(".timepicker__list:not([hidden])");
    });
    check(opened, "timepicker: no time list opened for the axe pass");
    await axePass(p, `${fileOf("timepicker")} (list open)`);
  });

  /* Date-time: each half says what it lacks (B-13) */
  await r3At(group, "datetimepicker", {}, async (p) => {
    await put(
      p,
      Form({
        id: "f",
        validate: true,
        content: html`${
          FormField({ id: "w", label: "When", control: DateTimePicker({ id: "w", name: "w", today, required: true }) })
        }<button id="go">Go</button>`,
      }),
    );
    const read = () =>
      p.evaluate(() => ({
        errors: [...document.querySelectorAll("#f .form-field__error")].map((el) => el.textContent).join("|"),
        date: document.getElementById("w-date-day")!.getAttribute("aria-invalid") === "true",
        time: document.getElementById("w-time")!.getAttribute("aria-invalid") === "true",
      }));
    await submit(p);
    await pause(60);
    const none = { ...await read(), focus: await at(p) };
    await press(p, "#w-date [data-datepicker-trigger]");
    await press(p, '#w-date [data-day="2026-09-16"]');
    await submit(p);
    await pause(60);
    const half = { ...await read(), focus: await at(p) };
    await focus(p, "#w-time");
    await p.keyboard.type("0930");
    await pause(60);
    const whole = await read();
    check(
      none.errors === "Enter a date." && none.date && !none.time && none.focus === "w-date-day" &&
        half.time && !half.date && half.focus === "w-time" && !/date/i.test(half.errors) && half.errors !== "" &&
        whole.errors === "" && !whole.date && !whole.time,
      `forms: a DateTimePicker reports the missing half on that half (${j({ none, half, whole })})`,
    );
  });

  /* Alt+↓ opens and Alt+↑ closes every picker, focus back on what opened it (B-11) */
  await r3At(group, "select", {}, async (p) => {
    await put(
      p,
      html`${Select({ id: "s", name: "s", options: letters })}${Combobox({ id: "c", name: "c", options: letters })}${
        DatePicker({ id: "d", name: "d", today })
      }${MonthPicker({ id: "m", name: "m", today })}${TimePicker({ id: "t", name: "t" })}${
        ColorPicker({ id: "k", name: "k", value: "#3b82f6" })
      }`,
    );
    for (
      const [opener, panel] of [
        ["#s", "#s-list"],
        ["#c", "#c-list"],
        ["#d-trigger", "#d .datepicker__panel"],
        ["#d-month", "#d .datepicker__panel"],
        ["#m-trigger", "#m-panel"],
        ["#t", "#t-list"],
        ["#k", "#k-panel"],
      ]
    ) {
      const alt = async (key: "ArrowDown" | "ArrowUp") => {
        await p.keyboard.down("Alt");
        await p.keyboard.press(key);
        await p.keyboard.up("Alt");
        await pause(320);
        return await p.$eval(panel, (el) => !(el as HTMLElement).hidden);
      };
      await focus(p, opener);
      const was = await at(p);
      const opened = await alt("ArrowDown");
      const closed = !(await alt("ArrowUp"));
      const back = await at(p);
      check(
        opened && closed && back === was,
        `forms: Alt+↓ / Alt+↑ on ${opener} (${j({ opened, closed, was, back })})`,
      );
    }
  });

  /* One look for a preset, and the kit's button for Apply (X2-10) */
  await r3At(group, "datepicker", {}, async (p) => {
    await put(
      p,
      html`${
        DatePicker({
          id: "d",
          name: "d",
          today,
          range: true,
          inline: true,
          open: true,
          presets: [{ label: "P", href: "#p" }],
        })
      }${DateTimePicker({ id: "w", name: "w", today, presets: [{ label: "P", value: "2026-09-20T08:00:00Z" }] })}`,
    );
    const look = (selector: string) =>
      p.$eval(selector, (el) => {
        const s = getComputedStyle(el);
        return [s.height, s.borderColor, s.backgroundColor, s.color, s.fontSize, s.paddingInlineStart, s.borderRadius]
          .join();
      });
    const [link, button] = [await look("#d .datepicker__preset"), await look("#w [data-datetime-preset]")];
    check(link === button, `forms: a DatePicker's preset and a DateTimePicker's look the same (${link} / ${button})`);
    check(
      await p.$eval("#d .datepicker__apply", (el) => el.matches(".btn.btn--primary.btn--sm")),
      "forms: Apply must be the kit's button",
    );
  });
}

/* ---------------------------------------------------------------------------
 * decidedClosedField: one closed-field design for every picker.
 * Decisions round (2026-12-25). Owned by one builder. Nothing outside this function changes with it.
 * ------------------------------------------------------------------------- */
export async function decidedClosedField(group: string): Promise<void> {
  const { html, render } = await import("@tundralibs/rapid/ui");
  const { ColorPicker } = await import("../../../components/color-picker/color-picker.ts");
  const { Combobox } = await import("../../../components/combobox/combobox.ts");
  const { DatePicker } = await import("../../../components/datepicker/datepicker.ts");
  const { DateTimePicker } = await import("../../../components/datetimepicker/datetimepicker.ts");
  const { Form } = await import("../../../components/form/form.ts");
  const { FormField } = await import("../../../components/form-field/form-field.ts");
  const { Input } = await import("../../../components/input/input.ts");
  const { MonthPicker } = await import("../../../components/monthpicker/monthpicker.ts");
  const { Select } = await import("../../../components/select/select.ts");
  const { TimePicker } = await import("../../../components/timepicker/timepicker.ts");
  type Markup = Parameters<typeof render>[0];
  type Size = "sm" | "md" | "lg";
  const j = (value: unknown) => JSON.stringify(value);

  /** Markup of this block's own at the top of the page, set up by the bundle as it arrives. */
  const put = async (p: Page, markup: Markup) => {
    await p.evaluate((text) => {
      document.getElementById("dcf")?.remove();
      const host = document.createElement("div");
      host.id = "dcf";
      host.innerHTML = text;
      (document.querySelector("main") ?? document.body).prepend(host);
      scrollTo({ top: 0, behavior: "instant" });
    }, render(markup));
    await pause(150);
  };

  /** Every picker, holding a value and clearable, at one size. */
  const letters = [{ value: "a", label: "Alpha", tone: "success" as const }, { value: "b", label: "Beta" }];
  const pickers = (size: Size): [string, Markup][] => [
    [
      "Select",
      Select({ id: "f-select", name: "select", size, clearable: true, options: letters.slice(1), value: "b" }),
    ],
    [
      "Combobox",
      Combobox({ id: "f-combobox", name: "combobox", size, clearable: true, options: letters.slice(1), value: "b" }),
    ],
    [
      "DatePicker",
      DatePicker({ id: "f-date", name: "date", size, clearable: true, value: "2026-12-01", today: "2026-12-01" }),
    ],
    ["MonthPicker", MonthPicker({ id: "f-month", name: "month", size, clearable: true, value: "2026-12" })],
    ["TimePicker", TimePicker({ id: "f-time", name: "time", size, clearable: true, value: "09:30" })],
    ["ColorPicker", ColorPicker({ id: "f-color", name: "color", size, clearable: true, value: "#10b981" })],
    [
      "DateTimePicker",
      DateTimePicker({
        id: "f-dt",
        name: "dt",
        size,
        clearable: true,
        value: "2026-12-01T09:00:00Z",
        today: "2026-12-01",
      }),
    ],
  ];
  const FIELD =
    ".combobox__field, .datepicker__field, .datepicker__trigger, .timepicker__field, .color-picker__trigger";
  const CLEAR = ".select__clear, .combobox__clear, .datepicker__clear, .timepicker__clear, .color-picker__clear";

  /* One anatomy at three sizes, both directions: height, where the value (or
     the lead) starts, where the glyph ends, one ×, all beside an Input. */
  for (const rtl of [false, true]) {
    await r3At(group, "form-field", { rtl, still: true }, async (p) => {
      for (const size of ["sm", "md", "lg"] as const) {
        const cells = pickers(size).map(([name, markup]) => html`<div data-field="${name}">${markup}</div>`);
        await put(p, html`<div data-field="Input">${Input({ id: "f-input", size, value: "Beta" })}</div>${cells}`);
        const seen = await p.evaluate(
          (FIELD, CLEAR, rtl) =>
            [...document.querySelectorAll<HTMLElement>("#dcf [data-field]")].flatMap((cell) => {
              const input = cell.querySelector<HTMLElement>(":scope > .input");
              // A field inside a field's frame is one of its parts.
              const frames = input
                ? [input]
                : [...cell.querySelectorAll<HTMLElement>(FIELD)].filter((el) =>
                  el.offsetParent && !el.parentElement!.closest(FIELD)
                );
              return frames.map((frame) => {
                const box = frame.getBoundingClientRect();
                const from = (r: DOMRect) => Math.round((rtl ? box.right - r.right : r.left - box.left) * 10) / 10;
                const to = (r: DOMRect) => Math.round((rtl ? r.left - box.left : box.right - r.right) * 10) / 10;
                const css = getComputedStyle(frame);
                const lead = frame.querySelector<HTMLElement>(".color-picker__swatch");
                // A typed part is a box a little wider than its digits: where the digits begin counts. The parts are
                // left to right on any page, so right to left the last one stands at the start.
                const parts = [...frame.querySelectorAll<HTMLInputElement>(".datepicker__part, .timepicker__part")];
                const part = parts.at(rtl ? -1 : 0);
                const text = lead ?? part ??
                  frame.querySelector<HTMLElement>("[data-select-text], .combobox__input, .datepicker__text");
                let air = 0;
                if (part) {
                  const pen = document.createElement("canvas").getContext("2d")!;
                  const at = getComputedStyle(part);
                  pen.font = `${at.fontWeight} ${at.fontSize} ${at.fontFamily}`;
                  air = (part.getBoundingClientRect().width - pen.measureText("0".repeat(part.value.length)).width) /
                    2;
                }
                const glyph = [...cell.querySelectorAll<SVGElement>("svg")].filter((svg) => {
                  const r = svg.getBoundingClientRect();
                  return r.width && r.top >= box.top && r.bottom <= box.bottom && r.left >= box.left &&
                    r.right <= box.right && !svg.closest(CLEAR);
                });
                const clear = [...cell.querySelectorAll<HTMLElement>(CLEAR)].filter((el) => {
                  const r = el.getBoundingClientRect();
                  return r.width && r.left >= box.left && r.right <= box.right && r.top < box.bottom;
                }).map((el) => el.getBoundingClientRect());
                return {
                  name: cell.dataset.field!,
                  height: box.height,
                  start: text ? from(text.getBoundingClientRect()) + air : parseFloat(css.paddingInlineStart) + 1,
                  font: css.fontSize,
                  glyphs: glyph.length,
                  glyphEnd: glyph[0] && to(glyph[0].getBoundingClientRect()),
                  glyphSize: glyph[0]?.getBoundingClientRect().width,
                  clears: clear.length,
                  beforeGlyph: !!clear[0] && !!glyph[0] && to(clear[0]) >= to(glyph[0].getBoundingClientRect()) + 15,
                  middle: clear[0] && Math.abs(clear[0].top + clear[0].height / 2 - box.top - box.height / 2),
                };
              });
            }),
          FIELD,
          CLEAR,
          rtl,
        );
        const [ref, ...rest] = seen;
        const where = `closed field, ${size}${rtl ? ", right to left" : ""}`;
        check(rest.length === 8, `${where}: seven pickers should show eight fields (${j(rest.map((f) => f.name))})`);
        for (const f of rest) {
          check(
            Math.abs(f.height - ref.height) < 0.6 && f.font === ref.font,
            `${where}: ${f.name} is ${f.height}px high at ${f.font}, an Input ${ref.height}px at ${ref.font}`,
          );
          // The digits stand in the middle of their part, to the nearest pixel or so.
          check(
            Math.abs(f.start - ref.start) <= (/Date|Time/.test(f.name) ? 1.5 : 0.6),
            `${where}: ${f.name}'s value starts ${f.start}px in, an Input's ${ref.start}px`,
          );
          check(
            f.glyphs === 1 && f.glyphSize === 15 && Math.abs(f.glyphEnd - ref.start) < 0.6,
            `${where}: ${f.name} should end with one 15px glyph, ${ref.start}px from the edge (${j(f)})`,
          );
        }
        const twice = rest.filter((f) => f.name !== "DateTimePicker" && (f.clears !== 1 || !f.beforeGlyph));
        check(!twice.length, `${where}: one × before the glyph (${j(twice)})`);
        check(
          rest.filter((f) => f.name === "DateTimePicker").reduce((n, f) => n + f.clears, 0) === 1,
          `${where}: a DateTimePicker has one ×, in its date half (${j(rest.slice(-2))})`,
        );
        check(rest.every((f) => !f.clears || f.middle < 0.6), `${where}: the × is centred in the field (${j(rest)})`);
      }
      // A lead of any kind takes the same 20px place.
      await put(
        p,
        html`${Select({ id: "f-tone", name: "tone", options: letters, value: "a" })}${
          ColorPicker({ id: "f-swatch", name: "swatch", value: "#10b981" })
        }`,
      );
      const leads = await p.evaluate(() =>
        ["#dcf .select__tone", "#dcf .color-picker__swatch"].map((s) =>
          document.querySelector(s)?.getBoundingClientRect().width
        )
      );
      check(j(leads) === "[20,20]", `closed field: a tone dot and a swatch take 20px each (${j(leads)})`);
    });
  }

  /* The × empties the value, says so once, keeps focus in the field; a form
     reset brings both back. */
  await r3At(group, "form-field", { still: true }, async (p) => {
    const changes: Record<string, string> = {
      Select: "select:change",
      Combobox: "combobox:change",
      DatePicker: "datepicker:change",
      MonthPicker: "monthpicker:change",
      TimePicker: "timepicker:change",
      ColorPicker: "color-picker:change",
      DateTimePicker: "datetimepicker:change",
    };
    for (const [name, markup] of pickers("md")) {
      await put(p, html`<form>${markup}</form>`);
      const read = () =>
        p.evaluate((CLEAR) => {
          const x = [...document.querySelectorAll<HTMLElement>("#dcf form " + CLEAR.split(", ").join(", #dcf form "))];
          return {
            posts: [
              ...new FormData(document.querySelector<HTMLFormElement>("#dcf form")!) as unknown as Iterable<
                [string, string]
              >,
            ].map(([k, v]) => `${k}=${v}`).join("&"),
            shown: x.filter((el) => el.offsetParent).length,
            name: x[0]?.getAttribute("aria-label") ?? "",
          };
        }, CLEAR);
      const before = await read();
      await p.evaluate((type) => {
        const w = window as unknown as { dcfHeard: number };
        w.dcfHeard = 0;
        document.querySelector("#dcf form")!.addEventListener(type, () => w.dcfHeard++);
      }, changes[name]);
      const x = await p.evaluateHandle(
        (CLEAR) =>
          [...document.querySelectorAll<HTMLElement>(CLEAR)].find((el) => el.closest("#dcf") && el.offsetParent)!,
        CLEAR,
      );
      await (x as unknown as { click(): Promise<void> }).click();
      await pause(120);
      const after = {
        ...await read(),
        ...await p.evaluate(() => ({
          heard: (window as unknown as { dcfHeard: number }).dcfHeard,
          focus: document.activeElement !== document.body && !!document.activeElement?.closest("#dcf form"),
        })),
      };
      check(
        before.shown === 1 && before.name.startsWith("Clear") && /=./.test(before.posts),
        `closed field: ${name} holding a value shows a named × (${j(before)})`,
      );
      check(
        after.posts.split("&").every((pair) => !pair || pair.endsWith("=")) && after.shown === 0,
        `closed field: ${name}'s × should empty what it posts and go (${j(after)})`,
      );
      check(after.heard === 1, `closed field: ${name}'s × should fire ${changes[name]} once (${after.heard})`);
      check(after.focus, `closed field: ${name}'s × should leave focus in the field`);
      await p.$eval("#dcf form", (el) => (el as HTMLFormElement).reset());
      await pause(120);
      const back = await read();
      check(
        back.posts === before.posts && back.shown === 1,
        `closed field: a form reset should bring ${name}'s value and × back (${j({ before, back })})`,
      );
    }
    // Disabled: a value, no ×.
    await put(
      p,
      html`${ColorPicker({ id: "off-c", name: "c", value: "#10b981", clearable: true, disabled: true })}${
        Combobox({ id: "off-b", name: "b", value: "a", clearable: true, disabled: true, options: letters })
      }`,
    );
    const off = await p.$$eval(
      "#dcf .color-picker__clear, #dcf .combobox__clear",
      (els) => els.filter((el) => (el as HTMLElement).offsetParent).length,
    );
    check(off === 0, `closed field: a disabled field shows no × (${off})`);
  });

  /* A clearable colour field starts empty; one that is not starts with a colour. */
  await r3At(group, "color-picker", { still: true }, async (p) => {
    const start = await p.evaluate(() => {
      const of = (id: string) => {
        const root = document.getElementById(id)!.closest("[data-color-picker]")!;
        return {
          text: root.querySelector("[data-color-picker-text]")!.textContent,
          posts: root.querySelector<HTMLInputElement>("[data-color-picker-value], .color-picker__native[name]")!.value,
          width: document.getElementById(id)!.getBoundingClientRect().width,
        };
      };
      return { empty: of("cat-cp-clear-empty"), compact: of("cat-cp-compact"), full: of("cat-cp-1") };
    });
    check(
      start.empty.text === "Pick a colour" && start.empty.posts === "",
      `color-picker: clearable without a value starts empty (${j(start.empty)})`,
    );
    check(
      start.compact.text === "#8b5cf6" && start.compact.width < 80 && start.compact.width >= 44,
      `color-picker: compact shows the swatch and chevron, the value kept in its text (${j(start.compact)})`,
    );
    await put(p, ColorPicker({ id: "plain", name: "plain" }));
    const plain = await p.$eval("#plain-native", (el) => (el as HTMLInputElement).value);
    check(plain === "#3b82f6", `color-picker: a field that cannot be cleared starts with a colour (${plain})`);
  });

  /* Typed text that is no colour is kept and explained. */
  await r3At(group, "color-picker", { still: true }, async (p) => {
    const field = "#c-field";
    const type = async (text: string) => {
      await p.click(field, { count: 3 });
      await p.keyboard.type(text);
    };
    const read = () =>
      p.evaluate(() => {
        const line = document.getElementById("c-field-error")!;
        const field = document.getElementById("c-field") as HTMLInputElement;
        const trigger = document.getElementById("c")!;
        const others = [...document.querySelectorAll<HTMLElement>("#dcf .form-field__error")];
        return {
          text: field.value,
          invalid: field.getAttribute("aria-invalid"),
          line: line.offsetParent ? line.textContent!.trim() : "",
          inPanel: !!line.closest(".color-picker__panel"),
          named: [field, trigger].every((el) =>
            (el.getAttribute("aria-describedby") ?? "").split(" ").includes("c-field-error")
          ),
          trigger: document.getElementById("c-text")!.textContent,
          frame: trigger.getAttribute("aria-invalid"),
          native: document.querySelector<HTMLInputElement>("#c-native")!.value,
          valid: document.querySelector<HTMLInputElement>("#c-native")!.validity.valid,
          lines: others.filter((el) => el.offsetParent).map((el) => el.textContent) + "",
          said: [...document.querySelectorAll("[data-ui-announcer]")].map((el) => el.textContent).join(" "),
          open: trigger.getAttribute("aria-expanded"),
        };
      });
    const says = "This is not a colour. Use #rgb, #rgba, #rrggbb, #rrggbbaa, rgb(), hsl().";
    await put(
      p,
      html`<form>${ColorPicker({ id: "c", name: "c", value: "#3b82f6" })}<button id="go">Go</button></form>`,
    );
    await p.evaluate(() => {
      document.querySelector("#dcf form")!.addEventListener("submit", (event) => {
        event.preventDefault();
        (event.target as HTMLElement).dataset.sent = "";
      });
    });
    await p.click("#c");
    await type("nonsense");
    const typing = await read();
    check(
      typing.invalid === null && !typing.line,
      `color-picker: half-typed text is not reported before the field is left (${j(typing)})`,
    );
    await p.keyboard.press("Enter");
    await pause(700);
    const kept = await read();
    check(
      kept.text === "nonsense" && kept.invalid === "true" && kept.line === says && kept.inPanel && kept.named &&
        kept.native === "#3b82f6" && !kept.valid,
      `color-picker: text that is no colour is kept, invalid, and the formats named (${j(kept)})`,
    );
    check(kept.said.includes(says), `color-picker: the message is announced (${kept.said})`);
    // The panel shuts: the closed field still shows it.
    await p.keyboard.press("Escape");
    await pause(400);
    const shut = await read();
    check(
      shut.open === "false" && shut.trigger === "nonsense" && shut.frame === "true" && shut.line === says &&
        !shut.inPanel,
      `color-picker: the closed field keeps the text and the message (${j(shut)})`,
    );
    // A plain form does not send it, and says it once.
    await p.focus("#go");
    await p.keyboard.press("Enter");
    await pause(120);
    const held = await read();
    const sent = await p.$eval("#dcf form", (el) => "sent" in (el as HTMLElement).dataset);
    const at = await p.evaluate(() => document.activeElement?.id);
    check(
      !sent && at === "c" && held.lines === says && !held.line,
      `color-picker: a form holding such text is not sent, one message shows (${j({ sent, at, held })})`,
    );
    // Opened again: focus on the text to put right; the colour it was ends it all.
    await p.keyboard.press("Enter");
    await pause(120);
    const again = await p.evaluate(() => document.activeElement?.id);
    await type("#3b82f6");
    await p.keyboard.press("Enter");
    await pause(120);
    const fixed = await read();
    check(
      again === "c-field" && fixed.invalid === null && fixed.frame === null && fixed.valid && !fixed.line &&
        !fixed.lines && !fixed.named && fixed.trigger === "#3b82f6",
      `color-picker: a colour ends the error, also the one it had (${again}, ${j(fixed)})`,
    );
    // Left by a press on a preset: the press still lands. A reset ends it too.
    await put(
      p,
      html`<form>${ColorPicker({ id: "c", name: "c", value: "#3b82f6", presets: ["#10b981"] })}</form>`,
    );
    await p.click("#c");
    await type("red");
    await p.click("#c-panel [data-color-picker-preset]");
    await pause(500);
    const preset = await read();
    check(
      preset.native === "#10b981" && preset.text === "#10b981" && !preset.line && preset.invalid === null,
      `color-picker: a preset pressed straight after wrong text is taken (${j(preset)})`,
    );
    await type("red");
    await p.keyboard.press("Enter");
    await pause(500);
    const red = await read();
    await p.$eval("#dcf form", (el) => (el as HTMLFormElement).reset());
    await pause(100);
    const reset = await read();
    check(
      red.invalid === "true" && reset.invalid === null && reset.text === "#3b82f6" && reset.valid && !reset.line,
      `color-picker: a form reset ends the error (${j({ red, reset })})`,
    );
    // Exactly the formats the message names, and near misses.
    const tries: [string, boolean][] = [
      ["#1a2", true],
      ["#1a2f", true],
      ["#11aa22", true],
      ["#11aa22ff", true],
      ["rgb(17 170 34)", true],
      ["rgb(17, 170, 34)", true],
      ["hsl(127 82% 37%)", true],
      ["green", false],
      ["11aa22", false],
      ["#11aa2", false],
      ["rgb(1.2.3 0 0)", false],
      ["hwb(120 7% 33%)", false],
    ];
    for (const [text, good] of tries) {
      await type(text);
      await p.keyboard.press("Enter");
      const r = await read();
      check((r.invalid === null) === good, `color-picker: "${text}" should ${good ? "" : "not "}be read as a colour`);
    }
    // In Form({ validate }): one message, on the closed field.
    await put(
      p,
      Form({
        id: "vf",
        action: "?colour",
        validate: true,
        content: html`${
          FormField({ id: "c", label: "Accent", control: (a) => ColorPicker({ ...a, name: "c", value: "#3b82f6" }) })
        }<button id="go">Go</button>`,
      }),
    );
    await p.click("#c");
    await type("red");
    await p.keyboard.press("Escape");
    await pause(500);
    await p.focus("#go");
    await p.keyboard.press("Enter");
    await pause(150);
    const checked = await read();
    check(
      checked.lines === says && !checked.line && checked.frame === "true" && !p.url().includes("?colour"),
      `color-picker: Form({ validate }) reports wrong text once and stays (${j(checked)}, ${p.url()})`,
    );
    // Inline: no trigger, so the text field is what is reported.
    await put(
      p,
      html`<form>${
        ColorPicker({ id: "in", name: "in", value: "#3b82f6", inline: true })
      }<button id="go">Go</button></form>`,
    );
    await p.click("#in-field", { count: 3 });
    await p.keyboard.type("red");
    await p.keyboard.press("Enter");
    await p.focus("#go");
    await p.keyboard.press("Enter");
    await pause(500);
    const inline = await p.evaluate(() => ({
      at: document.activeElement?.id,
      text: document.querySelector<HTMLInputElement>("#in-field")!.value,
      lines: [...document.querySelectorAll<HTMLElement>("#dcf .color-picker__error, #dcf .form-field__error")]
        .filter((el) => el.offsetParent).map((el) => el.textContent!.trim()),
    }));
    check(
      inline.at === "in-field" && inline.text === "red" && j(inline.lines) === j([says]),
      `color-picker: an inline picker reports wrong text on its own field, once (${j(inline)})`,
    );
    // An emptied clearable field is cleared.
    await put(p, html`<form>${ColorPicker({ id: "c", name: "c", value: "#3b82f6", clearable: true })}</form>`);
    await p.click("#c");
    await p.click(field, { count: 3 });
    await p.keyboard.press("Backspace");
    await p.keyboard.press("Enter");
    await pause(80);
    const emptied = await p.evaluate(() =>
      new FormData(document.querySelector<HTMLFormElement>("#dcf form")!).get("c")
    );
    check(emptied === "", `color-picker: a clearable field emptied by hand holds no colour (${emptied})`);
  });

  /* A token's × sits against the token's border, at its own size. */
  for (const rtl of [false, true]) {
    await r3At(group, "combobox", { rtl, still: true }, async (p) => {
      const { Chip } = await import("../../../components/badge/badge.ts");
      await put(
        p,
        html`${
          (["sm", "md", "lg"] as const).map((size) =>
            html`<div data-size="${size}">${
              Combobox({ id: `t-${size}`, name: size, size, multi: true, value: ["a", "b"], options: letters })
            }${Input({ id: `i-${size}`, size })}</div>`
          )
        }<div>${Chip({ label: "Design", removable: true })}</div><div class="cat-narrow">${
          Combobox({
            id: "t-long",
            name: "long",
            multi: true,
            value: ["l"],
            options: [{ value: "l", label: "A label far too long for one line of a field as narrow as this one" }],
          })
        }</div>`,
      );
      const seen = await p.evaluate((rtl) => {
        const chips = [...document.querySelectorAll<HTMLElement>("#dcf .chip--removable")];
        return {
          chips: chips.map((chip) => {
            const x = chip.querySelector<HTMLElement>(".chip__remove")!;
            const a = chip.getBoundingClientRect();
            const b = x.getBoundingClientRect();
            const css = getComputedStyle(x);
            return {
              text: chip.textContent!.trim().slice(0, 10),
              gap: rtl ? b.left - a.left - chip.clientLeft : a.right - chip.clientLeft - b.right,
              size: [b.width, b.height],
              round: parseFloat(css.borderTopLeftRadius) >= 12,
              inside: b.top >= a.top + chip.clientTop - 0.1 && b.bottom <= a.bottom - chip.clientTop + 0.1,
            };
          }),
          fields: [...document.querySelectorAll<HTMLElement>("#dcf [data-size]")].map((row) => [
            row.dataset.size,
            row.querySelector(".combobox__field")!.getBoundingClientRect().height,
            row.querySelector(".input")!.getBoundingClientRect().height,
          ]),
        };
      }, rtl);
      const where = rtl ? " (right to left)" : "";
      check(seen.chips.length === 8, `chip: eight removable chips on the page (${seen.chips.length})`);
      for (const c of seen.chips) {
        check(
          Math.abs(c.gap) < 0.1 && c.size[0] === 24 && c.size[1] === 24 && c.round && c.inside,
          `chip${where}: the × of "${c.text}" should meet the border, round, 24 by 24 and inside it (${j(c)})`,
        );
      }
      check(
        seen.fields.every(([, field, input]) => Math.abs(Number(field) - Number(input)) < 0.6),
        `combobox${where}: a row of tokens keeps the field as high as an Input (${j(seen.fields)})`,
      );
    });
  }

  /* Forced colours: the frame, the glyph and the × are still there. */
  await r3At(group, "form-field", { still: true }, async (p) => {
    const cdp = await p.createCDPSession();
    await cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "forced-colors", value: "active" }] });
    await put(p, html`${pickers("md").map(([name, markup]) => html`<div data-field="${name}">${markup}</div>`)}`);
    const flat = await p.evaluate(
      (FIELD, CLEAR) =>
        [...document.querySelectorAll<HTMLElement>("#dcf [data-field]")].filter((cell) => {
          const frame = [...cell.querySelectorAll<HTMLElement>(FIELD)].find((el) => el.offsetParent)!;
          const x = [...cell.querySelectorAll<HTMLElement>(CLEAR)].find((el) => el.offsetParent);
          const css = getComputedStyle(frame);
          return !matchMedia("(forced-colors: active)").matches || !x || parseFloat(css.borderTopWidth) < 1 ||
            css.borderTopColor === css.backgroundColor || getComputedStyle(x).color === css.backgroundColor;
        }).map((cell) => cell.dataset.field),
      FIELD,
      CLEAR,
    );
    check(!flat.length, `closed field: a frame or × is lost in forced colours (${j(flat)})`);
  });

  /* Without the script the native fields show, and nothing of the closed ones. */
  await r3At(group, "form-field", { js: false }, async (p) => {
    const seen = await p.$$eval(
      "#cat-ff-closed .form-field",
      (fields, FIELD, CLEAR) =>
        fields.map((field) => ({
          label: field.querySelector("label")?.textContent?.trim(),
          native: [...field.querySelectorAll<HTMLElement>("select, input:not([type=hidden])")]
            .filter((el) => el.offsetParent).map((el) => el.getAttribute("type") ?? el.tagName.toLowerCase()).join(),
          drawn: [...field.querySelectorAll<HTMLElement>(`${FIELD}, ${CLEAR}`)]
            .filter((el) => el.offsetParent && !el.matches(".combobox__field")).length,
        })),
      FIELD,
      CLEAR,
    );
    check(
      seen.map((f) => f.native).join(" ") === "text select text date month time color date,time" &&
        seen.every((f) => !f.drawn),
      `closed field: a page without the script shows the native fields alone (${j(seen)})`,
    );
  });
}
