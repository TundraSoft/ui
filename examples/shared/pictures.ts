/**
 * Drawn stand-ins for photographs, as data URLs. A demo never fetches a
 * picture from another host: such a page waits on that host, renders
 * differently when it is slow or blocked, and flakes the visual baseline.
 * These render the same offline, on every run.
 */
const numberOf = (seed: number | string): number =>
  typeof seed === "number" ? seed : [...seed].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) % 997, 7);

const dataUrl = (svg: string): string => `data:image/svg+xml,${encodeURIComponent(svg)}`;

/** A landscape: a sky, a sun and two hills, in a hue per seed (`grey` for a colourless one). */
export function picture(seed: number | string, w: number, h: number, options: { grey?: boolean } = {}): string {
  const n = numberOf(seed);
  const hue = (n * 57 + 200) % 360;
  const s = (percent: number) => options.grey ? 0 : percent;
  return dataUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100" width="${w}" height="${h}" ` +
      `preserveAspectRatio="xMidYMid slice"><rect width="160" height="100" fill="hsl(${hue} ${s(55)}% 72%)"/>` +
      `<circle cx="${30 + (n % 7) * 18}" cy="30" r="12" fill="hsl(${(hue + 160) % 360} ${s(80)}% 85%)"/>` +
      `<path d="M0 80 L50 45 L95 80 Z" fill="hsl(${hue} ${s(35)}% 38%)"/>` +
      `<path d="M60 100 L115 52 L160 90 L160 100 Z" fill="hsl(${hue} ${s(40)}% 28%)"/></svg>`,
  );
}

/** A head and shoulders on a ground in a hue per seed: a person's picture. */
export function portrait(seed: number | string, size = 96): string {
  const hue = (numberOf(seed) * 57 + 20) % 360;
  return dataUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}">` +
      `<rect width="64" height="64" fill="hsl(${hue} 45% 34%)"/><circle cx="32" cy="26" r="12" fill="hsl(${hue} 60% 92%)"/>` +
      `<path d="M10 64a22 22 0 0 1 44 0z" fill="hsl(${hue} 60% 92%)"/></svg>`,
  );
}
