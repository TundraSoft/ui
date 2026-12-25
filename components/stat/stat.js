/*
 * Stat: a sparkline point's words show in the kit's tooltip (`data-tip`,
 * tooltip.js). The native `<title>` inside it is the no-script fallback;
 * with script it would be a second tooltip a beat later.
 */
globalThis.uiInit(".stat__spark-hit > title", (title) => title.remove());
