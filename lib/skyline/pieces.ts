import type { Vec3 } from "./camera";

/**
 * The set pieces: a product's own data built out of blocks of light and
 * standing in the city next to its screen. Pure and unit tested;
 * components/skyline/renderer.ts draws them, scenes.ts frames them. Most
 * have a file of their own beside this one.
 */

/** One block. It stands on its foot, and grows from there. */
export type Block = {
  /** The middle of its foot. */
  at: Vec3;
  /** Along, up, across. */
  size: Vec3;
  /** Radians it is turned to the right. */
  turn?: number;
  /** Radians its near side leans to the left. */
  lean?: number;
  ink: Vec3;
  light: number;
  /** 0 only its edges shine, 1 all of it does. */
  solid?: number;
  /** When it goes up, 0 first to 1 last. */
  order?: number;
  /** Its place in whatever is read off the piece, or -1. */
  place?: number;
  /** Which of the piece's parts it moves with, 0 to 3. */
  part?: number;
};

export type Piece = {
  /** STRIDE floats a block, in the order the shader takes them. */
  data: Float32Array;
  count: number;
  /** What a view of it has to hold, in the piece's own space. */
  reach: Vec3[];
  /** Places the page hangs words on. */
  marks: Record<string, Vec3>;
};

export const STRIDE = 16;

/** The page's accent, what it has refused, and the green and red of Alien Goats' own picture. */
export const CYAN: Vec3 = [0.404, 0.878, 0.957];
export const ICE: Vec3 = [0.86, 0.97, 1];
export const CORAL: Vec3 = [0.949, 0.443, 0.514];
const GREEN: Vec3 = [0.16, 0.86, 0.42];
const LIME: Vec3 = [0.62, 1, 0.66];
const RED: Vec3 = [1, 0.33, 0.24];

export function build(blocks: Block[], reach: Vec3[], marks: Record<string, Vec3>): Piece {
  const data = new Float32Array(blocks.length * STRIDE);
  blocks.forEach((b, i) => {
    data.set([...b.at, b.turn ?? 0, ...b.size, b.lean ?? 0, ...b.ink, b.light, b.order ?? 0, b.place ?? -1, b.part ?? 0, b.solid ?? 0], i * STRIDE);
  });
  return { data, count: blocks.length, reach, marks };
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const between = (a: Vec3, b: Vec3, t: number): Vec3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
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

/** In fours, fives or threes, as the data files keep them. */
export function groups(list: number[], size: number): number[][] {
  return Array.from({ length: Math.floor(list.length / size) }, (_, i) => list.slice(i * size, i * size + size));
}

// ---- the run ----

export type RunPath = { step: number; run: number[]; copyFrom: number; copy: number[]; gates: number[] };

/** A path stored as its first point and the steps from there, in tenths of a metre. */
export function unpackPath(steps: number[]): Vec3[] {
  const at: Vec3 = [0, 0, 0];
  return groups(steps, 3).map((step) => {
    for (let c = 0; c < 3; c++) at[c] += step[c] / 10;
    return [...at] as Vec3;
  });
}

/** Somewhere along a path of evenly spaced points. */
export function along(path: Vec3[], t: number): Vec3 {
  const at = Math.min(path.length - 1, Math.max(0, t));
  const i = Math.min(path.length - 2, Math.floor(at));
  return between(path[i], path[i + 1], at - i);
}

export type RoadPiece = Piece & {
  /** Where the rover is, and its heading, at a share of the way through (0..1). */
  rover: (share: number) => [number, number, number, number];
};

/**
 * A real run of Mars Rally as a road of light: the line it drove, a bar
 * for every second the server compares, an arch for every gate of the
 * stage, which goes up as the rover comes to it (part 3; the last one
 * waits there), and in coral where the run ends up with one steering byte
 * changed. `metres` go to one unit; heights count `lift` times. The run
 * lies from left to right, or `upright` from the near end to the far one.
 */
export function roadPiece(path: RunPath, seconds: number, { metres, lift, upright }: { metres: number; lift: number; upright: boolean }): RoadPiece {
  const raw = unpackPath(path.run);
  const copy = unpackPath(path.copy);
  const span = (c: number) => [Math.min(...raw.map((p) => p[c])), Math.max(...raw.map((p) => p[c]))];
  const [x, y, z] = [span(0), span(1), span(2)];
  const place = (p: Vec3): Vec3 => {
    const right = (p[0] - (x[0] + x[1]) / 2) / metres;
    const near = (p[2] - (z[0] + z[1]) / 2) / metres;
    const up = 0.3 + ((p[1] - y[0]) / metres) * lift;
    return upright ? [right, up, near] : [-near, up, right];
  };
  const road = raw.map(place);
  const ghost = copy.map(place);
  const blocks: Block[] = [];
  const last = road.length - 1;

  const ribbon = (line: Vec3[], paint: (i: number) => Partial<Block> & Pick<Block, "ink" | "light">, width: number, raise = 0) => {
    for (let i = 0; i + 1 < line.length; i++) {
      const [a, b] = [line[i], line[i + 1]];
      const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const flat = Math.hypot(dx, dz);
      const long = Math.hypot(flat, dy);
      if (long < 1e-4) continue;
      const mid = between(a, b, 0.5);
      blocks.push({ at: [mid[0], mid[1] + raise, mid[2]], size: [long * 1.08, 0.05, width], turn: Math.atan2(-dz, dx), lean: Math.atan2(dy, flat), ...paint(i) });
    }
  };
  const heading = (line: Vec3[], at: number) => {
    const i = Math.min(line.length - 2, Math.max(0, Math.floor(at)));
    return Math.atan2(-(line[i + 1][2] - line[i][2]), line[i + 1][0] - line[i][0]);
  };

  ribbon(road, (i) => ({ ink: CYAN, light: 0.95, solid: 0.7, order: i / last, place: i / last }), 0.3);
  // One bar for every second the server checks.
  const perSecond = 60 / path.step;
  for (let s = 1; s * perSecond <= last; s++) {
    const at = s * perSecond;
    blocks.push({ at: along(road, at), size: [0.05, 0.08, 0.84], turn: heading(road, at), ink: ICE, light: 0.5, solid: 1, order: at / last, place: at / last });
    // Every fourth stands on the floor, so the climbs can be read.
    const [px, py, pz] = along(road, at);
    if (s % 4 === 0) blocks.push({ at: [px, 0, pz], size: [0.03, py, 0.03], ink: CYAN, light: 0.3, solid: 1, order: at / last, place: at / last });
  }
  // The stage's own gates.
  const gates = groups(path.gates, 2).map(([gx, gz]) => {
    let near = 0;
    raw.forEach((p, i) => {
      if (Math.hypot(p[0] - gx / 10, p[2] - gz / 10) < Math.hypot(raw[near][0] - gx / 10, raw[near][2] - gz / 10)) near = i;
    });
    return near;
  });
  const goal = Math.max(...gates);
  new Set(gates).forEach((i) => {
    const [px, py, pz] = road[i];
    const turn = heading(road, i);
    const gate = { turn, ink: ICE, solid: 1, order: i / last, place: i === goal ? 1 : i / last, part: 3 };
    for (const side of [-1, 1]) {
      const off = 0.7 * side;
      blocks.push({ at: [px + Math.sin(turn) * off, 0, pz + Math.cos(turn) * off], size: [0.07, py + 1.15, 0.07], light: 0.5, ...gate });
    }
    blocks.push({ at: [px, py + 1.08, pz], size: [0.07, 0.09, 1.47], light: 0.7, ...gate });
  });
  // The changed copy, from the byte on.
  const from = path.copyFrom / path.step;
  ribbon(ghost, (i) => ({ ink: CORAL, light: 1.25, solid: 0.9, order: i / (ghost.length - 1), place: (from + i) / last, part: 1 }), 0.26, 0.09);
  // The rover, at the origin: Frame.pieces.head carries it along.
  blocks.push({ at: [0, 0.08, 0], size: [0.72, 0.2, 0.46], ink: ICE, light: 1.5, solid: 1, part: 2 });
  blocks.push({ at: [-0.05, 0.28, 0], size: [0.34, 0.15, 0.36], ink: ICE, light: 1.1, solid: 1, part: 2 });

  const every = (line: Vec3[]) => line.filter((_, i) => i % 9 === 0 || i === line.length - 1);
  return {
    ...build(blocks, [...every(road), ...every(ghost)].flatMap(([px, py, pz]): Vec3[] => [[px, 0, pz], [px, py + 0.4, pz]]), {
      start: road[0],
      finish: road[last],
      goal: [road[goal][0], road[goal][1] + 1.2, road[goal][2]],
      refused: along(road, 31 * perSecond),
      lost: ghost[ghost.length - 1],
    }),
    rover: (share) => {
      const at = share * (seconds * perSecond);
      const p = along(road, at);
      // Look a little ahead, so it turns into its corners.
      const ahead = along(road, Math.min(last, at + 1.2));
      const back = along(road, Math.max(0, at - 0.6));
      return [p[0], p[1], p[2], Math.atan2(-(ahead[2] - back[2]), ahead[0] - back[0])];
    },
  };
}

// ---- the wheel ----

/** From the hub out: [inner, outer] of each ring. */
const RINGS = [
  [3.12, 3.72],
  [2.38, 2.92],
  [1.66, 2.2],
];
/** The hub's height over the foot of the piece. */
export const HUB = 3.72;

/**
 * The AI Angels admin at its real size: a standing wheel with one block
 * for every API route, page and cron pipeline, a ring each. It stands
 * where the other products have their screens.
 */
export function wheelPiece({ routes, pages, crons }: { routes: number; pages: number; crons: number }): Piece {
  const blocks: Block[] = [];
  [routes, pages, crons].forEach((count, part) => {
    const [inner, outer] = RINGS[part];
    const step = (Math.PI * 2) / count;
    const wide = 2 * inner * Math.sin((step * [0.56, 0.74, 0.88][part]) / 2);
    for (let i = 0; i < count; i++) {
      const angle = (i + 0.5) * step;
      blocks.push({
        at: [Math.sin(angle) * inner, Math.cos(angle) * inner, 0],
        size: [wide, outer - inner, [0.34, 0.5, 0.66][part]],
        lean: -angle,
        ink: CYAN,
        light: [0.62, 0.72, 0.9][part],
        solid: [0.8, 0.5, 0.3][part],
        order: i / count,
        place: i / count,
        part,
      });
    }
  });
  const reach = Array.from({ length: 16 }, (_, i): Vec3 => [Math.sin((i / 8) * Math.PI) * HUB, Math.cos((i / 8) * Math.PI) * HUB, 0]);
  return build(blocks, reach, { hub: [0, 0, 0] });
}

// ---- the valley ----

export type Valley = {
  size: number;
  land: number[];
  coast: number[];
  roads: number[];
  bridges: number[];
  buildings: number[];
  trees: number[];
  enemies: number[];
};

/** World units a tile. */
export const TILE = 0.112;
const GROUND = 1.1;
/** How high a boss's beam goes. */
const BEAM = 19;

/**
 * Alien Goats' game world as a model: the same map its server and its
 * players use, land out of the wet floor, every building at its height in
 * the game, and a light for every enemy, brighter the stronger it is. The
 * three bosses send up a beam.
 */
export function valleyPiece(map: Valley, levels: number[], spawn: readonly number[], homes: ReadonlyArray<readonly [number, number]> = []): Piece {
  const half = map.size / 2;
  const top = Math.max(...levels);
  const blocks: Block[] = [];
  /** Tiles to units; a block from its corner to its middle. */
  const put = (x: number, y: number, w: number, d: number, from: number, up: number, rest: Omit<Block, "at" | "size" | "order">) => {
    const at: Vec3 = [(x + w / 2 - half) * TILE, from * TILE, (y + d / 2 - half) * TILE];
    // It rises outward from where a new player starts.
    const far = Math.hypot(x + w / 2 - spawn[0], y + d / 2 - spawn[1]) / (map.size * 0.95);
    blocks.push({ at, size: [w * TILE, up * TILE, d * TILE], order: Math.min(1, far), ...rest });
  };
  const line = { ink: GREEN, light: 0.8, solid: 1 };
  for (const [x, y, w, h] of groups(map.land, 4)) put(x, y, w, h, 0, GROUND, { ink: GREEN, light: 0, solid: 1 });
  for (const [x, y, long, down] of groups(map.coast, 4)) put(x - (down ? 0.14 : 0), y - (down ? 0 : 0.14), down ? 0.28 : long, down ? long : 0.28, GROUND, 0.16, line);
  for (const [x, y, w, h] of groups(map.roads, 4)) put(x + 0.3, y + 0.3, w - 0.6, h - 0.6, GROUND, 0.07, { ink: GREEN, light: 0.2, solid: 1 });
  for (const [x, y, w, h] of groups(map.bridges, 4)) put(x, y, w, h, GROUND, 0.3, { ink: RED, light: 0.6, solid: 0.35 });
  // The Golden Gate's two towers.
  for (const y of [8.4, 18.2]) for (const x of [17.7, 20.7]) put(x, y, 0.6, 0.6, GROUND, 7.5, { ink: RED, light: 0.85, solid: 0.8 });
  for (const [x, y, w, h, tenths] of groups(map.buildings, 5)) put(x + 0.12, y + 0.12, w - 0.24, h - 0.24, GROUND, (tenths / 10) * 1.7, { ink: LIME, light: 0.4, solid: 0.06 });
  for (const [x, y, tall] of groups(map.trees, 3)) put(x + 0.2, y + 0.2, 0.6, 0.6, GROUND, tall ? 3.4 : 2.1, { ink: GREEN, light: 0.34, solid: 0.6 });
  for (const [x, y, kind] of groups(map.enemies, 3)) {
    const strength = levels[kind] / top;
    const boss = kind === levels.length - 1;
    const size = boss ? 1.7 : 0.8 + strength * 0.5;
    put(x + 0.5 - size / 2, y + 0.5 - size / 2, size, size, GROUND + 0.5, size, { ink: boss ? RED : strength > 0.5 ? ICE : LIME, light: 0.5 + strength * 1.1, solid: 1, place: kind, part: 1 });
    if (boss) put(x + 0.3, y + 0.3, 0.4, 0.4, GROUND, BEAM, { ink: RED, light: 0.75, solid: 1, place: kind, part: 1 });
  }
  // Where everyone begins.
  put(spawn[0] + 0.25, spawn[1] + 0.25, 0.5, 0.5, GROUND, 17, { ink: ICE, light: 0.9, solid: 1, part: 2 });

  const edge = half * TILE;
  const spot = (x: number, y: number, up: number): Vec3 => [(x - half) * TILE, up * TILE, (y - half) * TILE];
  return build(
    blocks,
    [-1, 1].flatMap((i) => [-1, 1].flatMap((j): Vec3[] => [[i * edge, 0, j * edge], [i * edge, 0.4, j * edge]])),
    {
      start: spot(spawn[0] + 0.5, spawn[1] + 0.5, GROUND + 17),
      bridge: spot(19.5, 13, GROUND + 9),
      alcatraz: spot(89.5, 11.5, GROUND + BEAM),
      loop: spot(108.5, 108.5, GROUND + BEAM),
      soma: spot(58, 31, GROUND + 7),
      data: spot(20.5, 104, GROUND + 5),
      stanford: spot(42, 72, GROUND + 5),
      ...Object.fromEntries(homes.map(([x, y], kind) => [`home${kind}`, spot(x + 0.5, y + 0.5, GROUND + 3)])),
    },
  );
}

// ---- the plot ----

/**
 * Tomorrow's place at the end of the city: an outline on the floor, and in
 * it the tower that goes up when somebody writes (lib/plot.ts). `tall` is
 * the best day so far, which is as high as it can get.
 */
export function plotPiece(tall: number, thread = tall): Piece {
  const side = 1.5;
  const blocks: Block[] = [];
  for (const way of [-1, 1]) {
    blocks.push({ at: [0, 0, (way * side) / 2], size: [side + 0.07, 0.07, 0.07], ink: ICE, light: 1.1, solid: 1 });
    blocks.push({ at: [(way * side) / 2, 0, 0], size: [0.07, 0.07, side + 0.07], ink: ICE, light: 1.1, solid: 1 });
  }
  // A thread of light says where it will stand.
  blocks.push({ at: [0, 0, 0], size: [0.045, thread, 0.045], ink: CYAN, light: 0.34, solid: 1 });
  blocks.push({ at: [0, 0, 0], size: [1, tall, 1], ink: CYAN, light: 1, solid: 0.55, part: 1 });
  return build(blocks, [[-side / 2, 0, 0], [side / 2, tall, 0]], { top: [0, tall, 0], foot: [0, 0, side / 2] });
}
