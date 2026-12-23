import type { Vec3 } from "./camera";
import { type Block, CORAL, ICE, type Piece, build } from "./pieces";

/**
 * One import run of aiwizard on the floor before its screen: a tile for
 * every tool it found, at first in the order they came, then each at home
 * with its own outcome. A tile carries how far off it starts in place of
 * its turn and lean, which it has no use for (SOLID_VS in
 * components/skyline/shaders.ts moves it).
 */

export type Outcome = { key: string; count: number };

/** World units from one tile to the next. */
export const STEP = 0.27;

/** The tiles set off one after the other from the left: the last one this much of a tile's own way after the first. */
export const SPREAD = 0.8;

/** Of the tiles that live between `from` and `to` (0..1 across the field), the share that is home once the heap is sorted this far (0..1). Below 0 none is. */
export const landed = (sorted: number, from: number, to: number) => (sorted * (1 + SPREAD) - 1 - from * SPREAD) / ((to - from) * SPREAD);

const SLATE: Vec3 = [0.44, 0.54, 0.68];
/**
 * What was published stands up, white like a page: the accent is for days
 * and tests. The rest lies where it fell, and what the run had no room for
 * is only outlined.
 */
const LOOK: Record<string, Pick<Block, "ink" | "light" | "solid"> & { up: number }> = {
  published: { ink: ICE, light: 0.5, solid: 0.5, up: 0.34 },
  copied: { ink: CORAL, light: 1.1, solid: 1, up: 0.4 },
  empty: { ink: [0.5, 0.68, 0.9], light: 0.62, solid: 1, up: 0.12 },
  known: { ink: SLATE, light: 0.55, solid: 1, up: 0.08 },
  later: { ink: SLATE, light: 0.7, solid: 0, up: 0.08 },
};

/** The same order every time: a shuffle of 0 to n - 1. */
export function shuffled(n: number, seed = 7): number[] {
  const list = Array.from({ length: n }, (_, i) => i);
  let s = seed;
  for (let i = n - 1; i > 0; i--) {
    s = (s * 48271) % 2147483647;
    const j = s % (i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/** Where each outcome's block starts, and how many columns it takes, `rows` deep. `gap` is the room after it. */
export function shelves(parts: readonly Outcome[], rows: number, gap: (columns: number) => number): Array<{ left: number; columns: number }> {
  let left = 0;
  return parts.map(({ count }) => {
    const columns = Math.ceil(count / rows);
    const at = { left, columns };
    left += columns * STEP + gap(columns);
    return at;
  });
}

/** `rows` deep. A narrow outcome gets `room` after it for its words, the others half as much. */
export function importField(parts: readonly Outcome[], { rows, room }: { rows: number; room: number }): Piece {
  const total = parts.reduce((n, p) => n + p.count, 0);
  const homes = shelves(parts, rows, (columns) => (columns < 5 ? room : room / 2));
  const last = homes[homes.length - 1];
  const [wide, deep] = [last.left + last.columns * STEP, rows * STEP];
  // As they come, they lie strewn over the same floor.
  const across = Math.ceil(total / rows);
  const came = shuffled(across * rows);
  const astray = (n: number) => (((n * 48271 + 11) % 1009) / 1009 - 0.5) * 1.5;
  const blocks: Block[] = [];
  const marks: Record<string, Vec3> = {};
  let i = 0;
  parts.forEach((part, p) => {
    const { left, columns } = homes[p];
    const { up, ...paint } = LOOK[part.key];
    for (let k = 0; k < part.count; k++, i++) {
      const x = left + (Math.floor(k / rows) + 0.5) * STEP - wide / 2;
      // From the near edge back, so that is the straight one.
      const z = deep / 2 - ((k % rows) + 0.5) * STEP;
      const [column, row] = [Math.floor(came[i] / rows), came[i] % rows];
      const from = [((column + 0.5 + astray(i)) / across - 0.5) * wide, (row + 0.5 + astray(i + 500)) * STEP - deep / 2];
      blocks.push({ at: [x, 0, z], size: [STEP * 0.78, up, STEP * 0.78], turn: from[0] - x, lean: from[1] - z, ...paint, order: (x + wide / 2) / wide, place: p });
    }
    marks[part.key] = [left - wide / 2, 0, deep / 2];
    marks[`${part.key}-end`] = [left + columns * STEP - wide / 2, 0, deep / 2];
  });
  const [x, z] = [wide / 2, deep / 2];
  return build(blocks, [-x, x].flatMap((a) => [-z, z].map((b): Vec3 => [a, 0, b])), marks);
}
