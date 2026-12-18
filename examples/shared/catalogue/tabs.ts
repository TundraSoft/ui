/**
 * Catalogue cases for components/tabs: vertical, pills, disabled tabs, a
 * strip that scrolls and right-to-left. Spread into the `tabs` entry of
 * examples/shared/catalogue.ts after the cases that were already there.
 */
import { type Html, html } from "@tundralibs/rapid/ui";
import { type TabItem, TabLinks, Tabs } from "../../../components/tabs/tabs.ts";
import { Icon } from "../../../shared/icons.ts";
import { Badge } from "../../../components/badge/badge.ts";
import { caseOf, type CatalogueCase } from "../catalogue.ts";

const panel = (text: string): Html =>
  html`
    <p>${text}</p>
  `;

/** Tabs whose ids start with `prefix`, so no two cases on the page share one. */
const settings = (prefix: string, disabled: string[] = []): TabItem[] =>
  [
    { id: "general", label: "General", text: "Company name, timezone and language." },
    { id: "billing", label: "Billing", text: "The plan, the card on file and past invoices." },
    { id: "team", label: "Team members", text: "Who can sign in, and what each of them may change." },
    { id: "audit", label: "Audit log", text: "Every change to the workspace, newest first." },
  ].map(({ id, label, text }) => ({
    id: `${prefix}-${id}`,
    label,
    content: panel(text),
    disabled: disabled.includes(id),
  }));

const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October"];

export function cases(): CatalogueCase[] {
  return [
    caseOf(
      'orientation "vertical" — the list beside the panels from 768px (a strip again below), ↑ ↓ move, the bar runs along the list\'s end edge (#cat-tabs-v)',
      Tabs({
        id: "cat-tabs-v",
        orientation: "vertical",
        ariaLabel: "Workspace settings",
        active: "v-billing",
        items: settings("v"),
      }),
    ),
    caseOf(
      'variant "pills" — a filled thumb glides behind the selected tab (#cat-tabs-pills)',
      Tabs({ id: "cat-tabs-pills", variant: "pills", ariaLabel: "Workspace settings", items: settings("p") }),
    ),
    caseOf(
      "pills, vertical (#cat-tabs-vp)",
      Tabs({
        id: "cat-tabs-vp",
        variant: "pills",
        orientation: "vertical",
        ariaLabel: "Workspace settings",
        items: settings("vp"),
      }),
    ),
    caseOf(
      "disabled tabs — Billing and Audit log: skipped by the arrow keys, dead to a click and to a #tab- link (#cat-tabs-dis)",
      Tabs({ id: "cat-tabs-dis", ariaLabel: "Workspace settings", items: settings("d", ["billing", "audit"]) }),
    ),
    caseOf(
      'a strip longer than its box — orientation "horizontal", variant "underline" spelled out; it scrolls with no scrollbar and shows the selected tab (#cat-tabs-long)',
      html`
        <div class="cat-narrow">${Tabs({
          id: "cat-tabs-long",
          orientation: "horizontal",
          variant: "underline",
          ariaLabel: "Month",
          active: "m-august",
          items: months.map((month) => ({
            id: `m-${month.toLowerCase()}`,
            label: month,
            content: panel(`${month}'s report.`),
          })),
        })}</div>
      `,
    ),
    caseOf(
      'right to left — dir="rtl": the vertical rail is on the left, the pill thumb follows from the right (#cat-tabs-rtl, #cat-tabs-rtl-pills)',
      html`
        <div class="stack">${Tabs({
          id: "cat-tabs-rtl",
          orientation: "vertical",
          ariaLabel: "Workspace settings",
          attrs: { dir: "rtl" },
          active: "r-team",
          items: settings("r"),
        })}${Tabs({
          id: "cat-tabs-rtl-pills",
          variant: "pills",
          ariaLabel: "Workspace settings",
          attrs: { dir: "rtl" },
          active: "rp-billing",
          items: settings("rp"),
        })}</div>
      `,
    ),
    caseOf(
      'indicator "clip" — a copy of the strip in the selected style is clipped to the selected tab; the clip slides on a click and jumps on the arrow keys, so the text changes colour exactly at its edge · underline (#cat-tabs-clip) · pills (#cat-tabs-clip-pills)',
      html`
        <div class="stack">${Tabs({
          id: "cat-tabs-clip",
          indicator: "clip",
          ariaLabel: "Workspace settings",
          items: settings("cu"),
        })}${Tabs({
          id: "cat-tabs-clip-pills",
          variant: "pills",
          indicator: "clip",
          ariaLabel: "Workspace settings",
          items: settings("cp"),
        })}</div>
      `,
    ),
    caseOf(
      'indicator "clip" — vertical pills (#cat-tabs-clip-v) · right to left (#cat-tabs-clip-rtl) · TabLinks (#cat-tablinks-clip) · "glide" spelled out (#cat-tabs-glide)',
      html`
        <div class="stack">${Tabs({
          id: "cat-tabs-clip-v",
          variant: "pills",
          orientation: "vertical",
          indicator: "clip",
          ariaLabel: "Workspace settings",
          items: settings("cv"),
        })}${Tabs({
          id: "cat-tabs-clip-rtl",
          variant: "pills",
          indicator: "clip",
          ariaLabel: "Workspace settings",
          attrs: { dir: "rtl" },
          active: "cr-team",
          items: settings("cr"),
        })}${TabLinks({
          id: "cat-tablinks-clip",
          ariaLabel: "Reports",
          variant: "pills",
          indicator: "clip",
          items: [
            { label: "Overview", href: "#cat-tablinks-clip" },
            { label: "Clicks", href: "#cat-tablinks-clip", current: true, count: 12 },
            { label: "Conversions", href: "#cat-tablinks-clip" },
          ],
        })}${Tabs({
          id: "cat-tabs-glide",
          variant: "pills",
          indicator: "glide",
          ariaLabel: "Workspace settings",
          items: settings("cg"),
        })}</div>
      `,
    ),
    caseOf(
      "TabLinks, pills (#cat-tablinks-pills)",
      TabLinks({
        id: "cat-tablinks-pills",
        ariaLabel: "Reports",
        variant: "pills",
        items: [
          { label: "Overview", href: "#cat-tablinks-pills" },
          { label: "Clicks", href: "#cat-tablinks-pills", current: true, count: 12 },
          { label: "Conversions", href: "#cat-tablinks-pills" },
        ],
      }),
    ),
    caseOf(
      "TabLinks, vertical — a section nav for the page beside it (#cat-tablinks-v)",
      TabLinks({
        id: "cat-tablinks-v",
        ariaLabel: "Account",
        orientation: "vertical",
        items: [
          { label: "Profile", href: "#cat-tablinks-v", icon: Icon("user", { size: 15 }) },
          { label: "Security", href: "#cat-tablinks-v", current: true, icon: Icon("lock", { size: 15 }) },
          { label: "Notifications", href: "#cat-tablinks-v", icon: Icon("bell", { size: 15 }) },
        ],
      }),
    ),
    caseOf(
      "icon, count (countTitle) and badge on a panel tab — the same slots TabLinks has (#cat-tabs-extras)",
      Tabs({
        id: "cat-tabs-extras",
        ariaLabel: "Inbox",
        items: [
          {
            id: "x-inbox",
            label: "Inbox",
            icon: Icon("mail", { size: 16 }),
            count: "1.2k",
            countTitle: "1,204",
            content: panel("Everything addressed to you."),
          },
          {
            id: "x-starred",
            label: "Starred",
            icon: Icon("star", { size: 16 }),
            count: 8,
            content: panel("What you marked to come back to."),
          },
          {
            id: "x-rules",
            label: "Rules",
            badge: Badge({ label: "New", variant: "accent" }),
            content: panel("Sort mail as it arrives."),
          },
        ],
      }),
    ),
    caseOf(
      "size sm / md / lg — sm inside a card or a panel, lg for a page's top sections (#cat-tabs-sm)",
      html`<div class="stack">${
        (["sm", "md", "lg"] as const).map((size) =>
          Tabs({ id: `cat-tabs-${size}`, size, ariaLabel: `Settings, ${size}`, items: settings(`s${size}`) })
        )
      }</div>`,
    ),
    caseOf(
      "TabLinks size sm, listAttrs on Tabs — a class on the strip (#cat-tablinks-sm)",
      html`${
        TabLinks({
          id: "cat-tablinks-sm",
          size: "sm",
          ariaLabel: "Report sections",
          items: [{ label: "Summary", href: "#cat-tablinks-sm", current: true }, {
            label: "Raw data",
            href: "#cat-tablinks-sm",
            count: 3,
          }],
        })
      }${
        Tabs({
          id: "cat-tabs-listattrs",
          ariaLabel: "Settings",
          listAttrs: { class: "cat-tabs-strip" },
          items: settings("la"),
        })
      }`,
    ),
  ];
}
