/** Joins class names with a space, leaving out `false`, `null`, `undefined` and empty strings. */
export function cx(
  ...parts: Array<string | false | null | undefined>
): string {
  return parts.filter(Boolean).join(" ");
}
