import { type Html, html } from "@tundralibs/rapid/ui";

/**
 * The liquid fill Rating (`effect: "liquid"`), LikeButton and LiquidGauge
 * share: an SVG whose outline is a shape and whose inside holds a level
 * group — two waves rolling against each other, a pour stream and a few
 * bubbles — clipped to that shape. The level group is moved up and down
 * by a translate: the `transform` attribute carries the server-rendered
 * level (so it is right with no script and no CSS), and CSS or
 * `uiLiquid.level()` take over from there. The drawing rules and
 * keyframes are in styles/motion.css (`.liquid*`).
 */
export type LiquidShape = {
  /** The outline, in the box's user units. */
  path: string;
  /** viewBox width and height. */
  box: [number, number];
  /** The outline's top and bottom, so empty sits just under it and full just over it. */
  bounds: [number, number];
  /** Wave length and height. */
  wave: [number, number];
};

/** The shapes the kit draws a liquid in. */
export const LIQUID_SHAPES = {
  star: {
    path: "M12 3 L14.8 9 L21 9.6 L16.4 14 L17.7 20.4 L12 17.2 L6.3 20.4 L7.6 14 L3 9.6 L9.2 9 Z",
    box: [24, 24],
    bounds: [3, 20.4],
    wave: [12, 0.9],
  },
  heart: {
    path: "M12 20.6 L4.38 12.38 A4.6 4.6 0 1 1 12 7.49 A4.6 4.6 0 1 1 19.62 12.38 Z",
    box: [24, 24],
    bounds: [4.65, 20.6],
    wave: [12, 0.9],
  },
  circle: {
    path: "M24 3 A21 21 0 1 1 23.99 3 Z",
    box: [48, 48],
    bounds: [3, 45],
    wave: [24, 1.6],
  },
  jug: {
    path: "M9 5 H31 V9 Q36 13 36 20 V40 Q36 46 30 46 H10 Q4 46 4 40 V20 Q4 13 9 9 Z",
    box: [40, 48],
    bounds: [5, 46],
    wave: [20, 1.4],
  },
  drop: {
    path: "M20 3 L33.5 25 A15 15 0 1 1 6.5 25 Z",
    box: [40, 48],
    bounds: [3, 46.5],
    wave: [20, 1.4],
  },
} satisfies Record<string, LiquidShape>;

/** One of `LIQUID_SHAPES`. */
export type LiquidShapeName = keyof typeof LIQUID_SHAPES;

const round = (n: number) => Math.round(n * 100) / 100;

/** The translate (user units) that puts the surface at `fraction` (0 empty, 1 full) of `shape`. */
export function liquidY(shape: LiquidShape, fraction: number): number {
  const [top, bottom] = shape.bounds;
  const amp = shape.wave[1];
  const empty = bottom + amp + 0.4;
  const full = top - amp - 0.4;
  const f = Math.max(0, Math.min(1, fraction));
  return round(empty + (full - empty) * f);
}

const wavePath = (x0: number, x1: number, wl: number, amp: number, depth: number) => {
  let d = `M${round(x0)} 0 Q${round(x0 + wl / 4)} ${round(-amp * 2)} ${round(x0 + wl / 2)} 0`;
  for (let x = x0 + wl; x <= x1; x += wl / 2) d += ` T${round(x)} 0`;
  return `${d} V${round(depth)} H${round(x0)} Z`;
};

export type LiquidOptions = {
  /** A page-unique id: the clip path is `<id>-clip`. */
  id: string;
  shape: LiquidShapeName;
  /** Level, 0–1. @default 0 */
  fraction?: number;
  /** Extra classes on the svg. */
  className?: string;
};

/** The liquid SVG (decorative: `aria-hidden`; the control around it carries the meaning). */
export function Liquid(options: LiquidOptions): Html {
  const shape: LiquidShape = LIQUID_SHAPES[options.shape];
  const [w, h] = shape.box;
  const [wl, amp] = shape.wave;
  const x0 = -w * 1.5;
  const x1 = w * 2.5;
  const depth = h * 1.3;
  const clip = `${options.id}-clip`;
  const y = liquidY(shape, options.fraction ?? 0);
  return html`
    <svg class="liquid liquid--${options.shape}${options.className
      ? ` ${options.className}`
      : ""}" viewBox="0 0 ${w} ${h}" aria-hidden="true"
      focusable="false" data-liquid data-liquid-empty="${liquidY(shape, 0)}" data-liquid-full="${liquidY(shape, 1)}">
      <defs>
        <clipPath id="${clip}">
          <path d="${shape.path}" />
        </clipPath>
      </defs>
      <g clip-path="url(#${clip})">
        <rect class="liquid__stream" x="${round(w / 2 - w * 0.03)}" y="-2" width="${round(w * 0.06)}" height="${h +
          4}" />
        <g class="liquid__level" transform="translate(0 ${y})">
          <g class="liquid__slosh">
            <rect x="${round(x0)}" y="-2" width="${round(x1 - x0)}" height="${round(depth + 2)}" fill="none" />
            <g class="liquid__wave liquid__wave--back">
              <path d="${wavePath(x0, x1, wl, amp, depth)}" />
            </g>
            <g class="liquid__wave liquid__wave--front">
              <path d="${wavePath(x0 - wl / 2, x1, wl, amp, depth)}" />
            </g>
          </g>
          <circle class="liquid__bubble" cx="${round(w * 0.38)}" cy="${round(h * 0.3)}" r="${round(w * 0.025)}" />
          <circle class="liquid__bubble" cx="${round(w * 0.6)}" cy="${round(h * 0.4)}" r="${round(w * 0.018)}" />
          <circle class="liquid__bubble" cx="${round(w * 0.48)}" cy="${round(h * 0.5)}" r="${round(w * 0.022)}" />
        </g>
      </g>
      <path class="liquid__outline" d="${shape.path}" />
    </svg>
  `;
}
