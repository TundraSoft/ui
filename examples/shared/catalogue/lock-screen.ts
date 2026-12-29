/** Catalogue cases for components/lock-screen — see examples/shared/catalogue.ts. */
import { html } from "@tundralibs/rapid/ui";
import { Button } from "../../../components/button/button.ts";
import { FormField } from "../../../components/form-field/form-field.ts";
import { Input } from "../../../components/input/input.ts";
import { LockScreen, type LockScreenReason } from "../../../components/lock-screen/lock-screen.ts";
import { caseOf, caseRow, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";
import { UNLOCK_PASSWORD, unlockDemoAction, unlockDemoForm, unlockDemoTemplates } from "../unlock-demo.ts";

const reasons: Record<LockScreenReason, string> = {
  idle: "Locked after 15 quiet minutes. Unlock to go on.",
  demand: "You locked this screen. Unlock to go on.",
  server: "Your session was locked. Unlock to go on.",
  tab: "Locked in another tab. Unlock to go on.",
};

export function entry(routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  const frame = { id: "cat-lockpw", effect: "doors" as const, action: routes.unlock, csrfToken: routes.csrfToken };
  const why = { id: "cat-lockwhy", effect: "vanish" as const, action: routes.unlock, csrfToken: routes.csrfToken };
  const idle = {
    id: "cat-lockidle",
    effect: "disintegrate" as const,
    action: routes.unlock,
    csrfToken: routes.csrfToken,
  };
  return {
    name: "lock-screen",
    cases: [
      caseOf(
        `lock on demand — type a draft, press "Lock now", unlock with “${UNLOCK_PASSWORD}” (any other password is refused); the draft is still there (#cat-lock)`,
        html`<div class="cat-narrow" data-demo-runtime>${
          FormField({
            id: "cat-lock-draft",
            label: "Unsaved draft",
            control: Input({ id: "cat-lock-draft", name: "draft", placeholder: "Type something, then lock" }),
          })
        }${
          caseRow(
            Button({ label: "Lock now", variant: "outline", attrs: { "data-lock-now": "#cat-lock" } }),
          )
        }${
          LockScreen({
            id: "cat-lock",
            user: { name: "Ada Lovelace", detail: "ada@example.com" },
            content: unlockDemoForm({
              id: "cat-lockpw-form",
              action: unlockDemoAction(frame),
              csrfToken: routes.csrfToken,
            }),
            signOut: { action: "?sign-out", csrfToken: routes.csrfToken },
            effect: "vanish",
          })
        }${unlockDemoTemplates(frame)}</div>`,
      ),
      caseOf(
        'idle: 15, lockAction, sync, effect: "disintegrate", initials — locks after 15 quiet minutes in any of the site\'s tabs and tells the server; "Lock now" shows it at once (#cat-lock-idle)',
        html`<div data-demo-runtime>${
          caseRow(Button({ label: "Lock now", variant: "outline", attrs: { "data-lock-now": "#cat-lock-idle" } }))
        }${
          LockScreen({
            id: "cat-lock-idle",
            user: { name: "Grace Hopper", detail: "Navy Research", avatar: { initials: "GH", status: "away" } },
            content: unlockDemoForm({
              id: "cat-lockidle-form",
              action: unlockDemoAction(idle),
              csrfToken: routes.csrfToken,
            }),
            idle: 15,
            lockAction: routes.lock || undefined,
            sync: true,
            effect: "disintegrate",
          })
        }${unlockDemoTemplates(idle)}</div>`,
      ),
      caseOf(
        `reasonText — the line under the name says why the screen is locked; “Lock now” says so (#cat-lock-why)`,
        html`<div data-demo-runtime>${
          caseRow(Button({ label: "Lock now", variant: "outline", attrs: { "data-lock-now": "#cat-lock-why" } }))
        }${
          LockScreen({
            id: "cat-lock-why",
            user: { name: "Ada Lovelace", detail: "ada@example.com" },
            reasonText: reasons,
            content: unlockDemoForm({
              id: "cat-lockwhy-form",
              action: unlockDemoAction(why),
              csrfToken: routes.csrfToken,
            }),
            effect: "vanish",
          })
        }${unlockDemoTemplates(why)}</div>`,
      ),
    ],
  };
}
