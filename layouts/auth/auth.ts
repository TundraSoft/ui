import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";
import { UnlockSequence, type UnlockSequenceProps } from "../../components/unlock/unlock.ts";

/**
 * `AuthLayout({ sequence })`: the unlock sequence around the card — every
 * `UnlockSequence` prop but `content` (the layout's card) and `brand` (the
 * layout's own).
 */
export type AuthSequence = Omit<UnlockSequenceProps, "content" | "brand">;

export type AuthLayoutProps = {
  /** A name or mark above the card. */
  brand?: string | Html;
  /** The card / form. */
  content: Html;
  /** Marketing copy, testimonial, checklist — shown beside the form on
   * laptop+ when `split` is set; hidden on smaller screens. */
  narrative?: Html;
  /** Splits the frame from 992px, with `narrative` beside the form; below that the narrative is hidden. */
  split?: boolean;
  /**
   * Play an unlock sequence around the card (`UnlockSequence`): doors,
   * vanish, disintegrate or fold, driven by the form's rAPId post and its
   * reply. The frame fills the content region (the form half with
   * `split`); the brand sits above it. Off by default: the card stands
   * still.
   */
  sequence?: AuthSequence;
  /** The id of the `<main>`, for skip links and swaps. @default "main-content" */
  contentId?: string;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/** Centred auth card, optionally split with a narrative panel, optionally inside an unlock sequence. */
export function AuthLayout(props: AuthLayoutProps): Html {
  const seq = props.sequence;
  const brand = props.brand && html`<div class="layout__auth-brand">${props.brand}</div>`;
  const panel = seq
    ? UnlockSequence({ ...seq, brand: brand || undefined, content: props.content })
    : html`<div class="layout__auth-panel">${brand}${props.content}</div>`;
  const base = seq ? "layout layout--auth layout--auth-sequence" : "layout layout--auth";

  if (props.split) {
    return html`
      <div${classAttrs(`${base} layout--auth-split`, props.attrs)}>
        <section class="layout__auth-narrative" data-ground="inverse">${props.narrative ?? ""}</section>
        <main class="layout__auth-form" id="${props.contentId ?? "main-content"}">${panel}</main>
        </div>
    `;
  }

  return html`<main${
    classAttrs(base, mergeAttrs(props.attrs, { id: props.contentId ?? "main-content" }))
  }>${panel}</main>`;
}
