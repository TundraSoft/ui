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
      title: "A heading that decodes into place",
      note:
        '`decode` scrambles the text and settles it left to right when it scrolls into view (`"hover"` plays it again on pointer entry). Screen readers read the real text throughout; reduced motion skips it.',
      render: () => html`<h2 ${renderAttrs(effectAttrs({ decode: true }))}>Ship faster with fewer meetings</h2>`,
    },
    {
      title: "A delete that folds its row away",
      note:
        "`fold` collapses the row as soon as the request leaves (the `data-target`, else the nearest row or list item, or the selector given) and brings it back with a shake when the server answers with an error.",
      render: () =>
        html`<li id="key-4">Old API key <form method="post" action="/keys/4/delete" ${
          renderAttrs({
            "data-action": "/keys/4/delete",
            "data-target": "#key-4",
            "data-swap": "outer",
            ...effectAttrs({ fold: true }),
          })
        }>${Button({ label: "Delete", size: "sm", variant: "ghost", type: "submit" })}</form></li>`,
    },
    {
      title: "Swipe actions on a list row",
      note:
        "A drag (finger or mouse) uncovers the buttons; past half the row a `fullSwipe` runs the outer one. ←/→ on the focused row and Tab into a button open it too, so nothing needs a gesture. An action with `action` posts its own form and swaps the row; one with neither `href` nor `action` fires `swipe:action`.",
      render: () =>
        html`<ul class="stack">${
          SwipeRow({
            id: "mail-12",
            content: Card({ title: "Invoice from Northwind", body: "Due on the 30th" }),
            fullSwipe: true,
            actions: {
              start: [{ label: "Pin", tone: "accent" }],
              end: [
                { label: "Archive", tone: "warning", action: "/mail/12/archive" },
                { label: "Delete", tone: "danger", action: "/mail/12/delete", attrs: effectAttrs({ fold: true }) },
              ],
            },
          })
        }</ul>`,
    },
    {
      title: "A theme toggle that wipes",
      note:
        '`data-theme-transition="wipe"` on the toggle (or on `<html>` for every toggle) grows the new palette as a circle from the button through a View Transition. Without View Transitions or under reduced motion it cross-fades as before.',
      render: () =>
        Button({
          label: "Dark mode",
          variant: "ghost",
          attrs: { "data-theme-toggle": "", "data-theme-transition": "wipe" },
        }),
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
