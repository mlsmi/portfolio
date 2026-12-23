import { CELL, type Half, PITCH, TOP_GUTTER } from "@/lib/github/calendar";

/**
 * Camera maths for the contribution skyline (components/skyline/). Pure
 * and unit tested. World units: one calendar cell is 1 wide; weeks run
 * along +x, weekdays along +z (Sunday furthest away), y is up. Seen from
 * straight above, that is exactly the calendar.
 */
export const WORLD_PITCH = PITCH / CELL;
/** World units per contribution: 396 in a day stands about 13 cells tall. */
export const HEIGHT = 0.032;

export type Vec3 = [number, number, number];

export type Pose = {
  x: number;
  y: number;
  z: number;
  /** Radians. Positive turns right. */
  yaw: number;
  /** Radians. Positive looks down; PI/2 is straight down, Sunday at the top. */
  pitch: number;
  /** Vertical field of view, radians. */
  fov: number;
  /** Lens shift in NDC: slides the picture without changing perspective. */
  sx: number;
  sy: number;
};

export type Box = { left: number; top: number; width: number; height: number };

const RAD = Math.PI / 180;

export function cellToWorld(week: number, row: number, weeks: number): { x: number; z: number } {
  return { x: (week - (weeks - 1) / 2) * WORLD_PITCH, z: (row - 3) * WORLD_PITCH };
}

function basis(yaw: number, pitch: number): { right: Vec3; up: Vec3; forward: Vec3 } {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  return {
    right: [cy, 0, sy],
    up: [sy * sp, cp, -cy * sp],
    forward: [sy * cp, -sp, -cy * cp],
  };
}

/** Column-major view-projection matrix. */
export function viewProjection(p: Pose, aspect: number, near = 1, far = 600): Float32Array {
  const { right: r, up: u, forward: f } = basis(p.yaw, p.pitch);
  const e: Vec3 = [p.x, p.y, p.z];
  const dot = (a: Vec3) => a[0] * e[0] + a[1] * e[1] + a[2] * e[2];
  // Rows of the view matrix.
  const X = [r[0], r[1], r[2], -dot(r)];
  const Y = [u[0], u[1], u[2], -dot(u)];
  const Z = [-f[0], -f[1], -f[2], dot(f)];
  const k = 1 / Math.tan(p.fov / 2);
  const a = (far + near) / (near - far);
  const b = (2 * far * near) / (near - far);
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    out[c * 4] = (k / aspect) * X[c] - p.sx * Z[c];
    out[c * 4 + 1] = k * Y[c] - p.sy * Z[c];
    out[c * 4 + 2] = a * Z[c] + (c === 3 ? b : 0);
    out[c * 4 + 3] = -Z[c];
  }
  return out;
}

/** World point to CSS pixels in a `width` x `height` view, plus its depth. */
export function project(vp: Float32Array, [x, y, z]: Vec3, width: number, height: number) {
  const w = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
  const cx = (vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / w;
  const cy = (vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / w;
  return { x: ((cx + 1) / 2) * width, y: ((1 - cy) / 2) * height, w };
}

/**
 * A camera described by what it looks at. Shots are what gets blended:
 * moving target, angles and distance separately keeps the subject in frame
 * all the way, which blending raw positions does not.
 */
export type Shot = {
  target: Vec3;
  /** Degrees. */
  yaw: number;
  pitch: number;
  fov: number;
  distance: number;
  sx: number;
  sy: number;
};

export function shot(target: Vec3, rest: Omit<Shot, "target" | "sx" | "sy"> & { sx?: number; sy?: number }): Shot {
  return { sx: 0, sy: 0, ...rest, target };
}

export function toPose(s: Shot): Pose {
  const { forward: f } = basis(s.yaw * RAD, s.pitch * RAD);
  return {
    x: s.target[0] - f[0] * s.distance,
    y: s.target[1] - f[1] * s.distance,
    z: s.target[2] - f[2] * s.distance,
    yaw: s.yaw * RAD,
    pitch: s.pitch * RAD,
    fov: s.fov * RAD,
    sx: s.sx,
    sy: s.sy,
  };
}

/** Shift the lens so a world point lands on a chosen spot (0..1 of the view). */
export function aim(from: Shot, point: Vec3, at: { x?: number; y?: number }, aspect: number): Shot {
  const flat = { ...from, sx: 0, sy: 0 };
  const p = project(viewProjection(toPose(flat), aspect), point, 1, 1);
  return {
    ...flat,
    sx: at.x === undefined ? 0 : (at.x - p.x) * 2,
    sy: at.y === undefined ? 0 : -(at.y - p.y) * 2,
  };
}

/**
 * The landing shot: straight down, placed so that every cell of the
 * flattened city covers its own square of the calendar. `boxes` are the
 * calendar's two halves on screen (CSS pixels of the view), and `fold` is
 * how far the second half of the year has to move, in world units, to
 * land on its own (nothing when they stand side by side).
 */
export function calendarShot(
  boxes: [Box, Box],
  halves: [Half, Half],
  view: { width: number; height: number },
  fov: number,
): { shot: Shot; fold: [number, number] } {
  const [a, b] = boxes;
  const scale = a.width / halves[0].width;
  const unit = CELL * scale;
  const step = PITCH * scale;
  const weeks = halves[0].weeks + halves[1].weeks;
  // Where the middle of the whole year falls if the first half is in place.
  const centerX = a.left + (halves[0].gutter + CELL / 2) * scale + ((weeks - 1) / 2) * step;
  const centerY = a.top + (TOP_GUTTER + CELL / 2) * scale + 3 * step;
  const second = a.left + halves[0].gutter * scale + halves[1].first * step;
  return {
    shot: shot([(view.width / 2 - centerX) / unit, 0, (view.height / 2 - centerY) / unit], {
      yaw: 0,
      pitch: 90,
      fov,
      distance: view.height / 2 / (unit * Math.tan((fov * RAD) / 2)),
    }),
    fold: [(b.left + halves[1].gutter * scale - second) / unit, (b.top - a.top) / unit],
  };
}

/**
 * A product's screen standing in the city: the middle of its bottom edge,
 * how far it is turned (degrees; 0 faces +z, the hero camera's side,
 * positive turns it to the right), and its size.
 */
export type Panel = { x: number; y: number; z: number; turn: number; w: number; h: number };

/** Its four corners. */
export function panelCorners(p: Panel): Vec3[] {
  const c = Math.cos(p.turn * RAD) * (p.w / 2);
  const s = Math.sin(p.turn * RAD) * (p.w / 2);
  return [-1, 1].flatMap((side) => [p.y, p.y + p.h].map((y): Vec3 => [p.x + side * c, y, p.z - side * s]));
}

/**
 * Stand where `points` just fill `box` (CSS pixels of the view), seen from
 * the given angles: as near as they fit, then the lens slid over the box.
 * Where the box is higher than they need, `sit` is how far down in it they
 * are: 0 at its top, 1 on its floor.
 */
export function fitShot(
  points: Vec3[],
  box: Box,
  view: { width: number; height: number },
  angles: { yaw: number; pitch: number; fov: number },
  sit = 0.5,
): Shot {
  const middle = (i: number) => (Math.min(...points.map((p) => p[i])) + Math.max(...points.map((p) => p[i]))) / 2;
  const target: Vec3 = [middle(0), middle(1), middle(2)];
  const reach = Math.max(...points.map((p) => Math.hypot(p[0] - target[0], p[1] - target[1], p[2] - target[2])));
  const bounds = (distance: number) => {
    const vp = viewProjection(toPose(shot(target, { ...angles, distance })), view.width / view.height);
    const at = points.map((p) => project(vp, p, view.width, view.height));
    const xs = at.map((p) => p.x);
    const ys = at.map((p) => p.y);
    return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
  };
  // Further away is always smaller, so halve the range until it fits.
  let near = reach + 1.5;
  let far = near + 2000;
  for (let i = 0; i < 40; i++) {
    const distance = Math.sqrt(near * far);
    const b = bounds(distance);
    if (b.right - b.left > box.width || b.bottom - b.top > box.height) near = distance;
    else far = distance;
  }
  const b = bounds(far);
  const spare = Math.max(0, box.height - (b.bottom - b.top));
  return shot(target, {
    ...angles,
    distance: far,
    sx: ((box.left + box.width / 2 - (b.left + b.right) / 2) / view.width) * 2,
    sy: -((box.top + box.height / 2 + spare * (sit - 0.5) - (b.top + b.bottom) / 2) / view.height) * 2,
  });
}

export function mixShot(a: Shot, b: Shot, t: number): Shot {
  const m = (p: number, q: number) => p + (q - p) * t;
  return {
    target: [m(a.target[0], b.target[0]), m(a.target[1], b.target[1]), m(a.target[2], b.target[2])],
    yaw: m(a.yaw, b.yaw),
    pitch: m(a.pitch, b.pitch),
    fov: m(a.fov, b.fov),
    // Geometric, so a zoom feels even from close up to far away.
    distance: a.distance * (b.distance / a.distance) ** t,
    sx: m(a.sx, b.sx),
    sy: m(a.sy, b.sy),
  };
}

/** The line of sight through a pixel, as a direction in the world. */
export function sight(pose: Pose, px: { x: number; y: number }, view: { width: number; height: number }): Vec3 {
  const { right, up, forward } = basis(pose.yaw, pose.pitch);
  const k = Math.tan(pose.fov / 2);
  const nx = ((px.x / view.width) * 2 - 1 - pose.sx) * k * (view.width / view.height);
  const ny = (1 - (px.y / view.height) * 2 - pose.sy) * k;
  const along = (i: number) => forward[i] + right[i] * nx + up[i] * ny;
  return [along(0), along(1), along(2)];
}

/** Where the line of sight through a pixel crosses the plane at depth `z`. */
export function castToDepth(pose: Pose, px: { x: number; y: number }, view: { width: number; height: number }, z: number): Vec3 {
  const d = sight(pose, px, view);
  const t = (z - pose.z) / d[2];
  return [pose.x + d[0] * t, pose.y + d[1] * t, z];
}

export const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

export function smooth(t: number): number {
  const x = clamp01(t);
  return x * x * x * (x * (x * 6 - 15) + 10);
}

export type Tower = { x: number; z: number; height: number };

/** The nearest tower under a pixel, or -1. Slab test against each box. */
export function pick(
  pose: Pose,
  towers: Tower[],
  px: { x: number; y: number },
  view: { width: number; height: number },
): number {
  const d = sight(pose, px, view);
  let best = -1;
  let bestT = Infinity;
  towers.forEach((tower, i) => {
    let t0 = 0;
    let t1 = Infinity;
    const slab = (origin: number, dir: number, lo: number, hi: number) => {
      const inv = 1 / (dir || 1e-9);
      const a = (lo - origin) * inv;
      const b = (hi - origin) * inv;
      t0 = Math.max(t0, Math.min(a, b));
      t1 = Math.min(t1, Math.max(a, b));
    };
    slab(pose.x, d[0], tower.x - 0.5, tower.x + 0.5);
    slab(pose.y, d[1], 0, tower.height);
    slab(pose.z, d[2], tower.z - 0.5, tower.z + 0.5);
    if (t1 >= t0 && t0 < bestT) {
      bestT = t0;
      best = i;
    }
  });
  return best;
}

/** The product screen under a pixel, or -1: a ray against each panel. */
export function pickPanel(
  pose: Pose,
  panels: Panel[],
  px: { x: number; y: number },
  view: { width: number; height: number },
): number {
  const d = sight(pose, px, view);
  let best = -1;
  let nearest = Infinity;
  panels.forEach((p, i) => {
    const s = Math.sin(p.turn * RAD);
    const c = Math.cos(p.turn * RAD);
    const facing = d[0] * s + d[2] * c;
    if (facing >= 0) return; // seen from behind
    const t = ((p.x - pose.x) * s + (p.z - pose.z) * c) / facing;
    if (t <= 0 || t >= nearest) return;
    const x = pose.x + d[0] * t - p.x;
    const z = pose.z + d[2] * t - p.z;
    const y = pose.y + d[1] * t - p.y;
    if (Math.abs(x * c - z * s) > p.w / 2 || y < 0 || y > p.h) return;
    nearest = t;
    best = i;
  });
  return best;
}
