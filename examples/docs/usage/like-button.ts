/** Usage examples for components/like-button — merged into examples/docs/usage.ts. */
import { html } from "@tundralibs/rapid/ui";
import { LikeButton } from "../../../components/like-button/like-button.ts";
import type { UsageExample } from "../usage.ts";

export const usage: Record<string, UsageExample[]> = {
  "components/like-button": [
    {
      title: "A like that posts without a reload",
      render: () =>
        html`
          <form method="post" action="/posts/42/like" data-action="/posts/42/like" data-target="#like-42"
            data-swap="outer">${LikeButton({ id: "like-42", name: "like", count: 128 })}</form>
        `,
    },
    {
      title: "Save, as a star with confetti",
      render: () =>
        LikeButton({ id: "save-7", effect: "burst", shape: "star", showLabel: true, labels: { like: "Save" } }),
    },
  ],
};
