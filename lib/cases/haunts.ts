import { ENEMIES, MAP } from ".";
import valley from "./valley.json";

export type Haunt = {
  /** The district most of them live in, how many of them, and how many there are. */
  name: string;
  here: number;
  all: number;
  /** The tile of the one that stands nearest to the middle of those. */
  at: [x: number, y: number];
};

const districtOf = (x: number, y: number) => MAP.regions.findIndex(([x0, y0, x1, y1]) => x >= x0 && x <= x1 && y >= y0 && y <= y1);

/** Alien Goats: where to look for each kind of enemy, in the order of ENEMIES. */
export const HAUNTS: Haunt[] = ENEMIES.map((_, kind) => {
  const all: Array<[number, number]> = [];
  for (let i = 0; i < valley.enemies.length; i += 3) if (valley.enemies[i + 2] === kind) all.push([valley.enemies[i], valley.enemies[i + 1]]);
  const inside = (district: number) => all.filter(([x, y]) => districtOf(x, y) === district);
  const [district, here] = MAP.regions.map((_, i) => [i, inside(i)] as const).reduce((best, one) => (one[1].length > best[1].length ? one : best));
  const middle = [0, 1].map((c) => here.reduce((sum, tile) => sum + tile[c], 0) / here.length);
  const off = ([x, y]: [number, number]) => Math.hypot(x - middle[0], y - middle[1]);
  return { name: MAP.names[district] ?? "", here: here.length, all: all.length, at: here.reduce((best, tile) => (off(tile) < off(best) ? tile : best)) };
});
