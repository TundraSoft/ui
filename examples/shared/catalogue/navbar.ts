/**
 * Catalogue cases for components/navbar: dropdowns, the mega panel, hover
 * and right-to-left. Spread into the `navbar` entry of
 * examples/shared/catalogue.ts after the cases that were already there.
 */
import { html } from "@tundralibs/rapid/ui";
import { Button } from "../../../components/button/button.ts";
import { Dropdown } from "../../../components/dropdown/dropdown.ts";
import {
  Navbar,
  type NavbarLink,
  type NavbarMegaColumn,
  type NavbarTogglePosition,
} from "../../../components/navbar/navbar.ts";
import { Icon } from "../../../shared/icons.ts";
import { caseOf, type CatalogueCase } from "../catalogue.ts";

/** A dropdown's links; every one points back at its own case, so a pick keeps the case on screen. */
const products = (anchor: string, active?: string): NavbarLink[] =>
  [
    {
      href: anchor,
      label: "Analytics",
      description: "Clicks, referrers and devices.",
      icon: Icon("trendUp", { size: 16 }),
    },
    {
      href: anchor,
      label: "Link pages",
      description: "One page of links per campaign.",
      icon: Icon("file", { size: 16 }),
    },
    { href: anchor, label: "API", description: "Create and edit links from code.", icon: Icon("code", { size: 16 }) },
  ].map((link) => ({ ...link, active: link.label === active }));

const docs = (anchor: string): NavbarLink[] => [
  { href: anchor, label: "Getting started" },
  { href: anchor, label: "Guides" },
  { href: anchor, label: "Reference" },
];

const megaColumns = (anchor: string): NavbarMegaColumn[] => [
  {
    title: "Build",
    items: [
      { href: anchor, label: "Short links", description: "Branded, editable, expiring." },
      { href: anchor, label: "QR codes", description: "A code for every link." },
      { href: anchor, label: "Link pages", description: "One page of links per campaign." },
    ],
  },
  {
    title: "Measure",
    items: [
      { href: anchor, label: "Analytics", description: "Clicks, referrers and devices.", active: true },
      { href: anchor, label: "Conversions", description: "From a click to a sale." },
    ],
  },
  {
    title: "Connect",
    items: [
      { href: anchor, label: "API", icon: Icon("code", { size: 16 }) },
      { href: anchor, label: "Webhooks", icon: Icon("plug", { size: 16 }) },
      { href: anchor, label: "Integrations", icon: Icon("globe", { size: 16 }) },
    ],
  },
];

export function cases(): CatalogueCase[] {
  return [
    caseOf(
      "dropdowns — Products is a button, Docs a link with a disclosure button beside it; the active child marks Products current (#cat-nav-dd)",
      html`
        <div class="cat-room">${Navbar({
          id: "cat-nav-dd",
          brand: "Acme",
          links: [
            { label: "Products", children: products("#cat-nav-dd", "Link pages") },
            { href: "#cat-nav-dd", label: "Docs", children: docs("#cat-nav-dd") },
            {
              label: "Company",
              children: [{ href: "#cat-nav-dd", label: "About" }, { href: "#cat-nav-dd", label: "Careers" }],
            },
            { href: "#cat-nav-dd", label: "Pricing" },
          ],
          actions: Button({ label: "Sign in", size: "sm" }),
        })}</div>
      `,
    ),
    caseOf(
      "mega — titled columns and a featured slot, as wide as the bar (#cat-nav-mega)",
      html`
        <div class="cat-room--lg">${Navbar({
          id: "cat-nav-mega",
          brand: "Acme",
          links: [
            {
              label: "Platform",
              mega: megaColumns("#cat-nav-mega"),
              featured: html`
                <div class="stack stack--sm">
                  <p class="text-semibold">New: link pages</p>
                  <p class="text-sm text-muted">Every campaign's links on one page you can restyle.</p>
                  <div>${Button({
                    label: "Read the guide",
                    size: "sm",
                    variant: "outline",
                    href: "#cat-nav-mega",
                  })}</div>
                </div>
              `,
            },
            { label: "Resources", children: docs("#cat-nav-mega") },
            { href: "#cat-nav-mega", label: "Pricing" },
          ],
          actions: Button({ label: "Sign in", size: "sm" }),
        })}</div>
      `,
    ),
    caseOf(
      "mega — markup of your own instead of columns (#cat-nav-mega-html)",
      html`
        <div class="cat-room">${Navbar({
          id: "cat-nav-mega-html",
          brand: "Acme",
          links: [{
            href: "#cat-nav-mega-html",
            label: "Solutions",
            mega: html`
              <div class="stack stack--sm">
                <p class="text-semibold">Built for the team you are on</p>
                <p class="text-sm text-muted">Pick the page that matches the job.</p>
                <div class="cluster">${["Marketing", "Support", "Developers"].map((label) =>
                  Button({ label, size: "sm", variant: "subtle", href: "#cat-nav-mega-html" })
                )}</div>
              </div>
            `,
          }],
        })}</div>
      `,
    ),
    caseOf(
      "hover: true — a resting mouse opens, leaving closes, a click pins; labels reworded (#cat-nav-hover)",
      html`
        <div class="cat-room">${Navbar({
          id: "cat-nav-hover",
          brand: "Acme",
          hover: true,
          labels: { toggle: "Menu", submenu: "More in {label}" },
          links: [
            { label: "Products", children: products("#cat-nav-hover") },
            { href: "#cat-nav-hover", label: "Docs", children: docs("#cat-nav-hover") },
            { href: "#cat-nav-hover", label: "Pricing" },
          ],
        })}</div>
      `,
    ),
    caseOf(
      'right to left — dir="rtl": panels hang from the inline start, which is the right (#cat-nav-rtl)',
      html`
        <div class="cat-room">${Navbar({
          id: "cat-nav-rtl",
          brand: "Acme",
          attrs: { dir: "rtl" },
          links: [
            { label: "Products", children: products("#cat-nav-rtl") },
            { href: "#cat-nav-rtl", label: "Pricing" },
          ],
        })}</div>
      `,
    ),
    ...(["start", "end"] as NavbarTogglePosition[]).map((toggle) =>
      caseOf(
        `toggle: "${toggle}" — where the phone-menu button sits below 768px (#cat-nav-toggle-${toggle})`,
        Navbar({
          id: `cat-nav-toggle-${toggle}`,
          brand: "Acme",
          toggle,
          links: [{ href: "#", label: "Home", active: true }, { href: "#", label: "Docs" }],
          actions: Button({ label: "Sign in", size: "sm", variant: "outline" }),
        }),
      )
    ),
    caseOf(
      "toggle: false — no phone-menu button; below 768px the page offers its navigation elsewhere (#cat-nav-toggle-none)",
      Navbar({
        id: "cat-nav-toggle-none",
        brand: "Acme",
        toggle: false,
        links: [{ href: "#", label: "Home", active: true }, { href: "#", label: "Docs" }],
      }),
    ),
    caseOf(
      'scroll: "shadow" — the bar lifts with a shadow once the page has scrolled (#cat-nav-scroll)',
      Navbar({
        id: "cat-nav-scroll",
        brand: "Acme",
        scroll: "shadow",
        links: [{ href: "#cat-nav-scroll", label: "Home", active: true }, { href: "#cat-nav-scroll", label: "Docs" }],
      }),
    ),
    caseOf(
      'scroll: "hide" — slides up while the page scrolls down, back on the way up; stays while focused or open (#cat-nav-hide)',
      Navbar({
        id: "cat-nav-hide",
        brand: "Acme",
        scroll: "hide",
        links: [{ href: "#cat-nav-hide", label: "Home", active: true }, { href: "#cat-nav-hide", label: "Docs" }],
      }),
    ),
    caseOf(
      "indicator — a bar under the current link that glides to the one the pointer is over (#cat-nav-indicator)",
      html`
        <div class="cat-room">${Navbar({
          id: "cat-nav-indicator",
          brand: "Acme",
          indicator: true,
          links: [
            { href: "#cat-nav-indicator", label: "Overview" },
            { href: "#cat-nav-indicator", label: "Pricing", active: true },
            { label: "Products", children: products("#cat-nav-indicator") },
            { href: "#cat-nav-indicator", label: "Customers" },
          ],
        })}</div>
      `,
    ),
    caseOf(
      'overflow: "more" — eight links; those that do not fit fold into More, and come back as room returns (#cat-nav-more)',
      html`
        <div class="cat-room">${Navbar({
          id: "cat-nav-more",
          brand: "Acme",
          overflow: "more",
          indicator: true,
          links: [
            { href: "#cat-nav-more", label: "Overview" },
            { href: "#cat-nav-more", label: "Features" },
            { label: "Products", children: products("#cat-nav-more") },
            { href: "#cat-nav-more", label: "Integrations" },
            { href: "#cat-nav-more", label: "Customers" },
            { href: "#cat-nav-more", label: "Pricing" },
            { href: "#cat-nav-more", label: "Changelog", active: true },
            { href: "#cat-nav-more", label: "Contact sales" },
          ],
          actions: Button({ label: "Sign in", size: "sm" }),
        })}</div>
      `,
    ),
    caseOf(
      'top-level icon and badge; overflow: "more" with a mega of your own markup — with an href it folds as one link, without one it never folds (#cat-nav-iconbadge)',
      html`
        <div class="cat-room">${Navbar({
          id: "cat-nav-iconbadge",
          brand: "Acme",
          overflow: "more",
          links: [
            { href: "#cat-nav-iconbadge", label: "Inbox", icon: Icon("mail", { size: 16 }), badge: 3, active: true },
            { href: "#cat-nav-iconbadge", label: "Alerts", badge: "New", badgeTone: "danger" },
            {
              label: "Solutions",
              href: "#cat-nav-iconbadge",
              mega: html`
                <p class="cat-mega-note">Markup of your own in a mega panel.</p>
              `,
            },
            {
              label: "Resources",
              mega: html`
                <p class="cat-mega-note">No href: this link stays in the bar.</p>
              `,
            },
            { href: "#cat-nav-iconbadge", label: "Pricing" },
            { href: "#cat-nav-iconbadge", label: "Changelog" },
          ],
        })}</div>
      `,
    ),
    caseOf(
      'ground: "inverse" — the bar on the dark surface, its links, buttons and rings with it; the panels that float from it keep the page\'s palette, the phone menu stays on the bar (#cat-nav-ground)',
      html`
        <div class="cat-room">${Navbar({
          id: "cat-nav-ground",
          brand: "Acme",
          ground: "inverse",
          links: [
            { href: "#cat-nav-ground", label: "Overview", active: true },
            { label: "Products", children: products("#cat-nav-ground") },
            { href: "#cat-nav-ground", label: "Pricing" },
          ],
          actions: html`${
            Dropdown({
              id: "cat-nav-ground-account",
              trigger: "Account",
              items: [{ label: "Profile", href: "#cat-nav-ground" }, {
                label: "Sign out",
                href: "#cat-nav-ground",
                danger: true,
              }],
            })
          }${Button({ label: "Sign up" })}`,
        })}</div>
      `,
    ),
    caseOf(
      "four icon actions in a phone's width — they stand edge to edge and the brand has the room (#cat-nav-actions)",
      Navbar({
        id: "cat-nav-actions",
        brand: "Acme Console",
        links: [{ href: "#cat-nav-actions", label: "Overview" }],
        actions: html`${
          (["search", "bell", "help", "user"] as const).map((icon) =>
            Button({ iconStart: icon, iconOnly: true, label: icon, variant: "ghost" })
          )
        }`,
      }),
    ),
  ];
}
