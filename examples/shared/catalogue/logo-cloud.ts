/** Catalogue cases for components/logo-cloud — see examples/shared/catalogue.ts. */
import { type Html, raw } from "@tundralibs/rapid/ui";
import { LogoCloud, type LogoCloudLogo } from "../../../components/logo-cloud/logo-cloud.ts";
import { caseOf, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

/*
 * Stand-in artwork: a mark and a wordmark for six made-up companies. The
 * image logos are SVG files inlined as data: URLs (a real page points
 * `src` at its own files), each in a colour of its own so the muted tone
 * has something to quiet; the inline ones draw in currentColor.
 */
const brands: { name: string; color: string; mark: string; width: number }[] = [
  { name: "Northwind", color: "#2f6fde", mark: '<circle cx="16" cy="20" r="12"/>', width: 168 },
  { name: "Contoso", color: "#d9482b", mark: '<rect x="4" y="8" width="24" height="24" rx="5"/>', width: 148 },
  { name: "Fabrikam", color: "#1f9d6b", mark: '<polygon points="16 6 30 32 2 32"/>', width: 158 },
  { name: "Litware", color: "#8a4fd6", mark: '<rect x="4" y="8" width="24" height="24" rx="12"/>', width: 140 },
  { name: "Tailspin", color: "#c98a0c", mark: '<polygon points="16 6 30 20 16 34 2 20"/>', width: 148 },
  { name: "Adatum", color: "#d1397f", mark: '<circle cx="16" cy="20" r="12"/>', width: 138 },
];

const artwork = (b: typeof brands[number], fill: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${b.width} 40" width="${b.width}" height="40" fill="${fill}">${b.mark}<text x="40" y="28" font-family="system-ui, sans-serif" font-size="22" font-weight="700">${b.name}</text></svg>`;

const images: LogoCloudLogo[] = brands.map((b) => ({
  alt: b.name,
  src: `data:image/svg+xml,${encodeURIComponent(artwork(b, b.color))}`,
  width: b.width,
  height: 40,
  href: "#cat-logos-grid",
}));

/** The same marks inline, in the text colour (constant markup, never user data). */
/*
 * Badge logos: a word knocked out of a filled shape, the artwork the
 * muted tone flattens into a grey block and grayscale keeps readable.
 */
const badge = (name: string, color: string, width: number): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} 40" width="${width}" height="40"><rect width="${width}" height="40" rx="8" fill="${color}"/><text x="${
    width / 2
  }" y="27" text-anchor="middle" font-family="system-ui, sans-serif" font-size="20" font-weight="700" fill="#fff">${name}</text></svg>`;
const badges: LogoCloudLogo[] = [
  { name: "Woodgrove", color: "#2f6fde", width: 150 },
  { name: "Proseware", color: "#d9482b", width: 144 },
  { name: "Lucerne", color: "#1f9d6b", width: 128 },
  { name: "Wingtip", color: "#8a4fd6", width: 120 },
].map((b) => ({
  alt: b.name,
  src: `data:image/svg+xml,${encodeURIComponent(badge(b.name, b.color, b.width))}`,
  width: b.width,
  height: 40,
  href: "#cat-logos-badges",
}));

const inline: LogoCloudLogo[] = brands.map((b): LogoCloudLogo => ({
  alt: b.name,
  svg: raw(artwork(b, "currentColor")) as Html,
  width: b.width,
  height: 40,
}));

export function entry(_routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "logo-cloud",
    cases: [
      caseOf("the title as a heading", LogoCloud({ title: "Trusted by", headingLevel: 3, logos: images.slice(0, 3) })),
      caseOf(
        "columns 5 · tone default · linked images (#cat-logos-grid)",
        LogoCloud({
          id: "cat-logos-grid",
          title: "Trusted by finance teams at",
          logos: images.slice(0, 5),
          columns: "5",
          tone: "default",
        }),
      ),
      caseOf(
        "tone muted · columns 6 — one grey until a logo is hovered or focused (#cat-logos-muted)",
        LogoCloud({
          id: "cat-logos-muted",
          title: "4,000 teams send their invoices with us",
          logos: images,
          columns: "6",
          tone: "muted",
        }),
      ),
      caseOf(
        "tone grayscale · columns 4 · badge logos — colour off, the knocked-out words still readable, faded until hovered or focused; rel and referrerPolicy set for the whole cloud, one logo overriding rel (#cat-logos-badges)",
        LogoCloud({
          id: "cat-logos-badges",
          title: "Featured in",
          logos: badges.map((b, i) => (i === 0 ? { ...b, rel: "sponsored nofollow" } : b)),
          columns: "4",
          tone: "grayscale",
          rel: "nofollow",
          referrerPolicy: "no-referrer",
        }),
      ),
      caseOf(
        "the same badges, tone muted — contrast(0) flattens a filled badge into one grey block (#cat-logos-badges-muted)",
        LogoCloud({
          id: "cat-logos-badges-muted",
          ariaLabel: "Featured in",
          logos: badges.map(({ href: _href, ...b }) => b),
          columns: "4",
          tone: "muted",
        }),
      ),
      caseOf(
        "columns 3 · align start · inline SVG in currentColor · no links (#cat-logos-svg)",
        LogoCloud({
          id: "cat-logos-svg",
          title: "Our launch partners",
          logos: inline.slice(0, 3),
          columns: "3",
          align: "start",
        }),
      ),
      caseOf(
        "columns 4 · no title — the list is named by ariaLabel",
        LogoCloud({ ariaLabel: "Customers", logos: inline.slice(0, 4), columns: "4", align: "center" }),
      ),
      caseOf(
        "marquee · tone muted — a continuous row in CSS: the list between two copies (each aria-hidden, its links out of the tab order), held still under the pointer and while focus is inside (the browser scrolls the focused logo into view), a static wrapped row under reduced motion (#cat-logos-marquee)",
        LogoCloud({
          id: "cat-logos-marquee",
          title: "Trusted by teams everywhere",
          logos: images,
          marquee: true,
          tone: "muted",
        }),
      ),
      caseOf(
        "marquee · three inline logos — a short set spreads to fill the row (#cat-logos-marquee-short)",
        LogoCloud({
          id: "cat-logos-marquee-short",
          ariaLabel: "Partners",
          logos: inline.slice(0, 3),
          marquee: true,
          loading: "eager",
        }),
      ),
    ],
  };
}
