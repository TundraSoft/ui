/** Catalogue cases for components/progress — see examples/shared/catalogue.ts. */
import { type Html, html } from "@tundralibs/rapid/ui";
import {
  Meter,
  Progress,
  ProgressRing,
  type ProgressSize,
  type ProgressTone,
  Spinner,
} from "../../../components/progress/progress.ts";
import { caseOf, caseRow, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

const tones: ProgressTone[] = ["neutral", "success", "warning", "danger", "info", "accent"];
const sizes: ProgressSize[] = ["sm", "md", "lg"];

/** A column wide enough for a bar to read (a bar fills whatever holds it). */
const col = (...content: Html[]): Html => html`<div class="cat-col stack">${content}</div>`;

export function entry(_routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "progress",
    cases: [
      caseOf(
        "Progress 0 / 60 / max 200",
        caseRow(
          Progress({ value: 0, ariaLabel: "Not started" }),
          Progress({ value: 60, ariaLabel: "Import" }),
          Progress({ value: 150, max: 200, ariaLabel: "Rows copied" }),
        ),
      ),
      caseOf(
        "Progress tones (#cat-pg-<tone>)",
        col(...tones.map((tone) => Progress({ id: `cat-pg-${tone}`, value: 60, tone, label: tone, showValue: true }))),
      ),
      caseOf(
        "Progress sizes (#cat-pg-sm, -md, -lg)",
        col(...sizes.map((size) => Progress({ id: `cat-pg-${size}`, value: 45, size, label: `size ${size}` }))),
      ),
      caseOf(
        "Progress label + showValue · format · inline · ariaLabel alone",
        col(
          Progress({ id: "cat-pg-label", value: 32, label: "Uploading", showValue: true }),
          Progress({
            id: "cat-pg-format",
            value: 7.2,
            max: 10,
            label: "Storage",
            showValue: true,
            format: (value, max) => `${value} of ${max} GB`,
          }),
          Progress({ id: "cat-pg-inline", value: 80, label: "Sync", showValue: true, inline: true, tone: "success" }),
          Progress({ id: "cat-pg-value", value: 18, showValue: true, inline: true, ariaLabel: "Battery" }),
          Progress({ id: "cat-pg-bare", value: 55, ariaLabel: "Import progress" }),
        ),
      ),
      caseOf(
        "Progress indeterminate · no value, the fill travels (#cat-pg-busy)",
        col(
          Progress({ id: "cat-pg-busy", indeterminate: true, label: "Connecting" }),
          Progress({ id: "cat-pg-busy-tone", tone: "accent", size: "sm", ariaLabel: "Loading" }),
        ),
      ),
      caseOf(
        "Progress striped (#cat-pg-striped)",
        col(
          Progress({ id: "cat-pg-striped", value: 70, striped: true, size: "lg", label: "Migrating", showValue: true }),
          Progress({ value: 40, striped: true, tone: "info", ariaLabel: "Indexing" }),
        ),
      ),
      caseOf(
        "Progress dir=rtl · the fill grows from the right (#cat-pg-rtl)",
        html`<div class="cat-col stack" dir="rtl">${
          Progress({ id: "cat-pg-rtl", value: 30, label: "جارٍ الرفع", showValue: true })
        }${Progress({ id: "cat-pg-rtl-busy", indeterminate: true, ariaLabel: "جارٍ التحميل" })}</div>`,
      ),
      caseOf(
        "ProgressRing sizes · showValue in the centre (#cat-ring-sm, -md, -lg)",
        caseRow(
          ...sizes.map((size) =>
            ProgressRing({ id: `cat-ring-${size}`, value: 62, size, showValue: true, ariaLabel: `Storage, ${size}` })
          ),
        ),
      ),
      caseOf(
        "ProgressRing tones (#cat-ring-<tone>)",
        caseRow(
          ...tones.map((tone) => ProgressRing({ id: `cat-ring-${tone}`, value: 75, tone, size: "sm", label: tone })),
        ),
      ),
      caseOf(
        "ProgressRing 0 / 100 · format · label beside · thickness",
        caseRow(
          ProgressRing({ id: "cat-ring-empty", value: 0, showValue: true, ariaLabel: "Not started" }),
          ProgressRing({ id: "cat-ring-full", value: 100, showValue: true, tone: "success", ariaLabel: "Done" }),
          ProgressRing({
            id: "cat-ring-format",
            value: 3,
            max: 5,
            size: "lg",
            showValue: true,
            format: (value, max) => `${value}/${max}`,
            label: "Steps done",
          }),
          ProgressRing({ id: "cat-ring-thin", value: 40, thickness: 4, label: "Thin" }),
        ),
      ),
      caseOf(
        "ProgressRing indeterminate · a short arc that turns (#cat-ring-busy)",
        caseRow(
          ProgressRing({ id: "cat-ring-busy", indeterminate: true, size: "sm", label: "Syncing" }),
          ProgressRing({ id: "cat-ring-busy-tone", tone: "accent", ariaLabel: "Loading" }),
        ),
      ),
      caseOf(
        "Meter · good, middling and poor against low 30 / high 70 / optimum 90 (#cat-meter-good, -mid, -poor)",
        col(
          Meter({ id: "cat-meter-good", value: 85, low: 30, high: 70, optimum: 90, label: "Health", showValue: true }),
          Meter({ id: "cat-meter-mid", value: 50, low: 30, high: 70, optimum: 90, label: "Health", showValue: true }),
          Meter({ id: "cat-meter-poor", value: 12, low: 30, high: 70, optimum: 90, label: "Health", showValue: true }),
        ),
      ),
      caseOf(
        "Meter · low is good (optimum 0): disk used · format · inline · sizes",
        col(
          Meter({
            id: "cat-meter-disk",
            value: 91,
            low: 60,
            high: 85,
            optimum: 0,
            label: "Disk",
            showValue: true,
            format: (value, _min, max) => `${value} of ${max} GB, nearly full`,
          }),
          Meter({ id: "cat-meter-inline", value: 0.4, max: 1, label: "Score", showValue: true, inline: true }),
          ...sizes.map((size) => Meter({ id: `cat-meter-${size}`, value: 60, size, ariaLabel: `Signal, ${size}` })),
        ),
      ),
      caseOf(
        "Spinner — size sm, md (the default), lg",
        caseRow(Spinner({ size: "sm" }), Spinner(), Spinner({ size: "lg", ariaLabel: "Loading rows" })),
      ),
    ],
  };
}
