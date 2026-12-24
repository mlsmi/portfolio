import { calendarCells, weekCount } from "@/lib/github/calendar";
import type { ContributionDay } from "@/lib/github/types";
import { HEIGHT, type Shot, type Vec3, cellToWorld, project, toPose, viewProjection } from "@/lib/skyline/camera";

/**
 * The city drawn once, as SVG paths, for a page that has no canvas
 * (app/drawings/city.svg): the same days, the same heights and the same camera
 * maths as the flight. Pure and unit tested.
 */
export type Drawing = {
  /** The towers, one row of weekdays at a time and the farthest first, so that each row covers the one behind it. */
  rows: Array<{ sides: string; tops: string; fronts: string }>;
  /** The lines of the floor. */
  floor: string;
  /** Where a point of the city is in the picture. */
  at: (point: Vec3) => { x: number; y: number };
};

/** Half a tower's width. */
const HALF = 0.5;

export function drawCity(days: ContributionDay[], from: Shot, { width, height }: { width: number; height: number }): Drawing {
  const pose = toPose(from);
  const vp = viewProjection(pose, width / height);
  const at = (point: Vec3) => project(vp, point, width, height);
  const face = (corners: Vec3[]) => {
    const seen = corners.map(at);
    // Behind the camera, or nowhere near the picture.
    if (seen.some((p) => p.w < 1) || seen.every((p) => p.x < 0) || seen.every((p) => p.x > width)) return "";
    return `M${seen.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("L")}z`;
  };

  const cells = calendarCells(days);
  const weeks = weekCount(cells);
  const rows = Array.from({ length: 7 }, () => ({ sides: "", tops: "", fronts: "" }));
  for (const cell of cells) {
    if (cell.count === 0) continue;
    const { x, z } = cellToWorld(cell.week, cell.row, weeks);
    const up = cell.count * HEIGHT;
    const [left, right, back, front] = [x - HALF, x + HALF, z - HALF, z + HALF];
    // Of its two sides, the one the camera sees.
    const side = pose.x > right ? right : pose.x < left ? left : null;
    const row = rows[cell.row];
    if (side !== null) row.sides += face([[side, 0, front], [side, up, front], [side, up, back], [side, 0, back]]);
    if (pose.y > up) row.tops += face([[left, up, front], [right, up, front], [right, up, back], [left, up, back]]);
    row.fronts += face([[left, 0, front], [left, up, front], [right, up, front], [right, 0, front]]);
  }

  // Every other line of the grid, to just before the camera.
  let floor = "";
  const line = (a: Vec3, b: Vec3) => {
    const [p, q] = [at(a), at(b)];
    if (p.w >= 1 && q.w >= 1) floor += `M${p.x.toFixed(1)} ${p.y.toFixed(1)}L${q.x.toFixed(1)} ${q.y.toFixed(1)}`;
  };
  const near = Math.floor(pose.z) - 3;
  for (let x = -90; x <= 90; x += 3) line([x, 0, -60], [x, 0, near]);
  for (let z = near; z >= -60; z -= 3) line([-90, 0, z], [90, 0, z]);

  return { rows, floor, at };
}
