/** Usage examples for components/logo-cloud — merged into examples/docs/usage.ts. */
import { LogoCloud } from "../../../components/logo-cloud/logo-cloud.ts";
import type { UsageExample } from "../usage.ts";

export const usage: Record<string, UsageExample[]> = {
  "components/logo-cloud": [
    {
      title: "A grid of customer logos",
      note:
        "`width` and `height` are the artwork's own size: every logo is drawn at `--logo-cloud-height`, its width following its proportions, and its box is reserved before the file loads.",
      render: () =>
        LogoCloud({
          id: "customers",
          title: "Trusted by finance teams at",
          columns: "4",
          logos: [
            { alt: "Northwind", src: "/img/logos/northwind.svg", width: 168, height: 40, href: "/customers/northwind" },
            { alt: "Contoso", src: "/img/logos/contoso.svg", width: 148, height: 40, href: "/customers/contoso" },
            { alt: "Fabrikam", src: "/img/logos/fabrikam.svg", width: 158, height: 40 },
            { alt: "Litware", src: "/img/logos/litware.svg", width: 140, height: 40 },
          ],
        }),
    },
    {
      title: "A marquee of muted logos",
      note:
        "CSS alone: the list is rendered between two copies (each `aria-hidden`, its links out of the tab order), it holds still under the pointer and while focus is inside — the browser scrolls a focused logo into view — and reduced motion makes it a static wrapped row. `muted` paints every logo one grey that reads on the light and the dark ground.",
      render: () =>
        LogoCloud({
          ariaLabel: "Our customers",
          marquee: true,
          tone: "muted",
          logos: [
            { alt: "Northwind", src: "/img/logos/northwind.svg", width: 168, height: 40 },
            { alt: "Contoso", src: "/img/logos/contoso.svg", width: 148, height: 40 },
            { alt: "Fabrikam", src: "/img/logos/fabrikam.svg", width: 158, height: 40 },
          ],
        }),
    },
    {
      title: "Press badges, linked without endorsing them",
      note:
        "`grayscale` drops the colour but keeps light and dark apart, so a word knocked out of a filled badge stays readable (`muted` would flatten it into one grey block). `rel` and `referrerPolicy` on the cloud apply to every logo; one set on a logo wins.",
      render: () =>
        LogoCloud({
          id: "press",
          title: "Featured in",
          columns: "4",
          tone: "grayscale",
          rel: "nofollow",
          referrerPolicy: "no-referrer",
          logos: [
            {
              alt: "Woodgrove",
              src: "https://cdn.example.com/woodgrove.svg",
              width: 150,
              height: 40,
              href: "https://woodgrove.example",
            },
            {
              alt: "Proseware",
              src: "https://cdn.example.com/proseware.svg",
              width: 144,
              height: 40,
              href: "https://proseware.example",
              rel: "sponsored nofollow",
            },
          ],
        }),
    },
  ],
};
