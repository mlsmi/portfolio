/**
 * The AI Angels admin drawn as a dial: the system is internal, so there is
 * no screenshot, only its real size, one block per route, page and cron.
 * The server draws it once as SVG (components/admin-dial.tsx); on the 3D
 * screen it runs (components/skyline/drawings.ts). Same geometry.
 */
export const DIAL = { width: 1440, height: 900, x: 470, y: 450 } as const;

export type Scale = { pages: number; routes: number; crons: number };

export const DIAL_RINGS = [
  { key: "routes", label: "API routes", inner: 372, outer: 412, fill: 0.56 },
  { key: "pages", label: "admin pages", inner: 312, outer: 356, fill: 0.78 },
  { key: "crons", label: "cron pipelines", inner: 236, outer: 292, fill: 0.9 },
] as const;

/** Block `i` of `count` round the dial, `fill` of its share wide. */
export function block(i: number, count: number, inner: number, outer: number, fill: number): string {
  const step = (Math.PI * 2) / count;
  const a = i * step - Math.PI / 2;
  const b = a + step * fill;
  const at = (r: number, angle: number) => `${(DIAL.x + r * Math.cos(angle)).toFixed(1)} ${(DIAL.y + r * Math.sin(angle)).toFixed(1)}`;
  const arc = step * fill > 0.05;
  return arc
    ? `M${at(outer, a)}A${outer} ${outer} 0 0 1 ${at(outer, b)}L${at(inner, b)}A${inner} ${inner} 0 0 0 ${at(inner, a)}z`
    : `M${at(outer, a)}L${at(outer, b)}L${at(inner, b)}L${at(inner, a)}z`;
}

export function ringPath(count: number, inner: number, outer: number, fill: number): string {
  return Array.from({ length: count }, (_, i) => block(i, count, inner, outer, fill)).join("");
}
