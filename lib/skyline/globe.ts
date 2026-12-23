import { type Pose, type Vec3, sight } from "./camera";
import { type Block, CYAN, type Piece, build } from "./pieces";

/**
 * buybitcoinsmart's globe: the land of the earth in cells, each one's
 * country standing up in light where its tax guide quotes an official
 * source. Pure and unit tested; the shader turns it (SOLID_VS in
 * components/skyline/shaders.ts), and `towards` and `countryAt` here follow
 * it, for the words that stand on it and the pointer over it.
 *
 * In its own space the globe's middle is at 0, 0, 0, its north pole up, and
 * the meridian of Greenwich faces +z.
 */

/**
 * Rows of cells `step` degrees high, the first around the parallel `top`.
 * A row is runs of three numbers: cells of sea to skip, how many cells
 * follow, and whose they are, by the place in the list of countries (-1:
 * of nobody on it).
 */
export type World = { step: number; top: number; rows: number[][] };
export type Cell = { lat: number; lon: number; country: number };
/** Turns the globe has gone round, and how far its north pole leans to the camera, in radians. */
export type Stance = { spun: number; leans: number };

export type GlobePiece = Piece & {
  radius: number;
  /** The middle of a country's cells, on the unit sphere. */
  middles: Vec3[];
  /** The country at a direction from the middle, or -1. */
  countryAt: (from: Vec3) => number;
};

const RAD = Math.PI / 180;
/** What a cell takes up of its room. */
const CELL = 0.8;
/** The sea is plates this many degrees high. */
const PLATE = 7.5;
const SEA: Vec3 = [0.36, 0.6, 0.72];
const LAND: Vec3 = [0.4, 0.58, 0.68];

/** How many cells there are on a parallel, so that they are about as wide as high. */
export const cellsOn = (lat: number, step: number) => Math.max(1, Math.round((360 / step) * Math.cos(lat * RAD)));

export function cells({ step, top, rows }: World): Cell[] {
  return rows.flatMap((row, r) => {
    const lat = top - r * step;
    const n = cellsOn(lat, step);
    const out: Cell[] = [];
    let at = 0;
    for (let i = 0; i < row.length; i += 3) {
      at += row[i];
      for (let k = 0; k < row[i + 1]; k++, at++) out.push({ lat, lon: ((at + 0.5) / n) * 360 - 180, country: row[i + 2] });
    }
    return out;
  });
}

export function onSphere(lat: number, lon: number): Vec3 {
  const flat = Math.cos(lat * RAD);
  return [flat * Math.sin(lon * RAD), Math.sin(lat * RAD), flat * Math.cos(lon * RAD)];
}

/** A direction from the globe's middle once it has turned and leans, and back again. */
export function towards([x, y, z]: Vec3, { spun, leans }: Stance): Vec3 {
  const [c, s] = [Math.cos(spun * 2 * Math.PI), Math.sin(spun * 2 * Math.PI)];
  const [cl, sl] = [Math.cos(leans), Math.sin(leans)];
  const [a, b] = [c * x + s * z, c * z - s * x];
  return [a, y * cl - b * sl, y * sl + b * cl];
}
export function untold([x, y, z]: Vec3, { spun, leans }: Stance): Vec3 {
  const [c, s] = [Math.cos(spun * 2 * Math.PI), Math.sin(spun * 2 * Math.PI)];
  const [cl, sl] = [Math.cos(leans), Math.sin(leans)];
  const [up, b] = [y * cl + z * sl, z * cl - y * sl];
  return [c * x - s * b, up, c * b + s * x];
}

/** Where the line of sight through a pixel meets a sphere first, seen from its middle; null where it passes by. */
export function meets(pose: Pose, px: { x: number; y: number }, view: { width: number; height: number }, [x, y, z]: Vec3, radius: number): Vec3 | null {
  const d = sight(pose, px, view);
  const from: Vec3 = [pose.x - x, pose.y - y, pose.z - z];
  const [a, b, c] = [
    d.reduce((sum, v) => sum + v * v, 0),
    d.reduce((sum, v, i) => sum + v * from[i], 0),
    from.reduce((sum, v) => sum + v * v, 0) - radius * radius,
  ];
  const root = b * b - a * c;
  const t = root < 0 ? -1 : (-b - Math.sqrt(root)) / a;
  return t <= 0 ? null : (from.map((v, i) => (v + d[i] * t) / radius) as Vec3);
}

/** `lit`: which countries stand up. */
export function globePiece(world: World, lit: boolean[], radius: number): GlobePiece {
  const land = cells(world);
  const blocks: Block[] = [];
  /** Something standing on the globe at a place, its foot `deep` under the surface. */
  const put = (lat: number, lon: number, size: Vec3, deep: number, paint: Omit<Block, "at" | "size" | "turn" | "lean">) => {
    const at = onSphere(lat, lon).map((v) => v * (radius - deep)) as Vec3;
    blocks.push({ at, size, turn: (lon - 90) * RAD, lean: (lat - 90) * RAD, ...paint });
  };
  for (let lat = -90 + PLATE / 2; lat < 90; lat += PLATE) {
    const n = Math.max(3, cellsOn(lat, PLATE));
    const high = PLATE * RAD * radius;
    const wide = ((2 * Math.PI) / n) * Math.cos(lat * RAD) * radius;
    for (let k = 0; k < n; k++) {
      put(lat, ((k + 0.5) / n) * 360 - 180, [high, 0.03, wide], 0.05, { ink: SEA, light: 0.12, order: (lat + 90) / 180 });
    }
  }
  const side = world.step * RAD * radius * CELL;
  for (const { lat, lon, country } of land) {
    const up = lit[country];
    const order = (lat + 90) / 180;
    // Neighbours differ a little in height and light, or Europe would be one country.
    const own = (country * 0.618) % 1;
    if (up) put(lat, lon, [side, 0.12 + 0.2 * own, side], 0.03, { ink: CYAN, light: 0.4 + 0.26 * own, solid: 0.72, order, place: country, part: 2 });
    else put(lat, lon, [side, 0.07, side], 0.03, { ink: LAND, light: 0.3, solid: 0.8, order, place: country, part: 1 });
  }

  const sums: Vec3[] = lit.map(() => [0, 0, 0]);
  for (const { lat, lon, country } of land) if (country >= 0) onSphere(lat, lon).forEach((v, c) => (sums[country][c] += v));
  const middles = sums.map((sum) => {
    const long = Math.hypot(...sum) || 1;
    return sum.map((v) => v / long) as Vec3;
  });

  const owner = new Map(land.map(({ lat, lon, country }) => [key(world, lat, lon), country]));
  const reach = radius * 1.05;
  const edge = Array.from({ length: 16 }, (_, i): Vec3 => [Math.cos((i / 8) * Math.PI) * reach, Math.sin((i / 8) * Math.PI) * reach, 0]);
  return {
    ...build(blocks, edge, {}),
    radius,
    middles,
    countryAt: ([x, y, z]) => {
      const lat = Math.asin(Math.max(-1, Math.min(1, y / (Math.hypot(x, y, z) || 1)))) / RAD;
      return owner.get(key(world, lat, Math.atan2(x, z) / RAD)) ?? -1;
    },
  };
}

/** The cell a place is in, as one number. */
function key({ step, top }: World, lat: number, lon: number): number {
  const row = Math.round((top - lat) / step);
  const n = cellsOn(top - row * step, step);
  return row * 1000 + Math.min(n - 1, Math.max(0, Math.floor(((lon + 180) / 360) * n)));
}
