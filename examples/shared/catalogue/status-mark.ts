/** Catalogue cases for components/status-mark — see examples/shared/catalogue.ts. */
import { html } from "@tundralibs/rapid/ui";
import { StatusMark } from "../../../components/status-mark/status-mark.ts";
import { caseOf, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

export function entry(_routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "status-mark",
    cases: [
      caseOf(
        "tone success / danger / warning — each draws when it scrolls into view: ring, glyph, settle; click Replay (#cat-marks)",
        html`<div class="cat-row" id="cat-marks">${StatusMark({ tone: "success", caption: "Payment sent" })}${
          StatusMark({ tone: "danger", caption: "Card declined" })
        }${StatusMark({ tone: "warning", caption: "Check the address" })}<button type="button"
          class="btn btn--outline btn--sm" data-demo-call="uiStatusMark.draw"
          data-demo-target="#cat-marks [data-status-mark]">Replay</button></div>`,
      ),
      caseOf(
        "size sm / sm-md / md / lg; draw: false (the last) is simply there (#cat-marks-sizes)",
        html`<div class="cat-row" id="cat-marks-sizes">${StatusMark({ tone: "success", size: "sm" })}${
          StatusMark({ tone: "success", size: "sm-md" })
        }${StatusMark({ tone: "success", size: "md" })}${StatusMark({ tone: "success", size: "lg" })}${
          StatusMark({ tone: "danger", size: "lg", draw: false, ariaLabel: "Import failed" })
        }</div>`,
      ),
      caseOf(
        "glyph alert / cross — a danger mark that asks for someone, and one that failed (#cat-marks-glyph)",
        html`<div class="cat-row" id="cat-marks-glyph">${
          StatusMark({
            tone: "danger",
            glyph: "alert",
            size: "sm-md",
            caption: "Payment overdue",
            ariaLabel: "Overdue",
          })
        }${StatusMark({ tone: "danger", glyph: "cross", size: "sm-md", caption: "Payment failed" })}</div>`,
      ),
      caseOf(
        "inline, beside text — labels replace the accessible names (#cat-mark-inline)",
        html`<p id="cat-mark-inline">${
          StatusMark({ tone: "success", size: "sm", labels: { success: "Saved" } })
        } All changes saved.</p>`,
      ),
    ],
  };
}
