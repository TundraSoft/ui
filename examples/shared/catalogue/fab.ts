/** Catalogue cases for components/fab — see examples/shared/catalogue.ts. */
import { Fab, type FabPosition, type FabSize, type FabVariant } from "../../../components/fab/fab.ts";
import { html } from "@tundralibs/rapid/ui";
import { Toast } from "../../../components/toast/toast.ts";
import { Icon } from "../../../shared/icons.ts";
import { caseOf, caseRow, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

const variants: FabVariant[] = ["primary", "accent"];
const sizes: FabSize[] = ["sm", "md", "lg"];
const positions: FabPosition[] = ["end", "start", "center"];
const STATIC = { class: "fab--static" };

export function entry(_routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "fab",
    cases: [
      ...variants.map((variant) =>
        caseOf(
          `variant ${variant} · shown in flow`,
          caseRow(
            Fab({ id: `cat-fab-${variant}`, variant, icon: Icon("plus", { size: 24 }), label: "New", attrs: STATIC }),
            Fab({
              id: `cat-fab-${variant}-ext`,
              variant,
              icon: Icon("edit", { size: 20 }),
              label: "Compose",
              extended: true,
              attrs: STATIC,
            }),
          ),
        )
      ),
      ...sizes.map((size) =>
        caseOf(
          `size ${size}`,
          Fab({ id: `cat-fab-size-${size}`, size, icon: Icon("plus", { size: 24 }), label: "New", attrs: STATIC }),
        )
      ),
      caseOf(
        `positions ${positions.join(" / ")} · as a link · these cases stay in flow`,
        caseRow(
          ...positions.map((position) =>
            Fab({
              id: `cat-fab-pos-${position}`,
              position,
              href: "#",
              icon: Icon("arrowUp", { size: 20 }),
              label: `Position ${position}`,
              extended: true,
              attrs: STATIC,
            })
          ),
        ),
      ),
      caseOf(
        "speed dial — two to five labelled actions; ↑/↓ walk them, Escape closes, focus returns (#cat-fab-dial)",
        Fab({
          id: "cat-fab-dial",
          icon: Icon("plus", { size: 24 }),
          label: "Create",
          attrs: STATIC,
          actions: [
            { label: "New invoice", icon: Icon("file", { size: 18 }), attrs: { "data-toast-open": "#cat-fab-toast" } },
            { label: "Upload", icon: Icon("download", { size: 18 }), href: "#upload" },
            { label: "Share (no rights)", icon: Icon("send", { size: 18 }), disabled: true },
          ],
        }),
      ),
      caseOf(
        "speed dial at the start corner, accent (#cat-fab-dial-start)",
        Fab({
          id: "cat-fab-dial-start",
          icon: Icon("plus", { size: 24 }),
          label: "Add",
          variant: "accent",
          position: "start",
          attrs: STATIC,
          actions: [
            { label: "Note", icon: Icon("edit", { size: 18 }) },
            { label: "Photo", icon: Icon("image", { size: 18 }) },
          ],
        }),
      ),
      caseOf(
        "hideOnScroll · fixed at the bottom end of this page",
        html`${
          Fab({ id: "cat-fab-fixed", icon: Icon("plus", { size: 24 }), label: "New item", hideOnScroll: true })
        }<template id="cat-fab-toast">${
          Toast({ variant: "success", body: "Invoice drafted.", dismissible: true })
        }</template>`,
      ),
    ],
  };
}
