import type { Vec3 } from "./camera";
import { type Block, CYAN, type Piece, between, build } from "./pieces";
import { PART } from "./reply-tower";

/** From one line to the next, and how long a piece of one is. */
export const APART = 0.125;
const PIECE = 0.2;

/** The way of a line `off` behind the first: straight over the floor, with a step to the side half way, like a trace on a board. */
export function trace([fx, fz]: [number, number], [tx, tz]: [number, number], off: number): Vec3[] {
  const side = Math.sign(tx - fx);
  const step = Math.abs(tz - fz);
  const back = Math.sign(tz - fz) || 1;
  // Cut like this, all of them stay the same distance apart through it.
  const bend = (fx + tx) / 2 - (side * step) / 2 + side * back * off * (Math.SQRT2 - 1);
  return [
    [fx, 0, fz - off],
    [bend, 0, fz - off],
    [bend + side * step, 0, tz - off],
    [tx, 0, tz - off],
  ];
}

/**
 * What the admin runs: a line for each of its pipelines, over the floor
 * from its wheel to the product it is for. Read like the wires of the
 * reply (reply-tower.ts), so lights can travel along them.
 */
export function cablePiece(from: [number, number], to: [number, number], count: number): Piece {
  const blocks: Block[] = [];
  for (let n = 0; n < count; n++) {
    const way = trace(from, to, n * APART);
    const legs = way.slice(1).map((end, i) => ({ start: way[i], end, long: Math.hypot(end[0] - way[i][0], end[2] - way[i][2]) }));
    const all = legs.reduce((sum, leg) => sum + leg.long, 0);
    let gone = 0;
    for (const { start, end, long } of legs) {
      const steps = Math.max(1, Math.round(long / PIECE));
      for (let i = 0; i < steps; i++) {
        const along = (gone + ((i + 0.5) / steps) * long) / all;
        blocks.push({
          at: between(start, end, (i + 0.5) / steps),
          size: [(long / steps) * 1.04, 0.03, 0.04],
          turn: Math.atan2(-(end[2] - start[2]), end[0] - start[0]),
          ink: CYAN,
          light: 0.72,
          solid: 1,
          order: along,
          // Each somewhere else on its way, so the lights on them do not march in step.
          place: ((along + n * 0.381966) % 1) * 0.999,
          part: PART.wire,
        });
      }
      gone += long;
    }
  }
  return build(blocks, [], {});
}
