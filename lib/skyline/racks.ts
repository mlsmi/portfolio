import type { Vec3 } from "./camera";
import { type Block, type Piece, build } from "./pieces";

/**
 * What the products are built with: a rack for each, with its own screen on
 * top (components/skyline/scenes.ts puts it there). Every tool on the
 * page's wall has one floor, the same in all of them, and the one that most
 * are built with is the lowest: a floor that is lit says how many that is.
 * Where a product does without the tool, its floor is there and dark. What
 * it needs besides lies on top, a thin slab for each.
 */

export type Rack = {
  /** The floors it has something on, 0 the lowest. */
  floors: number[];
  /** How many tools it has besides. */
  besides: number;
};

export type RacksPiece = Piece & {
  /** The middle of each one's roof, for its screen. */
  tops: Vec3[];
};

/** From the middle of one rack to the next, and how wide and deep one is. */
const APART = 3.6;
const WIDE = 2.7;
const DEEP = 2.2;
/** What it stands on, and how high a slab for a tool of its own is, with the gap over it. */
const BASE = 0.35;
const THIN = 0.42;
const POST = 0.07;

const STEEL: Vec3 = [0.42, 0.62, 0.8];
const PALE: Vec3 = [0.62, 0.74, 0.86];

/** Racks with `of` floors for the wall, each `rise` high. A block's turn is the number of its rack: the shader needs that, and they all stand straight. */
export function racksPiece(racks: Rack[], of: number, rise: number): RacksPiece {
  const blocks: Block[] = [];
  const tops: Vec3[] = [];
  const reach: Vec3[] = [];
  const marks: Record<string, Vec3> = {};
  const most = BASE + of * rise + Math.max(0, ...racks.map((rack) => rack.besides)) * THIN;
  racks.forEach(({ floors, besides }, i) => {
    const x = (i - (racks.length - 1) / 2) * APART;
    const own = BASE + of * rise;
    const top = own + besides * THIN + 0.12;
    // They all go up at the same speed, floor by floor.
    const put = (y: number, size: Vec3, block: Pick<Block, "ink" | "light" | "solid"> & Partial<Block>) =>
      blocks.push({ at: [x, y, 0], size, turn: i, order: y / most, ...block });
    put(0, [WIDE + 0.3, BASE * 0.7, DEEP + 0.3], { ink: STEEL, light: 0.5, solid: 0.2, part: 1 });
    for (let floor = 0; floor < of; floor++) {
      const lit = floors.includes(floor);
      put(BASE + floor * rise, [WIDE, rise * (lit ? 0.76 : 0.96), DEEP], lit ? { ink: STEEL, light: 0.8, solid: 0.6, place: floor } : { ink: STEEL, light: 0.2, solid: 0.3, part: 1 });
    }
    for (let k = 0; k < besides; k++) put(own + k * THIN, [WIDE, THIN * 0.55, DEEP], { ink: PALE, light: 0.75, solid: 0.7, place: of });
    for (const [along, across] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const at: Vec3 = [x + (along * (WIDE + POST)) / 2, 0, (across * (DEEP + POST)) / 2];
      blocks.push({ at, size: [POST, top, POST], turn: i, order: 0, ink: STEEL, light: 0.75, solid: 1, part: 1 });
    }
    tops.push([x, top, 0]);
    marks[i] = [x, 0, DEEP / 2];
    reach.push([x - WIDE / 2, 0, DEEP / 2], [x + WIDE / 2, 0, DEEP / 2], [x, top, 0]);
  });
  // Where the first floor of the wall begins, and the last one ends, at the near corner of the first rack.
  const left = (-(racks.length - 1) / 2) * APART - WIDE / 2;
  marks.foot = [left, BASE, DEEP / 2];
  marks.head = [left, BASE + of * rise, DEEP / 2];
  return { ...build(blocks, reach, marks), tops };
}

/** The racks as the page has them written down (components/stack-wall.tsx): the floors of one and what it has besides, "0,1,4+2", one after the other. */
export const racksFrom = (list: string): Rack[] =>
  list
    .split(" ")
    .filter(Boolean)
    .map((rack) => {
      const [floors, besides] = rack.split("+");
      return { floors: floors.split(",").filter(Boolean).map(Number), besides: Number(besides) || 0 };
    });

export const writtenDown = (racks: Rack[]) => racks.map(({ floors, besides }) => `${floors.join(",")}+${besides}`).join(" ");
