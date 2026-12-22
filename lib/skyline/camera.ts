import { CELL, LEFT_GUTTER, PITCH, TOP_GUTTER, calendarSize } from "@/lib/github/calendar";

/**
 * Camera maths for the contribution skyline (components/skyline/). Pure
 * and unit tested. World units: one calendar cell is 1 wide; weeks run
 * along +x, weekdays along +z (Sunday furthest away), y is up. Seen from
 * straight above, that is exactly the calendar.
 */
export const WORLD_PITCH = PITCH / CELL;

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
 * The landing shot: straight down, placed so every cell of the flattened
 * city covers its own <rect> in the calendar whose <svg> occupies `svg`
 * (CSS pixels, relative to the view).
 */
export function calendarShot(svg: Box, weeks: number, view: { width: number; height: number }, fov: number): Shot {
  const scale = svg.width / calendarSize(weeks).width;
  const unit = CELL * scale;
  const centerX = svg.left + (LEFT_GUTTER + ((weeks - 1) / 2) * PITCH + CELL / 2) * scale;
  const centerY = svg.top + (TOP_GUTTER + 3 * PITCH + CELL / 2) * scale;
  return shot([(view.width / 2 - centerX) / unit, 0, (view.height / 2 - centerY) / unit], {
    yaw: 0,
    pitch: 90,
    fov,
    distance: view.height / 2 / (unit * Math.tan((fov * RAD) / 2)),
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
  const { right, up, forward } = basis(pose.yaw, pose.pitch);
  const k = Math.tan(pose.fov / 2);
  const nx = ((px.x / view.width) * 2 - 1 - pose.sx) * k * (view.width / view.height);
  const ny = (1 - (px.y / view.height) * 2 - pose.sy) * k;
  const d = [0, 1, 2].map((i) => forward[i] + right[i] * nx + up[i] * ny);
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
