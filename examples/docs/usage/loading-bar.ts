/** Usage examples for components/loading-bar — merged into examples/docs/usage.ts. */
import { LoadingBar } from "../../../components/loading-bar/loading-bar.ts";
import type { UsageExample } from "../usage.ts";

export const usage: Record<string, UsageExample[]> = {
  "components/loading-bar": [
    {
      title: "Once per page",
      note:
        "`createCoreTemplate({ loadingBar: true })` renders this for you. It shows while a rAPId swap has been in flight for more than 120 ms.",
      render: () => LoadingBar(),
    },
    {
      title: "Slower to appear, named for what the page is doing",
      render: () => LoadingBar({ id: "page-progress", delay: 300, ariaLabel: "Loading results" }),
    },
  ],
};
