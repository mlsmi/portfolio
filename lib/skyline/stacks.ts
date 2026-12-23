import type { Vec3 } from "./camera";
import { type Block, CORAL, ICE, type Piece, build, shuffled } from "./pieces";

/**
 * One import run of aiwizard: a tile for every tool it found. They come in
 * as a heap on the floor before its screen, and are sorted into a stack
 * for each outcome, all on the same footing, so what is higher is more, as
 * everywhere in the city. A tile carries how far off it starts in place of
 * its turn and lean, which it has no use for (SOLID_VS in
 * components/skyline/shaders.ts moves it).
 */

export type Outcome = { key: string; count: number };

/** Tiles along each side of a stack. */
const SIDE = 5;
export const LAYER = SIDE * SIDE;
/** World units from one tile to the next, and from one layer to the next. */
const STEP = 0.27;
const RISE = 0.37;
const FOOTING = SIDE * STEP;
/** From the middle of one stack to the next. */
export const APART = 3.2;
/** How far the heap goes past the outer stacks, and how deep it is. */
const HEAP = { past: 0.7, deep: 6 };

/** The tiles set off one after the other, in all stacks at once: the last one this many times a tile's own way after the first. */
export const SPREAD = 2.4;

/** The share of every stack that is home once the heap is sorted this far (0..1). */
export const landed = (sorted: number) => Math.min(1, Math.max(0, (sorted * (1 + SPREAD) - 1) / SPREAD));

const SLATE: Vec3 = [0.44, 0.54, 0.68];
/**
 * What was published is white like a page: the accent is for days and
 * tests. What the run had no room for is only outlined.
 */
const LOOK: Record<string, Pick<Block, "ink" | "light" | "solid">> = {
  published: { ink: ICE, light: 0.6, solid: 0.5 },
  copied: { ink: CORAL, light: 1.1, solid: 1 },
  empty: { ink: [0.5, 0.68, 0.9], light: 0.62, solid: 0.8 },
  known: { ink: SLATE, light: 0.72, solid: 0.7 },
  later: { ink: SLATE, light: 0.55, solid: 0 },
};

export function importStacks(parts: readonly Outcome[]): Piece {
  const total = parts.reduce((n, p) => n + p.count, 0);
  const wide = (parts.length - 1) * APART + FOOTING;
  const floor = { wide: wide + 2 * HEAP.past, deep: HEAP.deep };
  // As they come, they lie strewn over all of the floor before the screen.
  const across = Math.ceil(Math.sqrt((total * floor.wide) / floor.deep));
  const down = Math.ceil(total / across);
  const came = shuffled(across * down);
  const astray = (n: number) => (((n * 48271 + 11) % 1009) / 1009 - 0.5) * 1.2;
  const blocks: Block[] = [];
  const marks: Record<string, Vec3> = {};
  const reach: Vec3[] = [];
  let i = 0;
  parts.forEach((part, p) => {
    const left = p * APART - wide / 2;
    // Each layer fills up in an order of its own.
    const order = Array.from({ length: 4 }, (_, n) => shuffled(LAYER, p * 4 + n + 3));
    for (let k = 0; k < part.count; k++, i++) {
      const layer = Math.floor(k / LAYER);
      // A handful lies in a row at the front.
      const cell = part.count <= SIDE ? k : order[layer % order.length][k % LAYER];
      const x = left + ((cell % SIDE) + 0.5) * STEP;
      const z = FOOTING / 2 - (Math.floor(cell / SIDE) + 0.5) * STEP;
      const [column, row] = [came[i] % across, Math.floor(came[i] / across)];
      const from = [((column + 0.5 + astray(i)) / across - 0.5) * floor.wide, ((row + 0.5 + astray(i + 500)) / down - 0.5) * floor.deep];
      blocks.push({
        at: [x, layer * RISE, z],
        size: [STEP * 0.8, RISE * 0.8, STEP * 0.8],
        turn: from[0] - x,
        lean: from[1] - z,
        ...LOOK[part.key],
        order: (k + 0.5) / part.count,
        place: p,
      });
    }
    marks[part.key] = [left, 0, FOOTING / 2];
    const high = Math.ceil(part.count / LAYER) * RISE;
    reach.push([left, 0, FOOTING / 2], [left + FOOTING, 0, FOOTING / 2], [left, high, 0], [left + FOOTING, high, 0]);
  });
  return build(blocks, reach, marks);
}
