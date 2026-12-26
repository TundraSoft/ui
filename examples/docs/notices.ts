/**
 * The Notices example in docs/UI-Rapid.md as real code: a page frame that
 * shows the notice a redirect brought along. The kit toasts a notice on a
 * swap; on a full page it is the app's to draw. `test-templates.ts` renders
 * it and fails when the guide's block differs; `test-app.ts` follows a real
 * redirect through it.
 */
import { html } from "@tundralibs/rapid/ui";
import { Alert } from "../../components/alert/alert.ts";
import { StackedLayout } from "../../layouts/stacked/stacked.ts";
import { asRapidLayout } from "../../templates/layout.ts";

export const noticeLayout = asRapidLayout((body, _data, { notice }) =>
  StackedLayout({
    content: html`<div class="stack stack--lg">${
      notice && Alert({
        tone: notice.kind === "error" ? "danger" : notice.kind,
        body: notice.text,
        dismissible: true,
      })
    }${body}</div>`,
  })
);
