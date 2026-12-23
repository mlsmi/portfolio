import assert from "node:assert/strict";
import { test } from "node:test";

import { aim, shot } from "@/lib/skyline/camera";
import { drawCity } from "@/lib/skyline/drawing";

const VIEW = { width: 1600, height: 900 };
const day = (date: string, count: number) => ({ date, count, level: 1 as const });
/** The y of every corner in a path. */
const heights = (path: string) => [...path.matchAll(/[ML][\d.-]+ ([\d.-]+)/g)].map((m) => Number(m[1]));

test("the drawn city stands where its camera looks", () => {
  const plot: [number, number, number] = [0, 0, 20];
  const from = aim(shot(plot, { yaw: 0, pitch: 8, distance: 15, fov: 36 }), plot, { x: 0.6, y: 0.7 }, VIEW.width / VIEW.height);
  // A week with work on its Sunday, the farthest row, and on its Saturday, the nearest one.
  const week = [300, 0, 0, 0, 0, 0, 30].map((count, i) => day(`2026-10-${18 + i}`, count));
  const { rows, floor, at } = drawCity(week, from, VIEW);
  const p = at(plot);
  assert.ok(Math.abs(p.x - 960) < 1 && Math.abs(p.y - 630) < 1);
  assert.ok(floor.length > 0);

  // A row for every weekday, the farthest first, and nothing for a day without work.
  assert.equal(rows.length, 7);
  assert.deepEqual(rows.map((row) => row.fronts !== ""), [true, false, false, false, false, false, true]);
  // The busier day reaches higher, though it is farther away.
  assert.ok(Math.min(...heights(rows[0].fronts)) < Math.min(...heights(rows[6].fronts)));
  // The nearer one stands lower in the picture.
  assert.ok(Math.max(...heights(rows[6].fronts)) > Math.max(...heights(rows[0].fronts)));
});
