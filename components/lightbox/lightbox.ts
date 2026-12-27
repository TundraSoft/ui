import { type Html, html, render } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { Icon } from "../../shared/icons.ts";
import { fillLabel, labelAttrs, resolveLabels } from "../../shared/labels.ts";

export type LightboxItem = {
  /** The full-size image. */
  src: string;
  /** Larger and smaller files of the same image (`srcset`); the browser picks one for the screen. */
  srcset?: string;
  /** How wide the image shows (`sizes`), for `srcset`. @default "100vw" with a `srcset` */
  sizes?: string;
  /** The image's alternative text, also read out when the image changes. */
  alt: string;
  /** Text or markup under the image; without it there is none. */
  caption?: string | Html;
};

/** The words a `Lightbox` prints of its own. */
export type LightboxLabels = {
  /** Accessible name of the dialog, when `ariaLabel` gives none. @default "Image viewer" */
  label: string;
  /** Accessible name of the close button. @default "Close" */
  close: string;
  /** Accessible name of the previous button. @default "Previous image" */
  prev: string;
  /** Accessible name of the next button. @default "Next image" */
  next: string;
  /** The counter: `{n}` the image shown, `{total}` how many there are; not shown for a single image. @default "{n} / {total}" */
  counter: string;
  /**
   * What a screen reader hears when the image changes: `{n}`, `{total}`
   * and `{alt}` (the new image's text). @default "Image {n} of {total}: {alt}"
   */
  announce: string;
  /** Shown in place of an image that failed to load. @default "Could not load this image." */
  error: string;
};

/** English defaults of {@link LightboxLabels}. */
export const LIGHTBOX_LABELS: LightboxLabels = {
  label: "Image viewer",
  close: "Close",
  prev: "Previous image",
  next: "Next image",
  counter: "{n} / {total}",
  announce: "Image {n} of {total}: {alt}",
  error: "Could not load this image.",
};

export type LightboxProps = {
  /** The `<dialog>`'s id, which `LightboxLink`'s `controls` names. */
  id: string;
  /** The images, in the order previous and next walk them. */
  items: LightboxItem[];
  /** Accessible name of the dialog. @default `labels.label`, "Image viewer" */
  ariaLabel?: string;
  /** Built-in text, any subset replaced (see {@link LightboxLabels}). */
  labels?: Partial<LightboxLabels>;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/**
 * A full-screen image viewer: a native `<dialog>` holding one image at
 * a time, with a caption, a counter and prev/next/close. Open it from any
 * element carrying `data-lightbox="#<id>"` and `data-lightbox-index`
 * (`LightboxLink` renders one — a plain link to the full image, so a page
 * without the script still opens the picture). Arrow keys, Home and End, a
 * swipe and the buttons move between items, each change announced politely (the
 * new image's position and text); an image still loading is veiled with a
 * spinner, one that fails says so. Escape and a click on the backdrop
 * close it, and focus returns to the trigger. The dialog fires
 * `lightbox:open` and `lightbox:close`.
 */
export function Lightbox(props: LightboxProps): Html {
  const l = resolveLabels(LIGHTBOX_LABELS, props.labels, { label: props.ariaLabel });
  const first = props.items[0];
  const single = renderAttrs({ hidden: props.items.length < 2 ? "" : undefined });
  const attrs = mergeAttrs(props.attrs, {
    id: props.id,
    "data-lightbox-dialog": "",
    "data-lightbox-items": JSON.stringify(
      // A text caption travels as text; a caption with markup as the
      // rendered (already escaped) HTML, which lightbox.js parses into
      // nodes — the same trust as the markup around it.
      props.items.map((i) => ({
        src: i.src,
        srcset: i.srcset,
        sizes: i.srcset ? i.sizes ?? "100vw" : undefined,
        alt: i.alt,
        caption: typeof i.caption === "string" ? i.caption : undefined,
        captionHtml: i.caption && typeof i.caption !== "string" ? render(i.caption).trim() : undefined,
      })),
    ),
    "aria-label": l.label,
    ...labelAttrs({ counter: l.counter, announce: l.announce }),
  });
  return html`
    <dialog${classAttrs("lightbox", attrs)}>
      <div class="lightbox__chrome"><span class="lightbox__counter" data-lightbox-counter${single}>${fillLabel(
        l.counter,
        {
          n: 1,
          total: props.items.length,
        },
      )}</span><button type="button" class="btn btn--ghost btn--icon lightbox__close" data-lightbox-close
          aria-label="${l.close}">${Icon("x", { size: 18 })}</button></div>
      <figure class="lightbox__figure" data-lightbox-figure><img class="lightbox__image" data-lightbox-image${renderAttrs(
        {
          src: first?.src,
          srcset: first?.srcset,
          sizes: first?.srcset ? first.sizes ?? "100vw" : undefined,
          alt: first?.alt ?? "",
        },
      )}><p class="lightbox__error" data-lightbox-error hidden>${l.error}</p><figcaption class="lightbox__caption"
          data-lightbox-caption>${first?.caption ?? ""}</figcaption></figure>
      <button type="button" class="btn btn--outline btn--icon lightbox__nav lightbox__nav--prev" data-lightbox-prev${single}
        aria-label="${l.prev}">${Icon("chevronLeft", { size: 18 })}</button><button type="button"
        class="btn btn--outline btn--icon lightbox__nav lightbox__nav--next" data-lightbox-next${single}
        aria-label="${l.next}">${Icon("chevronRight", { size: 18 })}</button>
    </dialog>
  `;
}

export type LightboxLinkProps = {
  /** The `Lightbox` id. */
  controls: string;
  /** Which item opens (0-based). */
  index: number;
  /** The full-size image — what a page without the script navigates to. */
  href: string;
  /** The thumbnail (an `<img>`), or anything clickable. */
  content: Html;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/** A thumbnail that opens its `Lightbox` — and is a plain link to the image without JS. */
export function LightboxLink(props: LightboxLinkProps): Html {
  const attrs = mergeAttrs(props.attrs, {
    href: props.href,
    "data-lightbox": `#${props.controls}`,
    "data-lightbox-index": String(props.index),
    "aria-haspopup": "dialog",
  });
  return html`<a${classAttrs("lightbox-link", attrs)}>${props.content}</a>`;
}
