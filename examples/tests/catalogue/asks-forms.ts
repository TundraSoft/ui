/// <reference lib="dom" />
/**
 * Forms that follow their fields: a refused field in a closed `<details>`, steppers that submit, panels that follow
 * tokens and rows, an input that asks the server while someone types, a group's `max`, and the height of fields of
 * several lines (Textarea, the Editor's views). Each by what a person sees or does.
 */
import { type Html, html } from "@tundralibs/rapid/ui";
import type { Page } from "puppeteer-core";
import { Alert, FormErrorAlert } from "../../../components/alert/alert.ts";
import { Button } from "../../../components/button/button.ts";
import { ChatComposer } from "../../../components/chat/chat.ts";
import { ChoiceCardGroup } from "../../../components/choice-card/choice-card.ts";
import { Checkbox, ChoiceGroup } from "../../../components/choice/choice.ts";
import { Accordion, Collapsible } from "../../../components/collapsible/collapsible.ts";
import { Combobox } from "../../../components/combobox/combobox.ts";
import { Editor } from "../../../components/editor/editor.ts";
import { Empty } from "../../../components/empty/empty.ts";
import { FileInput } from "../../../components/file-input/file-input.ts";
import { Form } from "../../../components/form/form.ts";
import { FormField } from "../../../components/form-field/form-field.ts";
import { InlineEdit } from "../../../components/inline-edit/inline-edit.ts";
import { Input, InputGroup } from "../../../components/input/input.ts";
import { NumberInput } from "../../../components/number-input/number-input.ts";
import { Repeater } from "../../../components/repeater/repeater.ts";
import { Select } from "../../../components/select/select.ts";
import { Tabs } from "../../../components/tabs/tabs.ts";
import { Textarea } from "../../../components/textarea/textarea.ts";
import { Timeline } from "../../../components/timeline/timeline.ts";
import { Toast } from "../../../components/toast/toast.ts";
import { bare, check, go, openPage, pause, steadyClick } from "./harness.ts";

export async function asksForms(group: string): Promise<void> {
  if (group === "forms") {
    await refusedInClosedRow();
    await refusedInHiddenTab();
    await steppersSubmit();
    await panelsFollowTokens();
    await panelsSettle();
    await pickerLabelGap();
    await wholePictures();
    await longWords();
    await asksWhileTyping();
    await askedInTheDemo();
    await atMost();
    await linesOfText();
    await editorHeight();
  }
  if (group === "cards") await nestedRows();
  if (group === "data") await linesElsewhere();
}

const submit = Button({ id: "go", label: "Save", type: "submit" });
const field = (id: string, control = Input({ id, name: id, required: true })) =>
  FormField({ id, label: id, required: true, control });

/** Where a person is: the focused element, whether it can be seen, and the rows that are open. */
const where = (p: Page) =>
  p.evaluate(() => {
    const at = document.activeElement!;
    const box = at.getBoundingClientRect();
    const own = at.closest(".form-field")?.querySelector(".form-field__error");
    return {
      id: at.id,
      seen: at.checkVisibility() && box.height > 0 && box.top >= 0 && box.bottom <= innerHeight,
      message: Boolean(own?.checkVisibility() && own.textContent!.trim()),
      open: [...document.querySelectorAll("details[open]")].map((d) => d.id),
    };
  });

/** Counts what a form sends, and keeps the page where it is. */
const countSubmits = (p: Page) =>
  p.evaluate(() => {
    const w = globalThis as unknown as { sent: string[] };
    w.sent = [];
    document.addEventListener("submit", (e) => {
      if (e.defaultPrevented) return;
      e.preventDefault();
      w.sent.push(new URLSearchParams(new FormData(e.target as HTMLFormElement) as unknown as string[][]).toString());
    });
  });
const sent = (p: Page) => p.evaluate(() => (globalThis as unknown as { sent: string[] }).sent);

/** What `read` says once it is `want`, or after three seconds: a busy machine is late, not wrong. */
async function soon(read: () => Promise<string>, want: string): Promise<string> {
  let got = await read();
  for (let i = 0; i < 30 && got !== want; i++) {
    await pause(100);
    got = await read();
  }
  return got;
}
/** The form was sent this once, and not again a moment later. */
async function sentOnce(p: Page): Promise<boolean> {
  await soon(async () => String((await sent(p)).length), "1");
  await pause(600);
  return (await sent(p)).length === 1;
}

/** A refused submit takes the person to the field, whatever is closed around it. */
async function refusedInClosedRow() {
  const tall = html`<p>${Array.from({ length: 40 }, () => html`Text.<br>`)}</p>`;
  const rows = (last: Html) =>
    Accordion({
      id: "acc",
      items: [
        { id: "one", title: "One", open: true, content: tall },
        {
          id: "two",
          title: "Two",
          content: Collapsible({
            id: "in",
            title: "In",
            content: html`<details id="plain"><summary>Plain</summary>${last}</details>`,
          }),
        },
      ],
    });
  const error = { state: "error" as const, message: "Not saved.", fields: { deep: "Wrong." }, values: {} };
  const p = await bare(
    Form({
      id: "f",
      action: "#",
      method: "get",
      validate: true,
      error,
      content: html`${rows(field("deep"))}${submit}`,
    }),
  );
  await countSubmits(p);
  await p.click("#go");
  let at = await where(p);
  check(
    at.id === "deep" && at.seen && at.message && at.open.join() === "two,in,plain",
    `closed rows: a refused submit opens them all, closes the accordion's other row and focuses the field (${
      JSON.stringify(at)
    })`,
  );
  await pause(500);
  at = await where(p);
  check(
    at.seen && at.open.join() === "two,in,plain",
    `closed rows: the field moved once things settled (${JSON.stringify(at)})`,
  );
  await p.evaluate(() => {
    document.querySelectorAll("details").forEach((d) => (d as HTMLDetailsElement).open = false);
    scrollTo({ top: 0, behavior: "instant" });
  });
  await p.click(".alert a");
  at = await where(p);
  check(
    at.id === "deep" && at.seen && at.open.join() === "two,in,plain",
    `closed rows: a link of the error summary opens them too (${JSON.stringify(at)})`,
  );
  await p.close();

  // An engine that gives a closed row's content no box: the field is still checked, a hidden part still is not.
  const boxless = await bare(
    Form({
      id: "f",
      action: "#",
      method: "get",
      validate: true,
      content: html`<div hidden>${field("never")}</div>${rows(field("deep"))}${submit}`,
    }),
  );
  await boxless.addStyleTag({ content: "details:not([open]) > :not(summary) { display: none !important }" });
  await countSubmits(boxless);
  await boxless.click("#go");
  at = await where(boxless);
  check(
    at.id === "deep" && at.seen && !(await sent(boxless)).length,
    `closed rows: a field without a box is not sent unchecked (${JSON.stringify(at)})`,
  );
  await boxless.close();

  // A plain form: form.js speaks for a Select's hidden control, in a closed row too.
  const select = Select({
    id: "plan",
    name: "plan",
    required: true,
    placeholder: "Pick",
    options: ["a", "b"].map((v) => ({ value: v, label: v })),
  });
  const plain = await bare(html`<form id="f" action="#">${rows(field("plan", select))}${submit}</form>`);
  await countSubmits(plain);
  await plain.click("#go");
  at = await where(plain);
  check(
    at.id === "plan" && at.seen && at.message && !(await sent(plain)).length,
    `closed rows: a plain form's refused Select is opened and focused (${JSON.stringify(at)})`,
  );
  await plain.close();
}

/** A field in a tab that is not selected: an error link, a refused submit and a plain form all take the person there. */
async function refusedInHiddenTab() {
  const pick = Select({
    id: "deep",
    name: "deep",
    required: true,
    placeholder: "Pick",
    options: [{ value: "a", label: "a" }],
  });
  const tabs = (last: Html, disabled = false) =>
    html`${
      Tabs({
        id: "outer",
        items: [
          { id: "first", label: "First", content: html`<p>First</p>` },
          {
            id: "second",
            label: "Second",
            disabled,
            content: Tabs({
              id: "inner",
              items: [
                { id: "third", label: "Third", content: html`<p>Third</p>` },
                { id: "fourth", label: "Fourth", content: last },
              ],
            }),
          },
        ],
      })
    }${submit}`;
  const at = (p: Page) =>
    p.evaluate(() => ({
      focus: document.activeElement?.id,
      tabs: [...document.querySelectorAll('.tabs__tab[aria-selected="true"]')].map((t) => t.textContent?.trim()).join(),
      shown: !!document.getElementById("deep")?.getClientRects().length,
    }));
  const error = { message: "Not saved.", fields: { deep: "Wrong." } };
  const text = () => field("deep");
  const cases: [string, Html, string][] = [
    ["an error link", Form({ id: "f", action: "#", error, content: tabs(text()) }), ".alert a"],
    [
      "an error link to a Select",
      Form({ id: "f", action: "#", error, content: tabs(field("deep", pick)) }),
      ".alert a",
    ],
    ["a checked form's submit", Form({ id: "f", action: "#", validate: true, content: tabs(text()) }), "#go"],
    [
      "a checked form's Select",
      Form({ id: "f", action: "#", validate: true, content: tabs(field("deep", pick)) }),
      "#go",
    ],
    ["a plain form's submit", html`<form id="f" action="#">${tabs(text())}</form>`, "#go"],
    ["a plain form's Select", html`<form id="f" action="#">${tabs(field("deep", pick))}</form>`, "#go"],
  ];
  for (const [name, markup, press] of cases) {
    const p = await bare(markup);
    await countSubmits(p);
    await p.click(press);
    await pause();
    const now = await at(p);
    check(
      now.focus === "deep" && now.shown && now.tabs === "Second,Fourth" && !(await sent(p)).length,
      `hidden tab: ${name} does not take the person to the field (${JSON.stringify(now)})`,
    );
    await p.close();
  }
  // A script asking whether the form is complete moves nothing; a tab nobody can open holds no submit up.
  const asked = await bare(html`<form id="f" action="#">${tabs(text())}</form>`);
  await asked.evaluate(() => (document.getElementById("f") as HTMLFormElement).checkValidity());
  check((await at(asked)).tabs === "First,Third", "hidden tab: checkValidity() changed the tab");
  await asked.close();
  const shut = await bare(Form({ id: "f", action: "#", validate: true, content: tabs(text(), true) }));
  await countSubmits(shut);
  await shut.click("#go");
  await pause();
  check((await sent(shut)).length === 1, "hidden tab: a disabled tab's field holds the submit up");
  await shut.close();
}

/** A row inside another row is not in its accordion, and opening it leaves the outer one open. */
async function nestedRows() {
  const p = await bare(Accordion({
    id: "acc",
    items: [
      {
        id: "a",
        title: "A",
        open: true,
        content: Collapsible({ id: "in", title: "In", content: html`<p id="deep">Deep</p>` }),
      },
      { id: "b", title: "B", content: html`<p>B</p>` },
    ],
  }));
  await p.click("#in > summary");
  await pause(600);
  const open = () => p.$$eval("details[open]", (els) => els.map((el) => el.id).join());
  check(await open() === "a,in", `Accordion: opening a row inside a row closes the outer one (${await open()})`);
  await p.click("#b > summary");
  await pause(600);
  check(await open() === "in,b", `Accordion: the other row of the group closes (${await open()})`);
  await p.evaluate(() => (location.hash = "deep"));
  await pause(100);
  check(
    await open() === "a,in",
    `Accordion: a deep link into a nested row opens both and closes the rest (${await open()})`,
  );
  await p.close();
}

async function steppersSubmit() {
  const p = await bare(Form({
    id: "f",
    action: "#",
    method: "get",
    autosubmit: true,
    content: html`${
      FormField({ id: "n", label: "Seats", control: NumberInput({ id: "n", name: "n", value: 5, scrub: true }) })
    }${Input({ id: "q", name: "q" })}`,
  }));
  await countSubmits(p);
  const reset = () => p.evaluate(() => void ((globalThis as unknown as { sent: string[] }).sent = []));
  const up = '[data-number-step="up"]';
  // Timed in the page: a busy machine can put half a second between two clicks sent from here.
  const early = await p.$eval(up, async (el) => {
    for (let i = 0; i < 5; i++) {
      (el as HTMLElement).click();
      await new Promise((r) => setTimeout(r, 100));
    }
    return (globalThis as unknown as { sent: string[] }).sent.length;
  });
  check(!early, "autosubmit steppers: submitted in the middle of a run of presses");
  check(
    await sentOnce(p) && (await sent(p)).join() === "n=10&q=",
    `autosubmit steppers: five presses submit once (${await sent(p)})`,
  );

  await reset();
  await p.hover(up);
  await p.mouse.down();
  await pause(1100);
  check(!(await sent(p)).length, "autosubmit steppers: submitted while the button is held");
  await p.mouse.up();
  await sentOnce(p);
  const held = await sent(p);
  check(
    held.length === 1 && Number(/n=(\d+)/.exec(held[0])![1]) > 12,
    `autosubmit steppers: holding submits once (${held})`,
  );

  // Sent some other way meanwhile, typed over, or gone: nothing goes twice.
  await reset();
  await p.$eval(up, (el) => {
    (el as HTMLElement).click();
    (el.closest("form") as HTMLFormElement).requestSubmit();
  });
  await pause(700);
  check((await sent(p)).length === 1, `autosubmit steppers: a submit after a press sent it twice (${await sent(p)})`);
  await reset();
  await p.$eval(up, (el) => (el as HTMLElement).click()); // it leaves focus in the field
  await p.keyboard.type("1");
  await p.keyboard.press("ArrowUp");
  await pause(700);
  check(!(await sent(p)).length, `autosubmit steppers: typing and the arrow keys submitted (${await sent(p)})`);
  await p.keyboard.press("Enter");
  await pause(100);
  check((await sent(p)).length === 1, "autosubmit steppers: Enter sends what was typed");

  await reset();
  const label = (await (await p.$("label[for=n]"))!.boundingBox())!;
  await p.mouse.move(label.x + 5, label.y + label.height / 2);
  await p.mouse.down();
  await p.mouse.move(label.x + 45, label.y + label.height / 2, { steps: 8 });
  check(!(await sent(p)).length, "autosubmit steppers: a drag submitted before it ended");
  await p.mouse.up();
  await pause(50);
  check(
    (await sent(p)).length === 1,
    `autosubmit steppers: a drag on the label submits once at its end (${await sent(p)})`,
  );
  await pause(600);
  check((await sent(p)).length === 1, "autosubmit steppers: a drag submitted again later");

  await reset();
  await p.$eval(up, (el) => {
    (el as HTMLElement).click();
    el.closest("form")!.remove();
  });
  await pause(600);
  check(!(await sent(p)).length, "autosubmit steppers: a form that is gone submitted");
  await p.close();
}

async function panelsFollowTokens() {
  const p = await bare(Form({
    id: "f",
    action: "#",
    method: "get",
    content: html`
      ${Combobox({
        id: "team",
        name: "team",
        ariaLabel: "Team",
        multi: true,
        options: [{ value: "a", label: "Alpha" }, { value: "b", label: "Beta" }],
        value: ["b"],
      })}<div id="any" data-show-when="[name=team]">Any</div><div id="alpha" data-show-when="[name=team]"
        data-show-value="a">A</div>${Repeater({
          id: "rows",
          name: "rows",
          label: "Rows",
          rows: [{}],
          row: (i) => Input({ id: `r-${i}`, name: `rows-${i}-x`, attrs: { "aria-label": "X" } }),
        })}<div id="some" data-show-unless="[name=rows-count]"
        data-show-value="0">Some</div>${Button({ id: "undo", label: "Reset", type: "reset" })}
    `,
  }));
  const shown = () =>
    p.$$eval("#any, #alpha, #some", (els) => els.filter((el) => el.checkVisibility()).map((el) => el.id).join());
  const is = async (want: string, what: string) => {
    const got = await soon(shown, want);
    check(got === want, `data-show-when: ${what} (${got}, not ${want})`);
  };
  await is("any,some", "as rendered");
  await p.focus("#team");
  await p.keyboard.type("Alp");
  await p.keyboard.press("Enter");
  await is("any,alpha,some", "a pick shows the panel that asks for it");
  await p.keyboard.press("Escape");
  while (await p.$("#f .chip__remove")) await p.click("#f .chip__remove");
  await is("some", "the last token removed hides both");
  await p.click("[data-repeater-remove]");
  await is("", "the last row removed hides the panel that counts them");
  await p.click("[data-repeater-add]");
  await is("some", "a row added shows it again");
  await p.click("#undo");
  await soon(async () => String((await shown()).startsWith("any")), "true");
  check(
    (await shown()).startsWith("any"),
    `data-show-when: a reset that restores the token shows its panel (${await shown()})`,
  );
  await p.close();
}

/**
 * A panel that follows a control further down the page, which sits in a panel that follows one further down still. A
 * pick sends two events (`input`, `change`), so only a chain of three shows a single pass.
 */
async function panelsSettle() {
  const held = (name: string) => Input({ id: name, name, value: "mail", attrs: { "aria-label": name } });
  const p = await bare(Form({
    id: "f",
    action: "#",
    method: "get",
    content: html`
      <div id="words" data-show-when="[name=source]">Source is set</div><div id="none"
        data-show-unless="[name=source]">Nothing is set</div><div id="middle"
        data-show-when="[name=medium]">${held(
          "source",
        )}</div><div id="last" data-show-when="#folder-native"
        data-show-value="campaign">${held("medium")}</div>${Select(
          {
            id: "folder",
            name: "folder",
            searchable: false,
            value: "plain",
            attrs: { "aria-label": "Folder" },
            options: [{ value: "plain", label: "Plain" }, { value: "campaign", label: "Campaign" }],
          },
        )}
    `,
  }));
  const shown = () =>
    p.$$eval(
      "#words, #none, #middle, #last",
      (els) => els.filter((el) => el.checkVisibility()).map((el) => el.id).join(),
    );
  const is = async (want: string, what: string) => {
    const got = await soon(shown, want);
    check(got === want, `data-show-when: ${what} (${got}, not ${want})`);
  };
  const pick = async (label: string) => {
    await p.click("#folder");
    await p.waitForSelector("#folder-list [role=option]", { visible: true });
    await p.$$eval("#folder-list [role=option]", (els, label) => {
      (els.find((el) => el.textContent!.trim() === label) as HTMLElement).click();
    }, label);
  };
  await is("none", "a panel above the one it follows is right on load");
  await pick("Campaign");
  await is("words,middle,last", "a pick opens a chain of panels from the last to the first");
  await pick("Plain");
  await is("none", "and shuts it again");
  await p.close();

  // Two panels that turn each other on and off never settle: the page must go on all the same.
  const ring = await bare(html`<form><div data-show-when="[name=b]">${held("a")}</div><div
      data-show-unless="[name=a]">${held("b")}</div><div id="after" data-show-when="[name=c]">After</div>${
    held("c")
  }</form>`);
  check(await ring.$eval("#after", (el) => el.checkVisibility()), "data-show-when: panels in a ring stop the others");
  await ring.close();
}

/** A Combobox's own label stands as far from the box as a FormField's. */
async function pickerLabelGap() {
  const options = [{ value: "a", label: "Alpha" }];
  const p = await bare(html`
    <div id="plain">${FormField({
      id: "one",
      label: "Folder",
      control: Input({ id: "one", name: "one" }),
    })}</div>
    <div id="single">${Combobox({ id: "two", name: "two", label: "Owner", options })}</div>
    <div id="multi">${Combobox({ id: "three", name: "three", label: "Tags", multi: true, options })}</div>
    <div id="tags">${Combobox({ id: "four", name: "four", label: "Words", tags: true, multi: true, options })}</div>
  `);
  const [plain, ...own] = await p.evaluate(() =>
    ["plain", "single", "multi", "tags"].map((id) => {
      const root = document.getElementById(id)!;
      const words = document.createRange();
      words.selectNodeContents(root.querySelector("label")!);
      const box = root.querySelector(".combobox__field, .input")!.getBoundingClientRect();
      return box.top - words.getBoundingClientRect().bottom;
    })
  );
  check(
    own.every((gap) => Math.abs(gap - plain) < 0.6),
    `Combobox: its label is ${own.join(", ")}px from the box, a FormField's ${plain}px`,
  );
  await p.close();
}

/** FileInput({ preview: "image" }) shows the whole picture, on a ground a theme can set; an avatar is cut to its disc. */
async function wholePictures() {
  const url = `data:image/svg+xml,${
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="80"><path d="M0 0h400v80H0z"/></svg>',
    )
  }`;
  const p = await bare(
    html`${
      (["image", "avatar"] as const).map((preview) =>
        FileInput({ id: preview, name: preview, preview, ariaLabel: preview, value: { name: "logo.svg", url } })
      )
    }`,
  );
  const look = () =>
    p.$$eval(
      ".file-input__image",
      (els) => els.map((el) => `${getComputedStyle(el).objectFit} ${getComputedStyle(el).backgroundColor}`),
    );
  const [image, avatar] = await look();
  check(image.startsWith("contain"), `FileInput: an image preview is cut (${image})`);
  check(avatar.startsWith("cover"), `FileInput: an avatar no longer fills its disc (${avatar})`);
  check(!image.endsWith("rgba(0, 0, 0, 0)"), "FileInput: an image preview has no ground of its own");
  await p.addStyleTag({ content: ":root { --file-input-preview-ground: rgb(1, 2, 3) }" });
  check((await look())[0] === "contain rgb(1, 2, 3)", "FileInput: --file-input-preview-ground is not read");
  await p.close();
}

/** One word longer than the page (a pasted address) breaks inside its box: the page never scrolls sideways. */
async function longWords() {
  const word = "x".repeat(3000);
  const control = Input({ id: "c", name: "c" });
  const cases: Record<string, Html> = {
    "Alert title": Alert({ title: word, body: "Text" }),
    "Alert body": Alert({ title: "Title", body: word }),
    "Alert items": Alert({ title: "Title", items: [word] }),
    "Alert fields": Alert({ title: "Title", fields: { name: word } }),
    "Alert field name": Alert({ title: "Title", fields: { [word]: "Text" } }),
    "FormErrorAlert message": FormErrorAlert({ message: word, fields: {} }),
    "FormErrorAlert fields": FormErrorAlert({ message: "Fix these", fields: { c: word } }),
    "Collapsible title": Collapsible({ id: "row", title: word, content: html`Text` }),
    "Collapsible meta": Collapsible({ id: "row", title: "Title", meta: word, content: html`Text` }),
    "Collapsible content": Collapsible({ id: "row", title: "Title", content: html`<p>${word}</p>`, open: true }),
    "Timeline title": Timeline({ items: [{ title: word }] }),
    "Timeline meta": Timeline({ items: [{ title: "Title", meta: word }] }),
    "Timeline text": Timeline({ items: [{ title: "Title", text: word }] }),
    "Toast body": Toast({ body: word }),
    "Toast meta": Toast({ body: "Text", meta: word }),
    "Empty title": Empty({ title: word }),
    "Empty text": Empty({ title: "Title", text: word }),
    "Empty inline": Empty({ title: word, text: word, variant: "inline" }),
    "FormField label": FormField({ id: "c", label: word, control }),
    "FormField help": FormField({ id: "c", label: "Label", help: word, control }),
    "FormField error": FormField({ id: "c", label: "Label", error: word, control }),
  };
  const p = await bare(
    html`${Object.entries(cases).map(([name, markup]) => html`<div data-long="${name}" hidden>${markup}</div>`)}`,
  );
  for (const width of [1280, 375]) {
    await p.setViewport({ width, height: 800 });
    const wide = await p.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>("[data-long]")].filter((el) => {
        el.hidden = false;
        const over = document.documentElement.scrollWidth > document.documentElement.clientWidth;
        el.hidden = true;
        return over;
      }).map((el) => el.dataset.long)
    );
    check(!wide.length, `a long word widens the page at ${width}px: ${wide.join(", ")}`);
  }
  // Beside a long message the field's name stays in one piece.
  const lines = await p.$eval('[data-long="Alert fields"]', (el) => {
    (el as HTMLElement).hidden = false;
    const name = document.createRange();
    name.selectNodeContents(el.querySelector(".alert__field-name")!);
    return name.getClientRects().length;
  });
  check(lines === 1, `Alert: a long message breaks the field's name over ${lines} lines`);
  await p.close();
}

async function asksWhileTyping() {
  const ask = { action: "/look?kind=page&slug=old", target: "#out" };
  const p = await bare(html`
    <form id="f"
      action="#">${Input({ id: "slug", name: "slug", value: "acme", ...ask })}${Input({
        id: "bare",
        ...ask,
        action: "/look",
        delay: 50,
      })}${Input({
        id: "secret",
        type: "password",
        name: "secret",
        reveal: true,
        ...ask,
        delay: 50,
      })}<div id="around">${Input({
        id: "inside",
        name: "inside",
        action: "/look",
        target: "#around",
        delay: 50,
      })}</div>${Input({
        id: "count",
        type: "number",
        name: "count",
        value: "1",
        ...ask,
        action: "/look",
        delay: 50,
      })}<button id="go">Go</button></form>
    <p id="out" aria-live="polite"></p>
  `);
  await countSubmits(p);
  const warned: string[] = [];
  p.on("console", (m) => m.type() === "warn" && warned.push(m.text()));
  // Nothing without the runtime.
  await p.focus("#bare");
  await p.keyboard.type("a");
  await pause(150);
  await p.evaluate(() => {
    const w = globalThis as unknown as { asked: string[]; gap: number; ok: boolean; rapid: unknown };
    let typed = 0;
    document.addEventListener("input", () => (typed = performance.now()));
    w.asked = [];
    w.ok = true;
    w.rapid = {
      swap: (url: string, target: string) => {
        w.gap = performance.now() - typed;
        w.asked.push(`${url} ${target}`);
        return Promise.resolve(w.ok);
      },
    };
  });
  const asked = () => p.evaluate(() => (globalThis as unknown as { asked: string[] }).asked.splice(0).join(" | "));
  /** What was asked, once something was. */
  const next = async () => {
    await p.waitForFunction(() => (globalThis as unknown as { asked: string[] }).asked.length > 0, { timeout: 3000 })
      .catch(() => {});
    return asked();
  };
  await p.click("#slug");
  await pause(400);
  check(await asked() === "", "Input action: a click on the field asked");
  await p.keyboard.press("End");
  await p.keyboard.type(" & co");
  let got = await next();
  const gap = await p.evaluate(() => (globalThis as unknown as { gap: number }).gap);
  check(gap >= 290, `Input action: asked before the pause was over (${gap}ms after the last key)`);
  check(
    got === "/look?kind=page&slug=acme%20%26%20co #out",
    `Input action: one request, the name's own value replaced (${got})`,
  );
  await p.keyboard.type("x");
  await p.keyboard.press("Backspace");
  await pause(450);
  check(await asked() === "", "Input action: asked about a value it had asked about");
  await p.$eval("#slug", (el) => (el as HTMLInputElement).select());
  await p.keyboard.press("Backspace");
  got = await next();
  check(got === "/look?kind=page&slug= #out", `Input action: an emptied field asks (${got})`);

  // A submit calls a waiting request off.
  await p.keyboard.type("y");
  await p.keyboard.press("Enter");
  await pause(450);
  check(await asked() === "" && (await sent(p)).length === 1, "Input action: asked after the form was submitted");

  // A reset puts the first value back, and the answer with it.
  await p.$eval("#f", (el) => (el as HTMLFormElement).reset());
  got = await next();
  check(got === "/look?kind=page&slug=acme #out", `Input action: a reset asks about the value it restores (${got})`);

  // An input method: not before the word is done.
  await p.evaluate(() => {
    const el = document.querySelector<HTMLInputElement>("#slug")!;
    el.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
    el.value = "か";
    el.dispatchEvent(new InputEvent("input", { bubbles: true, isComposing: true }));
  });
  await pause(450);
  check(await asked() === "", "Input action: asked in the middle of a composition");
  await p.$eval("#slug", (el) => el.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true })));
  got = await next();
  check(got.endsWith("slug=%E3%81%8B #out"), `Input action: the finished word asks (${got})`);

  await p.focus("#bare");
  await p.keyboard.type("b");
  got = await next();
  check(got === "/look?q=b #out", `Input action: no name asks as q, after its own delay (${got})`);
  await p.focus("#count");
  await p.keyboard.type("2");
  got = await next();
  check(/^\/look\?count=\d+ #out$/.test(got), `Input action: a number field asks (${got})`);
  await p.focus("#secret");
  await p.keyboard.type("hunter2");
  await p.click("[data-password-reveal]");
  await p.focus("#secret");
  await p.keyboard.type("3");
  await pause(200);
  check(await asked() === "", "Input action: a password was sent in an address");

  await p.focus("#inside");
  await p.keyboard.type("a");
  await pause(150);
  await p.keyboard.type("b");
  await pause(150);
  check(
    warned.filter((w) => w.includes('data-input-target="#around"')).length === 1 && warned.length === 1,
    `Input action: one warning for a target that holds its field (${warned.join(" | ")})`,
  );

  // A request that failed may be asked again.
  await asked();
  await p.evaluate(() => void ((globalThis as unknown as { ok: boolean }).ok = false));
  await p.focus("#bare");
  await p.keyboard.type("c");
  const first = await next();
  await pause(50);
  await p.keyboard.type("d");
  await p.keyboard.press("Backspace");
  got = await next();
  check(
    first === got && got === "/look?q=bc #out",
    `Input action: a failed request is asked again (${first}, ${got})`,
  );
  await p.close();
}

/** The static page's own case, answered by the stand-in runtime. */
async function askedInTheDemo() {
  const p = await openPage();
  await go(p, "input");
  await steadyClick(p, "#cat-in-ask");
  const reply = () => p.$eval("#cat-in-ask-reply", (el) => el.textContent!.replace(/\s+/g, " ").trim());
  for (const [keys, want] of [["acme", "acme.test/acme is free."], ["admin", "acme.test/admin is taken."]]) {
    await p.$eval("#cat-in-ask", (el) => (el as HTMLInputElement).select());
    await p.keyboard.type(keys);
    const said = await soon(reply, want);
    check(said === want, `Input action in the demo: "${said}", not "${want}"`);
  }
  await p.$eval("#cat-in-ask", (el) => (el as HTMLInputElement).select());
  await p.keyboard.press("Backspace");
  const empty = "Type a name to see its address.";
  check(await soon(reply, empty) === empty, "Input action in the demo: emptied, the answer goes");
  await p.close();
}

async function atMost() {
  const boxes = (name: string) =>
    ["a", "b", "c"].map((value) => Checkbox({ id: `${name}-${value}`, name, value, label: `Box ${value}` }));
  const p = await bare(Form({
    id: "f",
    action: "#",
    method: "get",
    validate: true,
    content: html`${
      FormField({
        id: "g",
        label: "Topics",
        control: ({ id, labelledBy }) => ChoiceGroup({ id, labelledBy, min: 2, max: 2, items: boxes("t") }),
      })
    }${
      ChoiceCardGroup({
        id: "cards",
        type: "checkbox",
        name: "card",
        label: "Cards",
        max: 1,
        maxMessage: "Only {n}.",
        items: [{ value: "x", label: "X", checked: true }, { value: "y", label: "Y", checked: true }],
      })
    }${submit}`,
  }));
  await countSubmits(p);
  const said = async () => {
    await pause();
    return p.$$eval(
      ".form-field__error",
      (els) => els.filter((el) => el.checkVisibility()).map((el) => el.textContent!.trim()).filter(Boolean).join(" "),
    );
  };
  await p.click("#go");
  check(await said() === "Pick at least 2. Only 1.", `max: a submit words each side (${await said()})`);
  // Too many: every card in one colour, border and ring, though one input carries the state.
  await pause(400);
  const frames = await p.evaluate(() => {
    const danger = document.body.appendChild(document.createElement("i"));
    danger.style.color = "var(--color-danger)";
    const red = getComputedStyle(danger).color;
    danger.remove();
    return [...document.querySelectorAll("#cards .choice-card__box")].map((el) => {
      const s = getComputedStyle(el);
      return `${s.borderStyle} ${s.borderColor === red} ${s.boxShadow.startsWith(red)}`;
    }).join();
  });
  check(frames === "dashed true true,dashed true true", `max: the frames of a refused group's cards (${frames})`);
  const focused = await p.evaluate(() => document.activeElement?.id);
  check(focused === "t-a", `max: focus goes to the first group's first box (${focused})`);
  for (const id of ["a", "b"]) await p.click(`#t-${id}`);
  check(await said() === "Only 1.", `max: min = max is met by exactly that many (${await said()})`);
  await p.click("#t-c");
  const third = await p.$eval("#t-c", (el) => (el as HTMLInputElement).checked);
  check(
    third && await said() === "Pick no more than 2. Only 1.",
    `max: a box past it can be ticked and the message says so (${third}, ${await said()})`,
  );
  await p.click("#t-a");
  await p.click("#cards input");
  check(await said() === "", `max: unticking clears it (${await said()})`);
  await p.click("#go");
  check((await sent(p)).join() === "t=b&t=c&card=y", `max: the form then goes out (${await sent(p)})`);
  await p.close();
}

type Box = { h: number; top: number; line: number };
const boxOf = (p: Page, selector: string): Promise<Box> =>
  p.$eval(selector, (el) => {
    const s = getComputedStyle(el);
    return { h: el.getBoundingClientRect().height, top: parseFloat(s.paddingTop), line: parseFloat(s.lineHeight) };
  });

async function linesOfText() {
  const area = (id: string, props: Partial<Parameters<typeof Textarea>[0]>) =>
    Textarea({ id, name: id, attrs: { "aria-label": id }, ...props });
  const p = await bare(html`
    ${area("r3", { rows: 3 })}${area("r12", { rows: 12 })}${area("none", {})}${area("sm", {
      rows: 3,
      size: "sm",
    })}${area("lg", { rows: 3, size: "lg" })}${area("auto", { autosize: true, rows: 1 })}${InputGroup({
      start: "#",
      control: area("grouped", { rows: 3, size: "sm" }),
    })}<div
      class="input-float">${area("floating", {
        rows: 3,
        placeholder: " ",
      })}<label class="input-float__label" for="floating">Note</label></div>${Input({ id: "one", name: "one" })}
  `);
  const [r3, r12, none, sm, lg, auto, grouped, floating, one] = await Promise.all(
    ["r3", "r12", "none", "sm", "lg", "auto", "grouped", "floating", "one"].map((id) => boxOf(p, `#${id}`)),
  );
  check(
    Math.abs(r12.h - r3.h - 9 * r3.line) < 1,
    `Textarea rows: 12 rows are nine lines taller than 3 (${r3.h}, ${r12.h}, line ${r3.line})`,
  );
  check(r3.top >= 6 && sm.top >= 6, `Textarea: the text stands clear of the top edge (${r3.top}px, sm ${sm.top}px)`);
  check(none.h >= 96, `Textarea without rows: a few lines of room (${none.h})`);
  check(sm.h < r3.h && r3.h < lg.h, `Textarea sizes: three rows of each differ (${sm.h}, ${r3.h}, ${lg.h})`);
  check(
    Math.abs(auto.h - one.h) < 1.5,
    `Textarea autosize: one line is as tall as an input (${auto.h} beside ${one.h})`,
  );
  check(grouped.h > 3 * grouped.line, `Textarea in an InputGroup keeps its rows (${grouped.h})`);
  check(
    floating.top > 14 && floating.h > 3 * floating.line,
    `Textarea under a floating label (${JSON.stringify(floating)})`,
  );
  await p.focus("#auto");
  await p.keyboard.type("a\nb\nc\nd");
  const grown = await boxOf(p, "#auto");
  check(
    Math.abs(grown.h - auto.h - 3 * auto.line) < 2,
    `Textarea autosize: grows by its lines (${auto.h} → ${grown.h})`,
  );
  await p.close();
}

async function editorHeight() {
  const lines = (n: number) => Array.from({ length: n }, (_, i) => `<p>Line ${i}</p>`).join("");
  const p = await bare(html`<style>
      #cap { --editor-max-height: 200px }
    </style>${Editor({ id: "short", name: "a", mode: "html", ariaLabel: "A", value: lines(1) })}${
    Editor({ id: "long", name: "b", mode: "html", ariaLabel: "B", value: lines(30), sourceView: true })
  }<div id="cap">${Editor({ id: "capped", name: "c", mode: "html", ariaLabel: "C", value: lines(30) })}</div>${
    Editor({ id: "md", name: "d", mode: "markdown", ariaLabel: "D", rows: 12, value: "x" })
  }${
    Editor({
      id: "split",
      name: "e",
      mode: "markdown",
      ariaLabel: "E",
      preview: "split",
      previewAction: "/p",
      value: "x\n".repeat(60),
    })
  }`);
  const view = (id: string, part = "surface") =>
    p.$eval(`#${id} .editor__${part}, .editor:has(#${id}) .editor__${part}`, (el) => ({
      h: Math.round(el.getBoundingClientRect().height),
      over: el.scrollHeight - el.clientHeight,
      auto: getComputedStyle(el).overflowY === "auto",
    }));
  const [short, long, capped, md] = [
    await view("short"),
    await view("long"),
    await view("capped"),
    await view("md", "source"),
  ];
  check(short.h === 128, `Editor surface: its smallest is --editor-min-height (${short.h})`);
  check(long.h > 600 && long.over <= 0, `Editor surface: grows with its text (${JSON.stringify(long)})`);
  check(
    capped.h === 200 && capped.over > 300 && capped.auto,
    `Editor --editor-max-height: scrolls inside (${JSON.stringify(capped)})`,
  );
  check(md.h > 250, `Editor rows: twelve lines of Markdown (${md.h})`);
  const before = short.h;
  await p.click("#short .editor__surface, .editor:has(#short) .editor__surface");
  for (let i = 0; i < 9; i++) await p.keyboard.press("Enter");
  check((await view("short")).h > before + 60, `Editor surface: grows as someone types (${(await view("short")).h})`);
  await p.emulateMediaType("print");
  const paper = await view("capped");
  check(paper.h > 600 && !paper.auto, `Editor --editor-max-height: paper has all of it (${JSON.stringify(paper)})`);
  await p.close();
}

/** The other fields of several lines keep the height they had. */
async function linesElsewhere() {
  const p = await bare(
    html`${
      InlineEdit({ id: "note", name: "note", value: "One\nTwo", multiline: true, action: "#", ariaLabel: "Note" })
    }${ChatComposer({ id: "chat", action: "#" })}`,
  );
  const chat = await boxOf(p, "#chat textarea, .chat__input");
  check(chat.h >= 30 && chat.h <= 40 && chat.top > 4, `ChatComposer: one line high (${JSON.stringify(chat)})`);
  const note = await p.$eval(
    "textarea.inline-edit__input",
    (el) => (el.closest("[hidden]")?.removeAttribute("hidden"), el.className),
  );
  check(
    note.split(" ").filter((c) => c === "input--multiline").length === 1,
    `InlineEdit multiline: the class once (${note})`,
  );
  await p.close();
}
