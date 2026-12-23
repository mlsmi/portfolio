/**
 * The AI Angels admin drawn as a dial: the system is internal, so there is
 * no screenshot, only its real size, one block per route, page and cron
 * (components/admin-dial.tsx). In the 3D city it is a wheel that turns
 * (wheelPiece in lib/skyline/pieces.ts).
 */
export const DIAL = { width: 1440, height: 900, x: 470, y: 450 } as const;

export type Scale = { pages: number; routes: number; crons: number };

export const DIAL_RINGS = [
  { key: "routes", label: "API routes", inner: 372, outer: 412, fill: 0.56, light: 0.62 },
  { key: "pages", label: "admin pages", inner: 312, outer: 356, fill: 0.78, light: 0.34 },
  { key: "crons", label: "cron pipelines", inner: 236, outer: 292, fill: 0.9, light: 0.28 },
] as const;
