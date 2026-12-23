import assert from "node:assert/strict";
import { test } from "node:test";

import { CALENDAR_HEIGHT, CELL, PITCH, TOP_GUTTER, calendarHalves } from "@/lib/github/calendar";

import {
  type Box,
  type Panel,
  aim,
  calendarShot,
  castToDepth,
  cellToWorld,
  fitShot,
  mixShot,
  panelCorners,
  pick,
  pickPanel,
  project,
  shot,
  toPose,
  viewProjection,
} from "./camera";

const DESK = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };
const ASPECT = DESK.width / DESK.height;
const WEEKS = 53;
const HALVES = calendarHalves(WEEKS);

/** The two SVGs as the page lays them out: one scale, heights to match. */
function boxes(scale: number, a: { left: number; top: number }, b: { left: number; top: number }): [Box, Box] {
  return [
    { ...a, width: HALVES[0].width * scale, height: CALENDAR_HEIGHT * scale },
    { ...b, width: HALVES[1].width * scale, height: CALENDAR_HEIGHT * scale },
  ];
}

test("the landing puts every day on its own square, side by side or stacked", () => {
  const scale = 1328 / (HALVES[0].width + HALVES[1].width);
  const phone = 358 / HALVES[0].width;
  const cases = [
    { view: DESK, scale, at: boxes(scale, { left: 56, top: 290 }, { left: 56 + HALVES[0].width * scale, top: 290 }) },
    { view: PHONE, scale: phone, at: boxes(phone, { left: 16, top: 220 }, { left: 16 + (HALVES[0].gutter - HALVES[1].gutter) * phone, top: 330 }) },
  ];
  for (const { view, scale, at } of cases) {
    const landing = calendarShot(at, HALVES, view, 24);
    const vp = viewProjection(toPose(landing.shot), view.width / view.height);
    for (const [week, row] of [
      [0, 0],
      [26, 6],
      [27, 0],
      [52, 6],
    ]) {
      const h = week < HALVES[1].first ? 0 : 1;
      const fold = h ? landing.fold : [0, 0];
      const { x, z } = cellToWorld(week, row, WEEKS);
      const p = project(vp, [x - 0.5 + fold[0], 0, z - 0.5 + fold[1]], view.width, view.height);
      const q = project(vp, [x + 0.5 + fold[0], 0, z + 0.5 + fold[1]], view.width, view.height);
      const left = at[h].left + (HALVES[h].gutter + (week - HALVES[h].first) * PITCH) * scale;
      const top = at[h].top + (TOP_GUTTER + row * PITCH) * scale;
      assert.ok(Math.abs(p.x - left) < 0.05, `week ${week}: ${p.x} vs ${left}`);
      assert.ok(Math.abs(p.y - top) < 0.05, `row ${row}: ${p.y} vs ${top}`);
      assert.ok(Math.abs(q.x - p.x - CELL * scale) < 0.05);
    }
  }
});

test("aim lands a world point on the chosen spot", () => {
  const pose = toPose(aim(shot([0, 0, 0], { yaw: -12, pitch: 8, distance: 110, fov: 24 }), [3, 0, -10], { x: 0.4, y: 0.58 }, ASPECT));
  const p = project(viewProjection(pose, ASPECT), [3, 0, -10], DESK.width, DESK.height);
  assert.ok(Math.abs(p.x - 0.4 * DESK.width) < 0.05);
  assert.ok(Math.abs(p.y - 0.58 * DESK.height) < 0.05);
});

test("a shot centres its target", () => {
  const p = project(viewProjection(toPose(shot([5, 2, 1], { yaw: 30, pitch: 14, distance: 40, fov: 38 })), ASPECT), [5, 2, 1], 100, 100);
  assert.ok(Math.abs(p.x - 50) < 0.01 && Math.abs(p.y - 50) < 0.01);
});

test("fitShot fills a box with what it is shown, and never spills over it", () => {
  const panel: Panel = { x: 23, y: 0.35, z: 10.5, turn: 4, w: 9.6, h: 6 };
  const row = [-54, -36, -13, 11, 23].flatMap((x) => panelCorners({ ...panel, x }));
  const cases = [
    { points: panelCorners(panel), box: { left: 660, top: 110, width: 720, height: 450 }, view: DESK, yaws: [0, 12, -14] },
    { points: panelCorners(panel), box: { left: 16, top: 84, width: 358, height: 224 }, view: PHONE, yaws: [-4, 6] },
    { points: row, box: { left: 56, top: 300, width: 1328, height: 380 }, view: DESK, yaws: [-32, 18] },
    { points: row, box: { left: 16, top: 260, width: 358, height: 260 }, view: PHONE, yaws: [-58, 50] },
  ];
  for (const { points, box, view, yaws } of cases) {
    for (const yaw of yaws) {
      const vp = viewProjection(toPose(fitShot(points, box, view, { yaw, pitch: 12, fov: 34 })), view.width / view.height);
      const at = points.map((p) => project(vp, p, view.width, view.height));
      assert.ok(at.every((p) => p.w > 0));
      const left = Math.min(...at.map((p) => p.x));
      const right = Math.max(...at.map((p) => p.x));
      const top = Math.min(...at.map((p) => p.y));
      const bottom = Math.max(...at.map((p) => p.y));
      assert.ok(left > box.left - 0.1 && right < box.left + box.width + 0.1, `x ${left}..${right} at yaw ${yaw}`);
      assert.ok(top > box.top - 0.1 && bottom < box.top + box.height + 0.1, `y ${top}..${bottom} at yaw ${yaw}`);
      const filled = Math.max((right - left) / box.width, (bottom - top) / box.height);
      assert.ok(filled > 0.999, `fills ${filled} at yaw ${yaw}`);
    }
  }
});

test("castToDepth and project undo each other", () => {
  const pose = toPose(shot([0, 0, 0], { yaw: -11, pitch: 7, distance: 160, fov: 24 }));
  const point = castToDepth(pose, { x: 410, y: 558 }, DESK, -14);
  const p = project(viewProjection(pose, ASPECT), point, DESK.width, DESK.height);
  assert.ok(Math.abs(p.x - 410) < 0.01 && Math.abs(p.y - 558) < 0.01);
  assert.ok(Math.abs(point[2] + 14) < 1e-9);
});

test("pick finds the tower under the pixel, nearest first, and nothing in the sky", () => {
  const towers = [
    { x: 0, z: -4, height: 10 },
    { x: 0, z: 4, height: 4 },
  ];
  const pose = toPose(aim(shot([0, 0, 0], { yaw: 0, pitch: 6, distance: 60, fov: 30 }), [0, 0, 0], { x: 0.55, y: 0.7 }, ASPECT));
  const vp = viewProjection(pose, ASPECT);
  const at = (y: number, z: number) => project(vp, [0, y, z], DESK.width, DESK.height);
  assert.equal(pick(pose, towers, at(2, 4.5), DESK), 1);
  assert.equal(pick(pose, towers, at(9, -3.5), DESK), 0);
  assert.equal(pick(pose, towers, { x: 20, y: 20 }, DESK), -1);
});

test("pickPanel finds the nearest screen that faces the camera", () => {
  const panel = (x: number, z: number, turn = 0): Panel => ({ x, y: 0.35, z, turn, w: 8, h: 5 });
  const panels = [panel(0, 0), panel(0, 10), panel(20, 10, 180)];
  const pose = toPose(shot([0, 3, 0], { yaw: 0, pitch: 4, distance: 70, fov: 34 }));
  const at = (p: [number, number, number]) => project(viewProjection(pose, ASPECT), p, DESK.width, DESK.height);
  assert.equal(pickPanel(pose, panels, at([0, 3, 10]), DESK), 1);
  assert.equal(pickPanel(pose, panels, at([20, 3, 10]), DESK), -1);
  assert.equal(pickPanel(pose, panels, { x: 5, y: 5 }, DESK), -1);
});

test("mixShot hits both ends and keeps the subject in frame between them", () => {
  const street = shot([27, 5, -4], { yaw: 38, pitch: 9, distance: 30, fov: 40 });
  const scale = 1328 / (HALVES[0].width + HALVES[1].width);
  const land = calendarShot(boxes(scale, { left: 56, top: 290 }, { left: 56 + HALVES[0].width * scale, top: 290 }), HALVES, DESK, 24).shot;
  assert.deepEqual(mixShot(street, land, 0), street);
  assert.ok(Math.abs(mixShot(street, land, 1).distance - land.distance) < 1e-9);
  for (let t = 0; t <= 1; t += 0.05) {
    const s = mixShot(street, land, t);
    const p = project(viewProjection(toPose(s), ASPECT), s.target, 1, 1);
    assert.ok(p.x > 0 && p.x < 1 && p.y > 0 && p.y < 1);
  }
});
