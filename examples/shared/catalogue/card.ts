/**
 * The Card cases of the "Cards and card menus" round (menu, status, select,
 * edit in place, tilt) — spread into the `card` entry of
 * examples/shared/catalogue.ts.
 */
import { type Html, html } from "@tundralibs/rapid/ui";
import { Badge } from "../../../components/badge/badge.ts";
import { Card, CardEdit, type CardStatusTone } from "../../../components/card/card.ts";
import type { RowAction } from "../../../components/data-table/data-table.ts";
import { effectAttrs } from "../../../components/effects/effects.ts";
import { FormField } from "../../../components/form-field/form-field.ts";
import { Input } from "../../../components/input/input.ts";
import { caseOf, caseRow, type CatalogueCase } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";
import { picture } from "../pictures.ts";

/** The actions of a link group: one menu the ⋮, a right-click and Shift+F10 all open. */
export const groupActions = (name: string): RowAction[] => [
  { label: "Open", href: `#${name}` },
  { label: "Rename", href: `?rename=${name}` },
  { label: "Duplicate", post: "?duplicate", fields: { group: name } },
  {
    label: "Delete",
    danger: true,
    post: "?delete",
    fields: { group: name },
    confirm: `Delete ${name}? Its links stop working.`,
    confirmTitle: `Delete ${name}?`,
  },
];

const stat = (value: string, what: string): Html =>
  html`
    <p class="text-2xl text-semibold">${value}</p>
    <p class="text-muted text-sm">${what}</p>
  `;

const domains: { tone: CardStatusTone; host: string; label: string; note: string }[] = [
  { tone: "success", host: "go.acme.com", label: "Live", note: "Verified · TLS ok" },
  { tone: "warning", host: "links.acme.io", label: "Pending", note: "DNS record not found yet" },
  { tone: "danger", host: "promo.acme.com", label: "Failing", note: "Certificate expired 2 days ago" },
  { tone: "info", host: "beta.acme.dev", label: "Updating", note: "Migrating to the new edge" },
  { tone: "accent", host: "new.acme.com", label: "New", note: "Added today" },
  { tone: "neutral", host: "old.acme.net", label: "Paused", note: "Paused: redirects are off" },
];

/** The card the edit form morphs from, as the server renders it. */
export const acmeCard = (routes: DemoRoutes, name = "Acme Inc.", domain = "go.acme.com"): Html =>
  Card({
    id: "cat-card-edit",
    title: html`<span data-demo-field="name">${name}</span>`,
    subtitle: "Business · 12 seats",
    edit: { href: routes.cardEdit("edit") },
    body: html`<p>Domain: <span data-demo-field="domain">${domain}</span></p>`,
  });

/** Its edit form, as the server renders it in the card's place (again with `nameError` after a refused save). */
export const acmeForm = (
  routes: DemoRoutes,
  values: { name: string; domain: string } = { name: "Acme Inc.", domain: "go.acme.com" },
  nameError?: string,
): Html =>
  CardEdit({
    id: "cat-card-edit",
    csrfToken: routes.csrfToken,
    title: "Edit organisation",
    action: routes.cardEdit("save"),
    cancelHref: routes.cardEdit("view"),
    fields: html`${
      FormField({
        id: "cat-card-edit-name",
        label: "Name",
        error: nameError,
        control: (a) =>
          Input({
            id: a.id,
            name: "name",
            value: values.name,
            invalid: a.invalid,
            attrs: { "aria-describedby": a.describedBy },
          }),
      })
    }${
      FormField({
        id: "cat-card-edit-domain",
        label: "Domain",
        control: Input({ id: "cat-card-edit-domain", name: "domain", value: values.domain }),
      })
    }`,
  });

export function cardCases(routes: DemoRoutes): CatalogueCase[] {
  return [
    caseOf(
      'menu display "menu" — the ⋮ opens the kit Dropdown; a right-click on the card, or Shift+F10 / the menu key inside it, opens the same menu with focus on its first item (#cat-card-menu, #cat-card-menu-link)',
      caseRow(
        Card({
          id: "cat-card-menu",
          title: "spring-26",
          subtitle: "12 links · Marketing",
          body: stat("4,812", "clicks this week"),
          menu: { csrfToken: routes.csrfToken, items: groupActions("spring-26") },
        }),
        Card({
          id: "cat-card-menu-link",
          href: "#docs",
          title: "docs",
          subtitle: "48 links · Product",
          body: stat("1,204", "clicks this week"),
          menu: { csrfToken: routes.csrfToken, display: "menu", items: groupActions("docs") },
        }),
      ),
    ),
    caseOf(
      'menu display "icons" — icon buttons with tips from 768px, one kebab and the action sheet below (#cat-card-icons)',
      Card({
        id: "cat-card-icons",
        title: "newsletter-42",
        subtitle: "3 links · Email",
        body: stat("1,930", "clicks this week"),
        menu: {
          csrfToken: routes.csrfToken,
          display: "icons",
          items: [
            { label: "Open", icon: "externalLink", href: "#n42" },
            { label: "Copy link", icon: "copy", attrs: { "data-copy": "https://lnk.test/n42" } },
            { label: "Delete", icon: "trash", danger: true, post: "?delete", confirm: "Delete newsletter-42?" },
          ],
        },
      }),
    ),
    caseOf(
      'menu display "icons" with collapse — from 768px one ⋮ that slides the icons out over the header; a right-click or Shift+F10 on the card expands it (#cat-card-fold)',
      Card({
        id: "cat-card-fold",
        title: "summer-camp",
        subtitle: "5 links · Social",
        body: stat("612", "clicks this week"),
        menu: {
          csrfToken: routes.csrfToken,
          display: "icons",
          collapse: true,
          items: [
            { label: "Open", icon: "externalLink", href: "#sc" },
            { label: "Edit", icon: "edit", href: "#sc-edit" },
            { label: "Copy link", icon: "copy", attrs: { "data-copy": "https://lnk.test/sc" } },
            { label: "Delete", icon: "trash", danger: true, post: "?delete", confirm: "Delete summer-camp?" },
          ],
        },
      }),
    ),
    caseOf(
      "status success / warning / danger / info / accent / neutral — a coloured start edge (it flips in RTL; a thick system-colour edge in forced colours) and the state in words; neutral says it in screen-reader text only (badge: false) because its body does (#cat-card-status-<tone>)",
      caseRow(
        ...domains.map((d) =>
          Card({
            id: `cat-card-status-${d.tone}`,
            title: d.host,
            status: { tone: d.tone, label: d.label, badge: d.tone !== "neutral" },
            body: html`<p class="text-muted text-sm">${d.note}</p>`,
          })
        ),
      ),
    ),
    caseOf(
      "select — a checkbox at the header's start; a card that is no link is the box's label, so a click anywhere ticks it (#cat-card-select). CardGrid adds the bulk bar.",
      caseRow(
        Card({
          id: "cat-card-select",
          title: "Launch post",
          subtitle: "lnk.test/launch",
          select: { value: "launch" },
          footer: Badge({ label: "12 clicks" }),
        }),
        Card({
          id: "cat-card-select-on",
          title: "Pricing page",
          subtitle: "lnk.test/price",
          select: { value: "price", checked: true },
          menu: { csrfToken: routes.csrfToken, items: groupActions("pricing") },
        }),
      ),
    ),
    caseOf(
      "edit — Edit swaps the card for its CardEdit form in place (rAPId data-action + an outer swap); both carry data-morph, so the swap's View Transition grows one into the other. Focus moves into the form and back to Edit; Escape cancels (#cat-card-edit)",
      html`<div class="cat-room" data-demo-runtime data-demo-transition>${acmeCard(routes)}<template
          data-demo-fragment="${routes.cardEdit("edit")}" data-demo-delay="150">${acmeForm(routes)}</template><template
          data-demo-fragment="${routes.cardEdit("view")}" data-demo-delay="150">${acmeCard(routes)}</template><template
          data-demo-fragment="${routes.cardEdit("save")}" data-demo-delay="250">${acmeCard(routes)}</template></div>`,
    ),
    caseOf(
      'as "form" — the card is the form itself (what CardEdit renders); no posting menu item inside it',
      Card({
        tag: "form",
        title: "Rename",
        attrs: { method: "get", action: "#", "aria-label": "Rename the group" },
        body: Input({ name: "rename", value: "spring-26", attrs: { "aria-label": "New name" } }),
        footer: html`<button type="submit" class="btn btn--primary btn--sm">Rename</button>`,
      }),
    ),
    caseOf(
      "effectAttrs({ tilt }) on a linked card with media — the card leans with the pointer's speed and a shine follows it; its hover lift is a `translate`, so it no longer cancels the tilt (#cat-card-tilt)",
      caseRow(
        Card({
          id: "cat-card-tilt",
          href: "#spring",
          media: { src: picture(41, 600, 338), alt: "", ratio: "16x9" },
          title: "Spring launch",
          subtitle: "12 links · 4.8k clicks",
          attrs: effectAttrs({ tilt: true }),
        }),
        Card({
          id: "cat-card-tilt-2",
          href: "#partners",
          media: { src: picture(42, 600, 338), alt: "", ratio: "16x9" },
          title: "Partner kit",
          subtitle: "Shared with 3 partners",
          attrs: effectAttrs({ tilt: 8 }),
        }),
      ),
    ),
  ];
}
