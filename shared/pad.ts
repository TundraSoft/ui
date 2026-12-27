/** A number with leading zeros: `pad(4)` is "04", `pad(812, 4)` is "0812". (The scripts have `uiFormat.pad`.) */
export const pad = (n: number, length = 2): string => String(n).padStart(length, "0");
