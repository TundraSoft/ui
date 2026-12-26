import { type Html, html } from "@tundralibs/rapid/ui";
import { Icon } from "./icons.ts";

/**
 * The kit's one pause control for content that moves by itself (WCAG
 * 2.2.2): the Carousel's autoplay and the LogoCloud's marquee. A small ghost
 * button whose name stays the same and whose `aria-pressed` says whether the
 * content is paused; shared/js/pause.js flips it, styles/shared.css draws the
 * icon from it and hides the button where nothing moves (reduced motion, no
 * script, print). Used inside the kit; not exported.
 */
export function PauseButton(props: { label: string; class: string }): Html {
  return html`
    <button type="button" class="btn btn--ghost btn--icon btn--sm ${props.class}" data-pause aria-pressed="false"
      aria-label="${props.label}"><span data-pause-icon="pause" aria-hidden="true">${Icon("pause", {
        size: 16,
      })}</span><span data-pause-icon="play" aria-hidden="true">${Icon("play", { size: 16 })}</span></button>
  `;
}
