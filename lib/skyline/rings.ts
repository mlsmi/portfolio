import type { Vec3 } from "./camera";
import { shuffled } from "./import-field";
import { type Block, ICE, type Piece, build } from "./pieces";

/**
 * AirdropStop's review: a slab for every draft an AI wrote, standing in
 * rings round the light of the one that reads them all. Where it finds a
 * fault the slab falls over; on its next way round those that were put
 * right get up again, and the ones that were held back stay down
 * (SOLID_VS in components/skyline/shaders.ts). Which slab is which is only
 * drawn; how many of each there are is not.
 */

/** What became of a draft, as the shader counts them. */
export const FATES = ["clean", "fixed", "held"] as const;
export type Review = Record<(typeof FATES)[number], number>;

const SLATE: Vec3 = [0.55, 0.7, 0.8];
/** The light, and how many lines of it trail behind the first. */
const TRAIL = 16;

/** How high they stand. The lamp in the middle is three times that. */
export const TALL = 0.62;
/** How many stand in each ring, all of them about as far apart. */
export function seats(total: number, radii: number[]): number[] {
  const round = radii.reduce((sum, r) => sum + r, 0);
  let left = total;
  let reach = round;
  return radii.map((r) => {
    const n = Math.round((left * r) / reach);
    left -= n;
    reach -= r;
    return n;
  });
}

/** `inner` is the radius of the first ring, `step` from one to the next. */
export function reviewRings(review: Review, { rings, inner, step }: { rings: number; inner: number; step: number }): Piece {
  const total = FATES.reduce((n, fate) => n + review[fate], 0);
  const radii = Array.from({ length: rings }, (_, i) => inner + i * step);
  const outer = radii[rings - 1];
  // Drawn by lot, the same way every time.
  const lot = shuffled(total, 11);
  const fate = (i: number) => (lot[i] < review.clean ? 0 : lot[i] < review.clean + review.fixed ? 1 : 2);
  const blocks: Block[] = [];
  let i = 0;
  seats(total, radii).forEach((n, ring) => {
    const wide = ((2 * Math.PI * radii[ring]) / n) * 0.74;
    for (let k = 0; k < n; k++, i++) {
      // Every second ring stands in the gaps of the last.
      const at = (k + (ring % 2 ? 0.5 : 0)) / n;
      const angle = at * 2 * Math.PI;
      blocks.push({
        at: [Math.cos(angle) * radii[ring], 0, -Math.sin(angle) * radii[ring]],
        size: [0.07, TALL, wide],
        turn: angle,
        ink: SLATE,
        light: 0.9,
        solid: 0.62,
        order: at,
        place: fate(i),
      });
    }
  });
  // The light turns with everything of part 1; its place is how far behind the first line, in radians.
  const long = outer + 0.5 - 0.35;
  for (let k = 0; k < TRAIL; k++) {
    const fades = (1 - k / TRAIL) ** 2;
    blocks.push({ at: [0.35 + long / 2, 0.01, 0], size: [long, 0.012, k ? 0.035 : 0.07], ink: ICE, light: k ? 0.5 * fades : 1.3, solid: 1, place: k * 0.03, part: 1 });
  }
  blocks.push({ at: [0, 0, 0], size: [0.5, 0.16, 0.5], ink: ICE, light: 0.6, solid: 0, part: 2 });
  blocks.push({ at: [0, 0.16, 0], size: [0.09, 1.7, 0.09], ink: ICE, light: 0.5, solid: 1, part: 2 });
  blocks.push({ at: [0, 1.86, 0], size: [0.3, 0.3, 0.3], turn: Math.PI / 4, ink: ICE, light: 1.4, solid: 1, part: 2 });

  // One that has fallen over lies outside its ring.
  const edge = outer + TALL + 0.1;
  const round = Array.from({ length: 32 }, (_, k): Vec3 => [Math.cos((k / 8) * Math.PI) * edge, k < 16 ? 0 : TALL, Math.sin((k / 8) * Math.PI) * edge]);
  return build(blocks, [...round, [0, 2.2, 0]], { lamp: [0, 2.3, 0] });
}
