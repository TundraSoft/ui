/** Catalogue cases for components/banner — see examples/shared/catalogue.ts. */
import { html } from "@tundralibs/rapid/ui";
import { Banner, type BannerTone } from "../../../components/banner/banner.ts";
import { Icon } from "../../../shared/icons.ts";
import { caseOf, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

const tones: BannerTone[] = ["neutral", "info", "success", "warning", "danger", "accent"];

export function entry(_routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "banner",
    cases: [
      ...tones.map((tone) =>
        caseOf(
          `tone ${tone}`,
          Banner({
            id: `cat-banner-${tone}`,
            tone,
            body: `A ${tone} notice across the top of the page.`,
            action: { label: "Learn more", href: "#" },
          }),
        )
      ),
      caseOf(
        "on an inverse ground — a soft tone is a quiet tint of itself in the band, not a pale strip (#cat-banner-inverse)",
        html`<div class="stack stack--sm" id="cat-banner-inverse" data-ground="inverse">${
          tones.map((tone) =>
            Banner({ tone, body: `A ${tone} notice in a dark band.`, action: { label: "Learn more", href: "#" } })
          )
        }</div>`,
      ),
      caseOf(
        "dismissible — the close button removes the strip (#cat-banner-dismiss)",
        Banner({
          id: "cat-banner-dismiss",
          tone: "info",
          body: "Scheduled maintenance on Sunday 02:00–03:00 UTC.",
          dismissible: true,
        }),
      ),
      caseOf(
        "storageKey — rendered visible (no script, no jump), dismissed once and removed on later visits in this browser (#cat-banner-stored)",
        Banner({
          id: "cat-banner-stored",
          tone: "accent",
          body: "Workspaces are here: one account, every team.",
          action: { label: "See what changed", href: "#" },
          dismissible: true,
          storageKey: "cat-banner-workspaces",
        }),
      ),
      caseOf(
        "button action, own icon, no live role",
        Banner({
          id: "cat-banner-button",
          body: "Your trial ends in 3 days.",
          icon: Icon("clock", { size: 15 }),
          role: "none",
          action: { label: "Upgrade", attrs: { "data-modal-open": "#cat-banner-upgrade" } },
        }),
      ),
      caseOf(
        "sticky — stays at the top of the scroll box it sits in",
        html`
          <div class="cat-banner-scroll" role="region" aria-label="Sticky banner sample" tabindex="0">
            ${Banner({
              id: "cat-banner-sticky",
              tone: "warning",
              sticky: true,
              body: "Read-only while we migrate.",
            })}<p>Scroll inside this box: the strip stays put.</p>
            <p>…</p>
            <p>…</p>
            <p>…</p>
            <p>…</p>
            <p>…</p>
            <p>…</p>
          </div>
        `,
      ),
    ],
  };
}
