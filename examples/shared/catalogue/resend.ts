/** Catalogue cases for components/resend — see examples/shared/catalogue.ts. */
import { html } from "@tundralibs/rapid/ui";
import { Otp } from "../../../components/otp/otp.ts";
import { Resend } from "../../../components/resend/resend.ts";
import { CsrfField } from "../../../components/form/form.ts";
import { caseOf, caseRow, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

export function entry(routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "resend",
    cases: [
      caseOf(
        "waiting on render — the label counts down, then it works again; each press starts the wait anew (#cat-resend-wait, 5 s)",
        caseRow(Resend({ id: "cat-resend-wait", label: "Send a new link", seconds: 5, href: "?resend" })),
      ),
      caseOf(
        "waiting: false — ready at once, resting only after a press (#cat-resend-ready)",
        caseRow(
          Resend({
            label: "Send a new code",
            seconds: 4,
            waiting: false,
            variant: "outline",
            attrs: { id: "cat-resend-ready" },
          }),
        ),
      ),
      caseOf(
        "data-resend-wait on hand-written markup — any button or link (#cat-resend-plain)",
        html`<button type="button" class="btn btn--ghost btn--sm" id="cat-resend-plain" data-resend-wait="3">Resend email</button>`,
      ),
      caseOf(
        "Otp({ resend }) — under the cells, posting the surrounding form to its own route (#cat-otp-resend)",
        html`<form method="post" action="?verify">${CsrfField({ token: routes.csrfToken })}${
          Otp({
            id: "cat-otp-resend",
            name: "code",
            label: "Code we sent to ada@example.com",
            resend: { label: "Send a new code", seconds: 30, action: "?resend-code" },
          })
        }</form>`,
      ),
    ],
  };
}
