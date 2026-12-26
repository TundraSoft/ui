/**
 * More cases for components/editor — the Split preview, the bubble
 * toolbar, uploads in place, autosave and other people's cursors.
 * `cases()` is spread into the editor entry of examples/shared/catalogue.ts,
 * which holds the component's other cases.
 *
 * Everything here works on the static site too: the stand-ins in
 * `[data-demo-runtime]` (examples/pages/site/assets.ts) answer the preview,
 * autosave and upload requests from the `<template data-demo-fragment>`s
 * below, and the buttons push cursors as `rapid:push` events. In the
 * example app the real runtime is loaded, so the templates stay inert and
 * the routes answer.
 */
import { type Html, html } from "@tundralibs/rapid/ui";
import { Button } from "../../../components/button/button.ts";
import { Editor } from "../../../components/editor/editor.ts";
import { caseOf, caseRow, type CatalogueCase } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

/** A plan long enough to scroll, its sections of very different lengths. */
const plan = [
  "# Launch checklist",
  "Everything before the spring launch.",
  "",
  "## Links",
  "- Create **lnk.test/spring** with UTM tags",
  "- Add the QR code to the poster",
  "- Share with partners",
  "- Pin the link in the team channel",
  "",
  "## Domains",
  "Move `go.acme.com` to the new edge.",
  "",
  "## Analytics",
  "Pin the _Campaigns_ report to the dashboard.",
  "",
  "Send the weekly digest to the team.",
  "",
  "Turn on the referrer breakdown.",
  "",
  "Check bot filtering on the launch links.",
  "",
  "Add a goal for signups from the poster.",
  "",
  "Share the report with the partners.",
  "",
  "## After launch",
  "- Archive the test links",
  "- Write the retrospective",
  "- Move the poster QR to the evergreen link",
  "",
  "## Open questions",
  "Do we keep the old short links redirecting for a year, or for ninety days?",
  "",
  "> Decide before the partners' review.",
].join("\n");

const shared = "<p>Q3 plan: move every partner link to the new domain, then turn on the weekly digest for each team. " +
  "Maya owns the domain work and Jon owns the digest.</p>" +
  "<p>Open question: do we keep the old short links redirecting for a year, or for ninety days?</p>";

/** A button that pushes `data` on the live channel, as the server would. */
const push = (id: string, label: string, channel: string, data: unknown): Html =>
  Button({
    id,
    label,
    variant: "outline",
    size: "sm",
    // `{n}` counts the clicks, so "{n}0" moves ten characters further each time.
    attrs: {
      "data-demo-event": "rapid:push",
      "data-demo-detail": JSON.stringify({ channel, data }).replace(/"\{n\}(\d)"/g, "{n}$1"),
    },
  });

/**
 * What the static page's stand-ins answer: the preview route renders the
 * posted Markdown, an upload "stores" the file as the sample picture, a
 * draft is saved after a moment, and the offline route refuses.
 */
const standIns = (routes: DemoRoutes): Html =>
  html`
    <template data-demo-fragment="${routes.preview}" data-demo-render="markdown" data-demo-delay="250"></template>
    <template
      data-demo-fragment="${routes.upload}" data-demo-delay="1800">../uploads/placeholder.svg</template>
    <template
      data-demo-fragment="${routes.autosave}" data-demo-delay="700"></template>
    <template
      data-demo-fragment="?autosave-offline" data-demo-delay="500" data-demo-status="503"></template>
  `;

export function cases(routes: DemoRoutes): CatalogueCase[] {
  return [
    caseOf(
      'preview "split" — Write stays the default; the Split button puts the source and the server\'s preview side by side under ONE scrollbar, the preview keyed to the source by heading and fetched again a moment after typing stops; select text for the bubble toolbar (#cat-ed-split)',
      html`<div data-demo-runtime>${standIns(routes)}${
        Editor({
          id: "cat-ed-split",
          ariaLabel: "Launch plan",
          name: "plan",
          preview: "split",
          previewAction: routes.preview,
          bubble: true,
          rows: 10,
          value: plan,
        })
      }</div>`,
    ),
    caseOf(
      'preview false — no Write / Preview switch at all (a reply box); preview "tab" is the default the first case shows (#cat-ed-nopreview)',
      Editor({
        id: "cat-ed-nopreview",
        ariaLabel: "Reply",
        name: "reply",
        preview: false,
        toolbar: "basic",
        statusBar: false,
        rows: 3,
        placeholder: "Reply…",
      }),
    ),
    caseOf(
      "bubble in html mode — select some text and a small toolbar floats over it (bold, italic, underline, strikethrough, link); Alt+F10 moves into it, Escape leaves (#cat-ed-bubble)",
      Editor({
        id: "cat-ed-bubble",
        ariaLabel: "Summary",
        name: "summary-html",
        mode: "html",
        bubble: true,
        toolbar: "basic",
        rows: 4,
        value: "<p>Select a few words of this sentence, and format them from the toolbar that appears.</p>",
      }),
    ),
    caseOf(
      "uploadAction in html mode — drop or paste an image: a placeholder with its thumbnail and a progress bar sits where the caret was, then becomes the image (#cat-ed-drop)",
      html`<div data-demo-runtime>${
        Editor({
          id: "cat-ed-drop",
          ariaLabel: "Post",
          name: "post-html",
          mode: "html",
          uploadAction: routes.upload,
          rows: 5,
          value: "<p>Drop an image anywhere in this text.</p>",
        })
      }</div>`,
    ),
    caseOf(
      "autosave + cursors — a pause in typing saves the draft (Saving…, then Saved); other people's carets and selections arrive over rapid:push, each with its name (#cat-ed-live)",
      html`<div data-demo-runtime class="stack">${
        Editor({
          id: "cat-ed-live",
          ariaLabel: "Shared document",
          name: "doc",
          mode: "html",
          toolbar: "basic",
          autosave: { action: routes.autosave, delay: 800 },
          cursors: "cat-ed-live",
          rows: 5,
          value: shared,
        })
      }${
        caseRow(
          push("cat-ed-live-maya", "Maya moves", "cat-ed-live", { id: "maya", name: "Maya", offset: "{n}0" }),
          push("cat-ed-live-jon", "Jon selects", "cat-ed-live", {
            id: "jon",
            name: "Jon",
            tone: 2,
            offset: "{n}5",
            end: "{n}9",
          }),
          push("cat-ed-live-leave", "Maya leaves", "cat-ed-live", { id: "maya", gone: true }),
        )
      }</div>`,
    ),
    caseOf(
      "autosave that fails — the status bar says Not saved, with Try again (statusBar false still shows the save state) (#cat-ed-offline)",
      html`<div data-demo-runtime>${
        Editor({
          id: "cat-ed-offline",
          ariaLabel: "Draft",
          name: "draft",
          toolbar: "minimal",
          statusBar: false,
          autosave: { action: "?autosave-offline", delay: 600 },
          rows: 3,
          value: "Type here: the save is refused.",
        })
      }</div>`,
    ),
  ];
}
