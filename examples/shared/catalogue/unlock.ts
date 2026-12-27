/** Catalogue cases for components/unlock — see examples/shared/catalogue.ts. */
import { html } from "@tundralibs/rapid/ui";
import { Button } from "../../../components/button/button.ts";
import { Card } from "../../../components/card/card.ts";
import { UnlockOpen, UnlockSequence } from "../../../components/unlock/unlock.ts";
import { caseOf, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";
import {
  UNLOCK_PASSWORD,
  unlockDemoAction,
  type UnlockDemoFrame,
  unlockDemoFrame,
  unlockDemoTemplates,
} from "../unlock-demo.ts";

/** A brand mark whose strokes draw themselves on arrival (pathLength="1"). */
const MARK = html`
  <svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true" focusable="false" fill="none"
    stroke="currentColor" stroke-width="3" stroke-linecap="round">
    <circle cx="24" cy="24" r="16" pathLength="1" />
    <path
      d="M17 24l5 5 9-10" pathLength="1" />
  </svg>
`;

export function entry(routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  /** A frame, its "Start again" button and the static page's stand-in replies. */
  const demo = (frame: Omit<UnlockDemoFrame, "action">, extra = html``) => {
    const f = { ...frame, action: routes.unlock, csrfToken: routes.csrfToken };
    return html`
      <div class="cat-unlock"
        data-demo-runtime>${unlockDemoFrame(f)}<div class="cat-row cat-unlock__tools">${Button({
          label: "Start again",
          variant: "outline",
          size: "sm",
          attrs: { "data-action": `${unlockDemoAction(f)}&reset`, "data-target": `#${frame.id}`, "data-swap": "outer" },
        })}${extra}</div>${unlockDemoTemplates(f)}</div>
    `;
  };
  const hint = `password “${UNLOCK_PASSWORD}” opens it, any other is refused (422), “offline” fails (503)`;
  return {
    name: "unlock",
    cases: [
      caseOf(
        `effect: "doors" — the card folds into the seal, the seal moves to the middle; open parts the doors, a refusal shakes the seal (#cat-unlock-doors; ${hint})`,
        demo({ id: "cat-unlock-doors", effect: "doors" }),
      ),
      caseOf(
        `effect: "vanish" — the card shrinks, blurs and fades away (#cat-unlock-vanish)`,
        demo({ id: "cat-unlock-vanish", effect: "vanish" }),
      ),
      caseOf(
        `effect: "disintegrate" — the card breaks into drifting particles, inline-start edge first (#cat-unlock-dust)`,
        demo({ id: "cat-unlock-dust", effect: "disintegrate" }),
      ),
      caseOf(
        `effect: "fold" — the card folds back on its top edge (#cat-unlock-fold)`,
        demo({ id: "cat-unlock-fold", effect: "fold" }),
      ),
      caseOf(
        "arrive + a brand mark + brand — the doors close in, the mark draws itself, the card rises (#cat-unlock-arrive)",
        demo(
          { id: "cat-unlock-arrive", effect: "doors", arrive: true, mark: MARK, brand: html`<span>Acme</span>` },
          Button({
            label: "Replay the arrival",
            variant: "ghost",
            size: "sm",
            attrs: { "data-demo-call": "uiUnlock.arrive", "data-demo-target": "#cat-unlock-arrive" },
          }),
        ),
      ),
      caseOf(
        `state: "error", mark: false — a refusal the server rendered as a whole page (no JS): the pill already says so (#cat-unlock-error)`,
        demo({ id: "cat-unlock-error", effect: "vanish", state: "error", mark: false }),
      ),
      caseOf(
        `state: "verifying" — the frame as it waits on the server: card gone, the pill says so (#cat-unlock-still, static)`,
        html`<div class="cat-unlock">${
          UnlockSequence({
            id: "cat-unlock-still",
            effect: "vanish",
            state: "verifying",
            content: Card({ title: "Sign in", body: html`<p>The card that went away.</p>` }),
          })
        }</div>`,
      ),
      caseOf(
        "UnlockOpen({ next }) — the 2xx reply that opens a frame, then loads `next` (shown bare)",
        html`<div>${UnlockOpen({ next: "/dashboard", message: "Welcome back" })}</div>`,
      ),
    ],
  };
}
