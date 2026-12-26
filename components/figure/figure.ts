import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs } from "../../shared/attrs.ts";

/** `wide` bleeds to the container's edges; `center` is a centred block. */
export type FigureAlign = "start" | "center" | "end" | "wide";
/** The figure's maximum inline size. */
export type FigureSize = "sm" | "md" | "lg";

export type FigureProps = {
  /** An image, a video, a chart. */
  media: Html;
  /** Text under the media, in a `<figcaption>`. Without it there is none. */
  caption?: string | Html;
  /**
   * Where the figure sits in its container, see {@link FigureAlign}; `center` also centres the caption.
   * @default "start"
   */
  align?: FigureAlign;
  /** The figure's widest: `sm` 20rem, `md` 32rem, `lg` 48rem. Without it the figure may be as wide as its container. */
  size?: FigureSize;
  /**
   * Clip the media to the figure's rounded box (and paint the sunken
   * ground behind it). `false` leaves the media as it is drawn — for media
   * that carries its own shape, radius, outline or shadow (a device
   * mockup, a rounded card), which the clip would cut square. @default true
   */
  clip?: boolean;
  /** Extra attributes on the `<figure>`; a `class` merges. */
  attrs?: Attrs;
};

/** Media with a caption, for pages that are not prose. */
export function Figure(props: FigureProps): Html {
  return html`<figure${
    classAttrs(
      "figure",
      props.attrs,
      props.align && props.align !== "start" && `figure--${props.align}`,
      props.size && `figure--${props.size}`,
      props.clip === false && "figure--unclipped",
    )
  }><div class="figure__media">${props.media}</div>${
    props.caption && html`<figcaption class="figure__caption">${props.caption}</figcaption>`
  }</figure>`;
}
