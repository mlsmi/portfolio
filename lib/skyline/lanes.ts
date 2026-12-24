import type { Vec3 } from "./camera";
import { type Block, CYAN, type Piece, build } from "./pieces";

/** What the lanes are for, by the part of the piece that moves with them. */
export const PART = { deck: 0, quick: 1, slow: 2 } as const;

/** From the middle between the two to the middle of either, and how wide each is. */
const OFF = 0.56;
const WIDE = 0.86;
/** How high a deck lies over the wet floor. */
const DECK = 0.14;

/** The jobs on each: how long they are, how wide and high, and from the one to the next. */
const JOBS = {
  quick: { long: 0.4, wide: 0.4, high: 0.4, every: 1.02 },
  slow: { long: 3.5, wide: 0.5, high: 0.46, every: 5.3 },
} as const;

export type LanesPiece = Piece & {
  /** How long they are; the shader takes it, to let a job come out at the one end and go in at the other. */
  long: number;
};

const PALE: Vec3 = [0.62, 0.85, 0.97];

/**
 * The two cron lanes of the companion generator, as they are in the code:
 * what is quickly made on the one, video on the other, so neither waits
 * for the other. They run over the floor from the wheel to the product
 * they are for, along -x; the quick one is the further one. A diagram: how
 * long the jobs are is not measured.
 */
export function lanesPiece(long: number): LanesPiece {
  const blocks: Block[] = [];
  const lay = (part: 1 | 2, z: number, job: (typeof JOBS)[keyof typeof JOBS], ink: Vec3, light: number) => {
    // The deck in pieces, so that it is laid from the wheel on.
    const pieces = Math.round(long / 0.9);
    const each = long / pieces;
    for (let i = 0; i < pieces; i++) {
      const at = -(i + 0.5) * each;
      const order = i / pieces;
      blocks.push({ at: [at, 0, z], size: [each - 0.05, DECK, WIDE], ink: CYAN, light: 0.2, solid: 0, order, part: PART.deck });
    }
    for (const side of [-1, 1]) {
      blocks.push({ at: [-long / 2, DECK, z + (side * WIDE) / 2], size: [long, 0.03, 0.035], ink: CYAN, light: 0.85, solid: 1, order: 0.3, part: PART.deck });
    }
    // As many as keep that far apart when the last one follows the first.
    const count = Math.max(1, Math.round((long + job.long) / job.every));
    for (let i = 0; i < count; i++) {
      blocks.push({ at: [0, DECK + 0.05, z], size: [job.long, job.high, job.wide], ink, light, solid: 0.72, order: 0, place: i / count, part });
    }
  };
  lay(PART.quick, -OFF, JOBS.quick, CYAN, 1);
  lay(PART.slow, OFF, JOBS.slow, PALE, 0.74);
  // What has to be seen of them: where they begin, and past the wheel.
  const reach: Vec3[] = [-long * 0.7, 0].flatMap((x) => [-OFF - WIDE / 2, OFF + WIDE / 2].map((z): Vec3 => [x, 0, z]));
  return { ...build(blocks, reach, {}), long };
}
