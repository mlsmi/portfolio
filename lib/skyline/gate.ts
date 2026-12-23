import { type Box, type Pose, type Shot, type Vec3, shot, sight } from "./camera";

/**
 * The gate: every test and check as one square of a plane of light that
 * hangs over the city, in the way of the commits falling onto it. Pure and
 * unit tested. The ribbon in components/method.tsx draws the same squares
 * as an SVG, and seen from straight above the gate lands on it.
 */

/** A square is this much of its pitch. */
export const SQUARE = 0.72;
/** How bright each product's squares are, the first the brightest. */
export const shade = (i: number) => [1, 0.74, 0.55, 0.42, 0.32, 0.24][i] ?? 0.24;
/** Empty columns between two products. */
const GAP = 2;

/** One product's squares: whole columns from `column` on, then what is left over. `room` columns are its own, also where it fills fewer. */
export type Block = { column: number; count: number; room: number };
export type Field = { rows: number; columns: number; blocks: Block[] };

/** `rooms`: columns that each product gets at least, so that its count and its name have room under its squares. */
export function field(counts: number[], rows: number, rooms: number[] = []): Field {
  let column = 0;
  const blocks = counts.map((count, i) => {
    const block = { column, count, room: Math.max(Math.ceil(count / rows), rooms[i] ?? 0) };
    column += block.room + GAP;
    return block;
  });
  return { rows, columns: Math.max(0, column - GAP), blocks };
}

/** A field in the world: its middle, its height over the floor, and the size of a cell. */
export type Gate = Field & { x: number; y: number; z: number; pitch: number };

export function hangGate(squares: Field, width: number, [x, y, z]: Vec3): Gate {
  return { ...squares, x, y, z, pitch: width / Math.max(1, squares.columns) };
}

export function gateCorners({ x, y, z, pitch, columns, rows }: Gate): Vec3[] {
  const w = (columns * pitch) / 2;
  const d = (rows * pitch) / 2;
  return [-1, 1].flatMap((i) => [-1, 1].map((j): Vec3 => [x + i * w, y, z + j * d]));
}

/** Straight down on the gate, so that its squares fill `box` (CSS pixels of the view) from side to side. */
export function gateShot(gate: Gate, box: Box, view: { width: number; height: number }, fov: number): Shot {
  // The outermost squares touch the box, not the cells around them.
  const unit = box.width / ((gate.columns - (1 - SQUARE)) * gate.pitch);
  return shot([gate.x + (view.width / 2 - box.left - box.width / 2) / unit, gate.y, gate.z + (view.height / 2 - box.top - box.height / 2) / unit], {
    yaw: 0,
    pitch: 90,
    fov,
    distance: view.height / 2 / (unit * Math.tan((fov * Math.PI) / 360)),
  });
}

/** The middle of the square nearest to a point, among those of one product. */
export function squareOf(gate: Gate, of: number, [x, , z]: Vec3): Vec3 {
  const left = gate.x - (gate.columns * gate.pitch) / 2;
  const back = gate.z - (gate.rows * gate.pitch) / 2;
  const { column, count } = gate.blocks[of];
  const row = Math.max(0, Math.min(gate.rows - 1, count - 1, Math.floor((z - back) / gate.pitch)));
  // The last column may not reach that row.
  const last = column + Math.ceil((count - row) / gate.rows) - 1;
  const at = Math.max(column, Math.min(last, Math.floor((x - left) / gate.pitch)));
  return [left + (at + 0.5) * gate.pitch, gate.y, back + (row + 0.5) * gate.pitch];
}

/** A point over one product's squares: 0..1 of the way across them, and toward the front. */
export function over(gate: Gate, of: number, across: number, front: number): Vec3 {
  const { column, count } = gate.blocks[of];
  const left = gate.x - (gate.columns * gate.pitch) / 2;
  return [left + (column + (across * count) / gate.rows) * gate.pitch, gate.y, gate.z + (front - 0.5) * gate.rows * gate.pitch];
}

/** The point at height `y` that is seen through a pixel. */
export function castToHeight(pose: Pose, px: { x: number; y: number }, view: { width: number; height: number }, y: number): Vec3 {
  const d = sight(pose, px, view);
  const t = (y - pose.y) / d[1];
  return [pose.x + d[0] * t, y, pose.z + d[2] * t];
}
