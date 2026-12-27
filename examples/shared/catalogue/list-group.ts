/** Catalogue cases for components/list-group — see examples/shared/catalogue.ts. */
import { html } from "@tundralibs/rapid/ui";
import { Badge } from "../../../components/badge/badge.ts";
import { Button } from "../../../components/button/button.ts";
import { ListGroup, type ListGroupSize, type ListGroupVariant } from "../../../components/list-group/list-group.ts";
import { Icon } from "../../../shared/icons.ts";
import { caseOf, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

const variants: ListGroupVariant[] = ["default", "flush"];
const sizes: ListGroupSize[] = ["sm", "md", "lg"];

const links = (active = 1) => [
  { label: "Inbox", href: "#", icon: Icon("mail", { size: 16 }), badge: Badge({ label: "12", tone: "accent" }) },
  { label: "Starred", href: "#", icon: Icon("star", { size: 16 }), active: active === 1 },
  { label: "Sent", href: "#", icon: Icon("send", { size: 16 }), meta: "2m ago" },
  { label: "Archive", href: "#", icon: Icon("folder", { size: 16 }), disabled: true },
];

export function entry(routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "list-group",
    cases: [
      ...variants.map((variant) =>
        caseOf(
          `variant ${variant} · links, active, badge, meta, disabled`,
          ListGroup({ id: `cat-lg-${variant}`, variant, items: links() }),
        )
      ),
      ...sizes.map((size) =>
        caseOf(
          `size ${size} · plain rows with text`,
          ListGroup({
            id: `cat-lg-size-${size}`,
            size,
            items: [
              { label: "Deploy to production", text: "Runs the release pipeline and notifies the channel." },
              {
                label: "Rotate API keys",
                text: "Every key older than 90 days.",
                badge: Badge({ label: "Due", tone: "warning" }),
              },
              { label: "Archive stale projects", text: "No activity for a year." },
            ],
          }),
        )
      ),
      caseOf(
        "badge — text or a number is drawn as a Badge, markup goes in as it is (#cat-lg-badge)",
        ListGroup({
          id: "cat-lg-badge",
          items: [
            { label: "Exports", href: "#", badge: "New", badgeTone: "success" },
            { label: "Alerts", href: "#", badge: 0 },
            { label: "Reviews", href: "#", badge: Badge({ label: "Due", tone: "warning" }) },
          ],
        }),
      ),
      caseOf(
        "dismissible — drag or flick a row sideways (the layer behind it fills in, red with “Release to dismiss” past a third), hover it for a ×, or press Delete on it; it flies off and folds away. The last row posts its dismissal (dismissAction) (#cat-lg-dismiss)",
        html`<div data-demo-runtime>${
          ListGroup({
            id: "cat-lg-dismiss",
            csrfToken: routes.csrfToken,
            dismissible: true,
            items: [
              { label: "Ava commented", text: "“Can we shorten this one?”", icon: Icon("mail", { size: 16 }) },
              { label: "Build passed", text: "acme-web · main", href: "#", icon: Icon("check", { size: 16 }) },
              { label: "New sign-in", text: "Chrome on macOS · Pune", icon: Icon("shield", { size: 16 }) },
              {
                label: "Invoice paid",
                text: "Posts its dismissal to the server",
                icon: Icon("file", { size: 16 }),
                rowId: "cat-lg-dismiss-post",
                dismissAction: routes.dismissNote("4"),
              },
            ],
          })
        }<template data-demo-fragment="${routes.dismissNote("4")}" data-demo-delay="200"></template></div>`,
      ),
      caseOf(
        "numbered · button rows",
        ListGroup({
          id: "cat-lg-numbered",
          numbered: true,
          items: [
            { label: "Connect your repository", action: true, attrs: { "data-step": "1" } },
            { label: "Pick a plan", action: true, active: true, attrs: { "data-step": "2" } },
            { label: "Invite your team", action: true, attrs: { "data-step": "3" } },
          ],
        }),
      ),
      caseOf(
        "actions — a whole-row link with buttons beside it: the row is the link's hit area and hover, the buttons take their own clicks; a button row too (#cat-lg-actions)",
        ListGroup({
          id: "cat-lg-actions",
          items: [
            {
              label: "lnk.test/spring",
              text: "example.com/campaigns/spring-launch",
              href: "#link-spring",
              icon: "link",
              meta: "1,240 clicks",
              actions: html`${
                Button({ label: "Copy", size: "sm", variant: "outline", attrs: { "data-lg-copy": "" } })
              }${Button({ label: "Edit", size: "sm", variant: "ghost", iconOnly: true, iconStart: "edit" })}`,
            },
            {
              label: "lnk.test/docs",
              href: "#link-docs",
              active: true,
              actions: Button({ label: "Copy", size: "sm", variant: "outline" }),
            },
            {
              label: "Open the QR code",
              action: true,
              icon: "qrCode",
              actions: Button({
                label: "Download",
                size: "sm",
                variant: "ghost",
                iconOnly: true,
                iconStart: "download",
              }),
            },
          ],
        }),
      ),
    ],
  };
}
