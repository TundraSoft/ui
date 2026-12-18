/** Usage examples for components/effects — merged into examples/docs/usage.ts. */
import { html } from "@tundralibs/rapid/ui";
import { Button } from "../../../components/button/button.ts";
import { Card } from "../../../components/card/card.ts";
import { renderAttrs } from "../../../shared/attrs.ts";
import { effectAttrs, SwipeRow } from "../../../components/effects/effects.ts";
import { tipAttrs } from "../../../components/tooltip/tooltip.ts";
import { Icon, type IconName } from "../../../shared/icons.ts";
import type { UsageExample } from "../usage.ts";

export const usage: Record<string, UsageExample[]> = {
  "components/effects": [
    {
      title: "A ripple and a magnetic pull on a call to action",
      render: () =>
        Button({ label: "Start free trial", variant: "accent", attrs: effectAttrs({ ripple: true, magnetic: 0.25 }) }),
    },
    {
      title: "Confetti when a form's swap succeeds",
      render: () =>
        html`<form method="post" action="/invites" data-action="/invites" ${
          renderAttrs(effectAttrs({ burst: true }))
        }>${Button({ label: "Send invite", type: "submit" })}</form>`,
    },
    {
      title: "A tilting plan card",
      render: () => Card({ title: "Pro", body: "$24 / month", attrs: effectAttrs({ tilt: 8 }) }),
    },
    {
      title: "A label that shimmers while the work runs",
      note:
        '`shimmer: "busy"` lights the text only while the region around it is `aria-busy="true"`; when the reply replaces the region, or the attribute goes, it is plain text again.',
      render: () =>
        html`
          <div id="summary" aria-busy="true" aria-live="polite">
            <p><span ${renderAttrs(effectAttrs({ shimmer: "busy" }))}>Reading 14 documents…</span></p>
          </div>
        `,
    },
    {
      title: "The recommended plan, pointed at",
      note: "One beam per screen. `speed` is `fast`, `calm` (the default) or `slow`.",
      render: () =>
        Card({ title: "Team", body: "$24 per seat, billed yearly", attrs: effectAttrs({ beam: { speed: "slow" } }) }),
    },
    {
      title: "A launcher that magnifies under the pointer",
      note:
        "On the flex row that holds the items. The bar is yours; the effect grows the items and widens the bar's ground to make room. Each item names itself and shows its tip on focus.",
      render: () =>
        html`<ul class="launcher" ${renderAttrs(effectAttrs({ dock: true }))}>${
          ([["/", "Home", "home"], ["/links", "Links", "link"], ["/inbox", "Inbox", "mail"]] as [
            string,
            string,
            IconName,
          ][]).map(([href, label, icon]) =>
            html`<li><a href="${href}" aria-label="${label}" ${renderAttrs(tipAttrs(label))}>${
              Icon(icon, { size: 20 })
            }</a></li>`
          )
        }</ul>`,
    },
    {
      title: "Any row that swipes away",
      note: "`swipe:dismiss` bubbles from the row whichever way it went: a drag, its ×, or Delete.",
      render: () =>
        html`<ul class="stack">${
          SwipeRow({ id: "draft-3", item: "Draft saved", content: Card({ title: "Draft saved", body: "2 min ago" }) })
        }</ul>`,
    },
  ],
};
