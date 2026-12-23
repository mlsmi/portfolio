import type { Vec3 } from "./camera";
import { type Block, CYAN, type Piece, between, build } from "./pieces";

/**
 * AI Angels as a building over its own chat: a lit window for every
 * companion, and between the two a sign the reply is written on, word by
 * word. Two models stand beside it, one writes, and every word passes the
 * safety classifier on its way (lib/failover.ts has the state, SOLID_VS in
 * components/skyline/shaders.ts reads it).
 */

/** What moves with what: the building, the wires, the words. */
export const PART = { house: 0, wire: 1, word: 2 } as const;
/** How a wire says where it is: twice which one it is, plus how far along (0..1). The last, past the classifier, both share. */
export const WIRE = { a: 0, b: 2, shared: 4 } as const;
/** The models themselves, and the classifier. */
export const POST = { a: 10, b: 11, check: 12 } as const;
/** The classifier's label stands on a line this long, so that the three go up like stairs. */
export const LEVEL = 4.7;
/** The share of a word's way that lies before the classifier. */
const CHECK = 0.78;

const FLOOR = 0.42;
/** The building stands this far behind the screen. */
const BEHIND = 0.25;
const ROWS = 3;
const LINE = 0.36;

/** Windows to a floor, on the front and on the side: whatever leaves the top floor fullest. */
export function floorPlan(count: number): { front: number; side: number; floors: number } {
  const plans = [18, 19, 20, 21].flatMap((front) => [7, 8, 9].map((side) => ({ front, side, floors: Math.ceil(count / (front + side)) })));
  const empty = ({ front, side, floors }: { front: number; side: number; floors: number }) => (front + side) * floors - count;
  return plans.reduce((best, plan) => (empty(plan) < empty(best) ? plan : best));
}

/** The reply's words in lines of equal number, as [left, length] of the sign's width. */
export function lines(words: readonly number[], rows: number): Array<Array<[number, number]>> {
  const each = Math.ceil(words.length / rows);
  const gap = 1.3;
  const list = Array.from({ length: rows }, (_, r) => words.slice(r * each, r * each + each));
  const longest = Math.max(...list.map((row) => row.reduce((n, w) => n + w + gap, -gap)));
  return list.map((row) => {
    let x = 0;
    return row.map((w): [number, number] => {
      const at: [number, number] = [x / longest, w / longest];
      x += w + gap;
      return at;
    });
  });
}

/** `width` and `sill` are the screen's: how wide it is, and how high over the floor its upper edge. */
export function replyTower({ count, width, sill, words }: { count: number; width: number; sill: number; words: readonly number[] }): Piece {
  const { front, side, floors } = floorPlan(count);
  const blocks: Block[] = [];
  const pitch = (width + 0.2) / front;
  const [wide, deep] = [front * pitch, side * pitch];
  const sign = sill + 0.4;
  const base = sign + ROWS * LINE + 0.24;
  const tall = base + floors * FLOOR + 0.2;
  const face = -BEHIND;

  // The building behind the screen, dark but for its edges.
  blocks.push({ at: [0, 0, face - deep / 2], size: [wide + 0.16, tall, deep], ink: CYAN, light: 0.42 });
  for (let i = 0; i < count; i++) {
    const floor = Math.floor(i / (front + side));
    const at = i % (front + side);
    const up = base + floor * FLOOR + 0.09;
    const pane = { ink: CYAN, solid: 1, order: (floor + 1) / floors, place: i };
    if (at < front) blocks.push({ at: [(at + 0.5) * pitch - wide / 2, up, face + 0.02], size: [pitch * 0.58, FLOOR * 0.56, 0.05], ...pane, light: 0.62 });
    else blocks.push({ at: [wide / 2 + 0.09, up, face - (at - front + 0.5) * pitch], size: [0.05, FLOOR * 0.56, pitch * 0.58], ...pane, light: 0.5 });
  }

  // The sign: every word of the reply, dark until it has arrived.
  let k = 0;
  lines(words, ROWS).forEach((row, r) =>
    row.forEach(([left, long]) => {
      const x = (left + long / 2 - 0.5) * width;
      blocks.push({ at: [x, sign + (ROWS - 1 - r) * LINE, face + 0.05], size: [long * width, LINE * 0.56, 0.12], ink: CYAN, light: 1.25, solid: 1, order: 0.4, place: k++, part: PART.word });
    }),
  );

  // The two that can write it, each at the end of its wire.
  const middle = sign + (ROWS * LINE) / 2 - 0.08;
  const check: Vec3 = [-wide / 2 - 1.3, middle, 0.5];
  const posts: Record<"a" | "b", Vec3> = { a: [-wide / 2 - 3.7, middle + 3.4, -1.4], b: [-wide / 2 - 3.1, middle - 1.5, 2.1] };
  const wire = (from: Vec3, to: Vec3, which: number, [first, last]: [number, number], sag: number) => {
    const steps = Math.max(6, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]) / 0.15));
    const point = (t: number): Vec3 => {
      const [x, y, z] = between(from, to, t);
      return [x, y - Math.sin(Math.PI * t) * sag, z];
    };
    for (let i = 0; i < steps; i++) {
      const [a, b] = [point(i / steps), point((i + 1) / steps)];
      const flat = Math.hypot(b[0] - a[0], b[2] - a[2]);
      const along = first + ((i + 0.5) / steps) * (last - first);
      blocks.push({
        at: between(a, b, 0.5),
        size: [Math.hypot(flat, b[1] - a[1]) * 1.06, 0.08, 0.08],
        turn: Math.atan2(-(b[2] - a[2]), b[0] - a[0]),
        lean: Math.atan2(b[1] - a[1], flat),
        ink: CYAN,
        light: 1,
        solid: 1,
        order: along,
        place: which + along * 0.999,
        part: PART.wire,
      });
    }
  };
  for (const key of ["a", "b"] as const) {
    const [x, y, z] = posts[key];
    const rest = { ink: CYAN, order: 0, place: POST[key], part: PART.wire };
    blocks.push({ at: [x, 0, z], size: [0.8, y - 0.2, 0.8], light: 0.8, ...rest });
    blocks.push({ at: [x, y - 0.2, z], size: [0.8, 0.42, 0.8], light: 1.3, solid: 1, ...rest });
    wire([x + 0.4, y, z], check, WIRE[key], [0, CHECK], key === "a" ? 0.5 : -0.35);
  }
  wire(check, [-width / 2 - 0.1, middle, face + 0.1], WIRE.shared, [CHECK, 1], 0);
  // The classifier: a frame every word has to pass through.
  const half = 0.6;
  const frame = { ink: CYAN, light: 1, solid: 1, order: 0.5, place: POST.check, part: PART.wire };
  for (const s of [-1, 1]) {
    blocks.push({ at: [check[0], check[1] - half, check[2] + s * half], size: [0.1, half * 2, 0.1], ...frame });
    blocks.push({ at: [check[0], check[1] + s * half - 0.05, check[2]], size: [0.1, 0.1, half * 2 + 0.1], ...frame });
  }

  const [left, right, far] = [posts.a[0] - 0.4, wide / 2 + 0.2, face - deep];
  return build(
    blocks,
    [
      // Over the corner there is a line of words.
      [-wide / 2, tall + 1.7, face],
      [right, tall, face],
      [right, tall, far],
      [right, 0, 0],
      [left, 0, posts.a[2]],
      [left, posts.a[1] + 0.8, posts.a[2]],
      [posts.b[0] - 0.4, 0, posts.b[2] + 0.4],
    ],
    {
      a: [posts.a[0], posts.a[1] + 0.22, posts.a[2]],
      b: [posts.b[0], posts.b[1] + 0.22, posts.b[2]],
      // Over the first model's label, on a line down to the frame (tower:check in app/styles/scene.css).
      check: [check[0], check[1] + half + LEVEL, check[2]],
      top: [-wide / 2, tall, face],
    },
  );
}
